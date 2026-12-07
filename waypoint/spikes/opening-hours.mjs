/** Hat ein OSM-Element ein nicht leeres Tag opening_hours? Ohne Tag gilt der Ort nie als geöffnet. */
export function hoursState(el) {
  const v = el?.tags?.opening_hours;
  return typeof v === 'string' && v.trim() !== '' ? 'tagged' : 'none';
}

/** Anteil der Elemente mit Öffnungszeiten-Tag. */
export function coverage(elements) {
  const total = elements.length;
  const withHours = elements.filter((e) => hoursState(e) === 'tagged').length;
  return { total, withHours, ratio: total ? withHours / total : 0 };
}
