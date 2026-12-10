// Reads one fund's NAV from AMFI's daily NAVAll.txt, by ISIN.


export const NAV_SOURCE = "https://portal.amfiindia.com/spages/NAVAll.txt";
export interface AmfiNav {
  isin: string;
  schemeCode: string;
  name: string;
  date: string;
  nav: number;
  goldEtf: boolean;
  source: string;
}
const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
export function amfiDate(value: string): string | null {
  const match = /^(\d{2})-([A-Za-z]{3})-(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const month =
    months.findIndex((m) => m.toLowerCase() === match[2].toLowerCase()) + 1;
  const iso = `${match[3]}-${String(month).padStart(2, "0")}-${match[1]}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return month > 0 &&
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === iso
    ? iso
    : null;
}
/** Supports both AMFI's current eight-column and legacy six-column files. ISIN only, no name guessing. */
export function parseAmfiNav(text: string, isin: string): AmfiNav | null {
  if (!/^IN[A-Z0-9]{10}$/.test(isin)) return null;
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const header = lines
    .find((l) => l.startsWith("Scheme Code;"))
    ?.split(";")
    .map((s) => s.trim());
  if (!header) throw new Error("AMFI returned an unsupported NAV format.");
  const navIndex = header.indexOf("Net Asset Value"),
    dateIndex = header.indexOf("Date"),
    nameIndex = header.indexOf("Scheme Name");
  if (navIndex < 0 || dateIndex < 0 || nameIndex < 0)
    throw new Error("AMFI's NAV columns could not be identified.");
  let group = "";
  const matches: AmfiNav[] = [];
  for (const line of lines) {
    if (
      line.startsWith("Open Ended Schemes") ||
      line.startsWith("Close Ended Schemes") ||
      line.startsWith("Interval Fund Schemes")
    )
      group = line;
    if (!line.includes(";")) continue;
    const fields = line.split(";").map((s) => s.trim());
    if (fields[1] !== isin && fields[2] !== isin) continue;
    const nav = Number(fields[navIndex]),
      date = amfiDate(fields[dateIndex] ?? "");
    if (
      !/^\d+$/.test(fields[0]) ||
      !fields[nameIndex] ||
      !date ||
      !Number.isFinite(nav) ||
      nav <= 0
    )
      throw new Error("AMFI returned an invalid NAV for this ISIN.");
    matches.push({
      isin,
      schemeCode: fields[0],
      name: fields[nameIndex],
      date,
      nav,
      goldEtf: /Other Scheme\s*-\s*Gold ETF\)/i.test(group),
      source: NAV_SOURCE,
    });
  }
  if (matches.length > 1)
    throw new Error(
      "AMFI returned more than one NAV for this ISIN. The match needs review.",
    );
  return matches[0] ?? null;
}
