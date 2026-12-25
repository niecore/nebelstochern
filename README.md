<p align="center">
  <a href="https://nebelstochern.app">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="logo/logo-dunkler-grund.svg">
      <img src="logo/logo.svg" alt="nebelstochern.app" width="480">
    </picture>
  </a>
</p>

<p align="center">
  Chorstimmen üben, direkt im Browser.<br>
  <a href="https://nebelstochern.app"><strong>nebelstochern.app</strong></a>
</p>

## Worum es geht

Zu Hause eine Chorstimme zu üben ist mühsam, wenn kein Klavier dasteht oder das Notenlesen schwerfällt. Man stochert im Nebel. nebelstochern.app spielt den Chorsatz vor, hebt die eigene Stimme hervor und zeigt in den Noten, wo man gerade ist.

Eine Person fügt das Lied in [ABC-Notation](https://abcnotation.com) ein und verschickt einen Link oder QR-Code. Alle anderen tippen ihn an und üben, ohne Konto und ohne Installation.

![Dasselbe Lied in den drei Modi Lernen, Mitsingen und Auswendig](doku/modi.png)

| Modus | Du hörst | Du siehst |
|---|---|---|
| **Lernen** | nur deine Stimme | nur deine Zeile |
| **Mitsingen** | deine laut, die anderen leise | alle, die anderen blass |
| **Auswendig** | nur die anderen | alle, deine fast unsichtbar |

Dazu kommen einstellbares Tempo, Einzählen und das Wiederholen einzelner Takte.

## Lieder bleiben privat

Es gibt keine Datenbank. Das ganze Lied steckt komprimiert hinter dem `#` im Link, und diesen Teil schickt der Browser nicht an den Server.

Vor dem Verschicken bitte prüfen, ob Komposition, Text und Chorsatz frei sind oder eine Erlaubnis vorliegt.

## Ein Lied verschicken

1. ABC-Text auf der [Startseite](https://nebelstochern.app) einfügen und „Lied öffnen“ wählen.
2. „Teilen“ wählen: Link kopieren oder QR-Code speichern.

Ein vollständiges Beispiel mit vier Stimmen liegt in [`beispiele/stille-nacht.abc`](beispiele/stille-nacht.abc).

- Jede Stimme ist ein `V:`. Den angezeigten Namen setzt `name="Sopran"`. Vier Stimmen ohne Namen heißen Sopran, Alt, Tenor, Bass.
- `B` ist das deutsche H, `_B` das deutsche B. Vorzeichen der Tonart (`K:`) gelten automatisch.
- Das Grundtempo steht in `Q:`, zum Beispiel `Q:1/4=80`. Fehlt es, gelten 90 Schläge pro Minute.
- QR-Codes sind bis etwa 1.000 Zeichen gut scannbar und gehen technisch bis 2.953. Darüber gibt es nur den Link.

## Verwendete Bausteine

[abcjs](https://github.com/paulrosen/abcjs) (MIT), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT) und die Schrift [Vollkorn](https://github.com/FAlthausen/Vollkorn-Typeface) (SIL Open Font License 1.1). `npm run build` schreibt ihre Lizenztexte nach `public/lizenzen.txt`. Sie müssen mit ausgeliefert werden.

## Lizenz

[MIT](LICENSE)
