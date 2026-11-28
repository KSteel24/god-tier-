---
name: ios-pwa-standard
description: Technischer Standard für iOS-PWAs (iPhone): Browser-Reset, Safe Areas, Standalone-Modus, Eingabefelder, Service-Worker-Updates und Abnahme mit Beleg. Nutzen bei "PWA", "iPhone-App", "Safe Area", "Standalone", "Service Worker", "Home-Bildschirm". Layout, Design und Animation stehen in ios-pwa-design.
---

# iOS-PWA-Standard

Ziel: PWA, die auf dem iPhone wie eine App funktioniert. Kostenlos, lokal, keine externen Schriften oder CDNs, strenge CSP. `[prüfen]` heißt: nur auf dem Gerät belegbar, hier meist nur Chromium.

## Reset
- `html, body { overscroll-behavior-y: none }` [prüfen: wirkt auf iOS nicht sicher]. Verlässlicher: `body { overflow: hidden }` plus scrollender Container mit `height: 100dvh; overflow: auto; overscroll-behavior: contain`.
- Global `-webkit-tap-highlight-color: transparent` und `-webkit-text-size-adjust: 100%`. Bedienelemente: `user-select: none; -webkit-touch-callout: none; touch-action: manipulation`. Lesetext, Eingaben und Code bleiben auswählbar.
- `input`, `select`, `textarea` mindestens 16 px (sonst zoomt Safari hinein). Zoom nie sperren (`user-scalable=no` verboten).

## Standalone und Safe Areas
- Viewport mit `viewport-fit=cover`. Das Manifest mit `display: "standalone"` ist maßgeblich (iOS 16.4 bis 18). Dazu `apple-mobile-web-app-capable` (nötig für Startbilder), `apple-mobile-web-app-title`, `apple-touch-icon` 180 px deckend.
- Statusleiste `black-translucent`: Text immer weiß, nur mit dunklem Grund darunter, sonst `default`.
- Fixierte Leisten: Padding mit `env(safe-area-inset-top)` und `-bottom`, quer auch links und rechts. Höhen in `dvh`, nie `100vh`.

## Betrieb
- Service Worker lädt beim Installieren mit `cache: "reload"` (sonst landen alte Dateien aus dem HTTP-Cache im neuen Cache). Version sichtbar anzeigen, Update-Hinweis zeigen. Update unter `max-age=600` simulieren: neue Version erscheint nach zwei Neustarts.
- Offline lauffähig, keine externen Anfragen. iOS hat kein Installationsfenster: eigenen Hinweis "Teilen, Zum Home-Bildschirm" anzeigen.

## Abnahme (Beleg zeigen)
Tests, dann Browsermessung (Ziele mindestens 44 px, Eingaben mindestens 16 px, Safe-Area-Regeln da, keine externen Anfragen), dann Gerät. Nur Chromium gelaufen: "ungeprüft auf iOS" melden.
