import { createConfirm, domConfirmView } from './confirmSheet';
import { CITIES, findCities, type City } from '../data/cities';
import { parseShared } from '../lib/importer';
import { qrSvgPath } from '../lib/qr';
import { legInfo, routeQr, routeUrl } from '../lib/route';
import { openMapSheet } from './mapSheet';
import { apiDeps } from './api';
import { acceptFound, processItem, splitInput, type InboxItem } from './inbox';
import { placeChoices, type PlaceChoice } from '../lib/resolver';
import { checkAdd } from '../lib/guards';
import { formatMinutes, summarizeDayPlan, type Pace, type PlannedStop } from '../lib/planner';
import { DEFAULT_PLAN, computePlan, dayDate, formatClock, localDateISO, localNowMin, parseClock } from './plan';
import { getTodayState, renderTodayBanner, UndoHistory } from './today';
import { applyUpdate, initUpdater } from './updater';
import { ScreenWakeGuard } from './wake';
import { MAX_BYTES, bundleFileName, exportWithDocs, mergeImported, parseBundle, shareOrDownload } from './tripFile';
import { createVault, requestPersistence, type DocRecord } from '../lib/documents';
import { docsHtml, reasonText } from './docsView';
import { analyzeVideo, checkVideoFile, sampleFrames } from '../lib/videoAnalyze';
import { ocrCanvases } from '../lib/videoOcr';
import { transcribe, type SpeechResult } from '../lib/videoSpeech';
import { placeNamesFromText } from '../lib/placeNames';
import { pickSuggestions, type LabelScore } from '../lib/videoScore';
import { VIDEO_LABELS } from '../lib/videoLabels';
import { T } from './texts';
import { addIdea, addStop, autoPlan, createTrip, daysOf, dayOf, distributeDays, moveStopDay, setDays, loadTrips, optimize, parseCoords, removeStop, saveTrips, setCoords, setPlace, setPlan, setStopMeta, toggleDone, type Stop, type Trip } from './trips';

const app = document.getElementById('app')!;
let trips: Trip[] = loadTrips(localStorage);
const LAST = 'waypoint.last';
const ask = createConfirm(domConfirmView(document));
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const CLOUD_KEY = 'waypoint.cloud';
const cloudOn = (): boolean => { try { return localStorage.getItem(CLOUD_KEY) === '1'; } catch { return false; } };
const deps = apiDeps(() => ask({ title: 'ORTSSUCHE', text: T.geoConfirm }), {
  enabled: cloudOn,
  ask: () => ask({ title: 'CLOUD-KI', text: T.cloud.confirm }),
  city: () => (cur ? city(cur.cityId).name : ''),
});
const wake = new ScreenWakeGuard();
let wakeNote = '';
const inboxItems = new Map<string, InboxItem[]>(); // nur für diese Sitzung
let chain: Promise<void> = Promise.resolve();
// Ortssuche je Stopp, nur für diese Sitzung: letzte Eingabe, Treffer, Meldung.
interface VideoState { busy?: boolean; p?: number; stage?: 'images' | 'ocr' | 'speech'; msg?: string; picks?: LabelScore[]; abort?: AbortController }
const videos = new Map<string, VideoState>();
const LABEL = new Map(VIDEO_LABELS.map((l) => [l.id, l]));
const activeDay = new Map<string, number>();
const dayFor = (t: Trip) => Math.min(activeDay.get(t.id) ?? 1, daysOf(t));
const searches = new Map<string, { q: string; busy?: boolean; msg?: string; hits?: PlaceChoice[] }>();
const itemsOf = (tripId: string) => inboxItems.get(tripId) ?? [];
const putItem = (tripId: string, it: InboxItem) => {
  const l = itemsOf(tripId);
  const i = l.findIndex((x) => x.id === it.id);
  inboxItems.set(tripId, i < 0 ? [...l, it].slice(-10) : l.map((x, k) => (k === i ? it : x)));
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const city = (id: string): City => CITIES.find((c) => c.id === id) ?? CITIES[0]!;
const placed = (t: Trip) => t.stops.filter((s): s is Stop & { lat: number; lng: number } => s.lat !== undefined && s.lng !== undefined);
const vault = createVault('waypoint-docs');
const histories = new Map<string, UndoHistory<Trip>>();
const undoOf = (id: string) => { let h = histories.get(id); if (!h) { h = new UndoHistory<Trip>(); histories.set(id, h); } return h; };
const update = (t: Trip, undoable = true) => {
  const prev = trips.find((x) => x.id === t.id);
  if (undoable && prev) undoOf(t.id).push(prev);
  trips = trips.map((x) => (x.id === t.id ? t : x));
  saveTrips(localStorage, trips);
};
const go = (hash: string) => { location.hash = hash; };

function home(): void {
  app.innerHTML = `<h1>${T.appName}</h1><p class="sub">${T.tagline}</p>
    <input id="q" type="search" placeholder="${T.searchPlaceholder}" autocomplete="off" aria-label="${T.searchPlaceholder}">
    ${trips.length ? `<h2>${T.yourTrips}</h2><ul id="mine">${trips.map((t) => `<li><a class="trip-link" href="#/reise/${t.id}"><span>${esc(city(t.cityId).name)}</span><span class="tag">${T.stopsCount(t.stops.length)}</span></a></li>`).join('')}</ul>` : ''}
    <label class="filebtn">${T.sync.import}<input id="imp" type="file" accept="application/json,.json" hidden></label><p class="sub" id="impmsg" role="status"></p>
    <ul id="list"></ul>`;
  app.querySelector<HTMLInputElement>('#imp')!.addEventListener('change', (e) => void importFile(e.target as HTMLInputElement));
  const list = app.querySelector<HTMLElement>('#list')!;
  const q = app.querySelector<HTMLInputElement>('#q')!;
  const draw = () => {
    const r = findCities(q.value);
    list.innerHTML = r.length ? r.map((c) => `<li><button class="city" data-city="${c.id}"><span>${esc(c.name)}</span><small>${esc(c.country)}</small></button></li>`).join('') : `<li class="sub">${T.noCity}</li>`;
  };
  q.addEventListener('input', draw);
  list.addEventListener('click', (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-city]')?.dataset.city;
    if (!id) return;
    let t = trips.find((x) => x.cityId === id);
    if (!t) { t = createTrip(id); trips = [...trips, t]; saveTrips(localStorage, trips); }
    go(`#/reise/${t.id}`);
  });
  draw();
}

async function importFile(input: HTMLInputElement): Promise<void> {
  const msg = app.querySelector<HTMLElement>('#impmsg')!;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  if (file.size > MAX_BYTES) { msg.textContent = T.sync.tooBig; return; }
  let text: string;
  try { text = await file.text(); } catch { msg.textContent = T.sync.unreadable; return; }
  const r = parseBundle(text, (id) => CITIES.some((c) => c.id === id));
  if (!r.ok) { msg.textContent = r.error; return; }
  const m = mergeImported(trips, r.trip);
  trips = m.trips;
  saveTrips(localStorage, trips);
  const target = trips.find((x) => x.cityId === r.trip.cityId)!;
  let kept = 0, lost = r.droppedDocs;
  const have = await vault.list(target.id);
  for (const d of r.docs) {
    const size = d.kind === 'note' ? d.text.length : d.blob.size;
    if (have.some((h) => h.kind === d.kind && h.name === d.name && h.size === size)) { kept++; continue; }
    const res = d.kind === 'note' ? await vault.addNote(target.id, d.name, d.text) : await vault.addFile(target.id, new File([d.blob], d.name, { type: d.mime }));
    if (res.ok) kept++; else lost++;
  }
  go(`#/reise/${target.id}`);
  setTimeout(() => { const el = document.getElementById('syncmsg'); if (el) el.textContent = T.sync.imported(m.added, m.skipped, r.dropped) + (r.docs.length || r.droppedDocs ? ' ' + T.docs.imported(kept, lost) : ''); }, 0);
}

async function refreshDocs(tripId: string, msg = ''): Promise<void> {
  const box = app.querySelector<HTMLElement>('#docsbox');
  if (!box) return;
  const html = docsHtml(await vault.list(tripId), msg);
  if (cur?.id !== tripId || !app.contains(box)) return;
  box.innerHTML = html;
  box.querySelector<HTMLInputElement>('#docfile')!.addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (f) void addDoc(tripId, () => vault.addFile(tripId, f));
  });
  box.querySelector<HTMLFormElement>('#docnote')!.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    void addDoc(tripId, () => vault.addNote(tripId, String(fd.get('title') ?? ''), String(fd.get('text') ?? '')));
  });
}
async function addDoc(tripId: string, run: () => ReturnType<typeof vault.addNote>): Promise<void> {
  const res = await run();
  if (res.ok) void requestPersistence();
  await refreshDocs(tripId, res.ok ? T.docs.added : reasonText(res.reason));
}
async function openDoc(id: number): Promise<void> {
  const d = await vault.get(id);
  if (!d) return;
  const blob = d.kind === 'note' ? new Blob([d.text ?? ''], { type: 'text/plain;charset=utf-8' }) : d.blob!;
  const u = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noreferrer noopener'; a.click();
  setTimeout(() => URL.revokeObjectURL(u), 60_000);
}
async function delDoc(tripId: string, id: number): Promise<void> {
  const d = await vault.get(id);
  if (!d) return;
  if (!(await ask({ title: T.docs.removeTitle, text: T.docs.removeAsk(d.name) }))) return;
  await vault.remove(id);
  await refreshDocs(tripId);
}

function videoHtml(tripId: string): string {
  const st = videos.get(tripId) ?? {};
  const V = T.video;
  const picks = (st.picks ?? []).filter((s) => LABEL.has(s.id));
  return `<section id="video"><h2>${V.title}</h2><p class="sub">${V.hint}</p>
    ${st.busy ? `<p role="status" data-stage="${st.stage ?? 'images'}">${V.working(V.stages[st.stage ?? 'images'], st.p ?? 0)}</p><button data-act="video-cancel">${V.cancel}</button>`
      : `<label class="filebtn">${V.pick}<input id="vidfile" type="file" accept="video/*" hidden></label>`}
    ${st.msg ? `<p class="warn" role="status">${esc(st.msg)}</p>` : ''}
    ${st.picks ? (picks.length ? `<form data-suggest><p class="sub">${V.found}</p>${picks.map((s) => `<label class="found"><input type="checkbox" name="pick" value="${esc(s.id)}" checked><span>${esc(LABEL.get(s.id)!.de)} <small>${Math.round(s.share * 100)} %</small></span></label>`).join('')}
      <button type="submit" class="primary" data-act="video-take">${V.take}</button></form>` : `<p class="sub">${V.none}</p>`) : ''}</section>`;
}

function paintVideo(tripId: string): void {
  const box = app.querySelector<HTMLElement>('#videobox');
  if (!box || cur?.id !== tripId) return;
  box.innerHTML = videoHtml(tripId);
  box.querySelector<HTMLInputElement>('#vidfile')?.addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (f) void runVideo(tripId, f);
  });
  box.querySelector<HTMLFormElement>('[data-suggest]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const ids = new FormData(e.target as HTMLFormElement).getAll('pick').map(String);
    const t = latest(tripId);
    if (!t) return;
    let n = t;
    for (const id of ids) { const l = LABEL.get(id); if (l) n = addIdea(n, l.de, l.category); }
    videos.set(tripId, { msg: ids.length ? T.video.taken(ids.length) : undefined });
    redraw(n);
  });
}

interface VideoRun { scores: LabelScore[]; ocr: string; speech: SpeechResult }
type VideoStub = () => Promise<Partial<VideoRun> | LabelScore[]>;

/** Drei Stufen nacheinander (Bilder, Text im Bild, Sprache), jede mit eigenem Fangblock: ein Ausfall bricht die anderen nicht ab. */
async function runVideo(tripId: string, file: File): Promise<void> {
  const bad = checkVideoFile(file);
  if (bad) { videos.set(tripId, { msg: bad }); return paintVideo(tripId); }
  const abort = new AbortController();
  const state: VideoState = { busy: true, p: 0, stage: 'images', abort };
  videos.set(tripId, state);
  paintVideo(tripId);
  const stage = (s: VideoState['stage'], p = 0) => { state.stage = s; state.p = p; paintVideo(tripId); };
  const progress = (s: VideoState['stage']) => (p: number) => { if (videos.get(tripId) === state) stage(s, p); };
  const notes: string[] = [];
  const run: VideoRun = { scores: [], ocr: '', speech: { text: '' } };
  const failMsg = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);
  const stub = import.meta.env.DEV ? (window as unknown as { __WAYPOINT_VIDEO_STUB__?: VideoStub }).__WAYPOINT_VIDEO_STUB__ : undefined;
  try {
    if (stub) {
      const r = await stub();
      if (Array.isArray(r)) run.scores = r; else Object.assign(run, r);
    } else {
      try { run.scores = await analyzeVideo(file, { signal: abort.signal, onProgress: progress('images') }); }
      catch (e) { if (!abort.signal.aborted) notes.push(failMsg(e, T.video.failed)); }
      if (!abort.signal.aborted) {
        stage('ocr');
        try { run.ocr = await ocrCanvases(await sampleFrames(file, 12, abort.signal), progress('ocr')); }
        catch (e) { if (!abort.signal.aborted) { console.error('OCR:', e); notes.push(T.video.ocrFailed); } }
      }
      if (!abort.signal.aborted) {
        stage('speech');
        try { run.speech = await transcribe(file, progress('speech')); }
        catch (e) { if (!abort.signal.aborted) { console.error('Sprache:', e); notes.push(T.video.speechFailed); } }
      }
    }
    if (abort.signal.aborted) { videos.set(tripId, {}); return paintVideo(tripId); }
    if (run.speech.note) notes.push(run.speech.note);
    const t0 = latest(tripId);
    const cityName = t0 ? city(t0.cityId).name.toLowerCase() : '';
    const names = [...new Set([...placeNamesFromText('\n' + run.ocr), ...placeNamesFromText(run.speech.text)])].filter((n) => n.toLowerCase() !== cityName);
    if (names.length) { notes.push(T.video.names(names.length)); enqueue(tripId, names.map((n) => `📍 ${n}`).join('\n')); }
    videos.set(tripId, { picks: pickSuggestions(run.scores, 8, 24), ...(notes.length ? { msg: notes.join(' ') } : {}) });
  } catch (e) {
    videos.set(tripId, { msg: abort.signal.aborted ? undefined : failMsg(e, T.video.failed) });
  }
  paintVideo(tripId);
}

function tripView(t: Trip): void {
  localStorage.setItem(LAST, t.id);
  const c = city(t.cityId);
  const stopHtml = (s: Stop) => `<li class="stop${s.done ? ' done' : ''}" data-stop="${s.id}">
      <div class="top"><button class="chk" data-act="done" aria-pressed="${s.done}" aria-label="${T.done}">${s.done ? '✓' : ''}</button>
      <span class="name">${esc(s.name)}</span><span class="tag">${T.categories[s.category]}</span>${s.url ? `<a class="src" data-src href="${esc(s.url)}" rel="noreferrer noopener" target="_blank">${T.inbox.source}</a>` : ''}
      ${daysOf(t) > 1 ? `<select data-stop-day aria-label="${T.plan.stopDay}">${Array.from({ length: daysOf(t) }, (_, i) => `<option value="${i + 1}"${dayOf(s) === i + 1 ? ' selected' : ''}>${T.plan.tab(i + 1)}</option>`).join('')}</select>` : ''}
      <button data-act="del" aria-label="${T.remove}">×</button></div>
      ${s.lat === undefined ? placeSearchHtml(s) : stopMetaHtml(s)}
    </li>`;
  app.innerHTML = `<a href="#/" class="tag">← ${T.back}</a><h1>${esc(c.name)}</h1><p class="sub">${esc(c.country)}</p>
    <form id="add"><textarea id="in" rows="2" placeholder="${T.inputPlaceholder}" aria-label="${T.inputPlaceholder}" autocomplete="off"></textarea><button type="submit" class="primary" style="width:100%;margin-top:8px">${T.add}</button><p class="sub">${T.inputHint}</p>
      <label class="found"><input type="checkbox" data-cloud ${cloudOn() ? 'checked' : ''}><span>${T.cloud.toggle}<small>${T.cloud.hint}</small></span></label></form>
    ${todayHtml(t)}
    <div id="videobox"></div>
    <ul id="inbox" class="inbox">${itemsOf(t.id).map(inboxHtml).join('')}</ul>
    <ul id="stops">${t.stops.length ? t.stops.map(stopHtml).join('') : `<li class="sub">${T.noStops}</li>`}</ul>
    <div class="row"><button data-act="opt" ${placed(t).length < 2 ? 'disabled' : ''}>${T.optimize}</button><button data-act="map">${T.loadMap}</button><button class="primary" data-act="pass" ${placed(t).length < 1 ? 'disabled' : ''}>${T.pass}</button><button data-act="undo" ${undoOf(t.id).canUndo() ? '' : 'disabled'}>${T.plan.undo}</button></div>
    ${planHtml(t)}
    <div id="docsbox"></div>
    <div class="row"><button data-act="export">${T.sync.export}</button></div><p class="sub" id="syncmsg" role="status">${T.sync.exportHint}</p>`;
  cur = t;
  void refreshDocs(t.id);
  paintVideo(t.id);
  app.querySelector('#add')!.addEventListener('submit', (e) => {
    e.preventDefault();
    const box = app.querySelector<HTMLTextAreaElement>('#in')!;
    const entries = splitInput(box.value);
    box.value = '';
    for (const input of entries) enqueue(t.id, input);
  });
  app.querySelector('#in')!.addEventListener('paste', (e) => {
    const text = (e as ClipboardEvent).clipboardData?.getData('text') ?? '';
    if (!/https?:\/\//i.test(text)) return;
    e.preventDefault();
    for (const input of splitInput(text)) enqueue(t.id, input);
  });
  app.querySelector('#in')!.addEventListener('keydown', (e) => {
    const k = e as KeyboardEvent;
    if (k.key === 'Enter' && !k.shiftKey) { k.preventDefault(); app.querySelector<HTMLFormElement>('#add')!.requestSubmit(); }
  });
}

function stopMetaHtml(s: Stop): string {
  const P = T.plan;
  return `<details><summary class="sub">${P.stopTimes}${s.durationMin || s.openHours || s.pinned ? ' ·' : ''}${s.durationMin ? ` ${s.durationMin} Min.` : ''}${s.openHours ? ` ${esc(s.openHours)}` : ''}${s.pinned ? ' · ' + P.pin : ''}</summary>
    <div class="row"><input data-dur type="number" inputmode="numeric" min="5" max="600" placeholder="${P.duration}" aria-label="${P.duration}" value="${s.durationMin ?? ''}"><input data-hours placeholder="${P.hours}" aria-label="${P.hours}" maxlength="120" value="${esc(s.openHours ?? '')}"></div>
    <div class="row"><label class="pin"><input type="checkbox" data-pin ${s.pinned ? 'checked' : ''}> ${P.pin}</label><button data-act="meta">${P.save}</button></div></details>`;
}

function planHtml(t: Trip): string {
  const P = T.plan;
  const cfg = { ...DEFAULT_PLAN, ...t.plan };
  const today = localDateISO();
  const n = daysOf(t), day = dayFor(t);
  const plan = computePlan(t, today, day);
  const daysCtl = `<div class="row"><label>${P.days}<select data-plan="days">${Array.from({ length: 7 }, (_, i) => `<option value="${i + 1}"${n === i + 1 ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></label><button data-act="spread" ${n < 2 || placed(t).length < 2 ? 'disabled' : ''}>${P.spread}</button></div>${n > 1 ? `<p class="sub">${P.spreadHint}</p><div role="tablist" class="tabs">${Array.from({ length: n }, (_, i) => `<button role="tab" data-act="tab" data-day="${i + 1}" aria-selected="${i + 1 === day}">${P.tab(i + 1)}</button>`).join('')}</div>` : ''}`;
  if (!plan.length) return `<section id="plan"><h2>${P.title}</h2>${daysCtl}<p class="sub">${P.empty}</p></section>`;
  const sum = summarizeDayPlan(plan, cfg.startMin);
  const item = (s: PlannedStop) => `<li class="slot${s.done ? ' done' : ''}${s.openWarning ? ' warned' : ''}"><span class="when">${formatMinutes(s.arrivalMin)}</span>
    <div><strong>${esc(s.name)}</strong><small>${esc(s.reason)}</small>${s.lunchBreakBeforeMin ? `<small>${P.lunchNote(s.lunchBreakBeforeMin)}</small>` : ''}${s.openWarning ? `<small class="warn">${esc(s.openWarning)}</small>` : ''}</div></li>`;
  return `<section id="plan"><h2>${P.title}</h2>
    <div class="row"><label>${P.start}<input data-plan="start" type="time" value="${formatClock(cfg.startMin)}"></label><label>${P.date}<input data-plan="date" type="date" value="${cfg.dateISO ?? today}"></label></div>
    ${daysCtl}
    <div class="row"><label>${P.pace}<select data-plan="pace">${(Object.keys(P.paces) as Pace[]).map((k) => `<option value="${k}"${k === cfg.pace ? ' selected' : ''}>${P.paces[k]}</option>`).join('')}</select></label>
      <label class="pin"><input type="checkbox" data-plan="lunch" ${cfg.lunch ? 'checked' : ''}> ${P.lunch}</label></div>
    <ol class="slots">${plan.map(item).join('')}</ol>
    <p class="sub">${P.summary(formatMinutes(sum.endTimeMin), T.km(sum.totalWalkKm), sum.totalWalkMin, sum.transitLegs)}</p></section>`;
}

function todayHtml(t: Trip): string {
  const today = localDateISO(), n = daysOf(t);
  const dated = n > 1 ? Array.from({ length: n }, (_, i) => i + 1).find((d) => dayDate((t.plan?.dateISO ?? today), d) === today) : 1;
  const plan = computePlan(t, today, dated ?? dayFor(t));
  return plan.length ? renderTodayBanner(getTodayState(plan), { wake: wake.supported ? wake.active : null, wakeNote }) : '';
}

function placeSearchHtml(s: Stop): string {
  const st = searches.get(s.id);
  return `<p class="warn">${T.needPlace}</p>
    <div class="row"><input data-q value="${esc(st?.q ?? '')}" placeholder="${T.findPlaceholder}" aria-label="${T.findPlaceholder}" enterkeyhint="search" autocomplete="off"><button data-act="find" ${st?.busy ? 'disabled' : ''}>${T.find}</button></div>
    ${st?.busy ? `<p class="sub">${T.finding}</p>` : ''}${st?.msg ? `<p class="warn">${st.msg}</p>` : ''}
    ${(st?.hits ?? []).map((h, i) => `<button class="hit" data-act="pick" data-i="${i}">${esc(h.name)} <small>${esc(h.detail)}</small></button>`).join('')}
    <details><summary class="sub">${T.coordsToggle}</summary><div class="row"><input data-coords placeholder="${T.coordsPlaceholder}" aria-label="${T.coordsPlaceholder}"><button data-act="coords">${T.coordsSet}</button></div></details>`;
}

function inboxHtml(it: InboxItem): string {
  const short = esc(it.input.length > 60 ? it.input.slice(0, 57) + '…' : it.input).replace(/\n/g, ' ');
  let body = '';
  if (it.status === 'needs_review') {
    body = `<p>${T.inbox.review}</p>${it.note ? `<p class="warn">${esc(it.note)}</p>` : ''}${it.found.map((f, i) => `<label class="found" data-found><input type="checkbox" data-pick="${i}" ${f.decision === 'accept' ? 'checked' : ''}><span>${esc(f.name)} <small>${T.inbox.sure(f.confidence)} · ${esc(f.evidence)}${f.url && host(f.url) ? ` · ${esc(host(f.url))}` : ''}</small></span></label>`).join('')}
      <div class="row"><button class="primary" data-act="accept-plan">${T.inbox.acceptPlan}</button><button data-act="accept">${T.inbox.accept}</button><button data-act="discard">${T.inbox.discard}</button></div>`;
  } else if (it.status === 'failed') body = `<p class="warn">${T.inbox.failed} ${esc(it.error ?? '')}</p>`;
  else if (it.status === 'saved') body = `<p>${it.error ?? (it.manual ? T.inbox.savedManual : T.inbox.saved)}</p>`;
  else body = `<p>${it.status === 'fetching' ? T.inbox.fetching : T.inbox.queued}</p>`;
  return `<li data-inbox-item data-item="${it.id}" data-status="${it.status}"><span class="in">${short}</span>${body}${it.status === 'needs_review' ? '' : `<button data-act="dismiss" aria-label="${T.inbox.dismiss}">×</button>`}</li>`;
}

const latest = (id: string) => trips.find((x) => x.id === id);
const cityLL = (t: Trip) => { const c = city(t.cityId); return { lat: c.lat, lng: c.lng }; };
const repaint = (tripId: string) => { if (location.hash === `#/reise/${tripId}` && latest(tripId)) tripView(latest(tripId)!); };

function enqueue(tripId: string, input: string): void {
  const base: InboxItem = { id: crypto.randomUUID(), input, status: 'queued', found: [] };
  putItem(tripId, base); repaint(tripId);
  chain = chain.then(async () => {
    putItem(tripId, { ...base, status: 'fetching' }); repaint(tripId);
    const t0 = latest(tripId);
    if (!t0) return;
    let res = await processItem(base, cityLL(t0), deps);
    if (res.status === 'saved') {
      let t = latest(tripId)!;
      if (res.manual) { const p = parseShared(res.input); t = addStop(t, { ...p, name: p.name ?? res.hint }); }
      else {
        const before = t.stops.length;
        t = acceptFound(t, res, res.found.map((_, i) => i), cityLL(t));
        if (t.stops.length === before) res = { ...res, error: T.inbox.duplicate };
      }
      update(t);
    }
    putItem(tripId, res); repaint(tripId);
  });
}

async function findPlace(t: Trip, id: string, raw: string): Promise<void> {
  const q = raw.trim();
  if (!q) return;
  searches.set(id, { q, busy: true });
  tripView(t);
  let st: { q: string; msg?: string; hits?: PlaceChoice[] };
  try {
    const hits = placeChoices(cityLL(t), await deps.geocode(q, cityLL(t), 8));
    st = hits.length ? { q, hits } : { q, msg: T.noHit };
  } catch (e) {
    st = { q, msg: e instanceof Error && e.name === 'Declined' ? T.findDeclined : T.findFailed };
  }
  searches.set(id, st);
  const now = latest(t.id);
  if (now && cur?.id === now.id && location.hash === `#/reise/${now.id}`) tripView(now);
}
app.addEventListener('change', (e) => {
  const el = e.target as HTMLElement;
  if (!el.matches('[data-cloud]')) return;
  try { localStorage.setItem(CLOUD_KEY, (el as HTMLInputElement).checked ? '1' : '0'); } catch { /* privater Modus */ }
});
app.addEventListener('keydown', (e) => {
  const el = e.target as HTMLElement;
  if (e.key !== 'Enter' || !el.matches('[data-q]') || !cur) return;
  e.preventDefault();
  void findPlace(cur, el.closest<HTMLElement>('[data-stop]')!.dataset.stop!, (el as HTMLInputElement).value);
});

app.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
  const t = cur;
  if (!b || !t || !location.hash.startsWith('#/reise/')) return;
  if (b.dataset.action === 'mark-done') return redraw(toggleDone(t, b.dataset.id ?? ''));
  if (b.dataset.action === 'wake') {
    const op = wake.active ? wake.disable().then(() => { wakeNote = ''; }) : wake.enable().then((ok) => { wakeNote = ok ? '' : T.sync.wakeDenied; });
    void op.then(() => tripView(latest(t.id)!));
    return;
  }
  if (b.dataset.action === 'shift-now') { update(setPlan(t, { anchorMin: localNowMin() })); return tripView(latest(t.id)!); }
});
app.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement;
  const t = cur;
  if (t && el.matches?.('[data-stop-day]')) {
    redraw(moveStopDay(t, el.closest<HTMLElement>('[data-stop]')?.dataset.stop ?? '', Number(el.value)));
    return;
  }
  if (t && el.matches?.('[data-plan="days"]')) { redraw(setDays(t, Number(el.value))); return; }
  if (!t || !el.matches?.('[data-plan]')) return;
  const q = (k: string) => app.querySelector<HTMLInputElement>(`[data-plan="${k}"]`)!;
  const start = parseClock(q('start').value);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(q('date').value) ? q('date').value : undefined;
  update(setPlan(t, { startMin: start ?? undefined, dateISO: date, pace: q('pace').value as Pace, lunch: q('lunch').checked, anchorMin: undefined }));
  tripView(latest(t.id)!);
});

let cur: Trip | null = null;
const redraw = (n: Trip) => { update(n); tripView(n); };

// Ein einziger Handler für die Reiseansicht, damit nichts doppelt hängt.
app.addEventListener('click', async (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
  const t = cur;
  if (!b || !t || !location.hash.startsWith('#/reise/')) return;
  const id = b.closest<HTMLElement>('[data-stop]')?.dataset.stop ?? '';
  switch (b.dataset.act) {
    case 'done': return redraw(toggleDone(t, id));
    case 'del': return redraw(removeStop(t, id));
    case 'opt': return redraw(optimize(t));
    case 'pass': return go(`#/pass/${t.id}`);
    case 'video-cancel': videos.get(t.id)?.abort?.abort(); return;
    case 'spread': return redraw(distributeDays(t));
    case 'tab': activeDay.set(t.id, Number(b.dataset.day)); return tripView(t);
    case 'doc-open': return void openDoc(Number(b.dataset.doc));
    case 'doc-del': return void delDoc(t.id, Number(b.dataset.doc));
    case 'export': {
      const name = city(t.cityId).name;
      const metas = await vault.list(t.id);
      const records = (await Promise.all(metas.map((m) => vault.get(m.id)))).filter((d): d is DocRecord => d !== undefined);
      const out = await exportWithDocs(t, records);
      const file = new File([out.json], bundleFileName(name), { type: 'application/json' });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      const msg = app.querySelector<HTMLElement>('#syncmsg');
      return void shareOrDownload(file, {
        canShare: nav.canShare ? (d) => nav.canShare!(d) : undefined,
        share: nav.share ? (d) => nav.share(d) : undefined,
        download: (f) => { const u = URL.createObjectURL(f); const a = document.createElement('a'); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); },
      }, name).then((r) => { if (msg) msg.textContent = T.sync[r] + (out.omitted ? ' ' + T.docs.omitted(out.omitted) : ''); });
    }
    case 'undo': { const prev = undoOf(t.id).undo(); if (!prev) return; update(prev, false); return tripView(prev); }
    case 'meta': {
      const li = b.closest('li')!;
      const dur = li.querySelector<HTMLInputElement>('[data-dur]')!.value;
      return redraw(setStopMeta(t, id, { durationMin: dur === '' ? null : Number(dur), openHours: li.querySelector<HTMLInputElement>('[data-hours]')!.value, pinned: li.querySelector<HTMLInputElement>('[data-pin]')!.checked }));
    }
    case 'find': return void findPlace(t, id, b.closest('li')!.querySelector<HTMLInputElement>('[data-q]')!.value);
    case 'pick': {
      const h = searches.get(id)?.hits?.[Number(b.dataset.i)];
      if (!h) return;
      const others = t.stops.filter((x) => x.id !== id && x.lat !== undefined && x.lng !== undefined) as { lat: number; lng: number }[];
      if (checkAdd(cityLL(t), others, h) !== 'ok') { searches.set(id, { ...searches.get(id)!, msg: T.inbox.duplicate }); return tripView(t); }
      searches.delete(id);
      return redraw(setPlace(t, id, h));
    }
    case 'coords': {
      const input = b.closest('li')!.querySelector<HTMLInputElement>('[data-coords]')!;
      const p = parseCoords(input.value);
      if (!p) { input.setCustomValidity(T.coordsBad); input.reportValidity(); input.setCustomValidity(''); return; }
      return redraw(setCoords(t, id, p.lat, p.lng));
    }
    case 'accept': case 'accept-plan': case 'discard': case 'dismiss': {
      const li = b.closest<HTMLElement>('[data-inbox-item]')!;
      const it = itemsOf(t.id).find((x) => x.id === li.dataset.item);
      if (!it) return;
      if (b.dataset.act === 'accept' || b.dataset.act === 'accept-plan') {
        const picks = [...li.querySelectorAll<HTMLInputElement>('[data-pick]:checked')].map((x) => Number(x.dataset.pick));
        const added = acceptFound(t, it, picks, cityLL(t));
        if (b.dataset.act === 'accept-plan') activeDay.set(t.id, 1);
        update(b.dataset.act === 'accept-plan' ? autoPlan(added) : added);
      }
      inboxItems.set(t.id, itemsOf(t.id).filter((x) => x.id !== it.id));
      return tripView(latest(t.id)!);
    }
    case 'map': { const c = city(t.cityId); return openMapSheet(document.body, placed(t), [c.lng, c.lat]); }
  }
});

function schematic(pts: { lat: number; lng: number }[]): string {
  const W = 320, H = 200, PAD = 28;
  const lat0 = pts.reduce((a, p) => a + p.lat, 0) / pts.length;
  const kx = Math.cos((lat0 * Math.PI) / 180);
  const xs = pts.map((p) => p.lng * kx), ys = pts.map((p) => -p.lat);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const span = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY, 1e-6);
  const s = Math.min(W - 2 * PAD, H - 2 * PAD) / span;
  const ox = (W - (Math.max(...xs) - minX) * s) / 2, oy = (H - (Math.max(...ys) - minY) * s) / 2;
  const xy = pts.map((_, i) => [ox + (xs[i]! - minX) * s, oy + (ys[i]! - minY) * s] as const);
  const line = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Schematische Karte"><polyline points="${line}" fill="none" stroke="#1b1b1a" stroke-width="2.4" stroke-linejoin="round"/>
    ${xy.map(([x, y], i) => `<g><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="10" fill="#ff5a2c" stroke="#1b1b1a" stroke-width="1.5"/><text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff" font-family="ui-monospace,monospace">${i + 1}</text></g>`).join('')}</svg>`;
}

function passView(t: Trip): void {
  localStorage.setItem(LAST, t.id);
  const c = city(t.cityId);
  const pts = placed(t);
  if (!pts.length) { app.innerHTML = `<a href="#/reise/${t.id}" class="tag">← ${esc(c.name)}</a><p class="sub">${T.passEmpty}</p>`; return; }
  let total = 0;
  const parts: string[] = [];
  pts.forEach((p, i) => {
    parts.push(`<div class="pt"><b>${i + 1}</b><span>${esc(p.name)}</span></div>`);
    if (i < pts.length - 1) {
      const l = legInfo(p, pts[i + 1]!);
      total += l.km;
      parts.push(`<div class="leg" data-leg>${T.km(l.km)} · ${l.mode === 'walk' ? T.walk(l.minutes!) : T.transit}</div>`);
    }
  });
  const url = routeUrl(pts);
  const q = routeQr(url);
  app.innerHTML = `<a href="#/reise/${t.id}" class="tag">← ${esc(c.name)}</a>
    <article class="ticket" data-pass><div class="head"><h1>${esc(c.name.toUpperCase())}</h1><div class="meta">${T.stopsCount(pts.length)}<br>${T.km(total)}</div></div>
    <div class="map">${schematic(pts)}</div><div class="legs">${parts.join('')}</div>
    <div class="stub">${q ? `<div class="qr"><svg data-qr viewBox="-4 -4 ${q.size + 8} ${q.size + 8}" role="img" aria-label="${T.qrTitle}" shape-rendering="crispEdges"><path d="${qrSvgPath(q)}" fill="#000"/></svg></div>
      <div><h2>${T.qrTitle}</h2><p>${T.qrHint}</p><p><a href="${esc(url)}" rel="noreferrer noopener">${T.qrLink}</a></p></div>` : `<p class="warn">${T.qrTooLong}</p>`}</div></article>`;
}

function route(): void {
  if (!/^#\/reise\//.test(location.hash)) void wake.disable();
  const m = /^#\/(reise|pass)\/([\w-]+)$/.exec(location.hash);
  const t = m ? trips.find((x) => x.id === m[2]) : undefined;
  if (!m && !location.hash) {
    const last = trips.find((x) => x.id === localStorage.getItem(LAST));
    if (last) { history.replaceState(null, '', `#/reise/${last.id}`); return tripView(last); }
  }
  if (t && m![1] === 'reise') return tripView(t);
  if (t && m![1] === 'pass') return passView(t);
  home();
}

window.addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('/sw.js').catch(() => { /* ohne Worker läuft die App online weiter */ });
}

const buildId = (globalThis as { __WAYPOINT_BUILD_ID__?: string }).__WAYPOINT_BUILD_ID__ ?? __BUILD_ID__;
initUpdater({
  current: buildId,
  onUpdate: () => {
    const bar = document.createElement('div');
    bar.id = 'update';
    bar.setAttribute('role', 'status');
    bar.innerHTML = `<span>${T.sync.update}</span><button type="button" class="primary">${T.sync.reload}</button>`;
    bar.querySelector('button')!.addEventListener('click', () => void applyUpdate(navigator.serviceWorker ?? ({ controller: null } as unknown as ServiceWorkerContainer), () => location.reload()));
    document.body.append(bar);
  },
});
