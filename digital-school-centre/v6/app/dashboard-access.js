(function(root){
"use strict";
const LEADERS=["school_owner","director","headteacher","deputy_headteacher","dos","administrator","registrar"];
const TEACHERS=["teacher","class_teacher"];
const FAMILY=["parent","learner"];
const LINKS={
 school:["./live.html","./team.html","./operations.html","./cbc-exam-centre.html","./cbc-analytics.html","./kjsea-results.html","./timetable.html"],
 teacher:["./cbc-exam-centre.html","./cbc-analytics.html","./timetable.html"],
 family:["./parent-progress.html"]
};
function roleGroup(role){
 const r=String(role||"").toLowerCase();
 if(LEADERS.includes(r))return "school";
 if(TEACHERS.includes(r))return "teacher";
 if(FAMILY.includes(r))return "family";
 return "limited";
}
function allowedLinks(role){return LINKS[roleGroup(role)]||[];}
root.DSC_DASHBOARD_ACCESS={roleGroup,allowedLinks,LEADERS:LEADERS.slice(),TEACHERS:TEACHERS.slice(),FAMILY:FAMILY.slice()};
if(typeof module!=="undefined"&&module.exports)module.exports=root.DSC_DASHBOARD_ACCESS;
})(typeof globalThis!=="undefined"?globalThis:this);
