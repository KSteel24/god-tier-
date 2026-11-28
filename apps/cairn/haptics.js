// Taptic-Rückmeldung auf dem iPhone: In Safari löst das Umschalten eines Schalters (<input type="checkbox" switch>) ein feines Klicken aus.
// Wir schalten einen unsichtbaren Schalter per Programm um. iOS erlaubt das nur als Antwort auf eine Berührung: Das Loslassen gibt Rückmeldung,
// das spätere Aufsetzen nur manchmal. Anderswo passiert nichts. Wirft nie.
export function createHaptics(doc = document) {
  const label = doc.createElement('label');
  label.className = 'hap'; label.setAttribute('aria-hidden', 'true');
  const input = doc.createElement('input');
  input.type = 'checkbox'; input.setAttribute('switch', ''); input.tabIndex = -1;
  label.append(input); doc.body.append(label);
  let count = 0;
  return {
    get count() { return count; },
    tap() { try { label.click(); count++; label.dataset.count = String(count); } catch { /* egal */ } },
  };
}
