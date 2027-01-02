export interface Entitlement {tier:"Free"|"Pro"|"Premium";premium:boolean;isAdmin?:boolean;expiresAt:string|null;source:string;promoRedeemed:boolean;freeAccountLimit:number;launchMonths:number;launchCodeHint:string;freeFeatures:string[];premiumFeatures:string[]}
import { localAuthService } from "./authLocal";
// API Configuration — reads from env for production (Render static site)
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.VITE_FINLY_ENV==="dev"?"https://invalid.invalid":"https://api.nidhiflow.in");
if(import.meta.env.VITE_FINLY_ENV==="dev"&&(!import.meta.env.VITE_API_BASE_URL||/nidhiflow\.in$/.test(API_BASE_URL)||API_BASE_URL.includes("finlyfe-backend.onrender.com")))throw Error("Dev must use the isolated Dev API");
const USE_MOCK_API = false; // Use real backend API

// Types
export interface User {
  id: string;
  email: string;
  name: string;
  phone?: string;
  photo?: string;
  createdAt?: string;
  subscription_tier?: "Free" | "Pro" | "Premium";
  isAdmin?: boolean;
  subscription_expires_at?: string | null;
  subscription_source?: string | null;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface LoginResponse {
  token?: string;
  user?: User;
  requireOTP?: boolean;
}

// When the backend runs with DISABLE_OTP=true it skips the emailed code and returns a
// session straight from /signup, and `otpDisabled: true` from the password-reset steps.
export interface SignupResponse {
  message?: string;
  token?: string;
  user?: User;
  otpDisabled?: boolean;
}

// Mock user database for demo purposes
const MOCK_USERS = [
  {
    id: "1",
    email: "demo@finly.app",
    password: "demo123",
    name: "Demo User",
    phone: "+1234567890",
    createdAt: new Date().toISOString(),
  },
  {
    id: "2",
    email: "test@test.com",
    password: "test123",
    name: "Test User",
    phone: "+9876543210",
    createdAt: new Date().toISOString(),
  },
];

// Mock API implementation
async function mockApiCall<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {

  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 500));

  // Handle different endpoints
  if (endpoint === "/api/auth/login" && options.method === "POST") {
    const { email, password } = JSON.parse(options.body as string);
    const user = MOCK_USERS.find(u => u.email === email && u.password === password);

    if (!user) {
      throw new Error("Invalid email or password");
    }

    const { password: _, ...userWithoutPassword } = user;
    return {
      token: `mock-token-${Date.now()}`,
      user: userWithoutPassword,
    } as T;
  }

  if (endpoint === "/api/auth/signup" && options.method === "POST") {
    return { message: "Verification code sent to your email" } as T;
  }

  if (endpoint === "/api/auth/verify-otp" && options.method === "POST") {
    const { email, code } = JSON.parse(options.body as string);

    // Accept any 6-digit code for demo purposes
    if (!/^\d{6}$/.test(code)) {
      throw new Error("Invalid OTP code");
    }

    const user = MOCK_USERS.find(u => u.email === email) || MOCK_USERS[0];
    const { password: _, ...userWithoutPassword } = user;

    return {
      token: `mock-token-${Date.now()}`,
      user: userWithoutPassword,
    } as T;
  }

  if (endpoint === "/api/auth/verify-login-otp" && options.method === "POST") {
    const { email, code } = JSON.parse(options.body as string);

    // Accept any 6-digit code for demo purposes
    if (!/^\d{6}$/.test(code)) {
      throw new Error("Invalid OTP code");
    }

    const user = MOCK_USERS.find(u => u.email === email) || MOCK_USERS[0];
    const { password: _, ...userWithoutPassword } = user;

    return {
      token: `mock-token-${Date.now()}`,
      user: userWithoutPassword,
    } as T;
  }

  if (endpoint === "/api/auth/forgot-password" && options.method === "POST") {
    return { message: "Password reset code sent to your email" } as T;
  }

  if (endpoint === "/api/auth/reset-password" && options.method === "POST") {
    return { message: "Password successfully reset" } as T;
  }

  if (endpoint === "/api/auth/me" && options.method === "GET") {
    return MOCK_USERS[0] as T;
  }

  if (endpoint.includes("/api/transactions")) {
    if (options.method === "GET") {
      return [] as T;
    }
    if (options.method === "POST") {
      return { id: Date.now().toString(), ...JSON.parse(options.body as string) } as T;
    }
    if (options.method === "PUT" || options.method === "DELETE") {
      return { message: "Success" } as T;
    }
  }

  return {} as T;
}

// The free Render backend sleeps when idle and takes up to ~60s to wake. While it
// wakes, requests either fail at the network level or come back 502/503/504.
// Only GETs are retried (safe to repeat); writes are never replayed.
const COLD_START_RETRY_DELAYS_MS = [3000, 6000, 12000, 20000];
const COLD_START_STATUSES = [502, 503, 504];

async function fetchWithColdStartRetry(url: string, init: RequestInit): Promise<Response> {
  const isGet = !init.method || init.method.toUpperCase() === "GET";
  for (let attempt = 0; ; attempt++) {
    const canRetry = isGet && attempt < COLD_START_RETRY_DELAYS_MS.length;
    try {
      const response = await fetch(url, init);
      if (!canRetry || !COLD_START_STATUSES.includes(response.status)) return response;
    } catch (err) {
      if (!canRetry) throw err;
    }
    await new Promise((resolve) => setTimeout(resolve, COLD_START_RETRY_DELAYS_MS[attempt]));
  }
}

// Fire-and-forget ping on app start so a sleeping backend begins waking before the
// user's first real request (login, data load).
export function warmUpBackend(): void {
  if (USE_MOCK_API) return;
  fetch(`${API_BASE_URL}/api/health`).catch(() => {});
}

// Exact messages the backend uses when the bearer token is rejected (middleware/auth.js,
// routes/accounts.js). Matched by text so unrelated 403s (e.g. admin-only) don't log users out.
const SESSION_INVALID_MESSAGES = [
  "Invalid or expired token",
  "Access token missing",
  "Session expired. Sign in again.",
  "Your session is no longer valid",
];

// Helper function to make API calls
async function apiCall<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  // Use mock API if enabled
  if (USE_MOCK_API) {
    return mockApiCall<T>(endpoint, options);
  }

  const token = localStorage.getItem("authToken");

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...options.headers as Record<string, string>,
  };

  if (token && !endpoint.includes("/auth/signup") && !endpoint.includes("/auth/login") && !endpoint.includes("/auth/verify") && !endpoint.includes("/auth/forgot") && !endpoint.includes("/auth/google")) {
    headers["Authorization"] = `Bearer ${token}`;
  }


  const response = await fetchWithColdStartRetry(`${API_BASE_URL}${endpoint}`, {
    ...options,
    cache:"no-store",
    headers,
  });

  // Handle both 200 and 201 as success
  if (!response.ok && response.status !== 201) {
    let errorMessage = `API Error: ${response.status}`;
    try {
      const errorData = await response.json();
      errorMessage = errorData.message || errorData.error || errorData.details || errorMessage;
    } catch (e) {
      console.error("Failed to parse error response");
    }
    // A stale/invalid token makes every screen look empty and every save fail with a
    // vague error. Clear it and send the user to log in again instead.
    if (
      token &&
      (response.status === 401 || response.status === 403) &&
      SESSION_INVALID_MESSAGES.some((m) => errorMessage.startsWith(m))
    ) {
      localStorage.removeItem("authToken");
      localStorage.removeItem("user");
      localAuthService.lock();
      if (!window.location.pathname.startsWith("/login")) {
        window.location.assign("/login");
      }
      throw new Error("Your session expired. Please log in again.");
    }
    const err = new Error(errorMessage) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }

  // Check if there's actually JSON content to parse
  const contentType = response.headers.get("content-type");
  if (contentType && contentType.includes("application/json")) {
    return response.json();
  }

  return {} as T;
}

// Auth API
export const authAPI = {
  // Sign up - Step 1
  signup: async (data: { email: string; password: string; name: string; phone?: string }) => {
    const response = await apiCall<SignupResponse>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(data),
    });

    // OTP disabled → the account already exists and we were handed a session.
    if (response.token && response.user) {
      localStorage.setItem("authToken", response.token);
      localStorage.setItem("user", JSON.stringify(response.user));
      if (response.user?.email) {
        localAuthService.saveSessionEmail(response.user.email);
        localAuthService.updateLastActivity();
        localAuthService.markUnlocked();
      }
    }

    return response;
  },

  // Verify OTP after signup - Step 2
  verifySignupOTP: async (data: { email: string; otp: string }) => {
    const response = await apiCall<AuthResponse>("/api/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({
        email: data.email,
        code: data.otp,
        type: "signup"
      }),
    });
    
    // Store token in localStorage
    if (response.token) {
      localStorage.setItem("authToken", response.token);
      localStorage.setItem("user", JSON.stringify(response.user));
      if (response.user?.email) {
        localAuthService.saveSessionEmail(response.user.email);
        localAuthService.updateLastActivity();
        localAuthService.markUnlocked();
      }
    }
    
    return response;
  },

  // Login - Step 1
  login: async (data: { email: string; password: string }) => {
    const response = await apiCall<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    });

    // If no OTP required, store token immediately
    if (response.token && response.user) {
      localStorage.setItem("authToken", response.token);
      localStorage.setItem("user", JSON.stringify(response.user));
      if (response.user?.email) {
        localAuthService.saveSessionEmail(response.user.email);
        localAuthService.updateLastActivity();
        localAuthService.markUnlocked();
      }
    }

    return response;
  },

  // Sign in / sign up with a Google ID token (credential)
  googleLogin: async (data: { credential: string }) => {
    const response = await apiCall<AuthResponse>("/api/auth/google", {
      method: "POST",
      body: JSON.stringify(data),
    });

    if (response.token) {
      localStorage.setItem("authToken", response.token);
      localStorage.setItem("user", JSON.stringify(response.user));
      if (response.user?.email) {
        localAuthService.saveSessionEmail(response.user.email);
        localAuthService.updateLastActivity();
        localAuthService.markUnlocked();
      }
    }

    return response;
  },

  // Verify OTP for login (if requireOTP: true)
  verifyLoginOTP: async (data: { email: string; otp: string }) => {
    const response = await apiCall<AuthResponse>("/api/auth/verify-login-otp", {
      method: "POST",
      body: JSON.stringify({
        email: data.email,
        code: data.otp
      }),
    });

    if (response.token) {
      localStorage.setItem("authToken", response.token);
      localStorage.setItem("user", JSON.stringify(response.user));
      if (response.user?.email) {
        localAuthService.saveSessionEmail(response.user.email);
        localAuthService.updateLastActivity();
        localAuthService.markUnlocked();
      }
    }

    return response;
  },

  // Forgot password - Step 1
  forgotPassword: async (data: { email: string }) => {
    return apiCall<{ message: string; otpDisabled?: boolean }>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // Verify OTP for password reset - Step 2
  verifyResetOTP: async (data: { email: string; otp: string; type: "reset" }) => {
    return apiCall<{ message: string; resetToken?: string }>("/api/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({
        email: data.email,
        code: data.otp,
        type: data.type
      }),
    });
  },

  // Reset password - Step 3
  resetPassword: async (data: { email: string; code?: string; newPassword: string }) => {
    return apiCall<{ message: string }>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // Get current user profile
  getProfile: async () => {
    return apiCall<User>("/api/auth/me", {
      method: "GET",
    });
  },

  // Update profile
  updateProfile: async (data: { name: string; email?: string; phone?: string; photo?: string }) => {
    const res = await apiCall<{ message: string; user: User }>("/api/auth/profile", {
      method: "PUT",
      body: JSON.stringify(data),
    });
    if (res && res.user) {
      localStorage.setItem("user", JSON.stringify(res.user));
    }
    return res;
  },

  // Update password
  updatePassword: async (data: { currentPassword: string; newPassword: string }) => {
    return apiCall<{ message: string }>("/api/auth/password", {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  // Delete account
  requestDeletionCode: async () => apiCall<{message:string}>("/api/auth/account/delete-code",{method:"POST"}),
  deleteAccount: async (code: string) => {
    return apiCall<{ message: string }>("/api/auth/account", {
      method: "DELETE",
      body: JSON.stringify({code}),
    });
  },

  // Upgrade subscription
  upgradeSubscription: async (tier: "Pro" | "Premium") => {
    const res = await apiCall<{ message: string; user: User }>("/api/auth/upgrade-subscription", {
      method: "POST",
      body: JSON.stringify({ tier }),
    });
    if (res && res.user) {
      localStorage.setItem("user", JSON.stringify(res.user));
    }
    return res;
  },

  // Logout
  logout: () => {
    const current=authAPI.getCurrentUser();if(current) localStorage.removeItem("finly_draft_"+current.id);
    localStorage.removeItem("authToken");
    localStorage.removeItem("user");
    localAuthService.clearAll();
  },

  // Check if user is authenticated
  isAuthenticated: () => {
    const token = localStorage.getItem("authToken");
    if (!token) return false;
    try {
      const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      return typeof payload.exp === "number" && payload.exp * 1000 > Date.now();
    } catch { return false; }
  },

  // Get current user from localStorage
  getCurrentUser: (): User | null => {
    const userStr = localStorage.getItem("user");
    if (userStr) {
      try {
        return JSON.parse(userStr);
      } catch {
        return null;
      }
    }
    return null;
  },
};

// ─── TRANSACTIONS API ─────────────────────────────────────────────────────────
export const transactionsAPI = {
  undo: (id:string)=>apiCall<any>(`/api/transactions/${encodeURIComponent(id)}/undo`,{method:"POST"}),
  createBatch: (request_id:string,entries:any[])=>apiCall<any>("/api/transactions/batch",{method:"POST",body:JSON.stringify({request_id,entries})}),
  getAll: async (params?: { month?: string; startDate?: string; endDate?: string; categoryId?: string; isRecurring?: string; limit?: number }) => {
    let url = "/api/transactions";
    const query = new URLSearchParams();
    if (params?.month) query.append("month", params.month);
    if (params?.startDate) query.append("startDate", params.startDate);
    if (params?.endDate) query.append("endDate", params.endDate);
    if (params?.categoryId) query.append("category_id", params.categoryId);
    if (params?.isRecurring) query.append("is_recurring", params.isRecurring);
    if (params?.limit) query.append("limit", String(params.limit));
    if (query.toString()) url += `?${query.toString()}`;
    
    return apiCall<any[]>(url, { method: "GET" });
  },
  getById: async (id: string) => apiCall<any>(`/api/transactions/${id}`, { method: "GET" }),
  create: async (data: any) => apiCall<any>("/api/transactions", { method: "POST", body: JSON.stringify(data) }),
  update: async (id: string, data: any) => apiCall<any>(`/api/transactions/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: async (id: string) => apiCall<{ message: string }>(`/api/transactions/${id}`, { method: "DELETE" }),
  setRecurringStatus: async (id: string, status: "active" | "paused") => apiCall<any>(`/api/transactions/${id}/recurrence`, { method: "PATCH", body: JSON.stringify({ status }) }),
  stopRecurring: async (id: string) => apiCall<{ message: string }>(`/api/transactions/${id}/recurrence`, { method: "DELETE" }),
  getRecurring: async () => apiCall<any[]>("/api/transactions/recurring", { method: "GET" }),
};

// ─── ACCOUNTS API ─────────────────────────────────────────────────────────────
export const accountsAPI = {
  reconcile:(sourceId:string,targetId:string,confirm=false,expected?:any)=>apiCall<any>("/api/accounts/reconcile",{method:"POST",body:JSON.stringify({sourceId,targetId,confirm,expected})}),
  getAll: async () => apiCall<any[]>("/api/accounts", { method: "GET" }),
  create: async (data: any) => apiCall<any>("/api/accounts", { method: "POST", body: JSON.stringify(data) }),
  update: async (id: string, data: any) => apiCall<any>(`/api/accounts/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: async (id: string, force?: boolean) => apiCall<{ message: string }>(`/api/accounts/${id}${force ? '?force=true' : ''}`, { method: "DELETE" }),
};

import type {LoanTerms,Forecast,PaymentGroup} from "./loanPayment";
export interface TrackedLoan {
  id:string;name:string;bankName:string;kind:string;reference:string;principal:number;opening:number;principalPaid:number;outstanding:number;
  annualRate:number|null;currentRate?:number|null;terms?:LoanTerms;forecast?:Forecast|null;feesPaid?:number;payments?:PaymentGroup[];estimatedInterest:number|null;interestPaid:number;receivedDate?:string;startDate:string;dueDate:string|null;closedAt:string|null;
  status:"active"|"due_soon"|"overdue"|"settlement_due"|"closed";
  lastRepayment:{request:string;date:string;principal:number;interest:number;fees?:number}|null;
  history:{id:string;date:string;event:"disbursement"|"principal"|"interest"|"fee";amount:number;accountId:string;toAccountId:string|null;paymentMethod:string|null}[];
}
export const loansAPI={
  getAll:()=>apiCall<TrackedLoan[]>("/api/loans",{method:"GET"}),
  create:(data:Record<string,unknown>)=>apiCall<TrackedLoan>("/api/loans",{method:"POST",body:JSON.stringify(data)}),
  repay:(id:string,data:Record<string,unknown>)=>apiCall<TrackedLoan>(`/api/loans/${encodeURIComponent(id)}/repay`,{method:"POST",body:JSON.stringify(data)}),
  linkExpense:(id:string,data:Record<string,unknown>)=>apiCall<TrackedLoan>(`/api/loans/${encodeURIComponent(id)}/link-expense`,{method:"POST",body:JSON.stringify(data)}),
  editPayment:(id:string,request:string,data:Record<string,unknown>)=>apiCall<TrackedLoan>(`/api/loans/${encodeURIComponent(id)}/payments/${encodeURIComponent(request)}`,{method:"PUT",body:JSON.stringify(data)}),
  correctLast:(id:string,request:string)=>apiCall<TrackedLoan>(`/api/loans/${encodeURIComponent(id)}/correct-last`,{method:"POST",body:JSON.stringify({request,confirm:true})}),
  updateTerms:(id:string,data:Record<string,unknown>)=>apiCall<TrackedLoan>(`/api/loans/${encodeURIComponent(id)}/terms`,{method:"PUT",body:JSON.stringify(data)}),
  previewPrepayment:(id:string,amount:number)=>apiCall<{before:Forecast;after:Forecast;interestSaved:number;monthsSaved:number}|null>(`/api/loans/${encodeURIComponent(id)}/preview-prepayment`,{method:"POST",body:JSON.stringify({amount})}),
  getCashFlow:(params:DateRangeParams)=>{const p=new URLSearchParams();if(params.month)p.set("month",params.month);if(params.startDate)p.set("startDate",params.startDate);if(params.endDate)p.set("endDate",params.endDate);return apiCall<{proceeds:number;principal:number;interest:number}>("/api/loans/cash-flow?"+p.toString(),{method:"GET"});}
};

// ─── BUDGETS API ──────────────────────────────────────────────────────────────
export const budgetsAPI = {
  get: async (month?: string, startDate?: string, endDate?: string) => {
    const params = new URLSearchParams(); if (month) params.set("month",month); if(startDate) params.set("startDate",startDate); if(endDate) params.set("endDate",endDate);
    let url = "/api/budgets" + (params.size ? "?"+params.toString() : "");
    return apiCall<any>(url, { method: "GET" });
  },
  save: async (data: any) => apiCall<any>("/api/budgets", { method: "POST", body: JSON.stringify(data) }),
  update: async (id: string, data: any) => apiCall<any>(`/api/budgets/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: async (id: string) => apiCall<{ message: string }>(`/api/budgets/${id}`, { method: "DELETE" }),
};

// ─── CATEGORIES API ───────────────────────────────────────────────────────────
export const categoriesAPI = {
  getAll: async () => apiCall<any[]>("/api/categories", { method: "GET" }),
  create: async (data: any) => apiCall<any>("/api/categories", { method: "POST", body: JSON.stringify(data) }),
  update: async (id: string, data: any) => apiCall<any>(`/api/categories/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: async (id: string) => apiCall<{ message: string }>(`/api/categories/${id}`, { method: "DELETE" }),
};

// ─── SAVINGS GOALS API ────────────────────────────────────────────────────────
export const savingsGoalsAPI = {
  getAll: async (month?: string) => {
    let url = "/api/savings-goals";
    if (month) url += `?month=${month}`;
    return apiCall<any[]>(url, { method: "GET" });
  },
  create: async (data: any) => apiCall<any>("/api/savings-goals", { method: "POST", body: JSON.stringify(data) }),
  update: async (id: string, data: any) => apiCall<any>(`/api/savings-goals/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  recordSavings: async (id: string, amount: number, note: string, account_id: string, request_id: string) => apiCall<any>(`/api/savings-goals/${id}/record`, { method: "POST", body: JSON.stringify({ amount, note, account_id: account_id || null, request_id }) }),
  delete: async (id: string) => apiCall<{ message: string }>(`/api/savings-goals/${id}`, { method: "DELETE" }),
};

// ─── STATS API ────────────────────────────────────────────────────────────────
export interface DateRangeParams { month?: string; startDate?: string; endDate?: string }

function buildDateQuery(params?: DateRangeParams) {
  const query = new URLSearchParams();
  if (params?.startDate || params?.endDate) {
    if (params.startDate) query.append("startDate", params.startDate);
    if (params.endDate) query.append("endDate", params.endDate);
  } else if (params?.month) {
    query.append("month", params.month);
  }
  return query.toString();
}

export interface MonthlyBalance {
  month: string; calendar: string; enabled: boolean; source: "month" | "automatic" | "default";
  canSetAutomatic: boolean; automatic: boolean; nextMonth: string;
  income: number; expense: number; savings: number; balance: number;
  invested: number; withdrawn: number; legacyAllocated: number; liquidClosing: number; liquidOpening?:number;
  cashFlow?:import("./cashFlow").CashFlowView;
  opening: number; newOpening: number; movement: number; closing: number;
  unallocatedDifference: number; cashReconciliation?:number; displayBalance: number;
  accounts: {id:string;name:string;type:string;opening:number;newOpening:number;movement:number;closing:number}[];
}
export const statsAPI = {
  getMonthlyBalance: async (month:string) => apiCall<MonthlyBalance>(`/api/stats/monthly-balance?month=${encodeURIComponent(month)}`, {method:"GET"}),
  setMonthlyBalance: async (month:string,enabled:boolean,scope:"month"|"future"="month") => apiCall<MonthlyBalance>("/api/stats/monthly-balance",{method:"PUT",body:JSON.stringify({month,enabled,scope})}),
  getSummary: async (params?: DateRangeParams) => {
    const qs = buildDateQuery(params);
    return apiCall<any>(`/api/stats/summary${qs ? `?${qs}` : ""}`, { method: "GET" });
  },
  getFinlyScore: async (params?: DateRangeParams) => {
    const qs = buildDateQuery(params);
    return apiCall<any>(`/api/stats/finly-score${qs ? `?${qs}` : ""}`, { method: "GET" });
  },
  getNotifications: async () => {
    return apiCall<any[]>("/api/stats/notifications", { method: "GET" });
  },
  getDailyExpenses: async (params: DateRangeParams) => {
    const qs = buildDateQuery(params);
    return apiCall<any[]>(`/api/stats/daily-expenses${qs ? `?${qs}` : ""}`, { method: "GET" });
  },
  getCategoryBreakdown: async (params: DateRangeParams,basis?:"cash"|"spending") => {
    const qs = [buildDateQuery(params),basis?"basis="+basis:""].filter(Boolean).join("&");
    return apiCall<any[]>(`/api/stats/category-breakdown${qs ? `?${qs}` : ""}`, { method: "GET" });
  },
};

// ─── SETTINGS API ─────────────────────────────────────────────────────────────
export interface FinancialReport {startDate:string;endDate:string;currency:string;timeZone:string;summary:{income:number;expense:number;investment:number;balance:number;loans:{proceeds:number;principal:number;interest:number;fees?:number}};rows:{date:string;type:string;group:string;category:string;subcategory:string;account:string;destination:string;method:string;note:string;amount:number}[];breakdown:{group:string;category:string;subcategory:string;amount:number}[]}
export type BackupFrequency="daily"|"weekly"|"monthly"|"off";
export interface DriveBackupStatus {configured:boolean;connected:boolean;automaticAvailable:boolean;frequency:BackupFrequency;state:{status?:string;lastSuccess?:string;lastAttempt?:string;error?:string}}
export const settingsAPI = {
  report: (startDate:string,endDate:string) => apiCall<FinancialReport>("/api/settings/report?"+new URLSearchParams({startDate,endDate}),{method:"GET"}),
  reportExcel: (startDate:string,endDate:string) => apiCall<{filename:string;base64:string}>("/api/settings/report?"+new URLSearchParams({startDate,endDate,format:"xlsx"}),{method:"GET"}),
  backup: async () => apiCall<any>("/api/settings/backup", { method: "GET" }),
  getAll: async () => apiCall<any>("/api/settings", { method: "GET" }),
  update: async (data: any) => apiCall<any>("/api/settings", { method: "POST", body: JSON.stringify(data) }),
  previewRestore: async (backup:any,legacyMode?:string,recoverIntoNewAccount=false) => apiCall<any>("/api/settings/restore/preview",{method:"POST",body:JSON.stringify({backup,legacyMode,recoverIntoNewAccount})}),
  restore: async (backup: any,legacyMode?:string,recoverIntoNewAccount=false) => apiCall<any>("/api/settings/restore", { method: "POST", body: JSON.stringify({backup,legacyMode,recoverIntoNewAccount}) }),
};

export const passkeyAPI = {
  registrationOptions: () => apiCall<any>("/api/passkeys/register/options",{method:"POST",body:JSON.stringify({})}),
  verifyRegistration: (requestId:string,response:any) => apiCall<{verified:boolean;credentialId:string}>("/api/passkeys/register/verify",{method:"POST",body:JSON.stringify({requestId,response})}),
  authenticationOptions: (credentialId:string) => apiCall<any>("/api/passkeys/authenticate/options",{method:"POST",body:JSON.stringify({credentialId})}),
  verifyAuthentication: (requestId:string,response:any) => apiCall<{verified:boolean}>("/api/passkeys/authenticate/verify",{method:"POST",body:JSON.stringify({requestId,response})}),
  remove: (id:string) => apiCall<any>("/api/passkeys/"+encodeURIComponent(id),{method:"DELETE"}),
};

// ─── AI API ───────────────────────────────────────────────────────────────────
export const aiAPI = {
  history: ()=>apiCall<{messages:{role:string;content:string}[]}>("/api/ai/chat-history",{method:"GET"}),
  clear: ()=>apiCall<{success:boolean}>("/api/ai/clear-chat",{method:"POST"}),
  chat: async (prompt: string) => apiCall<any>("/api/ai/chat", { method: "POST", body: JSON.stringify({ message: prompt }) }),
  scanReceipt: async (imageBase64: string) => apiCall<any>("/api/ai/scan-receipt", {
    method: "POST",
    body: JSON.stringify({ image: imageBase64 })
  }),
};

// ─── ADMIN API ───────────────────────────────────────────────────────────────
export const adminAPI = {
  dashboard:()=>apiCall<any>("/api/admin/dashboard"),
  users:(page=0,search="")=>apiCall<any>("/api/admin/users?"+new URLSearchParams({page:String(page),search})),
  payments:()=>apiCall<any>("/api/admin/payments"),
  support:()=>apiCall<any>("/api/admin/support/all"),
  audit:()=>apiCall<any>("/api/admin/audit"),
  reset:(id:string)=>apiCall<any>("/api/admin/users/"+encodeURIComponent(id)+"/reset",{method:"POST",body:JSON.stringify({confirm:true})}),
  reply:(id:string,status:string,reply:string)=>apiCall<any>("/api/admin/support/"+encodeURIComponent(id),{method:"PATCH",body:JSON.stringify({status,reply})}),
  getStats: async () => apiCall<any>("/api/admin/stats", { method: "GET" }),
  getAnalytics: async () => apiCall<any>("/api/admin/analytics", { method: "GET" }),
  updateUserTier: async (userId: string, tier: string) => apiCall<any>(`/api/admin/users/${userId}/tier`, {
    method: "PUT",
    body: JSON.stringify({ tier })
  }),
  trackPage: async (page: string) => {
    try {
      await apiCall<any>("/api/admin/track", { method: "POST", body: JSON.stringify({ page }) });
    } catch {
      // Fire-and-forget — swallow errors silently
    }
  },
};

// ─── AUTOMATIC GOOGLE DRIVE BACKUP API ────────────────────────────────────────
export const autoBackupAPI = {
  schedule: (frequency:BackupFrequency) => apiCall<{frequency:BackupFrequency}>("/api/backup/google/schedule",{method:"PUT",body:JSON.stringify({frequency})}),
  getStatus: async () => apiCall<DriveBackupStatus>("/api/backup/google/status", { method: "GET" }),
  disconnect: async () => apiCall<{ message: string }>("/api/backup/google/disconnect", { method: "POST" }),
  runNow: async () => apiCall<{ message: string }>("/api/backup/google/run-now", { method: "POST" }),
  connect: () => apiCall<{url:string}>("/api/backup/google/connect",{method:"POST"}),
  list: () => apiCall<{files:any[]}>("/api/backup/google/files",{method:"GET"}),
  download: (id:string) => apiCall<any>("/api/backup/google/files/"+encodeURIComponent(id),{method:"GET"}),
};

// ─── COUPONS API ──────────────────────────────────────────────────────────────
export const supportAPI = {
  list:()=>apiCall<any[]>("/api/admin/support"),
  create:(category:string,message:string)=>apiCall<any>("/api/admin/support",{method:"POST",body:JSON.stringify({category,message})})
};
export const couponsAPI = {
  status:()=>apiCall<Entitlement>("/api/coupons/status"),
  redeem: async (code: string) =>
    apiCall<{ message: string; user: User & { subscription_expires_at?: string } }>(
      "/api/coupons/redeem",
      { method: "POST", body: JSON.stringify({ code }) }
    ),
};

// ─── PAYMENTS API (Razorpay) ──────────────────────────────────────────────────
export const paymentsAPI = {
  status:()=>apiCall<{enabled:boolean;prices:{monthly:number|null;yearly:number|null};currency:string;autoRenewal:boolean}>("/api/payments/status"),
  // amount is derived server-side from { plan, billingCycle } — never sent from the client.
  createOrder: async (data: { plan: "Pro" | "Premium"; billingCycle?: "monthly" | "yearly"; receipt?: string }) =>
    apiCall<{ order_id: string; amount: number; currency: string; key_id: string }>(
      "/api/payments/create-order",
      { method: "POST", body: JSON.stringify(data) }
    ),
  verifyPayment: async (data: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) =>
    apiCall<{ success: boolean; message: string; user?: User }>(
      "/api/payments/verify-payment",
      { method: "POST", body: JSON.stringify(data) }
    ),
  createQr: async (data: { plan: "Pro" | "Premium"; billingCycle?: "monthly" | "yearly" }) =>
    apiCall<{ qr_code_id: string; image_url: string; amount: number; currency: string; close_by: number }>(
      "/api/payments/create-qr",
      { method: "POST", body: JSON.stringify(data) }
    ),
  getQrStatus: async (qrCodeId: string) =>
    apiCall<{ status: "pending" | "paid" | "expired" }>(
      `/api/payments/qr-status/${qrCodeId}`,
      { method: "GET" }
    ),
};

// Export the base URL for other uses
export { API_BASE_URL };
