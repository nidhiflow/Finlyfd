import {paymentKindLabel} from "../services/loanPayment";
import { FinlySkeleton, LoadingRows } from "../components/FinlySkeleton";
import {ledgerCashFlow,isLedgerInvestment,matchesLedgerType} from '../services/cashFlow';
import { paymentMethodLabel } from "../services/paymentMethods";
import { useState, useEffect, useCallback, useMemo, type ReactNode } from "react";
import { transactionsAPI, settingsAPI } from "../services/api";
import { localDateKey, parseLocalDateKey } from "../utils/reportPeriods";
import { useNavigate } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import {
  Trash2, FileText, ChevronLeft, ChevronRight, ChevronDown,
  ShoppingBag, Edit3, Search, SlidersHorizontal, Inbox, Check,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useCategoryContext } from "../context/CategoryContext";

// ─── Types ──────────────────────────────────────────────────────────────────────
interface Transaction {
  id: number;
  icon: LucideIcon;
  name: string;
  note: string;
  account: string;
  accountNames: string[];
  paymentMethod?: string;
  amount: number;
  date: string;
  dateLabel: string;
  category: string;
  subcategory?: string;
  category_id?: string;
  subcategory_id?: string;
  type: "expense" | "income" | "transfer" | "savings";
  recurring: boolean;
  original?: any;
}

// Combine display rows only; all period totals continue to use individual ledger events.
function groupedPayments(rows:Transaction[]):Transaction[]{
  const result:Transaction[]=[],groups=new Map<string,Transaction>();
  for(const tx of rows){const key=tx.original?.loan_payment_group;
    if(!key){result.push(tx);continue;}
    const saved=groups.get(key);
    if(saved){saved.amount=Math.round((saved.amount+tx.amount)*100)/100;continue;}
    const kind=String(tx.original?.title??"").match(/^Loan payment ([a-z_]+):/)?.[1]??"manual";
    const display={...tx,category:paymentKindLabel(kind),category_id:undefined,subcategory_id:undefined,note:tx.original?.title?.startsWith("Loan payment")?paymentKindLabel(kind):tx.note};
    groups.set(key,display);result.push(display);
  }return result;
}
type PeriodTab = "Daily" | "Calendar" | "Monthly" | "Total" | "Note";

// ─── Filters ────────────────────────────────────────────────────────────────────
type TxTypeFilter = "all" | "income" | "expense" | "investment" | "transfer";

interface TxFilters {
  type: TxTypeFilter;
  account: string;   // "all" or an account name
  category: string;  // "all" or a category key (see categoryKey)
  recurringOnly: boolean;
}

const DEFAULT_FILTERS: TxFilters = { type: "all", account: "all", category: "all", recurringOnly: false };

const TYPE_FILTER_OPTIONS: { id: TxTypeFilter; label: string; color: string }[] = [
  { id: "all", label: "All", color: "var(--gold)" },
  { id: "expense", label: "Expense", color: "var(--expense)" },
  { id: "income", label: "Income", color: "var(--income)" },
  { id: "investment", label: "Investment", color: "var(--savings)" },
  { id: "transfer", label: "Transfer", color: "var(--ink-muted)" },
];

function categoryKey(tx: Transaction) {
  return isLedgerInvestment(tx) ? "investment-allocations" : tx.category_id || tx.category;
}

function countActiveFilters(f: TxFilters) {
  return (f.type !== "all" ? 1 : 0) + (f.account !== "all" ? 1 : 0) + (f.category !== "all" ? 1 : 0) + (f.recurringOnly ? 1 : 0);
}

function matchesFilters(tx: Transaction, f: TxFilters) {
  if (!matchesLedgerType(tx,f.type)) return false;
  if (f.account !== "all" && !tx.accountNames.includes(f.account)) return false;
  if (f.category !== "all" && categoryKey(tx) !== f.category) return false;
  if (f.recurringOnly && !tx.recurring) return false;
  return true;
}

// ─── Helpers ────────────────────────────────────────────────────────────────────
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_FULL = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function formatINR(n: number) {
  return Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function parseDateStr(d: string) {
  const dt = parseLocalDateKey(d);
  return {
    dayNum: dt.getDate().toString().padStart(2, "0"),
    dayName: DAYS[dt.getDay()],
    monthYear: `${(dt.getMonth() + 1).toString().padStart(2, "0")}.${dt.getFullYear()}`,
    monthIdx: dt.getMonth(),
    monthLabel: MONTHS[dt.getMonth()],
    year: dt.getFullYear(),
    weekNum: getWeekNumber(dt),
    obj: dt,
  };
}

function getWeekNumber(d: Date) {
  const start = new Date(d.getFullYear(), 0, 1);
  const diff = d.getTime() - start.getTime() + (start.getTimezoneOffset() - d.getTimezoneOffset()) * 60000;
  return Math.ceil((diff / 86400000 + start.getDay() + 1) / 7);
}

// ─── Summary helper ─────────────────────────────────────────────────────────────
function calcSummary(txs: Transaction[]) {
  return ledgerCashFlow(txs);
}

// ─── Grouping Functions ─────────────────────────────────────────────────────────
interface DateGroup {
  dateKey: string; dayNum: string; dayName: string; monthYear: string;
  income: number; expense: number; investment: number; balance: number;
  transactions: Transaction[];
}

function groupByDate(txs: Transaction[]): DateGroup[] {
  const map = new Map<string, Transaction[]>();
  txs.forEach(tx => { const l = map.get(tx.date) || []; l.push(tx); map.set(tx.date, l); });
  const groups: DateGroup[] = [];
  map.forEach((list, dateKey) => {
    const p = parseDateStr(dateKey);
    const s = calcSummary(list);
    groups.push({ dateKey, dayNum: p.dayNum, dayName: p.dayName, monthYear: p.monthYear, ...s, transactions: list });
  });
  groups.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  return groups;
}

interface MonthGroup {
  key: string; monthLabel: string; year: number; monthIdx: number;
  income: number; expense: number; investment: number; balance: number;
  transactions: Transaction[];
}

function groupByMonth(txs: Transaction[]): MonthGroup[] {
  const map = new Map<string, Transaction[]>();
  txs.forEach(tx => {
    if (!tx.date) return;
    const d = parseLocalDateKey(tx.date);
    const key = `${d.getFullYear()}-${d.getMonth().toString().padStart(2, "0")}`;
    const l = map.get(key) || []; l.push(tx); map.set(key, l);
  });
  const groups: MonthGroup[] = [];
  map.forEach((list, key) => {
    const d = parseLocalDateKey(list[0].date);
    const s = calcSummary(list);
    groups.push({ key, monthLabel: MONTHS_FULL[d.getMonth()], year: d.getFullYear(), monthIdx: d.getMonth(), ...s, transactions: list });
  });
  groups.sort((a, b) => b.key.localeCompare(a.key));
  return groups;
}

// ─── Color constants ────────────────────────────────────────────────────────────
const C_INCOME = "var(--income)";
const C_EXPENSE = "var(--expense)";
const C_SAVINGS = "var(--savings)";
const C_BALANCE = "var(--ink)";

// Shared four-column layout for every ledger period and expanded calendar day.
// Date/month titles sit above the metrics so they never compete for horizontal space.
function LedgerMetrics({ summary, compact=false }: { summary: ReturnType<typeof ledgerCashFlow>; compact?: boolean }) {
  const metrics = [
    { label: "Income", value: summary.income, color: C_INCOME },
    { label: "Expense", value: summary.expense, color: C_EXPENSE },
    { label: "Investment", value: summary.investment, color: C_SAVINGS },
    { label: "Balance", value: summary.balance, color: C_BALANCE },
  ];
  return (
    <div className="grid grid-cols-4 gap-1.5 sm:gap-3 w-full text-center" aria-label="Ledger summary">
      {metrics.map(({label,value,color}) => (
        <div key={label} className="min-w-0">
          <p className="text-[10px] leading-tight font-medium text-[var(--ink-muted)] [overflow-wrap:anywhere]">{label}</p>
          <p className={`mt-1 font-inter font-semibold tabular-nums leading-tight [overflow-wrap:anywhere] ${compact?"text-[11px] sm:text-xs":"text-xs sm:text-sm"}`}
            style={{color}}>{value<0?"−":""}₹{formatINR(value)}</p>
        </div>
      ))}
    </div>
  );
}

// ─── Transaction Row ────────────────────────────────────────────────────────────
function TransactionRow({ transaction, onLongPress }: {
  transaction: Transaction; onLongPress: (tx: Transaction) => void;
}) {
  const { categories, getCatById, getSubById } = useCategoryContext();

  const isInvestment = isLedgerInvestment(transaction);
  const direction=transaction.original?.investment_direction;
  const isIncome = transaction.type === "income"||transaction.original?.loan_event==="disbursement";
  const isExpense = transaction.type === "expense"||transaction.original?.loan_event==="principal";
  const amountColor = isIncome ? C_INCOME : isInvestment ? C_SAVINGS : isExpense ? C_EXPENSE : "var(--ink-muted)";

  const cat = transaction.category_id ? getCatById(transaction.category_id) : null;
  const sub = transaction.subcategory_id
    ? (transaction.category_id
        ? getSubById(transaction.category_id, transaction.subcategory_id) 
          ?? (categories.flatMap(c => c.subs).find(s => s.id === transaction.subcategory_id))
        : categories.flatMap(c => c.subs).find(s => s.id === transaction.subcategory_id))
    : null;


  return (
    <motion.div
      onClick={() => onLongPress(transaction)}
      className="finly-ledger-row items-center py-2.5 px-2 rounded-xl transition-colors hover:bg-ink/[0.04] active:bg-ink/[0.06] cursor-pointer"
      style={{ userSelect: "none" }}
    >
      {/* Column 1: Category & Subcategory */}
      <div className="min-w-0">
        <p className="text-[12px] font-semibold text-[var(--ink)] truncate flex items-center gap-1">
          <span className="text-sm flex-shrink-0">
            {cat?.icon ? <cat.icon className="w-3.5 h-3.5" strokeWidth={1.75} style={{ color: "var(--neutral-icon)" }} /> : cat?.emoji || <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.75} style={{ color: "var(--neutral-icon)" }} />}
          </span>
          <span className="truncate">{isInvestment?"Investment":transaction.type==="transfer"?transaction.category==="Uncategorized"?"Transfer":transaction.category:cat?.name || transaction.category}</span>
        </p>
        {sub ? (
          <p className="text-[11px] text-[var(--ink-muted)] truncate flex items-center gap-1 mt-0.5">
            <span className="text-xs flex-shrink-0">
              {sub?.icon ? <sub.icon className="w-3 h-3" strokeWidth={1.75} /> : sub.emoji}
            </span>
            <span className="truncate">{sub.name}</span>
          </p>
        ) : (
          <p className="text-[11px] text-[var(--ink-muted)] truncate mt-0.5">{isInvestment&&direction==="in"?"Contribution":isInvestment&&direction==="out"?"Withdrawal":"—"}</p>
        )}
      </div>

      {/* Column 2: Note/Name & Account */}
      <div className="min-w-0">
        <p className="text-[12px] text-[var(--ink)] font-medium truncate">{transaction.note || transaction.name || "—"}</p>
        <p className="text-[11px] text-[var(--ink-muted)] truncate mt-0.5">{transaction.account}{transaction.paymentMethod?" · "+transaction.paymentMethod:""}</p>
      </div>

      {/* Column 3: Amount */}
      <div className="min-w-0 text-right">
        <p className="text-[13px] font-inter font-semibold tabular-nums [overflow-wrap:anywhere]" style={{ color: amountColor }}>
          {isIncome || (isInvestment&&direction==="out") ? "+" : isExpense || isInvestment ? "−" : ""}₹{formatINR(transaction.amount)}
        </p>
      </div>
    </motion.div>
  );
}

// ─── Action Sheet ───────────────────────────────────────────────────────────────
function ActionSheet({ transaction, onDelete, onEdit, onClose }: {
  transaction: Transaction; onDelete: () => void; onEdit: () => void; onClose: () => void;
}) {
  const typeColor = transaction.type === "income"||transaction.original?.loan_event==="disbursement" ? C_INCOME : isLedgerInvestment(transaction) ? C_SAVINGS : transaction.type === "expense"||transaction.original?.loan_event==="principal" ? C_EXPENSE : "var(--ink-muted)";
  const chipBg = transaction.type === "income" ? "var(--income-chip)" : isLedgerInvestment(transaction) ? "var(--savings-chip)" : transaction.type === "expense" ? "var(--expense-chip)" : "var(--neutral-chip)";
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end" style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)" }} onClick={onClose}>
      <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
        transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }} onClick={e => e.stopPropagation()}
        className="w-full max-w-md mx-auto rounded-t-[18px] border-t border-[var(--divider)] p-5"
        style={{ background: "var(--surface)" }}>
        <div className="flex justify-center mb-4"><div className="w-8 h-1 rounded-full bg-[var(--divider)]" /></div>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: chipBg }}>
            <transaction.icon className="w-5 h-5" strokeWidth={1.75} style={{ color: typeColor }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm" style={{ color: "var(--ink)" }}>{transaction.name}</p>
            <p className="text-xs" style={{ color: "var(--ink-faint)" }}>{transaction.note} · {transaction.account}{transaction.paymentMethod?" · "+transaction.paymentMethod:""}</p>
          </div>
          <p className="font-fraunces font-semibold text-sm tabular-nums" style={{ color: typeColor }}>₹{formatINR(transaction.amount)}</p>
        </div>
        {transaction.original?.loan_event?<button onClick={onEdit} className="w-full p-3 rounded-xl bg-[var(--surface-raised)] text-[var(--ink)] text-sm">{transaction.original.loan_event==="disbursement"?"View loan details":"Edit loan repayment"}</button>:<div className="space-y-1.5">
          <motion.button whileTap={{ scale: 0.97 }} onClick={onEdit}
            className="w-full flex items-center gap-3 px-4 py-3.5 rounded-[14px] text-sm active:bg-ink/10 transition-colors"
            style={{ background: "var(--surface-raised)", color: "var(--ink)" }}>
            <Edit3 className="w-4 h-4" strokeWidth={1.75} style={{ color: "var(--ink-faint)" }} /> Edit Transaction
          </motion.button>
          <motion.button whileTap={{ scale: 0.97 }} onClick={onDelete}
            className="w-full flex items-center gap-3 px-4 py-3.5 rounded-[14px] text-sm transition-colors"
            style={{ background: "var(--expense-chip)", color: "var(--expense)" }}>
            <Trash2 className="w-4 h-4" strokeWidth={1.75} /> Delete Transaction
          </motion.button>
        </div>}
        <motion.button whileTap={{ scale: 0.97 }} onClick={onClose}
          className="w-full mt-3 py-3 rounded-[14px] text-sm font-medium"
          style={{ background: "var(--surface-raised)", color: "var(--ink-faint)" }}>Cancel</motion.button>
      </motion.div>
    </motion.div>
  );
}

// ─── Filter Sheet ───────────────────────────────────────────────────────────────
function FilterChip({ label, selected, color = "var(--gold)", onClick }: {
  label: string; selected: boolean; color?: string; onClick: () => void;
}) {
  return (
    <motion.button whileTap={{ scale: 0.95 }} onClick={onClick}
      className="px-3.5 py-2 rounded-full text-[13px] font-semibold transition-colors max-w-full truncate"
      style={selected
        ? { background: "var(--surface-raised)", border: `1px solid ${color}`, color }
        : { background: "var(--surface-raised)", border: "1px solid var(--divider)", color: "var(--ink-muted)" }}>
      {label}
    </motion.button>
  );
}

function FilterSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-5">
      <p className="text-[11px] font-bold uppercase tracking-wider mb-2.5" style={{ color: "var(--ink-faint)" }}>{title}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function FilterSheet({ filters, onChange, accounts, categories, resultCount, onClose }: {
  filters: TxFilters;
  onChange: (f: TxFilters) => void;
  accounts: string[];
  categories: { key: string; label: string }[];
  resultCount: number;
  onClose: () => void;
}) {
  const activeCount = countActiveFilters(filters);
  const set = (patch: Partial<TxFilters>) => onChange({ ...filters, ...patch });

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end" style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)" }} onClick={onClose}>
      <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
        transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }} onClick={e => e.stopPropagation()}
        className="w-full max-w-md mx-auto rounded-t-[18px] border-t border-[var(--divider)] p-5 max-h-[85vh] overflow-y-auto"
        style={{ background: "var(--surface)", paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}>
        <div className="flex justify-center mb-4"><div className="w-8 h-1 rounded-full bg-[var(--divider)]" /></div>

        <div className="flex items-center justify-between mb-5">
          <p className="font-bold text-[17px]" style={{ color: "var(--ink)" }}>Filter Transactions</p>
          <button onClick={() => onChange(DEFAULT_FILTERS)} disabled={activeCount === 0}
            className="text-[13px] font-semibold transition-opacity disabled:opacity-30"
            style={{ color: "var(--gold)" }}>
            Reset
          </button>
        </div>

        <FilterSection title="Type">
          {TYPE_FILTER_OPTIONS.map(o => (
            <FilterChip key={o.id} label={o.label} color={o.color} selected={filters.type === o.id} onClick={() => set({ type: o.id })} />
          ))}
        </FilterSection>

        {accounts.length > 0 && (
          <FilterSection title="Account">
            <FilterChip label="All" selected={filters.account === "all"} onClick={() => set({ account: "all" })} />
            {accounts.map(a => (
              <FilterChip key={a} label={a} selected={filters.account === a} onClick={() => set({ account: a })} />
            ))}
          </FilterSection>
        )}

        {categories.length > 0 && (
          <FilterSection title="Category">
            <FilterChip label="All" selected={filters.category === "all"} onClick={() => set({ category: "all" })} />
            {categories.map(c => (
              <FilterChip key={c.key} label={c.label} selected={filters.category === c.key} onClick={() => set({ category: c.key })} />
            ))}
          </FilterSection>
        )}

        <FilterSection title="Other">
          <FilterChip label="Recurring only" selected={filters.recurringOnly} onClick={() => set({ recurringOnly: !filters.recurringOnly })} />
        </FilterSection>

        <motion.button whileTap={{ scale: 0.97 }} onClick={onClose}
          className="w-full py-3.5 rounded-[14px] text-sm font-bold flex items-center justify-center gap-2"
          style={{ background: "var(--gold)", color: "#241B0A" }}>
          <Check className="w-4 h-4" strokeWidth={2} />
          Show {resultCount} transaction{resultCount === 1 ? "" : "s"}
        </motion.button>
      </motion.div>
    </motion.div>
  );
}

// ─── Delete Modal ───────────────────────────────────────────────────────────────
function DeleteModal({ transaction, onConfirm, onClose }: {
  transaction: Transaction; onConfirm: () => void; onClose: () => void;
}) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-center justify-center px-5"
      style={{ background: "rgba(0,0,0,0.85)" }} onClick={onClose}>
      <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} onClick={e => e.stopPropagation()}
        className="w-full max-w-sm rounded-[18px] p-6"
        style={{ background: "var(--surface)", border: "1px solid var(--divider)" }}>
        <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "var(--expense-chip)" }}>
          <Trash2 className="w-6 h-6" strokeWidth={1.75} style={{ color: "var(--expense)" }} />
        </div>
        <h2 className="font-bold text-center mb-2" style={{ fontSize: 18, color: "var(--ink)" }}>Delete Transaction?</h2>
        <div className="rounded-[14px] p-3 mb-4" style={{ background: "var(--surface-raised)" }}>
          <p className="font-semibold text-sm" style={{ color: "var(--ink)" }}>{transaction.name}</p>
          <p className="text-xs" style={{ color: "var(--ink-faint)" }}>{transaction.note} · {transaction.account} · {transaction.dateLabel}</p>
          <p className="font-fraunces font-bold mt-1 text-base tabular-nums" style={{ color: "var(--expense)" }}>₹{formatINR(transaction.amount)}</p>
        </div>
        <p className="text-center mb-5 text-xs" style={{ color: "var(--ink-faint)" }}>This action can be undone within 5 seconds.</p>
        <div className="flex gap-3">
          <motion.button whileTap={{ scale: 0.95 }} onClick={onClose}
            className="flex-1 py-3 rounded-[14px] font-semibold text-sm"
            style={{ background: "var(--surface-raised)", color: "var(--ink-muted)" }}>Cancel</motion.button>
          <motion.button whileTap={{ scale: 0.95 }} onClick={onConfirm}
            className="flex-1 py-3 rounded-[14px] font-bold text-sm"
            style={{ background: "var(--coral)", color: "#241310" }}>Delete</motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Main Screen ────────────────────────────────────────────────────────────────
export function TransactionsScreen() {
  const navigate = useNavigate();
  const { getCatById, getSubById } = useCategoryContext();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [period, setPeriod] = useState<PeriodTab>("Daily");
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth()); // 0-indexed
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [selectedDay, setSelectedDay] = useState<number | null>(new Date().getDate());
  const [actionTx, setActionTx] = useState<Transaction | null>(null);
  const [deleteTx, setDeleteTx] = useState<Transaction | null>(null);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [loadError,setLoadError]=useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [filters, setFilters] = useState<TxFilters>(DEFAULT_FILTERS);
  const [weekStart,setWeekStart] = useState(0);
  useEffect(() => { settingsAPI.getAll().then(data => { const day=Number(data?.startDayOfWeek); if ([0,1,6].includes(day)) setWeekStart(day); }).catch(()=>{}); }, []);

  // Load transactions from real API
  const loadTransactions = async () => {
    setIsLoading(true);setLoadError(false);
    try {
      const txData = await transactionsAPI.getAll();
      
      const mapped = txData.map((t: any) => {
        const localCatName = t.category_id ? getCatById(t.category_id)?.name : undefined;
        return {
        id: t.id,
        icon: ShoppingBag,
        name: t.note || (t.investment_direction==="in"?"Investment contribution":t.investment_direction==="out"?"Investment withdrawal":localCatName || t.category_name || "Transaction"),
        note: t.note || "",
        account: t.type === "transfer"
          ? `${t.account_name || "Account"} ➔ ${t.to_account_name || "Account"}`
          : (t.account_name || "Account"),
        accountNames: [t.account_name, t.to_account_name].filter(Boolean),
        paymentMethod: paymentMethodLabel(t.payment_method),
        amount: parseFloat(t.amount),
        date: localDateKey(t.date || ""),
        dateLabel: new Date(t.date).toLocaleDateString(),
        category: t.loan_event==="disbursement"?"Loan proceeds":t.loan_event==="principal"?"Loan principal":t.loan_event==="interest"?"Loan interest":t.loan_event==="fee"?"Loan fees":t.investment_direction==="in"?"Investment contribution":t.investment_direction==="out"?"Investment withdrawal":localCatName || t.category_name || "Uncategorized",
        subcategory: undefined,
        category_id: t.category_id,
        subcategory_id: t.subcategoryId || t.subcategory_id,
        type: t.type,
        recurring: !!(t.is_recurring || t.repeat_group_id),
        original: t
      };});
      setTransactions(mapped);
    } catch (err) {
      setLoadError(true);
      console.error(err);
      toast.error("Failed to load transactions");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadTransactions();
  }, [currentYear]);

  const toggleGroup = useCallback((key: string) => {
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }, []);

  // ─── Period label ───────────────────────────────────────────────
  const periodLabel = useMemo(() => {
    if (period === "Total") return "All Time";
    if (period === "Monthly") return currentYear.toString();
    return `${MONTHS[currentMonth]} ${currentYear}`;
  }, [period, currentMonth, currentYear]);

  // ─── Filter sheet data ─────────────────────────────────────────
  // Options come from every loaded transaction, so a chip never disappears
  // just because the current period has no matching rows.
  const accountOptions = useMemo(() => {
    const names = new Set<string>();
    transactions.forEach(t => t.accountNames.forEach(n => names.add(n)));
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [transactions]);

  const categoryOptions = useMemo(() => {
    const map = new Map<string, string>();
    transactions.forEach(t => {
      const key = categoryKey(t);
      if (!map.has(key)) map.set(key, key==="investment-allocations"?"Investment":(t.category_id ? getCatById(t.category_id)?.name : undefined) || t.category);
    });
    return Array.from(map, ([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label));
  }, [transactions, getCatById]);

  const activeFilterCount = countActiveFilters(filters);

  const visibleTxs = useMemo(
    () => (activeFilterCount === 0 ? transactions : transactions.filter(t => matchesFilters(t, filters))),
    [transactions, filters, activeFilterCount],
  );

  // ─── Filter transactions by current period ─────────────────────
  const filtered = useMemo(() => {
    if (period === "Total") {
      return visibleTxs;
    }
    if (period === "Monthly") {
      return visibleTxs.filter(t => {
        if (!t.date) return false;
        return parseLocalDateKey(t.date).getFullYear() === currentYear;
      });
    }
    // Daily, Calendar, Note: filter by current month/year
    return visibleTxs.filter(t => {
      if (!t.date) return false;
      const d = parseLocalDateKey(t.date);
      const inMonth = d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      if (period === "Note") {
        return inMonth && t.note && t.note.trim() !== "";
      }
      return inMonth;
    });
  }, [visibleTxs, period, currentMonth, currentYear]);

  const summary = useMemo(() => calcSummary(filtered), [filtered]);

  // ─── Navigation handlers ───────────────────────────────────────
  const shiftPeriod = (dir: 1 | -1) => {
    if (period === "Total") {
      // no shift for total
    } else if (period === "Monthly") {
      setCurrentYear(y => y + dir);
    } else {
      // Daily / Calendar / Note
      let m = currentMonth + dir;
      let y = currentYear;
      if (m > 11) { m = 0; y++; }
      if (m < 0) { m = 11; y--; }
      setCurrentMonth(m);
      setCurrentYear(y);
    }
  };

  const handlePeriodChange = (tab: PeriodTab) => {
    setPeriod(tab);
    if (tab === "Calendar") {
      setSelectedDay(new Date().getDate());
    }
  };

  const handleDelete = async (tx: Transaction) => {
    try {
      await transactionsAPI.delete(tx.id.toString());
      setTransactions(prev => prev.filter(t => t.id !== tx.id));
      setDeleteTx(null); setActionTx(null);
      toast.success("Transaction deleted",{duration:15000,action:{label:"Undo",onClick:async()=>{try{await transactionsAPI.undo(tx.id.toString());await loadTransactions();toast.success("Transaction restored");}catch(e:any){toast.error(e.message);}}}});
    } catch (err) {
      toast.error("Failed to delete transaction");
    }
  };

  const dateGroups = useMemo(() => groupByDate(filtered), [filtered]);
  const monthGroups = useMemo(() => groupByMonth(filtered), [filtered]);

  // Days in current month for inline calendar
  const daysInMonth = useMemo(() => new Date(currentYear, currentMonth + 1, 0).getDate(), [currentYear, currentMonth]);
  const firstDayOfWeek = useMemo(() => (new Date(currentYear, currentMonth, 1).getDay()-weekStart+7)%7, [currentYear, currentMonth, weekStart]);

  const getTransactionsForDay = useCallback((day: number) => {
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return visibleTxs.filter(t => t.date === dateStr);
  }, [visibleTxs, currentMonth, currentYear]);

  const dayStats = useMemo(() => {
    return Array.from({ length: daysInMonth }, (_, i) => {
      const day = i + 1;
      const dayTxs = getTransactionsForDay(day);
      return { day, ...calcSummary(dayTxs), transactions: dayTxs };
    });
  }, [daysInMonth, getTransactionsForDay]);

  const selectedDayData = useMemo(() => {
    if (selectedDay === null) return null;
    const activeDay = Math.min(selectedDay, daysInMonth);
    return dayStats.find(d => d.day === activeDay) || null;
  }, [dayStats, selectedDay, daysInMonth]);

  return (
    <div className="pb-24 relative" style={{ background: "var(--bg-deep)", minHeight: "100vh" }}>
      {/* Top ambient glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-80 h-32 pointer-events-none"
        style={{ background: "radial-gradient(ellipse at 50% 0%,rgba(212,162,76,0.11) 0%,transparent 70%)" }} />

      {/* ─── Period Navigation ──────────────────────────────────────── */}
      <div className="sticky top-[57px] z-30 backdrop-blur-xl border-b border-[var(--divider)]" style={{ background: "rgba(16,23,26,0.95)" }}>
        <div className="flex items-center justify-between px-4 py-3">
          {/* Left section: Month navigation */}
          <div className="flex items-center gap-1.5">
            <motion.button whileTap={{ scale: 0.85 }}
              onClick={() => shiftPeriod(-1)}
              disabled={period === "Total"}
              className={`p-1 transition-colors ${period === "Total" ? "opacity-30 cursor-not-allowed" : ""}`}
              style={{ color: "var(--ink-muted)" }}>
              <ChevronLeft className="w-5 h-5" strokeWidth={1.75} />
            </motion.button>
            <span className="font-semibold text-[15px] min-w-[70px] text-center" style={{ color: "var(--ink)" }}>{periodLabel}</span>
            <motion.button whileTap={{ scale: 0.85 }}
              onClick={() => shiftPeriod(1)}
              disabled={period === "Total"}
              className={`p-1 transition-colors ${period === "Total" ? "opacity-30 cursor-not-allowed" : ""}`}
              style={{ color: "var(--ink-muted)" }}>
              <ChevronRight className="w-5 h-5" strokeWidth={1.75} />
            </motion.button>
          </div>

          {/* Right section: Action Icons */}
          <div className="flex items-center gap-4" style={{ color: "var(--ink-muted)" }}>
            <motion.button whileTap={{ scale: 0.85 }} className="transition-colors">
              <Search className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </motion.button>
            <motion.button whileTap={{ scale: 0.85 }} onClick={() => setShowFilter(true)}
              aria-label="Filter transactions"
              className="relative transition-colors"
              style={activeFilterCount > 0 ? { color: "var(--gold)" } : undefined}>
              <SlidersHorizontal className="w-[18px] h-[18px]" strokeWidth={1.75} />
              {activeFilterCount > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[14px] h-[14px] px-[3px] rounded-full text-[9px] font-bold leading-[14px] text-center"
                  style={{ background: "var(--gold)", color: "#241B0A" }}>
                  {activeFilterCount}
                </span>
              )}
            </motion.button>
          </div>
        </div>

        {/* Period Tabs — labels are spaced evenly edge-to-edge (equal gaps between
            words, not equal-width cells) so "Calendar"/"Monthly" don't crowd each other */}
        <div className="flex items-stretch justify-between px-4">
          {(["Daily", "Calendar", "Monthly", "Total", "Note"] as PeriodTab[]).map(tab => {
            const isSel = period === tab;
            return (
              <motion.button key={tab} whileTap={{ scale: 0.93 }}
                onClick={() => handlePeriodChange(tab)}
                className="px-1 py-2.5 text-[13px] font-semibold transition-colors relative whitespace-nowrap"
                style={{
                  color: isSel ? "var(--ink)" : "var(--ink-faint)",
                }}>
                {tab}
                {isSel && (
                  <motion.div layoutId="tabUnderline" className="absolute bottom-0 left-0 right-0 h-[3px]" style={{ background: "var(--gold)" }} />
                )}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* ─── Summary Strip ──────────────────────────────────────────── */}
      <div className="px-4 py-3">
        <div className="rounded-[18px] px-2.5 py-3 sm:px-4" style={{ background: "var(--surface)", border: "1px solid var(--divider)" }}>
          {isLoading?<FinlySkeleton className="h-10 w-full" label="Loading ledger totals"/>:loadError?<p role="alert" className="text-xs text-[var(--ink-muted)]">Ledger totals could not be loaded. <button type="button" onClick={loadTransactions} className="underline">Retry</button></p>:<LedgerMetrics summary={summary}/>}
        </div>
      </div>

      {/* ─── Transaction List ───────────────────────────────────────── */}
      <div className="px-4 relative z-10">
        {isLoading ? <LoadingRows label="Loading transactions" count={5}/> : filtered.length === 0 && period !== "Calendar" ? (
          <div className="flex flex-col items-center py-20">
            <div className="w-16 h-16 rounded-[14px] flex items-center justify-center mb-4"
              style={{ background: "var(--surface-raised)", border: "1.5px dashed var(--divider)" }}>
              <FileText className="w-7 h-7" strokeWidth={1.75} style={{ color: "var(--ink-faint)" }} />
            </div>
            {activeFilterCount > 0 ? (
              <>
                <p className="font-semibold text-sm" style={{ color: "var(--ink-muted)" }}>No matching transactions</p>
                <p className="mt-1 text-xs" style={{ color: "var(--ink-faint)" }}>Try a different period or adjust your filters</p>
                <motion.button whileTap={{ scale: 0.95 }} onClick={() => setFilters(DEFAULT_FILTERS)}
                  className="mt-4 px-4 py-2 rounded-full text-[13px] font-semibold"
                  style={{ background: "var(--surface-raised)", border: "1px solid var(--gold)", color: "var(--gold)" }}>
                  Clear filters
                </motion.button>
              </>
            ) : (
              <>
                <p className="font-semibold text-sm" style={{ color: "var(--ink-muted)" }}>No transactions</p>
                <p className="mt-1 text-xs" style={{ color: "var(--ink-faint)" }}>Tap + to add your first transaction</p>
              </>
            )}
          </div>
        ) : period === "Daily" || period === "Note" ? (
          /* ── Daily / Note View ──────────────────────────── */
          dateGroups.map((group) => {
            const isOpen = expandedGroups.has(group.dateKey);
            return (
              <div key={group.dateKey} className="border-b border-[var(--divider)] pb-1">
                <motion.button
                  className="w-full pt-3 pb-3 cursor-pointer active:bg-ink/[0.02] rounded-[14px] transition-colors text-left space-y-2"
                  onClick={() => toggleGroup(group.dateKey)}
                  aria-expanded={isOpen}
                  whileTap={{ scale: 0.99 }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xl font-bold text-[var(--ink)]">{group.dayNum}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase leading-none text-[var(--ink-muted)] bg-[var(--surface-raised)]">{group.dayName}</span>
                      <span className="text-[11px] text-[var(--ink-faint)]">{group.monthYear}</span>
                    </div>
                    <motion.div animate={{rotate:isOpen?180:0}} className="shrink-0">
                      <ChevronDown className="w-3.5 h-3.5 text-[var(--ink-muted)]" strokeWidth={1.75}/>
                    </motion.div>
                  </div>
                  <LedgerMetrics summary={group} compact/>
                </motion.button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="border-l border-[var(--divider)] ml-1 pl-1.5">
                        {groupedPayments(group.transactions).map(tx => (
                          <TransactionRow key={tx.id} transaction={tx} onLongPress={setActionTx} />
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })
        ) : period === "Calendar" ? (
          /* ── Calendar View ───────────────────────────────── */
          <div className="space-y-4 pt-4">
            {/* Calendar Grid Container */}
            <div className="rounded-[18px] p-4" style={{ background: "var(--surface)", border: "1px solid var(--divider)" }}>
              {/* Weekday Headers */}
              <div className="grid grid-cols-7 gap-2 mb-3">
                {[...DAYS.slice(weekStart), ...DAYS.slice(0,weekStart)].map((day) => (
                  <div key={day} className="text-center text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-faint)" }}>
                    {day}
                  </div>
                ))}
              </div>

              {/* Days Grid */}
              <div className="grid grid-cols-7 gap-2">
                {/* Empty cells before first day */}
                {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                  <div key={`empty-${i}`} />
                ))}

                {/* Days */}
                {dayStats.map((stat) => {
                  const hasIncome = stat.income > 0;
                  const hasExpense = stat.expense > 0;
                  const hasInvestment = stat.transactions.some(isLedgerInvestment);
                  const isSelected = selectedDay !== null && Math.min(selectedDay, daysInMonth) === stat.day;

                  return (
                    <button
                      key={stat.day}
                      onClick={() => setSelectedDay(stat.day)}
                      className="relative aspect-square rounded-[14px] flex flex-col items-center justify-center transition-colors"
                      style={isSelected
                        ? { background: "var(--gold)", color: "#241B0A" }
                        : { background: "var(--surface-raised)", color: "var(--ink-muted)" }}
                    >
                      <span className="text-sm font-semibold">{stat.day}</span>
                      <div className="flex gap-1 mt-1.5">
                        {hasIncome && (
                          <div className="w-1 h-1 rounded-full" style={{ background: isSelected ? "#241B0A" : "var(--income)" }} />
                        )}
                        {hasExpense && (
                          <div className="w-1 h-1 rounded-full" style={{ background: isSelected ? "#241B0A" : "var(--expense)" }} />
                        )}
                        {hasInvestment && (
                          <div className="w-1 h-1 rounded-full" style={{ background: isSelected ? "#241B0A" : "var(--savings)" }} />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Day Details */}
            {selectedDay !== null && (
              <div>
                <h3 className="text-sm font-bold mb-3 uppercase tracking-wider" style={{ color: "var(--ink-faint)" }}>
                  Transactions on {MONTHS[currentMonth]} {Math.min(selectedDay, daysInMonth)}, {currentYear}
                </h3>

                {!selectedDayData || selectedDayData.transactions.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 text-center rounded-[18px]" style={{ background: "var(--surface)", border: "1px solid var(--divider)" }}>
                    <Inbox className="w-6 h-6 mb-1.5" strokeWidth={1.75} style={{ color: "var(--ink-faint)" }} />
                    <p className="text-xs" style={{ color: "var(--ink-faint)" }}>No transactions on this day</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="rounded-xl bg-[var(--surface)] p-2"><LedgerMetrics summary={selectedDayData} compact/></div>
                    {groupedPayments(selectedDayData.transactions).map(tx => (
                      <TransactionRow key={tx.id} transaction={tx} onLongPress={setActionTx} />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* ── Monthly / Total View ────────────────────────────────── */
          <div className="pt-4">
            {monthGroups.map((group) => {
              const aKey = `a-${group.key}`;
              const isOpen = expandedGroups.has(aKey);
              return (
                <div key={group.key} className="mb-3 border-b border-[var(--divider)] pb-2">
                  <motion.button
                    className="w-full rounded-[14px] px-2.5 py-3 cursor-pointer active:bg-ink/[0.06] transition-colors space-y-2"
                    style={{ background: "var(--surface)", border: "1px solid var(--divider)" }}
                    onClick={() => toggleGroup(aKey)}
                    aria-expanded={isOpen}
                    whileTap={{ scale: 0.99 }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[var(--ink)]">{group.monthLabel} {group.year}</p>
                      <motion.div animate={{rotate:isOpen?180:0}} className="shrink-0">
                        <ChevronDown className="w-3.5 h-3.5 text-[var(--ink-muted)]" strokeWidth={1.75}/>
                      </motion.div>
                    </div>
                    <LedgerMetrics summary={group} compact/>
                  </motion.button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="border-l border-[var(--divider)] ml-1 pl-1.5 mt-1">
                          {groupedPayments(group.transactions).map(tx => (
                            <TransactionRow key={tx.id} transaction={tx} onLongPress={setActionTx} />
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ─── Modals ─────────────────────────────────────────────────── */}
      <AnimatePresence>
        {showFilter && (
          <FilterSheet key="filter" filters={filters} onChange={setFilters}
            accounts={accountOptions} categories={categoryOptions}
            resultCount={filtered.length} onClose={() => setShowFilter(false)} />
        )}
        {actionTx && !deleteTx && (
          <ActionSheet transaction={actionTx}
            onDelete={() => setDeleteTx(actionTx)}
            onEdit={() => { setActionTx(null); if(actionTx.original?.loan_event)navigate("/dashboard/accounts",{state:{loanAction:"repay",loanId:actionTx.original.loan_account_id,loanPaymentRequest:actionTx.original.loan_payment_group}});else navigate(`/dashboard/edit-transaction/${actionTx.id}`); }}
            onClose={() => setActionTx(null)} />
        )}
        {deleteTx && (
          <DeleteModal transaction={deleteTx}
            onConfirm={() => handleDelete(deleteTx)}
            onClose={() => { setDeleteTx(null); setActionTx(null); }} />
        )}
      </AnimatePresence>
    </div>
  );
}


