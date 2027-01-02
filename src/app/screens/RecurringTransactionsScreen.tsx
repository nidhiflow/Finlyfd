import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useNavigate } from "react-router";
import {
  ArrowLeft, Repeat, Plus, Edit2, Pause, Play, Trash2, Filter,
  ChevronDown, Calendar, TrendingUp, AlertCircle, CheckCircle2,
  Landmark, Briefcase, CreditCard, Wallet, Coins, ArrowRightLeft, HandCoins
} from "lucide-react";
import { useCategoryContext } from "../context/CategoryContext";
import { transactionsAPI } from "../services/api";
import { toast } from "sonner";
import { PremiumFeatureGate } from "../components/PremiumFeatureGate";

// Types
interface RecurringTransaction {
  id: string;
  type: "expense" | "income" | "transfer";
  amount: number;
  categoryId: string | null;
  subcategoryId: string | null;
  accountId: string;
  accountName: string;
  toAccountName: string | null;
  toAccountId: string | null;
  note: string;
  title: string | null;
  frequency: string;
  interval?: number;
  startDate: string;
  nextDueDate: string | null;
  endType: string;
  endDate: string | null;
  endCount: number | null;
  occurrenceCount: number;
  status: "active" | "paused" | "completed" | "expired";
  createdAt: string;
}

const ACCOUNTS = [
  { id:"a1", name:"HDFC Savings",      icon: Landmark, color:"#4895EF" },
  { id:"a2", name:"SBI Salary A/C",   icon: Briefcase, color:"#22C55E" },
  { id:"a3", name:"ICICI Credit Card",icon: CreditCard, color:"#F72585" },
  { id:"a4", name:"Cash Wallet",      icon: Wallet, color:"#FFB703" },
];

const MONTHS_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export function RecurringTransactionsScreen() {
  const navigate = useNavigate();
  const { getCatById } = useCategoryContext();
  const [recurring, setRecurring] = useState<RecurringTransaction[]>([]);
  const [filterType, setFilterType] = useState<"all" | "expense" | "income" | "transfer">("all");
  const [filterStatus, setFilterStatus] = useState<"all" | "active" | "paused" | "completed">("all");
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    loadRecurring();
  }, []);

  const loadRecurring = async () => {
    try {
      const data = await transactionsAPI.getRecurring();
      setRecurring(data.map((t: any) => ({
        id: t.id,
        type: t.type === "savings" ? "expense" : t.type,
        amount: parseFloat(t.amount),
        categoryId: t.category_id,
        subcategoryId: t.subcategory_id || null,
        accountId: t.account_id,
        toAccountId: t.to_account_id || null,
        accountName: t.account_name || "Unknown account",
        toAccountName: t.to_account_name || null,
        note: t.note || "",
        title: t.title || null,
        frequency: t.repeat_frequency || "monthly",
        interval: t.repeat_interval || 1,
        startDate: t.date,
        nextDueDate: t.next_due_date || null,
        endType: t.repeat_end_type === "date" ? "on_date" : t.repeat_end_type || "never",
        endDate: t.repeat_end_date || null,
        endCount: t.repeat_occurrences_total || null,
        occurrenceCount: t.repeat_occurrences_current || 0,
        status: t.status || "active",
        createdAt: t.date,
      })));
    } catch (error) {
      console.error("Failed to load recurring transactions:", error);
      toast.error("Could not load recurring schedules.");
    }
  };

  const rToFreq = (months: number) => {
    if (months === 1) return "monthly";
    if (months === 3) return "quarterly";
    if (months === 6) return "half-yearly";
    if (months === 12) return "yearly";
    return "monthly";
  };

  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const handleTogglePause = async (id: string) => {
    const rec = recurring.find(r => r.id === id);
    if (!rec || !["active", "paused"].includes(rec.status) || busyIds.has(id)) return;
    setBusyIds(prev => new Set(prev).add(id));
    try {
      await transactionsAPI.setRecurringStatus(id, rec.status === "active" ? "paused" : "active");
      await loadRecurring();
      toast.success("Schedule updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update schedule");
    } finally { setBusyIds(prev => { const next = new Set(prev); next.delete(id); return next; }); }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Stop future occurrences? Previously posted transactions will remain in the ledger.")) return;
    try {
      await transactionsAPI.stopRecurring(id);
      setRecurring(prev => prev.filter(r => r.id !== id));
      toast.success("Recurring schedule stopped");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Failed to stop schedule"); }
  };

  // The backend scheduler is the sole source of truth. Never recalculate dates in a loop on the UI.
  const getNextOccurrence = (rec: RecurringTransaction) => {
    if (!rec.nextDueDate) return null;
    const date = new Date(rec.nextDueDate);
    return Number.isFinite(date.getTime()) ? date : null;
  };

  const formatFrequency = (freq: string, interval: number = 1) => {
    if (interval > 1) return `Every ${interval} ${freq.replace('ly', '')}s`;
    if (freq === 'half-yearly') return 'Half-Yearly';
    if (freq === 'quarterly') return 'Quarterly';
    if (freq === 'days') return 'Daily';
    if (freq === 'weeks') return 'Weekly';
    if (freq === 'months') return 'Monthly';
    if (freq === 'years') return 'Yearly';
    return freq.charAt(0).toUpperCase() + freq.slice(1);
  };

  const getRepeatText = (rec: RecurringTransaction) => {
    const start = new Date(rec.startDate);
    const day = start.getDate();
    const dayOfWeek = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][start.getDay()];
    const int = rec.interval || 1;

    if (rec.frequency === 'daily' || rec.frequency === 'days') return int > 1 ? `Every ${int} days` : 'Every day';
    if (rec.frequency === 'weekly' || rec.frequency === 'weeks') return int > 1 ? `Every ${int} weeks on ${dayOfWeek}` : `Every ${dayOfWeek}`;
    if (rec.frequency === 'monthly' || rec.frequency === 'months') return int > 1 ? `Every ${int} months on ${day}${day === 1 ? 'st' : day === 2 ? 'nd' : day === 3 ? 'rd' : 'th'}` : `${day}${day === 1 ? 'st' : day === 2 ? 'nd' : day === 3 ? 'rd' : 'th'} of every month`;
    if (rec.frequency === 'quarterly') return `${day}${day === 1 ? 'st' : day === 2 ? 'nd' : day === 3 ? 'rd' : 'th'} every 3 months`;
    if (rec.frequency === 'half-yearly') return `${day}${day === 1 ? 'st' : day === 2 ? 'nd' : day === 3 ? 'rd' : 'th'} every 6 months`;
    if (rec.frequency === 'yearly' || rec.frequency === 'years') return int > 1 ? `Every ${int} years on ${day} ${MONTHS_SHORT[start.getMonth()]}` : `${day} ${MONTHS_SHORT[start.getMonth()]} every year`;
    return 'Custom schedule';
  };

  const getEndText = (rec: RecurringTransaction) => {
    if (rec.endType === 'never') return 'No end date';
    if (rec.endType === 'on_date' && rec.endDate) {
      const end = new Date(rec.endDate);
      return `Until ${MONTHS_SHORT[end.getMonth()]} ${end.getFullYear()}`;
    }
    if (rec.endType === 'after_n') {
      return `${rec.occurrenceCount + 1}/${rec.endCount} times`;
    }
    return '';
  };



  const filtered = recurring.filter(r => {
    if (filterType !== "all" && r.type !== filterType) return false;
    if (filterStatus !== "all" && r.status !== filterStatus) return false;
    return true;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active": return "#22C55E";
      case "paused": return "#FFB703";
      case "completed": return "#9CA3AF";
      case "expired": return "#EF4444";
      default: return "#9CA3AF";
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "income": return "#22C55E";
      case "savings": return "#F97316";
      case "expense": return "#EF4444";
      case "transfer": return "#D4A24C";
      default: return "#D4A24C";
    }
  };

  return (
    <PremiumFeatureGate
      featureName="Recurring Transactions"
      requiredTier="Premium"
      benefits={[
        "Automate your daily, weekly, or monthly expenses",
        "Auto-generate transaction logs on schedule",
        "Detailed recurring forecasts & calendars",
        "Manage active repeat schedules in one place"
      ]}
    >
      <div className="relative pb-24" style={{background:"var(--bg-deep)", minHeight:"100vh"}}>
        {/* Top glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-72 h-28 pointer-events-none"
          style={{background:"radial-gradient(ellipse at 50% 0%,rgba(212,162,76,0.12) 0%,transparent 70%)"}} />

        <div className="relative z-10">
          {/* Header */}
          <div className="flex items-center justify-between px-4 pt-4 pb-3">
            <motion.button whileTap={{scale:0.88}} onClick={() => navigate(-1)}
              className="w-9 h-9 rounded-2xl flex items-center justify-center"
              style={{background:"var(--divider)", border:"1px solid var(--divider)"}}>
              <ArrowLeft className="w-5 h-5 text-ink/70" />
            </motion.button>
            <p className="text-ink font-bold" style={{fontSize:17}}>Recurring Transactions</p>
            <motion.button whileTap={{scale:0.88}} aria-label="Filter recurring transactions" onClick={() => setShowFilters(v => !v)}
              className="w-9 h-9 rounded-2xl flex items-center justify-center"
              style={{
                background: showFilters ? "rgba(212,162,76,0.22)" : "var(--divider)",
                border: `1px solid ${showFilters ? "rgba(212,162,76,0.4)" : "var(--divider)"}`,
              }}>
              <Filter className="w-4.5 h-4.5" style={{color: showFilters ? "#D4A24C" : "color-mix(in srgb, var(--ink) 55%, transparent)"}} />
            </motion.button>
          </div>

          <div className="px-4 mb-3">
            <button type="button" onClick={() => navigate("/dashboard/add-transaction",{state:{createRecurring:true}})}
              className="w-full flex items-center justify-center gap-2 min-h-11 rounded-xl bg-[var(--gold)] text-[#241B0A] font-semibold text-sm">
              <Plus className="w-4 h-4"/> Add recurring transaction
            </button>
          </div>
          {/* Stats */}
          <div className="px-4 mb-4">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl px-3 py-3 relative overflow-hidden"
                style={{background:"linear-gradient(135deg,rgba(34,197,94,0.14),rgba(34,197,94,0.06))", border:"1px solid rgba(34,197,94,0.25)"}}>
                <p style={{fontSize:10, fontWeight:700, color:"color-mix(in srgb, var(--ink) 38%, transparent)", letterSpacing:"0.6px"}}>ACTIVE</p>
                <p className="font-bold mt-0.5" style={{fontSize:18, color:"#4ADE80"}}>
                  {recurring.filter(r => r.status === "active").length}
                </p>
              </div>
              <div className="rounded-2xl px-3 py-3 relative overflow-hidden"
                style={{background:"linear-gradient(135deg,rgba(255,183,3,0.14),rgba(255,183,3,0.06))", border:"1px solid rgba(255,183,3,0.25)"}}>
                <p style={{fontSize:10, fontWeight:700, color:"color-mix(in srgb, var(--ink) 38%, transparent)", letterSpacing:"0.6px"}}>PAUSED</p>
                <p className="font-bold mt-0.5" style={{fontSize:18, color:"#FFB703"}}>
                  {recurring.filter(r => r.status === "paused").length}
                </p>
              </div>
              <div className="rounded-2xl px-3 py-3 relative overflow-hidden"
                style={{background:"linear-gradient(135deg,rgba(212,162,76,0.14),rgba(212,162,76,0.06))", border:"1px solid rgba(212,162,76,0.25)"}}>
                <p style={{fontSize:10, fontWeight:700, color:"color-mix(in srgb, var(--ink) 38%, transparent)", letterSpacing:"0.6px"}}>TOTAL</p>
                <p className="font-bold mt-0.5" style={{fontSize:18, color:"#D4A24C"}}>
                  {recurring.length}
                </p>
              </div>
            </div>
          </div>

          {/* Filters */}
          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{opacity:0, height:0}} animate={{opacity:1, height:"auto"}}
                exit={{opacity:0, height:0}} transition={{duration:0.2}}
                className="px-4 mb-4 overflow-hidden">
                <div className="p-4 rounded-2xl" style={{background:"color-mix(in srgb, var(--ink) 4%, transparent)", border:"1px solid var(--divider)"}}>
                  <p className="text-ink/45 mb-2" style={{fontSize:11, fontWeight:700}}>TYPE</p>
                  <div className="grid grid-cols-4 gap-2 mb-3">
                    {(["all","expense","income","transfer"] as const).map(type => (
                      <motion.button key={type} whileTap={{scale:0.92}}
                        onClick={() => setFilterType(type)}
                        className="py-2 rounded-xl capitalize"
                        style={{
                          background: filterType === type ? "rgba(212,162,76,0.25)" : "color-mix(in srgb, var(--ink) 6%, transparent)",
                          border: filterType === type ? "1px solid rgba(212,162,76,0.5)" : "1px solid transparent",
                          fontSize:11, fontWeight:700,
                          color: filterType === type ? "#D4A24C" : "color-mix(in srgb, var(--ink) 45%, transparent)",
                        }}>
                        {type}
                      </motion.button>
                    ))}
                  </div>
                  <p className="text-ink/45 mb-2" style={{fontSize:11, fontWeight:700}}>STATUS</p>
                  <div className="grid grid-cols-4 gap-2">
                    {(["all","active","paused","completed"] as const).map(status => (
                      <motion.button key={status} whileTap={{scale:0.92}}
                        onClick={() => setFilterStatus(status)}
                        className="py-2 rounded-xl capitalize"
                        style={{
                          background: filterStatus === status ? "rgba(212,162,76,0.25)" : "color-mix(in srgb, var(--ink) 6%, transparent)",
                          border: filterStatus === status ? "1px solid rgba(212,162,76,0.5)" : "1px solid transparent",
                          fontSize:11, fontWeight:700,
                          color: filterStatus === status ? "#D4A24C" : "color-mix(in srgb, var(--ink) 45%, transparent)",
                        }}>
                        {status}
                      </motion.button>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* List */}
          <div className="px-4">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3">
                <div className="w-20 h-20 rounded-3xl flex items-center justify-center"
                  style={{background:"rgba(212,162,76,0.1)", border:"1px solid rgba(212,162,76,0.2)"}}>
                  <Repeat className="w-10 h-10" style={{color: "#D4A24C"}} />
                </div>
                <p className="text-ink font-bold" style={{fontSize:16}}>No recurring transactions</p>
                <p className="text-ink/45 text-center" style={{fontSize:13}}>
                  {recurring.length === 0 ? "Add an income, expense or transfer to automate future entries." : "No schedules match these filters."}
                </p>
              </div>
            ) : (
              <AnimatePresence mode="popLayout">
                {filtered.map((rec, i) => {
                  const cat = rec.categoryId ? getCatById(rec.categoryId) : null;

                  const nextOccurrence = rec.status === "active" ? getNextOccurrence(rec) : null;
                  const statusColor = getStatusColor(rec.status);
                  const typeColor = getTypeColor(rec.type);

                  return (
                    <motion.div key={rec.id}
                      layout
                      initial={{opacity:0, y:10}} animate={{opacity:1, y:0}}
                      exit={{opacity:0, y:-5}} transition={{delay: i * 0.03, duration:0.2}}
                      className="mb-3 rounded-2xl overflow-hidden"
                      style={{
                        background:`linear-gradient(135deg,${typeColor}08 0%,color-mix(in srgb, var(--ink) 2%, transparent) 100%)`,
                        border:`1px solid ${typeColor}20`,
                      }}>
                      <div className="p-4">
                        {/* Header */}
                        <div className="flex items-start gap-3 mb-3">
                          <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0"
                            style={{background:`${cat?.color || typeColor}18`, border:`1px solid ${cat?.color || typeColor}30`}}>
                            {(() => {
                              if (cat?.icon) {
                                const CatIcon = cat.icon;
                                return <CatIcon className="w-6 h-6 text-ink/80" style={{ color: cat.color }} />;
                              }
                              if (cat?.emoji) return <span className="text-xl">{cat.emoji}</span>;
                              
                              const FallbackIcon = rec.type === "income" ? HandCoins : rec.type === "transfer" ? ArrowRightLeft : Coins;
                              return <FallbackIcon className="w-6 h-6 text-ink/80" />;
                            })()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-ink font-bold truncate" style={{fontSize:14}}>
                              {rec.title || cat?.name || "Transaction"}
                            </p>
                            <p className="text-ink/55" style={{fontSize:11}}>{rec.note || "Recurring Transaction"}</p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <p className="font-bold" style={{fontSize:16, color:typeColor}}>
                              ₹{rec.amount.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                            </p>
                            <div className="flex items-center gap-1 justify-end mt-0.5">
                              <div className="w-2 h-2 rounded-full" style={{background:statusColor}} />
                              <span style={{fontSize:10, color:statusColor, fontWeight:600, textTransform:"capitalize"}}>
                                {rec.status}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Details */}
                        <div className="space-y-2 mb-3">
                          <div className="flex items-center gap-2">
                            <Repeat className="w-3.5 h-3.5 text-ink/35" />
                            <span className="text-ink/65" style={{fontSize:12}}>
                              {formatFrequency(rec.frequency, rec.interval)} • {getRepeatText(rec)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Calendar className="w-3.5 h-3.5 text-ink/35" />
                            <span className="text-ink/65" style={{fontSize:12}}>
                              {getEndText(rec)}
                            </span>
                          </div>
                          {rec.accountName && (
                            <div className="flex items-center gap-2">
                              <Landmark className="w-3.5 h-3.5 text-ink/65" />
                              <span className="text-ink/65" style={{fontSize:12}}>
                                {rec.type === "income" ? "To" : "From"} {rec.accountName}{rec.toAccountName ? ` → ${rec.toAccountName}` : ""}
                              </span>
                            </div>
                          )}
                          {nextOccurrence && (
                            <div className="flex items-center gap-2">
                              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                              <span className="text-emerald-400" style={{fontSize:12, fontWeight:600}}>
                                Next: {MONTHS_SHORT[nextOccurrence.getMonth()]} {nextOccurrence.getDate()}, {nextOccurrence.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2">
                          <motion.button whileTap={{scale:0.95}}
                            onClick={() => handleTogglePause(rec.id)}
                            disabled={busyIds.has(rec.id) || !["active", "paused"].includes(rec.status)}
                            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl"
                            style={{background:"rgba(255,183,3,0.12)", border:"1px solid rgba(255,183,3,0.25)"}}>
                            {rec.status === "active" ? (
                              <Pause className="w-4 h-4 text-[#FFB703]" />
                            ) : (
                              <Play className="w-4 h-4 text-[#FFB703]" />
                            )}
                            <span className="text-[#FFB703]" style={{fontSize:12, fontWeight:700}}>
                              {rec.status === "active" ? "Pause" : "Resume"}
                            </span>
                          </motion.button>
                          <motion.button whileTap={{scale:0.95}}
                            onClick={() => handleDelete(rec.id)}
                            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl"
                            style={{background:"rgba(239,68,68,0.12)", border:"1px solid rgba(239,68,68,0.25)"}}>
                            <Trash2 className="w-4 h-4 text-rose-400" />
                          </motion.button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            )}
          </div>
        </div>
      </div>
    </PremiumFeatureGate>
  );
}




