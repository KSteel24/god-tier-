import { evaluateOpeningHours, formatMinutes, type PlannedStop } from '../lib/planner';

export interface TodayState {
  currentStop: PlannedStop | null; nextStop: PlannedStop | null;
  completedCount: number; totalCount: number;
  remainingWalkMin: number; estimatedFinishMin: number | null;
}

export function getTodayState(plan: PlannedStop[]): TodayState {
  const pending = plan.filter((s) => !s.done);
  return {
    currentStop: pending[0] ?? null,
    nextStop: pending[1] ?? null,
    completedCount: plan.length - pending.length,
    totalCount: plan.length,
    remainingWalkMin: pending.slice(1).reduce((a, s) => a + s.walkFromPrevMin, 0),
    estimatedFinishMin: pending.length ? pending[pending.length - 1]!.departureMin : null,
  };
}

/** Taktet die offenen Stopps ab der Uhrzeit neu: der erste offene beginnt jetzt, die übrigen mit Gehzeit. Öffnungswarnungen werden neu berechnet. */
export function recalculateFromNow(plan: PlannedStop[], nowMin: number, dateISO?: string): PlannedStop[] {
  let clock = nowMin;
  let first = true;
  return plan.map((s) => {
    if (s.done) return s;
    const stay = Math.max(10, s.departureMin - s.arrivalMin);
    const arrivalMin = first ? clock : clock + s.walkFromPrevMin;
    first = false;
    const departureMin = arrivalMin + stay;
    clock = departureMin;
    return { ...s, arrivalMin, departureMin, openWarning: evaluateOpeningHours(arrivalMin, departureMin, s.openHours, dateISO) };
  });
}

const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');

export function renderTodayBanner(state: TodayState, opts: { wake?: boolean | null; wakeNote?: string } = {}): string {
  if (!state.totalCount) return '<section class="today-card today-empty">Noch keine Stopps auf der Bordkarte.</section>';
  if (!state.currentStop) {
    return `<section class="today-card today-done" aria-label="Heute abgeschlossen">
      <div class="today-meta"><span>STATUS · ABGESCHLOSSEN</span><span>${state.completedCount}/${state.totalCount}</span></div>
      <h2 class="today-title">Alle Tagesziele erreicht</h2><p class="today-reason">Bordkarte komplett abgearbeitet.</p></section>`;
  }
  const c = state.currentStop, n = state.nextStop;
  const href = `https://maps.apple.com/?daddr=${c.lat.toFixed(5)},${c.lng.toFixed(5)}&dirflg=${c.transitSuggested ? 'r' : 'w'}`;
  return `<section class="today-card" aria-label="Heute">
    <div class="today-meta"><span>JETZT · ${formatMinutes(c.arrivalMin)}–${formatMinutes(c.departureMin)}</span><span>${state.completedCount}/${state.totalCount} ERLEDIGT</span></div>
    <h2 class="today-title">${esc(c.name)}</h2>
    <p class="today-reason">${esc(c.reason)}</p>
    ${c.openWarning ? `<p class="today-warn">Achtung: ${esc(c.openWarning)}</p>` : ''}
    ${opts.wakeNote ? `<p class="today-warn">${esc(opts.wakeNote)}</p>` : ''}
    <div class="today-actions">
      <button type="button" class="primary" data-action="mark-done" data-id="${esc(c.id)}">Erledigt</button>
      <button type="button" data-action="shift-now">Ab jetzt neu takten</button>
      ${opts.wake === true || opts.wake === false ? `<button type="button" data-action="wake" aria-pressed="${opts.wake}">Display wach halten</button>` : ''}
      <a class="btn" href="${href}" target="_blank" rel="noreferrer noopener">Route öffnen</a>
    </div>
    ${n ? `<div class="today-next"><span>ALS NÄCHSTES · ${n.walkFromPrevMin} MIN. (${formatMinutes(n.arrivalMin)})</span><strong>${esc(n.name)}</strong></div>`
        : `<div class="today-next">Letzter Stopp der heutigen Etappe · Ende ca. ${formatMinutes(c.departureMin)}</div>`}
  </section>`;
}

/** Rückgängig-Stapel mit Tiefenkopien (JSON), begrenzt, ohne aufeinanderfolgende Dubletten. */
export class UndoHistory<T> {
  private past: string[] = [];
  constructor(private readonly max = 25) {}
  push(snapshot: T): void {
    const raw = JSON.stringify(snapshot);
    if (this.past[this.past.length - 1] === raw) return;
    this.past.push(raw);
    if (this.past.length > this.max) this.past.shift();
  }
  canUndo(): boolean { return this.past.length > 0; }
  depth(): number { return this.past.length; }
  undo(): T | null { const raw = this.past.pop(); return raw === undefined ? null : (JSON.parse(raw) as T); }
  clear(): void { this.past.length = 0; }
}
