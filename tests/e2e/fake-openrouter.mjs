// Stand-in for OpenRouter in e2e tests. Never used outside tests.
// POST /api/v1/chat/completions answers like a model would;
// GET /last returns the last Ask request so tests can check what was sent.
import http from "node:http";

let lastAsk = null;
let lastCard = null;
let lastReview = null;

// Both free models give the same reading; one benefit isn't in the text,
// so the app should flag it.
const CARD_READING = {
  card_name: "Regalia Gold",
  annual_fee: 2500,
  rewards: "4 reward points per Rs 150 spent",
  benefits: ["12 complimentary movie tickets a year", "Free golf every month"],
  milestones: [
    {
      name: "Annual fee waiver",
      target: 400000,
      period: "card_year",
      reward: "Annual fee waived",
    },
    {
      name: "Milestone bonus",
      target: 800000,
      period: "card_year",
      reward: "10,000 bonus points",
    },
  ],
  best_for: ["travel", "dining"],
};

function reply(res, content) {
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ choices: [{ message: { content } }] }));
}

http
  .createServer((req, res) => {
    // Model list and key status, as the router reads them.
    if (req.method === "GET" && req.url === "/api/v1/models") {
      res.writeHead(200, { "Content-Type": "application/json" });
      const free = (id) => ({
        id,
        context_length: 128000,
        created: Math.floor(Date.now() / 1000),
        pricing: { prompt: "0", completion: "0" },
        supported_parameters: ["response_format"],
      });
      return res.end(
        JSON.stringify({ data: [free("test/free-a"), free("other/free-b")] }),
      );
    }
    if (req.method === "GET" && req.url === "/api/v1/key") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(
        JSON.stringify({
          data: {
            free_model_daily_requests: { remaining: 900 },
            usage_daily: 0,
            limit_remaining: null,
          },
        }),
      );
    }
    // A tiny AMFI NAV file for "Fill funds with today's prices".
    if (req.method === "GET" && req.url === "/nav") {
      res.writeHead(200, { "Content-Type": "text/plain" });
      return res.end(
        [
          "Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Net Asset Value;Date",
          "",
          "Open Ended Schemes(Equity Scheme - Flexi Cap Fund)",
          "",
          "100001;INF879O01027;-;Sample Fund - Direct Growth;100;04-Dec-2026",
        ].join("\n"),
      );
    }
    if (req.method === "GET" && req.url === "/last-review") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(lastReview));
    }
    if (req.method === "GET" && req.url === "/last-card") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(lastCard));
    }
    if (req.method === "GET" && req.url === "/last") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(lastAsk));
    }
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const data = JSON.parse(body || "{}");
      const messages = data.messages ?? [];
      if (
        messages[0]?.role === "user" &&
        messages[0].content.includes("Classify each")
      ) {
        return reply(res, JSON.stringify({ results: [] }));
      }
      if (
        messages[0]?.role === "system" &&
        messages[0].content.includes("credit card feature documents")
      ) {
        lastCard = data;
        return reply(res, JSON.stringify(CARD_READING));
      }
      // Quick add on Household: two drafts from the typed note.
      if (messages[0]?.content?.includes("short note about household money")) {
        return reply(
          res,
          JSON.stringify({
            items: [
              { kind: "spent", amount: 3200, type: "Appliance", note: "Mixer" },
              {
                kind: "mom_paid",
                amount: 1500,
                type: "Groceries",
                note: "Groceries",
              },
            ],
          }),
        );
      }
      if (messages[0]?.content?.includes("Prioritise a portfolio review")) {
        lastReview = data;
        const facts = JSON.parse(messages[1].content);
        return reply(
          res,
          JSON.stringify({ order: facts.findings.map((f) => f.code) }),
        );
      }
      if (
        messages[0]?.content?.startsWith(
          "You estimate what something costs in India",
        )
      ) {
        return reply(
          res,
          JSON.stringify({
            low: 800000,
            typical: 1200000,
            high: 2000000,
            assumptions: ["about 300 guests", "venue, food and decor"],
          }),
        );
      }
      lastAsk = data;
      // "Where should ₹X go?": explain the app's split. The first try slips
      // in a made-up figure, to prove it gets caught and rewritten.
      const sys = messages[0]?.content ?? "";
      if (/^The app's split for/m.test(sys)) {
        const step = sys.match(/^- (₹[\d,]+) (?:a month )?into ([^,]+),/m);
        const retry = messages.at(-1)?.content?.includes("aren't in the facts");
        const line = step
          ? `Put ${step[1]} into ${step[2]}, as the app worked out.`
          : "Nothing needs it right now.";
        return reply(
          res,
          retry ? line : `${line} That gets you halfway, about ₹1,23,456.`,
        );
      }
      const asked = messages.filter((m) => m.role === "user").length;
      if (asked < 2) return reply(res, "How much do you need, and by when?");
      const system = messages[0]?.content ?? "";
      const spare =
        system.match(/(\[I\d+\])[^\n]*not linked to any goal/)?.[1] ?? "[I1]";
      return reply(
        res,
        `Take it from ${spare} first, since it isn't saving for a goal.\n- Leave [G1] alone so it stays on track.\n- Check for an **exit load** before you withdraw.`,
      );
    });
  })
  .listen(5329, "127.0.0.1", () => console.log("fake OpenRouter on 5329"));
