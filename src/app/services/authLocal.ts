/**
 * Local Authentication Service
 * Handles MPIN setup/verification, biometric preferences, and session management.
 * NOTE: In a production mobile app, biometric auth would use native APIs
 * (e.g., Web Authentication API / Capacitor Biometrics plugin).
 */

const KEYS = {
  MPIN_HASH: "finly_mpin_hash",
  MPIN_SALT: "finly_mpin_salt",
  MPIN_LENGTH: "finly_mpin_length",
  BIOMETRIC_ENABLED: "finly_biometric_enabled",
  LAST_ACTIVITY: "finly_last_activity",
  QUICK_AUTH_ENABLED: "finly_quick_auth_enabled",
  SESSION_EMAIL: "finly_session_email",
  MPIN_FAILED_ATTEMPTS: "finly_mpin_failed_attempts",
  MPIN_LOCKOUT_UNTIL: "finly_mpin_lockout_until",
  MPIN_LOCKOUT_COUNT: "finly_mpin_lockout_count",
} as const;

/** Consecutive failures allowed before the PIN entry locks out */
const MAX_ATTEMPTS_BEFORE_LOCK = 3;

/** 24 hours in milliseconds */
const SESSION_DURATION_MS = 24 * 60 * 60 * 1000;

// Local MPIN is a convenience lock, not a substitute for backend authentication.
const LEGACY_SALT = "finly_local_salt_v1_2024";
const UNLOCK_KEY = "finly_session_unlocked";
const hex = (b: ArrayBuffer | Uint8Array) => Array.from((b instanceof Uint8Array ? b : new Uint8Array(b))).map(n => n.toString(16).padStart(2, "0")).join("");
async function hashPin(pin: string, salt?: string): Promise<string> {
  const enc = new TextEncoder();
  if (!salt) return hex(await crypto.subtle.digest("SHA-256", enc.encode(pin + LEGACY_SALT)));
  const key = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", salt: enc.encode(salt), iterations: 600000, hash: "SHA-256" }, key, 256));
}

export const localAuthService = {
  // ─── MPIN ────────────────────────────────────────────────────────────────

  async setupMPIN(pin: string): Promise<void> {
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await hashPin(pin, salt);
    localStorage.setItem(KEYS.MPIN_SALT, salt);
    localStorage.setItem(KEYS.MPIN_HASH, hash);
    localStorage.setItem(KEYS.MPIN_LENGTH, String(pin.length));
    localStorage.setItem(KEYS.QUICK_AUTH_ENABLED, "true");
  },

  async verifyMPIN(pin: string): Promise<boolean> {
    const storedHash = localStorage.getItem(KEYS.MPIN_HASH);
    if (!storedHash) return false;
    if (this.isMPINLocked()) return false;
    const salt = localStorage.getItem(KEYS.MPIN_SALT) || undefined;
    const hash = await hashPin(pin, salt);
    if (hash !== storedHash) return false;
    if (!salt) await this.setupMPIN(pin); // Upgrade legacy hashes after a valid PIN.
    return true;
  },

  hasMPIN(): boolean {
    return !!localStorage.getItem(KEYS.MPIN_HASH);
  },

  getMPINLength(): number {
    return parseInt(localStorage.getItem(KEYS.MPIN_LENGTH) ?? "4", 10);
  },

  clearMPIN(): void {
    localStorage.removeItem(KEYS.MPIN_HASH);
    localStorage.removeItem(KEYS.MPIN_SALT);
    localStorage.removeItem(KEYS.MPIN_LENGTH);
    this.resetMPINAttempts();
  },

  // ─── MPIN lockout ───────────────────────────────────────────────────────

  getMPINLockoutUntil(): number {
    return parseInt(localStorage.getItem(KEYS.MPIN_LOCKOUT_UNTIL) ?? "0", 10);
  },

  isMPINLocked(): boolean {
    return Date.now() < this.getMPINLockoutUntil();
  },

  getMPINLockoutSecondsRemaining(): number {
    return Math.max(0, Math.ceil((this.getMPINLockoutUntil() - Date.now()) / 1000));
  },

  /** Record a failed PIN attempt. Locks out with exponential backoff every MAX_ATTEMPTS_BEFORE_LOCK failures. */
  recordMPINFailure(): { locked: boolean; secondsRemaining: number; attemptsRemaining: number } {
    const attempts = parseInt(localStorage.getItem(KEYS.MPIN_FAILED_ATTEMPTS) ?? "0", 10) + 1;
    localStorage.setItem(KEYS.MPIN_FAILED_ATTEMPTS, String(attempts));

    if (attempts % MAX_ATTEMPTS_BEFORE_LOCK === 0) {
      const lockoutCount = parseInt(localStorage.getItem(KEYS.MPIN_LOCKOUT_COUNT) ?? "0", 10) + 1;
      localStorage.setItem(KEYS.MPIN_LOCKOUT_COUNT, String(lockoutCount));
      const seconds = Math.min(30 * Math.pow(2, lockoutCount - 1), 300); // 30s, 60s, 120s, ... capped at 5min
      localStorage.setItem(KEYS.MPIN_LOCKOUT_UNTIL, String(Date.now() + seconds * 1000));
      return { locked: true, secondsRemaining: seconds, attemptsRemaining: 0 };
    }
    return {
      locked: false,
      secondsRemaining: 0,
      attemptsRemaining: MAX_ATTEMPTS_BEFORE_LOCK - (attempts % MAX_ATTEMPTS_BEFORE_LOCK),
    };
  },

  resetMPINAttempts(): void {
    localStorage.removeItem(KEYS.MPIN_FAILED_ATTEMPTS);
    localStorage.removeItem(KEYS.MPIN_LOCKOUT_UNTIL);
    localStorage.removeItem(KEYS.MPIN_LOCKOUT_COUNT);
  },

  // ─── Biometric ───────────────────────────────────────────────────────────

  // Fail closed on the web/TWA until a challenge-verified native credential
  // integration is available. No simulated scan may unlock a financial app.
  setBiometricEnabled(_enabled: boolean): void { localStorage.removeItem(KEYS.BIOMETRIC_ENABLED); },
  isBiometricEnabled(): boolean { return false; },
  async authenticateWithBiometric(): Promise<boolean> { return false; },

  // ─── Session ─────────────────────────────────────────────────────────────

  updateLastActivity(): void {
    localStorage.setItem(KEYS.LAST_ACTIVITY, String(Date.now()));
  },

  isSessionValid(): boolean {
    const raw = localStorage.getItem(KEYS.LAST_ACTIVITY);
    if (!raw) return false;
    const elapsed = Date.now() - parseInt(raw, 10);
    return Number.isFinite(elapsed) && elapsed >= 0 && elapsed < SESSION_DURATION_MS;
  },

  getTimeSinceLastActivity(): string {
    const raw = localStorage.getItem(KEYS.LAST_ACTIVITY);
    if (!raw) return "Never";
    const elapsed = Date.now() - parseInt(raw, 10);
    const hours = Math.floor(elapsed / (1000 * 60 * 60));
    const minutes = Math.floor((elapsed % (1000 * 60 * 60)) / (1000 * 60));
    if (hours > 0) return `${hours}h ${minutes}m ago`;
    return `${minutes}m ago`;
  },

  markUnlocked(): void { sessionStorage.setItem(UNLOCK_KEY, this.getSessionEmail()); },
  lock(): void { sessionStorage.removeItem(UNLOCK_KEY); },
  isUnlocked(): boolean {
    return !!this.getSessionEmail() && sessionStorage.getItem(UNLOCK_KEY) === this.getSessionEmail();
  },

  // ─── Quick Auth ───────────────────────────────────────────────────────────

  isQuickAuthEnabled(): boolean {
    return (
      localStorage.getItem(KEYS.QUICK_AUTH_ENABLED) === "true" &&
      this.hasMPIN()
    );
  },

  saveSessionEmail(email: string): void {
    const previous = this.getSessionEmail();
    if (previous && previous.toLowerCase() !== email.toLowerCase()) this.clearAll();
    localStorage.setItem(KEYS.SESSION_EMAIL, email);
  },

  getSessionEmail(): string {
    return localStorage.getItem(KEYS.SESSION_EMAIL) ?? "";
  },

  // ─── Cleanup ──────────────────────────────────────────────────────────────

  /** Call on full logout — removes all quick auth data */
  clearAll(): void {
    this.lock();
    Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
  },
};
