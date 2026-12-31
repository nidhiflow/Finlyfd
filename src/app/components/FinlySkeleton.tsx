export function FinlySkeleton({className="",label}: {className?:string;label?:string}) {
  return <span className={"finly-skeleton "+className} aria-hidden={!label||undefined} role={label?"status":undefined} aria-label={label}/>;
}
export function LoadingRows({label,count=3}:{label:string;count?:number}) {
  return <div role="status" aria-label={label} className="space-y-2">
    {Array.from({length:count},(_,i)=><div key={i} aria-hidden="true" className="flex items-center gap-3 rounded-xl bg-[var(--surface)] border border-[var(--divider)] p-3">
      <FinlySkeleton className="w-9 h-9 shrink-0"/>
      <div className="flex-1 min-w-0 space-y-2"><FinlySkeleton className="h-3 w-2/3"/><FinlySkeleton className="h-2.5 w-1/2"/></div>
      <FinlySkeleton className="h-4 w-16 max-w-[25%]"/>
    </div>)}
  </div>;
}
