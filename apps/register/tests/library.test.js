import test from 'node:test';
import assert from 'node:assert/strict';
import { empty, addFromText, remove, restore, purge, move, touch, rename, sortInbox, domainGroups, moveDomain, autoGroup, domainLabel, search, byFach, exportJson, importJson, TRASH_DAYS } from '../core/library.js';

const DAY = 86400000;
const seed = () => addFromText(empty(), 'https://wanderportal.example/huettenwanderung-allgaeu\nhttps://rustnotizen.example/lebenszeiten https://kochblatt.example/linsen-dal', 1000).lib;

test('add_legt_eingang_karten_an', () => {
  const r = addFromText(empty(), 'siehe https://a.example/x-y.', 5);
  assert.equal(r.added.length, 1);
  assert.equal(r.lib.links[0].fach, 'inbox');
  assert.equal(r.lib.links[0].domain, 'a.example');
  assert.equal(r.lib.links[0].title, 'X y');
});
test('add_ohne_duplikat_auch_mit_utm', () => {
  const a = addFromText(empty(), 'https://a.example/x', 1).lib;
  const r = addFromText(a, 'https://a.example/x/?utm_source=m', 2);
  assert.equal(r.lib.links.length, 1);
  assert.equal(r.added.length, 0);
});
test('add_mit_titel_meta_bei_einer_url', () => {
  const r = addFromText(empty(), 'https://a.example/p', 1, { title: 'Mein Titel' });
  assert.equal(r.lib.links[0].title, 'Mein Titel');
});
test('remove_und_restore', () => {
  const lib = seed();
  const id = lib.links[0].id;
  const r = remove(lib, id, 2000);
  assert.equal(search(r, '').length, 2);
  assert.equal(search(restore(r, id, 3000), '').length, 3);
});
test('restore_unbekannte_id_aendert_nichts', () => {
  const lib = seed();
  assert.deepEqual(restore(lib, 'gibtsnicht', 1), lib);
});
test('purge_nach_30_tagen_nicht_vorher', () => {
  const lib = seed();
  const r = remove(lib, lib.links[0].id, 0);
  assert.equal(TRASH_DAYS, 30);
  assert.equal(purge(r, 29 * DAY).links.length, 3);
  assert.equal(purge(r, 31 * DAY).links.length, 2);
});
test('restore_nach_purge_scheitert_kontrolliert', () => {
  const lib = seed();
  const id = lib.links[0].id;
  const purged = purge(remove(lib, id, 0), 31 * DAY);
  assert.deepEqual(restore(purged, id, 32 * DAY), purged);
});
test('search_leer_liefert_alle_aktiven', () => {
  assert.equal(search(seed(), '  ').length, 3);
});
test('search_ignoriert_gross_klein_und_umlaute', () => {
  const lib = addFromText(empty(), 'https://a.example/x', 1, { title: 'Hüttenwanderung' }).lib;
  assert.equal(search(lib, 'HUTTENWANDERUNG').length, 1);
});
test('search_findet_domain_und_tag_mehrere_begriffe', () => {
  const lib = seed();
  assert.equal(search(lib, 'kochblatt kochen').length, 1);
  assert.equal(search(lib, 'kochblatt rust').length, 0);
});
test('move_setzt_fach', () => {
  const lib = seed();
  const r = move(lib, lib.links[0].id, 'lesen');
  assert.equal(byFach(r).lesen.length, 1);
  assert.equal(byFach(r).reisen, undefined);
});
test('sicherung_hin_und_zurueck', () => {
  const lib = seed();
  const r = importJson(empty(), exportJson(lib));
  assert.deepEqual(r.links.map((l) => l.id).sort(), lib.links.map((l) => l.id).sort());
});
test('kaputte_sicherung_aendert_nichts', () => {
  const lib = seed();
  assert.deepEqual(importJson(lib, '{kaputt'), lib);
  assert.deepEqual(importJson(lib, '{"app":"register","v":1,"links":[{"id":1}]}'), lib);
});

test('import_lehnt_fremde_url_schemata_ab', () => {
  const lib = seed();
  const evil = JSON.stringify({ app: 'register', v: 1, links: [{ id: 'x', url: 'javascript:alert(1)', domain: 'x', title: 't', tags: [], fach: 'inbox', createdAt: 1 }] });
  assert.deepEqual(importJson(lib, evil), lib);
});

test('touch_zaehlt_oeffnungen', () => {
  const lib = seed();
  const id = lib.links[0].id;
  const r = touch(touch(lib, id, 50), id, 60);
  const l = r.links.find((x) => x.id === id);
  assert.equal(l.opens, 2);
  assert.equal(l.openedAt, 60);
});
test('touch_unbekannte_id_aendert_nichts', () => {
  const lib = seed();
  assert.deepEqual(touch(lib, 'nix', 1), lib);
});
test('rename_setzt_titel_getrimmt', () => {
  const lib = seed();
  const id = lib.links[0].id;
  assert.equal(rename(lib, id, '  Neuer Titel ').links.find((x) => x.id === id).title, 'Neuer Titel');
});
test('rename_leer_oder_zu_lang_wird_begrenzt', () => {
  const lib = seed();
  const id = lib.links[0].id;
  assert.deepEqual(rename(lib, id, '   '), lib);
  assert.equal(rename(lib, id, 'x'.repeat(500)).links.find((l) => l.id === id).title.length, 200);
});
test('rename_aktualisiert_die_suche', () => {
  const lib = seed();
  const r = rename(lib, lib.links[0].id, 'Zebrastreifen');
  assert.equal(search(r, 'zebra').length, 1);
});

test('auto_sortiert_nach_tag_in_fach', () => {
  const f = byFach(seed());
  assert.equal(f.reisen.length, 1);
  assert.equal(f.code.length, 1);
  assert.equal(f.kochen.length, 1);
  assert.equal(f.inbox, undefined);
});
test('unbekanntes_bleibt_im_eingang', () => {
  const r = addFromText(empty(), 'https://zufall.example/eins', 1);
  assert.equal(r.lib.links[0].fach, 'inbox');
});
test('manuelles_verschieben_lernt_domain_regel', () => {
  let lib = addFromText(empty(), 'https://zufall.example/eins', 1).lib;
  lib = move(lib, lib.links[0].id, 'lesen');
  const r = addFromText(lib, 'https://zufall.example/zwei', 2);
  assert.equal(r.added[0].fach, 'lesen');
});
test('gelernte_regel_schlaegt_tag', () => {
  let lib = addFromText(empty(), 'https://kochblatt.example/a', 1).lib;
  lib = move(lib, lib.links[0].id, 'lesen');
  assert.equal(addFromText(lib, 'https://kochblatt.example/b-rezept', 2).added[0].fach, 'lesen');
});
test('zurueck_in_eingang_vergisst_regel', () => {
  let lib = addFromText(empty(), 'https://zufall.example/eins', 1).lib;
  lib = move(move(lib, lib.links[0].id, 'lesen'), lib.links[0].id, 'inbox');
  assert.equal(addFromText(lib, 'https://zufall.example/zwei', 2).added[0].fach, 'inbox');
});
test('sortInbox_sortiert_alten_eingang_nach', () => {
  let lib = addFromText(empty(), 'https://zufall.example/eins https://kochblatt.example/suppe', 1).lib;
  lib = { ...lib, links: lib.links.map((l) => ({ ...l, fach: 'inbox' })) };
  const r = sortInbox(lib);
  assert.equal(r.moved, 1);
  assert.equal(byFach(r.lib).kochen.length, 1);
  assert.equal(byFach(r.lib).inbox.length, 1);
});
test('sicherung_enthaelt_regeln', () => {
  let lib = addFromText(empty(), 'https://zufall.example/eins', 1).lib;
  lib = move(lib, lib.links[0].id, 'lesen');
  const r = importJson(empty(), exportJson(lib));
  assert.equal(addFromText(r, 'https://zufall.example/zwei', 2).added[0].fach, 'lesen');
});

const one = (u) => addFromText(empty(), u, 1).added[0];
test('woerterbuch_youtube_ist_video', () => {
  assert.equal(one('https://www.youtube.com/watch?v=abc123').fach, 'video');
});
test('woerterbuch_gilt_fuer_unterdomains_nicht_fuer_aehnliche', () => {
  assert.equal(one('https://de.wikipedia.org/wiki/Berlin').fach, 'lesen');
  assert.equal(one('https://shop.amazon.de/dp/123').fach, 'kaufen');
});
test('woerterbuch_social_netzwerke', () => {
  assert.equal(one('https://www.instagram.com/p/abc').fach, 'social');
  assert.equal(one('https://x.com/user/status/1').fach, 'social');
});
test('gelernte_regel_schlaegt_woerterbuch', () => {
  let lib = addFromText(empty(), 'https://www.youtube.com/watch?v=1', 1).lib;
  lib = move(lib, lib.links[0].id, 'lernen');
  assert.equal(addFromText(lib, 'https://www.youtube.com/watch?v=2', 2).added[0].fach, 'lernen');
});
const unsorted = () => addFromText(empty(), 'https://a.example/1 https://a.example/2 https://a.example/3 https://b.example/1 https://c.example/1 https://c.example/2', 1).lib;
test('domainGroups_zaehlt_nur_eingang_absteigend', () => {
  const g = domainGroups(unsorted());
  assert.deepEqual(g.map((x) => [x.domain, x.count]), [['a.example', 3], ['c.example', 2], ['b.example', 1]]);
});
test('domainGroups_ignoriert_sortierte_und_geloeschte', () => {
  let lib = unsorted();
  lib = remove(lib, lib.links[0].id, 5);
  lib = move(lib, lib.links[3].id, 'lesen');
  assert.deepEqual(domainGroups(lib).map((x) => [x.domain, x.count]), [['a.example', 2], ['c.example', 2]]);
});
test('moveDomain_verschiebt_alle_und_lernt', () => {
  const r = moveDomain(unsorted(), 'a.example', 'lesen');
  assert.equal(r.moved, 3);
  assert.equal(byFach(r.lib).lesen.length, 3);
  assert.equal(byFach(r.lib).inbox.length, 3);
  assert.equal(addFromText(r.lib, 'https://a.example/9', 2).added[0].fach, 'lesen');
});
test('moveDomain_ins_eingang_oder_leer_tut_nichts', () => {
  const lib = unsorted();
  assert.equal(moveDomain(lib, 'a.example', 'inbox').moved, 0);
  assert.equal(moveDomain(lib, 'a.example', '').moved, 0);
  assert.equal(moveDomain(lib, 'gibts.nicht', 'lesen').moved, 0);
});

test('domainLabel_nimmt_hauptnamen', () => {
  assert.equal(domainLabel('kochblatt.example'), 'kochblatt');
  assert.equal(domainLabel('news.bbc.co.uk'), 'bbc');
  assert.equal(domainLabel('localhost'), 'localhost');
});
test('autoGroup_gruppiert_grosse_domains_in_eigenes_fach', () => {
  const r = autoGroup(unsorted(), 2);
  assert.equal(r.moved, 5);
  assert.equal(r.groups, 2);
  assert.equal(byFach(r.lib).a.length, 3);
  assert.equal(byFach(r.lib).c.length, 2);
  assert.equal(byFach(r.lib).inbox.length, 1);
});
test('autoGroup_lernt_regel_fuer_neue_links', () => {
  const r = autoGroup(unsorted(), 2);
  assert.equal(addFromText(r.lib, 'https://a.example/neu', 9).added[0].fach, 'a');
});
test('autoGroup_ohne_treffer_aendert_nichts', () => {
  const lib = unsorted();
  assert.deepEqual(autoGroup(lib, 10).lib, lib);
  assert.equal(autoGroup(lib, 10).moved, 0);
});
