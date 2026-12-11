# Calculation Methodology & Official Limitations

## 1. Verified Official Sources Used
- **RCS (Revised Pay) Rules, 2017** (`F.15(1)FD/Rules/2017`, `30.10.2017`, `F-RULES-7084-30102017.pdf`):
  - **Schedule-I Part-A & B (pp. 13–15):** Exact 24-level matrix with official cell caps (`L-1`–`L-15`: 40, `L-16`: 37, `L-17`: 36, `L-18`: 34, `L-19`: 32, `L-20`: 29, `L-21`: 18, `L-22`: 17, `L-23`: 14, `L-24`: 14).
  - **Rule 11(1)(A) (p. 6):** `Math.round((oldBasic * 257) / 100)` → equal or next higher cell.
  - **Rule 11(1)(B) (pp. 6–7):** Doctor NPA fitment `ceilToTen(fitment257 + daOn25PctNpa)`.
  - **Rule 13 (p. 8):** Uniform `1st July` increment (6 months+ qualifying service).
  - **Rule 14 vs 15 vs 20 (pp. 8–11) & Schedule-VI (pp. 66–69):** Rule 14 (`9/18/27` yrs up to L-13), Rule 15 (`10/20/30` yrs L-14+), Rule 20 (Promotion), Schedule-VI Clause (4) (Increment first, then same-date ACP).
  - **Rule 16 & 17 + Schedule-IV (pp. 10, 63–64):** Probation fixed remuneration (no DA/HRA/CCA/NPA) → Cell 1 on completion.
- **HRA (`F.6(4)FD(Rules)/2017`, `30.10.2017`):** `'Y'` (16%/18%/20%) and `'Z'` (8%/9%/10%) decoupled from rate, effective `01.10.2017`.
- **CCA (`F.6(5)FD(Rules)/2017`, `30.10.2017`):** Jaipur (`₹620`/`₹1,000`), Ajmer/Bikaner/Jodhpur/Kota (`₹320`/`₹620`) at `₹23,100` threshold, effective `01.10.2017`.
- **NPA (`F.6(8)FD/Rules/2017`, `30.10.2017`):** `20%` of Basic, `Basic + NPA <= ₹2,18,600`, counts as Pay for DA & CCA only (Clause 5, p. 2).
- **Feb 2018 Memorandum (`F.6(8)FD/Rules/2017`, `16.02.2018`, `RPS-03/2018`):** For `01.01.2017–30.09.2017`, Basic + DA arrears only (30/30/40 installments); 6th Pay HRA, CCA, NPA already paid are final (`0` arrear).

## 2. Unsupported / Unverified Scenarios (Gated with UI Warnings)
1. **Post-01.04.2023 Probation Increment (`1st Jan / 1st Jul`):** Raw 2023 Fourth Amendment PDF not downloaded; defaults to verified 2017 `1st July` rule with a UI notice.
2. **6th Pay DA Rates (`Jul 2025`–`2026`):** `257%`, `262%`, `269%` marked `PARTIALLY_VERIFIED` with UI warning.
3. **Rule 11(6) Personal Pay Multi-Year Absorption:** Initial Personal Pay is calculated; future increment absorption is flagged for manual DDO verification.
4. **Same-Date ACP + Promotion:** No official tie-breaker verified; flagged with UI warning.
5. **Mid-Month Option/Joining Proration:** Day-level proration rounding is unverified; calculates from the opted/joining month with a UI warning.
6. **Oct 2017+ 6th Pay CCA:** `cca6` slab comparison for post-Oct 2017 arrears is not modeled (`cca6 = 0`).
