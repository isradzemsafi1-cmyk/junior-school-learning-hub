import { platformProducts } from "../lib/platform-catalog.mjs";

const reply=(status,body)=>new Response(JSON.stringify(body),{
  status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}
});
const SUPABASE_URL=()=>Netlify.env.get("SUPABASE_URL");
const SERVICE_KEY=()=>Netlify.env.get("SUPABASE_SERVICE_ROLE_KEY");
const PUBLISHABLE_KEY=()=>Netlify.env.get("SUPABASE_PUBLISHABLE_KEY")||"sb_publishable_uaOcRVaIwnvRl_wZhMhJ-Q_DhrqZyS_";

async function identify(request){
  const token=(request.headers.get("authorization")||"").replace(/^Bearer\\s+/i,"");
  if(!token)return null;
  const r=await fetch(`${SUPABASE_URL()}/auth/v1/user`,{
    headers:{apikey:PUBLISHABLE_KEY(),Authorization:`Bearer ${token}`}
  });
  if(!r.ok)return null;
  const user=await r.json();
  return user?.id?user.id:null;
}

export default async(request)=>{
  if(request.method!=="GET")return reply(405,{success:false,message:"GET only."});
  if(!SUPABASE_URL()||!SERVICE_KEY())return reply(500,{success:false,message:"Access service is not configured."});
  try{
    const userId=await identify(request);
    const url=new URL(request.url);
    const productId=url.searchParams.get("product_id");
    const headers={apikey:SERVICE_KEY(),Authorization:`Bearer ${SERVICE_KEY()}`};
    let entitlements=[];
    if(userId){
      const q=new URLSearchParams({
        user_id:`eq.${userId}`,active:"eq.true",
        expires_at:`gt.${new Date().toISOString()}`,
        select:"product_id,expires_at"
      });
      const r=await fetch(`${SUPABASE_URL()}/rest/v1/entitlements?${q}`,{headers});
      if(!r.ok)throw new Error("Could not verify account access.");
      entitlements=await r.json();
    }
    const owned=new Map(entitlements.map(row=>[row.product_id,row.expires_at]));
    const products=platformProducts.map(({product_id,title,section,price_kes,entitlement_hours,lifetime})=>({
      product_id,title,section,price_kes,
      duration_hours:entitlement_hours||null,
      lifetime:!!lifetime,
      unlocked:owned.has(product_id),
      expires_at:owned.get(product_id)||null
    }));
    if(productId){
      const item=products.find(p=>p.product_id===productId);
      if(!item)return reply(404,{success:false,message:"Product not found."});
      if(!userId)return reply(200,{success:true,authenticated:false,product:item});
      return reply(200,{success:true,authenticated:true,product:item});
    }
    return reply(200,{success:true,authenticated:!!userId,products});
  }catch(error){
    console.error("Platform access lookup failed:",error.message);
    return reply(500,{success:false,message:"Could not verify premium access."});
  }
};
