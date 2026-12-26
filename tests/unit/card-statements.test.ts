import { describe, expect, it } from "vitest";
import { parseCardStatement } from "@/lib/card-statements";

// The owner's SBI Card statement email of 26 Dec 2026, as Gmail's plain
// text gives it (links and the footer cut).
const SBI_BODY = ` Untitled Document
| |
| Dear Cardholder Attached herewith is the monthly statement of your SBI Credit Card ending with XXXX XXXX XXXX XX48. Please note that your statement is password protected for security reasons. Given below is the summary of your Statement for a quick reference. |
| |
| Total amount due () |
| 57,354.00 |
| | |
| Minimum amount due () |
| 9,244.00 |
| | |
| Payment due date |
| 14-Jan-2027 |
| Note: We request you to add our E-mail ID statements@sbicard.com to your contact list |`;

const email = (
  over: Partial<Parameters<typeof parseCardStatement>[0]> = {},
) => ({
  id: "m1",
  from: "SBI Credit Card Statement <Statements@sbicard.com>",
  subject: "Your PhonePe SBI Card SELECT Monthly Statement -Dec 2026",
  date: "2026-12-26T13:25:06Z",
  body: SBI_BODY,
  ...over,
});

describe("parseCardStatement", () => {
  it("reads an SBI Card statement email", () => {
    expect(parseCardStatement(email())).toEqual({
      source_id: "m1",
      ending: "48",
      month: "2026-12",
      amount: 57354,
      min_due: 9244,
      due_date: "2027-01-14",
    });
  });

  it("reads it with the rupee sign and line breaks of Apps Script", () => {
    const body = SBI_BODY.replace(/\| /g, "")
      .replace(/ \|/g, "")
      .replace(/\(\)/g, "(₹)");
    expect(parseCardStatement(email({ body }))?.amount).toBe(57354);
    expect(parseCardStatement(email({ body }))?.due_date).toBe("2027-01-14");
  });

  it("reads it when the rupee picture comes through as [image: Rs.]", () => {
    for (const sign of ["([image: Rs.])", "(Rs.)", "( )", "(\u20b9) :"]) {
      const body = SBI_BODY.replace(/\(\)/g, sign);
      expect(parseCardStatement(email({ body }))).toMatchObject({
        amount: 57354,
        min_due: 9244,
        due_date: "2027-01-14",
      });
    }
  });

  it("reads the email's HTML when that's what comes", () => {
    // Cut from the real statement email's HTML.
    const html = `<!DOCTYPE html><html><head><title>Untitled Document</title></head><body>
<!--[if mso]><style>table, td { border-collapse: collapse; }</style><![endif]-->
<td style="font: 13px Arial">Dear Cardholder<br /><br /> Attached herewith is the monthly statement of your SBI Credit Card ending with XXXX XXXX XXXX XX48. Please note</td>
<td height="35" align="center">Total amount due (<img src="cid:MAIL-SBI-RS" width="7" height="10" alt="Rs." />)</td>
</tr><tr><td height="26" align="center">57,354.00</td>
<td height="35" align="center">Minimum amount due (<img src="cid:MAIL-SBI-RS" width="7" height="10" alt="Rs." />)</td>
</tr><tr><td height="26" align="center">9,244.00</td>
<td height="35" align="center">Payment due date</td>
</tr><tr><td height="26" align="center">14-Jan-2027</td></body></html>`;
    expect(parseCardStatement(email({ body: html }))).toEqual({
      source_id: "m1",
      ending: "48",
      month: "2026-12",
      amount: 57354,
      min_due: 9244,
      due_date: "2027-01-14",
    });
  });

  it("skips other senders, unreadable emails and nothing to pay", () => {
    expect(
      parseCardStatement(email({ from: "onlinesbicard@sbicard.com" })),
    ).toBeNull();
    expect(
      parseCardStatement(email({ body: "Your statement is ready." })),
    ).toBeNull();
    expect(
      parseCardStatement(
        email({ body: SBI_BODY.replace("57,354.00", "0.00") }),
      ),
    ).toBeNull();
  });
});
