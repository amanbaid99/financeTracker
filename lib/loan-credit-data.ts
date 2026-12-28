/** A loan that money coming back on Status can follow. */
export interface CreditLoan {
  id: string;
  name: string;
  outstanding: number;
  /** The money-coming-back item it carries, if linked. */
  itemId: string | null;
}

export { loadCreditLoans } from "./data";
