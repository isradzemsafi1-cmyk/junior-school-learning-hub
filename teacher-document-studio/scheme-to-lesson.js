/* One-click, zero-API scheme-to-lesson workflow for SOMA Teacher Studio. */
(function (root) {
  "use strict";

  function normalise(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }

  function mapSchemeRow(headers, cells) {
    const keys = headers.map(normalise);
    const values = cells.map(function (value) { return String(value || "").trim(); });
    function find(parts) {
      const index = keys.findIndex(function (key) {
        return parts.some(function (part) { return key === part || key.includes(part); });
      });
      return index >= 0 ? (values[index] || "") : "";
    }
    return {
      week: find(["wk", "week"]),
      lesson: find(["lsn", "lesson"]),
      topic: find(["topic"]),
      subTopic: find(["sub topic", "sub strand", "subtopic"]),
      objective: find(["objectives", "specific learning outcomes", "learning outcomes", "outcomes"]),
      learningActivities: find(["l activities", "learning activities", "activities"]),
      learningResources: find(["l t aids", "learning resources", "resources", "teaching aids"]),
      remarks: find(["remarks", "reflection"])
    };
  }

  function isTeachingRow(row) {
    const combined = normalise([row.topic, row.subTopic, row.objective].join(" "));
    if (!row.topic && !row.subTopic) return false;
    if (/midterm break|school closing|assessment and closing|end term assessment/.test(combined)) return false;
    return true;
  }

  function buildPayload(row, form) {
    const f = form || {};
    const topic = row.subTopic || row.topic || "Teacher-selected scheme topic";
    const outcome = row.objective || f.learningOutcomes || "";
    const notes = [
      f.curriculumNotes || "",
      row.learningActivities ? "Scheme learning activities: " + row.learningActivities : "",
      row.learningResources ? "Scheme learning resources: " + row.learningResources : "",
      row.remarks ? "Scheme remarks: " + row.remarks : ""
    ].filter(Boolean).join("\n");
    return {
      documentType: "Lesson Plan",
      grade: f.grade || "",
      pathway: f.pathway || "",
      learningArea: f.learningArea || "",
      term: f.term || "",
      academicYear: f.academicYear || "",
      schoolName: f.schoolName || "",
      teacherName: f.teacherName || "",
      strand: f.strand || row.topic || "",
      topic: topic,
      learningOutcomes: outcome,
      curriculumNotes: notes,
      termWeeks: f.termWeeks || "",
      lessonsPerWeek: f.lessonsPerWeek || "",
      midtermWeeks: f.midtermWeeks || "",
      assessmentWeeks: f.assessmentWeeks || "",
      instructions: [
        "Prepare a lesson plan linked to this approved scheme entry.",
        "Week: " + (row.week || "not specified") + "; lesson: " + (row.lesson || "not specified") + ".",
        "Scheme topic: " + (row.topic || "not specified") + "; sub-topic: " + (row.subTopic || "not specified") + ".",
        "Preserve the supplied learning outcome exactly. Do not invent official KICD strands, codes, inquiry questions or assessment standards.",
        "Include a learner-centred introduction, development, guided and independent learning experiences, teacher and learner activities, resources, assessment evidence, inclusion and differentiation, and post-lesson reflection.",
        "Do not invent a lesson duration; leave it for the teacher to complete."
      ].join(" ")
    };
  }

  function readRows(table) {
    if (!table || !table.querySelectorAll) return [];
    const trs = Array.from(table.querySelectorAll("tr"));
    if (trs.length < 2) return [];
    const headers = Array.from(trs[0].children || []).map(function (cell) { return cell.textContent || ""; });
    return trs.slice(1).map(function (tr) {
      const cells = Array.from(tr.children || []).map(function (cell) { return cell.textContent || ""; });
      return mapSchemeRow(headers, cells);
    }).filter(isTeachingRow);
  }

  root.SOMA_SCHEME_TO_LESSON = {
    mapSchemeRow: mapSchemeRow,
    isTeachingRow: isTeachingRow,
    buildPayload: buildPayload,
    readRows: readRows
  };

  function init() {
    const paper = root.document.getElementById("paper");
    const docType = root.document.getElementById("docType");
    if (!paper || !docType) return;

    const panel = root.document.createElement("section");
    panel.className = "panel no-print";
    panel.hidden = true;
    panel.style.marginTop = "14px";
    panel.style.border = "1px solid #cbd9e8";
    panel.style.borderRadius = "12px";
    panel.style.padding = "16px";
    panel.innerHTML = [
      "<div style=\"display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:space-between\">",
      "<div><strong style=\"color:#17446f\">Create a lesson plan from this scheme</strong>",
      "<p style=\"margin:4px 0;color:#607086;font-size:12px\">Choose a teaching row. SOMA will carry its week, lesson, topic and outcome into a local lesson-plan draft without calling a paid AI service.</p></div>",
      "<div style=\"display:flex;gap:8px;flex-wrap:wrap;flex:1;min-width:220px\">",
      "<select id=\"schemeLessonChoice\" aria-label=\"Select a scheme lesson\" style=\"flex:1;min-width:180px;padding:10px;border:1px solid #cbd6e4;border-radius:8px;background:#fff\"></select>",
      "<button type=\"button\" id=\"schemeLessonCreate\" class=\"btn\" disabled>Prepare lesson plan</button>",
      "</div></div><p id=\"schemeLessonMessage\" class=\"hint\" aria-live=\"polite\" style=\"margin-bottom:0\"></p>"
    ].join("");
    paper.parentNode.insertBefore(panel, paper.nextSibling);

    const select = panel.querySelector("#schemeLessonChoice");
    const button = panel.querySelector("#schemeLessonCreate");
    const message = panel.querySelector("#schemeLessonMessage");
    let rows = [];

    function refresh() {
      if (docType.value !== "Scheme of Work") {
        panel.hidden = true;
        return;
      }
      const table = Array.from(paper.querySelectorAll("table")).find(function (candidate) {
        const headerText = normalise(candidate.querySelector("tr")?.textContent || "");
        return headerText.includes("wk") && headerText.includes("lsn") && headerText.includes("topic");
      });
      if (!table) { panel.hidden = true; return; }
      rows = readRows(table);
      panel.hidden = false;
      select.innerHTML = "";
      if (!rows.length) {
        const option = root.document.createElement("option");
        option.value = "";
        option.textContent = "No teaching rows found in the current scheme";
        select.appendChild(option);
        button.disabled = true;
        message.textContent = "Generate a scheme with Week, Lesson, Topic and Outcome columns first. Break and assessment rows are excluded.";
        return;
      }
      rows.forEach(function (row, index) {
        const option = root.document.createElement("option");
        option.value = String(index);
        option.textContent = "Week " + (row.week || "—") + " · Lesson " + (row.lesson || "—") + " · " + (row.subTopic || row.topic);
        select.appendChild(option);
      });
      button.disabled = false;
      message.textContent = rows.length + " teaching row(s) detected. The lesson plan is created locally from the selected row; verify the content before use.";
    }

    docType.addEventListener("change", refresh);
    const observer = new MutationObserver(function () { refresh(); });
    observer.observe(paper, { childList: true, subtree: true, characterData: true });

    button.addEventListener("click", function () {
      const row = rows[Number(select.value)];
      if (!row) {
        message.textContent = "Select a valid teaching row first.";
        return;
      }
      const form = {
        grade: root.document.getElementById("grade").value,
        pathway: root.document.getElementById("pathway").value,
        learningArea: root.document.getElementById("area").value,
        term: root.document.getElementById("term").value,
        academicYear: root.document.getElementById("year").value,
        schoolName: root.document.getElementById("school").value,
        teacherName: root.document.getElementById("teacher").value,
        strand: root.document.getElementById("strand").value,
        learningOutcomes: root.document.getElementById("outcomes").value,
        curriculumNotes: root.document.getElementById("notes").value,
        termWeeks: root.document.getElementById("weeks").value,
        lessonsPerWeek: root.document.getElementById("lessons").value,
        midtermWeeks: root.document.getElementById("midterm").value,
        assessmentWeeks: root.document.getElementById("assessment").value
      };
      const payload = buildPayload(row, form);
      root.document.getElementById("docType").value = "Lesson Plan";
      root.document.getElementById("topic").value = payload.topic;
      root.document.getElementById("strand").value = payload.strand;
      root.document.getElementById("outcomes").value = payload.learningOutcomes;
      root.document.getElementById("notes").value = payload.curriculumNotes;
      root.document.getElementById("instructions").value = payload.instructions;
      if (!root.SOMA_TEACHER_STUDIO || typeof root.SOMA_TEACHER_STUDIO.renderOfflineDraft !== "function") {
        message.textContent = "The offline lesson-plan engine is not ready. Refresh the page and try again.";
        return;
      }
      root.SOMA_TEACHER_STUDIO.renderOfflineDraft(payload);
      message.textContent = "Lesson plan prepared locally from Week " + (row.week || "—") + ", Lesson " + (row.lesson || "—") + ". No paid AI service was called.";
      panel.hidden = true;
      root.document.getElementById("docType").dispatchEvent(new Event("change"));
    });

    refresh();
  }

  if (root.document) {
    if (root.document.readyState === "loading") root.document.addEventListener("DOMContentLoaded", init);
    else init();
  }
})(typeof window !== "undefined" ? window : globalThis);
