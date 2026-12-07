import { describe, it, expect } from 'vitest';
import { createConfirm } from './confirmSheet';

function fakeView() {
  const shown: string[] = [];
  let answer: ((ok: boolean) => void) | null = null;
  return {
    shown,
    view: { show(r: { title: string; text: string }, a: (ok: boolean) => void) { shown.push(r.title); answer = a; }, hide() { answer = null; } },
    reply(ok: boolean) { answer!(ok); },
  };
}

describe('confirmSheet', () => {
  it('liefert die Antwort', async () => {
    const f = fakeView(); const ask = createConfirm(f.view);
    const p = ask({ title: 'A', text: 'x' }); f.reply(true);
    expect(await p).toBe(true);
  });
  it('zweite Frage wartet auf die erste', async () => {
    const f = fakeView(); const ask = createConfirm(f.view);
    const p1 = ask({ title: 'A', text: '' }); const p2 = ask({ title: 'B', text: '' });
    expect(f.shown).toEqual(['A']);
    f.reply(false); expect(await p1).toBe(false);
    await Promise.resolve(); await Promise.resolve();
    expect(f.shown).toEqual(['A', 'B']);
    f.reply(true); expect(await p2).toBe(true);
  });
  it('Fehler der Ansicht ergibt false', async () => {
    const ask = createConfirm({ show() { throw new Error('x'); }, hide() {} });
    expect(await ask({ title: 'A', text: '' })).toBe(false);
  });
});
