// Bulk IBAN checksum validator, tuned for least CPU time.
//
// The input is handled as raw bytes, one pass, no per-line strings:
//
//   * A 256x128 transition table folds the mod-97 recurrence into a
//     single load: TRANS[byte * 128 + remainder] is the remainder
//     after appending that byte's digits (one digit for 0-9, the
//     two-digit value 10-35 for letters). Bytes that are neither
//     digits nor ASCII letters map to the sentinel 255, so an
//     illegal character is spotted from the remainder itself.
//   * The four head characters (CC + check digits) are not fed to
//     the recurrence in place. ISO 13616 moves them to the end, so
//     the body is accumulated first and the head value, a six-digit
//     number, is folded in at the end of the line:
//     (body * 10^6 + head) mod 97, and 10^6 mod 97 is 27.
//   * Most lines start directly with their head, so the first four
//     bytes are tried unrolled; lines with leading spaces or a
//     short first line fall back to a generic head scan.
//   * Once a line is known invalid (bad head, illegal byte, or a
//     stripped length over 34) the rest of it is skipped with the
//     engine's native memchr (Buffer.indexOf) instead of a
//     byte-at-a-time walk. The country code is already settled by
//     then, so nothing is lost.
//   * Answers are written as bytes into one preallocated buffer
//     that only grows for inputs of mostly tiny lines.
//
// A line is valid exactly when its stripped length is 15..34, it
// matches [A-Z]{2}[0-9]{2}[A-Z0-9]+ after upper-casing, and the
// rearranged value is 1 mod 97. The printed code is the first two
// stripped characters when both are ASCII letters, else XX.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const KIND = new Uint8Array(256); // 1 = digit, 2 = ASCII letter
const VALUE = new Uint8Array(256);
for (let c = 48; c <= 57; c++) { KIND[c] = 1; VALUE[c] = c - 48; }
for (let c = 65; c <= 90; c++) { KIND[c] = 2; VALUE[c] = c - 55; }
for (let c = 97; c <= 122; c++) { KIND[c] = 2; VALUE[c] = c - 87; }

const STEP = new Uint8Array(256 * 128).fill(255);
for (let c = 0; c < 256; c++) {
  if (KIND[c] === 0) continue;
  const mult = KIND[c] === 1 ? 10 : 100;
  for (let r = 0; r < 97; r++) STEP[(c << 7) + r] = (r * mult + VALUE[c]) % 97;
}

function validate(buf) {
  const n = buf.length;
  let out = Buffer.allocUnsafe(Math.max(64, n >> 1));
  let o = 0;
  let i = 0;
  while (i < n) {
    let len = 0;      // stripped length so far
    let bad = 0;      // pattern broken somewhere
    let noCode = 0;   // first two stripped chars are not both letters
    let code0 = 88;   // 'X'
    let code1 = 88;
    let head = 0;     // CC + check digits as a six-digit number
    let rem = 0;      // body remainder mod 97
    let ended = 0;    // newline met inside the head

    // Fast head: the first four bytes are the head itself.
    if (i + 4 <= n) {
      const a = buf[i], b = buf[i + 1], d = buf[i + 2], e = buf[i + 3];
      if (a > 32 && b > 32 && d > 32 && e > 32) {
        i += 4;
        len = 4;
        if (KIND[a] === 2) { code0 = a & 95; head = VALUE[a]; }
        else { noCode = 1; bad = 1; }
        if (KIND[b] === 2) { code1 = b & 95; head = head * 100 + VALUE[b]; }
        else { noCode = 1; bad = 1; }
        if (KIND[d] === 1) head = head * 10 + VALUE[d]; else bad = 1;
        if (KIND[e] === 1) head = head * 10 + VALUE[e]; else bad = 1;
      }
    }
    // Generic head: spaces may be interleaved, line may end early.
    if (len === 0) {
      while (i < n && len < 4) {
        const c = buf[i++];
        if (c === 32) continue;
        if (c === 10) { ended = 1; break; }
        if (len < 2) {
          if (KIND[c] === 2) {
            if (len === 0) code0 = c & 95; else code1 = c & 95;
            head = head * 100 + VALUE[c];
          } else { noCode = 1; bad = 1; }
        } else if (KIND[c] === 1) head = head * 10 + VALUE[c];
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
            rem = STEP[(c << 7) + rem];
            if (rem > 96 || len > 34) {
              bad = 1;
              const e = buf.indexOf(10, i);
              i = e === -1 ? n : e + 1;
              break;
            }
          } else if (c === 10) break;
          // a space is simply stripped
        }
      }
    }

    const ok = !bad && !noCode && len >= 15 && len <= 34 &&
      (rem * 27 + head) % 97 === 1;
    if (o + 11 > out.length) {
      const grown = Buffer.allocUnsafe(out.length * 2 + 64);
      out.copy(grown, 0, 0, o);
      out = grown;
    }
    out[o++] = (noCode || len < 2) ? 88 : code0;
    out[o++] = (noCode || len < 2) ? 88 : code1;
    out[o++] = 32;
    if (ok) {
      out[o++] = 86; out[o++] = 65; out[o++] = 76; out[o++] = 73; out[o++] = 68;
    } else {
      out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
      out[o++] = 76; out[o++] = 73; out[o++] = 68;
    }
    out[o++] = 10;
  }
  return out.subarray(0, o);
}

// Graded runs read /input/<id>.in and write /output/<id>.out;
// run by hand, the program reads stdin and writes stdout.
let input = null;
let id = null;
try {
  for (const name of readdirSync('/input')) {
    if (name.endsWith('.in')) {
      id = name.slice(0, -3);
      input = readFileSync('/input/' + name);
      break;
    }
  }
} catch { /* no /input here */ }
if (input === null) input = readFileSync(0);
const answer = validate(input);
if (id === null) process.stdout.write(answer);
else writeFileSync('/output/' + id + '.out', answer);
