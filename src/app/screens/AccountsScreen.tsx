import { LoadingRows } from "../components/FinlySkeleton";
import { DateField } from "../components/CalendarPicker";
import {useLocation,useNavigate} from "react-router";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { LoanPanel } from "../components/LoanPanel";
import { AccountBalanceBanner } from "../components/AccountBalanceBanner";
import { AccountPaymentMethods } from "../components/AccountPaymentMethods";
import { LoanTermsFields } from "../components/LoanTermsFields";
import {defaultTerms,termsPayload,type TermsForm} from "../services/loanPayment";
import { accountsAPI, authAPI, loansAPI,transactionsAPI } from "../services/api";
import { PAYMENT_METHODS, PaymentMethod as PaymentMode, isLegacyDigitalAccount, suggestedPaymentMethods, availablePaymentMethods, accountPaymentMethodsForType, isPaymentMethod } from "../services/paymentMethods";
import { hasPremium } from "../services/features";
import { PremiumFeatureGate } from "../components/PremiumFeatureGate";
import {
  Plus, X, Check, Search, ChevronRight, Eye, EyeOff,
  Pencil, Trash2, Star, Crown, SlidersHorizontal, TrendingUp, TrendingDown,
  Landmark, Briefcase, CreditCard, HandCoins, LineChart, Banknote, Wallet, Percent,
  Smartphone, Globe, FileText, Zap, LayoutGrid, Sparkles,
  type LucideIcon,
} from "lucide-react";

type IconType = LucideIcon;

// ─── Types ─────────────────────────────────────────────────────────────────────
type AccountType = "savings" | "current" | "credit" | "liability" | "investment" | "salary" | "cash" | "wallet" | "loan" | "other";


interface Account {
  id: string;
  name: string;
  type: AccountType;
  bankName?: string;
  balance: number;
  trackBalance: boolean;
  color: string;
  isPrimary: boolean;
  paymentModes: PaymentMode[];
  hasConfiguredModes?: boolean;
  upiId?: string;
  isCustom?: boolean;
  loanTracked?: boolean;
  openingBalance?:number;
}

export interface LoanForm {
  request_id:string; mode:"new"|"existing"; principal:string; opening:string;
  annualRate:string; receivedDate:string; startDate:string; dueDate:string;
  kind:string; reference:string; fundingId:string; terms:TermsForm; receiptId:string; confirmDistinctReceipt:boolean;
}
type FundingAccount={id:string;name:string;type:string;loanTracked?:boolean};
const loanToday=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const loanDefaults=():LoanForm=>({request_id:crypto.randomUUID(),mode:"new",principal:"",opening:"",annualRate:"",receivedDate:loanToday(),startDate:loanToday(),dueDate:"",kind:"Gold",reference:"",fundingId:"",terms:defaultTerms(),receiptId:"",confirmDistinctReceipt:false});
export function loanPayload(form:FormState){
  if(!form.loan)throw new Error("Enter loan details");
  const l=form.loan;
  return {...l,terms:termsPayload(l.terms),receiptId:l.mode==="new"&&l.receiptId?l.receiptId:null,name:form.name,bankName:form.bankName,annualRate:l.annualRate===""?null:l.annualRate,
    startDate:l.mode==="new"?l.receivedDate:l.startDate,dueDate:l.dueDate||null};
}
export interface FormState {
  name: string;
  type: AccountType;
  bankName: string;
  paymentModes: PaymentMode[];
  trackBalance: boolean;
  openingBalance: string;
  color: string;
  isPrimary: boolean;
  upiId: string;
  loan?: LoanForm;
}

// ─── Constants ─────────────────────────────────────────────────────────────────
const ACCOUNT_TYPES: { id: AccountType; label: string; icon: IconType; color: string; hasBank: boolean }[] = [
  { id: "savings", label: "Savings Account", icon: Landmark, color: "#4895EF", hasBank: true },
  { id: "current", label: "Current Account", icon: Briefcase, color: "#D4A24C", hasBank: true },
  { id: "credit", label: "Credit Card", icon: CreditCard, color: "#F72585", hasBank: true },
  { id: "liability", label: "Liability Account", icon: HandCoins, color: "#EF4444", hasBank: true },
  { id: "investment", label: "Investment Account", icon: LineChart, color: "#2EC4B6", hasBank: true },
  { id: "salary", label: "Salary Account", icon: Banknote, color: "#22C55E", hasBank: true },
  { id: "cash", label: "Cash in Hand", icon: Wallet, color: "#FFB703", hasBank: false },
  { id: "other", label: "Other", icon: LayoutGrid, color: "#8E9AAF", hasBank: false },
  { id: "loan", label: "Loan Account", icon: Percent, color: "#845EC2", hasBank: true },
];

const MODE_ICONS = {upi:Smartphone,netbanking:Globe,card:CreditCard,cheque:FileText,cash:Banknote,other:LayoutGrid};
const PAYMENT_MODES = PAYMENT_METHODS.map(m=>({...m,icon:MODE_ICONS[m.id]}));
const LEGACY_TYPE = {id:"wallet" as AccountType,label:"Legacy digital account",icon:Smartphone,color:"#2EC4B6",hasBank:false};
const BANKS = [
  "State Bank of India (SBI)", "HDFC Bank", "ICICI Bank", "Axis Bank",
  "Kotak Mahindra Bank", "IndusInd Bank", "Yes Bank", "Bank of Baroda",
  "Punjab National Bank", "Canara Bank", "Union Bank of India", "IDFC FIRST Bank",
  "Federal Bank", "South Indian Bank", "RBL Bank", "Bandhan Bank",
  "UCO Bank", "Indian Bank", "Central Bank of India", "Bank of India",
  "Karur Vysya Bank (KVB)", "HSBC Bank", "City Union Bank (CUB)", "Tamilnad Mercantile Bank (TMB)", "Indian Overseas Bank (IOB)", "Bank of Maharashtra", "Punjab & Sind Bank", "DCB Bank", "DBS Bank", "Standard Chartered Bank", "CSB Bank", "Karnataka Bank", "Dhanlaxmi Bank", "Jammu & Kashmir Bank", "AU Small Finance Bank", "Equitas Small Finance Bank", "Ujjivan Small Finance Bank", "Jana Small Finance Bank", "Suryoday Small Finance Bank", "ESAF Small Finance Bank", "India Post Payments Bank", "Airtel Payments Bank",
];

const COLOR_TAGS = [
  "#4895EF", "#22C55E", "#F72585", "#FFB703",
  "#D4A24C", "#F7931A", "#2EC4B6", "#EF4444",
  "#C77DFF", "#FF6B9D", "#D4A24C", "#06D6A0",
];

const EMPTY_FORM: FormState = {
  name: "", type: "savings", bankName: "", paymentModes: suggestedPaymentMethods("savings"),
  trackBalance: true, openingBalance: "", color: "#4895EF", isPrimary: false, upiId: "",
};

// ─── Helpers ───────────────────────────────────────────────────────────────────
const fmtBal = (n: number) =>
  `${n < 0 ? "-" : ""}₹${Math.abs(n).toLocaleString("en-IN")}`;

const typeInfo = (t: AccountType) =>
  isLegacyDigitalAccount(t)?LEGACY_TYPE:ACCOUNT_TYPES.find(x => x.id === t) ?? ACCOUNT_TYPES[0];

// ─── Account Card ──────────────────────────────────────────────────────────────
function AccountCard({ account, visible, onEdit, onDelete, onTogglePrimary }: {
  account: Account; visible: boolean;
  onEdit: () => void; onDelete: () => void; onTogglePrimary: () => void;
}) {
  const info = typeInfo(account.type);
  const balColor = "var(--ink)";

  return (
    <motion.div
      layout
      whileTap={{ scale: 0.978 }}
      className="relative rounded-[18px] overflow-hidden cursor-pointer"
      style={{
        background: "var(--surface)",
        border: account.isPrimary
          ? "1px solid rgba(255,183,3,0.35)"
          : `1px solid var(--divider)`,
        boxShadow: "none",
      }}
    >
      {/* Color accent bar */}
      <div className="absolute left-0 top-3 bottom-3 w-[3px] rounded-full"
        style={{ background: `linear-gradient(180deg,${account.color},${account.color}55)` }} />

      <div className="px-3 py-3">
        {/* Row 1: icon + name + balance */}
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-[14px] flex-shrink-0 flex items-center justify-center relative"
            style={{
              background: `linear-gradient(135deg,${account.color}30 0%,${account.color}14 100%)`,
              border: `1px solid ${account.color}35`,
            }}>
            <info.icon className="w-5 h-5" strokeWidth={1.75} style={{ color: account.color }} />
            {account.isPrimary && (
              <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center"
                style={{ background: "linear-gradient(135deg,#FFB703,#FF9500)", boxShadow: "0 2px 6px rgba(255,183,3,0.6)" }}>
                <Star className="w-2.5 h-2.5 text-ink fill-white" />
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1">
              <p className="text-ink font-semibold [overflow-wrap:anywhere]" style={{ fontSize: 14 }}>{account.name}</p>
              {account.isCustom && (
                <span className="px-1.5 py-0.5 rounded-full flex-shrink-0"
                  style={{ fontSize: 9, fontWeight: 700, background: `${account.color}22`, color: account.color }}>CUSTOM</span>
              )}
            </div>
            <p className="text-[var(--ink-muted)] mt-0.5 [overflow-wrap:anywhere]" style={{ fontSize: 11 }}>
              {info.label}{account.bankName ? ` · ${account.bankName}` : ""}
            </p>
          </div>

          {/* Balance */}
          <div className="text-right min-w-0 max-w-[42%]">
            {account.trackBalance ? (
              <p className="font-inter font-semibold tabular-nums [overflow-wrap:anywhere]" style={{ fontSize: 14, color: balColor }}>
                {visible ? fmtBal(account.balance) : "••••••"}
              </p>
            ) : (
              <p className="text-ink/28" style={{ fontSize: 12 }}>Not tracked</p>
            )}
          </div>
        </div>

        {/* Row 2: payment modes + actions */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 mt-2">
          {/* Payment chips */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {availablePaymentMethods(account.type,account.hasConfiguredModes?account.paymentModes:null).map(m => {
              const pm = PAYMENT_MODES.find(x => x.id === m);
              return pm ? (
                <span key={m} className="flex items-center gap-1 px-2 py-0.5 rounded-full"
                  style={{ background: `${account.color}14`, border: `1px solid ${account.color}25`, fontSize: 11, color: "var(--ink-muted)" }}>
                  <pm.icon className="w-2.5 h-2.5" strokeWidth={1.75} /> {pm.label}
                </span>
              ) : null;
            })}
            {account.upiId && (
              <span className="px-2 py-0.5 rounded-full max-w-full [overflow-wrap:anywhere]"
                style={{ background: "rgba(212,162,76,0.12)", border: "1px solid rgba(212,162,76,0.12)", fontSize: 9, color: "#D4A24C" }}>
                {account.upiId}
              </span>
            )}
          </div>

          {/* Action icons */}
          <div className="flex items-center gap-0.5 flex-shrink-0">
            <motion.button whileTap={{ scale: 0.8 }} aria-label={account.isPrimary?"Remove primary account":"Set primary account"} aria-pressed={account.isPrimary} onClick={e => { e.stopPropagation(); onTogglePrimary(); }}
              className="w-9 h-9 rounded-xl flex items-center justify-center transition-colors hover:bg-ink/6">
              <Star className={`w-3.5 h-3.5 transition-colors ${account.isPrimary ? "text-[var(--gold)] fill-[var(--gold)]" : "text-ink/28"}`} />
            </motion.button>
            <motion.button whileTap={{ scale: 0.8 }} aria-label={"Edit "+account.name} onClick={e => { e.stopPropagation(); onEdit(); }}
              className="w-9 h-9 rounded-xl flex items-center justify-center transition-colors hover:bg-ink/6">
              <Pencil className="w-3 h-3 text-ink/38" />
            </motion.button>
            <motion.button whileTap={{ scale: 0.8 }} aria-label={"Delete "+account.name} onClick={e => { e.stopPropagation(); onDelete(); }}
              className="w-9 h-9 rounded-xl flex items-center justify-center transition-colors hover:bg-rose-500/12">
              <Trash2 className="w-3 h-3 text-rose-400/55" />
            </motion.button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Bank Dropdown ─────────────────────────────────────────────────────────────
function BankDropdown({ value, onChange, accentColor }: {
  value: string; onChange: (v: string) => void; accentColor: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const filtered = BANKS.filter(b => b.toLowerCase().includes(q.trim().toLowerCase()));
  const custom=q.trim().slice(0,120);

  return (
    <div className="relative">
      <button type="button"
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3.5 rounded-2xl text-left transition-colors"
        style={{
          background: "color-mix(in srgb, var(--ink) 6%, transparent)",
          border: `1px solid ${value ? accentColor + "45" : "var(--divider)"}`,
          fontSize: 14,
        }} aria-label="Select bank" aria-expanded={open}>
        <span style={{ color: value ? "var(--ink)" : "var(--ink-muted)" }}>
          {value || "Select bank…"}
        </span>
        <motion.div animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronRight className="w-4 h-4 text-ink/30 rotate-90" />
        </motion.div>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }}
            className="mt-1.5 rounded-2xl overflow-hidden"
            style={{ background: "var(--surface-raised)", border: "1px solid var(--divider)", maxHeight: 220, overflowY: "auto" }}
          >
            <div className="sticky top-0 p-2" style={{ background: "var(--surface-raised)" }}>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink/35" />
                <input autoFocus value={q} onChange={e => setQ(e.target.value)}
                  placeholder="Search or enter your bank…" aria-label="Search or enter your bank" maxLength={120}
                  className="w-full pl-9 pr-3 py-2 rounded-xl text-ink placeholder:text-ink/25 focus:outline-none"
                  style={{ background: "var(--divider)", border: "1px solid var(--divider)", fontSize: 13 }} />
              </div>
            </div>
            <div className="pb-2">
              {custom&&!BANKS.some(b=>b.toLowerCase()===custom.toLowerCase())&&<button type="button" onClick={()=>{onChange(custom);setOpen(false);setQ("");}} className="w-full px-4 py-3 text-left text-sm text-[var(--gold)]">Use “{custom}”</button>}
              {filtered.map(bank => (
                <button key={bank} type="button"
                  onClick={() => { onChange(bank); setOpen(false); setQ(""); }}
                  className="w-full text-left px-4 py-2.5 transition-colors hover:bg-ink/5 flex items-center gap-2 justify-between"
                  style={{ fontSize: 13, color: bank === value ? accentColor : "color-mix(in srgb, var(--ink) 68%, transparent)" }}>
                  <span className="flex items-center gap-2"><Landmark className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.75} /> {bank}</span>
                  {bank === value && <Check className="w-3.5 h-3.5" strokeWidth={1.75} style={{ color: accentColor }} />}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Add / Edit Modal ──────────────────────────────────────────────────────────
export function AccountModal({ editAccount, onClose, onSave, accounts=[], initialType="savings" }: {
  editAccount: Account | null;
  onClose: () => void;
  onSave: (form: FormState) => Promise<void>;
  accounts?: FundingAccount[];
  initialType?: AccountType;
}) {
  const initForm = (): FormState => editAccount ? {
    name: editAccount.name,
    type: isLegacyDigitalAccount(editAccount.type)?"wallet":editAccount.type,
    bankName: editAccount.bankName ?? "",
    paymentModes: availablePaymentMethods(editAccount.type,editAccount.hasConfiguredModes?editAccount.paymentModes:null),
    trackBalance: editAccount.trackBalance,
    // Do NOT pre-fill openingBalance with the live balance — that would
    // overwrite the DB opening balance and cause double-counting when
    // transactions are applied on top again.
    openingBalance: String(editAccount.openingBalance??""),
    color: editAccount.color,
    isPrimary: editAccount.isPrimary,
    upiId: editAccount.upiId ?? "",
  } : { ...EMPTY_FORM,type:initialType,color:typeInfo(initialType).color,paymentModes:suggestedPaymentMethods(initialType),loan:loanDefaults() };

  const [form, setForm] = useState<FormState>(initForm);
  const [saving,setSaving]=useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm(f => ({ ...f, [k]: v }));

  const currType = typeInfo(form.type);
  const legacy = isLegacyDigitalAccount(form.type);
  const newLoan = !editAccount&&form.type==="loan";
  const l = form.loan;
  const [receiptCandidates,setReceiptCandidates]=useState<any[]>([]);
  const [receiptLookup,setReceiptLookup]=useState<"idle"|"loading"|"ready"|"error">("idle");
  useEffect(()=>{let active=true;setReceiptCandidates([]);setForm(prev=>prev.loan?{...prev,loan:{...prev.loan,receiptId:"",confirmDistinctReceipt:false}}:prev);
    if(!newLoan||l?.mode!=="new"||!l.fundingId||!Number(l.principal)||!l.receivedDate){setReceiptLookup("idle");return;}
    setReceiptLookup("loading");
    transactionsAPI.getAll({startDate:l.receivedDate,endDate:l.receivedDate}).then(rows=>{if(active){setReceiptCandidates(rows.filter((t:any)=>Number(t.amount)===Number(l.principal)&&((t.type==="income"&&!t.loan_event&&!t.is_recurring&&!t.repeat_group_id&&t.account_id===l.fundingId)||(t.loan_event==="disbursement"&&t.to_account_id===l.fundingId))));setReceiptLookup("ready");}}).catch(()=>{if(active)setReceiptLookup("error")});
    return ()=>{active=false};
  },[newLoan,l?.mode,l?.fundingId,l?.principal,l?.receivedDate]);
  const funding = accounts.filter(a=>!a.loanTracked&&!["loan","liability","credit"].includes(a.type.toLowerCase())&&!isLegacyDigitalAccount(a.type));
  const setLoan=<K extends keyof LoanForm>(key:K,value:LoanForm[K])=>setForm(prev=>({...prev,loan:{...prev.loan!,[key]:value}}));
  const loanField="w-full min-h-12 mt-1 px-3 py-2 rounded-xl bg-[var(--surface-raised)] border border-[var(--divider)] text-[var(--ink)]";
  const moneyValid=(value:string,allowZero=false)=>/^\d+(\.\d{1,2})?$/.test(value)&&Number(value)<=1e10&&(allowZero?Number(value)>=0:Number(value)>0);

  const validate = (): typeof errors => {
    const e: typeof errors = {};
    if (!form.name.trim()) e.name = "Account name is required";
    if (currType.hasBank && !form.bankName.trim() && (!editAccount || form.type!==editAccount.type)) e.bankName = "Please select or enter your bank or institution";
    if(!newLoan&&!legacy&&!form.paymentModes.length)e.paymentModes="Select at least one payment method";
    if(newLoan&&l){
      if(!moneyValid(l.principal)) e.loan="Enter a valid loan amount";
      else if(l.annualRate&&!moneyValid(l.annualRate,true)||Number(l.annualRate)>100) e.loan="Enter an annual interest rate between 0 and 100%";
      else if(!l.receivedDate||l.receivedDate>loanToday()) e.loan="Choose a valid loan received date";
      else if(l.dueDate&&l.dueDate<l.receivedDate) e.loan="Maturity date cannot precede the loan received date";
      else if(l.mode==="existing"&&(!moneyValid(l.opening,true)||Number(l.opening)>Number(l.principal))) e.loan="Enter outstanding principal between zero and the loan amount";
      else if(l.mode==="existing"&&(!l.startDate||l.startDate<l.receivedDate||l.startDate>loanToday())) e.loan="Choose a tracking date between the received date and today";
      else if(l.mode==="new"&&!funding.some(a=>a.id===l.fundingId)) e.loan="Choose the account receiving the loan";
      else if(l.mode==="new"&&receiptLookup==="loading")e.loan="Wait for the receipt check";
      else if(l.mode==="new"&&receiptCandidates.some(t=>t.category_id==="i-loans"&&!t.loan_event)&&!l.receiptId)e.loan="Select the existing receipt to avoid double counting";
      else if(l.mode==="new"&&receiptCandidates.some(t=>t.loan_event==="disbursement")&&!l.confirmDistinctReceipt)e.loan="Confirm this is a separate loan";
      else if(l.terms.model!=="flexible"&&(!l.terms.tenureMonths||!l.annualRate||Number(l.terms.tenureMonths)<1||Number(l.terms.tenureMonths)>600))e.loan="Enter an interest rate and valid tenure";
      else if(["emi","interest_only"].includes(l.terms.model)&&(!l.terms.emiDay||Number(l.terms.emiDay)<1||Number(l.terms.emiDay)>31))e.loan="Choose a monthly payment day (1–31)";
    }
    if (!newLoan && form.openingBalance && (!Number.isFinite(Number(form.openingBalance)) || !/^-?\d+(\.\d{1,2})?$/.test(form.openingBalance.trim())))
      e.openingBalance = "Enter a valid amount";
    setErrors(e);
    return e;
  };

  const handleSave = async () => {
    if(saving)return;
    const e = validate();
    if (Object.keys(e).length === 0) {
      setSaving(true);try{await onSave(form);}finally{setSaving(false);}
    } else {
      toast.error(Object.values(e)[0] || "Please fill in the required fields");
    }
  };

  const isEdit = !!editAccount;

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end"
      style={{ background: "rgba(0,0,0,0.82)", backdropFilter: "blur(16px)" }}
      onClick={saving?undefined:onClose}
    >
      <motion.div
        initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
        transition={{ duration: 0.32, ease: [0.4, 0, 0.2, 1] }}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-md mx-auto rounded-t-[18px]"
        style={{
          background: "var(--surface)",
          border: "1px solid var(--divider)", borderBottom: "none",
          maxHeight: "92vh", overflowY: "auto",
        }}
      >
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-9 h-1 rounded-full bg-ink/15" />
        </div>

        <div className="px-5 pb-8 pt-2">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-ink font-bold" style={{ fontSize: 19 }}>
                {isEdit ? "Edit Account" : "Add Account"}
              </h2>
            </div>
            <button disabled={saving} onClick={onClose}
              className="w-8 h-8 rounded-2xl flex items-center justify-center"
              style={{ background: "var(--divider)", border: "1px solid var(--divider)" }}>
              <X className="w-4 h-4 text-ink/50" />
            </button>
          </div>

            <div className="space-y-4">
              {/* Account Name */}
              <div>
                <label htmlFor="account-name" className="text-ink/40 mb-2 block" style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.6px" }}>ACCOUNT NAME</label>
                <input id="account-name" aria-label="Account name" value={form.name} onChange={e => set("name", e.target.value)}
                  placeholder="e.g. HDFC Savings, Cash…"
                  className="w-full px-4 py-3.5 rounded-2xl text-ink placeholder:text-ink/22 focus:outline-none"
                  style={{
                    background: "color-mix(in srgb, var(--ink) 6%, transparent)",
                    border: `1px solid ${errors.name ? "#EF4444" : form.name ? currType.color + "45" : "var(--divider)"}`,
                    fontSize: 14, transition: "border-color 0.2s",
                  }} />
                {errors.name && <p className="text-rose-400 mt-1" style={{ fontSize: 11 }}>{errors.name}</p>}
              </div>

              {/* Account Type */}
              <div>
                <label className="text-ink/40 mb-2.5 block" style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.6px" }}>ACCOUNT TYPE</label>
                <div className="grid grid-cols-4 gap-2">
                  {(isLegacyDigitalAccount(editAccount?.type)?[...ACCOUNT_TYPES,LEGACY_TYPE]:ACCOUNT_TYPES).filter(t=>!editAccount||((editAccount.type==="loan")=== (t.id==="loan"))).map(t => (
                    <button key={t.id} type="button"
                      onClick={() => setForm(prev=>prev.type===t.id?prev:({...prev,type:t.id,bankName:t.hasBank?prev.bankName:"",color:t.color,paymentModes:accountPaymentMethodsForType(prev.type,t.id,prev.paymentModes)}))} aria-pressed={form.type===t.id}
                      className="flex flex-col items-center gap-1.5 py-3 rounded-2xl transition-all"
                      style={{
                        background: form.type === t.id ? `linear-gradient(135deg,${t.color}28,${t.color}12)` : "color-mix(in srgb, var(--ink) 4%, transparent)",
                        border: form.type === t.id ? `1.5px solid ${t.color}55` : "1px solid var(--divider)",
                        boxShadow: form.type === t.id ? `0 4px 14px ${t.color}20` : "none",
                      }}>
                      <t.icon className="w-[18px] h-[18px]" strokeWidth={1.75} style={{ color: form.type === t.id ? t.color : "color-mix(in srgb, var(--ink) 38%, transparent)" }} />
                      <span style={{ fontSize: 9.5, fontWeight: 700, color: form.type === t.id ? t.color : "color-mix(in srgb, var(--ink) 38%, transparent)", textAlign: "center", lineHeight: 1.3 }}>
                        {t.label.replace(" Account", "").replace(" Wallet", "")}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Bank Name (conditional) */}
              {currType.hasBank && (
                <div>
                  <label className="text-ink/40 mb-2 block" style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.6px" }}>{form.type==="investment"?"BANK / INVESTMENT INSTITUTION":"BANK NAME"}</label>
                  <BankDropdown value={form.bankName} onChange={v => setForm(prev=>({...prev,bankName:v,name:prev.name.trim()?prev.name:v+" "+currType.label.replace(" Account","")}))} accentColor={currType.color} />
                  {errors.bankName && <p className="text-rose-400 mt-1" style={{ fontSize: 11 }}>{errors.bankName}</p>}
                </div>
              )}

              {newLoan&&l&&<section className="space-y-3 rounded-2xl border border-[var(--divider)] p-3" aria-label="Loan details">
                <h3 className="font-semibold text-[var(--ink)]">Loan details</h3>
                <div className="grid grid-cols-2 gap-2">{(["new","existing"] as const).map(mode=><button type="button" key={mode} aria-pressed={l.mode===mode} className="min-h-12 rounded-xl border border-[var(--divider)] text-sm" style={{borderColor:l.mode===mode?currType.color:undefined,color:l.mode===mode?currType.color:undefined}} onClick={()=>setLoan("mode",mode)}>{mode==="new"?"Record loan received":"Already recorded"}</button>)}</div>
                <label className="block text-sm">Loan amount (₹)<input aria-required="true" className={loanField} inputMode="decimal" placeholder="500000" value={l.principal} onChange={e=>setLoan("principal",e.target.value)}/></label>
                <label className="block text-sm">Annual interest rate (%)<input className={loanField} inputMode="decimal" placeholder="e.g. 9.7 (optional)" value={l.annualRate} onChange={e=>setLoan("annualRate",e.target.value)}/></label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="block text-sm"><label htmlFor="loan-received-date">Loan received date</label><DateField id="loan-received-date" label="Loan received date" className={loanField} max={loanToday()} value={l.receivedDate} onChange={value=>setLoan("receivedDate",value)}/></div>
                  <div className="block text-sm"><label htmlFor="loan-maturity-date">Maturity date (optional)</label><DateField id="loan-maturity-date" label="Maturity date" optional className={loanField} min={l.receivedDate} value={l.dueDate} onChange={value=>setLoan("dueDate",value)}/></div>
                </div>
                <label className="block text-sm">Loan type<select className={loanField} value={l.kind} onChange={e=>setLoan("kind",e.target.value)}>{["Gold","Home","Car","Personal","Education","Business","Other"].map(k=><option key={k}>{k}</option>)}</select></label>
                <label className="block text-sm">Loan account reference (last 4, optional)<input className={loanField} value={l.reference} maxLength={4} onChange={e=>setLoan("reference",e.target.value.replace(/[^a-zA-Z0-9]/g,""))}/></label>
                {l.mode==="new"?<label className="block text-sm">Receive into account<select aria-required="true" className={loanField} value={l.fundingId} onChange={e=>setLoan("fundingId",e.target.value)}><option value="">Select receiving account</option>{funding.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>:<>
                  <label className="block text-sm">Outstanding principal (₹)<input aria-required="true" className={loanField} inputMode="decimal" value={l.opening} onChange={e=>setLoan("opening",e.target.value)}/></label>
                  <div className="block text-sm"><label htmlFor="loan-tracking-date">Tracking start date</label><DateField id="loan-tracking-date" label="Tracking start date" className={loanField} min={l.receivedDate} max={loanToday()} value={l.startDate} onChange={value=>setLoan("startDate",value)}/></div>
                </>}
                <LoanTermsFields terms={l.terms} onChange={v=>setLoan("terms",v)} principal={Number(l.mode==="existing"?l.opening:l.principal)} rate={l.annualRate===""?null:Number(l.annualRate)} existing={l.mode==="existing"}/>
                {l.mode==="new"&&receiptCandidates.some(t=>!t.loan_event)&&<label className="block text-sm">Existing recorded income (link only if this is the loan receipt)<select className={loanField} value={l.receiptId} onChange={e=>setLoan("receiptId",e.target.value)}><option value="">New receipt</option>{receiptCandidates.filter(t=>!t.loan_event).map(t=><option key={t.id} value={t.id}>{t.note||t.category_name||"Income"} · ₹{Number(t.amount).toLocaleString("en-IN")}</option>)}</select></label>}
                {l.mode==="new"&&receiptCandidates.some(t=>t.loan_event==="disbursement")&&<label className="flex gap-2 text-xs"><input type="checkbox" checked={l.confirmDistinctReceipt} onChange={e=>setLoan("confirmDistinctReceipt",e.target.checked)}/>This is a different loan receipt with the same date and amount.</label>}
                {receiptLookup==="error"&&<p className="text-xs text-[var(--ink-muted)]">Receipt check unavailable; server will still check for duplicates.</p>}
                <p className="text-xs text-[var(--ink-muted)]">{l.mode==="new"?"Creates one bank inflow and an equal loan liability. Do not separately enter the same receipt.":"Records the balance without crediting your bank again. Interest estimates begin at the tracking start date."} Interest is an estimate, not a lender statement.</p>
                {errors.loan&&<p role="alert" className="text-xs text-rose-400">{errors.loan}</p>}
              </section>}
              {!newLoan&&(legacy?<p className="rounded-xl px-3 py-3 text-xs leading-relaxed text-ink/70" style={{background:"var(--surface-raised)"}}>This is an existing digital account. Its balance and history are preserved. For new UPI payments, choose the actual bank account. To reconcile old entries, edit their account individually; changing the type here does not merge accounts.</p>:(
                <AccountPaymentMethods type={form.type} selected={form.paymentModes} accent={currType.color} disabled={saving} error={errors.paymentModes}
                  onChange={methods=>{set("paymentModes",methods);setErrors(prev=>({...prev,paymentModes:undefined}));}}/>
              ))}
              {!newLoan&&<div><label htmlFor="opening-balance" className="text-ink/40 mb-2 block" style={{fontSize:11,fontWeight:700,letterSpacing:"0.6px"}}>OPENING BALANCE (OPTIONAL)</label><input id="opening-balance" type="text" inputMode="decimal" value={form.openingBalance} onChange={e=>set("openingBalance",e.target.value)} placeholder="₹0.00" className="w-full px-4 py-3.5 rounded-2xl text-ink" style={{background:"var(--surface-raised)",border:"1px solid var(--divider)"}}/><p className="text-xs text-ink/50 mt-1">Enter the actual opening balance, before recorded transactions. Changing it recalculates the account, not monthly income. Debt can be negative.</p>{errors.openingBalance&&<p className="text-xs text-rose-400">{errors.openingBalance}</p>}</div>}

              {/* Action Buttons */}
              <div className="flex gap-3 pt-1">
                <button type="button" disabled={saving} onClick={onClose}
                  className="flex-1 py-4 rounded-2xl font-semibold text-ink/50"
                  style={{ background: "color-mix(in srgb, var(--ink) 6%, transparent)", border: "1px solid var(--divider)", fontSize: 14 }}>
                  Cancel
                </button>
                <motion.button whileTap={{ scale: 0.97 }} type="button" disabled={saving} onClick={handleSave}
                  className="flex-1 py-4 rounded-2xl text-ink font-bold"
                  style={{
                    fontSize: 14,
                    background: `linear-gradient(135deg,${currType.color} 0%,${currType.color}bb 100%)`,
                    boxShadow: `0 6px 22px ${currType.color}48`,
                  }}>
                  {saving?"Saving…":isEdit ? "Save Changes" : "Add Account"}
                </motion.button>
              </div>
            </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Filter Sheet ──────────────────────────────────────────────────────────────
function FilterSheet({ filter, onFilter, onClose }: {
  filter: AccountType | "all"; onFilter: (t: AccountType | "all") => void; onClose: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end"
      style={{ background: "rgba(0,0,0,0.75)", backdropFilter: "blur(12px)" }}
      onClick={onClose}
    >
      <motion.div
        initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
        transition={{ duration: 0.28, ease: [0.4, 0, 0.2, 1] }}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-md mx-auto rounded-t-[18px] p-5"
        style={{ background: "var(--surface)", border: "1px solid var(--divider)", borderBottom: "none" }}
      >
        <div className="flex justify-center mb-4">
          <div className="w-9 h-1 rounded-full bg-ink/15" />
        </div>
        <p className="text-ink font-bold mb-4" style={{ fontSize: 17 }}>Filter Accounts</p>
        <div className="space-y-2">
          {[{ id: "all" as const, label: "All Accounts", icon: LayoutGrid as IconType, color: "#D4A24C" },
          ...ACCOUNT_TYPES.map(t => ({ id: t.id as AccountType | "all", label: t.label, icon: t.icon, color: t.color }))
          ].map(opt => (
            <motion.button key={opt.id} whileTap={{ scale: 0.97 }} onClick={() => { onFilter(opt.id as AccountType | "all"); onClose(); }}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-[14px] transition-all"
              style={{
                background: filter === opt.id ? `${opt.color}18` : "color-mix(in srgb, var(--ink) 4%, transparent)",
                border: filter === opt.id ? `1px solid ${opt.color}45` : "1px solid var(--divider)",
              }}>
              <opt.icon className="w-[18px] h-[18px]" strokeWidth={1.75} style={{ color: opt.color }} />
              <span style={{ fontSize: 14, fontWeight: 600, color: filter === opt.id ? opt.color : "color-mix(in srgb, var(--ink) 65%, transparent)" }}>{opt.label}</span>
              {filter === opt.id && <Check className="w-4 h-4 ml-auto" strokeWidth={1.75} style={{ color: opt.color }} />}
            </motion.button>
          ))}
        </div>
        <button onClick={onClose}
          className="w-full mt-4 py-3.5 rounded-2xl text-ink/50 font-semibold"
          style={{ background: "color-mix(in srgb, var(--ink) 5%, transparent)", border: "1px solid var(--divider)", fontSize: 14 }}>
          Close
        </button>
      </motion.div>
    </motion.div>
  );
}

// ─── Delete Confirm ─────────────────────────────────────────────────────────────
function DeleteModal({ name, onClose, onConfirm }: { name: string; onClose: () => void; onConfirm: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center px-6"
      style={{ background: "rgba(0,0,0,0.82)", backdropFilter: "blur(16px)" }}
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.86, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.86, opacity: 0 }} transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-sm rounded-[18px] p-6"
        style={{ background: "var(--surface)", border: "1px solid var(--divider)" }}
      >
        <div className="w-14 h-14 rounded-[14px] mx-auto mb-4 flex items-center justify-center"
          style={{ background: "var(--expense-chip)" }}>
          <Trash2 className="w-6 h-6" strokeWidth={1.75} style={{ color: "var(--expense)" }} />
        </div>
        <h3 className="text-ink font-bold text-center mb-2" style={{ fontSize: 17 }}>Delete Account?</h3>
        <p className="text-ink/42 text-center mb-6 leading-relaxed" style={{ fontSize: 13 }}>
          <span className="text-ink/68 font-medium">"{name}"</span> will be removed only if it has no linked transactions. Its opening balance will also be removed.
        </p>
        <div className="flex gap-3">
          <button onClick={onClose}
            className="flex-1 py-3.5 rounded-2xl font-semibold text-ink/50"
            style={{ background: "color-mix(in srgb, var(--ink) 6%, transparent)", border: "1px solid var(--divider)", fontSize: 14 }}>
            Cancel
          </button>
          <motion.button whileTap={{ scale: 0.96 }} onClick={onConfirm}
            className="flex-1 py-3.5 rounded-[14px] font-bold"
            style={{ background: "var(--coral)", color: "#241310", fontSize: 14 }}>
            Delete
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Main Screen ───────────────────────────────────────────────────────────────
export function AccountsScreen() {
  const navigate=useNavigate(),location=useLocation();
  const [source,setSource]=useState(""),[target,setTarget]=useState(""),[preview,setPreview]=useState<any>(null),[reconBusy,setReconBusy]=useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loanRevision,setLoanRevision]=useState(0);
  const [initialType,setInitialType]=useState<AccountType>(location.state?.loanAction==="create"?"loan":"savings");
  const [modal, setModal] = useState<"add" | "edit" | null>(location.state?.createAccount||location.state?.loanAction==="create"?"add":null);
  const [editTarget, setEditTarget] = useState<Account | null>(null);
  const [delTarget, setDelTarget] = useState<Account | null>(null);
  const [showFilter, setShowFilter] = useState(false);
  const [filter, setFilter] = useState<AccountType | "all">("all");
  const [search, setSearch] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [showBal, setShowBal] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [accountsError,setAccountsError]=useState(false);
  const [showUpgradeGate, setShowUpgradeGate] = useState(false);

  const handleSyncBankClick = () => toast.info("Live bank synchronization is not available. Add accounts and transactions manually.");
  // ── LOAD API DATA ────────────────────────────────────────────────────────────
  const fetchAccounts = async () => {
    try {
      setIsLoading(true);setAccountsError(false);
      const data = await accountsAPI.getAll();
      const mapped: Account[] = data.map((a: any) => ({
        id: a.id,
        name: a.name,
        type: a.type || "savings",
        bankName: a.bank_name || undefined,
        loanTracked: !!a.loan_details,openingBalance:Number(a.opening_balance??0),
        balance: parseFloat(a.balance || "0"),
        color: a.color || "#4895EF",
        trackBalance: true, // Not tracked in backend
        isPrimary: false,   // Not tracked in backend
        paymentModes: Array.isArray(a.payment_modes)?a.payment_modes.filter(isPaymentMethod):[],
        hasConfiguredModes:Array.isArray(a.payment_modes),
        isCustom: true
      }));
      setAccounts(mapped);
    } catch (err) {
      console.error(err);
      setAccountsError(true);toast.error("Failed to load accounts");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  // ── CRUD ─────────────────────────────────────────────────────────────────────
  const saveAccount = async (form: FormState) => {
    try {
      if (modal === "edit" && editTarget) {
        // An explicit opening balance correction is not the computed running balance.
        const changedOpening=form.openingBalance!==""&&Number(form.openingBalance)!==editTarget.openingBalance;
        if(changedOpening&&!window.confirm("Correct the opening balance? This recalculates the account across its recorded history without adding income."))return;
        await accountsAPI.update(editTarget.id, {
          name: form.name,
          ...(changedOpening?{balance:Number(form.openingBalance)}:{}),
          type: isLegacyDigitalAccount(form.type)?editTarget.type:form.type,
          bank_name: form.bankName.trim()||null,
          payment_modes: form.paymentModes,
          color: form.color,
          icon: "🏦",
          // balance intentionally omitted — keep the original opening balance
        });
        toast.success("Account updated");
      } else {
        if(form.type==="loan"){await loansAPI.create(loanPayload(form));toast.success("Loan account created");await fetchAccounts();setLoanRevision(v=>v+1);setModal(null);setInitialType("savings");return;}
        // Create: opening balance is set once and never changed by edits
        const balance = form.trackBalance && form.openingBalance
          ? parseFloat(form.openingBalance) || 0 : 0;
        const created=await accountsAPI.create({
          name: form.name,
          type: form.type,
          bank_name: form.bankName.trim()||null,
          payment_modes: form.paymentModes,
          balance: balance,
          color: form.color,
          icon: "🏦",
          parent_id: undefined
        });
        toast.success("Account created");
        if(location.state?.firstRun){navigate("/dashboard/add-transaction",{replace:true,state:{prefill:{account_id:created.id,type:"expense"}}});return;}
      }
      await fetchAccounts();
      setModal(null); setEditTarget(null);
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "";
      toast.error(
        !msg || msg === "Failed to fetch"
          ? "Couldn't reach the server. Check your connection and try again."
          : msg.startsWith("API Error")
            ? `Failed to save account (${msg.replace("API Error: ", "error ")})`
            : msg
      );
    }
  };

  const deleteAccount = async () => {
    if (!delTarget) return;
    try {
      await accountsAPI.delete(delTarget.id);
      toast.success("Account deleted");
      fetchAccounts();
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Failed to delete account");
    }
    setDelTarget(null);
  };

  const togglePrimary = (id: string) => {
    setAccounts(p => p.map(a => ({ ...a, isPrimary: a.id === id ? !a.isPrimary : a.isPrimary === true && a.id !== id ? false : a.isPrimary })));
  };

  // ── Filter ────────────────────────────────────────────────────────────────────
  const q = search.toLowerCase().trim();
  const visible = accounts.filter(a =>
    !a.loanTracked && (filter === "all" || a.type === filter) &&
    (!q || a.name.toLowerCase().includes(q) || a.bankName?.toLowerCase().includes(q))
  );

  return (
    <div className="relative pb-32"
      style={{ background: "var(--bg-deep)", minHeight: "calc(100vh - 56px)" }}>

      {/* Top glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-72 h-28 pointer-events-none"
        style={{ background: "radial-gradient(ellipse at 50% 0%,rgba(212,162,76,0.11) 0%,transparent 70%)" }} />

      {accounts.some(a=>isLegacyDigitalAccount(a.type))&&<section className="relative z-10 mx-4 my-3 rounded-2xl bg-[var(--surface)] p-4 space-y-3"><h3 className="font-semibold">Reconcile legacy UPI history</h3><p className="text-sm text-ink/75">Only move entries if they all belong to the same actual account. No money is created or deducted.</p><select aria-label="Legacy account" className="w-full min-h-11 bg-[var(--bg-deep)] rounded-xl p-2" value={source} onChange={e=>{setSource(e.target.value);setPreview(null);}}><option value="">Select legacy account</option>{accounts.filter(a=>isLegacyDigitalAccount(a.type)).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select><select aria-label="Actual bank account" className="w-full min-h-11 bg-[var(--bg-deep)] rounded-xl p-2" value={target} onChange={e=>{setTarget(e.target.value);setPreview(null);}}><option value="">Select actual account</option>{accounts.filter(a=>!isLegacyDigitalAccount(a.type)).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select>{preview&&<p className="text-sm">Move {preview.count} entries (net ₹{preview.closing}) from {preview.source} to {preview.target}. The legacy account remains at zero. Payment methods are preserved.</p>}<button className="w-full min-h-11 rounded-xl bg-[var(--gold)] text-black font-semibold" disabled={!source||!target||reconBusy} onClick={async()=>{setReconBusy(true);try{const r=await accountsAPI.reconcile(source,target,!!preview,preview);if(preview){toast.success(r.message);setPreview(null);await fetchAccounts();}else setPreview(r);}catch(e:any){toast.error(e.message);setPreview(null);}finally{setReconBusy(false);}}}>{preview?"Confirm move":"Preview reconciliation"}</button></section>}
      {/* ── Search bar ── */}
      <AnimatePresence>
        {showSearch && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }}
            className="px-4 pt-3 overflow-hidden">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink/35" />
              <input autoFocus value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Search accounts…"
                className="w-full pl-10 pr-9 py-3 rounded-2xl text-ink placeholder:text-ink/25 focus:outline-none"
                style={{ background: "var(--divider)", border: "1px solid rgba(212,162,76,0.28)", fontSize: 13 }} />
              {search && (
                <button onClick={() => setSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-ink/10 flex items-center justify-center">
                  <X className="w-3 h-3 text-ink/60" />
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Top row: search toggle + filter ── */}
      <div className="px-4 pt-3 pb-3 flex flex-wrap gap-2 items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-[#D4A24C]" />
          <p className="text-ink/35" style={{ fontSize: 11, fontWeight: 500 }}>
            {visible.length} {visible.length === 1 ? "account" : "accounts"}
            {filter !== "all" && ` · ${ACCOUNT_TYPES.find(t => t.id === filter)?.label}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Add account" onClick={() => { setEditTarget(null); if(!hasPremium(authAPI.getCurrentUser())&&accounts.some(a=>!isLegacyDigitalAccount(a.type)))setShowUpgradeGate(true);else setModal("add"); }} className="min-h-9 px-2.5 rounded-xl bg-[var(--gold)] text-[#241B0A] text-xs font-semibold flex items-center gap-1"><Plus className="w-4 h-4" aria-hidden="true"/> Add account</button>
          <button aria-label="Search accounts" onClick={() => { setShowSearch(v => !v); if (showSearch) setSearch(""); }}
            className="w-8 h-8 rounded-xl flex items-center justify-center transition-all"
            style={{
              background: showSearch ? "rgba(212,162,76,0.22)" : "color-mix(in srgb, var(--ink) 6%, transparent)",
              border: `1px solid ${showSearch ? "rgba(212,162,76,0.45)" : "var(--divider)"}`,
            }}>
            <Search className="w-4 h-4" style={{ color: showSearch ? "#D4A24C" : "color-mix(in srgb, var(--ink) 38%, transparent)" }} />
          </button>
          <button aria-label="Filter accounts" onClick={() => setShowFilter(true)}
            className="w-8 h-8 rounded-xl flex items-center justify-center transition-all"
            style={{
              background: filter !== "all" ? "rgba(212,162,76,0.22)" : "color-mix(in srgb, var(--ink) 6%, transparent)",
              border: `1px solid ${filter !== "all" ? "rgba(212,162,76,0.45)" : "var(--divider)"}`,
            }}>
            <SlidersHorizontal className="w-4 h-4" style={{ color: filter !== "all" ? "#D4A24C" : "color-mix(in srgb, var(--ink) 38%, transparent)" }} />
          </button>
        </div>
      </div>

      {/* ── Net Worth Banner ── */}
      <AccountBalanceBanner accounts={accounts} visible={showBal} onToggle={() => setShowBal(v => !v)} loading={isLoading} error={accountsError}/>

      {(filter==="all"||filter==="loan")&&<LoanPanel accounts={accounts} visible={showBal} onChanged={fetchAccounts} openRequest={location.state?.loanAction==="repay"?"repay":undefined} refreshToken={loanRevision} editRequest={location.state?.loanPaymentRequest?{loanId:location.state.loanId,request:location.state.loanPaymentRequest}:undefined} onAddLoan={()=>{setInitialType("loan");setModal("add");}}/>}
      {/* ── Account List ── */}
      <div className="px-4 space-y-2.5 pb-4">
        {isLoading && (
          <LoadingRows label="Loading accounts" count={3}/>
        )}

        {!isLoading && visible.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 gap-4">
            <div className="w-16 h-16 rounded-[14px] flex items-center justify-center"
              style={{ background: "var(--surface-raised)", border: "1px solid var(--divider)" }}>
              {search ? <Search className="w-6 h-6" strokeWidth={1.75} style={{ color: "var(--ink-faint)" }} /> : <Landmark className="w-6 h-6" strokeWidth={1.75} style={{ color: "var(--ink-faint)" }} />}
            </div>
            <p className="text-ink/38 text-center" style={{ fontSize: 14 }}>
              {search ? `No results for "${search}"` : filter !== "all" ? "No accounts of this type" : "No accounts yet"}
            </p>
            {!search && filter === "all" && (
              <motion.button whileTap={{ scale: 0.96 }} onClick={() => !hasPremium(authAPI.getCurrentUser())&&accounts.some(a=>!isLegacyDigitalAccount(a.type))?setShowUpgradeGate(true):setModal("add")}
                className="flex items-center gap-2 px-5 py-3 rounded-[14px]"
                style={{ background: "var(--gold)", boxShadow: "0 6px 20px rgba(212,162,76,0.4)" }}>
                <Plus className="w-4 h-4" strokeWidth={1.75} style={{ color: "#241B0A" }} />
                <span className="font-bold" style={{ fontSize: 14, color: "#241B0A" }}>Add First Account</span>
              </motion.button>
            )}
          </div>
        )}

        <AnimatePresence mode="popLayout">
          {!isLoading && visible.map(acc => (
            <motion.div key={acc.id} layout
              initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }} transition={{ duration: 0.22 }}>
              <AccountCard
                account={acc} visible={showBal}
                onEdit={() => { setEditTarget(acc); setModal("edit"); }}
                onDelete={() => setDelTarget(acc)}
                onTogglePrimary={() => togglePrimary(acc.id)}
              />
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Type overview strip */}
        {visible.length > 0 && filter === "all" && !search && (
          <div className="pt-2">
            <p className="text-ink/28 mb-3" style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.5px" }}>BY TYPE</p>
            <div className="grid grid-cols-4 gap-2">
              {ACCOUNT_TYPES.filter(t => accounts.some(a => a.type === t.id)).map(t => {
                const cnt = accounts.filter(a => a.type === t.id).length;
                return (
                  <motion.button key={t.id} whileTap={{ scale: 0.94 }} onClick={() => setFilter(t.id)}
                    className="flex flex-col items-center gap-1.5 py-3 rounded-[14px]"
                    style={{ background: `${t.color}12`, border: `1px solid ${t.color}25` }}>
                    <t.icon className="w-5 h-5" strokeWidth={1.75} style={{ color: t.color }} />
                    <span className="font-fraunces tabular-nums" style={{ fontSize: 11, fontWeight: 700, color: t.color }}>{cnt}</span>
                    <span style={{ fontSize: 9.5, color: "var(--ink-muted)", textAlign: "center", lineHeight: 1.2 }}>
                      {t.label.replace(" Account", "").replace(" Wallet", "")}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ── Modals ── */}
      <AnimatePresence>
        {(modal === "add" || modal === "edit") && (
          <AccountModal key="acc-modal"
            editAccount={modal === "edit" ? editTarget : null}
            accounts={accounts} initialType={initialType}
            onClose={() => { setModal(null); setEditTarget(null); setInitialType("savings"); }}
            onSave={saveAccount}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {delTarget && (
          <DeleteModal key="del-modal" name={delTarget.name}
            onClose={() => setDelTarget(null)} onConfirm={deleteAccount} />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showFilter && (
          <FilterSheet key="filter" filter={filter}
            onFilter={setFilter} onClose={() => setShowFilter(false)} />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showUpgradeGate && (
          <div className="fixed inset-0 z-55 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm shadow-2xl" onClick={() => setShowUpgradeGate(false)} />
            <div className="relative max-w-sm w-full">
              <PremiumFeatureGate
                featureName="Additional accounts"
                requiredTier="Premium"
                benefits={[
                  "Track more than one bank or cash account",
                  "Keep salary, savings and investment accounts separate",
                  "Use the six-month launch offer to unlock full access"
                ]}
                onUnlock={() => setShowUpgradeGate(false)}
              >
                <div className="hidden" />
              </PremiumFeatureGate>
            </div>
          </div>
        )}
      </AnimatePresence>

      <style>{`
        @keyframes accFabBreathe {
          0%,100% { box-shadow: 0 8px 32px rgba(212,162,76,0.58); transform: scale(1); }
          50%      { box-shadow: 0 8px 52px rgba(212,162,76,0.88), 0 0 0 10px rgba(212,162,76,0.10); transform: scale(1.055); }
        }
      `}</style>
    </div>
  );
}



