// Timezone-safe ISO date utilities (YYYY-MM-DD)

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

export function parseISODate(str) {
  if (!str || typeof str !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return { y, m: mo, d, iso: str.trim() };
}

export function ymKey(y, m) {
  return y * 100 + m;
}

export function compareISO(a, b) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function formatLongDate(iso) {
  const p = parseISODate(iso);
  if (!p) return "";
  return `${MONTHS[p.m - 1]} ${p.d}, ${p.y}`;
}

export function monthNameYear(y, m) {
  return `${MONTHS[m - 1]} ${y}`;
}

export function completedMonthsBetween(startIso, endIso) {
  const s = parseISODate(startIso);
  const e = parseISODate(endIso);
  if (!s || !e) return 0;
  let months = (e.y - s.y) * 12 + (e.m - s.m);
  if (e.d < s.d) months -= 1;
  return months;
}

export function iterateMonths(startY, startM, endY, endM) {
  const list = [];
  let y = startY;
  let m = startM;
  while (ymKey(y, m) <= ymKey(endY, endM)) {
    list.push({ y, m, isoFirst: `${y}-${String(m).padStart(2, "0")}-01`, label: monthNameYear(y, m) });
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return list;
}
