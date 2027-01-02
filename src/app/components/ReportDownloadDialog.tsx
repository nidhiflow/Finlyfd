import {useState} from "react";
import {Download,ChevronLeft,ChevronRight,X} from "lucide-react";
import {toast} from "sonner";
import {settingsAPI} from "../services/api";
import {getReportRange,localDateKey,moveReportDate,parseLocalDateKey,type ReportPeriod} from "../utils/reportPeriods";
import {exportFinancialReportPDF} from "../utils/pdf";
import {DateRangePicker} from "./DateRangePicker";

const options:{id:ReportPeriod;label:string}[]=[{id:"monthly",label:"Monthly"},{id:"quarterly",label:"Quarterly"},{id:"halfYearly",label:"Half-yearly"},{id:"annual",label:"Yearly"},{id:"custom",label:"Custom"}];
const today=()=>parseLocalDateKey(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()));
export function ReportDownloadDialog({onClose,initialRange}:{onClose:()=>void;initialRange?:{start:Date;end:Date}}){
  const [period,setPeriod]=useState<ReportPeriod>(initialRange?"custom":"monthly");
  const [anchor,setAnchor]=useState(today);
  const [start,setStart]=useState<Date|null>(initialRange?.start||null);
  const [end,setEnd]=useState<Date|null>(initialRange?.end||null);
  const [picker,setPicker]=useState(false);
  const [format,setFormat]=useState<"pdf"|"xlsx">("pdf");
  const [busy,setBusy]=useState(false);
  const range=getReportRange(period,anchor,start,end);
  const download=async()=>{
    if(!range||busy)return;
    setBusy(true);
    try{
      const from=localDateKey(range.first),to=localDateKey(range.last);
      if(format==="pdf")exportFinancialReportPDF(await settingsAPI.report(from,to));
      else{
        const result=await settingsAPI.reportExcel(from,to),bytes=Uint8Array.from(atob(result.base64),c=>c.charCodeAt(0));
        const url=URL.createObjectURL(new Blob([bytes],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
        const a=document.createElement("a");a.href=url;a.download=result.filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
      }
      toast.success("Report downloaded");onClose();
    }catch(e:any){toast.error(e?.message||"Could not download report");}finally{setBusy(false);}
  };
  return <div className="fixed inset-0 z-[70] flex items-center justify-center px-4" role="dialog" aria-modal="true" aria-label="Download report">
    <div className="absolute inset-0 bg-black/60" onClick={()=>!busy&&onClose()}/>
    <div className="relative bg-[var(--surface)] border border-[var(--divider)] rounded-2xl p-5 w-full max-w-md max-h-[90vh] overflow-y-auto space-y-4">
      <div className="flex items-center justify-between"><h2 className="text-xl font-bold text-ink">Download report</h2><button disabled={busy} onClick={onClose} aria-label="Close report download"><X className="w-5 h-5 text-ink"/></button></div>
      <p className="text-xs text-[var(--ink-muted)]">Income, expenses, investment, balance and every transaction in the selected period.</p>
      <div className="grid grid-cols-2 gap-2">{options.map(opt=><button key={opt.id} aria-pressed={period===opt.id} disabled={busy} onClick={()=>{setPeriod(opt.id);if(opt.id==="custom")setPicker(true);}} className={`rounded-xl border py-2.5 text-sm font-medium ${period===opt.id?"border-[#D4A24C] bg-[#D4A24C]/15 text-[#D4A24C]":"border-[var(--divider)] text-ink"}`}>{opt.label}</button>)}</div>
      <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[var(--bg-deep)] border border-[var(--divider)]">
        <button disabled={busy||period==="custom"} aria-label="Previous period" onClick={()=>setAnchor(d=>moveReportDate(period,d,-1))} className="disabled:opacity-30"><ChevronLeft className="text-ink"/></button>
        <button disabled={busy} className="text-sm text-ink text-center" onClick={()=>{setPeriod("custom");setPicker(true);}}>{range?`${range.first.toLocaleDateString("en-IN")} – ${range.last.toLocaleDateString("en-IN")}`:"Select dates"}</button>
        <button disabled={busy||period==="custom"} aria-label="Next period" onClick={()=>setAnchor(d=>moveReportDate(period,d,1))} className="disabled:opacity-30"><ChevronRight className="text-ink"/></button>
      </div>
      <div className="grid grid-cols-2 gap-2">{(["pdf","xlsx"] as const).map(f=><button key={f} disabled={busy} aria-pressed={format===f} onClick={()=>setFormat(f)} className={`rounded-xl border py-3 text-sm font-semibold ${format===f?"border-[#D4A24C] text-[#D4A24C] bg-[#D4A24C]/10":"border-[var(--divider)] text-ink"}`}>{f==="pdf"?"PDF":"Excel (.xlsx)"}</button>)}</div>
      <button disabled={!range||busy} onClick={()=>void download()} className="w-full rounded-xl py-3 bg-[#D4A24C] text-[#17130b] font-semibold flex gap-2 justify-center items-center disabled:opacity-50"><Download className="w-4 h-4"/>{busy?"Preparing report…":"Download report"}</button>
    </div>
    {picker&&<DateRangePicker startDate={start} endDate={end} onClose={()=>setPicker(false)} onSelect={(a,b)=>{setStart(a);setEnd(b);setPicker(false);}}/>}
  </div>;
}
