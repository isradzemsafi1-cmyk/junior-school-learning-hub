/* Shared paid-centre gate. Access is granted only by the verified M-Pesa callback. */
(function(){
 const cfg=window.JSLHPaidCentreConfig;if(!cfg?.productId)return;
 const URL="https://hqbqhnhgrgfxpedjzmnm.supabase.co",KEY="sb_publishable_uaOcRVaIwnvRl_wZhMhJ-Q_DhrqZyS_";
 let client=null,session=null,timer=null,busy=false;
 const $=id=>document.getElementById(id);
 function status(s){const e=$("jslhPaidStatus");if(e)e.textContent=s;}
 function render(){
  const css=document.createElement("style");
  css.textContent="body.jslh-paid-locked>*:not(#jslhPaidAccessGate){display:none!important}#jslhPaidAccessGate{min-height:100vh;display:grid;place-items:center;padding:22px;background:linear-gradient(135deg,#091b3c,#174a82);font:16px/1.55 system-ui,Arial,sans-serif;color:#17243a}#jslhPaidAccessGate .panel{width:min(100%,560px);background:#fff;border-radius:22px;padding:clamp(22px,5vw,38px);box-shadow:0 20px 60px #0004}#jslhPaidAccessGate h1{margin:0 0 10px;color:#102b55;font-size:clamp(25px,5vw,34px)}#jslhPaidAccessGate p{color:#52627c}#jslhPaidAccessGate input{width:100%;padding:13px;border:1px solid #cbd5e1;border-radius:10px;font:inherit;margin:7px 0 12px}#jslhPaidAccessGate button{border:0;border-radius:10px;padding:13px 17px;background:#2446c7;color:white;font:inherit;font-weight:800;cursor:pointer;width:100%;margin-top:8px}#jslhPaidAccessGate button:disabled{opacity:.55;cursor:wait}#jslhPaidAccessGate .status{min-height:48px;margin-top:14px;font-size:14px}#jslhPaidAccessGate .back{display:inline-block;margin-top:15px;color:#2446c7;font-weight:700}";
  document.head.appendChild(css);
  const gate=document.createElement("section");gate.id="jslhPaidAccessGate";
  gate.innerHTML='<div class="panel"><div style="font-weight:900;color:#2446c7;letter-spacing:.08em;font-size:12px">JUNIOR SCHOOL LEARNING HUB · PREMIUM ACCESS</div><h1>'+cfg.title+'</h1><p>'+cfg.description+'</p><p><strong>One-time payment: KSh '+cfg.price+'</strong><br>Unlock once and return to your purchased resources whenever you need them.</p><label for="jslhPaidPhone">M-Pesa phone number</label><input id="jslhPaidPhone" inputmode="tel" autocomplete="tel" placeholder="07XXXXXXXX or 2547XXXXXXXX"><button id="jslhPaidBuy">Pay KSh '+cfg.price+' and unlock permanently</button><button id="jslhPaidCheck" style="background:#eaf0ff;color:#193d8a">I have paid — check access</button><div class="status" id="jslhPaidStatus" role="status" aria-live="polite">Sign in to your learner account to continue.</div><a class="back" href="/access/?next='+encodeURIComponent(location.pathname)+'">Sign in / Create learner account</a></div>';
  document.body.prepend(gate);document.body.classList.add("jslh-paid-locked");
  $("jslhPaidBuy").onclick=startPayment;$("jslhPaidCheck").onclick=()=>checkAccess(true);
 }
 async function getSession(){
  if(!window.supabase?.createClient)throw new Error("Secure sign-in did not load. Refresh and try again.");
  client=client||window.supabase.createClient(URL,KEY);
  const {data,error}=await client.auth.getSession();if(error)throw error;session=data?.session||null;return session;
 }
 window.JSLHPaidCentreFetch=async(path,options={})=>{if(!session)await getSession();if(!session?.access_token)throw new Error("Please sign in to your learner account.");const headers=new Headers(options.headers||{});headers.set("Authorization","Bearer "+session.access_token);return fetch(path,{...options,headers,cache:"no-store"});};
 async function checkAccess(manual=false){
  if(busy)return false;busy=true;
  try{
   if(!session)await getSession();if(!session?.access_token){status("Please sign in to your learner account first.");return false;}
   const r=await fetch("/.netlify/functions/platform-access?product_id="+encodeURIComponent(cfg.productId),{headers:{Authorization:"Bearer "+session.access_token},cache:"no-store"});
   const data=await r.json();if(!r.ok||!data.success)throw new Error(data.message||"Access verification failed.");
   if(data.product?.unlocked){unlock();return true;}
   if(manual)status("No confirmed payment found yet. If you have just paid, wait a moment and check again.");return false;
  }catch(e){if(manual)status(e.message||"Could not verify access. Try again.");return false;}
  finally{busy=false;}
 }
 function unlock(){if(timer){clearInterval(timer);timer=null;}document.body.classList.remove("jslh-paid-locked");$("jslhPaidAccessGate")?.remove();window.dispatchEvent(new CustomEvent("jslh-paid-centre-unlocked",{detail:{productId:cfg.productId}}));}
 async function startPayment(){
  const button=$("jslhPaidBuy"),phone=$("jslhPaidPhone").value.trim();if(!phone){status("Enter the M-Pesa number that should receive the payment prompt.");return;}
  try{
   if(!session)await getSession();if(!session?.access_token){location.href="/access/?next="+encodeURIComponent(location.pathname);return;}
   button.disabled=true;status("Sending secure M-Pesa prompt. Check your phone.");
   const r=await fetch("/.netlify/functions/mpesa-stk",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({product_id:cfg.productId,phone})});
   const data=await r.json().catch(()=>({}));if(!r.ok||!data.success)throw new Error(data.message||"Payment request could not be started.");
   status("M-Pesa prompt sent. Enter your PIN on your phone. Waiting for Safaricom confirmation…");
   let n=0;if(timer)clearInterval(timer);timer=setInterval(async()=>{n++;if(await checkAccess(false)){status("Payment confirmed. Your access is now active.");return;}if(n>=60){clearInterval(timer);timer=null;status("Confirmation is taking longer than expected. Tap “I have paid — check access”. Do not pay again unless the first request failed.");}},3000);
  }catch(e){status(e.message||"Payment could not be started.");}finally{button.disabled=false;}
 }
 render();getSession().then(s=>{if(!s?.access_token){status("Sign in to your learner account to continue.");return;}return checkAccess(false);}).catch(e=>status(e.message||"Sign in to continue."));
})();