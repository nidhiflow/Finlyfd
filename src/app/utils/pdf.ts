import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

function newDoc(title: string, subtitle?: string) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  doc.setFontSize(18);
  doc.setTextColor(20, 20, 20);
  doc.text("Finly", 40, 40);
  doc.setFontSize(13);
  doc.text(title, 40, 62);
  if (subtitle) {
    doc.setFontSize(10);
    doc.setTextColor(110, 110, 110);
    doc.text(subtitle, 40, 78);
  }
  return doc;
}

function download(doc: jsPDF, filename: string) {
  doc.save(filename);
}

export function exportTransactionsPDF(
  transactions: any[],
  accountNameById: Map<string, string>,
  categoryNameById: Map<string, string>
) {
  const doc = newDoc("Transactions", `Generated ${new Date().toLocaleDateString()} · ${transactions.length} transactions`);

  const rows = transactions.map((t) => [
    String(t.date || "").substring(0, 10),
    String(t.type || "").charAt(0).toUpperCase() + String(t.type || "").slice(1),
    String(categoryNameById.get(t.category_id) || t.category_id || "—"),
    String(accountNameById.get(t.account_id) || "—"),
    String(t.note || t.description || ""),
    (t.type === "income" ? "+" : t.type === "expense" ? "-" : "") + (isNaN(parseFloat(t.amount)) ? "0.00" : parseFloat(t.amount).toFixed(2)),
  ]);

  autoTable(doc, {
    startY: 92,
    head: [["Date", "Type", "Category", "Account", "Note", "Amount"]],
    body: rows,
    styles: { fontSize: 8, cellPadding: 5 },
    headStyles: { fillColor: [212, 162, 76], textColor: [20, 20, 20] },
    columnStyles: { 5: { halign: "right" } },
  });

  download(doc, `finly-transactions-${new Date().toISOString().split("T")[0]}.pdf`);
}

export function exportReportPDF(params: {
  periodLabel: string;
  chartType: "expense" | "income";
  totalIncome: number;
  totalExpense: number;
  categories: { name: string; amount: number; percentage: number }[];
}) {
  const { periodLabel, chartType, totalIncome, totalExpense, categories } = params;
  const doc = newDoc(`${periodLabel} Report`, `Generated ${new Date().toLocaleDateString()}`);

  doc.setFontSize(11);
  doc.setTextColor(20, 20, 20);
  doc.text(`Total Income: Rs. ${totalIncome.toFixed(2)}`, 40, 100);
  doc.text(`Total Expense: Rs. ${totalExpense.toFixed(2)}`, 40, 116);
  doc.setFontSize(12);
  const [r, g, b] = chartType === "income" ? [34, 197, 94] : [239, 68, 68];
  doc.setTextColor(r, g, b);
  doc.text(`${chartType === "income" ? "Income" : "Expense"} Breakdown by Category`, 40, 140);

  autoTable(doc, {
    startY: 154,
    head: [["Category", "Amount", "% of Total"]],
    body: categories.map((c) => [c.name, `Rs. ${c.amount.toFixed(2)}`, `${c.percentage.toFixed(1)}%`]),
    styles: { fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [212, 162, 76], textColor: [20, 20, 20] },
    columnStyles: { 1: { halign: "right" }, 2: { halign: "right" } },
  });

  download(doc, `finly-report-${periodLabel.replace(/\s+/g, "-").toLowerCase()}.pdf`);
}

export function exportFinancialReportPDF(report: import("../services/api").FinancialReport) {
  const doc = newDoc("Financial Report", `${report.startDate} to ${report.endDate} | INR | India time`);
  const s=report.summary;
  const fmt=(n:number)=>n.toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
  autoTable(doc,{startY:92,head:[["Cash-flow summary","Amount (INR)"]],body:[
    ["Income (includes loan proceeds)",fmt(s.income)],["Expense (includes loan repayments)",fmt(s.expense)],["Investment / savings (net)",fmt(s.investment)],["Period balance",fmt(s.balance)],
    ["Loan proceeds (included above)",fmt(s.loans.proceeds)],["Principal repaid (included above)",fmt(s.loans.principal)],["Interest paid (included above)",fmt(s.loans.interest)],["Fees paid (included above)",fmt(s.loans.fees??0)],
  ],headStyles:{fillColor:[212,162,76],textColor:[20,20,20]},columnStyles:{1:{halign:"right"}}});
  autoTable(doc,{head:[["Group","Category","Subcategory","Net INR"]],body:report.breakdown.map(r=>[r.group,r.category,r.subcategory,fmt(r.amount)]),styles:{fontSize:8},headStyles:{fillColor:[45,65,66]},columnStyles:{3:{halign:"right"}}});
  autoTable(doc,{head:[["Date","Type / category","Accounts","Method","Note","INR"]],body:report.rows.map(r=>[r.date,[r.type,r.category,r.subcategory].filter(Boolean).join(" / "),[r.account,r.destination].filter(Boolean).join(" > "),r.method,r.note,fmt(r.amount)]),styles:{fontSize:7,overflow:"linebreak"},headStyles:{fillColor:[45,65,66]},columnStyles:{5:{halign:"right"}}});
  const total=doc.getNumberOfPages();
  for(let i=1;i<=total;i++){doc.setPage(i);doc.setFontSize(8);doc.setTextColor(100);doc.text(`Finly | Period cash flow, not total bank balance | ${i}/${total}`,40,doc.internal.pageSize.getHeight()-20);}
  download(doc,`finly-report-${report.startDate}-${report.endDate}.pdf`);
}
