# Fastener standards table (data only)

`fasteners_std_v2.json` holds numbers only (dimensions are facts); geometry lives in `Snark-Editor/src/snark_fasteners.js`.

| standard | what | verified |
|---|---|---|
| ISO 4017 | hex bolt: k, s, e | yes |
| ISO 4762 | socket head: dk, k, s | no |
| ISO 4032 | hex nut: m, s | no |
| ISO 7089 | plain washer: d1, d2, h | no |
| DIN 127 B | spring washer: d1, d2, s | no |
| DIN 975 | threaded rod, 1000/2000 mm | no |
| lengths | preferred length series | no |

`verified:false` rows must be checked against the paper standard (or a cross-check such as BOLTS) before use for real parts; parts built from them say so in `INFO`.
Reserved for later: `sku`, `shop` (supplier lookup, purchases only after user confirmation).
