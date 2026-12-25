// Sammelt die Lizenztexte der mitgelieferten Bausteine in public/lizenzen.txt (läuft vor jedem Build).
import { readFile, writeFile } from 'node:fs/promises';

const read = (p) => readFile(new URL(`../node_modules/${p}`, import.meta.url), 'utf8');
const mit = (await read('abcjs/LICENSE.md')).trim();
// qrcode-generator liefert keinen Lizenztext mit, nur den Vermerk "MIT" im Quelltext
const mitBody = mit.slice(mit.indexOf('Permission is hereby granted'));

const parts = [
  ['abcjs (Notendarstellung), MIT-Lizenz', mit],
  ['qrcode-generator (QR-Codes), MIT-Lizenz', `Copyright (c) 2009 Kazuhiko Arase\n\n${mitBody}`],
  ['Vollkorn (Schrift), SIL Open Font License 1.1', (await read('@fontsource/vollkorn/LICENSE')).trim()],
];
const line = '='.repeat(70);
await writeFile(
  new URL('../public/lizenzen.txt', import.meta.url),
  `Diese Webseite verwendet folgende freie Bausteine:\n\n${parts.map(([t, x]) => `${line}\n${t}\n${line}\n\n${x}\n`).join('\n')}`,
);
