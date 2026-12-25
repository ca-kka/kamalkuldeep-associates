import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";
const supabase=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
let channel=null,busy=false,refreshPending=false,active=false;
const staffRole=r=>["admin","staff"].includes(r);
function loading(stats){if(!stats)return;stats.innerHTML=["Documents","Needs review","Duplicate checks","Active clients"].map(x=>`<article><p>${x}</p><strong>—</strong><span class="muted">Loading summary…</span></article>`).join("")}
function queryError(label,result){return result?.error?new Error(`${label}: ${result.error.message||result.error.code||"Database query failed"}`):null}
async function refresh(){
 const stats=document.querySelector(".stats");if(!active||!stats)return;
 if(busy){refreshPending=true;return}
 busy=true;
 try{
  const profile=window.KKAAdminBootstrap?.profile;
  if(!profile?.active||!staffRole(profile.role))return;
  const [d,r,x,c]=await Promise.all([
   supabase.from("documents").select("id",{count:"exact",head:true}).eq("status","accepted").is("deleted_at",null),
   supabase.from("documents").select("id",{count:"exact",head:true}).eq("status","review").is("deleted_at",null),
   supabase.from("documents").select("id",{count:"exact",head:true}).eq("status","duplicate").is("deleted_at",null),
   supabase.from("clients").select("id",{count:"exact",head:true}).eq("active",true)
  ]);
  const failure=queryError("Documents count failed",d)||queryError("Review count failed",r)||queryError("Duplicate count failed",x)||queryError("Client count failed",c);
  if(failure){console.error("KKA dashboard authoritative count error",failure);window.KKANotify?.error?.("Overview counts could not be refreshed.",failure.message);stats.innerHTML=["Documents","Needs review","Duplicate checks","Active clients"].map(x=>`<article><p>${x}</p><strong>—</strong><span class="muted">Count unavailable</span></article>`).join("");return}
  stats.innerHTML=[["Documents",d.count,"Accepted documents available"],["Needs review",r.count,"Awaiting KKA review"],["Duplicate checks",x.count,"Held before storage"],["Active clients",c.count,"Managed securely"]].map(([l,v,n])=>`<article><p>${l}</p><strong>${Number.isInteger(v)?v:0}</strong><span class="muted">${n}</span></article>`).join("");
 }catch(error){console.error("KKA dashboard refresh error",error);window.KKANotify?.error?.("Overview counts could not be refreshed.",error?.message||"Dashboard refresh failed")}
 finally{busy=false;if(refreshPending){refreshPending=false;void refresh()}}
}
async function stop(){active=false;const old=channel;channel=null;if(old){try{await supabase.removeChannel(old)}catch(error){console.warn("Could not stop dashboard updates",error)}}}
async function start(){
 const stats=document.querySelector(".stats");if(!stats||channel)return;
 active=true;loading(stats);void refresh();
 channel=supabase.channel("kka-dashboard-live-kpis")
  .on("postgres_changes",{event:"*",schema:"public",table:"documents"},()=>void refresh())
  .on("postgres_changes",{event:"*",schema:"public",table:"clients"},()=>void refresh())
  .subscribe();
}
window.KKADashboardLiveStop=stop;
window.addEventListener("kka:admin-dashboard-mounted",()=>void start());
supabase.auth.onAuthStateChange((event,session)=>{if(!session?.user)void stop();else if(document.querySelector(".stats"))void start()});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)void refresh()});
