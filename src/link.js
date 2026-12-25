// Das Lied steckt komprimiert hinter dem # der Adresse. Diesen Teil schickt
// der Browser nie an den Server. Format: #1<base64url(deflate-raw(utf8))>
const VERSION = '1';
const MAX_CHARS = 200_000; // Schutz vor präparierten Links, die sich riesig entpacken

export const QR_MAX = 2953; // Byte-Modus, Version 40, Fehlerkorrektur L
export const QR_COMFORT = 1000;

async function pipe(bytes, stream, limit = Infinity) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new Error('Lied zu groß');
    }
    chunks.push(value);
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

export async function encodeSong(abc) {
  const text = abc.replace(/\r\n?/g, '\n').trim();
  const packed = await pipe(new TextEncoder().encode(text), new CompressionStream('deflate-raw'));
  let bin = '';
  for (const b of packed) bin += String.fromCharCode(b);
  return VERSION + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function decodeSong(hash) {
  const code = hash.replace(/^#/, '').trim();
  if (code[0] !== VERSION) throw new Error('Unbekanntes Link-Format');
  const bin = atob(code.slice(1).replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const raw = await pipe(bytes, new DecompressionStream('deflate-raw'), MAX_CHARS);
  return new TextDecoder('utf-8', { fatal: true }).decode(raw);
}

export async function songUrl(abc, base) {
  return base.split('#')[0] + '#' + (await encodeSong(abc));
}
