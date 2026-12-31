import { useState, useRef, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { calendarCells, calendarDate, dateKey, dateLabel, initialCalendarDate, isAllowedDate, monthAllowed, MONTHS, parseDateKey, yearAllowed } from "../services/calendarDates";

const control="min-h-10 rounded-xl inline-flex items-center justify-center gap-1.5 text-sm text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--gold)] disabled:opacity-30 disabled:cursor-not-allowed";
export const calendarSecondary=control+" flex-1 border border-[var(--divider)] bg-[var(--surface-raised)] px-3";
export const calendarPrimary=control+" flex-1 bg-[var(--gold)] !text-[#241B0A] font-semibold px-3";
const days=["Su","Mo","Tu","We","Th","Fr","Sa"];

// A portal keeps the sheet above account/goal sheets and transformed routes.
// Radix supplies focus containment, escape dismissal and modal semantics.
export function CalendarSheet({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}){
  const restore=useRef<HTMLElement|null>(typeof document!=="undefined"?document.activeElement as HTMLElement:null);
  return <Dialog.Root open onOpenChange={open=>{if(!open)onClose();}}>
    <Dialog.Portal>
      <Dialog.Overlay onClick={e=>e.stopPropagation()} className="fixed inset-0 z-[100] bg-black/65 motion-safe:animate-in motion-safe:fade-in-0"/>
      <Dialog.Content aria-describedby={undefined} onClick={e=>e.stopPropagation()} onCloseAutoFocus={e=>{e.preventDefault();restore.current?.focus();}}
        className="fixed z-[101] bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md max-h-[min(96dvh,48rem)] overflow-y-auto overscroll-contain bg-[var(--surface)] text-[var(--ink)] border border-[var(--divider)] rounded-t-3xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-xl motion-safe:animate-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-200">
        <div className="flex justify-center mb-2"><span aria-hidden="true" className="w-9 h-1 rounded-full bg-[var(--divider)]"/></div>
        <div className="flex items-center justify-between gap-3 mb-3">
          <Dialog.Title className="text-base font-semibold text-[var(--ink)]">{title}</Dialog.Title>
          <Dialog.Close aria-label="Close calendar" type="button" className={control+" w-10 bg-[var(--surface-raised)]"}><X size={18}/></Dialog.Close>
        </div>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

// Shared year / month / day navigation. Date bounds are enforced at each
// level, so jumping decades never means clicking every intervening month.
export function CalendarGrid({view,onView,selected,onSelect,rangeStart,rangeEnd,min,max}:{view:Date;onView:(d:Date)=>void;selected?:Date|null;onSelect:(d:Date)=>void;rangeStart?:Date|null;rangeEnd?:Date|null;min?:string;max?:string}){
  const [mode,setMode]=useState<"days"|"months"|"years">("days");
  const [yearPage,setYearPage]=useState(Math.floor(view.getFullYear()/12)*12);
  const year=view.getFullYear(),month=view.getMonth();
  const selectedKey=selected?dateKey(selected):"",startKey=rangeStart?dateKey(rangeStart):"",endKey=rangeEnd?dateKey(rangeEnd):"";
  const currentKey=dateKey(new Date());
  const showYears=()=>{setYearPage(Math.floor(year/12)*12);setMode("years");};
  const prev=calendarDate(year,month-1,1),next=calendarDate(year,month+1,1);
  const pageHasYear=(page:number)=>Array.from({length:12},(_,i)=>page+i).some(y=>yearAllowed(y,min,max));
  const canPrev=mode==="years"?pageHasYear(yearPage-12):mode==="months"?yearAllowed(year-1,min,max):monthAllowed(prev.getFullYear(),prev.getMonth(),min,max);
  const canNext=mode==="years"?pageHasYear(yearPage+12):mode==="months"?yearAllowed(year+1,min,max):monthAllowed(next.getFullYear(),next.getMonth(),min,max);
  const go=(dir:number)=>{
    if(mode==="years")setYearPage(p=>p+12*dir);
    else if(mode==="months")onView(calendarDate(year+dir,month,1));
    else onView(dir<0?prev:next);
  };
  return <div className="space-y-2">
    <div className="flex items-center justify-between gap-1">
      <button type="button" aria-label={mode==="years"?"Previous years":mode==="months"?"Previous year":"Previous month"} disabled={!canPrev} onClick={()=>go(-1)} className={control+" shrink-0 w-10 bg-[var(--surface-raised)]"}><ChevronLeft size={18}/></button>
      <div className="flex justify-center items-center gap-1 min-w-0" aria-live="polite">
        {mode==="years"?<span className="font-semibold text-sm">{Math.max(1,yearPage)} – {Math.min(9999,yearPage+11)}</span>:<>
          {mode==="days"&&<button type="button" aria-label="Choose month" onClick={()=>setMode("months")} className={control+" px-2 font-semibold"}>{MONTHS[month]} <ChevronDown size={14}/></button>}
          <button type="button" aria-label="Choose year" onClick={showYears} className={control+" px-2 font-semibold"}>{year} <ChevronDown size={14}/></button>
        </>}
      </div>
      <button type="button" aria-label={mode==="years"?"Next years":mode==="months"?"Next year":"Next month"} disabled={!canNext} onClick={()=>go(1)} className={control+" shrink-0 w-10 bg-[var(--surface-raised)]"}><ChevronRight size={18}/></button>
    </div>
    {mode==="years"?<div className="grid grid-cols-3 gap-2" aria-label="Choose a year">{Array.from({length:12},(_,i)=>yearPage+i).filter(y=>y>=1&&y<=9999).map(y=>
      <button key={y} type="button" disabled={!yearAllowed(y,min,max)} aria-pressed={y===year} onClick={()=>{onView(calendarDate(y,month,1));setMode("months");}} className={control+(y===year?" bg-[var(--gold)] !text-[#241B0A] font-semibold":" bg-[var(--surface-raised)]")}>{y}</button>)}</div>
    :mode==="months"?<div className="grid grid-cols-3 gap-2" aria-label="Choose a month">{MONTHS.map((name,i)=>
      <button key={name} type="button" disabled={!monthAllowed(year,i,min,max)} aria-pressed={i===month} onClick={()=>{onView(calendarDate(year,i,1));setMode("days");}} className={control+(i===month?" bg-[var(--gold)] !text-[#241B0A] font-semibold":" bg-[var(--surface-raised)]")}>{name}</button>)}</div>
    :<>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-[var(--ink-muted)]">{days.map(day=><span key={day}>{day}</span>)}</div>
      <div className="grid grid-cols-7 gap-1" aria-label="Choose a day">
        {calendarCells(year,month).map((d,i)=>{
          if(!d)return <span key={"empty-"+i}/>;
          const key=dateKey(d),active=key===selectedKey||key===startKey||key===endKey;
          const inside=!!startKey&&!!endKey&&key>startKey&&key<endKey;
          const today=key===currentKey;
          return <button key={key} type="button" aria-label={dateLabel(d)} aria-pressed={active} aria-current={today?"date":undefined} disabled={!isAllowedDate(d,min,max)} onClick={()=>onSelect(d)} className={control+" min-w-0 min-h-10 tabular-nums "+(active?"bg-[var(--gold)] !text-[#241B0A] font-semibold":inside?"bg-[var(--surface-raised)] border border-[var(--gold)]":today?"border border-[var(--gold)] font-semibold":"hover:bg-[var(--surface-raised)]")}>{d.getDate()}</button>;
        })}
      </div>
    </>}
  </div>;
}

export function DateField({label,value,onChange,min,max,optional=false,disabled=false,className="",id}:{label:string;value:string;onChange:(s:string)=>void;min?:string;max?:string;optional?:boolean;disabled?:boolean;className?:string;id?:string}){
  const [open,setOpen]=useState(false);
  const [view,setView]=useState(()=>initialCalendarDate(parseDateKey(value),min,max));
  const [picked,setPicked]=useState<Date|null>(null);
  const parsed=parseDateKey(value);
  const start=()=>{const current=parsed&&isAllowedDate(parsed,min,max)?parsed:null;setPicked(current);setView(initialCalendarDate(current,min,max));setOpen(true);};
  const close=()=>setOpen(false);
  return <>
    <button id={id} type="button" aria-label={label+": "+dateLabel(parsed)} aria-haspopup="dialog" aria-expanded={open} disabled={disabled} onClick={start}
      className={className+" flex items-center justify-between gap-2 text-left min-w-0 focus-visible:outline-2 focus-visible:outline-[var(--gold)] disabled:opacity-50"}>
      <span className={parsed?"text-[var(--ink)]":"text-[var(--ink-muted)]"}>{dateLabel(parsed)}</span><Calendar aria-hidden="true" size={18} className="shrink-0 text-[var(--gold)]"/>
    </button>
    {open&&<CalendarSheet title={label} onClose={close}>
      <p className="text-center text-sm font-semibold rounded-xl bg-[var(--surface-raised)] p-2 mb-2">{dateLabel(picked)}</p>
      <CalendarGrid view={view} onView={setView} selected={picked} onSelect={setPicked} min={min} max={max}/>
      <div className="flex gap-2 mt-3">{optional&&<button type="button" className={calendarSecondary} onClick={()=>{onChange("");close();}}>Clear</button>}
        {isAllowedDate(new Date(),min,max)&&<button type="button" className={calendarSecondary} onClick={()=>{const now=new Date();setPicked(now);setView(now);}}>Today</button>}
        <button type="button" disabled={!picked||!isAllowedDate(picked,min,max)} className={calendarPrimary} onClick={()=>{if(picked&&isAllowedDate(picked,min,max)){onChange(dateKey(picked));close();}}}>Apply</button></div>
    </CalendarSheet>}
  </>;
}
