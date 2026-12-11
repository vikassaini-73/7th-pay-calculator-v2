# Rajasthan 7th Pay Commission Calculator (v2)

Independent, zero-dependency client-side Rajasthan 7th Pay Commission Pay Fixation & Arrear Calculator built strictly inside `7th-pay-calculator-v2/`.

## Technology Choice
- **Vanilla ES Modules (HTML5 + CSS3 + JS)** with **zero npm/build dependencies** and **Node.js `node:test`** for automated testing.
- **Why:** Runs 100% client-side in any modern browser (matching the project's static/CraftCMS/WordPress embedding needs), keeps pure calculation logic (`core/`, `engine/`, `validation/`, `data/`) completely decoupled from the DOM (`components/`), and executes unit/integration tests natively via `node --test`.

## Folder Structure
- `data/` — Official Schedule-I Part-A & B Pay Matrix (`payMatrix.js`), DA slabs (`daRates.js`), HRA/CCA/NPA rules (`allowanceRules.js`), Schedule-IV probation table (`probationScheduleIV.js`).
- `core/` — Integer-safe math (`math.js`), timezone-safe ISO dates (`dates.js`), allowance calculators (`allowances.js`).
- `validation/` — Input & date validation (`validator.js`).
- `engine/` — Rule 11 fixation (`fixationEngine.js`) and dual-track chronological arrear engine (`arrearEngine.js`).
- `components/` — UI controller (`app.js`) and printable Statement/Arrear renderer (`renderer.js`).
- `tests/` — Automated `node:test` suite (`calculator.test.mjs`).
- `docs/` — Methodology & unverified-rule limitations (`METHODOLOGY_AND_LIMITATIONS.md`).

## Run Automated Tests
```bash
cd /Users/twlmac/rajemployee/7th-pay-calculator-v2
node --test tests/calculator.test.mjs
```

## Run Locally in Browser
Start any static HTTP server inside `7th-pay-calculator-v2/`:
```bash
cd /Users/twlmac/rajemployee/7th-pay-calculator-v2
python3 -m http.server 8765
```
Then open `http://localhost:8765` in your browser.
