import {useAccess} from "../context/AccessContext";
import { useState, useEffect, useRef } from "react";
import { savingsGoalsAPI, accountsAPI } from "../services/api";
import { motion, AnimatePresence } from "motion/react";
import {
  Plus, Target, Calendar, ArrowLeft, X, Check,
  Pause, Play, Trash2, Edit3, Archive, ChevronRight,
  TrendingUp, Award, Search, Filter, Home, Car, Laptop, Plane, Briefcase, GraduationCap, Heart, Book, Coffee, Shield, Sparkles
} from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router";

// ─── Types ──────────────────────────────────────────────────────────────────────
interface Goal {
  id: string;
  name: string;
  emoji: string;
  target: number;
  saved: number;
  targetDate: string;
  startDate: string;
  color: string;
  trackingMode: "Manual" | "Auto";
  type: "one-time" | "recurring" | "long-term";
  linkedAccount: string;
  linkedAccountName?: string;
  autoTrackingAvailable?: boolean;
  carryForward: boolean;
  notes: string;
  status: "active" | "paused" | "completed" | "archived";
  contributions: Contribution[];
}

interface Contribution {
  id: string;
  amount: number;
  date: string;
  note: string;
  fromAccount: string;
}

// ─── Initial Data ───────────────────────────────────────────────────────────────
const INITIAL_GOALS: Goal[] = [];

const GOAL_ICONS = [
  { id: "target", icon: Target },
  { id: "home", icon: Home },
  { id: "car", icon: Car },
  { id: "laptop", icon: Laptop },
  { id: "plane", icon: Plane },
  { id: "briefcase", icon: Briefcase },
  { id: "grad", icon: GraduationCap },
  { id: "heart", icon: Heart },
  { id: "book", icon: Book },
  { id: "coffee", icon: Coffee },
  { id: "shield", icon: Shield },
  { id: "award", icon: Award },
];
const getIcon = (id: string) => GOAL_ICONS.find(i => i.id === id)?.icon || Target;
type GoalAccount = { id: string; name: string };
const GOAL_COLORS = ["#D4A24C","#D4A24C","#22C55E","#FFA500","#F72585","#FFB703","#4895EF","#EF4444"];

// ─── Helpers ────────────────────────────────────────────────────────────────────
const fmtINR = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const pct = (saved: number, target: number) => target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;

// ─── Goal Form Modal ────────────────────────────────────────────────────────────
function GoalFormModal({ goal, accounts, onSave, onClose }: {
  goal?: Goal | null; accounts: GoalAccount[]; onSave: (g: Partial<Goal>) => Promise<boolean>; onClose: () => void;
}) {
  const [name, setName] = useState(goal?.name || "");
  const [iconId, setIconId] = useState(goal?.emoji || "target");
  const [target, setTarget] = useState(goal?.target?.toString() || "");
  const [saved, setSaved] = useState(goal?.saved?.toString() || "0");
  const [targetDate, setTargetDate] = useState(goal?.targetDate || "");
  const dateInputRef=useRef<HTMLInputElement>(null);
  const validTargetDate=/^\d{4}-\d{2}-\d{2}$/.test(targetDate)&&Number.isFinite(Date.parse(targetDate+"T00:00:00Z"))&&new Date(targetDate+"T00:00:00Z").toISOString().slice(0,10)===targetDate;
  const [type, setType] = useState<Goal["type"]>(goal?.type || "one-time");
  const [trackingMode, setTrackingMode] = useState<Goal["trackingMode"]>(goal?.trackingMode || "Manual");
  const [linkedAccount, setLinkedAccount] = useState(accounts.some(a=>a.id===goal?.linkedAccount) ? goal!.linkedAccount : "");
  const [carryForward, setCarryForward] = useState(goal?.carryForward ?? false);
  const [notes, setNotes] = useState(goal?.notes || "");
  const [color, setColor] = useState(goal?.color || GOAL_COLORS[0]);
  const [showIcons, setShowIcons] = useState(false);

  const [saving,setSaving] = useState(false);
  const handleSave = async () => {
    if (saving) return;
    if (!name.trim() || !Number.isFinite(Number(target)) || Number(target)<=0 || !Number.isFinite(Number(saved)) || Number(saved)<0 || (trackingMode==="Auto"&&!linkedAccount)) { toast.error("Enter a valid target, saved amount and linked account for automatic tracking"); return; }
    setSaving(true);
    try { await onSave({
      name: name.trim(), emoji: iconId, target: parseFloat(target), saved: parseFloat(saved || "0"),
      targetDate, type, trackingMode, linkedAccount, carryForward, notes, color,
      startDate: goal?.startDate || new Date().toISOString().slice(0,10),
    }); } finally { setSaving(false); }
  };

  const inputCls = "w-full bg-ink/5 border border-ink/10 rounded-xl px-4 py-3 text-ink placeholder:text-ink/30 focus:outline-none focus:border-[#D4A24C] transition-colors";
  const labelCls = "text-ink/60 text-xs mb-1.5 block";

  return (
    <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
      className="fixed inset-0 z-50 flex items-end" style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)" }} onClick={onClose}>
      <motion.div initial={{y:"100%"}} animate={{y:0}} exit={{y:"100%"}}
        transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }} onClick={e => e.stopPropagation()}
        className="w-full max-w-md mx-auto rounded-t-3xl border-t border-ink/10 p-5 max-h-[85vh] overflow-y-auto"
        style={{ background: "var(--bg-deep)" }}>
        <div className="flex justify-center mb-4"><div className="w-8 h-1 rounded-full bg-ink/15" /></div>
        <h2 className="text-ink font-bold text-lg mb-5">{goal ? "Edit Goal" : "Add New Goal"}</h2>

        <div className="space-y-4">
          {/* Icon + Name */}
          <div className="flex gap-3">
            <div className="relative">
              <button onClick={() => setShowIcons(!showIcons)}
                className="w-14 h-14 rounded-xl bg-ink/5 border border-ink/10 flex items-center justify-center hover:border-[#D4A24C] transition-colors">
                {(() => {
                  const Icon = GOAL_ICONS.find(i => i.id === iconId)?.icon;
                  return Icon ? <Icon className="w-7 h-7 text-ink/80" /> : <span className="text-2xl">{iconId}</span>;
                })()}
              </button>
              <AnimatePresence>
                {showIcons && (
                  <motion.div initial={{opacity:0, scale:0.9}} animate={{opacity:1, scale:1}} exit={{opacity:0, scale:0.9}}
                    className="absolute top-16 left-0 z-10 grid grid-cols-4 gap-1.5 p-3 rounded-xl border border-ink/10"
                    style={{ background: "#1A2238" }}>
                    {GOAL_ICONS.map(i => {
                      const Icon = i.icon;
                      return (
                        <button key={i.id} onClick={() => { setIconId(i.id); setShowIcons(false); }}
                          className="w-10 h-10 rounded-lg bg-ink/5 flex items-center justify-center hover:bg-ink/10 transition-colors">
                          <Icon className="w-5 h-5 text-ink/80" />
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div className="flex-1">
              <label htmlFor="goal-name" className={labelCls}>Goal Name</label>
              <input id="goal-name" className={inputCls} placeholder="e.g. Emergency Fund" value={name} onChange={e => setName(e.target.value)} style={{ fontSize: 14 }} />
            </div>
          </div>

          {/* Target + Saved */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="goal-target-amount" className={labelCls}>Target Amount</label>
              <input id="goal-target-amount" className={inputCls} placeholder="₹0" type="number" value={target} onChange={e => setTarget(e.target.value)} style={{ fontSize: 14 }} />
            </div>
            <div>
              <label className={labelCls}>Already Saved</label>
              <input className={inputCls} placeholder="₹0" type="number" value={saved} onChange={e => setSaved(e.target.value)} style={{ fontSize: 14 }} />
            </div>
          </div>

          {/* Color */}
          <div>
            <label className={labelCls}>Color</label>
            <div className="flex gap-2">
              {GOAL_COLORS.map(c => (
                <button key={c} onClick={() => setColor(c)}
                  className="w-8 h-8 rounded-full flex items-center justify-center transition-all"
                  style={{ background: c, border: color === c ? "2px solid white" : "2px solid transparent", transform: color === c ? "scale(1.15)" : "scale(1)" }}>
                  {color === c && <Check className="w-3.5 h-3.5 text-ink" />}
                </button>
              ))}
            </div>
          </div>

          {/* Type */}
          <div>
            <label className={labelCls}>Goal Type</label>
            <div className="flex gap-2">
              {(["one-time", "recurring", "long-term"] as const).map(t => (
                <button key={t} onClick={() => setType(t)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-medium transition-all capitalize"
                  style={{
                    background: type === t ? "rgba(212,162,76,0.15)" : "color-mix(in srgb, var(--ink) 4%, transparent)",
                    color: type === t ? "#D4A24C" : "color-mix(in srgb, var(--ink) 40%, transparent)",
                    border: type === t ? "1px solid rgba(212,162,76,0.3)" : "1px solid var(--divider)",
                  }}>
                  {t.replace("-", " ")}
                </button>
              ))}
            </div>
          </div>

          {/* Tracking Mode */}
          <div>
            <label className={labelCls}>Tracking Mode</label>
            <div className="flex gap-2">
              {(["Manual", "Auto"] as const).map(m => (
                <button key={m} onClick={() => setTrackingMode(m)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-medium transition-all"
                  style={{
                    background: trackingMode === m ? "rgba(212,162,76,0.15)" : "color-mix(in srgb, var(--ink) 4%, transparent)",
                    color: trackingMode === m ? "#D4A24C" : "color-mix(in srgb, var(--ink) 40%, transparent)",
                    border: trackingMode === m ? "1px solid rgba(212,162,76,0.3)" : "1px solid var(--divider)",
                  }}>
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Linked Account */}
          <div>
            <label className={labelCls}>Linked Account</label>
            <select className={inputCls} value={linkedAccount} onChange={e => setLinkedAccount(e.target.value)}
              style={{ fontSize: 14, colorScheme: "dark" }}>
              <option value="">No linked account</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>

          {/* Target Date */}
          <div>
            <label htmlFor="goal-target-date" className={labelCls}>Target Date (optional)</label>
            <div className="flex gap-2 items-center">
              <input id="goal-target-date" ref={dateInputRef} type="date" className={inputCls+" min-w-0 flex-1"} value={validTargetDate?targetDate:""} onChange={e=>setTargetDate(e.target.value)} style={{fontSize:14,colorScheme:"dark"}} />
              <button type="button" aria-label="Open target date calendar" onClick={()=>{const input=dateInputRef.current;try{if(input?.showPicker)input.showPicker();else input?.focus();}catch{input?.focus();}}} className="p-3 rounded-xl border border-ink/10 text-[var(--gold)]"><Calendar className="w-5 h-5"/></button>
              {targetDate&&<button type="button" aria-label="Clear target date" onClick={()=>setTargetDate("")} className="p-2 text-ink/50"><X className="w-4 h-4"/></button>}
            </div>
            {targetDate&&!validTargetDate&&<p className="text-xs text-ink/60 mt-1">Previous value: {targetDate}. Select a date or clear it.</p>}
          </div>

          {/* Carry Forward Toggle */}
          <div className="flex items-center justify-between py-2">
            <div>
              <p className="text-ink/70 text-sm font-medium">Carry Forward</p>
              <p className="text-ink/30 text-xs">Preference for recurring goals; does not schedule a transfer</p>
            </div>
            <button onClick={() => setCarryForward(!carryForward)}
              className="w-12 h-7 rounded-full flex items-center transition-colors px-0.5"
              style={{ background: carryForward ? "#D4A24C" : "var(--divider)" }}>
              <motion.div animate={{ x: carryForward ? 20 : 0 }}
                className="w-6 h-6 rounded-full bg-white shadow-md" />
            </button>
          </div>

          {/* Notes */}
          <div>
            <label className={labelCls}>Notes (optional)</label>
            <textarea className={`${inputCls} resize-none`} rows={2} placeholder="Any notes..." value={notes} onChange={e => setNotes(e.target.value)} style={{ fontSize: 14 }} />
          </div>
        </div>

        <p className="text-xs text-ink/50 mt-4">Records progress only. It does not move or deduct money from your account.</p>
        <div className="flex gap-3 mt-6">
          <motion.button whileTap={{scale:0.95}} onClick={onClose}
            className="flex-1 py-3.5 rounded-xl bg-ink/5 text-ink/50 text-sm font-medium">Cancel</motion.button>
          <motion.button whileTap={{scale:0.95}} onClick={handleSave} disabled={saving}
            className="flex-1 py-3.5 rounded-xl text-ink text-sm font-semibold shadow-lg shadow-[#D4A24C]/30"
            style={{ background: "linear-gradient(135deg,#D4A24C,#D4A24C)" }}>
            {goal ? "Update Goal" : "Create Goal"}
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Record Savings Modal ───────────────────────────────────────────────────────
function RecordSavingsModal({ goal, accounts, onSave, onClose }: {
  goal: Goal; accounts: GoalAccount[]; onSave: (amount: number, note: string, account: string, requestId: string) => Promise<void>; onClose: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [account, setAccount] = useState(accounts.some(a=>a.id===goal.linkedAccount)?goal.linkedAccount:"");
  const [saving,setSaving] = useState(false);
  const requestId = useRef(crypto.randomUUID());

  const inputCls = "w-full bg-ink/5 border border-ink/10 rounded-xl px-4 py-3 text-ink placeholder:text-ink/30 focus:outline-none focus:border-[#D4A24C] transition-colors";

  return (
    <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
      className="fixed inset-0 z-50 flex items-center justify-center px-5"
      style={{ background: "rgba(0,0,0,0.85)" }} onClick={onClose}>
      <motion.div initial={{scale:0.9}} animate={{scale:1}} onClick={e => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl p-6 border border-ink/10"
        style={{ background: "var(--bg-deep)" }}>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center"
            style={{ background: `${goal.color}18`, border: `1px solid ${goal.color}30` }}>
            {(() => {
              const Icon = GOAL_ICONS.find(i => i.id === goal.emoji)?.icon;
              return Icon ? <Icon className="w-6 h-6 text-ink/80" style={{ color: goal.color }} /> : <span className="text-2xl">{goal.emoji}</span>;
            })()}
          </div>
          <div>
            <h3 className="text-ink font-bold text-sm">{goal.name}</h3>
            <p className="text-ink/40 text-xs">{fmtINR(goal.saved)} of {fmtINR(goal.target)}</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-ink/60 text-xs mb-1.5 block">Amount</label>
            <input className={inputCls} type="number" placeholder="₹0" value={amount} onChange={e => setAmount(e.target.value)} style={{ fontSize: 14 }} />
          </div>
          <div>
            <label className="text-ink/60 text-xs mb-1.5 block">From Account</label>
            <select className={inputCls} value={account} onChange={e => setAccount(e.target.value)} style={{ fontSize: 14, colorScheme: "dark" }}>
              <option value="">Not specified</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-ink/60 text-xs mb-1.5 block">Note (optional)</label>
            <input className={inputCls} placeholder="e.g. Monthly savings" value={note} onChange={e => setNote(e.target.value)} style={{ fontSize: 14 }} />
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <motion.button whileTap={{scale:0.95}} onClick={onClose}
            className="flex-1 py-3 rounded-xl bg-ink/5 text-ink/50 text-sm font-medium">Cancel</motion.button>
          <motion.button whileTap={{scale:0.95}}
            disabled={saving} onClick={async () => {
              if(saving) return;
              if (!Number.isFinite(Number(amount)) || Number(amount)<=0) { toast.error("Enter a valid amount"); return; }
              setSaving(true); try { await onSave(Number(amount), note, account,requestId.current); } finally { setSaving(false); }
            }}
            className="flex-1 py-3 rounded-xl text-ink text-sm font-semibold shadow-lg shadow-[#D4A24C]/30"
            style={{ background: "linear-gradient(135deg,#D4A24C,#D4A24C)" }}>
            Record Savings
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Goal Detail View ───────────────────────────────────────────────────────────
function GoalDetail({ goal, onBack, onRecordSavings, onDelete, onEdit, onTogglePause }: {
  goal: Goal; onBack: () => void; onRecordSavings: () => void; onDelete: () => void; onEdit:()=>void; onTogglePause:()=>void;
}) {
  const progress = pct(goal.saved, goal.target);
  const remaining = Math.max(0, goal.target - goal.saved);

  const milestones = [25, 50, 75, 100].map(m => ({
    pct: m,
    label: `${m}%`,
    amount: fmtINR(Math.round(goal.target * m / 100)),
    reached: progress >= m,
  }));

  return (
    <motion.div initial={{opacity:0, x: 40}} animate={{opacity:1, x: 0}} exit={{opacity:0, x: -40}}
      transition={{ duration: 0.25 }}>
      <button onClick={onBack} className="flex items-center gap-2 text-ink/50 text-sm mb-5 hover:text-ink/70 transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to Goals
      </button>

      {/* Header */}
      <div className="rounded-2xl p-5 mb-4 relative overflow-hidden"
        style={{ background: `linear-gradient(135deg,${goal.color}15 0%,color-mix(in srgb, var(--ink) 2%, transparent) 100%)`, border: `1px solid ${goal.color}25` }}>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-14 h-14 rounded-xl flex items-center justify-center"
            style={{ background: `${goal.color}18`, border: `1px solid ${goal.color}30` }}>
            {(() => {
              const Icon = GOAL_ICONS.find(i => i.id === goal.emoji)?.icon;
              return Icon ? <Icon className="w-7 h-7 text-ink/80" style={{ color: goal.color }} /> : <span className="text-3xl">{goal.emoji}</span>;
            })()}
          </div>
          <div className="flex-1">
            <h2 className="text-ink font-bold text-lg">{goal.name}</h2>
            <p className="text-ink/40 text-xs">{goal.type.replace("-", " ")} · {goal.trackingMode} · {goal.linkedAccountName || "No linked account"}</p>
          </div>
        </div>

        {goal.autoTrackingAvailable===false&&<p className="mb-3 text-xs text-amber-700">Automatic tracking is paused until you link a valid account in Edit Goal.</p>}
        <div className="flex items-end justify-between mb-3">
          <div>
            <p className="text-ink/40 text-xs">Saved</p>
            <p className="font-fraunces tabular-nums text-ink font-bold text-2xl">{fmtINR(goal.saved)}</p>
          </div>
          <div className="text-right">
            <p className="text-ink/40 text-xs">Target</p>
            <p className="font-fraunces tabular-nums text-ink/70 font-semibold">{fmtINR(goal.target)}</p>
          </div>
        </div>

        <div className="h-3 rounded-full overflow-hidden bg-ink/10">
          <motion.div
            className="h-full rounded-full"
            style={{ background: `linear-gradient(90deg,${goal.color},${goal.color}88)` }}
            initial={{ width: "0%" }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.8, ease: [0.4, 0, 0.2, 1] }}
          />
        </div>
        <div className="flex justify-between mt-2">
          <span className="text-xs font-semibold" style={{ color: goal.color }}>{progress}%</span>
          <span className="text-ink/30 text-xs">Remaining: {fmtINR(remaining)}</span>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex gap-2 mb-4">
        <motion.button whileTap={{scale:0.95}} onClick={onRecordSavings} disabled={goal.trackingMode==="Auto"||goal.status!=="active"}
          className="flex-1 py-3 rounded-xl text-ink text-sm font-semibold flex items-center justify-center gap-2"
          style={{ background: "linear-gradient(135deg,#D4A24C,#D4A24C)", boxShadow: "0 4px 16px rgba(212,162,76,0.3)" }}>
          <Plus className="w-4 h-4" /> {goal.trackingMode==="Auto"?"Tracks account balance":goal.status!=="active"?"Goal paused":"Record Savings"}
        </motion.button>
        <button onClick={onEdit} aria-label="Edit goal" className="w-12 rounded-xl bg-ink/5 flex items-center justify-center"><Edit3 className="w-4 h-4"/></button>
        {["active","paused"].includes(goal.status)&&<button onClick={onTogglePause} aria-label={goal.status==="paused"?"Resume goal":"Pause goal"} className="w-12 rounded-xl bg-ink/5 flex items-center justify-center">{goal.status==="paused"?<Play className="w-4 h-4"/>:<Pause className="w-4 h-4"/>}</button>}
        <motion.button whileTap={{scale:0.95}} onClick={onDelete}
          className="w-12 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/20 flex items-center justify-center">
          <Trash2 className="w-4 h-4 text-[#EF4444]" />
        </motion.button>
      </div>

      {/* Milestones */}
      <div className="rounded-2xl p-4 mb-4" style={{ background: "color-mix(in srgb, var(--ink) 3%, transparent)", border: "1px solid color-mix(in srgb, var(--ink) 6%, transparent)" }}>
        <h3 className="text-ink font-semibold text-sm mb-3">Milestones</h3>
        <div className="space-y-3">
          {milestones.map(m => (
            <div key={m.pct} className="flex items-center gap-3">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center ${m.reached ? "" : "border border-ink/10"}`}
                style={{ background: m.reached ? goal.color : "color-mix(in srgb, var(--ink) 4%, transparent)" }}>
                {m.reached ? <Check className="w-3.5 h-3.5 text-ink" /> : <span className="text-[10px] text-ink/30">{m.label}</span>}
              </div>
              <div className="flex-1">
                <p className={`text-xs font-medium ${m.reached ? "text-ink/80" : "text-ink/30"}`}>{m.amount}</p>
              </div>
              {m.reached && <span className="text-[10px] font-semibold" style={{ color: goal.color }}>Reached!</span>}
            </div>
          ))}
        </div>
      </div>

      {/* Contribution History */}
      <div className="rounded-2xl p-4" style={{ background: "color-mix(in srgb, var(--ink) 3%, transparent)", border: "1px solid color-mix(in srgb, var(--ink) 6%, transparent)" }}>
        <h3 className="text-ink font-semibold text-sm mb-3">Savings History</h3>
        {goal.contributions.length === 0 ? (
          <p className="text-ink/25 text-xs text-center py-4">No contributions yet</p>
        ) : (
          <div className="space-y-2">
            {goal.contributions.map(c => (
              <div key={c.id} className="flex items-center justify-between py-2 border-b border-ink/[0.04] last:border-0">
                <div>
                  <p className="text-ink/70 text-xs font-medium">{c.note || "Savings"}</p>
                  <p className="text-ink/30 text-[10px]">{c.date} · {c.fromAccount}</p>
                </div>
                <p className="font-fraunces tabular-nums text-sm font-semibold" style={{ color: "var(--income)" }}>+{fmtINR(c.amount)}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ─── Goal Card ──────────────────────────────────────────────────────────────────
function GoalCard({ goal, onClick }: { goal: Goal; onClick: () => void }) {
  const progress = pct(goal.saved, goal.target);

  return (
    <motion.div whileTap={{scale:0.98}} onClick={onClick}
      className="rounded-2xl p-4 cursor-pointer relative overflow-hidden"
      style={{
        background: `linear-gradient(135deg,${goal.color}08 0%,color-mix(in srgb, var(--ink) 2%, transparent) 100%)`,
        border: `1px solid ${goal.color}20`,
      }}>
      <div className="flex items-center gap-3 mb-3">
        <div className="w-11 h-11 rounded-xl flex items-center justify-center"
          style={{ background: `${goal.color}18`, border: `1px solid ${goal.color}30` }}>
          {(() => {
            const Icon = GOAL_ICONS.find(i => i.id === goal.emoji)?.icon;
            return Icon ? <Icon className="w-5 h-5 text-ink/80" style={{ color: goal.color }} /> : <span className="text-xl">{goal.emoji}</span>;
          })()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-ink font-semibold text-sm truncate">{goal.name}</p>
          <p className="text-ink/35 text-[10px]">{goal.type.replace("-", " ")}{goal.targetDate?" · "+goal.targetDate:""}</p>
        </div>
        <ChevronRight className="w-4 h-4 text-ink/20 flex-shrink-0" />
      </div>

      <div className="flex items-end justify-between mb-2">
        <p className="font-fraunces tabular-nums text-sm font-bold" style={{ color: goal.color }}>{fmtINR(goal.saved)}</p>
        <p className="font-fraunces tabular-nums text-ink/30 text-xs">{fmtINR(goal.target)}</p>
      </div>

      <div className="h-2 rounded-full overflow-hidden bg-ink/10">
        <motion.div
          className="h-full rounded-full"
          style={{ background: `linear-gradient(90deg,${goal.color},${goal.color}88)` }}
          initial={{ width: "0%" }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.6, ease: [0.4, 0, 0.2, 1] }}
        />
      </div>
      <p className="text-right mt-1 text-[10px] font-semibold" style={{ color: `${goal.color}90` }}>{progress}%</p>
    </motion.div>
  );
}

// ─── Main Screen ────────────────────────────────────────────────────────────────
export function GoalsScreen() {
  const {premium}=useAccess();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [accounts,setAccounts] = useState<GoalAccount[]>([]);
  const [tab, setTab] = useState<"active" | "completed">("active");
  const [searchQuery, setSearchQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editGoal, setEditGoal] = useState<Goal | null>(null);
  const [detailGoal, setDetailGoal] = useState<Goal | null>(null);
  const [savingsGoal, setSavingsGoal] = useState<Goal | null>(null);
  const [deleteGoal, setDeleteGoal] = useState<Goal | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  const loadGoals = async () => {
    setIsLoading(true);
    try {
      const [data,accountData] = await Promise.all([savingsGoalsAPI.getAll(),accountsAPI.getAll()]);
      setAccounts(accountData.map((a:any)=>({id:a.id,name:a.name})));
      const mapped = data.map((g: any) => ({
        id: g.id,
        name: g.name,
        emoji: g.emoji || "target",
        target: parseFloat(g.target_amount || "0"),
        saved: parseFloat(g.current_amount || "0"),
        targetDate: g.target_date || "",
        startDate: g.start_date || "",
        color: g.color || "#D4A24C",
        trackingMode: g.tracking_mode || "Manual",
        type: g.type || "one-time",
        linkedAccount: g.linked_account || "", linkedAccountName:g.linked_account_name || "", autoTrackingAvailable:g.auto_tracking_available,
        carryForward: g.carry_forward || false,
        notes: g.notes || "",
        status: g.status || "active",
        contributions: g.contributions || [],
      }));
      setGoals(mapped);
    } catch (error) {
      console.error(error);
      toast.error("Failed to load goals");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadGoals();
  }, []);

  const completedGoals = goals.filter(g => g.status !== "archived" && (g.status === "completed" || (g.target>0&&g.saved>=g.target)));
  const activeGoals = goals.filter(g => (g.status==="active"||g.status==="paused") && !completedGoals.some(c=>c.id===g.id));

  const displayedGoals = (tab === "active" ? activeGoals : completedGoals)
    .filter(g => !searchQuery || g.name.toLowerCase().includes(searchQuery.toLowerCase()));

  const handleSaveGoal = async (data: Partial<Goal>) => {
    try {
      if (editGoal) {
        await savingsGoalsAPI.update(editGoal.id, {
          name: data.name,
          emoji: data.emoji,
          target_amount: data.target,
          current_amount: data.saved,
          target_date: data.targetDate,
          start_date: data.startDate,
          color: data.color,
          tracking_mode: data.trackingMode,
          type: data.type,
          linked_account: data.linkedAccount,
          carry_forward: data.carryForward,
          notes: data.notes
        });
        toast.success("Goal updated");
      } else {
        await savingsGoalsAPI.create({
          name: data.name,
          emoji: data.emoji,
          target_amount: data.target,
          current_amount: data.saved,
          target_date: data.targetDate,
          start_date: data.startDate,
          color: data.color,
          tracking_mode: data.trackingMode,
          type: data.type,
          linked_account: data.linkedAccount,
          carry_forward: data.carryForward,
          notes: data.notes,
          status: "active"
        });
        toast.success("Goal created!");
      }
      await loadGoals();
      setShowForm(false); setEditGoal(null); return true;
    } catch (e:any) {
      toast.error(e?.message || "Failed to save goal"); return false;
    }
  };

  const handleRecordSavings = async (goalId: string, amount: number, note: string, account: string, requestId: string) => {
    try {
      await savingsGoalsAPI.recordSavings(goalId, amount,note,account,requestId);
      toast.success(`${fmtINR(amount)} added to goal!`);
      await loadGoals(); setSavingsGoal(null);
    } catch (e:any) {
      toast.error(e?.message || "Failed to record savings");
    }
  };

  const handleDeleteGoal = async (goal: Goal) => {
    if(!window.confirm("Delete this goal and contribution history? Your account transactions are not affected."))return;
    try {
      await savingsGoalsAPI.delete(goal.id);
      toast.success("Goal deleted");
      loadGoals();
    } catch (e) {
      console.error(e);
      toast.error("Failed to delete goal");
    }
    setDeleteGoal(null);
    setDetailGoal(null);
  };

  // ─── Summary Stats ──────────────────────────────────────────────
  const totalTarget = activeGoals.reduce((s, g) => s + g.target, 0);
  const totalSaved = activeGoals.reduce((s, g) => s + g.saved, 0);
  const overallProgress = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;

  // If viewing a specific goal detail
  if (detailGoal) {
    const latestGoal = goals.find(g => g.id === detailGoal.id) || detailGoal;
    return (
      <div className="px-5 py-5 pb-24">
        <AnimatePresence mode="wait">
          <GoalDetail
            key={latestGoal.id}
            goal={latestGoal}
            onBack={() => setDetailGoal(null)}
            onRecordSavings={() => premium?setSavingsGoal(latestGoal):navigate("/dashboard/subscriptions")}
            onDelete={() => handleDeleteGoal(latestGoal)}
            onEdit={()=>{if(!premium){navigate("/dashboard/subscriptions");return;}setEditGoal(latestGoal);setShowForm(true);setDetailGoal(null);}}
            onTogglePause={async()=>{if(!premium){navigate("/dashboard/subscriptions");return;}try{await savingsGoalsAPI.update(latestGoal.id,{status:latestGoal.status==="paused"?"active":"paused"});await loadGoals();}catch(e:any){toast.error(e?.message||"Could not change goal status");}}}
          />
        </AnimatePresence>

        <AnimatePresence>
          {savingsGoal && (
            <RecordSavingsModal
              goal={savingsGoal} accounts={accounts}
              onSave={(amt, note, acc, requestId) => handleRecordSavings(savingsGoal.id, amt, note, acc,requestId)}
              onClose={() => setSavingsGoal(null)}
            />
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="px-5 py-5 pb-24 relative">
      {/* Summary Banner */}
      {activeGoals.length > 0 && (
        <div className="rounded-2xl p-5 mb-5 relative overflow-hidden"
          style={{
            background: "linear-gradient(135deg,rgba(212,162,76,0.12) 0%,rgba(212,162,76,0.06) 100%)",
            border: "1px solid rgba(212,162,76,0.2)",
          }}>
          <div className="grid grid-cols-3 gap-3 text-center">
            {[
              { label: "Total Target", value: fmtINR(totalTarget), color: "var(--ink)" },
              { label: "Total Saved", value: fmtINR(totalSaved), color: "#22C55E" },
              { label: "Monthly Contribution", value: `${fmtINR(goals.reduce((s,g) => s + g.contributions.filter(c=>new Date(c.date).getFullYear()===new Date().getFullYear()&&new Date(c.date).getMonth()===new Date().getMonth()).reduce((total,c)=>total+c.amount,0),0))}`, color: "var(--ink)" },
            ].map(s => (
              <div key={s.label}>
                <p className="text-ink/35 text-[10px] uppercase mb-1">{s.label}</p>
                <p className="font-fraunces tabular-nums font-bold text-sm" style={{ color: s.color }}>{s.value}</p>
              </div>
            ))}
          </div>
          <div className="h-2 rounded-full overflow-hidden bg-ink/10 mt-4">
            <motion.div className="h-full rounded-full"
              style={{ background: "linear-gradient(90deg,#D4A24C,#D4A24C)" }}
              initial={{ width: "0%" }}
              animate={{ width: `${overallProgress}%` }}
              transition={{ duration: 0.8 }}
            />
          </div>
          <p className="text-right text-[10px] text-[#D4A24C] font-semibold mt-1">{overallProgress}% overall</p>
        </div>
      )}

      {/* Time Machine Banner */}
      <motion.div whileTap={{scale:0.98}} onClick={() => navigate("/dashboard/time-machine")}
        className="rounded-2xl p-4 mb-5 flex items-center justify-between cursor-pointer"
        style={{
          background: "linear-gradient(135deg, rgba(212,162,76,0.1) 0%, rgba(212,162,76,0.02) 100%)",
          border: "1px solid rgba(212,162,76,0.2)"
        }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#D4A24C]/10 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-[#D4A24C]" />
          </div>
          <div>
            <h3 className="text-ink font-bold text-sm">Time Machine</h3>
            <p className="text-ink/50 text-[10px] font-medium uppercase tracking-wider">Travel to your financial future</p>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-[#D4A24C]/50" />
      </motion.div>

      {/* Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink/25" />
        <input
          className="w-full bg-ink/5 border border-ink/10 rounded-xl pl-10 pr-4 py-3 text-ink text-sm placeholder:text-ink/25 focus:outline-none focus:border-[#D4A24C] transition-colors"
          placeholder="Search goals..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-5">
        {(["active", "completed"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className="flex-1 py-2.5 rounded-xl text-sm font-medium transition-all capitalize"
            style={{
              background: tab === t ? "rgba(212,162,76,0.15)" : "color-mix(in srgb, var(--ink) 4%, transparent)",
              color: tab === t ? "#D4A24C" : "color-mix(in srgb, var(--ink) 35%, transparent)",
              border: tab === t ? "1px solid rgba(212,162,76,0.3)" : "1px solid color-mix(in srgb, var(--ink) 6%, transparent)",
            }}>
            {t} ({t === "active" ? activeGoals.length : completedGoals.length})
          </button>
        ))}
      </div>

      {/* Goals List */}
      {displayedGoals.length === 0 ? (
        <div className="flex flex-col items-center py-16">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4"
            style={{ background: "color-mix(in srgb, var(--ink) 3%, transparent)", border: "1.5px dashed var(--divider)" }}>
            <Target className="w-7 h-7 text-ink/30" />
          </div>
          <p className="text-ink/40 font-semibold text-sm">
            {tab === "active" ? "No active goals" : "No completed goals"}
          </p>
          <p className="text-ink/20 text-xs mt-1">
            {tab === "active" ? "Tap + to set your first financial goal" : "Complete a goal to see it here"}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {displayedGoals.map(goal => (
            <GoalCard key={goal.id} goal={goal} onClick={() => setDetailGoal(goal)} />
          ))}
        </div>
      )}

      {/* FAB */}
      <motion.button whileTap={{scale:0.9}}
        aria-label="Add goal" onClick={() => { if(!premium){navigate("/dashboard/subscriptions");return;}setEditGoal(null); setShowForm(true); }}
        className="fixed bottom-24 right-5 w-14 h-14 rounded-full flex items-center justify-center z-40"
        style={{
          background: "linear-gradient(135deg,#D4A24C,#D4A24C)",
          boxShadow: "0 6px 24px rgba(212,162,76,0.45), 0 0 40px rgba(212,162,76,0.15)",
        }}>
        <Plus className="w-6 h-6 text-ink" />
      </motion.button>

      {/* Modals */}
      <AnimatePresence>
        {(showForm || editGoal) && (
          <GoalFormModal
            goal={editGoal} accounts={accounts}
            onSave={handleSaveGoal}
            onClose={() => { setShowForm(false); setEditGoal(null); }}
          />
        )}
        {savingsGoal && (
          <RecordSavingsModal
            goal={savingsGoal} accounts={accounts}
            onSave={(amt, note, acc, requestId) => handleRecordSavings(savingsGoal.id, amt, note, acc,requestId)}
            onClose={() => setSavingsGoal(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}


