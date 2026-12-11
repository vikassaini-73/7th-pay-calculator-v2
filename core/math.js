// Integer-safe payroll math helpers (no floating-point drift on percentages)

export function roundRupee(value) {
  return Math.round(value);
}

export function roundPct(amount, pct) {
  // Exact integer-scaled rounding: Math.round((amount * pct) / 100)
  return Math.round((amount * pct) / 100);
}

export function fitment257(amount) {
  // Avoid float drift of amount * 2.57 by scaling by 257 / 100
  return Math.round((amount * 257) / 100);
}

export function ceilToTen(amount) {
  return Math.ceil(amount / 10) * 10;
}

export function sixthPayIncrement(basic6) {
  // 3% of 6th Pay Basic rounded up to next multiple of 10
  return Math.ceil((basic6 * 3) / 100 / 10) * 10;
}

export function splitInstallments30_30_40(totalArrear) {
  if (totalArrear <= 0) {
    return { inst1: 0, inst2: 0, inst3: 0, total: totalArrear };
  }
  const inst1 = Math.floor((totalArrear * 30) / 100);
  const inst2 = Math.floor((totalArrear * 30) / 100);
  const inst3 = totalArrear - inst1 - inst2;
  return { inst1, inst2, inst3, total: totalArrear };
}

export function numberToWords(n) {
  if (n === 0) return "Zero";
  if (n < 0) return "Minus " + numberToWords(Math.abs(n));
  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
    "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"
  ];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const convert = (num) => {
    if (num < 20) return ones[num];
    if (num < 100) return tens[Math.floor(num / 10)] + (num % 10 ? " " + ones[num % 10] : "");
    if (num < 1000) return ones[Math.floor(num / 100)] + " Hundred" + (num % 100 ? " and " + convert(num % 100) : "");
    return "";
  };
  let out = "";
  let rem = Math.round(n);
  const crore = Math.floor(rem / 10000000);
  if (crore) { out += convert(crore) + " Crore "; rem %= 10000000; }
  const lakh = Math.floor(rem / 100000);
  if (lakh) { out += convert(lakh) + " Lakh "; rem %= 100000; }
  const thou = Math.floor(rem / 1000);
  if (thou) { out += convert(thou) + " Thousand "; rem %= 1000; }
  if (rem) out += convert(rem);
  return out.trim();
}
