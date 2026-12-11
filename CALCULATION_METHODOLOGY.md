# Calculation Methodology & Official Limitations (`7th-pay-calculator-v2`)

> **Authoritative Specification:** Every formula, effective date, cell count, and limitation below is preserved exactly as verified from primary Rajasthan Finance Department notifications (`F-RULES-7084-30102017.pdf`, `F-RULES-7087`, `F-RULES-7088`, `F-RULES-7094`, `F-RULES-7336-16022018.pdf`).

---

## 1. Verified Official Rules & Formulas (`VERIFIED_OFFICIAL`)

1. **Schedule-I Part-A & Part-B Pay Matrix (`F-RULES-7084`, pp. 13–15):**
   - Exact cell counts: `L-1`–`L-15`: **40**; `L-16`: **37** (`max ₹1,95,000`); `L-17`: **36** (`max ₹1,99,500`); `L-18`: **34** (`max ₹1,99,500`); `L-19`: **32** (`max ₹1,99,500`); `L-20`: **29** (`max ₹2,03,500`); `L-21`: **18** (`max ₹2,03,500`); `L-22`: **17** (`max ₹2,08,100`); `L-23`: **14** (`max ₹2,14,100`); `L-24`: **14** (`max ₹2,18,600`).
   - Verified corrections: `L-1 Cell 16 = ₹27,600`; `L-4 Cell 4 = ₹21,000`, `Cell 20 = ₹33,700`, `Cell 21 = ₹34,700`, `Cell 22 = ₹35,700`; `L-16 Cell 24 = ₹1,32,700`.
2. **Initial Pay Fixation — Rule 11 (`F-RULES-7084`, pp. 6–7):**
   - **Rule 11(1)(A) (Regular):** `Math.round((oldBasic * 257) / 100)` → equal or immediate next higher cell in `PAY_MATRIX[level]` (or Cell 1 if lower; capped at Level max if higher).
   - **Rule 11(1)(B) (Doctor NPA):** `ceilToTen(Math.round((oldBasic * 257) / 100) + Math.round((preRevisedNpa * da6Pct) / 100))` where `preRevisedNpa = 25%` of `oldBasic`.
3. **Annual Increment — Rule 13 (`F-RULES-7084`, p. 8):**
   - Uniform **1st July** annual increment, requiring **6 months and above** of qualifying service in the Level as on 1st July.
4. **Probationer-Trainees — Rules 16–17 & Schedule-IV (`F-RULES-7084`, pp. 10, 63–64):**
   - Fixed monthly remuneration per Schedule-IV (no DA, HRA, CCA, or NPA during probation). Upon completion, fixed at **Cell 1** of the post's Level.
5. **ACP & Promotion — Rules 14, 15, 20 & Schedule-VI (`F-RULES-7084`, pp. 8–11, 66–69):**
   - **Rule 14:** ACP for Class IV / Ministerial / Subordinate / isolated posts up to `Level-13` (`9, 18, 27` years).
   - **Rule 15:** ACP for State Service Officers / isolated posts in `Level-14+` (`10, 20, 30` years).
   - **Rule 20:** Promotion fixation (`+1` cell in current Level if increment applicable → equal or next higher cell in promoted Level).
   - **Schedule-VI Clause (4):** If annual increment and ACP fall on the same date, grant annual increment first, then ACP.
6. **Allowances (`F-RULES-7087`, `7088`, `7094`, `7336`):**
   - **Jan–Sep 2017 (`F-RULES-7336`, pp. 1–2):** Basic Pay + DA arrears only (split `30% / 30% / 40%` with remainder on 3rd installment); 6th Pay HRA, CCA, and NPA already paid remain final (`0` arrear).
   - **HRA (`F.6(4)FD(Rules)/2017`, w.e.f. `01.10.2017`):** `'Y'` (`16%` → `18%` at DA > 25% → `20%` at DA > 50%); `'Z'` (`8%` → `9%` → `10%`).
   - **CCA (`F.6(5)FD(Rules)/2017`, w.e.f. `01.10.2017`):** Jaipur (`₹620` ≤ `₹23,100`; `₹1,000` > `₹23,100`), Ajmer/Bikaner/Jodhpur/Kota (`₹320` / `₹620`).
   - **NPA (`F.6(8)FD/Rules/2017`, w.e.f. `01.10.2017`):** `20%` of Basic Pay, capped at `Basic + NPA <= ₹2,18,600`, treated as Pay for **DA and CCA only** (Clause 5, p. 2).

---

## 2. Unsupported, Partially Verified & Approximate Scenarios (Machine-Readable Statuses)

Every scenario below emits a machine-readable status in `result.limitations[]` and a visible UI notice — **never silently treated as `VERIFIED_OFFICIAL`**:

| Code | Machine-Readable Status | Description & Behavior |
|---|---|---|
| `OCT_2017_CCA6_UNSUPPORTED` | `UNSUPPORTED` | For Oct 2017+ with `ccaCity !== "None"`, `cca6` is set to `null` (`N/A (Unsupported)`) instead of silently `0`; net difference excludes 6th Pay CCA. |
| `MID_MONTH_OPTION_APPROXIMATION` / `MID_MONTH_EVENT_APPROXIMATION` | `APPROXIMATION` | Mid-month dates (`day !== 1`) are computed at month granularity and flagged `(Approx.)` because official day-level proration rounding is `UNVERIFIED`. |
| `RULE_11_6_ABSORPTION_MANUAL` | `MANUAL_VERIFICATION_REQUIRED` | Initial Rule 11(6) Personal Pay (`existingEmoluments - revisedPay`) is computed, and multi-year increment absorption is flagged for manual DDO verification. |
| `POST_2023_PROBATION_INCREMENT` | `PARTIALLY_VERIFIED` | Probation completion `>= 2023-04-01` (2023 Fourth Amendment `1st Jan / 1st Jul`) is gated behind verification; defaults to verified 2017 `1st July` rule. |
| `SIXTH_PAY_DA_2025_ONWARD` | `PARTIALLY_VERIFIED` | 6th Pay DA rates from `2025-07-01` (`257%`, `262%`, `269%`) are `PARTIALLY_VERIFIED` (raw FD PDFs not downloaded). |
| `SAME_DATE_ACP_PROMOTION` | `UNSUPPORTED` | Identical ACP & Promotion dates have no verified tie-breaker; flagged with fallback notice. |
