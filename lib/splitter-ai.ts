import "server-only";
import { openRouterSettings } from "@/lib/ai/openrouter";
import { sharedRouter } from "@/lib/ai/router";
import { todayIST } from "@/lib/dates";
import {
  checkDrafts,
  draftPrompt,
  scrubForAi,
  type Draft,
} from "@/lib/splitter";

/**
 * Read typed text into draft entries. Only the scrubbed text goes to AI
 * (owner-approved exception, 1 Jan 2027); no names or data from the app.
 * Amounts are checked against what was typed. Nothing is saved here.
 */
export async function readDrafts(
  text: string,
): Promise<{ ok: true; drafts: Draft[] } | { ok: false; error: string }> {
  const settings = openRouterSettings();
  if (!settings)
    return { ok: false, error: "Reading text isn't set up. Use the form." };
  const today = todayIST();
  const answer = await sharedRouter(settings).answer("split", [
    { role: "user", content: draftPrompt(scrubForAi(text), today) },
  ]);
  if (!answer)
    return {
      ok: false,
      error: "Couldn't read that right now. Try again, or use the form.",
    };
  let json: unknown = null;
  try {
    json = JSON.parse(
      answer.text.slice(
        answer.text.indexOf("{"),
        answer.text.lastIndexOf("}") + 1,
      ),
    );
  } catch {
    json = null;
  }
  const drafts = checkDrafts(json, text, today);
  if (!drafts.length)
    return {
      ok: false,
      error:
        "Couldn't find an amount I'm sure of. Try \"dinner 1800, I paid, half each\", or use the form.",
    };
  return { ok: true, drafts };
}
