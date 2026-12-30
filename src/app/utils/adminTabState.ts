export const adminTabs = ["Overview", "Users", "Subscriptions", "Support", "Audit"] as const;
export type AdminTab = typeof adminTabs[number];

export type AdminRequestState = {
  key: string;
  status: "loading";
} | {
  key: string;
  status: "success";
  data: any;
} | {
  key: string;
  status: "error";
  message: string;
};

export function adminRequestKey(tab: AdminTab, page: number, search: string): string {
  return JSON.stringify(tab === "Users" ? [tab, page, search] : [tab]);
}

// An effect runs after rendering. Never expose a previous tab's response in
// the intervening render, including when changing search or pagination.
export function adminStateForKey(state: AdminRequestState | null, key: string): AdminRequestState {
  return state?.key === key ? state : { key, status: "loading" };
}

export function createAdminRequestGate() {
  let latest: object | null = null;
  return {
    start() { const token = {}; latest = token; return token; },
    isCurrent(token: object) { return latest === token; },
    invalidate() { latest = null; },
  };
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function records(value: unknown): value is Record<string, unknown>[] {
  return Array.isArray(value) && value.every(record);
}
function overview(value: unknown): boolean {
  return record(value) && record(value.users) && record(value.payments) &&
    record(value.promo) && record(value.support) && records(value.loginEvents) &&
    value.loginEvents.every(event => typeof event.method === "string");
}

export function validateAdminTabData(tab: AdminTab, data: unknown): void {
  const valid = tab === "Overview" ? overview(data) :
    record(data) && records(data.items) && (
      tab === "Subscriptions" ? overview(data.summary) :
      tab === "Users" ? typeof data.hasMore === "boolean" :
      tab === "Audit" ? data.items.every(item => typeof item.action === "string") : true
    );
  if (!valid) throw new Error("Unexpected admin response. Refresh to try again.");
}
