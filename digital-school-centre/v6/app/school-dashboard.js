(function(){
"use strict";
const $=id=>document.getElementById(id);
const show=(id,v)=>$(id).classList.toggle("hidden",!v);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let sb,user,membership,school;
const ACCESS=window.DSC_DASHBOARD_ACCESS;
function status(message,error=false){$("status").textContent=message;$("status").classList.toggle("error",error)}
function metric(label,value,detail){return '<article class="metric"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong><span>'+esc(detail||"")+'</span></article>'}
function linkCard(href,title,description,icon){return '<a class="shortcut" href="'+esc(href)+'"><span>'+esc(icon)+'</span><div><b>'+esc(title)+'</b><small>'+esc(description)+'</small></div><strong>Open →</strong></a>'}
async function count(table,schoolId,filters=[]){
 let q=sb.from(table).select("id",{count:"exact",head:true}).eq("school_id",schoolId);
 for(const [column,operator,value] of filters)q=q[operator](column,value);
 const {count,error}=await q;
 if(error) return {value:null,error:error.message};
 return {value:count??0,error:null};
}
async function loadSummary(){
 const role=membership.role;
 const group=ACCESS.roleGroup(role);
 const cards=[];
 const tasks=[];
 if(group==="school"||group==="teacher"){
  tasks.push(["Learners visible to your role",count("learners",school.id,[["enrolment_status","eq","active"]])]);
  tasks.push(["School assessments",count("school_assessments",school.id)]);
  tasks.push(["Open assessments",count("school_assessments",school.id,[["status","eq","open"]])]);
  tasks.push(["Awaiting moderation",count("school_assessments",school.id,[["status","eq","moderation"]])]);
 }
 if(group==="school"){
  tasks.push(["Staff records",count("staff_profiles",school.id,[["active","eq",true]])]);
  tasks.push(["Grades configured",count("school_grades",school.id,[["active","eq",true]])]);
 }
 const results=await Promise.all(tasks.map(x=>x[1]));
 tasks.forEach((task,index)=>{
  const result=results[index];
  cards.push(metric(task[0],result.value===null?"Restricted":result.value,result.error?"Not available for this role": "School-scoped live count"));
 });
 $("metrics").innerHTML=cards.length?cards.join(""):'<div class="empty">Your role does not include school-wide operational metrics. Use the authorised learner or parent workspace below.</div>';
}
function renderShortcuts(){
 const group=ACCESS.roleGroup(membership.role);
 const all=[
  {href:"./live.html",title:"School setup & register",desc:"Academic years, terms, grades, streams, staff and learner register.",icon:"♙",groups:["school"]},
  {href:"./team.html",title:"Team & permissions",desc:"Staff access, class assignments and learning-area permissions.",icon:"♧",groups:["school"]},
  {href:"./operations.html",title:"Academic operations",desc:"Assessment workflow, moderation, approval and publishing.",icon:"▤",groups:["school"]},
  {href:"./cbc-exam-centre.html",title:"CBC/CBE examination centre",desc:"Create assessments, enter marks and manage submissions.",icon:"▥",groups:["school","teacher"]},
  {href:"./cbc-analytics.html",title:"Performance analytics & report cards",desc:"Review learning-area performance, report cards and class analysis.",icon:"▧",groups:["school","teacher"]},
  {href:"./kjsea-results.html",title:"KJSEA results & pathway guidance",desc:"Interpret individual and class KJSEA results using official result levels.",icon:"✦",groups:["school","teacher"]},
  {href:"./timetable.html",title:"Timetable management",desc:"View and manage the school timetable and lesson allocations.",icon:"▦",groups:["school","teacher"]},
  {href:"./parent-progress.html",title:"Parent / learner progress",desc:"Open the authorised family progress workspace.",icon:"⌂",groups:["family"]}
 ];
 const allowed=new Set(ACCESS.allowedLinks(membership.role));
 const visible=all.filter(item=>allowed.has(item.href));
 $("shortcuts").innerHTML=visible.length?visible.map(x=>linkCard(x.href,x.title,x.desc,x.icon)).join(""):'<div class="empty">Your school role has no assigned Digital School Centre shortcuts. Contact the school administrator.</div>';
}
async function sessionChanged(session){
 user=session?.user||null;
 $("who").textContent=user?user.email:"Not signed in";
 show("auth",!user);show("dashboard",false);show("logout",!!user);
 if(!user)return;
 status("Checking school membership…");
 try{
  const {data:memberships,error}=await sb.from("school_memberships").select("school_id,role,active").eq("user_id",user.id).eq("active",true);
  if(error)throw error;
  if(!memberships?.length)throw new Error("No active school membership was found. Ask your school administrator to invite or link your account.");
  membership=memberships[0];
  const {data:schoolRow,error:schoolError}=await sb.from("schools").select("id,legal_name,display_name,county,sub_county").eq("id",membership.school_id).single();
  if(schoolError)throw schoolError;
  school=schoolRow;
  $("schoolName").textContent=school.display_name||school.legal_name||"School workspace";
  $("schoolMeta").textContent=[school.sub_county,school.county].filter(Boolean).join(" · ")||"Kenya";
  $("role").textContent=membership.role.replaceAll("_"," ");
  renderShortcuts();
  show("dashboard",true);
  status("Connected. Metrics are read using your authenticated school permissions.");
  await loadSummary();
 }catch(error){status(error.message,true);show("auth",false);show("dashboard",false)}
}
async function boot(){
 const config=window.DSC_SUPABASE_CONFIG||{};
 if(!window.supabase||!config.url||!config.anonKey){status("Supabase public configuration is missing. Configure the V6 development project first.",true);return}
 sb=window.supabase.createClient(config.url,config.anonKey);
 const {data:{session},error}=await sb.auth.getSession();
 if(error){status(error.message,true);return}
 await sessionChanged(session);
 sb.auth.onAuthStateChange((_event,next)=>setTimeout(()=>sessionChanged(next),0));
}
document.addEventListener("DOMContentLoaded",()=>{
 $("signIn").addEventListener("click",async()=>{
  const {error}=await sb.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});
  if(error)status(error.message,true);
 });
 $("logout").addEventListener("click",async()=>{await sb.auth.signOut();location.href="./account.html"});
 $("refresh").addEventListener("click",loadSummary);
 boot();
});
})();