import { parseISODate, compareISO } from "../core/dates.js";
import { LEVEL_MAPPING } from "../data/payMatrix.js";

export function validateInput(input) {
  const errors = [];
  const warnings = [];

  if (!input.employeeName || !input.employeeName.trim()) {
    errors.push({ field: "employeeName", message: "Employee Name is required." });
  }
  if (!input.departmentName || !input.departmentName.trim()) {
    errors.push({ field: "departmentName", message: "Department Name is required." });
  }
  if (!input.designation || !input.designation.trim()) {
    errors.push({ field: "designation", message: "Designation is required." });
  }
  if (!LEVEL_MAPPING[input.gradePayCode]) {
    errors.push({ field: "gradePayCode", message: "Valid Pay Scale & Grade Pay must be selected." });
  }

  const basic = Number(input.oldBasic);
  if (!Number.isFinite(basic) || basic <= 0) {
    errors.push({ field: "oldBasic", message: "Existing Basic Pay (Running Pay Band + Grade Pay) must be greater than 0." });
  }

  const opt = parseISODate(input.optionDate);
  if (!opt) {
    errors.push({ field: "optionDate", message: "Valid Option Date (YYYY-MM-DD) is required." });
  } else if (compareISO(opt.iso, "2016-01-01") < 0) {
    errors.push({ field: "optionDate", message: "Option Date cannot be earlier than 2016-01-01." });
  } else if (opt.d !== 1) {
    warnings.push({
      code: "MID_MONTH_OPTION_APPROXIMATION",
      status: "APPROXIMATION",
      message: "Mid-month Option Date detected: month-level calculation is an approximation (exact day-level proration rounding is UNVERIFIED)."
    });
  }

  const end = parseISODate(input.arrearEndDate);
  if (!end) {
    errors.push({ field: "arrearEndDate", message: "Valid Arrear End Date is required." });
  } else {
    if (compareISO(end.iso, "2017-01-01") < 0) {
      errors.push({ field: "arrearEndDate", message: "Arrear End Date cannot be earlier than 2017-01-01 (2016 is notional)." });
    }
    if (opt && compareISO(end.iso, opt.iso) < 0) {
      errors.push({ field: "arrearEndDate", message: "Arrear End Date cannot be earlier than Option Date." });
    }
    if (compareISO(end.iso, "2025-07-01") >= 0) {
      warnings.push({
        code: "SIXTH_PAY_DA_2025_ONWARD",
        status: "PARTIALLY_VERIFIED",
        message: "6th Pay DA rates from July 2025 onward (257%/262%/269%) are PARTIALLY_VERIFIED (raw FD PDFs not downloaded)."
      });
    }
  }

  if (input.status === "Probation") {
    const prob = parseISODate(input.probationDate);
    if (!prob) {
      errors.push({ field: "probationDate", message: "Probation Completion Date is required when Status is Probation." });
    } else if (compareISO(prob.iso, "2023-04-01") >= 0) {
      warnings.push({
        code: "POST_2023_PROBATION_INCREMENT",
        status: "PARTIALLY_VERIFIED",
        message: "Probation completed on/after 01-04-2023: 2023 Fourth Amendment (1st Jan / 1st Jul increment) is gated behind verification; applying verified 2017 Rule 13 (1st July) by default."
      });
    }
  }

  if (input.acp?.enabled) {
    const acpD = parseISODate(input.acp.date);
    if (!acpD) errors.push({ field: "acpDate", message: "ACP Date is required when ACP is enabled." });
    if (!LEVEL_MAPPING[input.acp.gradePayCode]) errors.push({ field: "acpPayband", message: "ACP Grade Pay must be selected." });
  }

  if (input.firstPromotion?.enabled) {
    const a1 = parseISODate(input.firstPromotion.actualDate);
    const j1 = parseISODate(input.firstPromotion.joiningDate);
    if (!a1) errors.push({ field: "firstActualDate", message: "First Promotion Actual Date is required." });
    if (!j1) errors.push({ field: "firstJoiningDate", message: "First Promotion Joining Date is required." });
    if (a1 && j1 && compareISO(j1.iso, a1.iso) < 0) {
      errors.push({ field: "firstJoiningDate", message: "First Promotion Joining Date cannot be earlier than Actual Date." });
    }
    if (!LEVEL_MAPPING[input.firstPromotion.gradePayCode]) {
      errors.push({ field: "firstPayband", message: "First Promotion Grade Pay must be selected." });
    }
  }

  if (input.secondPromotion?.enabled) {
    const a2 = parseISODate(input.secondPromotion.actualDate);
    const j2 = parseISODate(input.secondPromotion.joiningDate);
    if (!a2) errors.push({ field: "secondActualDate", message: "Second Promotion Actual Date is required." });
    if (!j2) errors.push({ field: "secondJoiningDate", message: "Second Promotion Joining Date is required." });
    if (a2 && j2 && compareISO(j2.iso, a2.iso) < 0) {
      errors.push({ field: "secondJoiningDate", message: "Second Promotion Joining Date cannot be earlier than Actual Date." });
    }
    if (!LEVEL_MAPPING[input.secondPromotion.gradePayCode]) {
      errors.push({ field: "secondPayband", message: "Second Promotion Grade Pay must be selected." });
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}
