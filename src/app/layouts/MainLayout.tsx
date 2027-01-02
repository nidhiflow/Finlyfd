import {environment,releaseVersion} from "../services/release";
import { Outlet, Navigate, useLocation, useNavigate } from "react-router";
import { ArrowLeft, Search, Bell, Plus, Home, FileText, BarChart3, Menu as MenuIcon, X } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { MoreSheet } from "../components/MoreSheet";
import {AccessProvider} from "../context/AccessContext";
import { CategoryProvider } from "../context/CategoryContext";
import { authAPI, statsAPI, adminAPI } from "../services/api";

import { localAuthService } from "../services/authLocal";

export function MainLayout() {
  if (!authAPI.isAuthenticated()) return <Navigate to="/login" replace />;
  if (!localAuthService.isSessionValid()) {
    localAuthService.lock();
    return <Navigate to="/login" replace />;
  }
  if (localAuthService.isQuickAuthEnabled() && !localAuthService.isUnlocked()) return <Navigate to="/quick-login" replace />;
  return <AuthenticatedLayout />;
}

function AuthenticatedLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [showMore, setShowMore] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [notifRead, setNotifRead] = useState(true);
  const contentRef = useRef<HTMLDivElement>(null);

  // Do not let an open tab silently extend an expired inactivity window.
  useEffect(() => {
    const events = ["pointerdown", "keydown", "focus"] as const;
    const check = () => {
      if (!authAPI.isAuthenticated() || !localAuthService.isSessionValid()) {
        localAuthService.lock();
        navigate("/login", { replace: true });
        return false;
      }
      return true;
    };
    const activity = () => { if (check()) localAuthService.updateLastActivity(); };
    events.forEach(event => window.addEventListener(event, activity));
    const timer = window.setInterval(check, 60_000);
    return () => {
      events.forEach(event => window.removeEventListener(event, activity));
      window.clearInterval(timer);
    };
  }, [navigate]);

  // Scroll to top + track page visit on route change
  useEffect(() => {
    window.scrollTo(0, 0);
    if (contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
    // Map pathname to a human-readable page name for analytics
    const pathToPage: Record<string, string> = {
      "/dashboard": "dashboard",
      "/dashboard/transactions": "transactions",
      "/dashboard/reports": "reports",
      "/dashboard/accounts": "accounts",
      "/dashboard/budget": "budget",
      "/dashboard/goals": "goals",
      "/dashboard/calendar": "calendar",
      "/dashboard/recurring": "recurring",
      "/dashboard/categories": "categories",
      "/dashboard/settings": "settings",
      "/dashboard/ai-agent": "ai-agent",
      "/dashboard/subscriptions": "subscriptions",
      "/dashboard/admin": "admin",
      "/dashboard/add-transaction": "add-transaction",
    };
    const page = pathToPage[location.pathname]
      ?? (location.pathname.startsWith("/dashboard/edit-transaction") ? "edit-transaction" : null);
    if (page) adminAPI.trackPage(page);
  }, [location.pathname]);

  // A short entrance fade without remounting the outlet or changing route state.
  useEffect(() => {
    const node=contentRef.current;
    if (!node || !node.animate || location.pathname.includes("transaction") || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const fade=node.animate([{opacity:0.76},{opacity:1}],{duration:160,easing:"ease-out"});
    return ()=>fade.cancel();
  }, [location.pathname]);

  // Fetch notifications
  useEffect(() => {
    statsAPI.getNotifications()
      .then(data => {
        setNotifications(data || []);
        if (data && data.length > 0) setNotifRead(false);
      })
      .catch(console.error);
  }, []);

  const getPageTitle = () => {
    const path = location.pathname;
    if (path === "/dashboard") return "Dashboard";
    if (path === "/dashboard/transactions") return "Transactions";
    if (path === "/dashboard/add-transaction") return "Add Transaction";
    if (path.startsWith("/dashboard/edit-transaction")) return "Edit Transaction";
    if (path === "/dashboard/reports") return "Reports";
    if (path === "/dashboard/categories") return "Categories";
    if (path === "/dashboard/accounts") return "Accounts";
    if (path === "/dashboard/calendar") return "Calendar";
    if (path === "/dashboard/budget") return "Budget";
    if (path === "/dashboard/goals") return "Goals";
    if (path === "/dashboard/ai-agent") return "AI Agent";
    if (path === "/dashboard/settings") return "Settings";
    return "Finly";
  };

  const isTransactionEntry=location.pathname==="/dashboard/add-transaction"||location.pathname.startsWith("/dashboard/edit-transaction");
  const showBackButton = location.pathname !== "/dashboard";
  const showAddButton = ["/dashboard", "/dashboard/transactions"].includes(location.pathname);

  return (
    <div className={`finly-shell min-h-[100dvh] bg-[var(--bg-deep)] ${isTransactionEntry?"":"pb-[calc(5rem+env(safe-area-inset-bottom))]"}`}>
      <AccessProvider><CategoryProvider>
      <div className={location.pathname.endsWith("/admin")?"max-w-6xl mx-auto":"max-w-md md:max-w-2xl mx-auto"}>
        {/* Top Bar */}
        <div className="sticky top-0 z-40 bg-[var(--bg-deep)]/95 backdrop-blur-xl border-b border-[var(--divider)] pt-[env(safe-area-inset-top)]">
          <div className={`flex items-center justify-between gap-2 px-3 sm:px-4 ${isTransactionEntry?"py-2":"py-3"}`}>
            <div className="flex items-center min-w-0 gap-2.5">
              {showBackButton && (
                <button
                  aria-label="Go back"
                  onClick={() => navigate(-1)}
                  className="w-9 h-9 shrink-0 rounded-xl bg-[var(--surface-raised)] flex items-center justify-center border border-[var(--divider)] active:scale-95 transition-transform"
                >
                  <ArrowLeft className="w-5 h-5 text-[var(--ink)]" />
                </button>
              )}
              <h1 className="text-base sm:text-lg font-semibold text-[var(--ink)] font-inter leading-tight [overflow-wrap:anywhere]">{getPageTitle()}</h1>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <motion.button
                whileTap={{ scale: 0.9 }}
                aria-label="Search transactions"
                onClick={() => navigate("/dashboard/transactions")}
                className="w-9 h-9 shrink-0 rounded-xl bg-[var(--surface-raised)] flex items-center justify-center border border-[var(--divider)]"
              >
                <Search className="w-4 h-4 text-[var(--ink-muted)]" />
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.9 }}
                aria-label="Notifications"
                onClick={() => { setShowNotifications(true); setNotifRead(true); }}
                className="relative w-9 h-9 shrink-0 rounded-xl bg-[var(--surface-raised)] flex items-center justify-center border border-[var(--divider)]"
              >
                <Bell className="w-4 h-4 text-[var(--ink-muted)]" />
                {!notifRead && (
                  <div className="absolute top-1 right-1 w-2 h-2 bg-[var(--coral)] rounded-full"></div>
                )}
              </motion.button>
              {showAddButton && (
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  aria-label="Add transaction"
                  onClick={() => navigate("/dashboard/add-transaction")}
                  className="w-9 h-9 shrink-0 rounded-xl border border-[var(--divider)] bg-[var(--surface)] flex items-center justify-center"
                >
                  <Plus className="w-4 h-4 text-[var(--savings)]" />
                </motion.button>
              )}
            </div>
          </div>
        </div>

        {/* Content */}
        <div ref={contentRef} className="min-w-0">
          {environment==="dev"&&<div role="status" className="text-center text-xs font-semibold py-2 bg-[var(--gold)] text-[#241B0A]">DEV · TEST DATA ONLY · v{releaseVersion}</div>}
          <Outlet />
          {location.pathname==="/dashboard"&&<footer className="text-center py-5 text-xs text-[var(--ink-muted)]">Made with ❤️ for your money journey.<span className="block mt-1">Finly v{releaseVersion}</span></footer>}
        </div>

        {/* Notifications Panel */}
        <AnimatePresence>
          {showNotifications && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-end"
              style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)" }}
              onClick={() => setShowNotifications(false)}
            >
              <motion.div
                initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
                transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
                onClick={e => e.stopPropagation()}
                className="w-full max-w-md mx-auto rounded-t-3xl"
                style={{ background: "var(--bg-deep)", border: "1px solid var(--divider)", borderBottom: "none", maxHeight: "70vh" }}
              >
                <div className="flex justify-center pt-3 pb-1">
                  <div className="w-9 h-1 rounded-full bg-ink/15" />
                </div>
                <div className="flex items-center justify-between px-5 py-3">
                  <h2 className="text-ink font-bold" style={{ fontSize: 18 }}>Notifications</h2>
                  <button onClick={() => setShowNotifications(false)} className="w-8 h-8 rounded-lg flex items-center justify-center bg-ink/5">
                    <X className="w-4 h-4 text-ink/50" />
                  </button>
                </div>
                <div className="px-5 pb-8 space-y-3">
                  {notifications.length === 0 ? (
                    <div className="flex flex-col items-center py-6">
                      <p className="text-ink/40" style={{ fontSize: 13 }}>No new notifications</p>
                    </div>
                  ) : notifications.map((n, i) => (
                    <motion.div key={i} whileTap={{ scale: 0.98 }}
                      className="flex items-start gap-3 p-4 rounded-2xl"
                      style={{ background: "color-mix(in srgb, var(--ink) 4%, transparent)", border: "1px solid var(--divider)" }}>
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{ background: `${n.color}18` }}>
                        <Bell className="w-4 h-4" style={{ color: n.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-ink font-semibold" style={{ fontSize: 13 }}>{n.title}</p>
                        <p className="text-ink/50 mt-0.5" style={{ fontSize: 12 }}>{n.desc}</p>
                        <p className="text-ink/25 mt-1" style={{ fontSize: 11 }}>{n.time}</p>
                      </div>
                    </motion.div>
                  ))}
                  <div className="flex flex-col items-center py-6">
                    <p className="text-ink/30" style={{ fontSize: 13 }}>That's all for now</p>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom Navigation */}
        {!isTransactionEntry&&<div className="fixed bottom-0 left-0 right-0 bg-[var(--surface)] border-t border-[var(--divider)] backdrop-blur-xl z-40 pb-[env(safe-area-inset-bottom)]">
          <div className={location.pathname.endsWith("/admin")?"max-w-6xl mx-auto":"max-w-md md:max-w-2xl mx-auto"}>
            <div className="finly-nav grid grid-cols-5 items-center gap-1 px-2 py-1.5 relative">
              {/* Home */}
              <button
                aria-current={location.pathname === "/dashboard" ? "page" : undefined}
                onClick={() => navigate("/dashboard")}
                className={`finly-nav-item flex min-w-0 flex-col items-center gap-1 py-2 px-0 rounded-xl transition-colors ${
                  location.pathname === "/dashboard" ? "text-[var(--gold)]" : "text-[var(--ink-muted)]"
                }`}
              >
                <Home className="w-5 h-5" />
                <span className="text-[10px] font-medium font-inter">Home</span>
              </button>

              {/* Ledger */}
              <button
                aria-current={location.pathname === "/dashboard/transactions" ? "page" : undefined}
                onClick={() => navigate("/dashboard/transactions")}
                className={`finly-nav-item flex min-w-0 flex-col items-center gap-1 py-2 px-0 rounded-xl transition-colors ${
                  location.pathname === "/dashboard/transactions" ? "text-[var(--gold)]" : "text-[var(--ink-muted)]"
                }`}
              >
                <FileText className="w-5 h-5" />
                <span className="text-[10px] font-medium font-inter">Ledger</span>
              </button>

              {/* Center FAB */}
              <button
                aria-label="Add transaction"
                onClick={() => navigate("/dashboard/add-transaction")}
                className="w-12 h-12 mx-auto rounded-2xl bg-[var(--gold)] flex items-center justify-center"
              >
                <Plus className="w-6 h-6 text-[#241B0A]" />
              </button>

              {/* Reports */}
              <button
                aria-current={location.pathname === "/dashboard/reports" ? "page" : undefined}
                onClick={() => navigate("/dashboard/reports")}
                className={`finly-nav-item flex min-w-0 flex-col items-center gap-1 py-2 px-0 rounded-xl transition-colors ${
                  location.pathname === "/dashboard/reports" ? "text-[var(--gold)]" : "text-[var(--ink-muted)]"
                }`}
              >
                <BarChart3 className="w-5 h-5" />
                <span className="text-[10px] font-medium font-inter">Reports</span>
              </button>

              {/* More */}
              <button
                aria-expanded={showMore}
                onClick={() => setShowMore(true)}
                className="finly-nav-item flex min-w-0 flex-col items-center gap-1 py-2 px-0 rounded-xl text-[var(--ink-muted)]"
              >
                <MenuIcon className="w-5 h-5" />
                <span className="text-[10px] font-medium font-inter">More</span>
              </button>
            </div>
          </div>
        </div>}

        {/* More Sheet */}
        <MoreSheet isOpen={showMore} onClose={() => setShowMore(false)} />
      </div>
      </CategoryProvider></AccessProvider>
    </div>
  );
}
