import type {User} from "./api";
export function hasPremium(user:User|null|undefined){return !!user&&((!!user.isAdmin&&user.email.toLowerCase()==="nidhiflow.in@gmail.com")||(["Premium","Pro"].includes(user.subscription_tier||"")&&!!user.subscription_expires_at&&new Date(user.subscription_expires_at)>new Date()));}
export const PAYMENTS_ENABLED = import.meta.env.VITE_PAYMENTS_ENABLED === "true";

// Google OAuth registration is origin-specific. Use the official app domain on
// production; allow explicit additional OAuth-console origins via build config.
export function googleSignInAvailable() {
  const origins = (import.meta.env.VITE_GOOGLE_ALLOWED_ORIGINS || "https://nidhiflow.in,https://www.nidhiflow.in").split(",").map((s: string) => s.trim());
  return !!import.meta.env.VITE_GOOGLE_CLIENT_ID && origins.includes(window.location.origin);
}
