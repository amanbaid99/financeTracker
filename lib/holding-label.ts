import { asKind, KIND_LABELS } from "./instruments";
import { categoryLabel } from "./categories";
import type { Investment } from "./tracker";

/** A holding's name as you typed it, or its kind when it has none. */
export const holdingLabel = (i: Investment) =>
  i.name?.trim() ||
  (i.kind === "mutual_fund"
    ? categoryLabel(i.category)
    : KIND_LABELS[asKind(i.kind)]);
