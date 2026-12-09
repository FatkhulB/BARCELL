# Mission Schema, AST Antipattern Catalog & Socratic Anti-Spoiler Reference

Authoritative source: [`PRD.md §3`–`§4`, `§6`–`§7`](../../../../PRD.md).

## 1. Declarative `MissionDefinition` Contract

Every mission in `src/data/curriculum.ts` uses canonical `,`/`.` syntax, realistic Indonesian business data, explicit `skillWeights` summing to `1.0`, and `referenceSolutions` verified by automated Vitest tests.

```ts
export type SkillAxis =
  | "formulas"
  | "data_cleaning"
  | "pivot_analytics"
  | "visualization"
  | "speed_shortcuts"
  | "automation";
```

## 2. Top-10 Layer-1 AST Antipattern Detectors

| Detector ID | Condition | Indonesian Diagnostic (No Spoilers) | Star Impact |
|---|---|---|---|
| `STATIC_VALUE_OVERRIDE` | Target cell holds literal value instead of formula | *"Anda mengetik hasil manual. Gunakan rumus `=` agar otomatis terhitung ulang saat data berubah."* | Blocks `★2`, `★3` |
| `HARDCODED_MAGIC_NUM` | Numeric literal matches `forbiddenNumericLiterals` | *"Angka konstanta tersebut sudah tersedia di sel referensi. Gunakan referensi sel agar model dinamis."* | Blocks `★2`, `★3` |
| `UNANCHORED_AUTOFILL` | First cell passes D1, simulated autofill across range fails | *"Hasil sel pertama benar, tetapi referensi ikut bergeser saat disalin ke baris lain. Cek kunci `$` dengan `F4`."* | Blocks `★2`, `★3` |
| `MISSING_REQUIRED_FN` | Required function absent from AST | *"Gunakan fungsi yang direkomendasikan misi agar rumus bersih dan sesuai praktik profesional."* | Blocks `★2`, `★3` |
| `FORBIDDEN_FN_USED` | Forbidden function detected in AST | *"Fungsi yang dipakai kurang tepat untuk misi ini; coba alternatif modern yang diminta."* | Blocks `★2`, `★3` |
| `VLOOKUP_APPROX_TRAP` | `VLOOKUP` with 3 args or `arg4 = TRUE/1` | *"`VLOOKUP` tanpa argumen keempat `FALSE`/`0` memakai approximate match — kode tak dikenal bisa mengembalikan harga salah."* | Blocks `★3` |
| `EXCESS_NESTED_IF` | `IF` nesting depth `> 3` | *"Terlalu banyak `IF` bersarang sulit diaudit; gunakan `IFS`, `SWITCH`, atau `XLOOKUP`."* | Blocks `★3` |
| `VOLATILE_OVERUSE` | Uses `INDIRECT` / `OFFSET` unnecessarily | *"Fungsi volatile memaksa Excel menghitung ulang seluruh workbook setiap kali ada perubahan."* | Blocks `★3` |
| `TRAILING_WHITESPACE_NA` | Lookup returns `#N/A` while source key has extra spaces | *"Nilai terlihat sama, tetapi ada spasi tersembunyi di data. Cek `LEN` atau bersihkan dengan `TRIM`."* | Diagnostic hint |
| `STATIC_RANGE_MISSED_NEW_ROW` | Visible data passes, hidden new-row seed fails | *"Rumus benar untuk data awal, namun gagal saat ada transaksi baru di bawahnya."* | Blocks `★1` |

## 3. 6-Axis Skill Radar & FSRS-Lite Equations

- **Skill Radar:** Tier difficulty weights $d_1=0.6,\ d_2=0.8,\ d_3=1.0,\ d_4=1.2,\ d_5=1.4$, retention factor $r_m \in [0.85, 1.0]$ decaying linearly between 14 and 45 days without review.
- **FSRS-Lite:** Fast correct (`< 20s`, no hint) → `interval = round(interval * 2.5)`, `S *= 1.3`; slow correct → `interval = round(interval * 1.5)`, `S *= 1.1`; wrong → `interval = 1`, `S = max(1, S * 0.5)`.

## 4. Barcell Sensei Anti-Spoiler Pipeline

1. Extract any `=...` formula spans from LLM output.
2. Normalize regional `,`/`;` and run candidate formulas against Layer-1 D1 on the active mission.
3. If any candidate passes D1, reject the LLM output and return the safe Socratic hint for `requestedStage (1 | 2 | 3)`.
4. Reject all hint requests (`HTTP 403`) while `isMockExam === true`.
