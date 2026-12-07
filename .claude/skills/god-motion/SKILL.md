---
name: god-motion
description: Bewegung für Oberflächen: Feder-Physik, gestaffelte Einblendungen, Scroll-Choreografie, taktile Mikro-Interaktionen, Performance und Reduced Motion. Immer zusammen mit ui-ux-core aktivieren bei UI-, Frontend- und Animations-Aufgaben.
---

# God-Motion

Bewegung antwortet auf Handlung oder erklärt Zustand. Ziel: 60 fps, ein gestalteter Moment statt Dauerbewegung.

## Physik
- Framer Motion (`motion`) mit Feder: `type: "spring", stiffness: 280, damping: 24, mass: 0.9`, oder Kurve `[0.22, 1, 0.36, 1]`. Eine Kurvenfamilie pro Projekt.
- Verboten: `transition-all`, lineares `ease-in-out`, Endlosschleifen und Wippen.

## Choreografie
- Listen, Bento-Raster und Hero erscheinen gestaffelt: `staggerChildren: 0.06`, `whileInView` mit `viewport={{ once: true, amount: 0.2 }}`. Nicht jeder Abschnitt gleich einblenden.
- Lenis (Smooth-Scroll) und GSAP ScrollTrigger (Parallax, Pinning, Text-Reveal) nur für lange Landingpages (Modus Überzeugen), nicht in Apps und Dashboards.

## Taktile Interaktion
- Nur für interaktive Elemente: Hover `whileHover={{ scale: 1.02, y: -2 }}` mit Licht- oder Randreaktion, Tap `whileTap={{ scale: 0.97 }}`. Nicht interaktive Karten bleiben ruhig.
- Pro Projekt genau eine Signature-Interaktion (magnetischer Button, Cursor-Spotlight, `layoutId`-Tab-Indikator, interaktives Canvas).

## Performance und Zugänglichkeit
- Nur `transform`, `opacity`, `clipPath` animieren, nie `width`, `height`, `top`, `left`, `margin`.
- `prefers-reduced-motion` zwingend: `useReducedMotion()`, bei Aktivierung Bewegung durch Überblendung oder Stillstand ersetzen. Dauer 150 bis 300 ms für Rückmeldungen.

## Lieferkette
Pakete (`motion`, `lenis`, `gsap`) nur mit Freigabe von Sir installieren, lokal bündeln, kein CDN. Abnahme über den Visual-Loop in ui-ux-core (Zustände nach Hover und Scroll im Screenshot belegen).
