// Start der App: Ansichten verdrahten, dann den ersten Zustand zeichnen. Alles lokal, kein Netz.
import { initConfirm } from './confirm.js';
import { initEdit } from './edit.js';
import { initDetail } from './detail.js';
import { initCele } from './cele.js';
import { initMore } from './more.js';
import { initAtlas } from './atlas.js';
import { initToday, render as renderToday } from './today.js';
import { initShell } from './shell.js';

initConfirm();
initEdit();
initDetail();
initCele();
initMore();
initAtlas();
initToday();
initShell();
renderToday();
