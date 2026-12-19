(function () {
  "use strict";
  const K = window.SOMA_KJSEA;
  const $ = (id) => document.getElementById(id);
  let db = null;
  let user = null;
  let school = null;
  let importedRecords = [];
  let lastClassSummary = null;
  let lastClassCsv = "";

  function show(id, visible) { $(id).classList.toggle("hidden", !visible); }
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));
  }
  function metric(label, value) {
    return '<div class="metric"><small>' + esc(label) + '</small><strong>' + esc(value) + '</strong></div>';
  }
  function csvCell(value) {
    const s = String(value == null ? "" : value);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function downloadFile(filename, content, type) {
    const blob = new Blob([content], { type: type || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function buildSubjectFields() {
    $("subjectFields").innerHTML = K.SUBJECTS.map((subject) => {
      const options = ['<option value="">Not entered</option>'].concat(
        K.LEVELS.map((level) => '<option value="' + level.code + '">' + level.code + ' · ' + level.band + '</option>')
      ).join("");
      return '<div class="field"><label for="subject-' + subject.key + '">' + esc(subject.label) + '</label><select id="subject-' + subject.key + '">' + options + '</select></div>';
    }).join("");
  }

  function getSingleRecord() {
    const results = {};
    K.SUBJECTS.forEach((subject) => { results[subject.key] = $("subject-" + subject.key).value; });
    return {
      name: $("learnerName").value.trim(),
      admissionNumber: $("admissionNumber").value.trim(),
      results,
      pathwayScores: {
        stem: $("score-stem").value,
        socialSciences: $("score-socialSciences").value,
        artsSportsScience: $("score-artsSportsScience").value
      }
    };
  }

  function renderPathway(report) {
    const ranking = report.pathwayRanking;
    const scores = report.pathwayScores;
    const partial = K.PATHWAYS.map((pathway) => {
      const value = scores[pathway.key];
      return '<tr><td>' + esc(pathway.label) + '</td><td>' + (value == null ? "Not entered" : esc(value.toFixed(1)) + ' / 75') + '</td></tr>';
    }).join("");
    if (!ranking.complete) {
      return '<h3>Pathway strength</h3><p class="muted">No complete official pathway ranking is shown. Enter all three 0–75 values from the KNEC learner report if available. SOMA will not estimate the official statistical formula.</p><div class="tablewrap"><table><thead><tr><th>Pathway</th><th>Official score</th></tr></thead><tbody>' + partial + '</tbody></table></div>';
    }
    return '<h3>Official pathway strength ranking</h3><p class="muted">Ranking below is based only on the official KNEC pathway scores entered above.</p><div class="tablewrap"><table><thead><tr><th>Position</th><th>Pathway</th><th>Official score</th></tr></thead><tbody>' +
      ranking.ranked.map((item, index) => '<tr><td><b>' + (index + 1) + '</b></td><td>' + esc(item.label) + '</td><td><b>' + item.score.toFixed(1) + ' / 75</b></td></tr>').join("") +
      '</tbody></table></div>';
  }

  function renderIndividual(report, assessmentYear) {
    const rows = report.subjectResults.map((item) => '<tr><td>' + esc(item.subject) + '</td><td><b>' + esc(item.code) + '</b></td><td>' + esc(item.band) + '</td><td>' + item.points + ' / 8</td><td>' + esc(item.scoreRange) + '</td></tr>').join("");
    const strongest = report.strongestSubjects.length ? report.strongestSubjects.map((x) => esc(x.subject) + ' (' + x.code + ')').join(", ") : "No EE1/EE2 subject entered.";
    const support = report.supportSubjects.length ? report.supportSubjects.map((x) => esc(x.subject) + ' (' + x.code + ')').join(", ") : "No BE1/BE2 subject entered.";
    $("singleReport").innerHTML =
      '<div class="row"><div><h2>SOMA KJSEA Learner Interpretation</h2><p class="muted">' + esc(school?.display_name || school?.legal_name || "School") + ' · Assessment year ' + esc(assessmentYear) + '</p></div><span class="pill neutral">Independent guidance report</span></div>' +
      '<div class="scorecard"><div><small>Learner</small><b>' + esc(report.name) + '</b></div><div><small>Admission number</small><b>' + esc(report.admissionNumber || "Not supplied") + '</b></div><div><small>Subjects entered</small><b>' + report.subjectsEntered + ' / ' + K.SUBJECTS.length + '</b></div></div>' +
      '<h3>Subject performance</h3><p class="small">Points are shown separately for each subject. They are not totalled.</p>' +
      (rows ? '<div class="tablewrap"><table><thead><tr><th>Subject</th><th>Level</th><th>Descriptor</th><th>Points</th><th>Official score band</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="empty">No subject results entered.</div>') +
      '<h3>Observed subject strengths</h3><p>' + strongest + '</p><h3>Subjects for additional support</h3><p>' + support + '</p>' +
      renderPathway(report) +
      '<h3>Guidance discussion</h3><p>Discuss the learner’s interests, talents, preferred learning experiences and longer-term aspirations alongside these results. Confirm subject-combination availability and school options through the official Grade 10 selection process. Do not choose a pathway solely from one subject level.</p>' +
      '<p class="small">KNEC results are provisional until confirmed by the Council. This report is not an official result slip or placement decision.</p>';
    $("singleReport").classList.remove("hidden");
    $("singleActions").classList.remove("hidden");
    $("singleReport").dataset.reportTitle = "KJSEA-" + (report.name || "Learner") + "-" + assessmentYear;
  }

  function analyseSingle() {
    const record = getSingleRecord();
    if (!record.name) { $("learnerName").focus(); alert("Enter the learner name first."); return; }
    const report = K.analyseLearner(record);
    if (!report.subjectsEntered) { alert("Enter at least one KJSEA subject result."); return; }
    renderIndividual(report, $("assessmentYear").value);
  }

  function clearSingle() {
    $("learnerName").value = "";
    $("admissionNumber").value = "";
    $("assessmentYear").value = "2026";
    K.SUBJECTS.forEach((subject) => { $("subject-" + subject.key).value = ""; });
    ["stem", "socialSciences", "artsSportsScience"].forEach((key) => { $("score-" + key).value = ""; });
    $("singleReport").innerHTML = "";
    show("singleReport", false);
    show("singleActions", false);
  }

  function renderClass(summary) {
    const subjectRows = summary.subjects.map((subject) => {
      const levels = K.LEVELS.map((level) => '<td>' + subject.distribution[level.code] + '</td>').join("");
      return '<tr><td>' + esc(subject.subject) + '</td><td>' + subject.entered + '</td><td>' + subject.missing + '</td>' + levels + '<td>' + subject.strong + '</td><td>' + subject.support + '</td></tr>';
    }).join("");
    const pathwayRows = summary.pathwayAverages.map((pathway) => '<tr><td>' + esc(pathway.pathway) + '</td><td>' + (pathway.average == null ? "Not supplied" : pathway.average.toFixed(1) + ' / 75') + '</td><td>' + pathway.count + '</td></tr>').join("");
    const learnerRows = summary.learners.map((learner, index) => {
      const pathway = learner.pathwayRanking.complete ? learner.pathwayRanking.ranked[0].label : "Not supplied";
      return '<tr><td>' + esc(learner.name) + '</td><td>' + esc(learner.admissionNumber || "—") + '</td><td>' + learner.subjectsEntered + '</td><td>' + esc(pathway) + '</td><td><button type="button" class="btn alt openLearner" data-index="' + index + '">View report</button></td></tr>';
    }).join("");
    $("classReport").innerHTML =
      '<div class="row"><div><h2>Class KJSEA Analysis</h2><p class="muted">' + esc(school?.display_name || school?.legal_name || "School") + '</p></div><span class="pill neutral">No aggregate learner ranking</span></div>' +
      '<div class="metricgrid">' + metric("Learners imported", summary.learnerCount) + metric("With official pathway scores", summary.learnersWithOfficialPathwayScores) + metric("Subjects listed", K.SUBJECTS.length) + '</div>' +
      '<h3>Subject performance distribution</h3><div class="tablewrap"><table><thead><tr><th>Subject</th><th>Entered</th><th>Missing</th>' + K.LEVELS.map((level) => '<th>' + level.code + '</th>').join("") + '<th>EE1/EE2</th><th>BE1/BE2</th></tr></thead><tbody>' + subjectRows + '</tbody></table></div>' +
      '<h3>Average official pathway scores</h3><p class="small">These are class averages of pathway scores entered from official KNEC reports, not scores calculated by SOMA.</p><div class="tablewrap"><table><thead><tr><th>Pathway</th><th>Class average</th><th>Learners with scores</th></tr></thead><tbody>' + pathwayRows + '</tbody></table></div>' +
      '<h3>Learner reports</h3><div class="tablewrap"><table><thead><tr><th>Learner</th><th>Admission number</th><th>Subjects entered</th><th>Highest official pathway score</th><th>Report</th></tr></thead><tbody>' + learnerRows + '</tbody></table></div>' +
      '<p class="small">Learners are not ranked by the sum of subject points. Missing subject results are not treated as zero.</p>';
    $("classReport").classList.remove("hidden");
    $("classActions").classList.remove("hidden");
    $("classReport").dataset.reportTitle = "KJSEA-Class-Analysis";
    $("classReport").querySelectorAll(".openLearner").forEach((button) => {
      button.addEventListener("click", () => {
        const learner = summary.learners[Number(button.dataset.index)];
        $("learnerName").value = learner.name;
        $("admissionNumber").value = learner.admissionNumber;
        K.SUBJECTS.forEach((subject) => { $("subject-" + subject.key).value = learner.subjectResults.find((x) => x.key === subject.key)?.code || ""; });
        K.PATHWAYS.forEach((pathway) => { $("score-" + pathway.key).value = learner.pathwayScores[pathway.key] == null ? "" : learner.pathwayScores[pathway.key]; });
        renderIndividual(learner, $("assessmentYear").value);
        switchTab("individual");
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  }

  function importClass() {
    const raw = $("csvText").value.trim();
    if (!raw) { $("classMessage").textContent = "Choose a CSV file or paste CSV content first."; return; }
    const parsed = K.parseCsv(raw);
    const mapped = parsed.map(K.mapCsvRow).filter((row) => row.name);
    if (!mapped.length) { $("classMessage").textContent = "No learner rows with a learner_name / learner name column were found. Download the template and use its headings."; return; }
    importedRecords = mapped;
    lastClassSummary = K.summarizeClass(mapped);
    renderClass(lastClassSummary);
    $("classMessage").textContent = "Imported " + mapped.length + " learner(s). Results were analysed locally in this browser; no learner marks were uploaded.";
    lastClassCsv = buildClassExport(lastClassSummary);
  }

  function buildClassExport(summary) {
    const rows = [["Subject", "Entered", "Missing"].concat(K.LEVELS.map((level) => level.code), ["EE1_EE2", "BE1_BE2"])];
    summary.subjects.forEach((subject) => rows.push([
      subject.subject, subject.entered, subject.missing,
      ...K.LEVELS.map((level) => subject.distribution[level.code]),
      subject.strong, subject.support
    ]));
    rows.push([]);
    rows.push(["Pathway", "Average official score", "Learners with scores"]);
    summary.pathwayAverages.forEach((pathway) => rows.push([pathway.pathway, pathway.average == null ? "" : pathway.average.toFixed(2), pathway.count]));
    return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  }

  function downloadTemplate() {
    const headers = ["learner_name", "admission_number"].concat(K.SUBJECTS.map((subject) => subject.label), ["STEM_score", "Social_Sciences_score", "Arts_Sports_Science_score"]);
    downloadFile("SOMA-KJSEA-class-template.csv", headers.map(csvCell).join(",") + "\r\n", "text/csv;charset=utf-8");
  }

  function switchTab(name) {
    const individual = name === "individual";
    show("individualPane", individual);
    show("classPane", !individual);
    document.querySelectorAll("[data-tab]").forEach((button) => button.classList.toggle("active", button.dataset.tab === name));
  }

  async function boot() {
    buildSubjectFields();
    const config = window.DSC_SUPABASE_CONFIG || {};
    if (!window.supabase || !config.url || !config.anonKey) {
      show("setup", true);
      $("setupMsg").textContent = "Supabase client or public configuration is unavailable.";
      return;
    }
    db = window.supabase.createClient(config.url, config.anonKey);
    const { data: { session } } = await db.auth.getSession();
    await sessionChanged(session);
    db.auth.onAuthStateChange((_event, sessionValue) => setTimeout(() => sessionChanged(sessionValue), 0));
  }

  async function sessionChanged(session) {
    user = session?.user || null;
    $("who").textContent = user ? user.email : "Not signed in";
    show("auth", !user);
    show("logout", !!user);
    show("app", false);
    show("setup", false);
    if (!user) return;
    try {
      const { data: memberships, error } = await db.from("school_memberships").select("school_id,role,active").eq("user_id", user.id).eq("active", true);
      if (error) throw error;
      if (!memberships?.length) throw new Error("No active school membership. Create or join a school workspace first.");
      const { data: schoolRecord, error: schoolError } = await db.from("schools").select("id,legal_name,display_name").eq("id", memberships[0].school_id).single();
      if (schoolError) throw schoolError;
      school = schoolRecord;
      $("schoolName").textContent = school.display_name || school.legal_name || "School KJSEA Workspace";
      $("schoolMeta").textContent = "Secure school workspace · " + (memberships[0].role || "member") + " · local analysis";
      show("app", true);
    } catch (error) {
      show("setup", true);
      $("setupMsg").textContent = error.message;
    }
  }

  function bindEvents() {
    $("signIn").addEventListener("click", async () => {
      const { error } = await db.auth.signInWithPassword({ email: $("email").value.trim(), password: $("password").value });
      $("authMsg").textContent = error ? error.message : "Signed in.";
    });
    $("logout").addEventListener("click", async () => { await db.auth.signOut(); location.reload(); });
    $("analyseSingle").addEventListener("click", analyseSingle);
    $("clearSingle").addEventListener("click", clearSingle);
    $("printSingle").addEventListener("click", () => window.print());
    $("docxSingle").addEventListener("click", () => {
      if (!window.SOMA_DOCX_EXPORT) return alert("DOCX export is unavailable. Refresh and try again.");
      window.SOMA_DOCX_EXPORT.downloadFromElement($("singleReport"), $("singleReport").dataset.reportTitle || "SOMA-KJSEA-Learner-Report");
    });
    $("csvFile").addEventListener("change", async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      $("csvText").value = await file.text();
      $("classMessage").textContent = "Loaded " + file.name + " locally. Select Analyse class to continue.";
    });
    $("analyseClass").addEventListener("click", importClass);
    $("clearClass").addEventListener("click", () => {
      $("csvText").value = "";
      $("csvFile").value = "";
      $("classReport").innerHTML = "";
      show("classReport", false);
      show("classActions", false);
      $("classMessage").textContent = "";
      importedRecords = [];
      lastClassSummary = null;
      lastClassCsv = "";
    });
    $("downloadTemplate").addEventListener("click", downloadTemplate);
    $("printClass").addEventListener("click", () => window.print());
    $("docxClass").addEventListener("click", () => {
      if (!window.SOMA_DOCX_EXPORT || !$("classReport").innerHTML) return alert("There is no class report to export.");
      window.SOMA_DOCX_EXPORT.downloadFromElement($("classReport"), $("classReport").dataset.reportTitle || "SOMA-KJSEA-Class-Report");
    });
    $("exportClass").addEventListener("click", () => {
      if (!lastClassCsv) return;
      downloadFile("SOMA-KJSEA-class-analysis.csv", lastClassCsv, "text/csv;charset=utf-8");
    });
    document.querySelectorAll("[data-tab]").forEach((button) => button.addEventListener("click", () => switchTab(button.dataset.tab)));
  }

  document.addEventListener("DOMContentLoaded", () => { bindEvents(); boot(); });
})();
