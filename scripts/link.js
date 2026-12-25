// Erzeugt einen Übe-Link aus einer ABC-Datei:
//   npm run link -- beispiele/stille-nacht.abc https://chor.example/
import { readFile } from 'node:fs/promises';
import { songUrl } from '../src/link.js';

const [file, base = 'http://localhost:5173/'] = process.argv.slice(2);
if (!file) {
  console.error('Aufruf: npm run link -- <datei.abc> [Adresse der Webseite]');
  process.exit(1);
}
console.log(await songUrl(await readFile(file, 'utf8'), base));
