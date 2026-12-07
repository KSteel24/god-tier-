export interface ConfirmRequest { title: string; text: string }
export interface ConfirmView {
  show(req: ConfirmRequest, answer: (ok: boolean) => void): void;
  hide(): void;
}

/** Fragen laufen nacheinander. Jede Frage antwortet genau einmal, Fehler und Schließen ergeben false. */
export function createConfirm(view: ConfirmView): (req: ConfirmRequest) => Promise<boolean> {
  let tail: Promise<unknown> | null = null;
  const one = (req: ConfirmRequest) =>
    new Promise<boolean>((resolve) => {
      let done = false;
      const answer = (ok: boolean) => {
        if (done) return;
        done = true;
        try { view.hide(); } catch { /* Ansicht schon weg */ }
        resolve(ok);
      };
      try { view.show(req, answer); } catch { answer(false); }
    });
  return (req) => {
    const next = tail ? tail.then(() => one(req)) : one(req);
    const mine = next.then(() => undefined);
    tail = mine;
    void mine.then(() => { if (tail === mine) tail = null; });
    return next;
  };
}

/** Blatt am unteren Rand im Boarding-Pass-Stil. Nein hat den Fokus. */
export function domConfirmView(doc: Document): ConfirmView {
  let root: HTMLElement | null = null;
  let back: HTMLElement | null = null;
  let onKey: ((e: KeyboardEvent) => void) | null = null;
  return {
    show(req, answer) {
      back = doc.activeElement as HTMLElement | null;
      root = doc.createElement('div');
      root.className = 'confirm-sheet';
      root.setAttribute('role', 'alertdialog');
      root.setAttribute('aria-modal', 'true');
      const card = doc.createElement('div');
      card.className = 'confirm-card';
      const h = doc.createElement('h2');
      h.textContent = req.title;
      card.append(h);
      for (const line of req.text.split('\n').filter((l) => l.trim())) {
        const p = doc.createElement('p');
        p.textContent = line;
        card.append(p);
      }
      const row = doc.createElement('div');
      row.className = 'confirm-row';
      const no = doc.createElement('button');
      no.dataset.ans = 'no'; no.textContent = 'Nein';
      const yes = doc.createElement('button');
      yes.dataset.ans = 'yes'; yes.textContent = 'Ja';
      no.addEventListener('click', () => answer(false));
      yes.addEventListener('click', () => answer(true));
      row.append(no, yes);
      card.append(row);
      root.append(card);
      root.addEventListener('click', (e) => { if (e.target === root) answer(false); });
      onKey = (e) => {
        if (e.key === 'Escape') answer(false);
        if (e.key === 'Tab') { e.preventDefault(); (doc.activeElement === no ? yes : no).focus(); }
      };
      doc.addEventListener('keydown', onKey);
      doc.body.append(root);
      no.focus();
    },
    hide() {
      if (onKey) doc.removeEventListener('keydown', onKey);
      onKey = null;
      root?.remove(); root = null;
      back?.focus?.(); back = null;
    },
  };
}
