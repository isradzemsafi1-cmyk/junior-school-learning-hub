/* One-time KSEF content migration. Keep disabled until KSEF_MIGRATION_SECRET is configured. */
const PROJECT="isradzemsafi1-cmyk/junior-school-learning-hub";
const SOURCE_COMMIT="0ba0a8ad81e73af1c819a617d9cc29d99158ce87";
const BUCKET="ksef-premium";
const ASSETS=[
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
  "diagrams/01-smartfarm-360.svg",
  "diagrams/02-smart-drain-guardian.svg",
  "diagrams/03-ecosort-ai.svg",
  "diagrams/04-solartherm-aqua.svg",
  "diagrams/05-regenride.svg",
  "diagrams/06-mathquest.svg",
  "diagrams/07-mechasort-360.svg",
  "diagrams/08-aquaclean-360.svg",
  "diagrams/09-ecopave-360.svg",
  "diagrams/10-eco-sound.svg",
  "diagrams/11-fireguard-360.svg",
  "diagrams/12-aqua-guard.svg",
  "diagrams/13-solardry-mini.svg",
  "diagrams/14-erosion-shield.svg",
  "diagrams/15-coolbox-passive.svg",
  "diagrams/16-footflow.svg",
  "diagrams/17-sunlite-study.svg",
  "diagrams/18-quietclass.svg",
  "diagrams/19-leakalert.svg",
  "diagrams/20-mtaani-sound.svg",
  "diagrams/21-skymaker-powered-flight.svg",
  "diagrams/22-windpower-mini.svg",
  "diagrams/23-hydropower-lab.svg",
  "diagrams/24-solar-tracker.svg",
  "diagrams/25-smart-greenhouse.svg",
  "diagrams/26-auto-bin.svg",
  "diagrams/27-water-level-guard.svg",
  "diagrams/28-smart-traffic-light.svg",
  "diagrams/29-mini-electric-car.svg",
  "diagrams/30-maglev-demo.svg",
  "diagrams/31-hydraulic-lift.svg",
  "diagrams/32-earthquake-resistant-building.svg",
  "diagrams/33-bridge-strength-tester.svg",
  "diagrams/34-biogas-model.svg",
  "diagrams/35-solar-cooker.svg",
  "diagrams/36-smart-security-alarm.svg",
  "diagrams/37-automatic-street-light.svg",
  "diagrams/38-water-saver-tap.svg",
  "diagrams/39-mini-weather-station.svg",
  "diagrams/40-smart-poultry-monitor.svg",
  "printable-research-worksheets.html",
  "competition-dossiers/index.html"
];
const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
export default async(request)=>{
 if(request.method!=="POST")return reply(405,{success:false,message:"POST only."});
 const expected=Netlify.env.get("KSEF_MIGRATION_SECRET");
 const supplied=(request.headers.get("authorization")||"").replace(/^Bearer\\s+/i,"");
 if(!expected||!supplied||supplied!==expected)return reply(401,{success:false,message:"Migration authorization failed."});
 const url=Netlify.env.get("SUPABASE_URL"),key=Netlify.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!key)return reply(500,{success:false,message:"Supabase server configuration is missing."});
 const headers={apikey:key,Authorization:"Bearer "+key};
 try{
  const create=await fetch(url+"/storage/v1/bucket",{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({id:BUCKET,name:BUCKET,public:false,file_size_limit:10485760,allowed_mime_types:["text/markdown","text/html","image/svg+xml"]})});
  if(!create.ok&&create.status!==409){const t=await create.text();throw new Error("Could not create private bucket: "+t.slice(0,300));}
  const check=await fetch(url+"/storage/v1/bucket/"+BUCKET,{headers});
  if(!check.ok)throw new Error("Could not verify private bucket.");
  const bucket=await check.json();if(bucket.public!==false)throw new Error("Existing ksef-premium bucket is public. Migration stopped.");
  const results=[];let failed=0;
  for(const path of ASSETS){
   try{
    const source=await fetch("https://raw.githubusercontent.com/"+PROJECT+"/"+SOURCE_COMMIT+"/ksef-project-centre/"+path);
    if(!source.ok)throw new Error("GitHub source returned "+source.status);
    const mime=path.endsWith(".svg")?"image/svg+xml":path.endsWith(".html")?"text/html; charset=utf-8":"text/markdown; charset=utf-8";
    const upload=await fetch(url+"/storage/v1/object/"+BUCKET+"/"+path,{method:"POST",headers:{...headers,"Content-Type":mime,"x-upsert":"true","Cache-Control":"private, no-store"},body:await source.arrayBuffer()});
    if(!upload.ok)throw new Error("Storage upload returned "+upload.status+": "+(await upload.text()).slice(0,200));
    results.push(path);
   }catch(e){failed++;results.push({path,error:e.message});}
  }
  return reply(failed?207:200,{success:failed===0,bucket:BUCKET,private:true,uploaded:results.filter(x=>typeof x==="string").length,failed,results});
 }catch(e){console.error("KSEF migration failed:",e.message);return reply(500,{success:false,message:e.message});}
};