// Single switch for the payments/premium feature, mirrored from the backend's
// PAYMENTS_ENABLED. While false: PremiumFeatureGate unlocks everything for free,
// and the Subscriptions screen hides checkout in favor of a "temporarily free" notice.
export const PAYMENTS_ENABLED = import.meta.env.VITE_PAYMENTS_ENABLED === "true";

// Google OAuth registration is origin-specific. Use the official app domain on
// production; allow explicit additional OAuth-console origins via build config.
export function googleSignInAvailable() {
  const origins = (import.meta.env.VITE_GOOGLE_ALLOWED_ORIGINS || "https://nidhiflow.in,https://www.nidhiflow.in").split(",").map((s: string) => s.trim());
  return !!import.meta.env.VITE_GOOGLE_CLIENT_ID && origins.includes(window.location.origin);
}
