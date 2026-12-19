import test from "node:test";
import assert from "node:assert/strict";
import "../kjsea-engine.js";

const K = globalThis.SOMA_KJSEA;

test("uses the official KNEC KJSEA performance levels and per-subject points", () => {
  assert.deepEqual(K.LEVELS.map((x) => [x.code, x.min, x.max, x.points]), [
    ["EE1", 90, 100, 8], ["EE2", 75, 89, 7], ["ME1", 58, 74, 6], ["ME2", 41, 57, 5],
    ["AE1", 31, 40, 4], ["AE2", 21, 30, 3], ["BE1", 11, 20, 2], ["BE2", 0, 10, 1]
  ]);
  assert.equal(K.normaliseLevel(" ee1 "), "EE1");
  assert.equal(K.normaliseLevel("A"), "");
});

test("does not calculate an aggregate of subject points", () => {
  const report = K.analyseLearner({
    name: "Learner A",
    results: { english: "EE1", mathematics: "ME1", integratedScience: "BE2" }
  });
  assert.equal(report.subjectsEntered, 3);
  assert.equal(report.subjectResults.find((x) => x.key === "english").points, 8);
  assert.equal(report.subjectResults.find((x) => x.key === "mathematics").points, 6);
  assert.equal(report.subjectResults.find((x) => x.key === "integratedScience").points, 1);
  assert.equal(Object.hasOwn(report, "aggregatePoints"), false);
  assert.equal(Object.hasOwn(report, "totalPoints"), false);
});

test("ranks official pathway scores only when all three are supplied", () => {
  const incomplete = K.pathwayRanking({ stem: 60, socialSciences: 50 });
  assert.equal(incomplete.complete, false);
  assert.equal(incomplete.ranked.length, 0);
  const complete = K.pathwayRanking({ stem: 55, socialSciences: 68, artsSportsScience: 49 });
  assert.equal(complete.complete, true);
  assert.equal(complete.ranked[0].key, "socialSciences");
  assert.equal(complete.ranked[0].score, 68);
});

test("parses quoted CSV cells and maps official subject columns", () => {
  const rows = K.parseCsv('learner_name,admission_number,English,Mathematics,STEM_score,Social_Sciences_score,Arts_Sports_Science_score\\n"Amina, Wanjiku",A001,EE1,ME2,60,54,48');
  assert.equal(rows.length, 1);
  const learner = K.mapCsvRow(rows[0]);
  assert.equal(learner.name, "Amina, Wanjiku");
  assert.equal(learner.admissionNumber, "A001");
  assert.equal(learner.results.english, "EE1");
  assert.equal(learner.results.mathematics, "ME2");
  assert.equal(learner.pathwayScores.stem, 60);
});

test("class summary reports subject distributions without ranking learners by a total", () => {
  const summary = K.summarizeClass([
    { name: "A", results: { english: "EE1", mathematics: "ME1" }, pathwayScores: { stem: 60, socialSciences: 55, artsSportsScience: 45 } },
    { name: "B", results: { english: "BE2", mathematics: "ME2" }, pathwayScores: {} }
  ]);
  assert.equal(summary.learnerCount, 2);
  assert.equal(summary.subjects.find((x) => x.key === "english").distribution.EE1, 1);
  assert.equal(summary.subjects.find((x) => x.key === "english").missing, 0);
  assert.equal(summary.learnersWithOfficialPathwayScores, 1);
  assert.equal(Object.hasOwn(summary.learners[0], "aggregatePoints"), false);
});
