/* True OOXML DOCX export for the SOMA Teacher Document Studio.
 * Dependency-free: builds a standards-based, uncompressed ZIP package in-browser.
 * No document content is uploaded to a third-party conversion service.
 */
(function (root) {
  "use strict";

  const XML_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const encoder = new TextEncoder();

  function xmlEscape(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function run(text, options) {
    const opts = options || {};
    const props = [];
    if (opts.bold) props.push("<w:b/>");
    if (opts.italic) props.push("<w:i/>");
    if (opts.underline) props.push("<w:u w:val=\"single\"/>");
    if (opts.color) props.push("<w:color w:val=\"" + xmlEscape(opts.color) + "\"/>");
    const rPr = props.length ? "<w:rPr>" + props.join("") + "</w:rPr>" : "";
    return "<w:r>" + rPr + "<w:t xml:space=\"preserve\">" + xmlEscape(text) + "</w:t></w:r>";
  }

  function inlineContent(node, format) {
    const fmt = format || {};
    if (!node) return "";
    if (node.nodeType === 3) {
      const value = node.nodeValue || node.textContent || "";
      return value ? run(value, fmt) : "";
    }
    if (node.nodeType !== 1) return "";
    const tag = String(node.tagName || "").toLowerCase();
    if (tag === "script" || tag === "style" || tag === "button" || tag === "input" || tag === "select" || tag === "textarea") return "";
    if (tag === "br") return "<w:r><w:br/></w:r>";
    const next = Object.assign({}, fmt);
    if (tag === "strong" || tag === "b") next.bold = true;
    if (tag === "em" || tag === "i") next.italic = true;
    if (tag === "u") next.underline = true;
    let result = "";
    Array.from(node.childNodes || []).forEach(function (child) {
      result += inlineContent(child, next);
    });
    if (!result && node.textContent && !node.childNodes?.length) result = run(node.textContent, next);
    return result;
  }

  function paragraph(node, style, prefix) {
    const content = inlineContent(node);
    const prefixRun = prefix ? run(prefix) : "";
    const pStyle = style ? "<w:pPr><w:pStyle w:val=\"" + style + "\"/></w:pPr>" : "";
    return "<w:p>" + pStyle + prefixRun + (content || run(" ")) + "</w:p>";
  }

  function cellParagraph(cell) {
    const children = Array.from(cell.childNodes || []);
    let body = "";
    let inline = "";
    children.forEach(function (child) {
      if (child.nodeType === 1 && ["p", "div", "h1", "h2", "h3", "ul", "ol"].includes(String(child.tagName || "").toLowerCase())) {
        if (inline) { body += "<w:p>" + inline + "</w:p>"; inline = ""; }
        body += blocks(child);
      } else {
        inline += inlineContent(child);
      }
    });
    if (inline) body += "<w:p>" + inline + "</w:p>";
    return body || "<w:p>" + run(" ") + "</w:p>";
  }

  function table(node) {
    const rows = Array.from(node.querySelectorAll ? node.querySelectorAll("tr") : []);
    if (!rows.length) return "";
    const maxCols = Math.max.apply(null, rows.map(function (row) {
      return Array.from(row.children || []).length;
    }));
    const width = Math.max(1, Math.floor(9360 / Math.max(1, maxCols)));
    const borders = "<w:tblBorders>" +
      ["top", "left", "bottom", "right", "insideH", "insideV"].map(function (edge) {
        return "<w:" + edge + " w:val=\"single\" w:sz=\"5\" w:space=\"0\" w:color=\"9AAABD\"/>";
      }).join("") + "</w:tblBorders>";
    const grid = "<w:tblGrid>" + Array.from({ length: maxCols }, function () {
      return "<w:gridCol w:w=\"" + width + "\"/>";
    }).join("") + "</w:tblGrid>";
    const rowXml = rows.map(function (row) {
      const cells = Array.from(row.children || []);
      return "<w:tr>" + cells.map(function (cell) {
        const isHeader = String(cell.tagName || "").toLowerCase() === "th";
        const shading = isHeader ? "<w:shd w:fill=\"EAF1F8\"/>" : "";
        return "<w:tc><w:tcPr><w:tcW w:w=\"" + width + "\" w:type=\"dxa\"/>" + shading + "</w:tcPr>" + cellParagraph(cell) + "</w:tc>";
      }).join("") + "</w:tr>";
    }).join("");
    return "<w:tbl><w:tblPr><w:tblW w:w=\"9360\" w:type=\"dxa\"/><w:tblLayout w:type=\"fixed\"/>" + borders + "</w:tblPr>" + grid + rowXml + "</w:tbl>";
  }

  function blocks(node) {
    if (!node) return "";
    if (node.nodeType === 3) {
      const value = (node.nodeValue || "").trim();
      return value ? "<w:p>" + run(value) + "</w:p>" : "";
    }
    if (node.nodeType !== 1) return "";
    const tag = String(node.tagName || "").toLowerCase();
    if (["script", "style", "button", "input", "select", "textarea"].includes(tag)) return "";
    if (tag === "table") return table(node);
    if (tag === "h1") return paragraph(node, "Heading1");
    if (tag === "h2") return paragraph(node, "Heading2");
    if (tag === "h3") return paragraph(node, "Heading3");
    if (tag === "p") return paragraph(node);
    if (tag === "li") return paragraph(node, null, "• ");
    if (tag === "hr") return "<w:p><w:pPr><w:pBdr><w:bottom w:val=\"single\" w:sz=\"6\" w:color=\"9AAABD\"/></w:pBdr></w:pPr></w:p>";
    let output = "";
    Array.from(node.childNodes || []).forEach(function (child) {
      output += blocks(child);
    });
    if (!output && node.textContent && !node.childNodes?.length) output = "<w:p>" + run(node.textContent) + "</w:p>";
    return output;
  }

  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc ^= bytes[i];
      for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1));
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function u16(view, offset, value) { view.setUint16(offset, value, true); }
  function u32(view, offset, value) { view.setUint32(offset, value >>> 0, true); }

  function zipStore(files) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;
    files.forEach(function (file) {
      const name = encoder.encode(file.name);
      const data = typeof file.data === "string" ? encoder.encode(file.data) : file.data;
      const crc = crc32(data);
      const local = new Uint8Array(30 + name.length + data.length);
      const lv = new DataView(local.buffer);
      u32(lv, 0, 0x04034b50); u16(lv, 4, 20); u16(lv, 6, 0x0800);
      u16(lv, 8, 0); u16(lv, 10, 0); u16(lv, 12, 0x0021);
      u32(lv, 14, crc); u32(lv, 18, data.length); u32(lv, 22, data.length);
      u16(lv, 26, name.length); u16(lv, 28, 0);
      local.set(name, 30); local.set(data, 30 + name.length);
      localParts.push(local);

      const central = new Uint8Array(46 + name.length);
      const cv = new DataView(central.buffer);
      u32(cv, 0, 0x02014b50); u16(cv, 4, 20); u16(cv, 6, 20);
      u16(cv, 8, 0x0800); u16(cv, 10, 0); u16(cv, 12, 0); u16(cv, 14, 0x0021);
      u32(cv, 16, crc); u32(cv, 20, data.length); u32(cv, 24, data.length);
      u16(cv, 28, name.length); u16(cv, 30, 0); u16(cv, 32, 0);
      u16(cv, 34, 0); u16(cv, 36, 0); u32(cv, 38, 0); u32(cv, 42, offset);
      central.set(name, 46); centralParts.push(central);
      offset += local.length;
    });
    const centralSize = centralParts.reduce(function (sum, part) { return sum + part.length; }, 0);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    u32(ev, 0, 0x06054b50); u16(ev, 4, 0); u16(ev, 6, 0);
    u16(ev, 8, files.length); u16(ev, 10, files.length);
    u32(ev, 12, centralSize); u32(ev, 16, offset); u16(ev, 20, 0);
    return new Blob(localParts.concat(centralParts, [end]), { type: DOCX_MIME });
  }

  function createDocxBlob(element) {
    if (!element) throw new Error("The document preview is empty.");
    const body = blocks(element);
    if (!body.trim()) throw new Error("There is no document content to export.");
    const documentXml = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>" +
      "<w:document xmlns:w=\"" + XML_NS + "\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\">" +
      "<w:body>" + body +
      "<w:sectPr><w:pgSz w:w=\"11906\" w:h=\"16838\"/><w:pgMar w:top=\"1134\" w:right=\"1134\" w:bottom=\"1134\" w:left=\"1134\" w:header=\"708\" w:footer=\"708\" w:gutter=\"0\"/></w:sectPr>" +
      "</w:body></w:document>";
    const contentTypes = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>" +
      "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">" +
      "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>" +
      "<Default Extension=\"xml\" ContentType=\"application/xml\"/>" +
      "<Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/>" +
      "<Override PartName=\"/word/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml\"/>" +
      "<Override PartName=\"/docProps/core.xml\" ContentType=\"application/vnd.openxmlformats-package.core-properties+xml\"/>" +
      "<Override PartName=\"/docProps/app.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.extended-properties+xml\"/>" +
      "</Types>";
    const rels = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>" +
      "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">" +
      "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"word/document.xml\"/>" +
      "<Relationship Id=\"rId2\" Type=\"http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties\" Target=\"docProps/core.xml\"/>" +
      "<Relationship Id=\"rId3\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties\" Target=\"docProps/app.xml\"/>" +
      "</Relationships>";
    const styles = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>" +
      "<w:styles xmlns:w=\"" + XML_NS + "\">" +
      "<w:style w:type=\"paragraph\" w:default=\"1\" w:styleId=\"Normal\"><w:name w:val=\"Normal\"/><w:rPr><w:rFonts w:ascii=\"Arial\" w:hAnsi=\"Arial\"/><w:sz w:val=\"22\"/></w:rPr></w:style>" +
      "<w:style w:type=\"paragraph\" w:styleId=\"Heading1\"><w:name w:val=\"heading 1\"/><w:basedOn w:val=\"Normal\"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before=\"280\" w:after=\"120\"/></w:pPr><w:rPr><w:b/><w:color w:val=\"15376C\"/><w:sz w:val=\"34\"/></w:rPr></w:style>" +
      "<w:style w:type=\"paragraph\" w:styleId=\"Heading2\"><w:name w:val=\"heading 2\"/><w:basedOn w:val=\"Normal\"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before=\"220\" w:after=\"100\"/></w:pPr><w:rPr><w:b/><w:color w:val=\"174D80\"/><w:sz w:val=\"28\"/></w:rPr></w:style>" +
      "<w:style w:type=\"paragraph\" w:styleId=\"Heading3\"><w:name w:val=\"heading 3\"/><w:basedOn w:val=\"Normal\"/><w:qFormat/><w:pPr><w:keepNext/></w:pPr><w:rPr><w:b/><w:color w:val=\"23466F\"/><w:sz w:val=\"24\"/></w:rPr></w:style>" +
      "</w:styles>";
    const core = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>" +
      "<cp:coreProperties xmlns:cp=\"http://schemas.openxmlformats.org/package/2006/metadata/core-properties\" xmlns:dc=\"http://purl.org/dc/elements/1.1/\" xmlns:dcterms=\"http://purl.org/dc/terms/\" xmlns:xsi=\"http://www.w3.org/2001/XMLSchema-instance\">" +
      "<dc:title>SOMA CBE Teacher Document</dc:title><dc:creator>SOMA CBE Learning Hub</dc:creator>" +
      "<dcterms:created xsi:type=\"dcterms:W3CDTF\">" + new Date().toISOString() + "</dcterms:created></cp:coreProperties>";
    const app = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>" +
      "<Properties xmlns=\"http://schemas.openxmlformats.org/officeDocument/2006/extended-properties\"><Application>SOMA CBE Learning Hub</Application></Properties>";
    const documentRels = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>" +
      "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"></Relationships>";
    return zipStore([
      { name: "[Content_Types].xml", data: contentTypes },
      { name: "_rels/.rels", data: rels },
      { name: "word/document.xml", data: documentXml },
      { name: "word/styles.xml", data: styles },
      { name: "word/_rels/document.xml.rels", data: documentRels },
      { name: "docProps/core.xml", data: core },
      { name: "docProps/app.xml", data: app }
    ]);
  }

  function downloadFromElement(element, filename) {
    const blob = createDocxBlob(element);
    const safe = String(filename || "soma-teacher-document").replace(/\.docx?$/i, "").replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "") || "soma-teacher-document";
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = safe + ".docx";
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    return blob;
  }

  root.SOMA_DOCX_EXPORT = {
    createDocxBlob: createDocxBlob,
    downloadFromElement: downloadFromElement
  };
})(typeof window !== "undefined" ? window : globalThis);
