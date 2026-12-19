import test from "node:test";
import assert from "node:assert/strict";

globalThis.window = globalThis;
await import("../scheme-to-lesson.js");

const engine = window.SOMA_SCHEME_TO_LESSON;

test("maps a scheme row into lesson-plan fields", () => {
  const row = engine.mapSchemeRow(
    ["WK", "LSN", "TOPIC", "SUB-TOPIC", "OBJECTIVES", "L/ACTIVITIES", "L/T AIDS", "REMARKS"],
    ["2", "3", "Living Things", "Classification", "Learners classify organisms using observable features.", "Group sorting and discussion", "Specimens and charts", "Review vocabulary"]
  );
  assert.equal(row.week, "2");
  assert.equal(row.lesson, "3");
  assert.equal(row.topic, "Living Things");
  assert.equal(row.subTopic, "Classification");
  assert.match(row.objective, /classify organisms/);
  assert.match(row.learningActivities, /Group sorting/);
});

test("excludes breaks and assessment closing rows", () => {
  assert.equal(engine.isTeachingRow({ topic: "MIDTERM BREAK", subTopic: "", objective: "" }), false);
  assert.equal(engine.isTeachingRow({ topic: "Assessment and school closing", subTopic: "", objective: "" }), false);
  assert.equal(engine.isTeachingRow({ topic: "Fractions", subTopic: "Equivalent fractions", objective: "Compare fractions" }), true);
});

test("builds a no-API lesson payload preserving the scheme outcome", () => {
  const payload = engine.buildPayload({
    week: "4",
    lesson: "2",
    topic: "Fractions",
    subTopic: "Equivalent fractions",
    objective: "Learners identify equivalent fractions.",
    learningActivities: "Use fraction strips."
  }, {
    grade: "Grade 7",
    learningArea: "Mathematics",
    term: "Term 1",
    academicYear: "2027",
    schoolName: "Example School",
    teacherName: "Teacher A"
  });
  assert.equal(payload.documentType, "Lesson Plan");
  assert.equal(payload.topic, "Equivalent fractions");
  assert.equal(payload.learningOutcomes, "Learners identify equivalent fractions.");
  assert.match(payload.instructions, /Week: 4; lesson: 2/);
  assert.match(payload.curriculumNotes, /Use fraction strips/);
});
