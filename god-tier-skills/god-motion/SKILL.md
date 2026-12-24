---
name: god-motion
description: Physikalisch plausible UI-Animationen, Micro-Interactions, Scroll-Choreografien und performante 3D-Szenen mit CSS, motion/react, GSAP, ScrollTrigger, WebGL und Canvas. Nutzen bei "Animation", "Übergang", "Scroll-Effekt", "Micro-Interaction", "3D", "Shader", ruckelnder Bewegung.
---

# God-Motion

Bewegung nur mit Zweck: Rückmeldung, Aufmerksamkeit, Raumbezug. Gestaltung: `god-design-system`. Prüfung: `god-visual-qa`.

## Werkzeugwahl (das kleinste, das reicht)
| Aufgabe | Mittel |
|---|---|
| Hover, Tap, Ein- und Ausblenden | CSS-Transition oder `@keyframes` |
| Zustands- und Layoutwechsel in React, unterbrechbare Gesten | `motion/react` |
| Zeitleisten, Scroll-Choreografie | GSAP + ScrollTrigger |
| Viele Partikel, 3D, Shader | Canvas 2D oder WebGL (Three.js) |

Bibliotheken lokal installiert und gebündelt, nie per CDN. Installation nur nach Freigabe.

## Physik-Regeln (hart)
- Nur `transform`, `opacity` und `clip-path` animieren, nie `width`, `height`, `top`, `left`, `margin`. `clip-path` ist nicht überall compositor-beschleunigt: auf dem Gerät messen.
- Größenwechsel per `transform: scale` oder FLIP (messen, umsetzen, zurückrechnen).
- Kein `linear` für UI, nur Spring oder `cubic-bezier(0.22, 1, 0.36, 1)`. Ausnahme: `linear()` mit Stützpunkten als nachgebildete Feder, mit der Bezier-Kurve als Fallback. Scroll-gekoppelte Werte folgen dem Scroll direkt.
- Spring für Gesten und Unterbrechbares; Startwert ist der aktuelle Zustand, kein Sprung.

## Timings
| Fall | Dauer |
|---|---|
| Hover, Tap | 100–160 ms |
| Modal, Sheet, Ansicht | 280–400 ms |
| Exit | 30 % schneller als der Eintritt (Eintritt mal 0,7) |
| Stagger je Element | höchstens 40–60 ms |
| Gesamtdauer einer Choreografie | höchstens 500 ms |

## Pflicht: Barrierefreiheit und Aufräumen
- `prefers-reduced-motion`: CSS per `@media`, React per `useReducedMotion`, GSAP per `gsap.matchMedia()`. Bewegung raus, Überblendung darf bleiben.
- GSAP in `gsap.context()` anlegen und beim Abbau `revert()` aufrufen (beendet auch ScrollTrigger).
- WebGL und Three.js: Geometrien, Materialien, Texturen und Renderer mit `dispose()` freigeben, `requestAnimationFrame` abbrechen, Listener und Observer lösen.
- Szenen außerhalb des Sichtfelds oder in verstecktem Tab pausieren, `devicePixelRatio` auf höchstens 2 begrenzen.

## Vorgehen
1. Opus: Choreografie als Tabelle (Auslöser, Element, Eigenschaft, Dauer, Kurve, Verzögerung) plus reduzierte Variante; 3D- und Shader-Logik.
2. Sonnet: Umsetzung nach dieser Tabelle.
3. Haiku: `design_gate.py scan`, dann `god-visual-qa`.

## Abnahme
Unterbrechen mitten in der Animation springt nicht. 60 Bilder pro Sekunde auf dem Zielgerät im Performance-Profil gemessen, nicht geschätzt. Mit reduzierter Bewegung bleibt alles bedienbar. Mehrfaches Ein- und Aushängen hinterlässt keine laufenden Schleifen.

## Grenzen
`design_gate.py` erkennt nur Muster (Liste in `god-design-system`): Dauern, Kurven, Cleanup und Bildrate prüft es nicht. Diese Punkte im Review und auf dem Gerät belegen.
