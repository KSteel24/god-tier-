/** Hält den Bildschirm wach (Heute-Modus unterwegs). Nur auf Wunsch, Wiederaufnahme nur solange der Wunsch besteht. */
export class ScreenWakeGuard {
  private wanted = false;
  private sentinel: WakeLockSentinel | null = null;

  constructor(private readonly nav: Navigator = navigator, private readonly doc: Document = document) {}

  get supported(): boolean { return 'wakeLock' in this.nav; }
  get active(): boolean { return this.sentinel !== null; }

  async enable(): Promise<boolean> {
    if (!this.supported) return false;
    if (this.wanted) return this.active;
    if (!(await this.acquire())) return false;
    this.wanted = true;
    this.doc.addEventListener('visibilitychange', this.onVisible);
    return true;
  }

  async disable(): Promise<void> {
    this.wanted = false;
    this.doc.removeEventListener('visibilitychange', this.onVisible);
    const s = this.sentinel;
    this.sentinel = null;
    if (s) await s.release().catch(() => {});
  }

  private async acquire(): Promise<boolean> {
    const old = this.sentinel;
    try {
      const s = await this.nav.wakeLock.request('screen');
      this.sentinel = s;
      s.addEventListener?.('release', () => { if (this.sentinel === s) this.sentinel = null; });
      if (old && old !== s) void old.release().catch(() => {});
      return true;
    } catch {
      this.sentinel = null;
      return false;
    }
  }

  private onVisible = (): void => {
    if (this.wanted && this.doc.visibilityState === 'visible') void this.acquire();
  };
}
