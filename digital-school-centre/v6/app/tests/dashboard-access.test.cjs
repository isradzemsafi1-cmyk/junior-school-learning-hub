const test=require("node:test");
const assert=require("node:assert/strict");
const A=require("../dashboard-access.js");
test("school leaders receive administrative and academic workspaces",()=>{
 assert.equal(A.roleGroup("school_owner"),"school");
 assert.ok(A.allowedLinks("headteacher").includes("./team.html"));
 assert.ok(A.allowedLinks("headteacher").includes("./kjsea-results.html"));
 assert.ok(A.allowedLinks("administrator").includes("./operations.html"));
});
test("teachers receive only teaching and assessment workspaces",()=>{
 assert.equal(A.roleGroup("teacher"),"teacher");
 assert.ok(A.allowedLinks("class_teacher").includes("./cbc-exam-centre.html"));
 assert.ok(!A.allowedLinks("teacher").includes("./live.html"));
 assert.ok(!A.allowedLinks("teacher").includes("./team.html"));
});
test("parents and learners receive family progress only",()=>{
 assert.equal(A.roleGroup("parent"),"family");
 assert.deepEqual(A.allowedLinks("learner"),["./parent-progress.html"]);
});
test("unknown or unsupported roles receive no workspace shortcuts",()=>{
 assert.equal(A.roleGroup("unknown"),"limited");
 assert.deepEqual(A.allowedLinks("unknown"),[]);
});
