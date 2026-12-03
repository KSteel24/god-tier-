import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, memoryBackend, openStore } from '../src/lib/store.js';

test('saveCheckin ergänzt am selben Tag, lehnt Ungültiges ab; Notiz anlegen und löschen', async () => {
  const s = createStore(memoryBackend());
  await s.saveCheckin({ day: '2026-12-02', sleep: 4 });
  await s.saveCheckin({ day: '2026-12-02', stress: 2 });
  assert.deepEqual(await s.listCheckins(), [{ day: '2026-12-02', sleep: 4, stress: 2 }]);
  await assert.rejects(s.saveCheckin({ day: '2026-12-02' }));
  const id = await s.addNote({ day: '2026-12-02', text: 'Mail an Chef' });
  assert.equal((await s.listNotes())[0].text, 'Mail an Chef');
  await s.deleteNote(id);
  assert.equal((await s.listNotes()).length, 0);
  await assert.rejects(s.addNote({ day: '2026-12-02', text: '  ' }));
});

test('listCheckins sortiert nach Tag aufsteigend', async () => {
  const s = createStore(memoryBackend());
  await s.saveCheckin({ day: '2026-12-03', sleep: 1 });
  await s.saveCheckin({ day: '2026-12-01', sleep: 2 });
  assert.deepEqual((await s.listCheckins()).map((c) => c.day), ['2026-12-01', '2026-12-03']);
});

test('exportAll trägt App-Name und Version, wipe leert, ohne IndexedDB persistent false', async () => {
  const s = createStore(memoryBackend());
  await s.saveCheckin({ day: '2026-12-02', sleep: 3 });
  await s.addNote({ day: '2026-12-02', text: 'x' });
  const x = await s.exportAll();
  assert.deepEqual([x.app, x.version, x.checkins.length, x.notes.length], ['calmpulse', 1, 1, 1]);
  assert.ok(!Number.isNaN(Date.parse(x.exportedAt)));
  await s.wipe();
  const y = await s.exportAll();
  assert.deepEqual([y.checkins.length, y.notes.length], [0, 0]);
  assert.equal((await openStore('t')).persistent, false);
});

test('Notiz mit unlockAt behält die Freigabezeit, ungültige Zeit wird abgelehnt', async () => {
  const s = createStore(memoryBackend());
  const when = new Date(2026, 11, 4, 9).toISOString();
  await s.addNote({ day: '2026-12-03', text: 'Tresor', unlockAt: when });
  await s.addNote({ day: '2026-12-03', text: 'offen' });
  const notes = await s.listNotes();
  assert.equal(notes.find((n) => n.text === 'Tresor').unlockAt, when);
  assert.equal('unlockAt' in notes.find((n) => n.text === 'offen'), false);
  await assert.rejects(s.addNote({ day: '2026-12-03', text: 'x', unlockAt: 'morgen' }), /Freigabezeit/);
});
