import { BANK_ALERT_SENDERS } from "./bank-alerts";
import { ALERT_SENDERS } from "./card-alerts";

/**
 * The Google Apps Script the owner pastes into script.google.com. It runs in
 * their own Google account every 4 hours, sends recent card and bank alert emails
 * (Trash included, so a filter that deletes them is fine) to Tracker, and
 * labels the ones Tracker read. Published as a web app, it also runs when the
 * app's Sync now button asks it to (doPost). The app proves it's Tracker by
 * sending the SHA-256 of the key, which only Tracker's database holds.
 */
export function gmailScript(url: string, key: string): string {
  return `// Tracker: adds card spends and bank payments from alert emails. Runs
// every 4 hours, and when you press Sync now in Tracker.
const TRACKER_URL = ${JSON.stringify(url)};
const TRACKER_KEY = ${JSON.stringify(key)};
const SENDERS = ${JSON.stringify([...ALERT_SENDERS, ...BANK_ALERT_SENDERS])};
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
  if (emails.length === 0) return { added: 0, repeats: 0, unmatched: [] };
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
  console.log("Added " + out.added + " card spends, " + (out.bankAdded || 0) +
    " bank payments, already had " + out.repeats +
    (out.unmatched.length ? ", no card ending " + out.unmatched.join(", ") : ""));
  return { added: out.added + (out.bankAdded || 0), repeats: out.repeats, unmatched: out.unmatched };
}

// Sync now in Tracker calls this once the script is deployed as a web app.
function doPost(e) {
  let body = {};
  try { body = JSON.parse(e.postData.contents); } catch (err) {}
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, TRACKER_KEY, Utilities.Charset.UTF_8);
  const token = digest.map(function (b) {
    return ((b + 256) % 256).toString(16).padStart(2, "0");
  }).join("");
  if (body.token !== token) return reply_({ error: "Wrong token" });
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return reply_({ error: "Busy" });
  try {
    return reply_(syncCardAlerts());
  } catch (err) {
    return reply_({ error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}

function reply_(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// Run this once. It checks now, then every 4 hours.
function setUp() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("syncCardAlerts").timeBased().everyHours(4).create();
  syncCardAlerts();
}
`;
}
