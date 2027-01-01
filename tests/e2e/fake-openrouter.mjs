// Stand-in for OpenRouter in e2e tests. Never used outside tests.
// POST /api/v1/chat/completions answers like a model would;
// Only fund categories go to AI now (28 Dec 2026).
import http from "node:http";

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
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const data = JSON.parse(body || "{}");
      const messages = data.messages ?? [];
      // Splitter text (1 Jan 2027): a fixed reading of the test's note.
      if (messages[0]?.content?.includes("bill-splitting app")) {
        const note = messages[0].content.split("Note: ").pop() ?? "";
        const entries = [];
        if (/cab 600/i.test(note))
          entries.push({
            kind: "expense",
            note: "Cab",
            amount: 600,
            paid_by: "them",
            split: "half",
          });
        if (/coffee 450/i.test(note))
          entries.push({
            kind: "expense",
            note: "Coffee",
            amount: 450,
            paid_by: "me",
            split: "all_theirs",
          });
        // A made-up amount the app must drop.
        entries.push({
          kind: "expense",
          note: "Invented",
          amount: 777,
          paid_by: "me",
          split: "half",
        });
        return reply(res, JSON.stringify({ entries }));
      }
      if (
        messages[0]?.role === "user" &&
        messages[0].content.includes("Classify each")
      ) {
        return reply(res, JSON.stringify({ results: [] }));
      }
      return reply(res, JSON.stringify({ results: [] }));
    });
  })
  .listen(5329, "127.0.0.1", () => console.log("fake OpenRouter on 5329"));
