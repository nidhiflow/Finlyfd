export const PAYMENT_METHODS = [
  { id: "upi", label: "UPI" }, { id: "netbanking", label: "Net banking" },
  { id: "card", label: "Card" }, { id: "cheque", label: "Cheque" },
  { id: "cash", label: "Cash" }, { id: "other", label: "Other" },
] as const;
export type PaymentMethod = typeof PAYMENT_METHODS[number]["id"];
export const isPaymentMethod = (v: unknown): v is PaymentMethod => PAYMENT_METHODS.some(m=>m.id===v);
export const paymentMethodLabel = (v: unknown) => PAYMENT_METHODS.find(m=>m.id===v)?.label ?? "";
export const isLegacyDigitalAccount = (type?: string) => ['wallet','upi','digital','upi/wallet','upi / wallet','upi / digital'].includes(String(type??"").trim().toLowerCase());
// Standard choices for new account preferences and new transactions. Retain
// legacy labels above so historical Card and Other transactions remain readable.
export const STANDARD_PAYMENT_METHODS: readonly PaymentMethod[] = ["upi","netbanking","cheque","cash"];
export function suggestedPaymentMethods(type: string): PaymentMethod[] {
  return isLegacyDigitalAccount(type)?[]:[...STANDARD_PAYMENT_METHODS];
}
export function availablePaymentMethods(type: string, configured?: PaymentMethod[] | null): PaymentMethod[] {
  const defaults=suggestedPaymentMethods(type);
  if(!configured?.length)return defaults;
  const enabled=defaults.filter(method=>configured.includes(method));
  // Old accounts may have only retired choices (Card/Other) or an empty array.
  // Offer the standard defaults until the user explicitly updates preferences.
  return enabled.length?enabled:defaults;
}
export function toggleAccountPaymentMethod(type:string, selected:PaymentMethod[], method:PaymentMethod):PaymentMethod[] {
  const supported=suggestedPaymentMethods(type);
  if(!supported.includes(method))return selected;
  return supported.filter(m=>m===method?!selected.includes(m):selected.includes(m));
}
export function accountPaymentMethodsForType(previousType:string, nextType:string, selected:PaymentMethod[]):PaymentMethod[] {
  if(isLegacyDigitalAccount(nextType))return [];
  if(isLegacyDigitalAccount(previousType))return suggestedPaymentMethods(nextType);
  return suggestedPaymentMethods(nextType).filter(m=>selected.includes(m));
}

// A transaction has exactly one method; preserve it only if the new source supports it.
export function paymentMethodForAccount(previous:PaymentMethod|"",type:string,configured?:PaymentMethod[]|null):PaymentMethod|"" {
  return previous&&availablePaymentMethods(type,configured).includes(previous)?previous:"";
}
