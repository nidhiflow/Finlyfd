import {useEffect,useRef,useState} from "react";
import {adminTabs as tabs,adminRequestKey,adminStateForKey,createAdminRequestGate,validateAdminTabData,type AdminRequestState} from "../utils/adminTabState";
import {adminAPI} from "../services/api";
import {toast} from "sonner";
import {useAccess} from "../context/AccessContext";
const date=(v:any)=>v?new Date(v).toLocaleString("en-IN"):"Not recorded";
const box="rounded-2xl border border-[var(--divider)] bg-[var(--surface)] p-4";
const button="min-h-11 px-3 rounded-xl border border-[var(--divider)] text-[var(--ink)]";
export function AdminScreen(){
 const {access}=useAccess();
 const [tab,setTab]=useState<typeof tabs[number]>("Overview"),[result,setResult]=useState<AdminRequestState|null>(null),[search,setSearch]=useState(""),[page,setPage]=useState(0),[reply,setReply]=useState<Record<string,string>>({});
 const key=adminRequestKey(tab,page,search);
 const activeKey=useRef<string|null>(null);
 const gate=useRef(createAdminRequestGate());
 const visible=adminStateForKey(result,key);
 const data=visible.status==="success"?visible.data:null;
 const err=visible.status==="error"?visible.message:"";
 const busy=visible.status==="loading";
 const load=async()=>{
   if(activeKey.current!==key||access?.isAdmin!==true)return;
   const token=gate.current.start();
   setResult({key,status:"loading"});
   try{
     const d=await (tab==="Overview"?adminAPI.dashboard():tab==="Users"?adminAPI.users(page,search):tab==="Subscriptions"?Promise.all([adminAPI.dashboard(),adminAPI.payments()]).then(([summary,list])=>({summary,...list})):tab==="Support"?adminAPI.support():adminAPI.audit());
     validateAdminTabData(tab,d);
     if(gate.current.isCurrent(token))setResult({key,status:"success",data:d});
   }catch(e:unknown){
     if(gate.current.isCurrent(token))setResult({key,status:"error",message:e instanceof Error?e.message:"Could not load this section. Refresh to retry."});
   }
 };
 useEffect(()=>{
   activeKey.current=key;
   if(access?.isAdmin===true)void load();
   return ()=>{activeKey.current=null;gate.current.invalidate();};
 },[key,access?.isAdmin]);
 const action=async(fn:()=>Promise<any>)=>{try{const r=await fn();toast.success(r.message||"Updated");await load();}catch(e:any){toast.error(e.message);}};
 const cards=(records:[string,any][]) => <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{records.map(([label,value])=><div key={label} className={box}><p className="text-sm opacity-80">{label}</p><p className="text-xl font-semibold tabular-nums">{value??"—"}</p></div>)}</div>;
 if(!access)return <p className="p-4">Checking administrator access…</p>;
 if(access.isAdmin!==true)return <p className="p-4" role="alert">Administrator access only.</p>;
 return <section className="p-4 space-y-4 text-[var(--ink)]"><div className="flex justify-between items-center"><div><h2 className="text-xl font-semibold">Finly administration</h2><p className="text-sm text-[var(--ink-muted)]">Account, support and subscription operations only.</p></div><button onClick={load} className={button}>Refresh</button></div><nav className="flex flex-wrap gap-2" aria-label="Admin sections">{tabs.map(t=><button key={t} className={button+(tab===t?" bg-[var(--gold)] !text-black":"")} onClick={()=>{setTab(t);setPage(0);}}>{t}</button>)}</nav>{tab==="Users"&&<input className={button+" w-full bg-[var(--bg-deep)]"} aria-label="Find user" placeholder="Search name or email" value={search} onChange={e=>{setPage(0);setSearch(e.target.value);}}/>}{err?<div role="alert" className={box+" space-y-2"}><p>{err}</p><button className={button} onClick={load}>Try again</button></div>:busy&&!data?<p role="status">Loading {tab.toLowerCase()}…</p>:data&&<>{tab==="Overview"&&<>{cards([["Registered users",data.users.total],["Active in last 5 min",data.users.recent],["Active in last 24h",data.users.dau],["Active in last 7 days",data.users.wau],["Active in last 30 days",data.users.mau],["New in 30 days",data.users.signups],["Free users",data.users.free],["Pro users",data.users.premium],["Administrators",data.users.administrators],["Active promo",data.users.active_promo],["Active paid",data.users.active_paid],["Last login: Google",data.users.google],["Last login: Email",data.users.email],["Login not recorded",data.users.unknown],["Open support",data.support.open]])}<p className="text-sm">Recent activity is an estimate, not a live session count. Older logins may be unknown.</p><div className={box}><h3 className="font-semibold">Successful sign-ins · 30 days</h3>{data.loginEvents.map((l:any)=><p key={l.method}>{l.method.replaceAll("_"," ")}: {l.count}</p>)}</div></>}{tab==="Users"&&<><div className="space-y-2">{data.items.map((u:any)=><article className={box+" space-y-2"} key={u.id}><div className="flex justify-between gap-2"><b>{u.name||"Unnamed user"}</b><span>{u.effective_tier}{u.is_admin?" · Admin":""}</span></div><p className="break-all">{u.email} · {u.email_verified?"Verified":"Unverified"}</p><p className="text-sm">Joined {date(u.created_at)} · Last login {date(u.last_login_at)} ({u.last_login_method?.replaceAll("_"," ")||"unknown"})</p><p className="text-sm">Linked: {[u.google_linked?"Google":null,u.password_set?"Email/password":null].filter(Boolean).join(", ")||"Unknown"} · Activity {date(u.last_active_at||u.legacy_last_seen)}</p><p className="text-sm">Plan source: {u.subscription_source||"legacy/unknown"} · Expires {date(u.subscription_expires_at)}</p>{!u.is_admin&&u.email_verified&&<button className={button} onClick={()=>{if(confirm("Confirm the user requested password help. A reset code will be emailed directly to them."))void action(()=>adminAPI.reset(u.id));}}>Send password reset email</button>}</article>)}</div><div className="flex justify-between"><button className={button} disabled={!page} onClick={()=>setPage(p=>p-1)}>Previous</button><span>Page {page+1}</span><button className={button} disabled={!data.hasMore} onClick={()=>setPage(p=>p+1)}>Next</button></div></>}{tab==="Subscriptions"&&<>{cards([["Verified payments",data.summary.payments.paid_orders],["Paying users",data.summary.payments.paid_users],["Gross collected","₹"+(data.summary.payments.gross_paise/100).toLocaleString("en-IN")],["Monthly purchases",data.summary.payments.monthly],["Yearly purchases",data.summary.payments.yearly],["Promo redeemed",data.summary.promo.redeemed],["Promo expired",data.summary.promo.expired],["Active paid",data.summary.users.active_paid]])}<p className="text-sm">Gross verified captured payments, before fees or refunds. Latest 100 billing records.</p>{data.items.map((p:any)=><article className={box} key={p.id}><b>{p.email}</b><p>₹{(p.amount/100).toLocaleString("en-IN")} · {p.billing_cycle} · {p.verified?"Verified paid":p.status}</p><p className="text-sm">{date(p.created_at)}</p></article>)}</>}{tab==="Support"&&<><p className="text-sm">Latest 100 requests. Never ask for passwords, OTPs, or bank information.</p>{data.items.map((t:any)=><article key={t.id} className={box+" space-y-2"}><b>{t.category} · {t.status}</b><p>{t.email} · {date(t.created_at)}</p><p className="whitespace-pre-wrap break-words">{t.message}</p><textarea aria-label="Reply" className="w-full bg-[var(--bg-deep)] rounded-xl p-3" maxLength={2000} value={reply[t.id]??t.reply??""} onChange={e=>setReply(r=>({...r,[t.id]:e.target.value}))}/><div className="flex flex-wrap gap-2">{["open","in_progress","resolved"].map(s=><button key={s} className={button} onClick={()=>action(()=>adminAPI.reply(t.id,s,reply[t.id]??t.reply??""))}>{s.replace("_"," ")}</button>)}</div></article>)}</>}{tab==="Audit"&&<>{data.items.map((a:any)=><article key={a.id} className={box}><b>{a.action.replaceAll("_"," ")}</b><p>{a.admin_email} → {a.target_email}</p><p>{a.details} · {date(a.occurred_at)}</p></article>)}</>}{data.items?.length===0&&<p className={box}>No records yet.</p>}</>}</section>;
}

