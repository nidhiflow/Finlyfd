import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Plus, Star, X, Check, Tag, Briefcase, CreditCard, Landmark, Zap, Sparkles, Clock, HandCoins, LineChart, Image as ImageIcon, Calendar } from "lucide-react";
import type { Cat, Sub } from "../context/CategoryContext";

// Native horizontal scrolling on touch/trackpad, with arrows for mouse and keyboard use.
// Reveal a preselected category/subcategory without scrolling the whole page.
function Rail({ label, selectedId, itemOrder, headerAction, children }: {
  label: string; selectedId: string | null; itemOrder: string; headerAction?: ReactNode; children: ReactNode;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const rail = railRef.current;
    const selected = rail?.querySelector<HTMLElement>('[data-selected="true"]');
    if (!rail || !selected) return;
    const area = rail.getBoundingClientRect();
    const item = selected.getBoundingClientRect();
    if (item.left < area.left) rail.scrollBy({left: item.left - area.left - 4, behavior: "instant"});
    else if (item.right > area.right) rail.scrollBy({left: item.right - area.right + 4, behavior: "instant"});
  }, [selectedId, itemOrder]);

  const slide = (direction: number) => {
    const rail = railRef.current;
    if (rail) rail.scrollBy({left: direction * Math.max(96, rail.clientWidth * .75), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
  };

  return <div className="min-w-0 max-w-full">
    <div className="flex items-center justify-between gap-2 mb-0.5">
      <p className="text-xs font-medium text-[var(--ink-muted)]">{label}</p>
      <div className="flex items-center gap-1">
        {headerAction}
        <button type="button" aria-label={"Scroll " + label.toLowerCase() + " left"} onClick={() => slide(-1)} className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface-raised)] focus-visible:ring-2 focus-visible:ring-[var(--gold)]"><ChevronLeft aria-hidden="true" className="w-4 h-4"/></button>
        <button type="button" aria-label={"Scroll " + label.toLowerCase() + " right"} onClick={() => slide(1)} className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface-raised)] focus-visible:ring-2 focus-visible:ring-[var(--gold)]"><ChevronRight aria-hidden="true" className="w-4 h-4"/></button>
      </div>
    </div>
    <div ref={railRef} role="group" aria-label={label} className="flex items-stretch min-w-0 w-full max-w-full gap-1.5 overflow-x-auto overscroll-x-contain pb-1 pt-0.5 [scrollbar-width:thin] [scrollbar-color:var(--divider)_transparent]">
      {children}
    </div>
  </div>;
}

const choiceStyle = (selected: boolean, accent: string) => ({
  borderColor: selected ? accent : "var(--divider)",
  background: selected ? accent + "22" : "var(--surface)",
});

const icons = [
  {name:"Tag", icon:Tag}, {name:"Briefcase", icon:Briefcase}, {name:"Card", icon:CreditCard},
  {name:"Bank", icon:Landmark}, {name:"Utility", icon:Zap}, {name:"Sparkles", icon:Sparkles},
  {name:"Clock", icon:Clock}, {name:"Money", icon:HandCoins}, {name:"Investment", icon:LineChart},
  {name:"Image", icon:ImageIcon}, {name:"Calendar", icon:Calendar},
];

function SubcategoryRail({ category, subId, accent, onSelect, onCreate }: {
  category: Cat; subId: string | null; accent: string;
  onSelect: (id: string) => void;
  onCreate: (parentId: string, sub: Omit<Sub, "id">) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [iconIndex, setIconIndex] = useState(0);
  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreate(category.id, {name: trimmed, emoji: "🏷️", icon: icons[iconIndex].icon});
    setAdding(false); setName(""); setIconIndex(0);
  };

  return <div className="min-w-0 mt-1">
    <Rail label="Subcategories" selectedId={subId} itemOrder={category.subs.map(s => s.id).join("|")}>
      <button type="button" aria-label="Create a new subcategory" aria-expanded={adding} onClick={() => setAdding(v => !v)} className="flex items-center gap-1 min-h-11 shrink-0 px-3 rounded-xl border border-dashed text-xs font-semibold text-[var(--ink)] focus-visible:ring-2 focus-visible:ring-[var(--gold)]" style={{borderColor:accent}}>
        <Plus aria-hidden="true" className="w-4 h-4" style={{color:accent}}/> New
      </button>
      {category.subs.map(s => {
        const selected = subId === s.id;
        return <button key={s.id} type="button" data-selected={selected} aria-pressed={selected} aria-label={s.name} onClick={() => {onSelect(s.id); setAdding(false);}}
          className="finly-choice flex items-center gap-1.5 shrink-0 min-h-11 max-w-[220px] px-3 py-1.5 rounded-xl border text-left text-xs font-medium text-[var(--ink)] focus-visible:ring-2 focus-visible:ring-[var(--gold)]" style={choiceStyle(selected,accent)}>
          {s.icon ? <s.icon aria-hidden="true" className="w-4 h-4 shrink-0" style={{color:selected?accent:"var(--ink-muted)"}}/> : <span aria-hidden="true" className="shrink-0">{s.emoji}</span>}
          <span className="leading-snug [overflow-wrap:anywhere]">{s.name}</span>
          {selected && <Check aria-hidden="true" className="w-3.5 h-3.5 shrink-0" style={{color:accent}}/>}
        </button>;
      })}
    </Rail>
    {adding && <form onSubmit={e => {e.preventDefault(); submit();}} className="mt-2 rounded-xl border border-[var(--divider)] bg-[var(--surface)] p-2 space-y-2 text-[var(--ink)]">
      <label className="block text-xs text-[var(--ink-muted)]">New subcategory
        <input autoFocus maxLength={30} required value={name} onChange={e=>setName(e.target.value)} placeholder="Subcategory name" className="mt-1 min-h-11 w-full min-w-0 rounded-lg px-3 bg-[var(--surface-raised)] text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--gold)]"/>
      </label>
      <div role="group" aria-label="Subcategory icon" className="flex gap-1 overflow-x-auto">
        {icons.map(({name,icon:Icon},i)=><button type="button" key={name} aria-label={name+" icon"} aria-pressed={i===iconIndex} onClick={()=>setIconIndex(i)} style={choiceStyle(i===iconIndex,accent)} className="w-9 h-9 shrink-0 rounded-lg border flex items-center justify-center text-[var(--ink)]"><Icon aria-hidden="true" className="w-4 h-4"/></button>)}
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={()=>setAdding(false)} className="flex-1 min-h-11 rounded-lg border border-[var(--divider)] text-xs font-medium text-[var(--ink)]">Cancel</button>
        <button type="submit" disabled={!name.trim()} className="flex-1 min-h-11 rounded-lg bg-[var(--gold)] text-[#241B0A] text-xs font-semibold disabled:opacity-50">Add subcategory</button>
      </div>
    </form>}
  </div>;
}

export interface CategoryPickerProps {
  categories: Cat[]; categoryId: string | null; subId: string | null; pinnedIds: string[]; accent: string;
  onCategory: (id: string) => void; onSubcategory: (id: string) => void;
  onClear: () => void; onNewCategory: () => void; onPin: (id: string) => void;
  onNewSubcategory: (parentId: string, sub: Omit<Sub, "id">) => void;
}

export function TransactionCategoryPicker({categories,categoryId,subId,pinnedIds,accent,onCategory,onSubcategory,onClear,onNewCategory,onPin,onNewSubcategory}: CategoryPickerProps) {
  const category = categories.find(c => c.id === categoryId);
  return <section aria-label="Transaction category selection" className="min-w-0 max-w-full text-[var(--ink)]">
    <Rail label="Categories" selectedId={categoryId} itemOrder={categories.map(c => c.id).join("|")} headerAction={category&&<button type="button" onClick={onClear} className="flex items-center gap-1 min-h-7 px-1 text-xs text-[var(--ink-muted)]"><X aria-hidden="true" className="w-3 h-3"/>Clear</button>}>
      <button type="button" aria-label="Create a new category" onClick={onNewCategory} className="w-[66px] min-h-[60px] flex flex-col items-center justify-center gap-1 shrink-0 rounded-xl border border-dashed text-xs font-semibold text-[var(--ink)] focus-visible:ring-2 focus-visible:ring-[var(--gold)]" style={{borderColor:accent}}>
        <Plus aria-hidden="true" className="w-4 h-4" style={{color:accent}}/>New
      </button>
      {categories.map(c => {
        const selected = categoryId === c.id;
        const pinned = pinnedIds.includes(c.id);
        return <div key={c.id} data-selected={selected} className="relative shrink-0 flex" style={{width:c.name.length>22?124:96}}>
          <button type="button" aria-label={c.name} aria-pressed={selected} onClick={()=>onCategory(c.id)} className="finly-choice w-full min-h-[60px] flex flex-col items-center justify-center gap-0.5 rounded-xl border px-1.5 pt-1.5 pb-1 text-xs font-medium text-[var(--ink)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--gold)]" style={choiceStyle(selected,accent)}>
            {c.icon ? <c.icon aria-hidden="true" className="w-4 h-4" style={{color:selected?accent:"var(--ink-muted)"}}/> : <span aria-hidden="true" className="text-lg leading-none">{c.emoji}</span>}
            <span className="w-full leading-tight text-center [overflow-wrap:anywhere]">{c.name}</span>
          </button>
          <button type="button" aria-label={(pinned?"Unpin ":"Pin ")+c.name} aria-pressed={pinned} onClick={()=>onPin(c.id)} className="absolute top-0.5 right-0.5 w-6 h-6 rounded-full flex items-center justify-center bg-[var(--surface-raised)] focus-visible:ring-2 focus-visible:ring-[var(--gold)]">
            <Star aria-hidden="true" className={"w-3 h-3 "+(pinned?"fill-[#FFB703] text-[#FFB703]":"text-[var(--ink-muted)]")}/>
          </button>
        </div>;
      })}
    </Rail>
    {category && <SubcategoryRail key={category.id} category={category} subId={subId} accent={accent} onSelect={onSubcategory} onCreate={onNewSubcategory}/>}
  </section>;
}
