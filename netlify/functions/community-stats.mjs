/* Public, aggregate-only JSLH community counters.
   The service-role key stays on the server; no personal data is returned. */
const json=(status,body)=>new Response(JSON.stringify(body),{
 status,
 headers:{
  "Content-Type":"application/json; charset=utf-8",
  "Cache-Control":"public, max-age=60, stale-while-revalidate=300",
  "X-Content-Type-Options":"nosniff"
 }
});
const exactCount=async(url,key,role)=>{
 const endpoint=new URL("/rest/v1/tuition_profiles",url);
 endpoint.searchParams.set("select","id");
 endpoint.searchParams.set("role","eq."+role);
 const response=await fetch(endpoint,{
  method:"GET",
  headers:{
   apikey:key,
   Authorization:"Bearer "+key,
   Range:"0-0",
   Prefer:"count=exact"
  }
 });
 if(!response.ok)throw new Error("Could not retrieve community totals.");
 const range=response.headers.get("content-range")||"";
 const match=range.match(/\/(\d+)$/);
 if(!match)throw new Error("Community total was not returned.");
 return Number(match[1]);
};
export default async request=>{
 if(request.method!=="GET"&&request.method!=="HEAD")return json(405,{error:"Method not allowed."});
 const url=Netlify.env.get("SUPABASE_URL");
 const serviceKey=Netlify.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!serviceKey)return json(503,{error:"Community statistics are not configured."});
 try{
  const [learners,teachers]=await Promise.all([
   exactCount(url,serviceKey,"learner"),
   exactCount(url,serviceKey,"teacher")
  ]);
  return json(200,{learners,teachers,updated_at:new Date().toISOString()});
 }catch(error){
  console.error("Public community statistics failed:",error);
  return json(503,{error:"Community statistics are temporarily unavailable."});
 }
};
