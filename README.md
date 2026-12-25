# nebelstochern.app

„Nicht im Nebel stochern!“ Webseite zum Üben von Chorstimmen. Sie spielt Lieder in ABC-Notation ab, mit Übe-Modi für die eigene Stimme (Lernen, Mitsingen, Auswendig) und einstellbarem Tempo.

Lieder werden nirgends gespeichert. Das Lied steckt komprimiert hinter dem `#` im Link oder QR-Code, und diesen Teil schickt der Browser nicht an den Server.

## Starten

```sh
npm install
npm run dev      # http://localhost:5173, im WLAN auch vom Handy erreichbar
npm test
npm run build    # fertige Webseite in dist/
```

`dist/` ist eine rein statische Seite und läuft auf jedem Webspace, auch in einem Unterordner. Mit `https` ausliefern, sonst funktionieren „Link kopieren“, „Link senden“ und das Wachhalten des Bildschirms nicht.

## Ein Lied verschicken

1. ABC-Text auf der Startseite einfügen und „Lied öffnen“ wählen.
2. „Teilen“ wählen: Link kopieren oder QR-Code speichern.

Ohne Browser geht es auch:

```sh
npm run -s link -- beispiele/stille-nacht.abc https://deine-seite.example/
```

QR-Codes sind bis etwa 1.000 Zeichen gut scannbar und gehen technisch bis 2.953. Darüber gibt es nur den Link. Links zeigen fest auf die Adresse, unter der sie erstellt wurden: erst veröffentlichen, dann verschicken.

## Veröffentlichen (Cloudflare)

Die Seite läuft als Cloudflare Worker mit statischen Dateien (`wrangler.jsonc`). Cloudflare ist mit dem GitHub-Repo verbunden und veröffentlicht bei jedem Push auf `main` neu.

- Build-Befehl: `npm run build`
- Deploy-Befehl: `npx wrangler deploy`
- Domain: im Worker unter „Settings > Domains & Routes“ als Custom Domain eintragen.

`public/_headers` setzt die Sicherheits-Header. Sie erlauben nur Dateien von der eigenen Adresse.

## Logo

`logo/` enthält Logo, Zeichen und App-Symbol als SVG und PNG, auch für dunklen Grund. `public/` enthält die Fassungen, die die Webseite nutzt.

## Lizenzen

`npm run build` schreibt die Lizenztexte der Bausteine nach `public/lizenzen.txt`. Sie müssen mit ausgeliefert werden und sind auf der Startseite verlinkt.

Für Lieder gilt: Vor dem Verschicken prüfen, ob Komposition, Text und Chorsatz frei sind oder eine Erlaubnis vorliegt.

## ABC-Hinweise

- Jede Stimme ist ein `V:`. Den angezeigten Namen setzt `name="Sopran"`. Vier Stimmen ohne Namen heißen Sopran, Alt, Tenor, Bass.
- `B` ist das deutsche H, `_B` das deutsche B. Vorzeichen der Tonart (`K:`) gelten automatisch.
- Das Grundtempo steht in `Q:`, zum Beispiel `Q:1/4=80`. Fehlt es, gelten 90 Schläge pro Minute.
