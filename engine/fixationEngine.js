import { LEVEL_MAPPING, PAY_MATRIX, GRADE_PAY_OPTIONS } from "../data/payMatrix.js";
import { PROBATION_SCHEDULE_IV } from "../data/probationScheduleIV.js";
import { NPA_RULES } from "../data/allowanceRules.js";
import { fitment257, ceilToTen, roundPct } from "../core/math.js";
import { getDASlab } from "../core/allowances.js";

export function getGradePayMeta(gpCode) {
  return GRADE_PAY_OPTIONS.find((o) => o.code === gpCode) || GRADE_PAY_OPTIONS[12];
}

export function findCellInLevel(level, targetAmount) {
  const cells = PAY_MATRIX[level];
  if (!cells || cells.length === 0) {
    throw new Error(`Unknown Pay Matrix level: ${level}`);
  }
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] >= targetAmount) {
      return { pay: cells[i], cellIndex: i, cellNo: i + 1, cappedAtMax: false };
    }
  }
  const last = cells.length - 1;
  return { pay: cells[last], cellIndex: last, cellNo: last + 1, cappedAtMax: true };
}

export function getNextCell(level, cellIndex) {
  const cells = PAY_MATRIX[level];
  if (!cells) return null;
  if (cellIndex + 1 < cells.length) {
    return { pay: cells[cellIndex + 1], cellIndex: cellIndex + 1, cellNo: cellIndex + 2 };
  }
  return null;
}

export function getACPRuleInfo(level) {
  const num = Number(level.replace("Level-", ""));
  if (num <= 13) {
    return {
      rule: "Rule 14",
      category: "Class IV / Ministerial / Subordinate / Isolated (up to Level-13)",
      years: [9, 18, 27]
    };
  }
  return {
    rule: "Rule 15",
    category: "State Service Officers / Isolated (Level-14 and above)",
    years: [10, 20, 30]
  };
}

export function fixInitialPay(input) {
  const gpMeta = getGradePayMeta(input.gradePayCode);
  const level = LEVEL_MAPPING[input.gradePayCode];
  const oldBasic = Number(input.oldBasic);
  const da6Slab = getDASlab(input.optionDate, 6);
  const da6Amount = roundPct(oldBasic, da6Slab.ratePct);
  const existingEmoluments = oldBasic + da6Amount;

  const warnings = [];
  if (input.status === "Probation") {
    const sch4 = PROBATION_SCHEDULE_IV[level];
    const cell1 = PAY_MATRIX[level][0];
    return {
      mode: "PROBATION",
      gpMeta,
      level,
      oldBasic,
      da6Pct: da6Slab.ratePct,
      da6Amount,
      existingEmoluments,
      probationFixedOld: sch4?.oldFixed ?? 0,
      probationFixedNew: sch4?.newFixed ?? 0,
      fitmentAmount: cell1,
      revisedPay: cell1,
      cellIndex: 0,
      cellNo: 1,
      cappedAtMax: false,
      personalPayRule11_6: 0,
      acpRuleInfo: getACPRuleInfo(level),
      warnings
    };
  }

  const baseFitment = fitment257(oldBasic);
  let fitmentAmount = baseFitment;
  let preRevisedNpa = 0;
  let daOnPreRevisedNpa = 0;

  if (input.npaApplicable) {
    // Rule 11(1)(B), F-RULES-7084 pp. 6-7
    preRevisedNpa = roundPct(oldBasic, NPA_RULES.rate6thPct);
    daOnPreRevisedNpa = roundPct(preRevisedNpa, da6Slab.ratePct);
    fitmentAmount = ceilToTen(baseFitment + daOnPreRevisedNpa);
  }

  const matched = findCellInLevel(level, fitmentAmount);
  if (matched.cappedAtMax) {
    warnings.push({
      code: "LEVEL_MAX_CAP_REACHED",
      status: "VERIFIED_OFFICIAL",
      message: `Calculated fitment (${fitmentAmount}) exceeds ${level} maximum cell (${matched.pay}); capped at Cell ${matched.cellNo}.`
    });
  }

  const personalPayRule11_6 = Math.max(0, existingEmoluments - matched.pay);
  if (personalPayRule11_6 > 0) {
    warnings.push({
      code: "RULE_11_6_ABSORPTION_MANUAL",
      status: "MANUAL_VERIFICATION_REQUIRED",
      message: `Rule 11(6) Personal Pay of Rs. ${personalPayRule11_6} triggered (existing emoluments exceed revised pay); multi-year increment absorption requires manual DDO verification.`
    });
  }

  return {
    mode: input.npaApplicable ? "REGULAR_NPA" : "REGULAR",
    gpMeta,
    level,
    oldBasic,
    da6Pct: da6Slab.ratePct,
    da6Amount,
    existingEmoluments,
    baseFitment,
    preRevisedNpa,
    daOnPreRevisedNpa,
    fitmentAmount,
    revisedPay: matched.pay,
    cellIndex: matched.cellIndex,
    cellNo: matched.cellNo,
    cappedAtMax: matched.cappedAtMax,
    personalPayRule11_6,
    acpRuleInfo: getACPRuleInfo(level),
    warnings
  };
}
