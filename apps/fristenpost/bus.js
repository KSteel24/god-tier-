// Winziger Ereignisverteiler: Ansichten kennen einander nicht, sie hören auf Ereignisse.
const handlers = new Map();
export const bus = {
  on(ev, fn) { (handlers.get(ev) ?? handlers.set(ev, []).get(ev)).push(fn); },
  emit(ev, ...args) { for (const fn of handlers.get(ev) ?? []) fn(...args); },
};
