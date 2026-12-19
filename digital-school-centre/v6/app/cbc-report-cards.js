(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const Cards = window.DSC_REPORT_CARD_ENGINE;
  const CBC = window.DSC_CBC_ENGINE;

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));
  }
  function current() {
    if (typeof selected !== "function") return null;
    try { return selected(); } catch (_) { return null; }
  }
  function isFinalised(d) {
    return !!(d && d.assessment && ["approved", "locked"].includes(String(d.assessment.status || "").toLowerCase()));
  }
  function cardContext(d) {
    return {
      components: d.components,
      marks: d.marks,
      bands: d.bands,
      assessmentStatus: d.assessment && d.assessment.status
    };
  }
  function schoolName() {
    return (typeof school !== "undefined" && school && (school.display_name || school.legal_name)) || "School";
  }
  function gradeName(learner) {
    return (typeof data !== "undefined" && data.grades.find((grade) => grade.id === learner.grade_id)?.name) || "—";
  }
  function streamName(learner) {
    return (typeof data !== "undefined" && data.streams.find((stream) => stream.id === learner.stream_id)?.name) || "—";
  }
  function assessmentLabel(d) {
    const assessment = d.assessment || {};
    const year = assessment.academic_year_name || assessment.academic_year || "";
    const term = assessment.term_name || assessment.term || "";
    return [assessment.name || "School assessment", term, year].filter(Boolean).join(" · ");
  }

  function renderCard(card, d, watermark) {
    const learner = card.learner;
    const subjectRows = card.subjects.map((subject) => {
      let status = "";
      let bar = "";
      if (subject.state === "complete") {
        status = '<b>' + fmt(subject.finalPercentage) + '% · ' + esc(subject.achievement?.code || "—") + '</b>';
        bar = '<div class="report-bar"><i style="width:' + Math.max(0, Math.min(100, subject.finalPercentage)) + '%"></i></div>';
      } else if (subject.state === "incomplete") {
        status = '<span class="report-status">Incomplete — ' + subject.completedNumericComponents + '/' + subject.requiredNumericComponents + ' numeric components</span>';
        if (subject.provisionalPercentage != null) status += '<div class="small">Provisional only: ' + fmt(subject.provisionalPercentage) + '% · not a final achievement</div>';
      } else if (subject.state === "qualitative-complete") {
        status = '<span class="report-status">Qualitative evidence recorded</span><div class="small">Not converted into a percentage.</div>';
      } else if (subject.state === "qualitative-incomplete") {
        status = '<span class="report-status">Qualitative evidence pending</span><div class="small">Not converted into a percentage.</div>';
      } else {
        status = '<span class="small">Not assessed / not configured</span>';
      }
      const feedback = subject.feedback.map((item) => {
        const parts = [];
        if (item.comment) parts.push(esc(item.comment));
        if (item.achievementCode) parts.push("Descriptor: " + esc(item.achievementCode));
        if (item.evidenceReference) parts.push("Evidence: " + esc(item.evidenceReference));
        return '<li>' + parts.join(" · ") + '</li>';
      }).join("");
      return '<tr><td><b>' + esc(subject.learningArea) + '</b>' + (feedback ? '<ul>' + feedback + '</ul>' : '') + '</td><td>' + status + bar + '</td></tr>';
    }).join("");

    const overall = card.overallComplete
      ? '<b>' + fmt(card.overallMean) + '% · ' + esc(card.overallAchievement?.code || "—") + '</b>'
      : '<b>Not issued</b><div class="small">A complete numeric result for every configured learning area is required. Missing marks are not treated as zero.</div>';
    const watermarkHtml = watermark ? '<div style="text-align:center;color:#9b5a17;font-weight:900;border:1px solid #e7c98d;padding:6px;margin-bottom:9px">DRAFT PREVIEW — NOT FOR ISSUE</div>' : "";
    return '<article class="report-card-page">' + watermarkHtml +
      '<h2>' + esc(schoolName()) + '</h2><p class="report-subtitle">COMPETENCY-BASED EDUCATION · LEARNER REPORT CARD</p>' +
      '<div class="report-meta">' +
      '<div><small>Learner name</small><b>' + esc(learner.full_name) + '</b></div>' +
      '<div><small>Admission number</small><b>' + esc(learner.admission_number || "—") + '</b></div>' +
      '<div><small>Grade / Stream</small><b>' + esc(gradeName(learner)) + ' / ' + esc(streamName(learner)) + '</b></div>' +
      '<div><small>Assessment</small><b>' + esc(assessmentLabel(d)) + '</b></div>' +
      '<div><small>Assessment status</small><b>' + esc(d.assessment?.status || "—") + '</b></div>' +
      '<div><small>Report date</small><b>' + new Date().toLocaleDateString() + '</b></div>' +
      '</div>' +
      '<table><thead><tr><th style="width:54%">Learning area and teacher feedback</th><th>Achievement / evidence</th></tr></thead><tbody>' + subjectRows + '</tbody></table>' +
      '<div class="report-meta"><div><small>Overall numeric mean</small>' + overall + '</div><div><small>Learning areas complete</small><b>' + card.completedNumericLearningAreas + ' / ' + card.configuredLearningAreas + '</b></div><div><small>Reporting basis</small><b>School-configured assessment bands</b></div></div>' +
      '<p class="report-note">This report is generated from the selected school assessment. Numeric achievement is issued only for complete configured components. Descriptor, rubric, portfolio and competency evidence remains qualitative. School bands must be approved by school leadership; they are not represented as universal national KNEC grading.</p>' +
      '<div class="signature-grid"><div>Class teacher signature / date</div><div>Headteacher signature / date</div><div>Parent / guardian signature / date</div></div>' +
      '</article>';
  }

  function renderSelected() {
    const d = current();
    if (!d || !d.assessment) {
      $("reportCardPreview").innerHTML = '<div class="empty">Select an examination to prepare report cards.</div>';
      return;
    }
    const row = d.rows.find((item) => item.learner.id === $("reportLearner").value);
    if (!row) {
      $("reportCardPreview").innerHTML = '<div class="empty">Choose a learner to preview the report card.</div>';
      return;
    }
    const card = Cards.buildReportCard(row, cardContext(d), CBC);
    $("reportCardPreview").innerHTML = renderCard(card, d, !isFinalised(d));
  }

  function renderAll() {
    const d = current();
    if (!d || !d.assessment) return;
    if (!isFinalised(d)) {
      $("reportCardStatus").textContent = "Class report cards can only be printed from approved or locked assessments.";
      return;
    }
    const html = d.rows.map((row) => {
      const card = Cards.buildReportCard(row, cardContext(d), CBC);
      return renderCard(card, d, false);
    }).join("");
    $("reportCardPreview").innerHTML = html || '<div class="empty">No learners are in the selected scope.</div>';
  }

  function renderMeritList() {
    const d = current();
    if (!d || !d.assessment || !isFinalised(d)) return;
    const result = Cards.buildMeritList(d.rows, cardContext(d), CBC);
    const rows = result.cards.map((card) => '<tr><td><b>' + card.position + '</b></td><td>' + esc(card.learner.full_name) + '</td><td>' + esc(card.learner.admission_number || "—") + '</td><td>' + esc(gradeName(card.learner)) + '</td><td>' + esc(streamName(card.learner)) + '</td><td><b>' + fmt(card.overallMean) + '%</b></td><td>' + esc(card.overallAchievement?.code || "—") + '</td></tr>').join("");
    $("reportCardPreview").innerHTML =
      '<article class="report-card-page"><h2>' + esc(schoolName()) + '</h2><p class="report-subtitle">COMPLETE-ONLY CBE MERIT LIST</p><p><b>Assessment:</b> ' + esc(assessmentLabel(d)) + '</p>' +
      '<p class="small">Only learners with complete numeric results in every configured learning area are ranked. Ties share positions. ' + result.excludedCount + ' learner(s) excluded because their assessment coverage is incomplete or includes non-numeric-only evidence.</p>' +
      (rows ? '<table><thead><tr><th>Position</th><th>Learner</th><th>Admission</th><th>Grade</th><th>Stream</th><th>Mean</th><th>Achievement</th></tr></thead><tbody>' + rows + '</tbody></table>' : '<div class="empty">No learners have complete comparable numeric results for this assessment.</div>') +
      '</article>';
  }

  function refreshControls() {
    const d = current();
    const select = $("reportLearner");
    if (!d || !d.assessment) {
      $("reportAssessmentLabel").textContent = "Select an examination above.";
      select.innerHTML = '<option value="">Select an examination first</option>';
      ["previewReportCard", "printReportCard", "downloadReportCardDocx", "printAllReportCards", "printCbeMeritList"].forEach((id) => { $(id).disabled = true; });
      return;
    }
    const old = select.value;
    select.innerHTML = d.rows.map((row) => '<option value="' + esc(row.learner.id) + '">' + esc(row.learner.full_name) + ' · ' + esc(row.learner.admission_number || "—") + '</option>').join("");
    if (d.rows.some((row) => row.learner.id === old)) select.value = old;
    const finalised = isFinalised(d);
    $("reportAssessmentLabel").textContent = (d.assessment.name || "Assessment") + " · " + (d.assessment.status || "unknown status");
    $("previewReportCard").disabled = !d.rows.length;
    ["printReportCard", "downloadReportCardDocx", "printAllReportCards", "printCbeMeritList"].forEach((id) => { $(id).disabled = !finalised || !d.rows.length; });
    $("reportCardStatus").textContent = finalised
      ? "Assessment is " + d.assessment.status + ". Report cards can be issued. Incomplete marks remain clearly identified and are never treated as zero."
      : "Preview is available, but printing / issuing is disabled until the assessment is approved or locked.";
    if (d.rows.length && !select.value) select.value = d.rows[0].learner.id;
  }

  function printPreview() {
    document.body.classList.add("printing-report-cards");
    window.print();
  }

  function bind() {
    ["exam", "grade", "stream", "basis"].forEach((id) => {
      const control = $(id);
      if (control) control.addEventListener("change", () => setTimeout(refreshControls, 0));
    });
    $("reportLearner").addEventListener("change", renderSelected);
    $("previewReportCard").addEventListener("click", renderSelected);
    $("printReportCard").addEventListener("click", () => { renderSelected(); printPreview(); });
    $("downloadReportCardDocx").addEventListener("click", () => {
      renderSelected();
      if (!window.SOMA_DOCX_EXPORT) return alert("DOCX export is unavailable.");
      const card = $("reportCardPreview").querySelector(".report-card-page");
      if (card) window.SOMA_DOCX_EXPORT.downloadFromElement(card, "CBE-Report-Card");
    });
    $("printAllReportCards").addEventListener("click", () => { renderAll(); printPreview(); });
    $("printCbeMeritList").addEventListener("click", () => { renderMeritList(); printPreview(); });
    window.addEventListener("afterprint", () => document.body.classList.remove("printing-report-cards"));
    const originalRender = window.render;
    if (typeof originalRender === "function") {
      window.render = function () {
        const result = originalRender.apply(this, arguments);
        setTimeout(refreshControls, 0);
        return result;
      };
    }
    const exam = $("exam");
    if (exam && window.MutationObserver) new MutationObserver(() => setTimeout(refreshControls, 0)).observe(exam, { childList: true });
    refreshControls();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();
})();
