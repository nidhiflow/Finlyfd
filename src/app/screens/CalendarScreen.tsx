import {ledgerCashFlow,isLedgerInvestment} from "../services/cashFlow";
import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { transactionsAPI } from "../services/api";

export function CalendarScreen() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<number | null>(new Date().getDate());
  const [transactions, setTransactions] = useState<any[]>([]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth(); // 0-indexed

  const monthLabel = currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  // Days in current month
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // Day of week for first day (0=Sun, 6=Sat)
  const firstDayOfWeek = new Date(year, month, 1).getDay();

  // Fetch transactions for current month
  useEffect(() => {
    const monthStr = `${year}-${String(month + 1).padStart(2, "0")}`;
    transactionsAPI.getAll({ month: monthStr }).then((data: any[]) => {
      setTransactions(data || []);
    }).catch(console.error);
  }, [year, month]);

  const navigateMonth = (dir: number) => {
    const next = new Date(currentDate);
    next.setDate(1);next.setMonth(next.getMonth() + dir);
    setCurrentDate(next);
    setSelectedDate(null);
  };

  // Group transactions by day
  const getTransactionsForDay = (day: number) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return transactions.filter((tx: any) => {
      // Handle both ISO dates and YYYY-MM-DD
      const txDate = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(tx.date));
      return txDate === dateStr;
    });
  };

  // Day stats for calendar dots
  const dayStats = Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1;
    const dayTxs = getTransactionsForDay(day);
    return {day,...ledgerCashFlow(dayTxs.map(t=>({type:t.type,amount:Number(t.amount),original:t}))),transactions:dayTxs};
  });

  // Selected day data
  const selectedDayData = selectedDate ? dayStats.find(d => d.day === selectedDate) : null;

  return (
    <div className="px-5 py-6 space-y-6">
      {/* Month Selector */}
      <div className="flex items-center justify-between">
        <button onClick={() => navigateMonth(-1)} className="w-10 h-10 rounded-xl bg-[var(--surface)] flex items-center justify-center">
          <ChevronLeft className="w-5 h-5 text-ink" />
        </button>
        <h2 className="text-xl font-semibold text-ink">{monthLabel}</h2>
        <button onClick={() => navigateMonth(1)} className="w-10 h-10 rounded-xl bg-[var(--surface)] flex items-center justify-center">
          <ChevronRight className="w-5 h-5 text-ink" />
        </button>
      </div>

      {/* Calendar Grid */}
      <div className="bg-[var(--surface)] rounded-2xl p-4 border border-[var(--divider)]">
        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-2 mb-3">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
            <div key={day} className="text-center text-xs text-ink/50 font-medium">
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Days */}
        <div className="grid grid-cols-7 gap-2">
          {/* Empty cells before first day */}
          {Array.from({ length: firstDayOfWeek }).map((_, i) => (
            <div key={`empty-${i}`} />
          ))}

          {/* Days */}
          {dayStats.map((stat) => {
            const hasIncome = stat.income > 0;
            const hasExpense = stat.expense > 0;
            const isSelected = selectedDate === stat.day;

            return (
              <button
                key={stat.day}
                onClick={() => setSelectedDate(stat.day)}
                className={`relative aspect-square rounded-xl flex flex-col items-center justify-center transition-colors ${
                  isSelected
                    ? "bg-[#D4A24C] text-ink"
                    : "bg-[var(--bg-deep)] text-ink/70 hover:bg-[var(--bg-deep)]/70"
                }`}
              >
                <span className="text-sm font-medium">{stat.day}</span>
                <div className="flex gap-0.5 mt-1">
                  {hasIncome && (
                    <div className={`w-1 h-1 rounded-full ${isSelected ? "bg-white" : "bg-[#22C55E]"}`} />
                  )}
                  {hasExpense && (
                    <div className={`w-1 h-1 rounded-full ${isSelected ? "bg-white" : "bg-[#EF4444]"}`} />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Details */}
      {selectedDate && selectedDayData && (
        <div>
          <h3 className="text-lg font-semibold text-ink mb-4">
            {currentDate.toLocaleDateString("en-US", { month: "long" })} {selectedDate}, {year}
          </h3>

          {selectedDayData.transactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <p className="text-2xl mb-2">📭</p>
              <p className="text-ink/50 text-sm">No transactions on this day</p>
            </div>
          ) : (
            <div className="space-y-3">
              {selectedDayData.transactions.map((tx: any, i: number) => (
                <div
                  key={tx.id || i}
                  className="flex items-center justify-between p-4 bg-[var(--surface)] rounded-xl border border-[var(--divider)]"
                >
                  <div>
                    <p className="text-sm font-medium text-ink">{tx.note || tx.description || "Transaction"}</p>
                    <p className="text-xs text-ink/50 capitalize">{tx.loan_event==="disbursement"?"Loan proceeds":tx.loan_event==="principal"?"Loan principal":tx.loan_event==="interest"?"Loan interest":tx.loan_event==="fee"?"Loan fees":isLedgerInvestment({type:tx.type,amount:Number(tx.amount),original:tx})?"Investment":tx.type}</p>
                  </div>
                  <p
                    className={`text-sm font-semibold ${
                      tx.type === "income" ? "text-[#22C55E]" : tx.type === "savings" ? "text-[#FFB703]" : "text-ink"
                    }`}
                  >
                    {tx.type === "income"||tx.loan_event==="disbursement" ? "+" : tx.type === "transfer"&&!tx.loan_event ? "" : "−"}₹{Math.abs(parseFloat(tx.amount || 0)).toLocaleString("en-IN")}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Day Summary */}
          {selectedDayData.transactions.length>0&&<div className="grid grid-cols-2 gap-2 mt-4">{(["income","expense","investment","balance"] as const).map(k=><div key={k} className="rounded-xl bg-[var(--surface)] p-3"><p className="capitalize text-xs text-[var(--ink-muted)]">{k}</p><strong className="text-[var(--ink)] break-words">₹{selectedDayData[k].toLocaleString("en-IN")}</strong></div>)}</div>}
        </div>
      )}
    </div>
  );
}

