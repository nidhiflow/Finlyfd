import type {ReactNode} from "react";
import {useNavigate} from "react-router";
import {Crown} from "lucide-react";
import {useAccess} from "../context/AccessContext";
export function PremiumFeatureGate({children,featureName,benefits}: {children:ReactNode;featureName:string;benefits:string[];requiredTier?:"Pro"|"Premium";onUnlock?:()=>void}){
 const {premium}=useAccess(),navigate=useNavigate();
 if(premium)return <>{children}</>;
 return <section className="p-5 rounded-2xl bg-[var(--surface)] text-[var(--ink)] space-y-4"><Crown className="text-[var(--gold)]"/><h2 className="text-lg font-semibold">{featureName} · Pro</h2><ul className="space-y-2 text-sm">{benefits.map(b=><li key={b}>✓ {b}</li>)}</ul><p className="text-sm">Unlock this feature with Finly Pro. Activate the launch offer if eligible or purchase annual access when available. Your records are retained.</p><button className="w-full rounded-xl min-h-12 bg-[var(--gold)] text-black font-semibold" onClick={()=>navigate("/dashboard/subscriptions")}>View plan and launch offer</button></section>;
}
