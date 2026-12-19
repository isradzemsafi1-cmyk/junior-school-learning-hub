const test = require("node:test");
const assert = require("node:assert/strict");
const CBC = require("../cbc-engine.js");
const Cards = require("../cbc-report-cards-engine.js");

function sampleRow(id, name, maths, english, mathsComplete = true, englishComplete = true) {
  return {
    learner: { id, full_name: name, admission_number: "A" + id },
    subjects: [
      { learningAreaId: "math", learningArea: "Mathematics", complete: mathsComplete, percentage: maths, provisionalPercentage: maths, completedCount: mathsComplete ? 1 : 0, requiredCount: 1, components: [{ componentId: "m-" + id, scoringMode: "numeric", submitted: mathsComplete }] },
      { learningAreaId: "eng", learningArea: "English", complete: englishComplete, percentage: english, provisionalPercentage: english, completedCount: englishComplete ? 1 : 0, requiredCount: 1, components: [{ componentId: "e-" + id, scoringMode: "numeric", submitted: englishComplete }] }
    ]
  };
}
function context(rows, status = "approved") {
  const components = [];
  const marks = [];
  rows.forEach((row) => {
    components.push({ id: "m-" + row.learner.id, learning_area_id: "math", scoring_mode: "numeric" });
    components.push({ id: "e-" + row.learner.id, learning_area_id: "eng", scoring_mode: "numeric" });
    marks.push({ learner_id: row.learner.id, component_id: "m-" + row.learner.id, teacher_comment: "Good problem solving." });
  });
  return { components, marks, bands: CBC.DEFAULT_BANDS, assessmentStatus: status };
}

test("issues overall mean only when every configured numeric learning area is complete", () => {
  const row = sampleRow("1", "Amina", 80, 60);
  const card = Cards.buildReportCard(row, context([row]), CBC);
  assert.equal(card.overallComplete, true);
  assert.equal(card.overallMean, 70);
  assert.equal(card.overallAchievement.code, "ME2");
  assert.equal(card.issuedFromFinalisedAssessment, true);
});

test("missing marks are not converted to zero and block final overall mean", () => {
  const row = sampleRow("2", "Brian", 80, null, true, false);
  const card = Cards.buildReportCard(row, context([row]), CBC);
  assert.equal(card.subjects[0].finalPercentage, 80);
  assert.equal(card.subjects[1].state, "incomplete");
  assert.equal(card.subjects[1].finalPercentage, null);
  assert.equal(card.overallMean, null);
  assert.equal(card.overallComplete, false);
});

test("qualitative evidence stays qualitative and is not converted into a percentage", () => {
  const row = {
    learner: { id: "3", full_name: "Cynthia" },
    subjects: [{
      learningAreaId: "art", learningArea: "Creative Arts",
      complete: false, percentage: null, provisionalPercentage: null,
      completedCount: 0, requiredCount: 0,
      components: [{ componentId: "art-1", scoringMode: "rubric", submitted: true }]
    }]
  };
  const ctx = {
    assessmentStatus: "locked",
    components: [{ id: "art-1", learning_area_id: "art", scoring_mode: "rubric" }],
    marks: [{ learner_id: "3", component_id: "art-1", achievement_code: "Proficient", evidence_reference: "Portfolio 2" }],
    bands: CBC.DEFAULT_BANDS
  };
  const card = Cards.buildReportCard(row, ctx, CBC);
  assert.equal(card.subjects[0].state, "qualitative-complete");
  assert.equal(card.subjects[0].finalPercentage, null);
  assert.equal(card.overallMean, null);
  assert.equal(card.subjects[0].feedback[0].achievementCode, "Proficient");
});

test("pending qualitative evidence prevents a final report-card mean", () => {
  const row = {
    learner: { id: "4", full_name: "David" },
    subjects: [{
      learningAreaId: "science", learningArea: "Integrated Science",
      complete: true, percentage: 85, provisionalPercentage: 85,
      completedCount: 1, requiredCount: 1,
      components: [
        { componentId: "s-num", scoringMode: "numeric", submitted: true },
        { componentId: "s-rubric", scoringMode: "rubric", submitted: false }
      ]
    }]
  };
  const ctx = {
    assessmentStatus: "approved",
    components: [
      { id: "s-num", learning_area_id: "science", scoring_mode: "numeric" },
      { id: "s-rubric", learning_area_id: "science", scoring_mode: "rubric" }
    ],
    marks: [{ learner_id: "4", component_id: "s-num", raw_score: 85 }],
    bands: CBC.DEFAULT_BANDS
  };
  const card = Cards.buildReportCard(row, ctx, CBC);
  assert.equal(card.subjects[0].state, "qualitative-incomplete");
  assert.equal(card.subjects[0].finalPercentage, null);
  assert.equal(card.overallMean, null);
});

test("merit list includes only learners with complete comparable numeric learning areas and shares ties", () => {
  const a = sampleRow("1", "Amina", 80, 80);
  const b = sampleRow("2", "Brian", 80, 80);
  const c = sampleRow("3", "Cynthia", 90, null, true, false);
  const result = Cards.buildMeritList([a, b, c], context([a, b, c]), CBC);
  assert.equal(result.eligibleCount, 2);
  assert.equal(result.excludedCount, 1);
  assert.deepEqual(result.cards.map((x) => x.position), [1, 1]);
});
