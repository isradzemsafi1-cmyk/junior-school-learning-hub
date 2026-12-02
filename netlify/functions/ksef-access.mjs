const json=(status,body)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
export default async(request)=>{
 if(request.method!=="GET")return json(405,{success:false,message:"GET only."});
 const url=Netlify.env.get("SUPABASE_URL"),serviceKey=Netlify.env.get("SUPABASE_SERVICE_ROLE_KEY"),publishableKey=Netlify.env.get("SUPABASE_PUBLISHABLE_KEY")||"sb_publishable_uaOcRVaIwnvRl_wZhMhJ-Q_DhrqZyS_";
 if(!url||!serviceKey)return json(500,{success:false,message:"KSEF access verification is not configured."});
 const token=(request.headers.get("authorization")||"").replace(/^Bearer\\s+/i,"");if(!token)return json(401,{success:false,message:"Sign in to check KSEF access."});
 try{const auth=await fetch(url+"/auth/v1/user",{headers:{apikey:publishableKey,Authorization:"Bearer "+token}});if(!auth.ok)return json(401,{success:false,message:"Your session expired. Sign in again."});const user=await auth.json();if(!user?.id)return json(401,{success:false,message:"Learner account could not be verified."});
 const q=new URLSearchParams({user_id:"eq."+user.id,product_id:"eq.ksef_project_centre",active:"eq.true",expires_at:"gt."+new Date().toISOString(),select:"id,expires_at",limit:"1"});
 const r=await fetch(url+"/rest/v1/entitlements?"+q,{headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey}});if(!r.ok)throw new Error("Entitlement lookup failed.");const rows=await r.json();return json(200,{success:true,paid:rows.length>0,expiresAt:rows[0]?.expires_at||null});
 }catch(e){console.error("KSEF access check failed:",e.message);return json(500,{success:false,message:"Unable to verify KSEF access right now."});}
};