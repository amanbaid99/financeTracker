import { BANK_ALERT_SENDERS } from "./bank-alerts";
import { ALERT_SENDERS } from "./card-alerts";
import { PDF_STATEMENT_SENDERS, STATEMENT_SENDERS } from "./card-statements";

/** Where CAS statements come from: the fund registrars and the depositories. */
export const CAS_SENDERS = [
  "camsonline.com",
  "kfintech.com",
  "nsdl.co.in",
  "cdslstatement.com",
  "cdslindia.co.in",
];

/**
 * The Google Apps Script the owner pastes into script.google.com. It runs in
 * their own Google account every 4 hours, sends recent card and bank alert emails
 * (Trash included, so a filter that deletes them is fine) to Tracker, and
 * labels the ones Tracker read. It also sends CAS statement PDFs from CAMS,
 * KFintech, NSDL and CDSL to /api/cas_email, where they wait on Status for the
 * owner to review. Published as a web app, it also runs when the app's Sync
 * now button asks it to (doPost). The app proves it's Tracker by sending the
 * SHA-256 of the key, which only Tracker's database holds.
 */
export function gmailScript(url: string, key: string): string {
  return `// Tracker: adds card spends, bank payments and card bills from bank
// emails, and sends CAS statements for you to review. Runs every 4 hours, and when you
// press Sync now in Tracker.
const TRACKER_URL = ${JSON.stringify(url)};
const CAS_URL = ${JSON.stringify(new URL("/api/cas_email", url).toString())};
const PDF_URL = ${JSON.stringify(new URL("/api/card_pdf", url).toString())};
const TRACKER_KEY = ${JSON.stringify(key)};
// Used only if Tracker can't be asked (see senders_).
const DEFAULT_SENDERS = ${JSON.stringify([...ALERT_SENDERS, ...BANK_ALERT_SENDERS, ...STATEMENT_SENDERS])};
const DEFAULT_CAS_SENDERS = ${JSON.stringify(CAS_SENDERS)};
const DEFAULT_PDF_SENDERS = ${JSON.stringify(PDF_STATEMENT_SENDERS)};
const LABEL = "Tracker/Card alerts";
const CAS_LABEL = "Tracker/CAS";

// Which emails to look for, asked of Tracker on every run, so a new bank or
// statement needs no new copy of this script. If Tracker can't be reached,
// the lists above are used.
function senders_() {
  try {
    const res = UrlFetchApp.fetch(TRACKER_URL, { method: "get", muteHttpExceptions: true });
    if (res.getResponseCode() === 200) {
      const out = JSON.parse(res.getContentText());
      if (out.senders && out.senders.length) return out;
    }
  } catch (err) {
    console.log("Couldn't ask Tracker for senders: " + err);
  }
  return { senders: DEFAULT_SENDERS, casSenders: DEFAULT_CAS_SENDERS, pdfSenders: DEFAULT_PDF_SENDERS };
}

// A statement that comes only as a locked PDF (HSBC): Tracker opens it and
// sends back its text. Null means try again next run; "" means it will
// never read, so it's sent as it is.
function statementText_(m) {
  let text = null;
  let tried = false;
  m.getAttachments().forEach(function (a) {
    const name = a.getName() || "";
    if (text !== null || !/\\.pdf$/i.test(name) || /terms|mitc|condition/i.test(name)) return;
    tried = true;
    const res = UrlFetchApp.fetch(PDF_URL, {
      method: "post",
      contentType: "application/json",
      headers: { Authorization: "Bearer " + TRACKER_KEY },
      payload: JSON.stringify({ pdf: Utilities.base64Encode(a.getBytes()) }),
      muteHttpExceptions: true,
    });
    let out = {};
    try { out = JSON.parse(res.getContentText()); } catch (err) {}
    if (res.getResponseCode() === 200 && out.text) text = out.text;
    else if (out.final) text = "";
    else console.log("Statement PDF not read yet: " + (out.code || res.getResponseCode()));
  });
  return tried ? text : "";
}

// CAS PDFs from the last 10 days that Tracker hasn't read yet. A statement
// that needs a password Tracker doesn't have stays unlabelled and is tried
// again next time.
function syncCasStatements(CAS_SENDERS) {
  const label = GmailApp.getUserLabelByName(CAS_LABEL) || GmailApp.createLabel(CAS_LABEL);
  const query = "in:anywhere newer_than:10d has:attachment filename:pdf -label:tracker-cas from:(" +
    CAS_SENDERS.join(" OR ") + ")";
  let sent = 0;
  GmailApp.search(query, 0, 20).forEach(function (t) {
    let finished = true;
    t.getMessages().forEach(function (m) {
      const subject = m.getSubject() || "";
      m.getAttachments().forEach(function (a) {
        const name = a.getName() || "";
        if (!/\\.pdf$/i.test(name)) return;
        if (!/cas|consolidated/i.test(name + " " + subject)) return;
        const res = UrlFetchApp.fetch(CAS_URL, {
          method: "post",
          contentType: "application/json",
          headers: { Authorization: "Bearer " + TRACKER_KEY },
          payload: JSON.stringify({
            id: m.getId() + ":" + name,
            date: m.getDate().toISOString(),
            pdf: Utilities.base64Encode(a.getBytes()),
          }),
          muteHttpExceptions: true,
        });
        let out = {};
        try { out = JSON.parse(res.getContentText()); } catch (err) {}
        if (res.getResponseCode() === 200) {
          if (out.added) sent++;
        } else if (!out.final) {
          finished = false;
          console.log("CAS " + name + " not read yet: " + (out.code || res.getResponseCode()));
        }
      });
    });
    if (finished) t.addLabel(label);
  });
  if (sent) console.log("Sent " + sent + " CAS statement" + (sent === 1 ? "" : "s") + " to review");
  return sent;
}

function syncCardAlerts() {
  const lists = senders_();
  const SENDERS = lists.senders;
  const PDF_SENDERS = lists.pdfSenders || DEFAULT_PDF_SENDERS;
  let statements = 0;
  try { statements = syncCasStatements(lists.casSenders || DEFAULT_CAS_SENDERS); } catch (err) { console.log("CAS: " + err); }
  const label = GmailApp.getUserLabelByName(LABEL) || GmailApp.createLabel(LABEL);
  const query = "in:anywhere newer_than:3d from:(" + SENDERS.join(" OR ") + ")";
  const threads = GmailApp.search(query, 0, 100);
  const emails = [];
  const threadOf = {};
  threads.forEach(function (t) {
    t.getMessages().forEach(function (m) {
      const from = m.getFrom().toLowerCase();
      if (!SENDERS.some(function (s) { return from.indexOf(s) >= 0; })) return;
      let body = m.getPlainBody() || m.getBody();
      if (PDF_SENDERS.some(function (s) { return from.indexOf(s) >= 0; })) {
        const text = statementText_(m);
        if (text === null) return; // try again next run
        if (text) body = text;
      }
      emails.push({
        id: m.getId(),
        from: m.getFrom(),
        subject: m.getSubject(),
        date: m.getDate().toISOString(),
        // Some statement emails are HTML only: send the HTML when there's
        // no plain text, and Tracker reads it. A locked PDF statement sends
        // the PDF's text instead.
        body: body,
      });
      threadOf[m.getId()] = t;
    });
  });
  // Posts even with no new emails, so Tracker knows Gmail was checked
  // (Last check in Settings, and sync on open skips for 15 minutes).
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
    " bank payments, " + (out.billsAdded || 0) + " card bills, already had " + out.repeats +
    (out.unmatched.length ? ", no card ending " + out.unmatched.join(", ") : ""));
  return {
    added: out.added + (out.bankAdded || 0) + (out.billsAdded || 0),
    repeats: out.repeats,
    unmatched: out.unmatched,
    statements: statements,
  };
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
