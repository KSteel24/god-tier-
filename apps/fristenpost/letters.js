// Briefvorlagen nach DSGVO. Reine Funktionen: Daten rein, Text raus. Fehlende Angaben bleiben als [PLATZHALTER] stehen
// und werden der Oberfläche gemeldet. Keine Rechtsberatung.
import { formatDE, formatLong } from './dates.js';

/** Die sechs Rechte. months = Antwortfrist in Monaten (Art. 12 Abs. 3 DSGVO). */
export const LETTER_TYPES = [
  { id: 'auskunft', title: 'Auskunft', short: 'Welche Daten haben die über mich?', basis: 'Art. 15 DSGVO', icon: 'search', months: 1, detailLabel: 'Ergänzung (optional)', detailHint: 'Zum Beispiel: nur Daten seit 2022, oder Gespräche mit dem Kundenservice.', detailRequired: false },
  { id: 'loeschung', title: 'Löschung', short: 'Meine Daten sollen weg.', basis: 'Art. 17 DSGVO', icon: 'trash', months: 1, detailLabel: 'Grund (optional)', detailHint: 'Zum Beispiel: Ich nutze den Dienst nicht mehr.', detailRequired: false },
  { id: 'berichtigung', title: 'Berichtigung', short: 'Falsche Daten korrigieren.', basis: 'Art. 16 DSGVO', icon: 'edit', months: 1, detailLabel: 'Was ist falsch, was ist richtig?', detailHint: 'Zum Beispiel: Geburtsdatum falsch gespeichert, richtig ist der 01.02.1990.', detailRequired: true },
  { id: 'werbewiderspruch', title: 'Werbung stoppen', short: 'Keine Werbung mehr.', basis: 'Art. 21 Abs. 2 und 3 DSGVO', icon: 'mute', months: 1, detailLabel: 'Ergänzung (optional)', detailHint: 'Zum Beispiel: gilt für E-Mail, Post und Telefon.', detailRequired: false },
  { id: 'widerruf', title: 'Einwilligung widerrufen', short: 'Eine Zustimmung zurücknehmen.', basis: 'Art. 7 Abs. 3 DSGVO', icon: 'undo', months: 1, detailLabel: 'Wofür hattest du eingewilligt? (optional)', detailHint: 'Zum Beispiel: Newsletter, Kundenprogramm, Cookies.', detailRequired: false },
  { id: 'portabilitaet', title: 'Daten mitnehmen', short: 'Meine Daten in einem lesbaren Format.', basis: 'Art. 20 DSGVO', icon: 'export', months: 1, detailLabel: 'Ergänzung (optional)', detailHint: 'Zum Beispiel: Übermittlung direkt an einen neuen Anbieter.', detailRequired: false, note: 'Gilt nur, wenn die Verarbeitung auf Einwilligung oder Vertrag beruht und automatisiert erfolgt.' },
];

/** Nächste Stufen, wenn die Frist verstreicht. */
export const ESCALATIONS = [
  { id: 'erinnerung', title: 'Erinnerung', short: 'Frist ist abgelaufen, noch einmal nachfassen.', basis: 'Art. 12 Abs. 3 DSGVO', icon: 'bell' },
  { id: 'beschwerde', title: 'Beschwerde', short: 'An die Datenschutz-Aufsichtsbehörde.', basis: 'Art. 77 DSGVO', icon: 'scale' },
];

export const typeById = (id) => [...LETTER_TYPES, ...ESCALATIONS].find((t) => t.id === id);

export const SEND_VIA = [
  { id: 'einschreiben', label: 'Einschreiben', line: 'Per Einschreiben' },
  { id: 'post', label: 'Brief', line: '' },
  { id: 'email', label: 'E-Mail', line: 'Per E-Mail' },
  { id: 'formular', label: 'Kontaktformular', line: 'Über Ihr Kontaktformular' },
];

export const PH = {
  name: '[IHR NAME]', address: '[IHRE ANSCHRIFT]', recipient: '[EMPFÄNGER]', recipientAddress: '[ANSCHRIFT DES EMPFÄNGERS]',
  place: '[ORT]', authority: '[AUFSICHTSBEHÖRDE]', authorityAddress: '[ANSCHRIFT DER BEHÖRDE]', detail: '[ANGABE ERGÄNZEN]', // leak-ok: Platzhaltertexte
};

const has = (s) => typeof s === 'string' && s.trim().length > 0;
const val = (s, ph) => (has(s) ? s.trim() : ph);
const lines = (s, ph) => (has(s) ? s.trim().split(/\r?\n/).map((l) => l.trim()).filter(Boolean).join('\n') : ph);
const viaLine = (id) => SEND_VIA.find((v) => v.id === id)?.line ?? '';

/** Frist als Satzteil: bekannt ("bis spätestens zum 28.12.2026") oder offen. */
const within = (due) => (due ? `innerhalb eines Monats nach Eingang dieses Schreibens, also bis spätestens zum ${formatDE(due)}` : 'innerhalb eines Monats nach Eingang dieses Schreibens');

const REF = (d) => (has(d.ref) ? `Zur Zuordnung nenne ich: ${d.ref.trim()}.` : '');
const join = (...paras) => paras.filter(Boolean).join('\n\n');

// ---------- Texte je Anliegen ----------
const BODY = {
  auskunft: (d) => join(
    'hiermit beantrage ich nach Art. 15 DSGVO Auskunft darüber, ob Sie mich betreffende personenbezogene Daten verarbeiten. Falls ja, bitte ich um Auskunft über:',
    [
      '1. die personenbezogenen Daten, die Sie über mich verarbeiten, und eine Kopie dieser Daten (Art. 15 Abs. 3 DSGVO),',
      '2. die Verarbeitungszwecke,',
      '3. die Kategorien der verarbeiteten Daten,',
      '4. die Empfänger oder Kategorien von Empfängern, gegenüber denen die Daten offengelegt wurden oder werden,',
      '5. die geplante Speicherdauer oder, falls das nicht möglich ist, die Kriterien für ihre Festlegung,',
      '6. das Bestehen meiner Rechte auf Berichtigung, Löschung, Einschränkung der Verarbeitung und Widerspruch sowie meines Beschwerderechts bei einer Aufsichtsbehörde,',
      '7. die Herkunft der Daten, soweit Sie diese nicht bei mir erhoben haben,',
      '8. das Bestehen einer automatisierten Entscheidungsfindung einschließlich Profiling und aussagekräftige Informationen über die involvierte Logik sowie Tragweite und Auswirkungen,',
      '9. bei Übermittlung in ein Drittland die geeigneten Garantien nach Art. 46 DSGVO (Art. 15 Abs. 2 DSGVO).',
    ].join('\n'),
    has(d.detail) ? `Ergänzend: ${d.detail.trim()}` : '',
    REF(d),
    `Bitte antworten Sie ${within(d.due)} (Art. 12 Abs. 3 DSGVO) und bestätigen Sie mir den Eingang dieses Schreibens.`,
  ),
  loeschung: (d) => join(
    'hiermit fordere ich Sie nach Art. 17 Abs. 1 DSGVO auf, alle mich betreffenden personenbezogenen Daten unverzüglich zu löschen und mir die Löschung zu bestätigen.',
    has(d.detail) ? `Grund: ${d.detail.trim()}` : '',
    'Haben Sie Daten an Dritte weitergegeben, bitte ich um Mitteilung der Empfänger und darum, diese über die Löschung zu unterrichten (Art. 19 DSGVO). Soweit Sie Daten aufgrund gesetzlicher Aufbewahrungspflichten behalten müssen, bitte ich um Mitteilung, welche Daten betroffen sind, und um deren Einschränkung der Verarbeitung (Art. 18 DSGVO).',
    REF(d),
    `Bitte erledigen Sie dies ${within(d.due)} (Art. 12 Abs. 3 DSGVO). Sollten Sie meinem Antrag nicht entsprechen, nennen Sie mir bitte die Gründe und die Möglichkeit der Beschwerde bei einer Aufsichtsbehörde (Art. 12 Abs. 4 DSGVO).`,
  ),
  berichtigung: (d) => join(
    'hiermit verlange ich nach Art. 16 DSGVO die unverzügliche Berichtigung unrichtiger, mich betreffender personenbezogener Daten.',
    `Unrichtig ist: ${val(d.detail, PH.detail)}`,
    'Haben Sie die Daten an Dritte weitergegeben, bitte ich um Mitteilung der Berichtigung an diese Empfänger und um Information, an wen die Daten gegangen sind (Art. 19 DSGVO).',
    REF(d),
    `Bitte bestätigen Sie mir die Berichtigung ${within(d.due)} (Art. 12 Abs. 3 DSGVO).`,
  ),
  werbewiderspruch: (d) => join(
    'hiermit widerspreche ich nach Art. 21 Abs. 2 DSGVO der Verarbeitung meiner personenbezogenen Daten für Zwecke der Direktwerbung, einschließlich Profiling, soweit es mit solcher Werbung in Verbindung steht.',
    'Nach Art. 21 Abs. 3 DSGVO dürfen meine Daten für diese Zwecke nicht mehr verarbeitet werden. Bitte nehmen Sie mich in allen Verteilern und bei allen Kanälen (Post, E-Mail, Telefon, Messenger) aus der Werbung und vermerken Sie den Widerspruch dauerhaft, damit meine Daten nicht erneut genutzt werden.',
    has(d.detail) ? `Ergänzend: ${d.detail.trim()}` : '',
    REF(d),
    `Bitte bestätigen Sie mir die Umsetzung ${within(d.due)}.`,
  ),
  widerruf: (d) => join(
    `hiermit widerrufe ich meine Einwilligung zur Verarbeitung meiner personenbezogenen Daten${has(d.detail) ? ` (${d.detail.trim()})` : ''} mit Wirkung für die Zukunft (Art. 7 Abs. 3 DSGVO). Die Rechtmäßigkeit der Verarbeitung bis zum Widerruf bleibt unberührt.`,
    'Bitte stellen Sie die Verarbeitung auf Grundlage dieser Einwilligung ein und löschen Sie die Daten, sofern keine andere Rechtsgrundlage besteht (Art. 17 Abs. 1 lit. b DSGVO). Bitte teilen Sie mir mit, auf welche Rechtsgrundlage Sie sich gegebenenfalls weiter stützen.',
    REF(d),
    `Bitte bestätigen Sie mir den Widerruf ${within(d.due)} (Art. 12 Abs. 3 DSGVO).`,
  ),
  portabilitaet: (d) => join(
    'hiermit beantrage ich nach Art. 20 Abs. 1 DSGVO, die mich betreffenden personenbezogenen Daten, die ich Ihnen bereitgestellt habe, in einem strukturierten, gängigen und maschinenlesbaren Format zu erhalten. Soweit technisch machbar, bitte ich um direkte Übermittlung an den Verantwortlichen, den ich Ihnen benenne (Art. 20 Abs. 2 DSGVO).',
    has(d.detail) ? `Ergänzend: ${d.detail.trim()}` : '',
    REF(d),
    `Bitte stellen Sie die Daten ${within(d.due)} bereit (Art. 12 Abs. 3 DSGVO).`,
  ),
  erinnerung: (d) => join(
    `mit Schreiben vom ${d.sentDate ? formatDE(d.sentDate) : '[DATUM DES SCHREIBENS]'} habe ich bei Ihnen mein Recht nach ${d.origBasis ?? '[RECHTSGRUNDLAGE]'} geltend gemacht (${d.origTitle ?? '[ANLIEGEN]'}). Die Frist nach Art. 12 Abs. 3 DSGVO ist ${d.due ? `am ${formatDE(d.due)}` : 'inzwischen'} abgelaufen. Eine vollständige Antwort liegt mir nicht vor.`,
    `Ich bitte Sie, mein Anliegen bis zum ${d.remindUntil ? formatDE(d.remindUntil) : '[FRIST]'} vollständig zu erledigen und mir dies zu bestätigen.`,
    'Anderenfalls werde ich mich an die zuständige Datenschutz-Aufsichtsbehörde wenden (Art. 77 DSGVO).',
    REF(d),
  ),
  beschwerde: (d) => join(
    `hiermit erhebe ich Beschwerde nach Art. 77 DSGVO gegen ${val(d.subjectName, '[VERANTWORTLICHER]')}${has(d.subjectAddress) ? `, ${d.subjectAddress.trim().replace(/\r?\n/g, ', ')}` : ''}.`,
    `Sachverhalt: Am ${d.sentDate ? formatDE(d.sentDate) : '[DATUM]'} habe ich bei dem Verantwortlichen mein Recht nach ${d.origBasis ?? '[RECHTSGRUNDLAGE]'} geltend gemacht (${d.origTitle ?? '[ANLIEGEN]'}). Die Frist nach Art. 12 Abs. 3 DSGVO endete am ${d.due ? formatDE(d.due) : '[FRIST]'}.${d.reminded ? ' Auch auf meine Erinnerung hin hat der Verantwortliche nicht vollständig geantwortet.' : ''} Eine ordnungsgemäße Antwort habe ich nicht erhalten.`,
    'Ich bitte Sie, den Vorgang zu prüfen und gegenüber dem Verantwortlichen die erforderlichen Maßnahmen zu ergreifen.',
    `Anlagen: Kopie meines Schreibens vom ${d.sentDate ? formatDE(d.sentDate) : '[DATUM]'}${d.reminded ? ', Kopie meiner Erinnerung' : ''}, Versandnachweis.`,
    REF(d),
  ),
};

const SUBJECT = {
  auskunft: 'Auskunftsersuchen nach Art. 15 DSGVO',
  loeschung: 'Löschungsverlangen nach Art. 17 DSGVO',
  berichtigung: 'Berichtigung nach Art. 16 DSGVO',
  werbewiderspruch: 'Widerspruch gegen Direktwerbung nach Art. 21 Abs. 2 DSGVO',
  widerruf: 'Widerruf meiner Einwilligung nach Art. 7 Abs. 3 DSGVO',
  portabilitaet: 'Datenübertragung nach Art. 20 DSGVO',
  erinnerung: 'Erinnerung: Frist nach Art. 12 Abs. 3 DSGVO abgelaufen',
  beschwerde: 'Beschwerde nach Art. 77 DSGVO',
};

/**
 * Setzt den Brief zusammen.
 * @param {string} typeId
 * @param {{sender?:{name?:string,address?:string}, recipient?:{name?:string,address?:string}, ref?:string, detail?:string, date:string,
 *          place?:string, sentVia?:string, due?:string, sentDate?:string, origBasis?:string, origTitle?:string, remindUntil?:string,
 *          reminded?:boolean, subjectName?:string, subjectAddress?:string}} d
 * @returns {{subject:string, text:string, missing:string[]}}
 */
export function render(typeId, d) {
  if (!BODY[typeId]) throw new Error(`Unbekanntes Anliegen: ${typeId}`);
  const escal = typeId === 'beschwerde';
  const sender = d.sender ?? {}, rec = d.recipient ?? {};
  const subjectCore = SUBJECT[typeId];
  const subject = has(d.ref) && !escal ? `${subjectCore} (${d.ref.trim()})` : subjectCore;
  const to = escal
    ? `${val(rec.name, PH.authority)}\n${lines(rec.address, PH.authorityAddress)}`
    : `${val(rec.name, PH.recipient)}\n${lines(rec.address, PH.recipientAddress)}`;
  const via = viaLine(d.sentVia);
  const text = [
    `${val(sender.name, PH.name)}\n${lines(sender.address, PH.address)}`,
    to,
    `${val(d.place, PH.place)}, den ${formatDE(d.date)}`,
    via,
    `Betreff: ${subject}`,
    'Sehr geehrte Damen und Herren,',
    BODY[typeId](d),
    'Mit freundlichen Grüßen',
    val(sender.name, PH.name),
  ].filter((p) => p !== '').join('\n\n');
  const missing = [...new Set(text.match(/\[[A-ZÄÖÜ][^\]\n]*\]/g) ?? [])];
  return { subject, text, missing };
}

export const DISCLAIMER = 'Keine Rechtsberatung. Prüfe den Brief vor dem Versand; bei hohem Streitwert helfen Verbraucherzentrale oder Anwalt.';
export { formatLong };
