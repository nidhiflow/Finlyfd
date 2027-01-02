export type ReportPeriod = "daily" | "weekly" | "monthly" | "quarterly" | "halfYearly" | "annual" | "custom";
const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
export function getReportRange(period: ReportPeriod, anchor: Date, start?: Date | null, end?: Date | null, weekStart = 1) {
  let first = dayStart(anchor), last = first, prevFirst: Date, prevLast: Date;
  if (period === "custom") {
    if (!start || !end || start > end) return null;
    first = dayStart(start); last = dayStart(end);
  } else if (period === "weekly") {
    first = addDays(first, -((first.getDay() - weekStart + 7) % 7)); last = addDays(first, 6);
  } else if (period === "monthly") {
    first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
  } else if (period === "quarterly" || period === "halfYearly") {
    const length=period==="quarterly"?3:6, startMonth=Math.floor(anchor.getMonth()/length)*length;
    first=new Date(anchor.getFullYear(),startMonth,1);last=new Date(anchor.getFullYear(),startMonth+length,0);
  } else if (period === "annual") {
    first = new Date(anchor.getFullYear(), 0, 1);
    last = new Date(anchor.getFullYear(), 11, 31);
  }
  prevLast = addDays(first, -1);
  if (period === "monthly") prevFirst = new Date(first.getFullYear(), first.getMonth() - 1, 1);
  else if (period === "quarterly" || period === "halfYearly") prevFirst = new Date(first.getFullYear(), first.getMonth() - (period==="quarterly"?3:6), 1);
  else if (period === "annual") prevFirst = new Date(first.getFullYear() - 1, 0, 1);
  else {
    const days = Math.round((Date.UTC(last.getFullYear(), last.getMonth(), last.getDate()) -
      Date.UTC(first.getFullYear(), first.getMonth(), first.getDate())) / 86400000) + 1;
    prevFirst = addDays(first, -days);
  }
  const params = (a: Date, b: Date) => ({ startDate: a.toISOString(), endDate: endOfDay(b).toISOString() });
  return { first, last, current: params(first, last), previous: params(prevFirst, prevLast) };
}
export function moveReportDate(period: ReportPeriod, anchor: Date, delta: number) {
  if (period === "annual") return new Date(anchor.getFullYear() + delta, 0, 1);
  if (period === "quarterly" || period === "halfYearly") { const n=period==="quarterly"?3:6;return new Date(anchor.getFullYear(),Math.floor(anchor.getMonth()/n)*n+delta*n,1); }
  if (period === "monthly") return new Date(anchor.getFullYear(), anchor.getMonth() + delta, 1);
  return addDays(anchor, delta * (period === "weekly" ? 7 : 1));
}

export function localDateKey(value: string | Date) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return "";
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
}
export function parseLocalDateKey(key: string) {
  const [year,month,day] = key.split("-").map(Number);
  return new Date(year,month-1,day);
}
