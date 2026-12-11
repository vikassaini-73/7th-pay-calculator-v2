import { formatLongDate } from "../core/dates.js";
import { numberToWords } from "../core/math.js";

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderSummaryCards(result) {
  const { fixation, totals, installments, rows } = result;
  const latest = rows[rows.length - 1];
  const allowanceLine = latest
    ? `Basic ₹${latest.basic7.toLocaleString("en-IN")} + DA ₹${latest.da7.toLocaleString("en-IN")} + HRA ₹${latest.hra7.toLocaleString("en-IN")} + CCA ₹${latest.cca7.toLocaleString("en-IN")} + NPA ₹${latest.npa7.toLocaleString("en-IN")}`
    : "—";

  return `
    <div class="kpi-grid">
      <div class="kpi-card highlight">
        <span class="kpi-label">Revised Basic Pay (7th Pay)</span>
        <strong class="kpi-value">₹${fixation.revisedPay.toLocaleString("en-IN")}</strong>
        <span class="kpi-sub">${esc(fixation.level)} • Cell ${fixation.cellNo} (Old: ₹${fixation.oldBasic.toLocaleString("en-IN")})</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Latest Monthly Salary (${latest ? esc(latest.month) : "—"})</span>
        <strong class="kpi-value">₹${latest ? latest.due.toLocaleString("en-IN") : "0"}</strong>
        <span class="kpi-sub">${esc(allowanceLine)}</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Net Payable Arrear</span>
        <strong class="kpi-value">₹${totals.netArrear.toLocaleString("en-IN")}</strong>
        <span class="kpi-sub">${rows.length} month(s) calculated</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">2017 Installments (30 / 30 / 40)</span>
        <strong class="kpi-value">₹${installments.inst1.toLocaleString("en-IN")} / ₹${installments.inst2.toLocaleString("en-IN")} / ₹${installments.inst3.toLocaleString("en-IN")}</strong>
        <span class="kpi-sub">Jan–Sep 2017 Total: ₹${totals.janSep2017Arrear.toLocaleString("en-IN")}</span>
      </div>
    </div>
  `;
}

export function renderExplanation(result) {
  const { fixation, history } = result;
  const steps = [];
  if (fixation.mode === "PROBATION") {
    steps.push(`Probationer-Trainee: Fixed remuneration ₹${fixation.probationFixedNew.toLocaleString("en-IN")}/mo (Schedule-IV) until probation completion, then Cell 1 of ${fixation.level} (₹${fixation.revisedPay.toLocaleString("en-IN")}).`);
  } else if (fixation.mode === "REGULAR_NPA") {
    steps.push(`Rule 11(1)(B) NPA Fitment: (₹${fixation.oldBasic} × 2.57 = ₹${fixation.baseFitment}) + 125% DA on 25% pre-revised NPA (₹${fixation.daOnPreRevisedNpa}) = ₹${fixation.fitmentAmount} → ${fixation.level} Cell ${fixation.cellNo} (₹${fixation.revisedPay}).`);
  } else {
    steps.push(`Rule 11(1)(A) Fitment: ₹${fixation.oldBasic} × 2.57 = ₹${fixation.fitmentAmount} → equal or next higher cell in ${fixation.level}: Cell ${fixation.cellNo} (₹${fixation.revisedPay}).`);
  }
  steps.push(`ACP Eligibility: ${fixation.acpRuleInfo.rule} (${fixation.acpRuleInfo.category} — ${fixation.acpRuleInfo.years.join("/")} years).`);

  const histRows = history
    .map((h) => `<tr><td>${esc(formatLongDate(h.date))}</td><td>${esc(h.event)}</td><td>${esc(h.level)} (Cell ${h.cellNo})</td><td>₹${h.pay7.toLocaleString("en-IN")}</td><td>₹${h.basic6.toLocaleString("en-IN")}</td></tr>`)
    .join("");

  return `
    <div class="card">
      <h3>Calculation Explanation & Progression Timeline</h3>
      <ul class="explain-list">${steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
      <div class="table-scroll">
        <table class="data-table">
          <thead><tr><th>Effective Date</th><th>Event</th><th>Pay Level & Cell</th><th>7th Pay Basic</th><th>6th Pay Basic</th></tr></thead>
          <tbody>${histRows}</tbody>
        </table>
      </div>
    </div>
  `;
}

export function renderStatement(input, result) {
  const { fixation, history } = result;
  const lastIncrementDateStr =
    fixation.mode === "PROBATION"
      ? "Not Applicable (Probationer-Trainee)"
      : input.optionDate > "2016-07-01"
        ? "July 1, 2016"
        : "July 1, 2015";
  const nextIncEvent = history.find((h, idx) => idx > 0 && h.event.toLowerCase().includes("increment"));
  const nextIncrementDateStr = nextIncEvent ? formatLongDate(nextIncEvent.date) : "Not Applicable";
  const serviceShort = (input.serviceName || "").replace(/\s*Service\s*$/i, "");

  const incRows = history
    .slice(1)
    .map(
      (h) => `
      <tr>
        <td class="num"></td>
        <td class="sub-item">${esc(formatLongDate(h.date))} — ${esc(h.event)}</td>
        <td>₹${h.pay7} (${esc(h.level.replace("-", " "))})</td>
      </tr>`
    )
    .join("");

  return `
    <div class="statement-doc" id="printableStatement">
      <div class="doc-head">
        <h2>STATEMENT OF FIXATION OF PAY UNDER</h2>
        <h2>RAJASTHAN CIVIL SERVICES (REVISED PAY) RULES, 2017</h2>
      </div>
      <p class="doc-dept"><strong>Name of Department/Office :</strong> ${esc(input.departmentName)}</p>
      <div class="table-scroll">
        <table class="doc-table">
          <tr><td class="num">1.</td><td>Name and Designation of the Government Servant</td><td>${esc(input.employeeName)}<br>${esc(input.designation)}</td></tr>
          <tr><td class="num">2.</td><td>For substantive/officiating post</td><td></td></tr>
          <tr><td class="num"></td><td class="sub-item">(I.) Existing Running Pay Band</td><td>PB ${esc(fixation.gpMeta.payBand)}</td></tr>
          <tr><td class="num"></td><td class="sub-item">(II.) Existing Grade Pay</td><td>GP ${fixation.gpMeta.gp}</td></tr>
          <tr><td class="num"></td><td class="sub-item">(III.) Existing Grade Pay No.</td><td>${esc(fixation.gpMeta.gpNo)}</td></tr>
          <tr><td class="num">3.</td><td>Date of last increment in the running Pay Band &amp; Grade Pay</td><td>${esc(lastIncrementDateStr)}</td></tr>
          <tr><td class="num">4.</td><td>Date from which Rajasthan Civil Services (Revised Pay) Rules, 2017 opted (permissible as per rules)</td><td>${esc(formatLongDate(input.optionDate))}</td></tr>
          <tr><td class="num">5.</td><td>Existing Emoluments as defined in Rule 5(iv)</td><td></td></tr>
          <tr><td class="num"></td><td class="sub-item">(A.) Basic Pay as defined in Rule 5(i)</td><td>₹${fixation.oldBasic}</td></tr>
          <tr><td class="num"></td><td class="sub-item">(B.) Personal Pay, if any</td><td>0</td></tr>
          <tr><td class="num"></td><td class="sub-item">(C.) Dearness Allowance at the rate of ${fixation.da6Pct}% of Basic Pay</td><td>₹${fixation.da6Amount}</td></tr>
          <tr><td class="num"></td><td class="sub-item">(D.) Total Emoluments (A+B+C)</td><td>₹${fixation.existingEmoluments}</td></tr>
          <tr><td class="num">6.</td><td>Applicable Level in Pay Matrix corresponding to Running Pay Band and Grade Pay shown at S. No. 2</td><td>${esc(fixation.level)}</td></tr>
          <tr><td class="num">7.</td><td>Amount arrived at by multiplying Basic Pay as at S. No. 5A by 2.57 (rounded in Rs.)${fixation.mode === "REGULAR_NPA" ? " + DA on pre-revised NPA" : ""}</td><td>₹${fixation.fitmentAmount}</td></tr>
          <tr><td class="num">8.</td><td>Revised Emoluments:<br>Pay in the Level in the Pay Matrix (Cell ${fixation.cellNo})</td><td><strong>₹${fixation.revisedPay}</strong></td></tr>
          <tr><td class="num">9.</td><td>Difference of existing emoluments and revised emolument:</td><td></td></tr>
          <tr><td class="num"></td><td class="sub-item">(I.) Existing emoluments as at S. No. 5</td><td>₹${fixation.existingEmoluments}</td></tr>
          <tr><td class="num"></td><td class="sub-item">(II.) Revised emoluments as at S. No. 8</td><td>₹${fixation.revisedPay}</td></tr>
          <tr><td class="num"></td><td class="sub-item">(III.) Personal Pay under Rule 11(6) i.e. difference of item (I)-(II) (To be absorbed in future increases in pay)</td><td>${fixation.personalPayRule11_6 > 0 ? `₹${fixation.personalPayRule11_6}` : "Not Applicable"}</td></tr>
          <tr><td class="num">10.</td><td>Date of next increment under Rule 13</td><td>${esc(nextIncrementDateStr)}</td></tr>
          <tr><td class="num">11.</td><td>Date of Increment/Promotion/ACP</td><td></td></tr>
          ${incRows || '<tr><td class="num"></td><td colspan="2">No subsequent events within selected period</td></tr>'}
          <tr><td class="num">12.</td><td colspan="2"><strong>Remarks:</strong> 01.01.2016 to 31.12.2016 Notional; 01.01.2017 to 30.09.2017 Basic+DA Arrear (30/30/40 installments); Actual Allowances w.e.f. 01.10.2017.</td></tr>
        </table>
      </div>

      <table class="cert-table" border="0" cellspacing="0" cellpadding="0">
        <tr><td colspan="2"><strong>Certified that:</strong></td></tr>
        <tr><td class="cert-idx">(I)</td><td>Pay in the Level in the Pay Matrix has been fixed Rs. ${fixation.revisedPay} as above in accordance with the Rajasthan Civil Services (Revised Pay) Rules, 2017.</td></tr>
        <tr>
          <td class="cert-idx">(II)</td>
          <td>
            The entry of the post is appearing in the aforesaid rules at S. No. ______ of Schedule - II Section 'A'/'B'/'C' under:-<br>
            &nbsp;&nbsp;&nbsp;&nbsp;(a) Name of Department: ${esc(input.departmentName)}<br>
            &nbsp;&nbsp;&nbsp;&nbsp;(b) Name of Service: ${esc(serviceShort)}
          </td>
        </tr>
        <tr><td class="cert-idx">(III)</td><td>An undertaking has been obtained from the employee to refund overpayments, if any, which may subsequently detected.</td></tr>
      </table>

      <table class="sig-table" border="0" cellspacing="0" cellpadding="0">
        <tr>
          <td class="sig-left"><strong>Place:</strong><br><strong>Date:</strong></td>
          <td class="sig-right"><strong>Signature &amp; Designation of<br>Head of Office/Head of Department</strong></td>
        </tr>
        <tr><td colspan="2" class="sig-spacer">&nbsp;</td></tr>
        <tr>
          <td class="sig-left"></td>
          <td class="sig-right"><strong>Checked and Approved</strong></td>
        </tr>
        <tr><td colspan="2" class="sig-spacer">&nbsp;</td></tr>
        <tr>
          <td class="sig-left"><strong>Date:</strong></td>
          <td class="sig-right"><strong>Accounts Officer/Asstt. Accounts Officer-I</strong></td>
        </tr>
        <tr>
          <td class="sig-left"><strong>No.:</strong> ${esc(input.fileNumber || "")}</td>
          <td class="sig-right"><strong>Date:</strong></td>
        </tr>
        <tr>
          <td class="sig-left">
            <strong>Copy to:-</strong><br>
            1. Head of Office/Department ${esc(input.departmentName)}<br>
            2. Accounts Officer/Asstt. Accounts Officer-I<br>
            3. Employee concern Shri./Smt./Kumari ${esc(input.employeeName)}
          </td>
          <td class="sig-right sig-bottom"><strong>Accounts Officer/Asstt. Accounts Officer-I</strong></td>
        </tr>
      </table>
    </div>
  `;
}

export function renderArrearSheet(input, result) {
  const { rows, totals, installments } = result;
  const startMonthUpper = (rows[0]?.month || "JANUARY 2017").toUpperCase();
  const endMonthUpper = (rows[rows.length - 1]?.month || "SEPTEMBER 2017").toUpperCase();
  const body = rows
    .map((r, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${esc(r.month)}${r.isApproximation ? ' <span title="Month-level approximation for mid-month date">(Approx.)</span>' : ""}</td>
        <td class="r">${r.basic7}</td>
        <td class="r">${r.da7} (${r.da7Pct}%)</td>
        <td class="r">${r.hra7}</td>
        <td class="r">${r.cca7}</td>
        <td class="r">${r.npa7}</td>
        <td class="r b">${r.due}</td>
        <td class="r">${r.basic6}</td>
        <td class="r">${r.da6} (${r.da6Pct}%)</td>
        <td class="r">${r.hra6}</td>
        <td class="r">${r.cca6Unsupported ? "N/A (Unsupported)" : (r.cca6 ?? 0)}</td>
        <td class="r">${r.npa6}</td>
        <td class="r b">${r.drawn}</td>
        <td class="r b ${r.diff >= 0 ? "pos" : "neg"}">${r.diff}</td>
      </tr>
    `)
    .join("");

  return `
    <div class="statement-doc landscape" id="printableArrear">
      <div class="doc-head">
        <h2>7th PAY ARREAR CALCULATION SHEET</h2>
        <h2>FOR THE PERIOD ${esc(startMonthUpper)} TO ${esc(endMonthUpper)}</h2>
      </div>
      <p class="doc-dept"><strong>Name of Department/Office:</strong> ${esc(input.departmentName)}</p>
      <p class="arrear-emp-line"><strong>Employee Name:</strong> ${esc(input.employeeName)} &nbsp;&nbsp;&nbsp;&nbsp; <strong>Designation:</strong> ${esc(input.designation)}</p>
      <div class="table-scroll">
        <table class="doc-table arrear-table">
          <thead>
            <tr>
              <th rowspan="2">S.No.</th><th rowspan="2">Month</th>
              <th colspan="6">7th Pay (Due)</th>
              <th colspan="6">6th Pay (Drawn)</th>
              <th rowspan="2">Difference (Net Arrear)</th>
            </tr>
            <tr>
              <th>Basic</th><th>DA</th><th>HRA</th><th>CCA</th><th>NPA</th><th>Total Due</th>
              <th>Basic+GP</th><th>DA</th><th>HRA</th><th>CCA</th><th>NPA</th><th>Total Drawn</th>
            </tr>
          </thead>
          <tbody>${body}</tbody>
          <tfoot>
            <tr>
              <td colspan="7"><strong>TOTAL</strong></td>
              <td class="r"><strong>${totals.due}</strong></td>
              <td colspan="5"></td>
              <td class="r"><strong>${totals.drawn}</strong></td>
              <td class="r"><strong>${totals.netArrear}</strong></td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p class="arrear-words">
        <strong>Net Payable Arrear Amount:</strong> Rs. <strong>${totals.netArrear.toLocaleString("en-IN")}</strong> (in words: Rupees ${esc(numberToWords(totals.netArrear).toUpperCase())} Only)<br>
        <strong>2017 Installments (30/30/40):</strong> ₹${installments.inst1.toLocaleString("en-IN")} + ₹${installments.inst2.toLocaleString("en-IN")} + ₹${installments.inst3.toLocaleString("en-IN")}
      </p>
      <table class="sig-table" border="0" cellspacing="0" cellpadding="0">
        <tr>
          <td class="sig-left"><strong>Place:</strong><br><strong>Date:</strong></td>
          <td class="sig-right"><strong>Signature of Head of Office/DDO</strong></td>
        </tr>
      </table>
    </div>
  `;
}
