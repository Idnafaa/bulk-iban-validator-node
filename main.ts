// Bulk IBAN validator — one byte pass, least CPU.
// NEXT[byte*128+rem] = mod-97 remainder after that byte;
// digits append one digit, letters append two, illegal = 255.
// Head folds in last: (body*27+head)%97===1 (10^6 mod 97 = 27).
// Bad lines skip via Buffer.indexOf (native memchr).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const KIND = new Uint8Array(256);
const VAL = new Uint8Array(256);
for (let c = 48; c <= 57; c++) { KIND[c] = 1; VAL[c] = c - 48; }
for (let c = 65; c <= 90; c++) { KIND[c] = 2; VAL[c] = c - 55; }
for (let c = 97; c <= 122; c++) { KIND[c] = 2; VAL[c] = c - 87; }

const NEXT = new Uint8Array(256 * 128).fill(255);
for (let c = 0; c < 256; c++) {
  if (!KIND[c]) continue;
  const m = KIND[c] === 1 ? 10 : 100;
  for (let r = 0; r < 97; r++) NEXT[(c << 7) + r] = (r * m + VAL[c]) % 97;
}

function scan(buf) {
  const n = buf.length;
  let out = Buffer.allocUnsafe(Math.max(64, n >> 1));
  let o = 0, i = 0;
  while (i < n) {
    let len = 0, bad = 0, noCode = 0, head = 0, rem = 0, ended = 0;
    let code0 = 88, code1 = 88;
    if (i + 4 <= n) {
      const a = buf[i], b = buf[i + 1], d = buf[i + 2], e = buf[i + 3];
      if (a > 32 && b > 32 && d > 32 && e > 32) {
        i += 4; len = 4;
        if (KIND[a] === 2) { code0 = a & 95; head = VAL[a]; } else { noCode = 1; bad = 1; }
        if (KIND[b] === 2) { code1 = b & 95; head = head * 100 + VAL[b]; } else { noCode = 1; bad = 1; }
        if (KIND[d] === 1) head = head * 10 + VAL[d]; else bad = 1;
        if (KIND[e] === 1) head = head * 10 + VAL[e]; else bad = 1;
      }
    }
    if (len === 0) {
      while (i < n && len < 4) {
        const c = buf[i++];
        if (c === 32) continue;
        if (c === 10) { ended = 1; break; }
        if (len < 2) {
          if (KIND[c] === 2) {
            if (len === 0) code0 = c & 95; else code1 = c & 95;
            head = head * 100 + VAL[c];
          } else { noCode = 1; bad = 1; }
        } else if (KIND[c] === 1) head = head * 10 + VAL[c];
        else bad = 1;
        len++;
      }
    }
    if (!ended) {
      if (bad) {
        const e = buf.indexOf(10, i);
        i = e === -1 ? n : e + 1;
      } else {
        while (i < n) {
          const c = buf[i++];
          if (c > 32) {
            len++;
            rem = NEXT[(c << 7) + rem];
            if (rem > 96 || len > 34) {
              bad = 1;
              const e = buf.indexOf(10, i);
              i = e === -1 ? n : e + 1;
              break;
            }
          } else if (c === 10) break;
        }
      }
    }
    // valid iff pattern held, length in range, checksum is 1
    const ok = !bad && !noCode && len >= 15 && len <= 34 && (rem * 27 + head) % 97 === 1;
    if (o + 11 > out.length) {
      const grown = Buffer.allocUnsafe(out.length * 2 + 64);
      out.copy(grown, 0, 0, o);
      out = grown;
    }
    out[o++] = (noCode || len < 2) ? 88 : code0;
    out[o++] = (noCode || len < 2) ? 88 : code1;
    out[o++] = 32;
    if (ok) { out[o++] = 86; out[o++] = 65; out[o++] = 76; out[o++] = 73; out[o++] = 68; }
    else { out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65; out[o++] = 76; out[o++] = 73; out[o++] = 68; }
    out[o++] = 10;
  }
  return out.subarray(0, o);
}

let input = null, id = null;
try {
  for (const name of readdirSync('/input')) {
    if (name.endsWith('.in')) { id = name.slice(0, -3); input = readFileSync('/input/' + name); break; }
  }
} catch { /* stdin mode */ }
if (input === null) input = readFileSync(0);
const answer = scan(input);
if (id === null) process.stdout.write(answer);
else writeFileSync('/output/' + id + '.out', answer);
