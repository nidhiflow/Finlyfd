import {financialTip} from "../services/financialTip";
import { FinlySkeleton, LoadingRows } from "../components/FinlySkeleton";
import { carryForwardAmount } from "../services/carryForward";
import {cashFlowView,dashboardBalance,loanCashFlowFromEntries,isLedgerInvestment,type CashFlowView} from "../services/cashFlow";
import {useAccess} from "../context/AccessContext";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useNavigate } from "react-router";
import {
  ChevronLeft, ChevronRight, Calendar, Award,
  ArrowUpDown, Repeat, Sparkles, Plus, TrendingUp,
  Wallet, PieChart as PieIcon, Zap, BarChart2, HelpCircle,
  Lightbulb, Target, AlertTriangle, Rocket, Brain, Receipt,
  Landmark, ArrowDownCircle, ArrowUpCircle, RefreshCw,
  CheckCircle2, Circle, X, ListChecks, PiggyBank,
  type LucideIcon,
} from "lucide-react";
import { isLegacyDigitalAccount } from "../services/paymentMethods";
import { MonthlyBalancePanel } from "../components/MonthlyBalancePanel";
import {LoanRepaymentReview} from "../components/LoanRepaymentReview";
import {isReviewableLoanExpense,type ReviewExpense} from "../services/loanExpense";
import { CurrentLoanBalance } from "../components/CurrentLoanBalance";
import { toast } from "sonner";
import { BalanceCard } from "../components/BalanceCard";
import { SpendingOverview } from "../components/SpendingOverview";
import { DateRangePicker } from "../components/DateRangePicker";
import { useCategoryContext } from "../context/CategoryContext";

import { authAPI, statsAPI, transactionsAPI, accountsAPI, budgetsAPI, savingsGoalsAPI, loansAPI, type TrackedLoan, type MonthlyBalance } from "../services/api";

// ─── Zero State Data ────────────────────────────────────────────────────────────
// Accounts are now strictly fetched from the user's connected DB accounts.

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

// ─── Dashboard Refresh Preference ──────────────────────────────────────────────
// Controls when the dashboard's default month view resets to today. Set from
// Settings > Preferences > Dashboard Refresh. Defaults to "monthly" (always
// open on the current month, the original behavior).
function financialMonth() {
  const parts = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit"}).formatToParts(new Date());
  return {month:Number(parts.find(p=>p.type==="month")?.value)-1,year:Number(parts.find(p=>p.type==="year")?.value)};
}
function getInitialPeriod() {
  const {month:currentMonth,year:currentYear}=financialMonth();
  const mode = localStorage.getItem("finly-dashboard-refresh") || "monthly";

  let saved: { month: number; year: number } | null = null;
  try {
    const raw = localStorage.getItem("finly_dashboard_last_view");
    saved = raw ? JSON.parse(raw) : null;
  } catch {
    saved = null;
  }

  if (mode === "monthly" || !saved) return { month: currentMonth, year: currentYear };
  if (mode === "yearly") {
    return saved.year === currentYear ? saved : { month: currentMonth, year: currentYear };
  }
  return saved; // "never"
}

// ─── Empty State Reusable Component ────────────────────────────────────────────
function EmptyState({
  icon: Icon, title, subtitle, ctaLabel, onCta, compact = false,
}: {
  icon: LucideIcon;
  title: string; subtitle?: string;
  ctaLabel?: string; onCta?: () => void; compact?: boolean;
}) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${compact ? "py-6 gap-2" : "py-10 gap-3"}`}>
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
        className={`${compact ? "w-12 h-12" : "w-16 h-16"} rounded-[14px] flex items-center justify-center`}
        style={{
          background: "var(--surface-raised)",
          border: "1.5px dashed var(--divider)",
          color: "var(--ink-faint)",
        }}>
        <Icon className={compact ? "w-5 h-5" : "w-6 h-6"} strokeWidth={1.75} />
      </motion.div>
      <div>
        <p className="font-semibold" style={{ fontSize: compact ? 13 : 14, color: "var(--ink-muted)" }}>{title}</p>
        {subtitle && (
          <p className="mt-0.5" style={{ fontSize: 12, color: "var(--ink-faint)" }}>{subtitle}</p>
        )}
      </div>
      {ctaLabel && onCta && (
        <motion.button
          whileTap={{ scale: 0.96 }}
          onClick={onCta}
          className="flex items-center gap-1.5 px-4 py-2 rounded-[14px] font-semibold"
          style={{
            background: "var(--gold)",
            fontSize: 12,
            color: "#241B0A",
          }}>
          <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
          {ctaLabel}
        </motion.button>
      )}
    </div>
  );
}

// ─── Stat Card ─────────────────────────────────────────────────────────────────
function StatCard({
  label, value, accentColor, icon: Icon, isEmpty = true,
}: {
  label: string; value: string; accentColor: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  isEmpty?: boolean;
}) {
  return (
    <div className="rounded-2xl p-4 relative overflow-hidden"
      style={{
        background: "linear-gradient(135deg,color-mix(in srgb, var(--ink) 6%, transparent) 0%,color-mix(in srgb, var(--ink) 2%, transparent) 100%)",
        border: "1px solid var(--divider)",
      }}>
      <div className="absolute top-2 right-2 w-8 h-8 rounded-xl flex items-center justify-center"
        style={{ background: `${accentColor}18` }}>
        <Icon className="w-4 h-4" style={{ color: accentColor }} />
      </div>
      <p className="text-ink/40 mb-1.5" style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.4px" }}>
        {label.toUpperCase()}
      </p>
      <p className="font-bold" style={{ fontSize: 24, color: isEmpty ? "var(--divider)" : accentColor }}>
        {value}
      </p>
      {isEmpty && (
        <p className="text-ink/20 mt-1" style={{ fontSize: 10 }}>No data yet</p>
      )}
    </div>
  );
}

// ─── Section Header ─────────────────────────────────────────────────────────────
function SectionHeader({ title, actionLabel, onAction }: {
  title: string; actionLabel?: string; onAction?: () => void;
}) {
  return (
    <div className="flex items-center justify-between mb-3">
      <h3 className="font-bold" style={{ fontSize: 16, color: "var(--ink)" }}>{title}</h3>
      {actionLabel && (
        <button onClick={onAction} style={{ fontSize: 13, fontWeight: 600, color: "var(--gold)" }}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

// ─── Main Dashboard ─────────────────────────────────────────────────────────────
export function DashboardScreen() {
  const navigate = useNavigate();
  const {premium}=useAccess();const [showInsights,setShowInsights]=useState(false);
  const [dateMode, setDateMode]     = useState<"month" | "custom">("month");
  const [{ month: initialMonth, year: initialYear }] = useState(getInitialPeriod);
  const [monthIdx, setMonthIdx]     = useState(initialMonth);
  const [year, setYear]             = useState(initialYear);
  const [dismissedAlert, setAlert]  = useState(false);
  
  const [recurringList, setRecurringList] = useState<any[]>([]);
  const [previousCash,setPreviousCash]=useState<CashFlowView|null>(null);
  const [tipCash,setTipCash]=useState<CashFlowView|null>(null);
  const [cashSummary,setCashSummary]=useState<CashFlowView>(()=>cashFlowView({income:0,expense:0,savings:0,invested:0,withdrawn:0}));
  const loanFlow=cashSummary.loans;
  const [stats, setStats] = useState({ income: 0, expense: 0, balance: 0, savings: 0, invested:0,withdrawn:0,legacyAllocated:0 });
  const [monthBalance,setMonthBalance]=useState<MonthlyBalance|null>(null);
  const [balanceSaving,setBalanceSaving]=useState(false);
  const [dashboardError,setDashboardError]=useState(false);
  const requestVersion=useRef(0);
  const savingRef=useRef(false);
  const selectionRef=useRef("");
  const selectedMonth=`${year}-${String(monthIdx+1).padStart(2,"0")}`;
  selectionRef.current=dateMode==="month"?selectedMonth:"custom";
  const activeMonthlyBalance=dateMode==="month"&&monthBalance?.month===selectedMonth?monthBalance:null;
  const [finlyScore, setFinlyScore] = useState(0);
  const [finlyLabel, setFinlyLabel] = useState('');
  const [accountsList, setAccountsList] = useState<any[]>([]);
  const [loanDetails,setLoanDetails]=useState<TrackedLoan[]|null>(null);
  const [recentTransactions, setRecentTransactions] = useState<any[]>([]);
  const [periodTransactions,setPeriodTransactions]=useState<ReviewExpense[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [customStart, setCustomStart] = useState<Date | null>(null);
  const [customEnd, setCustomEnd] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showScoreInfo, setShowScoreInfo] = useState(false);

  const [checklistLoaded,setChecklistLoaded]=useState(false);
  const [gettingStarted, setGettingStarted] = useState({
    hasTransaction: false, hasAccount: false, hasBudget: false, hasGoal: false,
  });
  const [gettingStartedDismissed, setGettingStartedDismissed] = useState(
    () => localStorage.getItem("finly_getting_started_dismissed_"+authAPI.getCurrentUser()?.id) === "true"
  );

  const carryEnabled=Boolean(activeMonthlyBalance?.enabled);
  const carryOpening=carryForwardAmount(activeMonthlyBalance);
  const visibleBalance=carryEnabled&&activeMonthlyBalance?activeMonthlyBalance.displayBalance:cashSummary.balance;
  const summaryUnavailable=isLoading||dashboardError||(dateMode==="month"&&!activeMonthlyBalance)||(dateMode==="custom"&&(!customStart||!customEnd));
  const trackedLoans=accountsList.filter(a=>a.loan_details&&!a.loan_details.closedAt);
  const hasLoans=loanDetails===null?trackedLoans.length>0:loanDetails.some(l=>l.status!=="closed");
  const loanNeedsReview=loanDetails!==null?loanDetails.some(l=>["due_soon","overdue","settlement_due"].includes(l.status)):trackedLoans.some(a=>{const d=a.loan_details;if(d.closedAt)return false;const days=d.dueDate?(Date.parse(d.dueDate)-Date.now())/86400000:Infinity;return Number(a.balance)===0||days<=30;});
  const outstandingPrincipal=trackedLoans.reduce((sum,a)=>sum+Math.max(0,-Number(a.balance||0)),0);
  const formatCash=(value:number)=>(value<0?"−":"")+"₹"+Math.abs(value).toLocaleString("en-IN",{maximumFractionDigits:2});

  const { getCatById } = useCategoryContext();
  const user = authAPI.getCurrentUser();

  // Dynamic greeting based on time
  const getGreeting = () => {
    const hour = new Date().getHours();
    const name = user?.name ? user.name.split(" ")[0] : "there";
    if (hour >= 5 && hour < 12) return `Good Morning, ${name}`;
    if (hour >= 12 && hour < 17) return `Good Afternoon, ${name}`;
    if (hour >= 17 && hour < 21) return `Good Evening, ${name}`;
    return `Good Night, ${name}`;
  };

  const toISODate = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  const loadDashboardData = async () => {
    const version=++requestVersion.current;
    setIsLoading(true);setDashboardError(false);setMonthBalance(null);
    try {
      const monthStr = `${year}-${String(monthIdx + 1).padStart(2, "0")}`;
      const useCustomRange = dateMode === "custom" && customStart && customEnd;
      const dateParams = useCustomRange
        ? { startDate: toISODate(customStart!), endDate: toISODate(customEnd!) }
        : { month: monthStr };

      const previousMonth=new Date(year,monthIdx-1,1);const previousKey=toISODate(previousMonth).slice(0,7);
      const todayKey=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
      const monthToDate=!useCustomRange&&monthStr===todayKey.slice(0,7);
      const priorDay=Math.min(Number(todayKey.slice(-2)),new Date(previousMonth.getFullYear(),previousMonth.getMonth()+1,0).getDate());
      const priorRange=monthToDate?{startDate:previousKey+"-01",endDate:previousKey+"-"+String(priorDay).padStart(2,"0")}:{month:previousKey};
      const [summaryData, scoreData, accountsData, txData, recurringData, currentLoans,previousSummary,tipSummary] = await Promise.all([
        useCustomRange ? statsAPI.getSummary(dateParams) : statsAPI.getMonthlyBalance(monthStr),
        premium?statsAPI.getFinlyScore(dateParams).catch(()=>null):Promise.resolve(null),
        accountsAPI.getAll(),
        transactionsAPI.getAll(dateParams),
        transactionsAPI.getRecurring(),
        loansAPI.getAll().catch(()=>null),
        useCustomRange?Promise.resolve(null):statsAPI.getSummary(priorRange).catch(()=>null),
        monthToDate?statsAPI.getSummary({startDate:monthStr+"-01",endDate:todayKey}).catch(()=>null):Promise.resolve(null)
      ]);

      if(version!==requestVersion.current||selectionRef.current!==(useCustomRange?"custom":monthStr))return;
      setMonthBalance(useCustomRange?null:summaryData as MonthlyBalance);
      setPreviousCash(previousSummary&&(!monthToDate||tipSummary)?cashFlowView(previousSummary):null);
      setTipCash(tipSummary?cashFlowView(tipSummary):null);
      setCashSummary(cashFlowView(summaryData,loanCashFlowFromEntries((txData||[]).map((t:any)=>({type:t.type,amount:Number(t.amount),original:t})))));
      setStats({
        income: summaryData?.income || 0,
        expense: summaryData?.expense || 0,
        balance: summaryData?.balance || 0,
        savings: summaryData?.savings || 0,
        invested: summaryData?.invested || 0, withdrawn: summaryData?.withdrawn || 0, legacyAllocated: summaryData?.legacyAllocated || 0
      });
      setFinlyScore(scoreData?.score || 0);
      setFinlyLabel(scoreData?.label || '');
      setAccountsList(accountsData || []);
      setLoanDetails(currentLoans);
      setRecentTransactions((txData || []).slice(0, 3));
      setPeriodTransactions(txData||[]);
      setRecurringList((recurringData || []).filter((t: any) => t.status === "active" && t.next_due_date).sort((a: any,b: any) => String(a.next_due_date).localeCompare(String(b.next_due_date))).slice(0, 3).map((t: any) => ({
        ...t,
        categoryId: t.category_id,
        startDate: t.next_due_date,
        frequency: t.repeat_frequency || "monthly",
        status: t.status
      })));
    } catch (error) {
      if(version===requestVersion.current){setDashboardError(true);setStats({income:0,expense:0,balance:0,savings:0,invested:0,withdrawn:0,legacyAllocated:0});console.error("Failed to load dashboard data:", error);}
    } finally {
      if(version===requestVersion.current)setIsLoading(false);
    }
  };

  const updateCarryForward=async(enabled:boolean,scope:"month"|"future")=>{
    if(enabled&&!premium){navigate("/dashboard/subscriptions");return;}
    if(savingRef.current||!activeMonthlyBalance)return;
    const requestedMonth=activeMonthlyBalance.month;
    savingRef.current=true;setBalanceSaving(true);
    try{
      const data=await statsAPI.setMonthlyBalance(requestedMonth,enabled,scope);
      if(selectionRef.current===requestedMonth){setMonthBalance(data);setCashSummary(cashFlowView(data,cashSummary.loans));setStats({income:data.income,expense:data.expense,savings:data.savings,balance:data.balance,invested:data.invested||0,withdrawn:data.withdrawn||0,legacyAllocated:data.legacyAllocated||0});}
      toast.success(scope==="future"?"Future month preference saved":enabled?"Carry forward enabled for this month":"Carry forward turned off for this month");
    }catch(err:any){toast.error(err?.message||"Could not save carry-forward preference");}
    finally{savingRef.current=false;setBalanceSaving(false);}
  };

  useEffect(() => {
    if (dateMode === "month") loadDashboardData();
  }, [monthIdx, year, dateMode,premium]);

  useEffect(() => {
    localStorage.setItem("finly_dashboard_last_view", JSON.stringify({ month: monthIdx, year }));
  }, [monthIdx, year]);

  useEffect(() => {
    if (dateMode === "custom" && customStart && customEnd) loadDashboardData();
  }, [dateMode, customStart, customEnd,premium]);

  // Getting Started checklist — checked once on mount, independent of the month/date filters above
  useEffect(() => {
    if (gettingStartedDismissed) return;
    Promise.all([
      transactionsAPI.getAll({ limit: 1 }),
      accountsAPI.getAll(),
      budgetsAPI.get(),
      savingsGoalsAPI.getAll(),
    ]).then(([tx, accounts, budgets, goals]) => {
      setGettingStarted({
        hasTransaction: (tx || []).length > 0,
        hasAccount: (accounts || []).length > 0,
        hasBudget: (budgets?.categories || []).length > 0,
        hasGoal: (goals || []).length > 0,
      });setChecklistLoaded(true);
    }).catch(console.error);
  }, [gettingStartedDismissed]);

  const dismissGettingStarted = () => {
    localStorage.setItem("finly_getting_started_dismissed_"+authAPI.getCurrentUser()?.id, "true");
    setGettingStartedDismissed(true);
  };

  const gettingStartedItems = [
    { key: "hasAccount", label: "Add an account", icon: Landmark, path: "/dashboard/accounts" },
    { key: "hasTransaction", label: "Log your first transaction", icon: Receipt, path: "/dashboard/add-transaction" },

  ] as const;
  const gettingStartedDoneCount = gettingStartedItems.filter(i => gettingStarted[i.key]).length;
  const gettingStartedComplete = gettingStartedDoneCount === gettingStartedItems.length;

  useEffect(() => {
    if (gettingStartedComplete && !gettingStartedDismissed) dismissGettingStarted();
  }, [gettingStartedComplete]);

  const prevMonth = () => {
    if (monthIdx === 0) { setMonthIdx(11); setYear(y => y - 1); }
    else setMonthIdx(i => i - 1);
  };
  const nextMonth = () => {
    if (monthIdx === 11) { setMonthIdx(0); setYear(y => y + 1); }
    else setMonthIdx(i => i + 1);
  };
  const jumpToday = () => { const current=financialMonth();setMonthIdx(current.month);setYear(current.year); };

  const currentPeriod=financialMonth();
  const isCurrentMonth = monthIdx === currentPeriod.month && year === currentPeriod.year;

  return (
    <div className="relative pb-4"
      style={{ background: "var(--bg-deep)", minHeight: "100vh" }}>

      {/* Top ambient glow */}
      <div className="hidden"
        style={{ background: "radial-gradient(ellipse at 50% 0%,rgba(212,162,76,0.11) 0%,transparent 70%)" }} />

      <div className="relative z-10 px-3 sm:px-4 pt-4 space-y-3.5">

        {/* ── Greeting ── */}
        <div className="flex items-start justify-between">
          <div>
            <h1 className="font-fraunces text-[var(--ink)] font-medium" style={{ fontSize: 26 }}>
              {getGreeting()}
            </h1>
            {!summaryUnavailable&&<p className="text-xs text-[var(--ink-muted)] mt-1 leading-snug">{financialTip(user?.name??"",tipCash??cashSummary,dateMode==="month"&&selectedMonth<=toISODate(new Date()).slice(0,7)?previousCash:null,loanDetails?.find(l=>l.status!=="closed"&&l.outstanding>0)??null,dateMode==="month"?(tipCash?"month to date":"month"):"period")}</p>}
          </div>
          <div className="flex gap-2.5 mt-0.5">
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => navigate("/dashboard/ai-agent")}
              className="w-[34px] h-[34px] rounded-full flex items-center justify-center cursor-pointer text-[var(--ink-muted)] bg-[var(--surface)]"
            >
              <Sparkles className="w-4 h-4" />
            </motion.button>
          </div>
        </div>

        {/* ── Date Selector ── */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 p-1 rounded-xl bg-[var(--surface)] border border-[var(--divider)]">
            {(["month", "custom"] as const).map(mode => (
              <button key={mode}
                onClick={() => {
                  if (mode === "custom") setShowDatePicker(true);
                  else setDateMode("month");
                }}
                className="px-3 py-1.5 rounded-lg capitalize font-semibold transition-colors"
                style={{
                  fontSize: 12,
                  background: dateMode === mode ? "var(--gold)" : "transparent",
                  color: dateMode === mode ? "#241B0A" : "var(--ink-muted)",
                }}>
                {mode}
              </button>
            ))}
          </div>

          {dateMode === "month" ? (
          <div className="flex items-center gap-2">
            <button onClick={prevMonth}
              className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ background: "color-mix(in srgb, var(--ink) 6%, transparent)", border: "1px solid var(--divider)" }}>
              <ChevronLeft className="w-4 h-4 text-ink/50" />
            </button>
            <span className="font-semibold min-w-0 text-center" style={{ fontSize: 13, color: "color-mix(in srgb, var(--ink) 75%, transparent)" }}>
              {MONTHS[monthIdx]} {year}
            </span>
            <button onClick={nextMonth}
              className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ background: "color-mix(in srgb, var(--ink) 6%, transparent)", border: "1px solid var(--divider)" }}>
              <ChevronRight className="w-4 h-4 text-ink/50" />
            </button>
          </div>
          ) : (
          <button onClick={() => setShowDatePicker(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl font-semibold"
            style={{ background: "var(--surface)", border: "1px solid var(--gold)", fontSize: 12, color: "var(--gold)" }}>
            {customStart && customEnd
              ? `${customStart.getDate()}/${customStart.getMonth()+1} — ${customEnd.getDate()}/${customEnd.getMonth()+1}`
              : "Pick dates"}
          </button>
          )}
        </div>

        {/* Jump to Today */}
        {dateMode==="month"&&!isCurrentMonth && (
          <motion.button
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            onClick={jumpToday}
            className="w-full py-2.5 rounded-xl flex items-center justify-center gap-2 font-semibold mt-3"
            style={{
              background: "var(--surface)",
              border: "1px solid var(--gold)",
              fontSize: 13, color: "var(--gold)",
            }}>
            <Calendar className="w-4 h-4" />
            Jump to Today ({MONTHS[new Date().getMonth()]} {new Date().getFullYear()})
          </motion.button>
        )}

        {/* ── Start Here Hero Card ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="rounded-[18px] p-4 sm:p-5 border border-[var(--divider)] relative overflow-hidden"
          style={{ background: "var(--surface)" }}>
          
          <div className="relative z-10">
            <p className="text-sm text-[var(--ink-muted)] mb-1">{carryEnabled?"Bank & cash (month-end)":"Balance"}</p>
            <p className="font-fraunces text-[var(--ink)] font-medium text-[clamp(28px,8vw,42px)] mb-1 tabular-nums [overflow-wrap:anywhere] leading-tight">
              {isLoading?<FinlySkeleton className="h-10 w-40 max-w-full" label="Loading balance"/>:summaryUnavailable?"—":formatCash(visibleBalance)}
            </p>
            {carryEnabled&&!summaryUnavailable&&<p className="text-[11px] text-[var(--ink-muted)]">Previous bank & cash {formatCash(carryOpening)} · Period cash flow {formatCash(cashSummary.balance)}</p>}
            <div className="grid grid-cols-3 gap-2 sm:gap-4 mt-3 pt-3 border-t border-[var(--divider)]">
              {([
                ["Income",cashSummary.income,"var(--income)"],
                ["Expense",cashSummary.expense,"var(--expense)"],
                ["Investment",cashSummary.investment,"var(--savings)"]
              ] as const).map(([label,value,color])=><div key={label} className="min-w-0"><p className="text-xs text-[var(--ink-muted)] mb-1">{label}</p><p className="font-semibold text-sm sm:text-lg tabular-nums [overflow-wrap:anywhere]" style={{color}}>{isLoading?<FinlySkeleton className="h-4 w-16 max-w-full"/>:summaryUnavailable?"—":formatCash(value)}</p></div>)}
            </div>
          </div>
        </motion.div>

        {!summaryUnavailable&&(hasLoans||loanFlow.proceeds>0||loanFlow.principal>0||loanFlow.interest>0)&&<section className="rounded-[18px] p-3.5 border border-[var(--divider)] bg-[var(--surface)]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[var(--ink)]">Loans</h3>
            <button className="text-xs font-medium text-[var(--gold)]" onClick={()=>navigate("/dashboard/accounts")}>View loans</button>
          </div>
          {loanDetails===null||loanDetails.length===0?<div className="grid grid-cols-2 gap-3 mt-3">
            <div className="min-w-0"><p className="text-xs text-[var(--ink-muted)]">Received this period</p><p className="text-sm font-semibold text-[var(--income)] tabular-nums [overflow-wrap:anywhere]">{formatCash(loanFlow.proceeds)}</p></div>
            <div className="min-w-0"><p className="text-xs text-[var(--ink-muted)]">Repaid this period</p><p className="text-sm font-semibold text-[var(--expense)] tabular-nums [overflow-wrap:anywhere]">{formatCash(loanFlow.principal+loanFlow.interest+(loanFlow.fees??0))}</p></div>
          </div>:null}
          <CurrentLoanBalance loans={loanDetails} fallbackPrincipal={hasLoans?outstandingPrincipal:undefined} entries={periodTransactions}/>
          {loanDetails&&hasLoans&&<LoanRepaymentReview key={user?.id||"current-user"} userId={user?.id||""}
            expenses={periodTransactions.filter(tx=>isReviewableLoanExpense(tx,tx.category_id?getCatById(tx.category_id)?.name:undefined))}
            loans={loanDetails} accountName={id=>accountsList.find(a=>a.id===id)?.name||"Bank account"}
            onLink={(id,payload)=>loansAPI.linkExpense(id,payload)}
            onLinked={()=>{toast.success("Loan repayment linked. No extra bank debit.");void loadDashboardData();}}/>}
          <p className="text-[11px] mt-2 text-[var(--ink-muted)]">Received and repaid amounts are already included above.</p>
          {loanNeedsReview&&<button className="mt-2 text-xs font-medium text-[var(--gold)]" onClick={()=>navigate("/dashboard/accounts",{state:{loanAction:"repay"}})}>Loan due or settlement pending · Review</button>}
        </section>}
        {dateMode==="month"&&activeMonthlyBalance&&!isLoading&&<MonthlyBalancePanel key={activeMonthlyBalance.month} data={activeMonthlyBalance} pending={balanceSaving} onChange={updateCarryForward}/>}
        {dateMode==="month"&&dashboardError&&<button onClick={loadDashboardData} className="rounded-xl p-3 text-sm text-[var(--ink-muted)] bg-[var(--surface)]">Could not load monthly balance. Tap to retry.</button>}

        {/* Actions */}
        <div className="flex gap-3">
          <button onClick={() => navigate("/dashboard/add-transaction")} className="flex-1 min-w-0 flex items-center justify-center gap-2 min-h-11 rounded-xl text-sm font-medium font-inter border border-[var(--divider)] bg-[var(--surface)] text-[var(--savings)]">
            + Add transaction
          </button>
          <button onClick={() => navigate("/dashboard/accounts")} className="flex-1 min-w-0 flex items-center justify-center gap-2 min-h-11 rounded-xl text-sm font-medium font-inter border border-[var(--divider)] bg-[var(--surface)] text-[var(--ink)]">
            Accounts
          </button>
        </div>

        {/* ── Getting Started checklist (first-time users) ── */}
        <AnimatePresence>
          {checklistLoaded && !gettingStartedDismissed && !gettingStartedComplete && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="rounded-[18px] p-5 relative overflow-hidden"
              style={{ background: "var(--surface)", border: "1px solid var(--gold)" }}>
              <div className="flex items-start justify-between mb-3.5">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: "rgba(212,162,76,0.18)" }}>
                    <ListChecks className="w-4 h-4 text-[#D4A24C]" />
                  </div>
                  <div>
                    <p className="text-[14px] font-semibold text-[var(--ink)]">Getting Started</p>
                    <p className="text-[11px] text-[var(--ink-muted)]">{gettingStartedDoneCount} of {gettingStartedItems.length} done</p>
                  </div>
                </div>
                <button onClick={dismissGettingStarted} className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--ink-muted)]" style={{ background: "var(--surface-raised)" }}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1">
                {gettingStartedItems.map(item => {
                  const done = gettingStarted[item.key];
                  return (
                    <button key={item.key}
                      onClick={() => !done && (item.key==="hasAccount"||!gettingStarted.hasAccount?navigate("/dashboard/accounts",{state:{createAccount:true,firstRun:true}}):navigate(item.path))}
                      disabled={done}
                      className="w-full flex items-center gap-3 py-2 text-left"
                      style={{ opacity: done ? 0.5 : 1, cursor: done ? "default" : "pointer" }}>
                      {done
                        ? <CheckCircle2 className="w-[18px] h-[18px] text-[#6FBE9B] flex-shrink-0" />
                        : <Circle className="w-[18px] h-[18px] text-[var(--ink-muted)] flex-shrink-0" />}
                      <item.icon className="w-4 h-4 text-[var(--ink-muted)] flex-shrink-0" />
                      <span className={`text-[13px] flex-1 ${done ? "line-through text-[var(--ink-muted)]" : "text-[var(--ink)]"}`}>
                        {item.label}
                      </span>
                      {!done && <ChevronRight className="w-4 h-4 text-[var(--ink-muted)]" />}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {premium&&<><button className="w-full rounded-xl border border-[var(--divider)] py-3 text-sm text-[var(--ink)]" onClick={()=>setShowInsights(v=>!v)}>{showInsights?"Hide insights":"Show Finly Score and insights"}</button>{showInsights&&<div className="space-y-3">
        {/* Stat Row */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-[var(--surface)] rounded-[14px] px-4 py-3.5">
            <p className="text-[12px] text-[var(--ink-muted)] mb-1.5">Finly score</p>
            <p className="text-[19px] font-semibold text-[var(--ink)] m-0 tabular-nums">
              {finlyScore} <span className="text-[11px] font-medium text-[var(--ink-muted)]">· {finlyLabel || "Getting Started"}</span>
            </p>
          </div>
          <div className="bg-[var(--surface)] rounded-[14px] px-4 py-3.5">
            <p className="text-[12px] text-[var(--ink-muted)] mb-1.5">Savings rate</p>
            <p className="text-[19px] font-semibold m-0 tabular-nums" style={{ color: "var(--savings)" }}>
              {stats.income>0?Math.round(stats.savings/stats.income*100):0}%
            </p>
          </div>
        </div>



        {/* ── Spending Overview (pie chart) ── */}
        {dateMode === "custom" && customStart && customEnd ? (
          <SpendingOverview startDate={toISODate(customStart)} endDate={toISODate(customEnd)} />
        ) : (
          <SpendingOverview month={`${year}-${String(monthIdx + 1).padStart(2, "0")}`} />
        )}

        {/* ── Insights ── */}
        {(stats.income > 0 || stats.expense > 0) ? (
        <div>
          <SectionHeader title="Insights" />
          <div className="space-y-3">
            {stats.expense > 0 && stats.income > 0 && (
              <div className="rounded-[18px] p-4" style={{ background: "var(--surface)", border: "1px solid var(--divider)" }}>
                <div className="flex items-center gap-3">
                  <Lightbulb className="w-5 h-5 flex-shrink-0" strokeWidth={1.75} style={{ color: "var(--gold)" }} />
                  <p style={{ fontSize: 13, color: "var(--ink-muted)" }}>You spent <span className="font-semibold tabular-nums" style={{ color: "var(--expense)" }}>{Math.round((stats.expense / stats.income) * 100)}%</span> of your income in this period</p>
                </div>
              </div>
            )}
            {stats.savings > 0 && (
              <div className="rounded-[18px] p-4" style={{ background: "rgba(212,162,76,0.08)", border: "1px solid rgba(212,162,76,0.18)" }}>
                <div className="flex items-center gap-3">
                  <Target className="w-5 h-5 flex-shrink-0" strokeWidth={1.75} style={{ color: "var(--savings)" }} />
                  <p style={{ fontSize: 13, color: "var(--ink-muted)" }}>You allocated <span className="font-semibold tabular-nums" style={{ color: "var(--savings)" }}>₹{stats.savings.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</span> to savings in this period</p>
                </div>
              </div>
            )}
            {stats.expense > stats.income && stats.income > 0 && (
              <div className="rounded-[18px] p-4" style={{ background: "rgba(226,114,91,0.08)", border: "1px solid rgba(226,114,91,0.18)" }}>
                <div className="flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 flex-shrink-0" strokeWidth={1.75} style={{ color: "var(--expense)" }} />
                  <p style={{ fontSize: 13, color: "var(--ink-muted)" }}>You're spending more than you earn. Consider reviewing your expenses.</p>
                </div>
              </div>
            )}
          </div>
        </div>
        ) : (
        <div>
          <SectionHeader title="Insights" />
          <div className="rounded-[18px] overflow-hidden"
            style={{ background: "var(--surface)", border: "1px solid var(--divider)" }}>
            <EmptyState
              icon={Brain}
              title="No insights yet"
              subtitle="Start adding transactions to unlock AI-powered insights"
              ctaLabel="Add Transaction"
              onCta={() => navigate("/dashboard/add-transaction")}
            />
          </div>
        </div>
        )}

</div>}</>}
        {/* ── Recent Transactions ── */}
        <div className="mb-2 mt-4">
          <div className="flex justify-between items-baseline mb-3.5">
            <p className="text-[15px] font-semibold text-[var(--ink)] m-0">Recent transactions</p>
            <span className="text-[12px] text-[var(--gold)] font-medium cursor-pointer" onClick={() => navigate("/dashboard/transactions")}>View all</span>
          </div>
          
          <div className="bg-[var(--surface)] rounded-[18px] px-4 py-1">
          {isLoading && recentTransactions.length === 0 ? <LoadingRows label="Loading recent transactions" count={3}/> : recentTransactions.length === 0 ? (
            <div className="py-4">
              <EmptyState
                icon={Receipt}
                title="No transactions yet"
                subtitle="Your recent income & expenses will appear here"
                compact
              />
            </div>
          ) : (
            recentTransactions.map((tx: any) => {
              const cat = tx.categoryId || tx.category_id ? getCatById(tx.categoryId || tx.category_id) : null;
              const isIncome=tx.type==="income"||tx.loan_event==="disbursement";
              const investment=isLedgerInvestment({type:tx.type,amount:Number(tx.amount),original:tx});
              const isExpense=tx.type==="expense"||tx.loan_event==="principal"||(investment&&tx.investment_direction==="in");
              const typeColor=isIncome?"var(--income)":investment?"var(--savings)":isExpense?"var(--expense)":"var(--ink-muted)";
              const TypeIcon=isIncome?ArrowDownCircle:tx.type==="transfer"&&!isExpense?RefreshCw:ArrowUpCircle;
              const title=tx.note||(tx.loan_event==="disbursement"?"Loan proceeds":tx.loan_event==="principal"?"Loan principal repayment":tx.loan_event==="interest"?"Loan interest":investment?"Investment":cat?.name||"Transaction");
              return (
                <div key={tx.id} className="flex items-center gap-3 py-3 border-b border-[var(--divider)] last:border-b-0 cursor-pointer" onClick={() => navigate("/dashboard/transactions")}>
                  <div className="w-9 h-9 rounded-full bg-[var(--surface-raised)] flex items-center justify-center flex-shrink-0">
                    {cat?.icon ? (
                      <cat.icon className="w-4 h-4" strokeWidth={1.75} style={{ color: "var(--ink-muted)" }} />
                    ) : cat?.emoji ? (
                      <span className="text-[14px] text-[var(--ink-muted)]">{cat.emoji}</span>
                    ) : (
                      <TypeIcon className="w-4 h-4" strokeWidth={1.75} style={{ color: typeColor }} />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13.5px] m-0 text-[var(--ink)] truncate">{title}</p>
                    <p className="text-[11.5px] mt-0.5 mb-0 text-[var(--ink-faint)]">{tx.date ? new Date(tx.date).toLocaleDateString("en-IN", {month:"short", day:"numeric"}) : "Unknown"}</p>
                  </div>
                  <span className="text-[13.5px] font-medium tabular-nums" style={{ color: typeColor }}>
                    {isIncome||tx.investment_direction==="out"?"+":isExpense?"−":""}{formatCash(Number(tx.amount))}
                  </span>
                </div>
              );
            })
          )}
          </div>
        </div>

        {/* ── Upcoming Recurring ── */}
        <div>
          <SectionHeader
            title="Upcoming Recurring"
            actionLabel={recurringList.length > 0 ? "View All" : undefined}
            onAction={recurringList.length > 0 ? () => navigate("/dashboard/recurring") : undefined}
          />
          {recurringList.length === 0 ? (
            <div className="rounded-[18px] overflow-hidden"
              style={{ background: "var(--surface)", border: "1px solid var(--divider)" }}>
              <EmptyState
                icon={Repeat}
                title="No recurring transactions set"
                subtitle="Set up recurring entries when adding a transaction"
                compact
              />
            </div>
          ) : (
            <div className="space-y-2">
              {recurringList.map((rec: any) => {
                const cat = rec.categoryId ? getCatById(rec.categoryId) : null;
                const typeColor = rec.type === "income" ? "var(--income)" : rec.type === "transfer" ? "var(--ink-muted)" : "var(--expense)";
                const chipBg = rec.type === "income" ? "var(--income-chip)" : rec.type === "transfer" ? "var(--neutral-chip)" : "var(--expense-chip)";
                const TypeIcon = rec.type === "income" ? ArrowDownCircle : rec.type === "transfer" ? RefreshCw : ArrowUpCircle;
                const start = new Date(rec.startDate);
                const day = start.getDate();
                const freq = rec.frequency === "monthly" ? `${day}${day === 1 ? "st" : day === 2 ? "nd" : day === 3 ? "rd" : "th"}` :
                             rec.frequency === "weekly" ? ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][start.getDay()] :
                             rec.frequency;

                return (
                  <motion.div key={rec.id}
                    whileTap={{scale:0.98}}
                    onClick={() => navigate("/dashboard/recurring")}
                    className="flex items-center gap-3 p-3 rounded-[14px] cursor-pointer"
                    style={{ background: "var(--surface)", border: "1px solid var(--divider)" }}>
                    <div className="w-10 h-10 rounded-full flex items-center justify-center text-lg flex-shrink-0"
                      style={{ background: cat ? "var(--neutral-chip)" : chipBg }}>
                      {cat?.icon ? (
                        <cat.icon className="w-4 h-4 text-[var(--ink)]" strokeWidth={1.75} />
                      ) : cat?.emoji ? (
                        <span>{cat.emoji}</span>
                      ) : (
                        <TypeIcon className="w-4.5 h-4.5" strokeWidth={1.75} style={{ color: cat ? "var(--neutral-icon)" : typeColor }} />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold truncate" style={{fontSize:13, color: "var(--ink)"}}>
                        {cat?.name || rec.note || "Transaction"}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <Repeat className="w-3 h-3" strokeWidth={1.75} style={{color:"var(--ink-faint)"}} />
                        <span style={{fontSize:11, color:"var(--ink-faint)"}}>
                          {freq} • {rec.frequency}
                        </span>
                      </div>
                    </div>
                    <p className="font-bold flex-shrink-0 tabular-nums" style={{fontSize:14, color:typeColor}}>
                      ₹{rec.amount.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Accounts Summary ── */}
        <div>
          <SectionHeader
            title="Current accounts"
            actionLabel="View All"
            onAction={() => navigate("/dashboard/accounts")}
          />
          <div className="rounded-[18px] p-5"
            style={{ background: "var(--surface)", border: "1px solid var(--divider)" }}>
            {/* Accounts count row */}
            <div className="flex items-center justify-between mb-4 pb-4"
              style={{ borderBottom: "1px solid var(--divider)" }}>
              <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.4px", color: "var(--ink-faint)" }}>ALL RECORDED ACCOUNT BALANCES</p>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-[14px]"
                style={{ background: "var(--surface-raised)" }}>
                <Wallet className="w-3.5 h-3.5" strokeWidth={1.75} style={{ color: "var(--ink-faint)" }} />
                <span style={{ fontSize: 11, color: "var(--ink-faint)", fontWeight: 600 }}>
                  {isLoading?"Loading…":dashboardError?"Unavailable":accountsList.length > 0 ? `${accountsList.length} Accounts` : "No accounts"}
                </span>
              </div>
            </div>

            {/* Individual accounts */}
            <div className="space-y-3">
              {isLoading?<LoadingRows label="Loading accounts" count={2}/>:dashboardError?<p className="text-xs text-[var(--ink-muted)]">Account balances unavailable.</p>:accountsList.length === 0 ? (
                <div className="py-6">
                  <EmptyState
                    icon={Landmark}
                    title="No accounts yet"
                    subtitle="Add a bank or cash account to start tracking balances"
                    compact
                  />
                </div>
              ) : (
                accountsList.slice(0, 4).map(acc => (
                  <div key={acc.id} className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-[14px] flex items-center justify-center text-base flex-shrink-0"
                      style={{ background: "var(--neutral-chip)" }}>
                      {acc.icon || acc.emoji || <Landmark className="w-4 h-4" strokeWidth={1.75} style={{ color: "var(--neutral-icon)" }} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold truncate" style={{ fontSize: 13, color: "var(--ink-muted)" }}>{acc.name}</p>
                      {isLegacyDigitalAccount(acc.type)&&<p className="text-[10px] text-[var(--ink-faint)]">Legacy digital account</p>}
                    </div>
                    <p className="font-bold tabular-nums" style={{ fontSize: 13, color: acc.balance > 0 ? "var(--ink)" : "var(--ink-faint)" }}>
                      ₹{parseFloat(acc.balance || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </p>
                  </div>
                ))
              )}
            </div>

            {/* Add account CTA */}
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate("/dashboard/accounts")}
              className="w-full mt-4 py-3 rounded-[14px] flex items-center justify-center gap-2 font-semibold"
              style={{
                background: "rgba(212,162,76,0.10)",
                border: "1px dashed rgba(212,162,76,0.30)",
                fontSize: 13, color: "var(--gold)",
              }}>
              <Zap className="w-4 h-4" strokeWidth={1.75} />
              {accountsList.length?"Manage accounts":"Add your first account"}
            </motion.button>
          </div>
        </div>

        {/* ── Motivational Footer CTA — only for new users ── */}
        {recentTransactions.length === 0 && stats.income === 0 && stats.expense === 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="rounded-[18px] p-5 text-center relative overflow-hidden"
          style={{
            background: "rgba(212,162,76,0.10)",
            border: "1px solid rgba(212,162,76,0.22)",
          }}>
          <div className="absolute inset-0 pointer-events-none"
            style={{ background: "radial-gradient(circle at 50% 0%,rgba(212,162,76,0.10) 0%,transparent 60%)" }} />
          <div className="relative z-10">
            <Rocket className="w-7 h-7 mx-auto mb-2" strokeWidth={1.75} style={{ color: "var(--gold)" }} />
            <p className="font-bold mb-1" style={{ fontSize: 16, color: "var(--ink)" }}>
              Your financial journey starts here
            </p>
            <p className="mb-4" style={{ fontSize: 13, color: "var(--ink-faint)" }}>
              Add your first income or expense to see<br />your personalized financial overview
            </p>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate("/dashboard/add-transaction")}
              className="flex items-center gap-2 px-6 py-3 rounded-[14px] font-bold mx-auto"
              style={{
                background: "var(--gold)",
                fontSize: 14, color: "#241B0A",
              }}>
              <Plus className="w-4 h-4" strokeWidth={1.75} />
              Start Adding Transactions
            </motion.button>
          </div>
        </motion.div>
        )}

      </div>

      {/* Custom Date Range Picker */}
      <AnimatePresence>
        {showDatePicker && (
          <DateRangePicker
            startDate={customStart}
            endDate={customEnd}
            onSelect={(s, e) => {
              setCustomStart(s);
              setCustomEnd(e);
              setDateMode("custom");
            }}
            onClose={() => setShowDatePicker(false)}
          />
        )}
      </AnimatePresence>

      {/* About Finly Score Info Modal */}
      <AnimatePresence>
        {showScoreInfo && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center px-6"
            style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(14px)" }}
            onClick={() => setShowScoreInfo(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl p-6 relative overflow-hidden text-left"
              style={{
                background: "var(--surface)",
                border: "1px solid var(--divider)",
                boxShadow: "0 10px 40px rgba(0,0,0,0.5)"
              }}
            >
              {/* Top glow */}
              <div className="absolute -top-12 -left-12 w-32 h-32 rounded-full pointer-events-none"
                style={{ background: "radial-gradient(circle, rgba(212,162,76,0.15) 0%, transparent 70%)" }} />

              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-[#D4A24C]/15 border border-[#D4A24C]/25">
                  <Award className="w-5 h-5 text-[#D4A24C]" />
                </div>
                <h3 className="text-ink font-bold text-lg">About Finly Score</h3>
              </div>

              <p className="text-ink/70 text-sm leading-relaxed mb-5">
                The Finly Score measures your monthly financial health and budget discipline. It is computed dynamically using three key factors:
              </p>

              <div className="space-y-4 mb-6">
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-xs text-emerald-400 font-bold flex-shrink-0 mt-0.5">50</div>
                  <div>
                    <h4 className="text-ink font-semibold text-xs">Savings Rate (Up to 50 pts)</h4>
                    <p className="text-ink/40 text-[11px] mt-0.5">Calculated as the percentage of your monthly income you save (Income - Expenses).</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-xs text-blue-400 font-bold flex-shrink-0 mt-0.5">30</div>
                  <div>
                    <h4 className="text-ink font-semibold text-xs">Expense Control (Up to 30 pts)</h4>
                    <p className="text-ink/40 text-[11px] mt-0.5">Points awarded for keeping total spending under 50%, 70%, or 85% of your earnings.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-xs text-purple-400 font-bold flex-shrink-0 mt-0.5">20</div>
                  <div>
                    <h4 className="text-ink font-semibold text-xs">Tracking Activity (Up to 20 pts)</h4>
                    <p className="text-ink/40 text-[11px] mt-0.5">Earned by consistently logging transactions in the ledger.</p>
                  </div>
                </div>
              </div>

              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={() => setShowScoreInfo(false)}
                className="w-full py-3 bg-gradient-to-r from-[#D4A24C] to-[#D4A24C] rounded-xl text-ink font-semibold text-sm shadow-md shadow-[#D4A24C]/25"
              >
                Got it
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}


