import { toMoney } from "./money";

export type LedgerEntryType = "opening" | "sale" | "return" | "payment" | string;

export interface LedgerEntryInput {
  type: LedgerEntryType;
  amount: string | number;
}

export interface ClassifiedLedgerEntry {
  debit: number;
  credit: number;
  isDebit: boolean;
  isCredit: boolean;
  signedAmount: number;
}

export type BalanceStatus = "DUE" | "ADVANCE" | "SETTLED";

export interface BalanceDisplay {
  status: BalanceStatus;
  amount: number;
  label: "Dr" | "Cr" | "";
  signedBalance: number;
}

/**
 * Classifies a ledger entry into mutually exclusive Debit (increases due) or Credit (reduces due).
 * Never sets both `isDebit` and `isCredit` to true, even when backend stores negative amounts
 * for payments/returns or opening due balances.
 */
export function classifyLedgerEntry(entry: LedgerEntryInput): ClassifiedLedgerEntry {
  const type = String(entry.type || "").toLowerCase();
  const raw = toMoney(entry.amount);
  const abs = toMoney(Math.abs(raw));

  if (abs === 0) {
    return { debit: 0, credit: 0, isDebit: false, isCredit: false, signedAmount: 0 };
  }

  if (type === "sale") {
    return { debit: abs, credit: 0, isDebit: true, isCredit: false, signedAmount: -abs };
  }

  if (type === "payment" || type === "return") {
    return { debit: 0, credit: abs, isDebit: false, isCredit: true, signedAmount: abs };
  }

  // Opening balance follows backend sign convention: negative = DUE (debit), positive = ADVANCE (credit)
  if (raw < 0) {
    return { debit: abs, credit: 0, isDebit: true, isCredit: false, signedAmount: raw };
  }
  return { debit: 0, credit: abs, isDebit: false, isCredit: true, signedAmount: raw };
}

/**
 * Converts backend signed balance into explicit UI display state.
 * Backend convention: negative balance = DUE ("Dr"), positive balance = ADVANCE ("Cr"), zero = SETTLED.
 */
export function computeBalanceDisplay(balance: string | number | null | undefined): BalanceDisplay {
  const signedBalance = toMoney(balance);
  if (signedBalance < 0) {
    return {
      status: "DUE",
      amount: toMoney(Math.abs(signedBalance)),
      label: "Dr",
      signedBalance,
    };
  }
  if (signedBalance > 0) {
    return {
      status: "ADVANCE",
      amount: signedBalance,
      label: "Cr",
      signedBalance,
    };
  }
  return {
    status: "SETTLED",
    amount: 0,
    label: "",
    signedBalance: 0,
  };
}
