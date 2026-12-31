import { useState } from "react";
import { CalendarGrid, CalendarSheet, calendarPrimary, calendarSecondary } from "./CalendarPicker";
import { dateKey, dateLabel } from "../services/calendarDates";

interface DateRangePickerProps {
  startDate: Date | null;
  endDate: Date | null;
  onSelect: (start: Date, end: Date) => void;
  onClose: () => void;
}

export function DateRangePicker({ startDate,endDate,onSelect,onClose }:DateRangePickerProps){
  const [view,setView]=useState(new Date(startDate||new Date()));
  const [start,setStart]=useState<Date|null>(startDate);
  const [end,setEnd]=useState<Date|null>(endDate);
  const handleDay=(picked:Date)=>{
    if(!start||end||dateKey(picked)<dateKey(start)){setStart(picked);setEnd(null);}
    else setEnd(picked);
  };
  const quick=(days:number)=>{
    const e=new Date(),s=new Date();
    s.setDate(s.getDate()-days);
    setStart(s);setEnd(e);setView(e);
  };
  return <CalendarSheet title="Select date range" onClose={onClose}>
    <div className="rounded-xl bg-[var(--surface-raised)] px-3 py-2 mb-3 flex justify-between gap-2 text-sm font-medium">
      <span>{start?dateLabel(start):"Start date"}</span><span aria-hidden="true" className="text-[var(--ink-muted)]">→</span><span>{end?dateLabel(end):"End date"}</span>
    </div>
    <div className="flex gap-2 mb-2">{[7,30,90].map(days=><button key={days} type="button" className={calendarSecondary+" text-xs"} onClick={()=>quick(days)}>Last {days} days</button>)}</div>
    <CalendarGrid view={view} onView={setView} rangeStart={start} rangeEnd={end} onSelect={handleDay}/>
    <div className="flex gap-2 mt-3">
      <button type="button" className={calendarSecondary} onClick={onClose}>Cancel</button>
      <button type="button" className={calendarPrimary} disabled={!start||!end} onClick={()=>{if(start&&end){onSelect(start,end);onClose();}}}>Apply range</button>
    </div>
  </CalendarSheet>;
}
