// Start der App: Ansichten verdrahten, dann den ersten Zustand zeichnen. Alles lokal, kein Netz.
import { initConfirm } from './confirm.js';
import { initMore } from './more.js';
import { initCompose } from './compose.js';
import { initCases } from './caselist.js';
import { initShell } from './shell.js';

initConfirm();
initMore();      // setzt das Profil in die Felder, bevor der Brief-Assistent es liest
initCompose();
initCases();
initShell();
