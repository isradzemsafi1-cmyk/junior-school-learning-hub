import test from "node:test";
import assert from "node:assert/strict";

globalThis.window = globalThis;
await import("../docx-export.js");

const text = (value) => ({ nodeType: 3, nodeValue: value });

async function unzipStored(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const decoder = new TextDecoder();
  const files = new Map();
  let offset = 0;
  while (offset + 30 <= bytes.length && view.getUint32(offset, true) === 0x04034b50) {
    const method = view.getUint16(offset + 8, true);
    const size = view.getUint32(offset + 18, true);
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    assert.equal(method, 0, "DOCX entries use ZIP store mode");
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    const name = decoder.decode(bytes.slice(nameStart, nameStart + nameLength));
    files.set(name, decoder.decode(bytes.slice(dataStart, dataStart + size)));
    offset = dataStart + size;
  }
  assert.ok(files.size > 0, "ZIP local file entries were readable");
  return files;
}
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
  const files = await unzipStored(blob);
  assert.ok(files.has("[Content_Types].xml"));
  assert.ok(files.has("_rels/.rels"));
  assert.ok(files.has("word/document.xml"));
  assert.ok(files.has("word/styles.xml"));
  const documentXml = files.get("word/document.xml");
  assert.ok(documentXml.includes("Scheme of Work"));
  assert.ok(documentXml.includes("Learners explain the water cycle."));
  assert.ok(documentXml.includes("<w:tc><w:tcPr>") && documentXml.includes("<w:p><w:r>"), "table cells contain valid Word paragraphs");
  assert.ok(files.get("[Content_Types].xml").includes("wordprocessingml.document.main+xml"));
});

test("escapes unsafe XML characters in document text", async () => {
  const root = element("p", [text("A < B & C > D")]);
  const blob = window.SOMA_DOCX_EXPORT.createDocxBlob(root);
  const content = new TextDecoder().decode(new Uint8Array(await blob.arrayBuffer()));
  assert.ok(content.includes("A &lt; B &amp; C &gt; D"));
});
