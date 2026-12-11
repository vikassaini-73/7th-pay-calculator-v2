import { GRADE_PAY_OPTIONS, LEVEL_MAPPING } from "../data/payMatrix.js";
import { validateInput } from "../validation/validator.js";
import { runCalculation } from "../engine/arrearEngine.js";
import { getACPRuleInfo, getGradePayMeta } from "../engine/fixationEngine.js";
import { parseISODate, monthNameYear, ymKey } from "../core/dates.js";
import {
  renderSummaryCards,
  renderExplanation,
  renderStatement,
  renderArrearSheet
} from "./renderer.js";

function populateGradePaySelects() {
  const mainSel = document.getElementById("gradePayCode");
  mainSel.innerHTML = GRADE_PAY_OPTIONS.map(
    (o) => `<option value="${o.code}" ${o.code === "GP15_PB2" ? "selected" : ""}>${o.label}</option>`
  ).join("");

  const subHtml = `<option value="">-- Select Grade Pay --</option>` +
    GRADE_PAY_OPTIONS.map((o) => `<option value="${o.code}">${o.label}</option>`).join("");
  ["acpPayband", "firstPayband", "secondPayband"].forEach((id) => {
    document.getElementById(id).innerHTML = subHtml;
  });
}

function readFormInput() {
  return {
    serviceName: document.getElementById("serviceName").value,
    status: document.querySelector('input[name="status"]:checked').value,
    optionDate: document.getElementById("optionDate").value,
    probationDate: document.getElementById("probationDate").value,
    employeeName: document.getElementById("employeeName").value,
    departmentName: document.getElementById("departmentName").value,
    designation: document.getElementById("designation").value,
    fileNumber: document.getElementById("fileNumber").value,
    gradePayCode: document.getElementById("gradePayCode").value,
    oldBasic: document.getElementById("oldBasic").value,
    cityClass: document.getElementById("cityClass").value,
    ccaCity: document.getElementById("ccaCity").value,
    npaApplicable: document.querySelector('input[name="npa"]:checked').value === "Yes",
    arrearEndDate: document.getElementById("arrearEndDate").value,
    acp: {
      enabled: document.getElementById("acpEnabled").checked,
      date: document.getElementById("acpDate").value,
      incrementApplicable: document.querySelector('input[name="acpInc"]:checked')?.value === "Yes",
      gradePayCode: document.getElementById("acpPayband").value
    },
    firstPromotion: {
      enabled: document.getElementById("firstPromoEnabled").checked,
      actualDate: document.getElementById("firstActualDate").value,
      joiningDate: document.getElementById("firstJoiningDate").value,
      incrementApplicable: document.querySelector('input[name="firstInc"]:checked')?.value === "Yes",
      gradePayCode: document.getElementById("firstPayband").value
    },
    secondPromotion: {
      enabled: document.getElementById("secondPromoEnabled").checked,
      actualDate: document.getElementById("secondActualDate").value,
      joiningDate: document.getElementById("secondJoiningDate").value,
      incrementApplicable: document.querySelector('input[name="secondInc"]:checked')?.value === "Yes",
      gradePayCode: document.getElementById("secondPayband").value
    }
  };
}

function syncConditionalUI() {
  const isProb = document.querySelector('input[name="status"]:checked').value === "Probation";
  document.getElementById("probationGroup").hidden = !isProb;
  document.getElementById("acpGroup").hidden = !document.getElementById("acpEnabled").checked;
  document.getElementById("firstPromoGroup").hidden = !document.getElementById("firstPromoEnabled").checked;
  document.getElementById("secondPromoGroup").hidden = !document.getElementById("secondPromoEnabled").checked;

  const gpCode = document.getElementById("gradePayCode").value;
  const level = LEVEL_MAPPING[gpCode] || "Level-13";
  const meta = getGradePayMeta(gpCode);
  document.getElementById("derivedLevel").value = `${level} (${meta.payBand} GP ${meta.gp})`;

  const acpInfo = getACPRuleInfo(level);
  document.getElementById("acpCategoryHint").textContent =
    `${acpInfo.rule} (${acpInfo.years.join(" / ")} years — ${acpInfo.category}) • Enable only if applicable.`;

  const isNpa = document.querySelector('input[name="npa"]:checked').value === "Yes";
  document.getElementById("fixationRuleChip").textContent = isProb
    ? "Rule 16–17 & Schedule-IV • Probation Fixed Remuneration → Cell 1"
    : isNpa
      ? "Rule 11(1)(B) • 2.57 Fitment + 125% DA on Pre-revised NPA"
      : "Rule 11(1)(A) • 2.57 Fitment Factor (Schedule-I Part-B)";

  const opt = parseISODate(document.getElementById("optionDate").value);
  if (opt) {
    const startY = ymKey(opt.y, opt.m) > ymKey(2017, 1) ? opt.y : 2017;
    const startM = ymKey(opt.y, opt.m) > ymKey(2017, 1) ? opt.m : 1;
    document.getElementById("arrearStartPreview").value = monthNameYear(startY, startM);
  }
}

function switchTab(tabName) {
  document.querySelectorAll(".tab-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tabName);
  });
  ["statement", "arrear", "timeline"].forEach((t) => {
    const panel = document.getElementById(`tab-${t}`);
    panel.hidden = t !== tabName;
    panel.classList.toggle("active", t === tabName);
  });
  const isArrear = tabName === "arrear";
  document.getElementById("printBtn").textContent =
    isArrear ? "Print / Save Arrear PDF" : "Print / Save Statement PDF";

  let styleTag = document.getElementById("print-orientation-style");
  if (!styleTag) {
    styleTag = document.createElement("style");
    styleTag.id = "print-orientation-style";
    document.head.appendChild(styleTag);
  }
  styleTag.textContent = isArrear
    ? "@media print { @page { size: A4 landscape; margin: 10mm; } }"
    : "@media print { @page { size: A4 portrait; margin: 10mm; } }";
}

function downloadWordDoc() {
  const isArrear = !document.getElementById("tab-arrear").hidden;
  const html = isArrear
    ? document.getElementById("arrearMount").innerHTML
    : document.getElementById("statementMount").innerHTML;
  if (!html.trim()) return;

  const empName = (document.getElementById("employeeName").value.trim() || "Employee").replace(/[\\/:*?"<>|]/g, "_");
  const filename = isArrear ? `${empName}_7th_Pay_Arrear.doc` : `${empName}_7th_Pay_Statement.doc`;
  const pageSize = isArrear ? "11.69in 8.27in" : "8.27in 11.69in";
  const orientation = isArrear ? "mso-page-orientation: landscape;" : "";

  const docContent = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="UTF-8">
  <title>${filename}</title>
  <style>
    @page Section1 { size: ${pageSize}; margin: 0.35in 0.4in; ${orientation} }
    div.Section1 { page: Section1; }
    body { font-family: 'Times New Roman', serif; font-size: 8.5pt; line-height: 1.2; color: #000; margin: 0; padding: 0; }
    .doc-head { text-align: center; margin-bottom: 6px; text-transform: uppercase; }
    .doc-head h2 { font-size: 10pt; margin: 1px 0; }
    .doc-dept { text-align: center; font-weight: bold; font-size: 9pt; margin: 4px 0 6px; }
    .arrear-emp-line { font-size: 9pt; margin: 4px 0 6px; }
    .doc-table { width: 100%; border-collapse: collapse; margin: 5px 0; }
    .doc-table th, .doc-table td { border: 1px solid #000; padding: 3px 5px; font-size: 8pt; vertical-align: top; }
    .doc-table th { background-color: #f2f2f2; font-weight: bold; text-align: center; }
    .doc-table td.num { width: 28px; text-align: center; }
    .doc-table td.sub-item { padding-left: 18px; }
    .r { text-align: right; }
    .b { font-weight: bold; }
    .cert-table { width: 100%; border: none; border-collapse: collapse; margin-top: 8px; font-size: 8.5pt; }
    .cert-table td { border: none; padding: 2px 0; vertical-align: top; }
    .cert-idx { width: 24px; }
    .sig-table { width: 100%; border: none; border-collapse: collapse; margin-top: 14px; font-size: 8.5pt; }
    .sig-table td { border: none; padding: 2px 0; vertical-align: top; }
    .sig-left { width: 52%; text-align: left; }
    .sig-right { width: 48%; text-align: center; }
    .sig-bottom { vertical-align: bottom; }
    .sig-spacer { height: 12px; }
    .arrear-words { font-size: 8.5pt; margin-top: 8px; line-height: 1.4; }
  </style>
</head>
<body><div class="Section1">${html}</div></body>
</html>`;

  const blob = new Blob(["\ufeff", docContent], { type: "application/msword" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function handleCalculate(targetTab) {
  const input = readFormInput();
  const validation = validateInput(input);
  const msgBox = document.getElementById("messages");
  const outBox = document.getElementById("resultsSection");

  if (!validation.valid) {
    msgBox.innerHTML = `<div class="alert error"><strong>Validation Errors:</strong><ul>${validation.errors.map((e) => `<li>${e.message}</li>`).join("")}</ul></div>`;
    outBox.hidden = true;
    document.getElementById("navResultsLink").hidden = true;
    return;
  }

  const result = runCalculation(input);
  document.getElementById("revisedBasicPreview").value =
    `₹${result.fixation.revisedPay.toLocaleString("en-IN")} (${result.fixation.level} • Cell ${result.fixation.cellNo})`;

  const allWarnings = [...validation.warnings, ...result.warnings];
  msgBox.innerHTML = allWarnings.length
    ? `<div class="alert warn"><strong>Official Rule Notices (${result.complianceStatus}):</strong><ul>${allWarnings.map((w) => `<li><strong>[${w.status} • ${w.code}]</strong> ${w.message}</li>`).join("")}</ul></div>`
    : `<div class="alert ok"><strong>Compliance Status:</strong> ${result.complianceStatus} — All applied rules verified from official Finance Department PDFs.</div>`;

  document.getElementById("summaryMount").innerHTML = renderSummaryCards(result);
  document.getElementById("statementMount").innerHTML = renderStatement(input, result);
  document.getElementById("arrearMount").innerHTML = renderArrearSheet(input, result);
  document.getElementById("explanationMount").innerHTML = renderExplanation(result);

  document.getElementById("printBtn").disabled = false;
  document.getElementById("downloadWordBtn").disabled = false;
  document.getElementById("navResultsLink").hidden = false;
  outBox.hidden = false;
  switchTab(targetTab);
  outBox.scrollIntoView({ behavior: "smooth", block: "start" });
}

function handleReset() {
  document.getElementById("calcForm").reset();
  document.getElementById("revisedBasicPreview").value = "";
  document.getElementById("messages").innerHTML = "";
  document.getElementById("resultsSection").hidden = true;
  document.getElementById("navResultsLink").hidden = true;
  document.getElementById("printBtn").disabled = true;
  document.getElementById("downloadWordBtn").disabled = true;
  syncConditionalUI();
}

window.addEventListener("DOMContentLoaded", () => {
  populateGradePaySelects();
  syncConditionalUI();

  document.querySelectorAll('input[name="status"], input[name="npa"], #gradePayCode, #optionDate, #acpEnabled, #firstPromoEnabled, #secondPromoEnabled').forEach((el) => {
    el.addEventListener("change", syncConditionalUI);
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  document.getElementById("calcPayBtn").addEventListener("click", () => handleCalculate("statement"));
  document.getElementById("viewStatementBtn").addEventListener("click", () => handleCalculate("statement"));
  document.getElementById("viewArrearBtn").addEventListener("click", () => handleCalculate("arrear"));
  document.getElementById("downloadWordBtn").addEventListener("click", downloadWordDoc);
  document.getElementById("printBtn").addEventListener("click", () => window.print());
  document.getElementById("resetBtn").addEventListener("click", handleReset);
});
