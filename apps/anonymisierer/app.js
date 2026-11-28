// Start der App: Ansichten verdrahten, dann den ersten Zustand zeichnen. Alles lokal, kein Netz.
import { initProtect, analyze } from './protect.js';
import { initRestore, setRMode } from './restore.js';
import { initMore } from './more.js';
import { initVanish } from './vanish.js';
import { initShell } from './shell.js';

initMore();      // lädt zuerst die eigenen Begriffe, die die Erkennung braucht
initProtect();
initRestore();
initVanish();
initShell();
analyze();
setRMode('before');
