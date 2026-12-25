import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { encodeSong, decodeSong, songUrl, QR_COMFORT } from '../src/link.js';

const abc = (await readFile(new URL('../beispiele/stille-nacht.abc', import.meta.url), 'utf8')).trim();

test('Lied übersteht Hin- und Rückweg, auch mit Umlauten', async () => {
  assert.equal(await decodeSong('#' + (await encodeSong(abc))), abc);
  assert.equal(await decodeSong(await encodeSong('T:Öäüß „Frühling“')), 'T:Öäüß „Frühling“');
});

test('Link enthält nur Zeichen, die in Adressen sicher sind', async () => {
  assert.match(await encodeSong(abc), /^1[A-Za-z0-9_-]+$/);
});

test('Beispiellied passt in einen gut scannbaren QR-Code', async () => {
  assert.ok((await songUrl(abc, 'https://chor.example/')).length < QR_COMFORT);
});

test('Abgeschnittene, fremde und riesige Links werden abgelehnt', async () => {
  const code = await encodeSong(abc);
  await assert.rejects(decodeSong(code.slice(0, code.length / 2)));
  await assert.rejects(decodeSong('irgendwas'));
  await assert.rejects(decodeSong(await encodeSong('a'.repeat(300_000))));
});
