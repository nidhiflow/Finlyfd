import { useState, useEffect } from "react";
import { useAccess } from "../context/AccessContext";
import { motion } from "motion/react";
import { useNavigate } from "react-router";
import { User, Moon, Sun, DollarSign, Calendar as CalendarIcon, Download, Shield, Cloud, Key, LogOut, Trash2, ChevronRight, Crown, Camera, RefreshCw, Tag } from "lucide-react";
import { toast } from "sonner";
import { authAPI, transactionsAPI, accountsAPI, categoriesAPI, budgetsAPI, savingsGoalsAPI, settingsAPI, autoBackupAPI, couponsAPI, type BackupFrequency, type DriveBackupStatus } from "../services/api";
import { localAuthService } from "../services/authLocal";
import { exportTransactionsPDF } from "../utils/pdf";
import { CouponSuccessModal } from "../components/CouponSuccessModal";
import { LegalLinks } from "../components/LegalLinks";
import { ReportDownloadDialog } from "../components/ReportDownloadDialog";
import { DateRangePicker } from "../components/DateRangePicker";

export function SettingsScreen() {
  const navigate = useNavigate();
  const {access,premium}=useAccess();
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem("finly-theme");
    return saved !== "light"; // default to dark
  });
  const [currency, setCurrency] = useState("INR");
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [showExportRange, setShowExportRange] = useState(false);
  const [showReportDownload,setShowReportDownload]=useState(false);
  const [weekStart, setWeekStart] = useState("Sunday");
  const [dashboardRefresh, setDashboardRefresh] = useState(() => {
    const saved = localStorage.getItem("finly-dashboard-refresh");
    return saved ? saved.charAt(0).toUpperCase() + saved.slice(1) : "Monthly";
  });
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteCode,setDeleteCode]=useState("");
  const [sendingDeleteCode,setSendingDeleteCode]=useState(false);
  const [deleteCodeSent,setDeleteCodeSent]=useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [showWeekModal, setShowWeekModal] = useState(false);
  const [showDashboardRefreshModal, setShowDashboardRefreshModal] = useState(false);
  const [currentUser, setCurrentUser] = useState(() => authAPI.getCurrentUser());
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profilePhoto, setProfilePhoto] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [showCouponModal, setShowCouponModal] = useState(false);
  const [redeemedCode, setRedeemedCode] = useState("PG1011");
  const [expiresAt, setExpiresAt] = useState<string | undefined>();

  // Google Drive state variables
  const [isGDriveConnected,setIsGDriveConnected] = useState(false);
  const [driveConfigured,setDriveConfigured] = useState(false);
  const [showGDriveModal, setShowGDriveModal] = useState(false);
  const [backupFiles, setBackupFiles] = useState<any[]>([]);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  // Automatic (server-side, daily) Google Drive backup state
  const [isAutoBackupConnected, setIsAutoBackupConnected] = useState(false);
  const [isAutoBackupLoading, setIsAutoBackupLoading] = useState(false);
  const [driveStatus,setDriveStatus]=useState<DriveBackupStatus|null>(null);
  const refreshDriveStatus=async()=>{
    try{const res=await autoBackupAPI.getStatus();setDriveStatus(res);setIsAutoBackupConnected(!!res.connected);setIsGDriveConnected(!!res.connected);setDriveConfigured(!!res.configured);}catch{}
  };
  const saveSchedule=async(frequency:BackupFrequency)=>{
    setIsAutoBackupLoading(true);
    try{await autoBackupAPI.schedule(frequency);await refreshDriveStatus();toast.success(frequency==="off"?"Scheduled backups paused":"Backup schedule saved");}
    catch(e:any){toast.error(e?.message||"Unable to save schedule");}finally{setIsAutoBackupLoading(false);}
  };

  useEffect(() => {
    settingsAPI.getAll().then(data => {
      const day = Number(data?.startDayOfWeek);
      if ([0,1,6].includes(day)) setWeekStart(day === 1 ? "Monday" : day === 6 ? "Saturday" : "Sunday");
    }).catch(() => {});
    void refreshDriveStatus();
    localStorage.removeItem("google_access_token");

    // Handle the redirect back from Google's consent screen (?gdrive=connected|error)
    const params = new URLSearchParams(window.location.search);
    const gdrive = params.get("gdrive");
    if (gdrive === "connected") {
      toast.success("Google Drive connected. Choose your backup schedule.");
      setShowGDriveModal(true);void fetchBackups();
      setIsAutoBackupConnected(true); setIsGDriveConnected(true);
    } else if (gdrive === "error") {
      toast.error("Google Drive connection failed. Please try again.");
    }
    if (gdrive) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const handleConnectAutoBackup = async () => {
    try {setIsAutoBackupLoading(true);const {url}=await autoBackupAPI.connect();window.location.assign(url);}
    catch(e:any){toast.error(e?.message||"Google Drive is unavailable");} finally{setIsAutoBackupLoading(false);}
  };

  const handleDisconnectAutoBackup = async () => {
    try {
      setIsAutoBackupLoading(true);
      await autoBackupAPI.disconnect();
      setIsAutoBackupConnected(false);setIsGDriveConnected(false);setBackupFiles([]);
      toast.success("Google Drive disconnected");await refreshDriveStatus();
    } catch (e: any) {
      toast.error(e?.message || "Failed to disconnect");
    } finally {
      setIsAutoBackupLoading(false);
    }
  };

  const handleRunAutoBackupNow = async () => {
    try {
      setIsAutoBackupLoading(true);
      await autoBackupAPI.runNow();
      toast.success("Backup uploaded to Google Drive");await refreshDriveStatus();
    } catch (e: any) {
      toast.error(e?.message || "Backup failed");
    } finally {
      setIsAutoBackupLoading(false);
    }
  };

  const fetchBackups = async () => {
    try {const {files}=await autoBackupAPI.list();setBackupFiles(files);}
    catch(e:any){toast.error(e?.message||"Failed to retrieve backups");}
  };
  const handleOpenGDriveModal = () => {setShowGDriveModal(true);if(isGDriveConnected)void fetchBackups();};
  const handleConnectGDrive=handleConnectAutoBackup;
  const handleDisconnectGDrive=handleDisconnectAutoBackup;
  const handleBackupNow=async()=>{
    try{setIsBackingUp(true);await autoBackupAPI.runNow();toast.success("Backup uploaded to Google Drive");await refreshDriveStatus();await fetchBackups();}
    catch(e:any){toast.error(e?.message||"Backup failed");}finally{setIsBackingUp(false);}
  };

  const handleLocalBackupDownload = async () => {
    try {
      toast.loading("Preparing backup file...");
      const backupData = await settingsAPI.backup();
      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `finly-backup-${new Date().toISOString().split("T")[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.dismiss();
      toast.success("Backup file downloaded — keep it safe for disaster recovery");
    } catch (e: any) {
      toast.dismiss();
      toast.error(e?.message || "Failed to prepare backup file");
    }
  };

  const previewAndRestore=async(backupData:any)=>{
    let legacyMode:string|undefined;
    if(backupData?.version==="1.0.0"){
      const mode=window.prompt('Legacy backup: type "opening" for an old automatic Drive backup, or "computed" for an old manually downloaded backup. Cancel if unsure.');
      if(mode!=="opening"&&mode!=="computed"){toast.info("Restore cancelled");return false;}
      legacyMode=mode;
    }
    const recover=Boolean(backupData?.owner_id&&backupData.owner_id!==authAPI.getCurrentUser()?.id);
    if(recover&&!window.confirm("Recover records from a previous Finly account into this verified, empty account? Only use a backup you own. Your previous login and subscription will not be transferred."))return false;
    const {summary,warnings}=await settingsAPI.previewRestore(backupData,legacyMode,recover);
    const message=[`Backup version: ${summary.version}`,`Accounts: ${summary.accounts} | Transactions: ${summary.transactions} | Budgets: ${summary.budgets} | Goals: ${summary.goals}`,`Opening balance total: ₹${Number(summary.openingBalanceTotal).toLocaleString("en-IN")}`,...(warnings||[]),"Restoring replaces current financial records. Download a current backup first. Proceed?"].join("\n\n");
    if(!window.confirm(message))return false;
    await settingsAPI.restore(backupData,legacyMode,recover);return true;
  };
  const handleLocalRestoreFile=async(e:React.ChangeEvent<HTMLInputElement>)=>{
    const file=e.target.files?.[0];e.target.value="";if(!file)return;
    if(file.size>40*1024*1024){toast.error("Backup exceeds 40 MB");return;}
    try{setIsRestoring(true);const data=JSON.parse(await file.text());if(await previewAndRestore(data)){toast.success("Data restored successfully");window.location.reload();}}
    catch(e:any){toast.error(e?.message||"Invalid backup");}finally{setIsRestoring(false);}
  };
  const handleRestoreBackup=async(fileId:string)=>{
    try{setIsRestoring(true);const data=await autoBackupAPI.download(fileId);if(await previewAndRestore(data)){toast.success("Data restored successfully");setShowGDriveModal(false);window.location.reload();}}
    catch(e:any){toast.error(e?.message||"Could not restore backup");}finally{setIsRestoring(false);}
  };

  const handleOpenProfileModal = () => {
    setProfileName(currentUser?.name || "");
    setProfileEmail(currentUser?.email || "");
    setProfilePhone(currentUser?.phone || "");
    setProfilePhoto(currentUser?.photo || "");
    setShowProfileModal(true);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      toast.error("Image size must be less than 2MB");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setProfilePhoto(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async () => {
    if (!profileName.trim()) {
      toast.error("Name is required");
      return;
    }

    try {
      setIsUpdating(true);
      toast.loading("Updating profile...");
      const res = await authAPI.updateProfile({
        name: profileName,
        email: profileEmail || undefined,
        phone: profilePhone || undefined,
        photo: profilePhoto || undefined,
      });
      toast.dismiss();
      if (res && res.message) {
        toast.success(res.message);
        setCurrentUser(authAPI.getCurrentUser());
        setShowProfileModal(false);
      } else {
        toast.error("Profile update failed");
      }
    } catch (e: any) {
      toast.dismiss();
      toast.error(e?.message || "Failed to update profile");
    } finally {
      setIsUpdating(false);
    }
  };

  // Apply theme on mount and change
  useEffect(() => {
    const theme = darkMode ? "dark" : "light";
    localStorage.setItem("finly-theme", theme);
    document.documentElement.setAttribute("data-theme", theme);
    // Toggle class for CSS
    if (darkMode) {
      document.documentElement.classList.remove("light-mode");
      document.documentElement.classList.add("dark-mode");
    } else {
      document.documentElement.classList.remove("dark-mode");
      document.documentElement.classList.add("light-mode");
    }
  }, [darkMode]);

  const handleThemeToggle = () => {
    setDarkMode(!darkMode);
    toast.success(darkMode ? "Light mode enabled" : "Dark mode enabled");
  };

  const handleRedeemCoupon = async () => {
    if (!couponCode.trim()) {
      toast.error("Enter a coupon code first");
      return;
    }
    const code = couponCode.trim().toUpperCase();
    try {
      setIsRedeeming(true);
      const res = await couponsAPI.redeem(code);
      if (res?.user) {
        localStorage.setItem("user", JSON.stringify(res.user));
        setCurrentUser(res.user);
        setExpiresAt(res.user.subscription_expires_at);
      }
      setRedeemedCode(code);
      setCouponCode("");
      setShowCouponModal(true);
    } catch (e: any) {
      toast.error(e?.message || "Failed to redeem coupon");
    } finally {
      setIsRedeeming(false);
    }
  };

  const handleLogout = () => {
    authAPI.logout();
    navigate("/login");
    toast.success("Logged out successfully");
  };

  const handleDeleteAccount = async () => {
    if (isDeletingAccount) return;
    setIsDeletingAccount(true);
    try {
      // Only treat the account as deleted once the server confirms it — apiCall throws on any non-2xx.
      await authAPI.deleteAccount(deleteCode);
    } catch (e: any) {
      toast.error(e?.message || "Couldn't delete your account. Please try again.");
      setIsDeletingAccount(false);
      return;
    }

    // The account is gone server-side; clear everything this device kept for it.
    authAPI.logout();
    localAuthService.clearAll();
    ["google_access_token", "finly-google-client-id", "gdrive_mode", "gdrive_user"].forEach((k) =>
      localStorage.removeItem(k)
    );
    setShowDeleteModal(false);
    setIsDeletingAccount(false);
    navigate("/login");
    toast.success("Account deleted");
  };

  const handleExportCSV = async (range?: { startDate: string; endDate: string }) => {
    try {
      toast.loading("Exporting data...");
      const [transactions, accounts, categories] = await Promise.all([
        transactionsAPI.getAll(range || {}),
        accountsAPI.getAll(),
        categoriesAPI.getAll(),
      ]);

      if (!Array.isArray(transactions)) {
        throw new Error("Transactions is not an array");
      }
      if (!Array.isArray(accounts)) {
        throw new Error("Accounts is not an array");
      }
      if (!Array.isArray(categories)) {
        throw new Error("Categories is not an array");
      }

      if (transactions.length === 0) {
        toast.dismiss();
        toast.error("No transactions to export");
        return;
      }

      const accountNameById = new Map((accounts || []).map((a: any) => [a.id, a.name]));
      const categoryNameById = new Map((categories || []).map((c: any) => [c.id, c.name]));
      // Generate CSV
      const cell = (value: unknown) => {
        const text = String(value ?? "");
        // Protect spreadsheet users from formula injection in editable notes/names.
        const safe = /^[=+@\-\t\r]/.test(text) ? "'" + text : text;
        return '"' + safe.replace(/"/g, '""') + '"';
      };
      const headers = ["Date", "Type", "Amount", "Note", "Category", "Account", "Destination account"];
      const rows = transactions.map((t: any) => [
        cell(t.date),
        cell(t.type),
        String(Number(t.amount || 0)),
        cell(t.note || t.description || ""),
        cell(categoryNameById.get(t.category_id) || t.category_id || ""),
        cell(accountNameById.get(t.account_id) || ""),
        cell(accountNameById.get(t.to_account_id) || ""),
      ]);
      const csv = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `finly-transactions-${new Date().toISOString().split("T")[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.dismiss();
      toast.success("Data exported successfully");
    } catch (e) {
      console.error("CSV Export error:", e);
      toast.dismiss();
      toast.error("Failed to export data");
    }
  };

  const handleExportPDF = async () => {
    try {
      toast.loading("Generating PDF...");
      const [transactions, accounts, categories] = await Promise.all([
        transactionsAPI.getAll({}),
        accountsAPI.getAll(),
        categoriesAPI.getAll(),
      ]);

      if (!Array.isArray(transactions)) {
        throw new Error("Transactions is not an array");
      }
      if (!Array.isArray(accounts)) {
        throw new Error("Accounts is not an array");
      }
      if (!Array.isArray(categories)) {
        throw new Error("Categories is not an array");
      }

      if (transactions.length === 0) {
        toast.dismiss();
        toast.error("No transactions to export");
        return;
      }
      const accountNameById = new Map((accounts || []).map((a: any) => [a.id, a.name]));
      const categoryNameById = new Map((categories || []).map((c: any) => [c.id, c.name]));
      exportTransactionsPDF(transactions, accountNameById, categoryNameById);
      toast.dismiss();
      toast.success("PDF exported successfully");
    } catch (e) {
      console.error("PDF Export error:", e);
      toast.dismiss();
      toast.error("Failed to export PDF");
    }
  };

  const settingsSections: {
    title: string;
    items: {
      icon: any;
      label: string;
      value: any;
      isToggle?: boolean;
      action: () => void;
    }[];
  }[] = [
    {
      title: "Profile",
      items: [
        { icon: User, label: "Edit Profile", value: currentUser?.name || "User", action: handleOpenProfileModal },
        { icon: Crown, label: "Your Plan", value: premium ? "Pro" : "Free", action: () => navigate("/dashboard/subscriptions") },
        { icon: Shield, label: "Help & support", value: null, action: () => navigate("/dashboard/support") },
        ...(access?.isAdmin ? [
          { icon: Shield, label: "Admin Dashboard", value: null, action: () => navigate("/dashboard/admin") }
        ] : []),
      ],
    },
    {
      title: "Preferences",
      items: [
        { icon: darkMode ? Moon : Sun, label: "Dark Mode", value: darkMode, isToggle: true, action: handleThemeToggle },
        { icon: DollarSign, label: "Currency", value: currency, action: () => setShowCurrencyModal(true) },
        { icon: CalendarIcon, label: "Week Starts On", value: weekStart, action: () => setShowWeekModal(true) },
        { icon: RefreshCw, label: "Dashboard Refresh", value: dashboardRefresh, action: () => setShowDashboardRefreshModal(true) },
      ],
    },
    {
      title: "Data & Export",
      items: [
        { icon: Download, label: "Export CSV", value: null, action: () => { void handleExportCSV(); } },
        { icon: Download, label: "Download report (PDF / Excel)", value: null, action: () => setShowReportDownload(true) },
      ],
    },
    {
      title: "Backup & Sync",
      items: [
        { icon: Cloud, label: "Google Drive backup", value: isGDriveConnected ? (driveStatus?.frequency==="off"?"Paused":driveStatus?.frequency||"Daily") : "Not connected", action: handleOpenGDriveModal },
        { icon: Download, label: "Local Backup", value: null, action: handleLocalBackupDownload },
        { icon: Download, label: "Restore from Backup", value: null, action: () => document.getElementById("local-restore-upload")?.click() },
      ],
    },
    {
      title: "Security",
      items: [
        { icon: Key, label: "MPIN & device unlock", value: null, action: () => navigate("/quick-auth-setup") },
        { icon: Key, label: "Change Password", value: null, action: () => { setOldPassword(""); setNewPassword(""); setConfirmPassword(""); setShowPasswordModal(true); } },
      ],
    },
  ];

  return (
    <div className="px-5 py-6 space-y-6">
      {showReportDownload&&<ReportDownloadDialog onClose={()=>setShowReportDownload(false)}/>}
      {/* Hidden input for local JSON backup restore (disaster recovery into a new account) */}
      <input
        id="local-restore-upload"
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleLocalRestoreFile}
        disabled={isRestoring}
      />

      {/* Profile Card */}
      <div className="bg-[var(--surface)] border border-[var(--divider)] rounded-2xl p-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 shrink-0 rounded-xl bg-[var(--surface-raised)] flex items-center justify-center overflow-hidden">
            {currentUser?.photo ? (
              <img src={currentUser.photo} alt="Avatar" className="w-full h-full object-cover" />
            ) : (
              <User className="w-6 h-6 text-[var(--savings)]" />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-ink [overflow-wrap:anywhere]">{currentUser?.name || "User"}</h2>
            <p className="text-[var(--ink-muted)] text-sm [overflow-wrap:anywhere]">{currentUser?.email || "user@example.com"}</p>
          </div>
        </div>
      </div>

      {/* Coupon Redemption */}
      <div className="bg-[var(--surface)] rounded-2xl p-4 border border-[var(--divider)] flex items-center gap-3">
        <Tag className="w-5 h-5 text-[#D4A24C] flex-shrink-0" />
        <input
          type="text"
          value={couponCode}
          onChange={e => setCouponCode(e.target.value)}
          placeholder="Have a coupon code?"
          className="flex-1 min-w-0 px-3 py-2 bg-[var(--bg-deep)] border border-[var(--divider)] rounded-lg text-ink text-sm placeholder:text-ink/30 focus:border-[#D4A24C] focus:outline-none"
          disabled={isRedeeming}
        />
        <button
          onClick={handleRedeemCoupon}
          disabled={isRedeeming || !couponCode.trim()}
          className="px-4 py-2 bg-[#D4A24C] rounded-lg text-black text-sm font-semibold disabled:opacity-50 active:scale-95 transition-all flex-shrink-0"
        >
          {isRedeeming ? "Applying..." : "Redeem"}
        </button>
      </div>

      {/* Settings Sections */}
      {settingsSections.map((section) => (
        <div key={section.title}>
          <h3 className="text-xs font-semibold text-[var(--ink-muted)] mb-2 px-1">
            {section.title}
          </h3>
          <div className="bg-[var(--surface)] rounded-2xl border border-[var(--divider)] overflow-hidden">
            {section.items.map((item, index) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  onClick={item.action}
                  className={`w-full min-h-12 flex items-center justify-between gap-2 px-3 py-3 hover:bg-ink/5 transition-colors ${
                    index !== section.items.length - 1 ? "border-b border-[var(--divider)]" : ""
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 text-left">
                    <Icon className="w-4 h-4 shrink-0 text-[var(--ink-muted)]" />
                    <span className="text-ink text-sm font-medium [overflow-wrap:anywhere]">{item.label}</span>
                  </div>

                  {item.isToggle ? (
                    <motion.div
                      whileTap={{ scale: 0.9 }}
                      className="w-12 h-7 shrink-0 rounded-full p-1 transition-all duration-200"
                      style={{
                        background: item.value
                          ? "linear-gradient(135deg,#D4A24C,#D4A24C)"
                          : "var(--divider)",
                        boxShadow: item.value ? "0 2px 10px rgba(212,162,76,0.4)" : "none",
                      }}
                    >
                      <motion.div
                        animate={{ x: item.value ? 20 : 0 }}
                        transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
                        className="w-5 h-5 rounded-full flex items-center justify-center"
                        style={{ background: "white", boxShadow: "0 2px 4px rgba(0,0,0,0.2)" }}
                      >
                        {item.value
                          ? <Moon className="w-3 h-3 text-[#D4A24C]" />
                          : <Sun className="w-3 h-3 text-gray-400" />
                        }
                      </motion.div>
                    </motion.div>
                  ) : item.value ? (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-ink/50">{item.value}</span>
                      <ChevronRight className="w-4 h-4 text-ink/40" />
                    </div>
                  ) : (
                    <ChevronRight className="w-4 h-4 text-ink/40" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {/* Privacy Notice */}
      <button
        onClick={() => navigate("/privacy")}
        className="w-full text-left bg-[var(--surface)] rounded-2xl p-5 border border-[var(--divider)]"
      >
        <div className="flex items-start gap-3">
          <Shield className="w-5 h-5 text-[#D4A24C] flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <h3 className="text-ink font-semibold mb-2">Privacy & AI</h3>
            <p className="text-sm text-ink/60 leading-relaxed">
              Your data is encrypted in transit and never sold. AI features (chat, insights, receipt scanning) send only the data needed to a third-party AI provider. See our full privacy policy for exactly what's collected and shared.
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-ink/40 flex-shrink-0 mt-1" />
        </div>
      </button>

      <LegalLinks />

      {/* Export Options */}
      <div className="bg-[var(--surface)] rounded-2xl p-5 border border-[var(--divider)]">
        <h3 className="text-ink font-semibold mb-3">Export Data</h3>
        <div className="space-y-2">
          <button onClick={() => { void handleExportCSV(); }} className="w-full py-3 bg-[var(--bg-deep)] border border-[var(--divider)] rounded-xl text-ink text-sm font-medium hover:border-[#D4A24C]/30">
            Export All Data (CSV)
          </button>
          <button onClick={() => {
            const end = new Date(); end.setHours(23,59,59,999);
            const start = new Date(end); start.setDate(start.getDate() - 29); start.setHours(0,0,0,0);
            void handleExportCSV({ startDate: start.toISOString(), endDate: end.toISOString() });
          }} className="w-full py-3 bg-[var(--bg-deep)] border border-[var(--divider)] rounded-xl text-ink text-sm font-medium hover:border-[#D4A24C]/30">
            Export Last 30 Days
          </button>
          <button onClick={() => setShowExportRange(true)} className="w-full py-3 bg-[var(--bg-deep)] border border-[var(--divider)] rounded-xl text-ink text-sm font-medium hover:border-[#D4A24C]/30">
            Export Custom Range
          </button>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="bg-[var(--surface)] rounded-2xl p-5 border border-[#EF4444]/20">
        <h3 className="text-[#EF4444] font-semibold mb-3">Danger Zone</h3>
        <div className="space-y-2">
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-3 bg-[var(--bg-deep)] border border-[var(--divider)] rounded-xl text-ink font-medium hover:border-[#EF4444]/30"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
          <button
            onClick={() => {setDeleteCode("");setDeleteCodeSent(false);setShowDeleteModal(true);}}
            className="w-full flex items-center justify-center gap-2 py-3 bg-[#EF4444]/10 border border-[#EF4444]/30 rounded-xl text-[#EF4444] font-medium hover:bg-[#EF4444]/20"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete Account</span>
          </button>
        </div>
      </div>

      {/* App Info */}
      <div className="text-center py-4">
        <p className="text-sm text-ink/50">Finly v1.0.0</p>
        <p className="text-xs text-ink/30 mt-1">Made with ❤️ for better finances</p>
      </div>

      {/* Delete Account Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-5">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => { if (!isDeletingAccount) setShowDeleteModal(false); }} />
          <div className="relative max-w-sm w-full bg-[var(--surface)] rounded-2xl p-6 border border-[#EF4444]/30">
            <div className="w-12 h-12 rounded-full bg-[#EF4444]/20 flex items-center justify-center mx-auto mb-4">
              <Trash2 className="w-6 h-6 text-[#EF4444]" />
            </div>
            <h2 className="text-xl font-bold text-ink text-center mb-2">Delete Account?</h2>
            <p className="text-sm text-ink/60 text-center mb-6">
              This will permanently delete all your data including transactions, budgets, and goals. This action cannot be undone.
            </p>
            <button type="button" disabled={sendingDeleteCode||isDeletingAccount} className="w-full min-h-11 mb-3 rounded-xl border border-[var(--divider)] text-ink" onClick={async()=>{setSendingDeleteCode(true);setDeleteCode("");try{await authAPI.requestDeletionCode();setDeleteCodeSent(true);toast.success("Check your email for the confirmation code.");}catch(e:any){toast.error(e.message);}finally{setSendingDeleteCode(false);}}}>{sendingDeleteCode?"Sending…":deleteCodeSent?"Send a new code":"Send confirmation code to my email"}</button>
            {deleteCodeSent&&<label className="block text-sm text-ink mb-4">Email confirmation code<input autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={deleteCode} onChange={e=>setDeleteCode(e.target.value.replace(/[^0-9]/g,""))} className="block w-full mt-1 p-3 rounded-xl bg-[var(--bg-deep)]" /></label>}
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteModal(false)}
                disabled={isDeletingAccount}
                className="flex-1 py-3 bg-[var(--bg-deep)] border border-[var(--divider)] rounded-xl text-ink font-medium disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={isDeletingAccount || !deleteCodeSent || deleteCode.length!==6}
                className="flex-1 py-3 bg-[#EF4444] rounded-xl text-white font-semibold disabled:opacity-60"
              >
                {isDeletingAccount ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showExportRange && <DateRangePicker startDate={null} endDate={null} onClose={() => setShowExportRange(false)} onSelect={(start,end) => {
        const first = new Date(start); first.setHours(0,0,0,0);
        const last = new Date(end); last.setHours(23,59,59,999);
        void handleExportCSV({ startDate: first.toISOString(), endDate: last.toISOString() });
      }} />}
      {showPasswordModal && <div className="fixed inset-0 z-50 flex items-center justify-center px-5">
        <div className="absolute inset-0 bg-black/60" onClick={() => !changingPassword && setShowPasswordModal(false)} />
        <form className="relative max-w-sm w-full bg-[var(--surface)] rounded-2xl p-6 space-y-3 border border-[var(--divider)]" onSubmit={async e => {
          e.preventDefault();
          if (changingPassword) return;
          if (newPassword.length < 6 || newPassword !== confirmPassword || newPassword === oldPassword) {
            toast.error("Use at least six characters, a different password, and matching confirmation."); return;
          }
          setChangingPassword(true);
          try {
            await authAPI.updatePassword({ currentPassword: oldPassword, newPassword });
            toast.success("Password changed. Please sign in again.");
            setShowPasswordModal(false); authAPI.logout(); navigate("/login", { replace: true });
          } catch (error) { toast.error(error instanceof Error ? error.message : "Could not change password"); }
          finally { setChangingPassword(false); }
        }}>
          <h2 className="font-bold text-lg text-ink">Change password</h2>
          <label className="block text-sm text-ink">Current password<input required type="password" autoComplete="current-password" value={oldPassword} onChange={e => setOldPassword(e.target.value)} className="w-full mt-1 p-3 rounded-lg bg-[var(--bg-deep)]" /></label>
          <label className="block text-sm text-ink">New password<input required type="password" autoComplete="new-password" minLength={6} value={newPassword} onChange={e => setNewPassword(e.target.value)} className="w-full mt-1 p-3 rounded-lg bg-[var(--bg-deep)]" /></label>
          <label className="block text-sm text-ink">Confirm new password<input required type="password" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className="w-full mt-1 p-3 rounded-lg bg-[var(--bg-deep)]" /></label>
          <button type="submit" disabled={changingPassword} className="w-full py-3 bg-[#D4A24C] rounded-xl text-black font-semibold">{changingPassword ? "Updating…" : "Update password"}</button>
          <button type="button" disabled={changingPassword} onClick={() => setShowPasswordModal(false)} className="w-full py-2 text-ink">Cancel</button>
        </form>
      </div>}
      {/* Currency Selection Modal */}
      {showCurrencyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-5">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowCurrencyModal(false)} />
          <div className="relative max-w-sm w-full bg-[var(--surface)] rounded-2xl p-6 border border-[var(--divider)]">
            <h2 className="text-lg font-bold text-ink mb-4">Select Currency</h2>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {["INR (₹)", "USD ($)", "EUR (€)", "GBP (£)", "JPY (¥)"].map(c => {
                const code = c.split(" ")[0];
                return (
                  <button key={c} onClick={() => { if (code !== "INR") { toast.info("Finly currently tracks all balances in INR; currency conversion is not available."); return; } setCurrency(code); setShowCurrencyModal(false); }}
                    className="w-full text-left px-4 py-3 rounded-xl transition-colors hover:bg-ink/5"
                    style={{
                      background: currency === code ? "rgba(212,162,76,0.15)" : "transparent",
                      border: currency === code ? "1px solid rgba(212,162,76,0.4)" : "1px solid transparent",
                      color: "var(--ink)",
                    }}>
                    {c}
                  </button>
                );
              })}
            </div>
            <button onClick={() => setShowCurrencyModal(false)}
              className="w-full mt-4 py-3 rounded-xl text-ink/50 font-medium"
              style={{ background: "color-mix(in srgb, var(--ink) 5%, transparent)" }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Week Start Modal */}
      {showWeekModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-5">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowWeekModal(false)} />
          <div className="relative max-w-sm w-full bg-[var(--surface)] rounded-2xl p-6 border border-[var(--divider)]">
            <h2 className="text-lg font-bold text-ink mb-4">Week Starts On</h2>
            <div className="space-y-2">
              {["Sunday", "Monday", "Saturday"].map(day => (
                <button key={day} onClick={() => { void settingsAPI.update({ startDayOfWeek: day === "Monday" ? 1 : day === "Saturday" ? 6 : 0 }).then(() => { setWeekStart(day); setShowWeekModal(false); toast.success(`Week starts on ${day}`); }).catch(() => toast.error("Could not save preference")); }}
                  className="w-full text-left px-4 py-3 rounded-xl transition-colors hover:bg-ink/5"
                  style={{
                    background: weekStart === day ? "rgba(212,162,76,0.15)" : "transparent",
                    border: weekStart === day ? "1px solid rgba(212,162,76,0.4)" : "1px solid transparent",
                    color: "var(--ink)",
                  }}>
                  {day}
                </button>
              ))}
            </div>
            <button onClick={() => setShowWeekModal(false)}
              className="w-full mt-4 py-3 rounded-xl text-ink/50 font-medium"
              style={{ background: "color-mix(in srgb, var(--ink) 5%, transparent)" }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Dashboard Refresh Modal */}
      {showDashboardRefreshModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-5">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowDashboardRefreshModal(false)} />
          <div className="relative max-w-sm w-full bg-[var(--surface)] rounded-2xl p-6 border border-[var(--divider)]">
            <h2 className="text-lg font-bold text-ink mb-1">Dashboard Refresh</h2>
            <p className="text-ink/50 text-xs mb-4">Controls when the dashboard's default month view resets to today.</p>
            <div className="space-y-2">
              {[
                { label: "Monthly", desc: "Always opens on the current month" },
                { label: "Yearly", desc: "Resets to the current month once a year" },
                { label: "Never", desc: "Always resumes the last month you viewed" },
              ].map(opt => (
                <button key={opt.label}
                  onClick={() => {
                    setDashboardRefresh(opt.label);
                    localStorage.setItem("finly-dashboard-refresh", opt.label.toLowerCase());
                    setShowDashboardRefreshModal(false);
                    toast.success(`Dashboard refresh set to ${opt.label}`);
                  }}
                  className="w-full text-left px-4 py-3 rounded-xl transition-colors hover:bg-ink/5"
                  style={{
                    background: dashboardRefresh === opt.label ? "rgba(212,162,76,0.15)" : "transparent",
                    border: dashboardRefresh === opt.label ? "1px solid rgba(212,162,76,0.4)" : "1px solid transparent",
                    color: "var(--ink)",
                  }}>
                  <p className="font-medium">{opt.label}</p>
                  <p className="text-ink/40 text-xs mt-0.5">{opt.desc}</p>
                </button>
              ))}
            </div>
            <button onClick={() => setShowDashboardRefreshModal(false)}
              className="w-full mt-4 py-3 rounded-xl text-ink/50 font-medium"
              style={{ background: "color-mix(in srgb, var(--ink) 5%, transparent)" }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Edit Profile Modal */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-5">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowProfileModal(false)} />
          <div className="relative max-w-md w-full bg-[var(--surface)] rounded-2xl p-6 border border-[var(--divider)] shadow-2xl">
            <h2 className="text-xl font-bold text-ink mb-4">Edit Profile</h2>

            {/* Avatar Upload / Edit */}
            <div className="flex flex-col items-center mb-6">
              <div className="relative group cursor-pointer" onClick={() => document.getElementById("avatar-upload")?.click()}>
                <div className="w-24 h-24 rounded-full bg-[var(--bg-deep)] border-2 border-[#D4A24C] flex items-center justify-center overflow-hidden relative">
                  {profilePhoto ? (
                    <img src={profilePhoto} alt="Preview" className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-10 h-10 text-ink/40" />
                  )}
                  {/* Hover Overlay */}
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    <Camera className="w-6 h-6 text-white" />
                  </div>
                </div>
                {/* Floating camera icon */}
                <div className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#D4A24C] flex items-center justify-center shadow-lg border border-[var(--surface)]">
                  <Camera className="w-4 h-4 text-black" />
                </div>
              </div>
              <input
                id="avatar-upload"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePhotoChange}
                disabled={isUpdating}
              />
              <p className="text-xs text-ink/40 mt-2">Click to upload photo</p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink/50 uppercase tracking-wider mb-1.5">Name</label>
                <input
                  type="text"
                  value={profileName}
                  onChange={e => setProfileName(e.target.value)}
                  placeholder="Your Name"
                  className="w-full px-4 py-3 bg-[var(--bg-deep)] border border-[var(--divider)] rounded-xl text-ink placeholder:text-ink/30 focus:border-[#D4A24C] focus:outline-none"
                  disabled={isUpdating}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink/50 uppercase tracking-wider mb-1.5">Email Address</label>
                <input
                  type="email"
                  value={profileEmail}
                  onChange={e => setProfileEmail(e.target.value)}
                  placeholder="yourname@example.com"
                  className="w-full px-4 py-3 bg-[var(--bg-deep)] border border-[var(--divider)] rounded-xl text-ink placeholder:text-ink/30 focus:border-[#D4A24C] focus:outline-none"
                  disabled={isUpdating}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink/50 uppercase tracking-wider mb-1.5">Phone Number</label>
                <input
                  type="tel"
                  value={profilePhone}
                  onChange={e => setProfilePhone(e.target.value)}
                  placeholder="Phone number"
                  className="w-full px-4 py-3 bg-[var(--bg-deep)] border border-[var(--divider)] rounded-xl text-ink placeholder:text-ink/30 focus:border-[#D4A24C] focus:outline-none"
                  disabled={isUpdating}
                />
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowProfileModal(false)}
                className="flex-1 py-3 bg-[var(--bg-deep)] border border-[var(--divider)] rounded-xl text-ink font-medium hover:bg-ink/5 active:scale-95 transition-all"
                disabled={isUpdating}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveProfile}
                className="flex-1 py-3 bg-gradient-to-r from-[#D4A24C] to-[#D4A24C] rounded-xl text-ink font-semibold shadow-lg shadow-[#D4A24C]/25 active:scale-95 transition-all disabled:opacity-50"
                disabled={isUpdating || !profileName.trim()}
              >
                {isUpdating ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Google Drive Backup Modal */}
      {showGDriveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-5">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowGDriveModal(false)} />
          <div className="relative max-w-md w-full max-h-[90dvh] overflow-y-auto bg-[var(--surface)] rounded-2xl p-6 border border-[var(--divider)] shadow-2xl">
            <h2 className="text-xl font-bold text-ink mb-4 flex items-center gap-2">
              <Cloud className="w-5 h-5 text-[#4285F4]" />
              <span>Google Drive Backup</span>
            </h2>

            {!isGDriveConnected ? (
              <div className="space-y-4">
                <p className="text-sm text-ink/60 leading-relaxed">
                  Connect your personal Google Drive with separate permission. Pro includes automatic backups; all users can restore existing backup files or download a local copy.
                </p>
                {!driveConfigured&&<p className="text-xs text-ink/60">Google Drive backup is not configured. You can download a local backup instead.</p>}
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={handleConnectGDrive}
                    className="w-full py-3 bg-[#4285F4] rounded-xl text-white text-sm font-semibold active:scale-95 transition-all disabled:opacity-50"
                    disabled={!driveConfigured || isAutoBackupLoading}
                  >
                    Connect Google Drive
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex items-center justify-between p-3.5 bg-green-500/10 border border-green-500/20 rounded-xl">
                  <div>
                    <p className="text-xs text-green-400 font-semibold uppercase tracking-wider">Status</p>
                    <p className="text-sm text-ink font-medium mt-0.5">Linked to Google Drive</p>
                  </div>
                  <button
                    onClick={handleDisconnectGDrive}
                    className="px-3 py-1.5 bg-[var(--bg-deep)] border border-[#EF4444]/30 text-[#EF4444] rounded-lg text-xs font-medium hover:bg-[#EF4444]/10 active:scale-95 transition-all"
                  >
                    Disconnect
                  </button>
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-semibold text-ink">Automatic backup schedule</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(["daily","weekly","monthly","off"] as const).map(f=><button key={f} disabled={isAutoBackupLoading||(!premium&&f!=="off")} aria-pressed={driveStatus?.frequency===f} onClick={()=>void saveSchedule(f)} className={`py-2 rounded-xl border text-sm capitalize disabled:opacity-50 ${driveStatus?.frequency===f?"border-[#D4A24C] text-[#D4A24C] bg-[#D4A24C]/10":"border-[var(--divider)] text-ink"}`}>{f==="off"?"Off":f}</button>)}
                  </div>
                  <p className="text-xs text-[var(--ink-muted)]">Daily at 3 AM IST · weekly on Monday · monthly on the 1st. Missed backups catch up when the service returns.</p>
                  {!premium&&<p className="text-xs text-[#D4A24C]">Automatic backup is a Pro feature. Restore existing files on any plan.</p>}
                  <p className="text-xs text-ink">Last successful backup: {driveStatus?.state.lastSuccess?new Date(driveStatus.state.lastSuccess).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"}):"Not yet backed up"}</p>
                  {driveStatus?.state.error&&<p className="text-xs text-[#EF766A]">{driveStatus.state.error}</p>}
                </div>
                <button
                  onClick={handleBackupNow}
                  disabled={isBackingUp||!premium}
                  className="w-full py-3.5 bg-gradient-to-r from-[#D4A24C] to-[#D4A24C] rounded-xl text-ink font-semibold shadow-lg shadow-[#D4A24C]/25 active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  <Cloud className="w-4 h-4 text-black animate-pulse" />
                  <span>{isBackingUp ? "Backing up..." : "Backup Data Now"}</span>
                </button>

                <div>
                  <div className="flex justify-between items-center mb-2"><h3 className="text-xs font-semibold text-ink/60 uppercase tracking-wider">Available backups</h3><button onClick={()=>void fetchBackups()} className="text-xs text-[#D4A24C]">Refresh</button></div>
                  <p className="text-xs text-[var(--ink-muted)] mb-2">Backup files contain private financial data. Keep them private. You may also download a file from Drive and upload it using Restore from Backup.</p>
                  {backupFiles.length === 0 ? (
                    <div className="text-center py-6 border border-dashed border-[var(--divider)] rounded-xl">
                      <p className="text-xs text-ink/30">No backups found on Google Drive</p>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {backupFiles.map(file => (
                        <div key={file.id} className="flex items-center justify-between p-3 bg-[var(--bg-deep)] border border-[var(--divider)] rounded-xl">
                          <div className="min-w-0 flex-1 pr-3">
                            <p className="text-xs font-semibold text-ink truncate">{file.name}</p>
                            <p className="text-[10px] text-ink/40 mt-0.5">
                              {new Date(file.createdTime).toLocaleString()}
                            </p>
                          </div>
                          <button
                            onClick={() => handleRestoreBackup(file.id)}
                            disabled={isRestoring}
                            className="px-3 py-1.5 bg-[#D4A24C]/10 border border-[#D4A24C]/30 text-[#D4A24C] rounded-lg text-xs font-semibold hover:bg-[#D4A24C]/20 active:scale-95 transition-all flex-shrink-0"
                          >
                            Restore
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            <button
              onClick={() => setShowGDriveModal(false)}
              className="w-full mt-4 py-3 rounded-xl text-ink/40 text-sm font-medium hover:bg-ink/5"
            >
              Close
            </button>
          </div>
        </div>
      )}

      <CouponSuccessModal
        isOpen={showCouponModal}
        couponCode={redeemedCode}
        expiresAt={expiresAt}
        onClose={() => {
          setShowCouponModal(false);
          window.location.reload();
        }}
      />
    </div>
  );
}

// ─── Google Drive API Helpers ──────────────────────────────────────────────────
