import { LEVEL_MAPPING, PAY_MATRIX } from "../data/payMatrix.js";
import { HRA_RULES } from "../data/allowanceRules.js";
import {
  parseISODate,
  compareISO,
  completedMonthsBetween,
  iterateMonths,
  ymKey,
  formatLongDate
} from "../core/dates.js";
import {
  roundPct,
  sixthPayIncrement,
  splitInstallments30_30_40
} from "../core/math.js";
import {
  getDASlab,
  calculateNPA7th,
  calculateHRA7th,
  calculateCCA7th
} from "../core/allowances.js";
import { fixInitialPay, findCellInLevel, getNextCell, getGradePayMeta } from "./fixationEngine.js";

function apply7thProgression(curLevel, curCellIdx, targetGpCode, incrementApplicable) {
  const targetLevel = LEVEL_MAPPING[targetGpCode];
  const curPay = PAY_MATRIX[curLevel][curCellIdx];
  let steppedPay = curPay;
  if (incrementApplicable) {
    const next = getNextCell(curLevel, curCellIdx);
    steppedPay = next ? next.pay : curPay;
  }
  const placed = findCellInLevel(targetLevel, steppedPay);
  return { level: targetLevel, cellIndex: placed.cellIndex, pay: placed.pay, cellNo: placed.cellNo };
}

function apply6thProgression(curBasic6, oldGp, targetGp, incrementApplicable) {
  const gpDiff = Math.max(0, targetGp - oldGp);
  let nextBasic6 = curBasic6;
  if (incrementApplicable) {
    nextBasic6 += sixthPayIncrement(curBasic6);
  }
  return nextBasic6 + gpDiff;
}

export function runCalculation(input) {
  const fixation = fixInitialPay(input);
  const warnings = [...fixation.warnings];

  const opt = parseISODate(input.optionDate);
  const end = parseISODate(input.arrearEndDate);
  const prob = input.status === "Probation" ? parseISODate(input.probationDate) : null;

  // Build chronological events (Rule 13 July 1 increments + ACP + Promotions + Probation completion)
  const events = [];
  if (prob) {
    events.push({ type: "PROBATION_END", date: prob.iso, priority: 1 });
  }
  if (input.acp?.enabled) {
    events.push({
      type: "ACP",
      date: input.acp.date,
      priority: 3, // Schedule-VI Clause (4): after same-date Annual Increment (priority 2)
      gradePayCode: input.acp.gradePayCode,
      incrementApplicable: Boolean(input.acp.incrementApplicable),
      label: `ACP (${fixation.acpRuleInfo.rule})`
    });
  }
  if (input.firstPromotion?.enabled) {
    events.push({
      type: "PROMO_1",
      date: input.firstPromotion.joiningDate,
      actualDate: input.firstPromotion.actualDate,
      priority: 4,
      gradePayCode: input.firstPromotion.gradePayCode,
      incrementApplicable: Boolean(input.firstPromotion.incrementApplicable),
      label: "First Promotion"
    });
  }
  if (input.secondPromotion?.enabled) {
    events.push({
      type: "PROMO_2",
      date: input.secondPromotion.joiningDate,
      actualDate: input.secondPromotion.actualDate,
      priority: 5,
      gradePayCode: input.secondPromotion.gradePayCode,
      incrementApplicable: Boolean(input.secondPromotion.incrementApplicable),
      label: "Second Promotion"
    });
  }

  // Warn on same-date ACP + Promotion (unresolved priority)
  if (input.acp?.enabled && input.firstPromotion?.enabled && input.acp.date === input.firstPromotion.joiningDate) {
    warnings.push({
      code: "SAME_DATE_ACP_PROMOTION",
      status: "UNSUPPORTED",
      message: "ACP Date and First Promotion Joining Date are identical; official tie-breaker is UNVERIFIED — applying ACP before Promotion as fallback."
    });
  }

  // Detect any mid-month career/probation event dates -> month-level approximation
  const midMonthDates = [prob?.iso, input.acp?.enabled ? input.acp.date : null, input.firstPromotion?.enabled ? input.firstPromotion.joiningDate : null, input.secondPromotion?.enabled ? input.secondPromotion.joiningDate : null]
    .filter((d) => d && parseISODate(d)?.d !== 1);
  if (midMonthDates.length > 0) {
    warnings.push({
      code: "MID_MONTH_EVENT_APPROXIMATION",
      status: "APPROXIMATION",
      message: `Mid-month effective date(s) (${midMonthDates.join(", ")}) detected: month-level calculation is an approximation (exact day-level proration rounding is UNVERIFIED).`
    });
  }

  for (let y = opt.y; y <= end.y; y++) {
    const july1 = `${y}-07-01`;
    if (compareISO(july1, opt.iso) > 0 && compareISO(july1, end.iso) <= 0) {
      events.push({ type: "INCREMENT", date: july1, priority: 2, label: "Annual Increment" });
    }
  }

  events.sort((a, b) => compareISO(a.date, b.date) || a.priority - b.priority);

  // Simulate timeline from Option Date through Arrear End Date
  let curLevel = fixation.level;
  let curCellIdx = fixation.cellIndex;
  let curPay7 = fixation.revisedPay;
  let curBasic6 = fixation.oldBasic;
  let curGp6 = fixation.gpMeta.gp;
  let lastFixationDate = prob ? prob.iso : opt.iso;
  let inProbation = Boolean(prob && compareISO(opt.iso, prob.iso) < 0);

  const history = [
    {
      date: opt.iso,
      event: inProbation ? "Probation (Schedule-IV)" : "Initial Fixation (Rule 11)",
      level: curLevel,
      cellNo: curCellIdx + 1,
      pay7: inProbation ? fixation.probationFixedNew : curPay7,
      basic6: inProbation ? fixation.probationFixedOld : curBasic6
    }
  ];

  // Track snapshots by YYYY-MM
  const eventSnapshots = [];
  for (const ev of events) {
    if (ev.type === "PROBATION_END") {
      inProbation = false;
      curCellIdx = 0;
      curPay7 = PAY_MATRIX[curLevel][0];
      lastFixationDate = ev.date;
      history.push({ date: ev.date, event: "Probation Completed (Rule 17 Cell 1)", level: curLevel, cellNo: 1, pay7: curPay7, basic6: curBasic6 });
      eventSnapshots.push({ date: ev.date, level: curLevel, pay7: curPay7, basic6: curBasic6, inProbation });
      continue;
    }

    if (inProbation && compareISO(ev.date, prob.iso) < 0) {
      continue; // No regular increments during probation
    }

    if (ev.type === "INCREMENT") {
      const mos = completedMonthsBetween(lastFixationDate, ev.date);
      if (mos >= 6) {
        const nxt = getNextCell(curLevel, curCellIdx);
        if (nxt) {
          curCellIdx = nxt.cellIndex;
          curPay7 = nxt.pay;
        }
        curBasic6 += sixthPayIncrement(curBasic6);
        history.push({ date: ev.date, event: ev.label, level: curLevel, cellNo: curCellIdx + 1, pay7: curPay7, basic6: curBasic6 });
        eventSnapshots.push({ date: ev.date, level: curLevel, pay7: curPay7, basic6: curBasic6, inProbation: false });
      }
    } else if (ev.type === "ACP" || ev.type === "PROMO_1" || ev.type === "PROMO_2") {
      const res7 = apply7thProgression(curLevel, curCellIdx, ev.gradePayCode, ev.incrementApplicable);
      const targetGp = getGradePayMeta(ev.gradePayCode).gp;
      curBasic6 = apply6thProgression(curBasic6, curGp6, targetGp, ev.incrementApplicable);
      curLevel = res7.level;
      curCellIdx = res7.cellIndex;
      curPay7 = res7.pay;
      curGp6 = targetGp;
      lastFixationDate = ev.date;
      history.push({
        date: ev.date,
        event: `${ev.label}${ev.actualDate && ev.actualDate !== ev.date ? ` (Actual: ${formatLongDate(ev.actualDate)})` : ""}`,
        level: curLevel,
        cellNo: curCellIdx + 1,
        pay7: curPay7,
        basic6: curBasic6
      });
      eventSnapshots.push({ date: ev.date, level: curLevel, pay7: curPay7, basic6: curBasic6, inProbation: false });
    }
  }

  // Monthly Arrear Calculation starting max(2017-01, optionDate month)
  const startY = ymKey(opt.y, opt.m) > ymKey(2017, 1) ? opt.y : 2017;
  const startM = ymKey(opt.y, opt.m) > ymKey(2017, 1) ? opt.m : 1;
  const months = iterateMonths(startY, startM, end.y, end.m);

  if (end.y > 2017 || (end.y === 2017 && end.m > 9)) {
    warnings.push({
      code: "POST_SEP_2017_PERIOD",
      status: "PARTIALLY_VERIFIED",
      message: "Arrear End Date extends past 30-09-2017: 7th Pay regular cash salary commenced 01-10-2017; Oct 2017+ rows include 7th Pay HRA/CCA/NPA for reference."
    });
    if (input.ccaCity && input.ccaCity !== "None") {
      warnings.push({
        code: "OCT_2017_CCA6_UNSUPPORTED",
        status: "UNSUPPORTED",
        message: "October 2017+ 6th Pay CCA comparison is UNSUPPORTED (cca6 is marked N/A rather than 0; net difference excludes 6th Pay CCA)."
      });
    }
  }

  const rows = [];
  let totalDue = 0;
  let totalDrawn = 0;
  let totalDiff = 0;
  let janSep2017Diff = 0;

  for (const mo of months) {
    // Find latest state effective on or before end of this month (using 1st of month for standard effective dates)
    let state = {
      level: fixation.level,
      pay7: fixation.revisedPay,
      basic6: fixation.oldBasic,
      inProbation: Boolean(prob && compareISO(mo.isoFirst, prob.iso) < 0)
    };
    if (state.inProbation) {
      state.pay7 = fixation.probationFixedNew;
      state.basic6 = fixation.probationFixedOld;
    }
    for (const snap of eventSnapshots) {
      if (snap.date.slice(0, 7) <= mo.isoFirst.slice(0, 7)) {
        state = snap;
      }
    }

    const da7Slab = getDASlab(mo.isoFirst, 7);
    const da6Slab = getDASlab(mo.isoFirst, 6);

    const basic7 = state.pay7;
    const basic6 = state.basic6;

    const isJanSep2017 = mo.y === 2017 && mo.m >= 1 && mo.m <= 9;
    // F-RULES-7336-16022018: Jan-Sep 2017 allowances (HRA, CCA, NPA) already paid in 6th Pay are final -> 0 arrear
    const npa7 = state.inProbation || isJanSep2017 || !input.npaApplicable ? 0 : calculateNPA7th(basic7);
    const npa6 = state.inProbation || isJanSep2017 || !input.npaApplicable ? 0 : roundPct(basic6, 25);

    // F-RULES-7094-30102017 Clause 5: NPA counts as Pay for DA & CCA only (NOT HRA)
    const da7 = state.inProbation ? 0 : roundPct(basic7 + npa7, da7Slab.ratePct);
    const da6 = state.inProbation ? 0 : roundPct(basic6 + npa6, da6Slab.ratePct);

    const hra7 = state.inProbation || isJanSep2017 ? 0 : calculateHRA7th(basic7, input.cityClass, da7Slab.ratePct, mo.isoFirst);
    const hra6Pct = HRA_RULES.sixthPayByClass[input.cityClass] || 0;
    const hra6 = state.inProbation || isJanSep2017 ? 0 : roundPct(basic6, hra6Pct);

    const cca7 = state.inProbation || isJanSep2017 ? 0 : calculateCCA7th(basic7 + npa7, input.ccaCity, mo.isoFirst);
    const cca6Unsupported = !state.inProbation && !isJanSep2017 && Boolean(input.ccaCity && input.ccaCity !== "None");
    const cca6 = cca6Unsupported ? null : 0;

    const due = basic7 + da7 + hra7 + cca7 + npa7;
    const drawn = basic6 + da6 + hra6 + (cca6 ?? 0) + npa6;
    const diff = due - drawn;

    totalDue += due;
    totalDrawn += drawn;
    totalDiff += diff;
    if (isJanSep2017) janSep2017Diff += diff;

    const isMidMonth = (opt.d !== 1 && mo.y === opt.y && mo.m === opt.m) ||
      midMonthDates.some((d) => d.slice(0, 7) === mo.isoFirst.slice(0, 7));

    rows.push({
      month: mo.label,
      level: state.level,
      basic7, da7, da7Pct: da7Slab.ratePct, hra7, cca7, npa7, due,
      basic6, da6, da6Pct: da6Slab.ratePct, hra6, cca6, cca6Unsupported, npa6, drawn,
      diff,
      isApproximation: isMidMonth
    });
  }

  const hasNonOfficial = warnings.some((w) => w.status !== "VERIFIED_OFFICIAL");

  return {
    complianceStatus: hasNonOfficial ? "CONTAINS_UNVERIFIED_OR_APPROXIMATE_SCENARIOS" : "VERIFIED_OFFICIAL",
    fixation,
    history,
    rows,
    totals: {
      due: totalDue,
      drawn: totalDrawn,
      netArrear: totalDiff,
      janSep2017Arrear: janSep2017Diff
    },
    installments: splitInstallments30_30_40(janSep2017Diff > 0 ? janSep2017Diff : totalDiff),
    limitations: warnings,
    warnings
  };
}
