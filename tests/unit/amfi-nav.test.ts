import { describe, expect, it } from "vitest";
import { amfiDate, parseAmfiNav } from "@/lib/amfi-nav";

const isin = "INF000000001";
const header =
  "Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Plan;Option;Net Asset Value;Date";
const text = `${header}\nOpen Ended Schemes(Other Scheme - Gold ETF)\n123;${isin};-;Synthetic Gold ETF;;;100.1256;16-Nov-2026\n`;

describe("AMFI NAV file", () => {
  it("matches by ISIN in the current feed, keeps decimal NAV and spots Gold ETFs", () => {
    const nav = parseAmfiNav(text, isin);
    expect(nav?.nav).toBe(100.1256);
    expect(nav?.goldEtf).toBe(true);
    expect(nav?.date).toBe("2026-11-16");
    expect(parseAmfiNav(text, "INF000000002")).toBeNull();
  });

  it("reads the old six-column feed", () => {
    const old = `Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Net Asset Value;Date\nOpen Ended Schemes(Other Scheme - Fund of Funds)\n123;${isin};-;Synthetic Gold Fund of Fund;99.1234;16-Nov-2026`;
    expect(parseAmfiNav(old, isin)?.nav).toBe(99.1234);
    expect(parseAmfiNav(old, isin)?.goldEtf).toBe(false);
  });

  it("rejects impossible dates, duplicate ISIN matches and bad NAVs", () => {
    expect(amfiDate("31-Feb-2026")).toBeNull();
    expect(amfiDate("29-Feb-2024")).toBe("2024-02-29");
    expect(amfiDate("16-Nope-2026")).toBeNull();
    expect(() =>
      parseAmfiNav(text + `456;${isin};-;Other;;;101;16-Nov-2026`, isin),
    ).toThrow(/more than one/);
    expect(() => parseAmfiNav(text.replace("100.1256", "N.A."), isin)).toThrow(
      /invalid/,
    );
  });
});
