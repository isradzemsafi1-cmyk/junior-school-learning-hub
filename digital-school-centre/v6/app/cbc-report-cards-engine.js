/* Pure report-card assembly for Digital School V7.
 * Uses only finalized numeric learning-area results; qualitative evidence remains qualitative.
 */
(function (root) {
  "use strict";
  function round(value, places) {
    const p = Math.pow(10, places || 2);
    return Math.round((Number(value) + Number.EPSILON) * p) / p;
  }

  function buildReportCard(row, context, cbcEngine) {
    const ctx = context || {};
    const engine = cbcEngine || root.DSC_CBC_ENGINE;
    if (!row || !row.learner || !engine) throw new TypeError("Learner result and CBC engine are required.");
    const components = ctx.components || [];
    const marks = ctx.marks || [];
    const bands = ctx.bands && ctx.bands.length ? ctx.bands : engine.DEFAULT_BANDS;

    const subjects = (row.subjects || []).map(function (subject) {
      const areaComponents = components.filter(function (component) {
        return component.learning_area_id === subject.learningAreaId;
      });
      const numeric = areaComponents.filter(function (component) {
        return (component.scoring_mode || "numeric") === "numeric";
      });
      const qualitative = areaComponents.filter(function (component) {
        return (component.scoring_mode || "numeric") !== "numeric";
      });
      const subjectMarks = marks.filter(function (mark) {
        return mark.learner_id === row.learner.id && areaComponents.some(function (component) {
          return component.id === mark.component_id;
        });
      });
      const feedback = subjectMarks.map(function (mark) {
        return {
          comment: String(mark.teacher_comment || "").trim(),
          achievementCode: String(mark.achievement_code || "").trim(),
          evidenceReference: String(mark.evidence_reference || "").trim()
        };
      }).filter(function (item) { return item.comment || item.achievementCode || item.evidenceReference; });
      const qualitativeComplete = qualitative.length > 0 && qualitative.every(function (component) {
        const summary = (subject.components || []).find(function (item) { return item.componentId === component.id; });
        return !!summary && summary.submitted;
      });
      let state = "not-configured";
      let finalPercentage = null;
      let achievement = null;
      if (numeric.length > 0) {
        if (subject.complete && subject.percentage !== null && subject.percentage !== undefined) {
          if (qualitative.length > 0 && !qualitativeComplete) {
            state = "qualitative-incomplete";
          } else {
            state = "complete";
            finalPercentage = Number(subject.percentage);
            achievement = engine.classify(finalPercentage, bands);
          }
        } else {
          state = "incomplete";
        }
      } else if (qualitative.length > 0) {
        state = qualitativeComplete ? "qualitative-complete" : "qualitative-incomplete";
      }
      return {
        learningAreaId: subject.learningAreaId,
        learningArea: subject.learningArea,
        state: state,
        finalPercentage: finalPercentage,
        achievement: achievement,
        numericComponents: numeric.length,
        qualitativeComponents: qualitative.length,
        completedNumericComponents: subject.completedCount || 0,
        requiredNumericComponents: subject.requiredCount || numeric.length,
        provisionalPercentage: subject.provisionalPercentage == null ? null : Number(subject.provisionalPercentage),
        feedback: feedback
      };
    });

    const allNumericComplete = subjects.length > 0 && subjects.every(function (subject) {
      return subject.state === "complete";
    });
    const overallMean = allNumericComplete
      ? round(subjects.reduce(function (sum, subject) { return sum + subject.finalPercentage; }, 0) / subjects.length, 2)
      : null;

    return {
      learner: row.learner,
      subjects: subjects,
      configuredLearningAreas: subjects.length,
      completedNumericLearningAreas: subjects.filter(function (subject) { return subject.state === "complete"; }).length,
      overallComplete: allNumericComplete,
      overallMean: overallMean,
      overallAchievement: overallMean === null ? null : engine.classify(overallMean, bands),
      issuedFromFinalisedAssessment: ["approved", "locked"].includes(String(ctx.assessmentStatus || "").toLowerCase())
    };
  }

  function buildMeritList(rows, context, cbcEngine) {
    const cards = (rows || []).map(function (row) {
      return buildReportCard(row, context, cbcEngine);
    }).filter(function (card) {
      return card.overallComplete && card.overallMean !== null;
    });
    cards.sort(function (a, b) {
      return b.overallMean - a.overallMean ||
        String(a.learner.full_name || "").localeCompare(String(b.learner.full_name || ""));
    });
    let previous = null;
    let rank = 0;
    cards.forEach(function (card, index) {
      if (previous === null || Math.abs(card.overallMean - previous) > 1e-9) rank = index + 1;
      card.position = rank;
      previous = card.overallMean;
    });
    return {
      eligibleCount: cards.length,
      excludedCount: (rows || []).length - cards.length,
      cards: cards
    };
  }

  root.DSC_REPORT_CARD_ENGINE = {
    buildReportCard: buildReportCard,
    buildMeritList: buildMeritList
  };
  if (typeof module !== "undefined" && module.exports) module.exports = root.DSC_REPORT_CARD_ENGINE;
})(typeof globalThis !== "undefined" ? globalThis : this);
