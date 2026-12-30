import { z } from "zod";

export const cardStrategySchema = z.object({
  useFor: z.string().trim().max(180),
  remember: z.string().trim().max(300),
});
export type CardStrategy = z.infer<typeof cardStrategySchema>;

export interface SpendGuideGroup {
  id: string;
  title: string;
  rows: {
    label: string;
    cardId: string;
    cardName: string;
    reason: string;
    limit: string;
  }[];
}
