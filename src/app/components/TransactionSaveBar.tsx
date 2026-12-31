import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";

export function saveBarInset(innerHeight:number,height:number,offsetTop:number,scale:number) {
  // Pin to the visible viewport when a mobile keyboard resizes it. Do not
  // mistake pinch zoom for a keyboard or jump above the screen.
  return Math.abs(scale-1)<0.01?Math.max(0,innerHeight-height-offsetTop):0;
}

export function TransactionSaveBar({visible,accent,disabled,label,onSave}: {
  visible:boolean; accent:string; disabled:boolean; label:string; onSave:()=>void;
}) {
  const [bottom,setBottom]=useState(0);
  useEffect(()=>{
    const viewport=window.visualViewport;
    if(!viewport)return;
    const update=()=>setBottom(saveBarInset(window.innerHeight,viewport.height,viewport.offsetTop,viewport.scale));
    update();
    viewport.addEventListener("resize",update);
    viewport.addEventListener("scroll",update);
    window.addEventListener("resize",update);
    return ()=>{viewport.removeEventListener("resize",update);viewport.removeEventListener("scroll",update);window.removeEventListener("resize",update);};
  },[]);
  // Avoid transformed/overflow-clipped page ancestors; retain safe-area padding.
  if(!visible||typeof document==="undefined")return null;
  return createPortal(<div aria-label="Transaction actions" className="fixed bottom-0 left-0 right-0 z-40 bg-[var(--bg-deep)] border-t border-[var(--divider)]" style={{bottom}}>
    <div className="max-w-md md:max-w-2xl mx-auto px-3 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))]">
      <button type="button" onClick={onSave} disabled={disabled} className="w-full rounded-[14px] min-h-12 py-2 flex items-center justify-center gap-2 text-[15px] font-semibold disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-[var(--gold)]" style={{background:accent,color:"#241310"}}>
        <Check aria-hidden="true" className="w-[15px] h-[15px]" strokeWidth={2.5}/>{label}
      </button>
    </div>
  </div>,document.body);
}
