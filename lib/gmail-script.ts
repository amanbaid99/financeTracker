import { ALERT_SENDERS } from "./card-alerts";

/**
 * The Google Apps Script the owner pastes into script.google.com. It runs in
 * their own Google account every hour, sends recent card alert emails (Trash
 * included, so a filter that deletes them is fine) to Tracker, and labels the
 * ones Tracker read.
 */
export function gmailScript(url: string, key: string): string {
  return `// Tracker: adds card spends from bank alert emails. Runs every hour.
const TRACKER_URL = ${JSON.stringify(url)};
const TRACKER_KEY = ${JSON.stringify(key)};
const SENDERS = ${JSON.stringify(ALERT_SENDERS)};
const LABEL = "Tracker/Card alerts";

function syncCardAlerts() {
  const label = GmailApp.getUserLabelByName(LABEL) || GmailApp.createLabel(LABEL);
  const query = "in:anywhere newer_than:3d from:(" + SENDERS.join(" OR ") + ")";
  const threads = GmailApp.search(query, 0, 100);
  const emails = [];
  const threadOf = {};
  threads.forEach(function (t) {
    t.getMessages().forEach(function (m) {
      const from = m.getFrom().toLowerCase();
      if (!SENDERS.some(function (s) { return from.indexOf(s) >= 0; })) return;
      emails.push({
        id: m.getId(),
        from: m.getFrom(),
        subject: m.getSubject(),
        date: m.getDate().toISOString(),
        body: m.getPlainBody(),
      });
      threadOf[m.getId()] = t;
    });
  });
  if (emails.length === 0) return;
  const res = UrlFetchApp.fetch(TRACKER_URL, {
    method: "post",
    contentType: "application/json",
    headers: { Authorization: "Bearer " + TRACKER_KEY },
    payload: JSON.stringify({ emails: emails }),
    muteHttpExceptions: true,
  });
  if (res.getResponseCode() !== 200) {
    throw new Error("Tracker said " + res.getResponseCode() + ": " + res.getContentText());
  }
  const out = JSON.parse(res.getContentText());
  out.read.forEach(function (id) {
    if (threadOf[id]) threadOf[id].addLabel(label);
  });
  console.log("Added " + out.added + ", already had " + out.repeats +
    (out.unmatched.length ? ", no card ending " + out.unmatched.join(", ") : ""));
}

// Run this once. It checks now, then every hour.
function setUp() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("syncCardAlerts").timeBased().everyHours(1).create();
  syncCardAlerts();
}
`;
}
