/* KJSEA results interpretation engine.
 * Based on KNEC KJSEA Regulations (February 2026).
 * Deliberately does not add subject points into an aggregate or invent pathway scores.
 */
(function (root) {
  "use strict";

  const LEVELS = [
    { code: "EE1", min: 90, max: 100, points: 8, band: "Exceeding Expectation" },
    { code: "EE2", min: 75, max: 89, points: 7, band: "Exceeding Expectation" },
    { code: "ME1", min: 58, max: 74, points: 6, band: "Meeting Expectation" },
    { code: "ME2", min: 41, max: 57, points: 5, band: "Meeting Expectation" },
    { code: "AE1", min: 31, max: 40, points: 4, band: "Approaching Expectation" },
    { code: "AE2", min: 21, max: 30, points: 3, band: "Approaching Expectation" },
    { code: "BE1", min: 11, max: 20, points: 2, band: "Below Expectation" },
    { code: "BE2", min: 0, max: 10, points: 1, band: "Below Expectation" }
  ];

  const SUBJECTS = [
    { key: "english", label: "English" },
    { key: "kiswahili", label: "Kiswahili" },
    { key: "mathematics", label: "Mathematics" },
    { key: "kenyanSignLanguage", label: "Kenyan Sign Language" },
    { key: "integratedScience", label: "Integrated Science" },
    { key: "agriculture", label: "Agriculture" },
    { key: "socialStudies", label: "Social Studies" },
    { key: "cre", label: "Christian Religious Education (CRE)" },
    { key: "ire", label: "Islamic Religious Education (IRE)" },
    { key: "hre", label: "Hindu Religious Education (HRE)" },
    { key: "creativeArtsSports", label: "Creative Arts & Sports" },
    { key: "preTechnicalStudies", label: "Pre-technical Studies" }
  ];

  const PATHWAYS = [
    { key: "stem", label: "STEM" },
    { key: "socialSciences", label: "Social Sciences" },
    { key: "artsSportsScience", label: "Arts & Sports Science" }
  ];

  function normalise(value) {
    return String(value == null ? "" : value).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }

  function normaliseLevel(value) {
    const code = String(value == null ? "" : value).trim().toUpperCase().replace(/\s+/g, "");
    return LEVELS.some(function (item) { return item.code === code; }) ? code : "";
  }

  function parseScore(value) {
    if (value === "" || value == null) return null;
    const score = Number(value);
    return Number.isFinite(score) && score >= 0 && score <= 75 ? score : null;
  }

  function parseCsv(text) {
    const input = String(text || "").replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;
    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      if (quoted) {
        if (ch === '"' && input[i + 1] === '"') { field += '"'; i++; }
        else if (ch === '"') quoted = false;
        else field += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ",") { row.push(field.trim()); field = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && input[i + 1] === "\n") i++;
        row.push(field.trim()); field = "";
        if (row.some(function (cell) { return cell !== ""; })) rows.push(row);
        row = [];
      } else field += ch;
    }
    row.push(field.trim());
    if (row.some(function (cell) { return cell !== ""; })) rows.push(row);
    if (!rows.length) return [];
    const headers = rows.shift().map(function (value) { return value.trim(); });
    return rows.map(function (cells) {
      const record = {};
      headers.forEach(function (header, index) { record[header] = cells[index] || ""; });
      return record;
    });
  }

  function firstValue(record, aliases) {
    const keys = Object.keys(record || {});
    for (const alias of aliases) {
      const found = keys.find(function (key) { return normalise(key) === normalise(alias); });
      if (found != null && String(record[found] || "").trim() !== "") return record[found];
    }
    return "";
  }

  function mapCsvRow(record) {
    const results = {};
    SUBJECTS.forEach(function (subject) {
      const value = firstValue(record, [subject.label, subject.key]);
      results[subject.key] = normaliseLevel(value);
    });
    const pathwayScores = {};
    PATHWAYS.forEach(function (pathway) {
      const aliases = [
        pathway.key + "_score",
        pathway.label + " score",
        pathway.label
      ];
      pathwayScores[pathway.key] = parseScore(firstValue(record, aliases));
    });
    return {
      name: firstValue(record, ["learner_name", "learner name", "learner", "name"]),
      admissionNumber: firstValue(record, ["admission_number", "admission number", "admission no"]),
      results: results,
      pathwayScores: pathwayScores
    };
  }

  function pathwayRanking(scores) {
    const values = PATHWAYS.map(function (pathway) {
      return { key: pathway.key, label: pathway.label, score: parseScore(scores && scores[pathway.key]) };
    });
    if (values.some(function (item) { return item.score == null; })) {
      return { complete: false, ranked: [], missing: values.filter(function (item) { return item.score == null; }).map(function (item) { return item.label; }) };
    }
    values.sort(function (a, b) { return b.score - a.score || a.label.localeCompare(b.label); });
    return { complete: true, ranked: values };
  }

  function analyseLearner(record) {
    const results = record && record.results ? record.results : {};
    const subjectResults = SUBJECTS.map(function (subject) {
      const code = normaliseLevel(results[subject.key]);
      const level = LEVELS.find(function (item) { return item.code === code; }) || null;
      return {
        key: subject.key,
        subject: subject.label,
        code: code || "—",
        band: level ? level.band : "Not entered",
        points: level ? level.points : null,
        scoreRange: level ? level.min + "–" + level.max : "—"
      };
    }).filter(function (item) { return item.points != null; });

    const pathwayScores = {};
    PATHWAYS.forEach(function (pathway) {
      pathwayScores[pathway.key] = parseScore(record && record.pathwayScores && record.pathwayScores[pathway.key]);
    });

    return {
      name: String(record && record.name || "Learner").trim(),
      admissionNumber: String(record && record.admissionNumber || "").trim(),
      subjectResults: subjectResults,
      subjectsEntered: subjectResults.length,
      strongestSubjects: subjectResults.filter(function (item) { return item.points >= 7; }).sort(function (a, b) { return b.points - a.points || a.subject.localeCompare(b.subject); }),
      supportSubjects: subjectResults.filter(function (item) { return item.points <= 3; }).sort(function (a, b) { return a.points - b.points || a.subject.localeCompare(b.subject); }),
      pathwayScores: pathwayScores,
      pathwayRanking: pathwayRanking(pathwayScores)
    };
  }

  function summarizeClass(records) {
    const learners = (records || []).map(analyseLearner);
    const subjects = SUBJECTS.map(function (subject) {
      const values = learners.map(function (learner) {
        return learner.subjectResults.find(function (item) { return item.key === subject.key; });
      }).filter(Boolean);
      const distribution = {};
      LEVELS.forEach(function (level) { distribution[level.code] = values.filter(function (item) { return item.code === level.code; }).length; });
      return {
        key: subject.key,
        subject: subject.label,
        entered: values.length,
        missing: learners.length - values.length,
        distribution: distribution,
        strong: values.filter(function (item) { return item.points >= 7; }).length,
        support: values.filter(function (item) { return item.points <= 3; }).length
      };
    });
    const pathwayAverages = PATHWAYS.map(function (pathway) {
      const values = learners.map(function (learner) { return learner.pathwayScores[pathway.key]; }).filter(function (value) { return value != null; });
      return {
        key: pathway.key,
        pathway: pathway.label,
        count: values.length,
        average: values.length ? values.reduce(function (sum, value) { return sum + value; }, 0) / values.length : null
      };
    });
    return {
      learnerCount: learners.length,
      learnersWithOfficialPathwayScores: learners.filter(function (learner) { return learner.pathwayRanking.complete; }).length,
      subjects: subjects,
      pathwayAverages: pathwayAverages,
      learners: learners
    };
  }

  root.SOMA_KJSEA = {
    LEVELS: LEVELS,
    SUBJECTS: SUBJECTS,
    PATHWAYS: PATHWAYS,
    normaliseLevel: normaliseLevel,
    parseCsv: parseCsv,
    mapCsvRow: mapCsvRow,
    pathwayRanking: pathwayRanking,
    analyseLearner: analyseLearner,
    summarizeClass: summarizeClass
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
