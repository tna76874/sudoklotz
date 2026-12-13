# Sudoklotz

Ein Block-Puzzle auf einem 9×9-Raster, inspiriert vom bekannten Spielprinzip
„Klötze setzen + Sudoku-Raster“: Ziehe Klötze aufs Feld. Ist eine Reihe, eine
Spalte oder eines der neun 3×3-Quadrate voll, wird sie geräumt und bringt
Punkte. Mehrere Räumungen auf einmal und Serien über mehrere Züge geben Bonus.
Das Spiel endet, wenn keiner der angebotenen Klötze mehr passt.

- Vanilla JS, gebaut mit [Vite](https://vite.dev)
- PWA: installierbar, läuft offline (Service Worker via `vite-plugin-pwa`)
- Klotzfarbe wählbar (8 Vorauswahlen + eigene Farbe, Standard: ruhiges Blau)
- Spielstand und Rekord bleiben im `localStorage` erhalten
- Eigener Name, eigene Grafik, eigener Code. Übernommen ist nur das Spielprinzip,
  das nicht geschützt ist.

## Entwicklung

Auf dem Host werden nur `make` und `docker` (oder `podman`) gebraucht. Alles
andere läuft in Wegwerf-Containern (`node:22-alpine`).

```sh
make help      # Übersicht
make dev       # Dev-Server mit Hot Reload → http://localhost:5173
make test      # Unit-Tests (Vitest)
make build     # statische Seite nach ./dist
make preview   # gebaute Seite ansehen → http://localhost:5173
make image     # Produktions-Image (nginx)
make run       # Produktions-Image starten → http://localhost:8080
make stop      # … und wieder stoppen
make icons     # App-Icons neu erzeugen
make lock      # package-lock.json aktualisieren
make clean     # dist, node_modules, npm-Cache löschen
```

`node_modules` und der npm-Cache (`.npm-cache`) liegen im Projektordner und
werden mit `make clean` restlos entfernt. Podman wird automatisch genutzt, wenn
kein `docker` vorhanden ist (`make DOCKER=podman …` erzwingt es).

## CI/CD (GitHub Actions)

| Workflow     | Auslöser               | Was passiert                                                 |
| ------------ | ---------------------- | ------------------------------------------------------------ |
| `ci.yml`     | PRs, Pushes ≠ `main`   | `make ci` (Tests + Build) und `make image`                   |
| `pages.yml`  | Push auf `main`        | Tests + Build mit passendem Basis-Pfad → GitHub Pages        |
| `docker.yml` | Tag `v*` / manuell     | Produktions-Image nach `ghcr.io/<owner>/<repo>`              |

Einmalig im GitHub-Repo: **Settings → Pages → Source: „GitHub Actions“**.

Der Basis-Pfad (`/<repo>/` bei GitHub Pages) kommt aus `actions/configure-pages`
und wird als `BASE_PATH` an Vite übergeben. Lokal: `make build BASE_PATH=/foo/`.

## Projektstruktur

```
src/game.js        Spiellogik (ohne DOM, getestet)
src/pieces.js      Klotzformen inkl. Drehungen/Spiegelungen
src/themes.js      Farb-Vorauswahlen für die Klötze
src/main.js        UI, Drag & Drop, Speichern
src/style.css      Gestaltung
tests/             Vitest
scripts/           Icon-Generator
docker/nginx.conf  Webserver-Konfiguration fürs Image
```
