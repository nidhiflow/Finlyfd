export const PAYMENT_METHODS = [
  { id: "upi", label: "UPI" }, { id: "netbanking", label: "Net banking" },
  { id: "card", label: "Card" }, { id: "cheque", label: "Cheque" },
  { id: "cash", label: "Cash" }, { id: "other", label: "Other" },
] as const;
export type PaymentMethod = typeof PAYMENT_METHODS[number]["id"];
export const isPaymentMethod = (v: unknown): v is PaymentMethod => PAYMENT_METHODS.some(m=>m.id===v);
export const paymentMethodLabel = (v: unknown) => PAYMENT_METHODS.find(m=>m.id===v)?.label ?? "";
export const isLegacyDigitalAccount = (type?: string) => ['wallet','upi','digital','upi/wallet','upi / wallet','upi / digital'].includes(String(type??"").trim().toLowerCase());
// The new-entry choices are independent of old account preferences. Keep the
// legacy enum and labels above so existing Card/Other entries remain readable.
export const STANDARD_PAYMENT_METHODS: readonly PaymentMethod[] = ["upi","netbanking","cheque","cash"];
export function suggestedPaymentMethods(type: string): PaymentMethod[] {
  return isLegacyDigitalAccount(type)?[]:[...STANDARD_PAYMENT_METHODS];
}
export function availablePaymentMethods(type: string, _configured?: PaymentMethod[] | null): PaymentMethod[] {
  return suggestedPaymentMethods(type);
}
