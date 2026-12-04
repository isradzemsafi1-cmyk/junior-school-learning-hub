const BUCKET="ksef-premium";
const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
const SUPABASE_URL=()=>Netlify.env.get("SUPABASE_URL"),KEY=()=>Netlify.env.get("SUPABASE_SERVICE_ROLE_KEY");
const PUBLISHABLE=()=>Netlify.env.get("SUPABASE_PUBLISHABLE_KEY")||"sb_publishable_uaOcRVaIwnvRl_wZhMhJ-Q_DhrqZyS_";
const allowed=new Set([
 "projects/01-smartfarm-360.md",
 "projects/02-smart-drain-guardian.md",
 "projects/03-ecosort-ai.md",
 "projects/04-solartherm-aqua.md",
 "projects/05-regenride.md",
 "projects/06-mathquest.md",
 "projects/07-mechasort-360.md",
 "projects/08-aquaclean-360.md",
 "projects/09-ecopave-360.md",
 "projects/10-eco-sound.md",
 "projects/11-fireguard-360.md",
 "projects/12-aqua-guard.md",
 "projects/13-solardry-mini.md",
 "projects/14-erosion-shield.md",
 "projects/15-coolbox-passive.md",
 "projects/16-footflow.md",
 "projects/17-sunlite-study.md",
 "projects/18-quietclass.md",
 "projects/19-leakalert.md",
 "projects/20-mtaani-sound.md",
 "projects/21-skymaker-powered-flight.md",
 "projects/22-windpower-mini.md",
 "projects/23-hydropower-lab.md",
 "projects/24-solar-tracker.md",
 "projects/25-smart-greenhouse.md",
 "projects/26-auto-bin.md",
 "projects/27-water-level-guard.md",
 "projects/28-smart-traffic-light.md",
 "projects/29-mini-electric-car.md",
 "projects/30-maglev-demo.md",
 "projects/31-hydraulic-lift.md",
 "projects/32-earthquake-resistant-building.md",
 "projects/33-bridge-strength-tester.md",
 "projects/34-biogas-model.md",
 "projects/35-solar-cooker.md",
 "projects/36-smart-security-alarm.md",
 "projects/37-automatic-street-light.md",
 "projects/38-water-saver-tap.md",
 "projects/39-mini-weather-station.md",
 "projects/40-smart-poultry-monitor.md",
 "competition-dossiers/01-smartfarm-360.md",
 "competition-dossiers/02-smart-drain-guardian.md",
 "competition-dossiers/03-ecosort-ai.md",
 "competition-dossiers/04-solartherm-aqua.md",
 "competition-dossiers/05-regenride.md",
 "competition-dossiers/06-mathquest.md",
 "competition-dossiers/07-mechasort-360.md",
 "competition-dossiers/08-aquaclean-360.md",
 "competition-dossiers/09-ecopave-360.md",
 "competition-dossiers/10-eco-sound.md",
 "competition-dossiers/11-fireguard-360.md",
 "competition-dossiers/12-aqua-guard.md",
 "competition-dossiers/13-solardry-mini.md",
 "competition-dossiers/14-erosion-shield.md",
 "competition-dossiers/15-coolbox-passive.md",
 "competition-dossiers/16-footflow.md",
 "competition-dossiers/17-sunlite-study.md",
 "competition-dossiers/18-quietclass.md",
 "competition-dossiers/19-leakalert.md",
 "competition-dossiers/20-mtaani-sound.md",
printable-research-worksheets.html,
competition-dossiers/index.html
]);
async function userIdFrom(request){
 const token=(request.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");if(!token)return null;
 const r=await fetch(SUPABASE_URL()+"/auth/v1/user",{headers:{apikey:PUBLISHABLE(),Authorization:"Bearer "+token}});
 if(!r.ok)return null;const u=await r.json();return u?.id||null;
}
async function hasEntitlement(id){
 const q=new URLSearchParams({user_id:"eq."+id,product_id:"eq.ksef_project_centre",active:"eq.true",expires_at:"gt."+new Date().toISOString(),select:"id",limit:"1"});
 const r=await fetch(SUPABASE_URL()+"/rest/v1/entitlements?"+q,{headers:{apikey:KEY(),Authorization:"Bearer "+KEY()}});
 if(!r.ok)throw new Error("Entitlement lookup failed.");return (await r.json()).length>0;
}
async function download(path){
 const r=await fetch(SUPABASE_URL()+"/storage/v1/object/"+BUCKET+"/"+path,{headers:{apikey:KEY(),Authorization:"Bearer "+KEY()}});
 if(!r.ok)throw new Error("Private KSEF object missing: "+path);return r;
}
function b64(bytes){let binary="";for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(binary);}
export default async(request)=>{
 if(request.method!=="GET")return reply(405,{success:false,message:"GET only."});
 if(!SUPABASE_URL()||!KEY())return reply(500,{success:false,message:"KSEF private content service is not configured."});
 try{
  const id=await userIdFrom(request);if(!id)return reply(401,{success:false,message:"Sign in to access KSEF resources."});
  if(!await hasEntitlement(id))return reply(403,{success:false,message:"KSEF access requires the one-time KSh 300 purchase."});
  const file=new URLSearchParams(new URL(request.url).search).get("file")||"";
  if(!allowed.has(file))return reply(400,{success:false,message:"Invalid KSEF resource."});
  const object=await download(file);
  if(file.endsWith(".md")){
   let markdown=await object.text();
   const matches=[...markdown.matchAll(/!\[([^\]]*)\]\((?:\.\.\/)?diagrams\/([a-z0-9-]+\.svg)\)/gi)];
   for(const match of matches){
    const diagram=await download("diagrams/"+match[2]);
    const data="data:image/svg+xml;base64,"+b64(new Uint8Array(await diagram.arrayBuffer()));
    markdown=markdown.replace(match[0],"!["+match[1]+"]("+data+")");
   }
   return new Response(markdown,{status:200,headers:{"Content-Type":"text/markdown; charset=utf-8","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
  }
  let body=object.body;
  if(file==="competition-dossiers/index.html"){
   let html=await object.text();
   html=html.replace(new RegExp('href="../projects/(\\d{2})-[^"]+\\.md"','g'),(_,number)=>'href="/ksef-project-centre/?project='+number+'"');
   body=html;
  }
  const type=file.endsWith(".svg")?"image/svg+xml": "text/html; charset=utf-8";
  return new Response(body,{status:200,headers:{"Content-Type":type,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 }catch(e){console.error("KSEF private content error:",e.message);return reply(500,{success:false,message:"Unable to load the purchased KSEF resource."});}
};