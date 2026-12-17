# bulk-iban-validator-node

[![make.fun · u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Idnafaa/bulk-iban-validator-node/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Idnafaa/bulk-iban-validator-node/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

Fastest bulk IBAN checksum validator in Node: the input is scanned
as raw bytes in one pass, with the mod-97 recurrence folded into a
single transition-table load per byte, the four head characters
folded in at the end of each line instead of being rearranged, and
the tail of an already-invalid line skipped with the engine's
native memchr. Answers are written as bytes into one preallocated
buffer. On the public practice set (95,189 lines) it runs in about
13 ms in-process, roughly eleven times faster than a plain
string-and-regex implementation measured the same way, and it was
fuzz-checked against a spec-literal reference on 100,000 generated
lines (valid IBANs, mutations, junk, unicode, spacing, edges).

Bounty: https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9

## Run it

```sh
node main.ts < sample.txt
```

In grading it reads the candidates from `/input/<id>.in` and writes
one `<CC> VALID` / `<CC> INVALID` line per input line to
`/output/<id>.out`; run by hand it reads stdin and writes stdout.

---

Built for make.fun — join with my referral: https://make.fun/r/01tnmm85
