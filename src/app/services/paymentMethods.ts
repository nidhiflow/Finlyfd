export const PAYMENT_METHODS = [
  { id: "upi", label: "UPI" }, { id: "netbanking", label: "Net banking" },
  { id: "card", label: "Card" }, { id: "cheque", label: "Cheque" },
  { id: "cash", label: "Cash" }, { id: "other", label: "Other" },
] as const;
export type PaymentMethod = typeof PAYMENT_METHODS[number]["id"];
export const isPaymentMethod = (v: unknown): v is PaymentMethod => PAYMENT_METHODS.some(m=>m.id===v);
export const paymentMethodLabel = (v: unknown) => PAYMENT_METHODS.find(m=>m.id===v)?.label ?? "";
export const isLegacyDigitalAccount = (type?: string) => ['wallet','upi','digital','upi/wallet','upi / wallet','upi / digital'].includes(String(type??"").trim().toLowerCase());
export function suggestedPaymentMethods(type: string): PaymentMethod[] {
  if(type==="cash")return ["cash"];
  if(type==="credit")return ["card"];
  if(isLegacyDigitalAccount(type))return [];
  if(type==="salary"||type==="savings"||type==="current"||type==="bank")return ["upi","netbanking","card","cheque","cash"];
  return ["netbanking","other"];
}
export function availablePaymentMethods(type: string, configured?: PaymentMethod[] | null): PaymentMethod[] {
  return Array.isArray(configured)?configured.filter(isPaymentMethod):suggestedPaymentMethods(type);
}
