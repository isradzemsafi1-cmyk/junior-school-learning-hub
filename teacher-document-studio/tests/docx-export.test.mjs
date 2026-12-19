import test from "node:test";
import assert from "node:assert/strict";

globalThis.window = globalThis;
await import("../docx-export.js");

const text = (value) => ({ nodeType: 3, nodeValue: value });
const element = (tag, children = [], extra = {}) => ({
  nodeType: 1,
  tagName: tag.toUpperCase(),
  childNodes: children,
  children: children.filter((x) => x.nodeType === 1),
  textContent: children.map((x) => x.nodeValue || x.textContent || "").join(""),
  ...extra
});

test("creates a real DOCX ZIP package with document parts", async () => {
  const tableRow = element("tr", [
    element("th", [text("Week")]),
    element("th", [text("Learning outcome")])
  ]);
  const dataRow = element("tr", [
    element("td", [text("1")]),
    element("td", [text("Learners explain the water cycle.")])
  ]);
  const table = element("table", [tableRow, dataRow], {
    querySelectorAll(selector) {
      return selector === "tr" ? [tableRow, dataRow] : [];
    }
  });
  const root = element("div", [
    element("h1", [text("Scheme of Work")]),
    element("p", [text("Grade 7 Mathematics")]),
    table
  ]);
  const blob = window.SOMA_DOCX_EXPORT.createDocxBlob(root);
  assert.equal(blob.type, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  const zipText = new TextDecoder().decode(bytes);
  assert.ok(zipText.includes("[Content_Types].xml"));
  assert.ok(zipText.includes("word/document.xml"));
  assert.ok(zipText.includes("word/styles.xml"));
  assert.ok(zipText.includes("Scheme of Work"));
  assert.ok(zipText.includes("Learners explain the water cycle."));
});

test("escapes unsafe XML characters in document text", async () => {
  const root = element("p", [text("A < B & C > D")]);
  const blob = window.SOMA_DOCX_EXPORT.createDocxBlob(root);
  const content = new TextDecoder().decode(new Uint8Array(await blob.arrayBuffer()));
  assert.ok(content.includes("A &lt; B &amp; C &gt; D"));
});
