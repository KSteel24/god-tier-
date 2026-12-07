export type GateState = 'world' | 'asking' | 'detail';
export interface DetailGate {
  readonly state: GateState;
  request(): Promise<GateState>;
}

/**
 * Schranke zwischen Weltkarte (nichts geht nach außen) und Detailkarte (Fremdhost).
 * Details laden nur nach ausdrücklicher Bestätigung. Ablehnen und Fehler im Dialog gelten als Nein.
 */
export function createDetailGate(confirm: () => Promise<boolean>): DetailGate {
  let state: GateState = 'world';
  return {
    get state() { return state; },
    async request() {
      if (state !== 'world') return state;
      state = 'asking';
      let ok = false;
      try { ok = await confirm(); } catch { ok = false; }
      state = ok ? 'detail' : 'world';
      return state;
    },
  };
}
