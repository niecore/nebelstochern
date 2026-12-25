# nebelstochern.app

Statische Webseite (Vite, reines JavaScript, kein Framework), die Chorlieder in ABC-Notation abspielt. Oberfläche und Dokumentation sind deutsch.

## Vorgaben
- Lieder nie speichern: kein Server, keine Datenbank, kein localStorage. Das Lied lebt nur im URL-Fragment (`#`).
- Keine Lieder in die Webseite einbauen. `beispiele/` dient nur Tests und Doku.
- Nur abspielen: kein Chorleiter-Modus, kein Noteneditor. ABC kommt von außerhalb über das Textfeld.
- Keine Anfragen an fremde Server zur Laufzeit. Schrift liegt bei, Klang wird erzeugt.
- Kein Web-Manifest: „Zum Startbildschirm“ soll den Lied-Link behalten.
- `public/lizenzen.txt` und der Link darauf müssen bleiben. Neue Abhängigkeiten in `scripts/lizenzen.js` eintragen.
- `impressum.html` und die Links darauf (Startseite und unter den Noten) müssen bleiben.
- Verschickte Links müssen gültig bleiben. Ändert sich das Format, neue Versionsziffer vergeben und `1` weiter lesen können.

## Aufbau
- `src/link.js`: Lied <-> Fragment. Format `1` + base64url(deflate-raw(UTF-8)). Läuft auch in Node.
- `src/song.js`: abcjs einlesen und zeichnen, daraus Töne und Markierungspositionen. Zeiteinheit: ganze Noten, Wiederholungen ausgeschrieben.
- `src/player.js`: Web-Audio-Scheduler. Eine GainNode je Stimme, Tempo und Schleife zur Laufzeit änderbar. Kennt kein DOM.
- `src/main.js`: Oberfläche.

## Gestaltung
Entwurf „A1 Liederbuch“: weiß, Schrift Vollkorn, jede Stimme hat eine Farbe. Die Farbstärke der Noten zeigt die Lautstärke (laut, leise, aus). Die Lautstärke folgt allein aus dem Übe-Modus und ist bewusst nicht einstellbar. Tippflächen mindestens 44 px. Notenzeilen werden nach gemessener Taktbreite umgebrochen (`src/umbruch.js`), die aktuelle Zeile rückt beim Abspielen nach oben. Am Handy liegt unten nur eine schmale Leiste, die Regler klappen darüber auf; am großen Bildschirm steht alles in einer Leiste. Üben: erst „Meine Stimme“ wählen, dann Lernen (nur eigene Stimme), Mitsingen (alle, eigene laut) oder Auswendig (eigene stumm).

Logo: erfundene Note mit verknotetem Hals, einfarbig `#1A2036` (auf dunklem Grund weiß), Schrift Vollkorn 600. Bewusst ohne Farbakzent, Verlauf oder Schein.

## Befehle
`npm run dev`, `npm test`, `npm run build`
