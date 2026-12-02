/* Digital School Centre V7 — CBC/CBE assessment engine.
 * Pure deterministic functions. No network, storage, DOM or framework dependencies.
 * Percentage boundaries are supplied by the school; defaults mirror the current
 * V6 school configuration and must be verified against current official guidance.
 */
(function(root){
'use strict';
const DEFAULT_BANDS=[
 {code:'EE1',min:90,max:100,level:'Exceeding Expectation',points:8,order:1},
 {code:'EE2',min:75,max:89.99,level:'Exceeding Expectation',points:7,order:2},
 {code:'ME1',min:58,max:74.99,level:'Meeting Expectation',points:6,order:3},
 {code:'ME2',min:41,max:57.99,level:'Meeting Expectation',points:5,order:4},
 {code:'AE1',min:31,max:40.99,level:'Approaching Expectation',points:4,order:5},
 {code:'AE2',min:21,max:30.99,level:'Approaching Expectation',points:3,order:6},
 {code:'BE1',min:11,max:20.99,level:'Below Expectation',points:2,order:7},
 {code:'BE2',min:0,max:10.99,level:'Below Expectation',points:1,order:8}
];
const num=v=>v===null||v===undefined||v===''?null:Number(v);
const round=(v,d=2)=>v===null||!Number.isFinite(v)?null:Number(v.toFixed(d));
function normalizeScore(raw,max){
 const s=num(raw),m=num(max);
 if(s===null||m===null)return null;
 if(!Number.isFinite(s)||!Number.isFinite(m)||m<=0||s<0||s>m)throw new RangeError('Score must be between zero and a positive maximum.');
 return round(s/m*100,4);
}
function validateBands(bands){
 if(!Array.isArray(bands)||!bands.length)throw new TypeError('At least one achievement band is required.');
 const b=bands.map(x=>({code:String(x.code||x.name||'').trim(),min:num(x.min??x.min_percent),max:num(x.max??x.max_percent),level:String(x.level||x.performance_level||''),points:num(x.points),order:num(x.order??x.sort_order)})).sort((a,b)=>a.min-b.min);
 for(let i=0;i<b.length;i++){
  const x=b[i]; if(!x.code||x.min===null||x.max===null||x.min<0||x.max>100||x.min>x.max)throw new RangeError('Achievement bands must have names and valid 0–100 boundaries.');
  if(i&&x.min<=b[i-1].max)throw new RangeError('Achievement bands overlap.');\n  if(i&&x.min-b[i-1].max>0.010001)throw new RangeError('Achievement bands must not leave percentage gaps.');
 }
 if(b[0].min!==0||b[b.length-1].max!==100)throw new RangeError('Achievement bands must cover 0% through 100%.');
 return b;
}
function classify(percent,bands=DEFAULT_BANDS){
 if(percent===null||percent===undefined)return null;
 const raw=Number(percent); if(!Number.isFinite(raw)||raw<0||raw>100)throw new RangeError('Percentage must be between 0 and 100.');\n const p=round(raw,2);
 const b=validateBands(bands).find(x=>p>=x.min&&p<=x.max+1e-8);
 return b?{code:b.code,level:b.level,points:b.points}:null;
}
function summarizeComponents(components,marks,{allowPartial=false}={}){
 const byId=new Map((marks||[]).map(m=>[m.component_id,m]));
 const rows=(components||[]).map(c=>{
  const m=byId.get(c.id),max=num(m?.maximum_score??c.maximum_score),raw=num(m?.raw_score);
  const numeric=(c.scoring_mode||'numeric')==='numeric';
  const percentage=numeric&&raw!==null&&max!==null?normalizeScore(raw,max):null;
  const weight=num(c.weight)>0?num(c.weight):null;
  return {componentId:c.id,title:c.title,scoringMode:c.scoring_mode||'numeric',rawScore:raw,maximumScore:max,percentage,weight,achievementCode:m?.achievement_code||null,status:m?.status||'missing',submitted:!!m&&((raw!==null&&numeric)||!!m.achievement_code)};
 });
 const required=rows.filter(x=>x.scoringMode==='numeric');
 const completed=required.filter(x=>x.percentage!==null);
 const allComplete=required.length>0&&completed.length===required.length;
 let percentage=null,provisional=null;
 if(completed.length){
  const weighted=completed.some(x=>x.weight!==null);
  const wsum=completed.reduce((s,x)=>s+(weighted?(x.weight||0):1),0);
  if(wsum>0)provisional=round(completed.reduce((s,x)=>s+x.percentage*(weighted?(x.weight||0):1),0)/wsum,2);
  if(allComplete||allowPartial)percentage=provisional;
 }
 return {components:rows,percentage,provisionalPercentage:provisional,complete:allComplete,completedCount:completed.length,requiredCount:required.length,completionRate:required.length?round(completed.length/required.length*100,1):null};
}
function buildLearnerResults({learners,components,marks,learningAreas,bands=DEFAULT_BANDS,allowPartial=false}){
 const compsByArea=new Map();
 for(const c of components||[]){const k=c.learning_area_id;if(!compsByArea.has(k))compsByArea.set(k,[]);compsByArea.get(k).push(c);}
 const marksByLearnerArea=new Map();
 for(const m of marks||[]){const c=(components||[]).find(x=>x.id===m.component_id);if(!c)continue;const k=m.learner_id+'|'+c.learning_area_id;if(!marksByLearnerArea.has(k))marksByLearnerArea.set(k,[]);marksByLearnerArea.get(k).push(m);}
 return (learners||[]).map(learner=>{
  const subjects=[];
  for(const [areaId,areaComponents] of compsByArea){
   const ms=marksByLearnerArea.get(learner.id+'|'+areaId)||[];
   const summary=summarizeComponents(areaComponents,ms,{allowPartial});
   const area=(learningAreas||[]).find(a=>a.id===areaId);
   subjects.push({learningAreaId:areaId,learningArea:area?.name||area?.title||'Learning area',...summary,achievement:classify(summary.percentage,bands)});
  }
  const assessable=subjects.filter(s=>s.percentage!==null);
  const mean=assessable.length?round(assessable.reduce((s,x)=>s+x.percentage,0)/assessable.length,2):null;
  const completedSubjects=subjects.filter(s=>s.complete).length;
  return {learner,subjects,mean,achievement:classify(mean,bands),subjectsAssessed:assessable.length,subjectsConfigured:subjects.length,subjectsComplete:completedSubjects,completionRate:subjects.length?round(completedSubjects/subjects.length*100,1):0};
 });
}
function rankRows(rows,{key=x=>x.mean,group=x=>'all'}={}){
 const buckets=new Map();for(const row of rows||[]){const k=group(row);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(row);}
 for(const items of buckets.values()){
  items.sort((a,b)=>(key(b)??-Infinity)-(key(a)??-Infinity)||String(a.learner?.full_name||'').localeCompare(String(b.learner?.full_name||'')));
  let previous=null,rank=0;items.forEach((x,i)=>{const v=key(x);if(v===null||v===undefined){x.position=null;return;}if(previous===null||Math.abs(v-previous)>1e-9)rank=i+1;x.position=rank;previous=v;});
 }
 return rows;
}
function statistics(values){
 const a=(values||[]).map(Number).filter(Number.isFinite).sort((x,y)=>x-y);
 if(!a.length)return {count:0,mean:null,median:null,min:null,max:null,range:null,standardDeviation:null};
 const mean=a.reduce((s,x)=>s+x,0)/a.length,mid=Math.floor(a.length/2),median=a.length%2?a[mid]:(a[mid-1]+a[mid])/2;
 const variance=a.reduce((s,x)=>s+(x-mean)**2,0)/a.length;
 return {count:a.length,mean:round(mean,2),median:round(median,2),min:round(a[0],2),max:round(a[a.length-1],2),range:round(a[a.length-1]-a[0],2),standardDeviation:round(Math.sqrt(variance),2)};
}
function distribution(rows,bands=DEFAULT_BANDS){
 const out=validateBands(bands).map(b=>({code:b.code,level:b.level,count:0}));
 for(const r of rows||[]){const c=classify(r.mean,bands);if(c){const x=out.find(y=>y.code===c.code);if(x)x.count++;}}
 return out;
}
function compareProgress(previous,current){
 const a=new Map((previous||[]).map(x=>[x.learner.id,x]));
 return (current||[]).flatMap(now=>{const before=a.get(now.learner.id);if(!before||before.mean===null||now.mean===null)return[];return[{learner:now.learner,previousMean:before.mean,currentMean:now.mean,change:round(now.mean-before.mean,2),comparableSubjects:now.subjects.filter(s=>s.percentage!==null&&before.subjects.some(p=>p.learningAreaId===s.learningAreaId&&p.percentage!==null)).length}];}).sort((x,y)=>y.change-x.change);
}
function completeness(learners,components,marks){
 const total=(learners||[]).length*(components||[]).filter(c=>(c.scoring_mode||'numeric')==='numeric').length;
 const entered=(marks||[]).filter(m=>m.raw_score!==null&&m.raw_score!==undefined).length;
 return {expected:total,entered,missing:Math.max(0,total-entered),rate:total?round(entered/total*100,1):0};
}
const api={DEFAULT_BANDS,normalizeScore,validateBands,classify,summarizeComponents,buildLearnerResults,rankRows,statistics,distribution,compareProgress,completeness};
root.DSC_CBC_ENGINE=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
