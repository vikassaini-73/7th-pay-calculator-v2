import test from "node:test";
import assert from "node:assert/strict";

import { PAY_MATRIX } from "../data/payMatrix.js";
import { validateInput } from "../validation/validator.js";
import { fixInitialPay } from "../engine/fixationEngine.js";
import { runCalculation } from "../engine/arrearEngine.js";
import { splitInstallments30_30_40 } from "../core/math.js";
import { calculateCCA7th, calculateNPA7th, calculateHRA7th } from "../core/allowances.js";

function baseInput(overrides = {}) {
  return {
    serviceName: "Teaching Service",
    status: "Regular",
    optionDate: "2016-01-01",
    probationDate: "",
    employeeName: "Test Employee",
    departmentName: "Test School",
    designation: "Teacher",
    fileNumber: "F-101",
    gradePayCode: "GP15_PB2",
    oldBasic: 23390,
    cityClass: "Z",
    ccaCity: "None",
    npaApplicable: false,
    arrearEndDate: "2017-09-30",
    acp: { enabled: false },
    firstPromotion: { enabled: false },
    secondPromotion: { enabled: false },
    ...overrides
  };
}

test("Pay Matrix: Verify exact official Schedule-I Part-B cell counts and corrected cells", () => {
  for (let i = 1; i <= 15; i++) assert.equal(PAY_MATRIX[`Level-${i}`].length, 40);
  assert.equal(PAY_MATRIX["Level-16"].length, 37);
  assert.equal(PAY_MATRIX["Level-17"].length, 36);
  assert.equal(PAY_MATRIX["Level-18"].length, 34);
  assert.equal(PAY_MATRIX["Level-19"].length, 32);
  assert.equal(PAY_MATRIX["Level-20"].length, 29);
  assert.equal(PAY_MATRIX["Level-21"].length, 18);
  assert.equal(PAY_MATRIX["Level-22"].length, 17);
  assert.equal(PAY_MATRIX["Level-23"].length, 14);
  assert.equal(PAY_MATRIX["Level-24"].length, 14);

  // Official corrections
  assert.equal(PAY_MATRIX["Level-1"][15], 27600);
  assert.equal(PAY_MATRIX["Level-4"][3], 21000);
  assert.equal(PAY_MATRIX["Level-4"][19], 33700);
  assert.equal(PAY_MATRIX["Level-4"][20], 34700);
  assert.equal(PAY_MATRIX["Level-4"][21], 35700);
  assert.equal(PAY_MATRIX["Level-16"][23], 132700);
  assert.equal(PAY_MATRIX["Level-20"][28], 203500);
  assert.equal(PAY_MATRIX["Level-24"][13], 218600);
});

test("ITC-01: Default Regular (23390, GP5400 PB-2 -> 61500, arrear 81084)", () => {
  const res = runCalculation(baseInput());
  assert.equal(res.fixation.revisedPay, 61500);
  assert.equal(res.rows.length, 9);
  assert.equal(res.totals.netArrear, 81084);
});

test("ITC-02: Level-4 boundary (8200 * 2.57 = 21074 -> Cell 5 = 21600, arrear 28560)", () => {
  const res = runCalculation(baseInput({ gradePayCode: "GP5", oldBasic: 8200 }));
  assert.equal(res.fixation.revisedPay, 21600);
  assert.equal(res.totals.netArrear, 28560);
});

test("ITC-03: Level-1 Cell 16 = 27600 (10700 * 2.57 = 27499 -> 27600)", () => {
  const fix = fixInitialPay(baseInput({ gradePayCode: "GP2", oldBasic: 10700 }));
  assert.equal(fix.revisedPay, 27600);
  assert.equal(fix.cellNo, 16);
});

test("ITC-04: Level-20 max 203500 & Level-24 max 218600 caps", () => {
  const f20 = fixInitialPay(baseInput({ gradePayCode: "GP21", oldBasic: 90000 }));
  assert.equal(f20.revisedPay, 203500);
  assert.equal(f20.cappedAtMax, true);

  const f24 = fixInitialPay(baseInput({ gradePayCode: "GP24", oldBasic: 90000 }));
  assert.equal(f24.revisedPay, 218600);
  assert.equal(f24.cappedAtMax, true);
});

test("ITC-05: Option Date 2016-07-01 (132% DA, no Jul 2016 7th-Pay increment)", () => {
  const res = runCalculation(baseInput({ optionDate: "2016-07-01" }));
  assert.equal(res.fixation.da6Pct, 132);
  assert.equal(res.rows[0].basic7, 61500); // Jan-Jun 2017 still 61500
  assert.equal(res.rows[6].basic7, 63300); // Jul 2017 increments to 63300
  assert.equal(res.totals.netArrear, 79158);
});

test("ITC-06: Option Date 2017-02-01 (136% DA, 6-mo rule blocks Jul 2017 inc, 8-month arrear = 69819)", () => {
  const res = runCalculation(baseInput({ optionDate: "2017-02-01" }));
  assert.equal(res.fixation.da6Pct, 136);
  assert.equal(res.rows.length, 8);
  assert.equal(res.rows[0].month, "February 2017");
  assert.equal(res.rows[5].basic7, 61500); // Jul 2017: only 5 mos completed -> no increment per Rule 13(1)
  assert.equal(res.totals.netArrear, 69819);
});

test("ITC-07: Probation & Schedule-IV fixed remuneration then Cell 1 on completion", () => {
  const res = runCalculation(baseInput({
    status: "Probation",
    probationDate: "2017-04-01",
    gradePayCode: "GP11",
    oldBasic: 13200
  }));
  assert.equal(res.rows[0].basic7, 23700); // Jan-Mar 2017 Schedule-IV L-10
  assert.equal(res.rows[0].da7, 0);
  assert.equal(res.rows[3].basic7, 33800); // Apr 2017+ Cell 1 L-10
});

test("ITC-08: ACP and Promotion chronological progression", () => {
  const res = runCalculation(baseInput({
    gradePayCode: "GP11",
    oldBasic: 13200, // 33800 L-10
    acp: { enabled: true, date: "2016-08-01", incrementApplicable: true, gradePayCode: "GP12" },
    firstPromotion: { enabled: true, actualDate: "2017-05-01", joiningDate: "2017-05-01", incrementApplicable: true, gradePayCode: "GP14" }
  }));
  // Initial 34800 (L-10, 13200*2.57=33924) -> Jul 2016 Inc 35800 -> ACP Aug 2016 (+1=36900 -> L-11 37800) -> Promo May 2017 (+1=38900 -> L-12 44300)
  assert.equal(res.history[1].pay7, 35800);
  assert.equal(res.history[2].pay7, 37800);
  assert.equal(res.history[3].pay7, 44300);
  assert.equal(res.rows[0].basic7, 37800);
  assert.equal(res.rows[4].basic7, 44300);
});

test("ITC-12: Doctor NPA fixation (Rule 11(1)(B)) & Oct 2017+ ceiling/CCA", () => {
  // Official PDF p. 7 illustration: 21000 PB-3 GP 5400 (L-14) -> 61300
  const fix = fixInitialPay(baseInput({ gradePayCode: "GP15_PB3", oldBasic: 21000, npaApplicable: true }));
  assert.equal(fix.preRevisedNpa, 5250);
  assert.equal(fix.daOnPreRevisedNpa, 6563);
  assert.equal(fix.fitmentAmount, 60540);
  assert.equal(fix.revisedPay, 61300);

  // Ceiling test: Basic 190000 -> 20% = 38000, capped at 218600 - 190000 = 28600
  assert.equal(calculateNPA7th(190000), 28600);
  assert.equal(calculateCCA7th(23100, "Jaipur", "2017-10-01"), 620);
  assert.equal(calculateCCA7th(23800, "Jaipur", "2017-10-01"), 1000);
  assert.equal(calculateHRA7th(61500, "Y", 5, "2017-09-01"), 0); // Jan-Sep 2017 = 0
  assert.equal(calculateHRA7th(61500, "Y", 5, "2017-10-01"), 9840); // 16%
});

test("ITC-13: Rule 11(6) Personal Pay triggers when existing emoluments > revised pay", () => {
  // Hypothetical high 6th pay basic where 2.57 < 2.25? Normally 2.57 > 2.25 (1+1.25),
  // but if Option Date is 2017-07-01 (DA = 139%, factor 2.39) and existing basic = 24000 in L-13?
  // Let's test synthetic low-cell boundary: oldBasic=65000 in GP24 (capped at 218600 vs 65000*2.39=155350),
  // or GP2 oldBasic=25000 (capped at L-1 max 56200, emoluments 25000+34750=59750 -> Personal Pay = 3550)
  const fix = fixInitialPay(baseInput({ gradePayCode: "GP2", oldBasic: 25000, optionDate: "2017-07-01" }));
  assert.equal(fix.revisedPay, 56200);
  assert.equal(fix.existingEmoluments, 59750);
  assert.equal(fix.personalPayRule11_6, 3550);
});

test("ITC-14: Exact 30/30/40 integer installment split sums exactly to netArrear", () => {
  const s = splitInstallments30_30_40(81084);
  assert.equal(s.inst1, 24325);
  assert.equal(s.inst2, 24325);
  assert.equal(s.inst3, 32434);
  assert.equal(s.inst1 + s.inst2 + s.inst3, 81084);
});

test("ITC-15: Invalid input rejection", () => {
  assert.equal(validateInput(baseInput({ oldBasic: 0 })).valid, false);
  assert.equal(validateInput(baseInput({ oldBasic: -5000 })).valid, false);
  assert.equal(validateInput(baseInput({ arrearEndDate: "2016-06-30" })).valid, false);
  assert.equal(validateInput(baseInput({ optionDate: "" })).valid, false);
  assert.equal(validateInput(baseInput({ status: "Probation", probationDate: "" })).valid, false);
  assert.equal(validateInput(baseInput({
    firstPromotion: { enabled: true, actualDate: "2017-05-10", joiningDate: "2017-05-01", gradePayCode: "GP16" }
  })).valid, false);
});

test("Machine-readable compliance statuses & unsupported/approximation flags", () => {
  // 1. Verified official baseline -> VERIFIED_OFFICIAL
  const clean = runCalculation(baseInput());
  assert.equal(clean.complianceStatus, "VERIFIED_OFFICIAL");
  assert.equal(clean.limitations.length, 0);

  // 2. Oct 2017+ with CCA -> cca6 is null & OCT_2017_CCA6_UNSUPPORTED emitted
  const ccaOct = runCalculation(baseInput({ arrearEndDate: "2017-10-31", ccaCity: "Jaipur" }));
  assert.equal(ccaOct.complianceStatus, "CONTAINS_UNVERIFIED_OR_APPROXIMATE_SCENARIOS");
  assert.equal(ccaOct.rows[9].cca6, null);
  assert.equal(ccaOct.rows[9].cca6Unsupported, true);
  assert.ok(ccaOct.limitations.some((l) => l.code === "OCT_2017_CCA6_UNSUPPORTED" && l.status === "UNSUPPORTED"));

  // 3. Mid-month option / joining date -> APPROXIMATION flag
  const midVal = validateInput(baseInput({ optionDate: "2017-02-15" }));
  assert.ok(midVal.warnings.some((w) => w.code === "MID_MONTH_OPTION_APPROXIMATION" && w.status === "APPROXIMATION"));
  const midRes = runCalculation(baseInput({ optionDate: "2017-02-15" }));
  assert.equal(midRes.rows[0].isApproximation, true);

  // 4. Same-date ACP + Promotion -> UNSUPPORTED
  const sameDate = runCalculation(baseInput({
    acp: { enabled: true, date: "2017-03-01", incrementApplicable: true, gradePayCode: "GP16" },
    firstPromotion: { enabled: true, actualDate: "2017-03-01", joiningDate: "2017-03-01", incrementApplicable: true, gradePayCode: "GP17" }
  }));
  assert.ok(sameDate.limitations.some((l) => l.code === "SAME_DATE_ACP_PROMOTION" && l.status === "UNSUPPORTED"));

  // 5. Rule 11(6) Personal Pay -> MANUAL_VERIFICATION_REQUIRED
  const pp = runCalculation(baseInput({ gradePayCode: "GP2", oldBasic: 25000, optionDate: "2017-07-01" }));
  assert.ok(pp.limitations.some((l) => l.code === "RULE_11_6_ABSORPTION_MANUAL" && l.status === "MANUAL_VERIFICATION_REQUIRED"));
});
