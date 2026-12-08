// Export self-contained files so archived versions can be downloaded offline.
const resumeFileEncoder = new TextEncoder();
const resumeFileAccents = {
  "簡約商務": "#344152",
  "科技現代": "#245577",
  "創意設計": "#75528c",
};

const resumeFonts = {
  sans: { label: "黑體", word: "Microsoft JhengHei", css: '"Microsoft JhengHei", "PingFang TC", sans-serif' },
  serif: { label: "明體", word: "PMingLiU", css: '"PMingLiU", "Songti TC", serif' },
  kai: { label: "楷體", word: "DFKai-SB", css: '"DFKai-SB", "Kaiti TC", serif' },
};
const resumeLayouts = { classic: "經典單欄", centered: "置中標題", compact: "緊湊分隔線" };

function resumeFormatting(doc) {
  const settings = doc.format ?? {};
  return {
    font: Object.hasOwn(resumeFonts, settings.font) ? settings.font : "sans",
    accent: /^#[0-9a-f]{6}$/i.test(settings.accent) ? settings.accent : resumeFileAccents[doc.style] ?? "#344152",
    layout: Object.hasOwn(resumeLayouts, settings.layout) ? settings.layout : "classic",
    size: Number.isInteger(settings.size) && settings.size >= 10 && settings.size <= 16 ? settings.size : 12,
  };
}

function resumeFileSections(doc) {
  return doc.sections.filter(section => section.text.trim());
}

function resumeZip(entries) {
  const parts = [];
  const directory = [];
  let offset = 0;
  let directorySize = 0;
  for (const [path, content] of entries) {
    const name = resumeFileEncoder.encode(path);
    const data = resumeFileEncoder.encode(content);
    let crc = -1;
    for (const byte of data) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    crc = ~crc;
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(12, 33, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    parts.push(local.buffer, name, data);
    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    new Uint8Array(central.buffer).set(new Uint8Array(local.buffer, 4, 26), 6);
    central.setUint32(42, offset, true);
    directory.push(central.buffer, name);
    offset += 30 + name.length + data.length;
    directorySize += 46 + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...directory, end.buffer], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}

function resumeWord(doc) {
  const xml = text => text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const { accent, font, layout, size } = resumeFormatting(doc);
  const color = accent.slice(1);
  const fontName = resumeFonts[font].word;
  const margin = layout === "compact" ? 850 : 1160;
  function paragraph(text, kind = "body") {
    const heading = kind !== "body";
    const pointSize = size + (kind === "title" ? 10 : heading ? 3 : 0);
    const spacing = kind === "title" ? 260 : heading ? (layout === "compact" ? 95 : 220) : 65;
    const rule = kind === "section" && layout === "compact"
      ? '<w:pBdr><w:bottom w:val="single" w:sz="5" w:space="2" w:color="' + color + '"/></w:pBdr>' : "";
    const align = kind === "title" && layout === "centered" ? '<w:jc w:val="center"/>' : "";
    const fonts = '<w:rFonts w:ascii="' + fontName + '" w:hAnsi="' + fontName + '" w:eastAsia="' + fontName + '"/>';
    return '<w:p><w:pPr>' + (heading ? '<w:keepNext/>' : '') + rule +
      '<w:spacing w:before="' + spacing + '"/>' + align + '</w:pPr><w:r><w:rPr>' + fonts +
      (heading ? '<w:b/><w:color w:val="' + color + '"/>' : '') +
      '<w:sz w:val="' + (pointSize * 2) + '"/></w:rPr><w:t xml:space="preserve">' + xml(text) + '</w:t></w:r></w:p>';
  }
  const body = paragraph(doc.title, "title") + resumeFileSections(doc).map(section =>
    paragraph(section.label, "section") + section.text.split("\n").map(line => paragraph(line)).join("")
  ).join("") + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="' + margin +
    '" w:right="' + margin + '" w:bottom="' + margin + '" w:left="' + margin +
    '" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>';
  return resumeZip([
    ["[Content_Types].xml", '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
    ["_rels/.rels", '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
    ["word/document.xml", '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body + '</w:body></w:document>'],
  ]);
}

function resumePdf(doc) {
  const canvas = document.createElement("canvas");
  canvas.width = 1190;
  canvas.height = 1684;
  const context = canvas.getContext("2d");
  const { accent, font, layout, size: bodySize } = resumeFormatting(doc);
  const margin = layout === "compact" ? 64 : 84;
  const images = [];
  let y;
  function beginPage() {
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    y = margin;
  }
  function capturePage() {
    const jpeg = canvas.toDataURL("image/jpeg", 0.9).split(",")[1];
    images.push(Uint8Array.from(atob(jpeg), character => character.charCodeAt(0)));
  }
  function printLine(text, size, heading, centered) {
    if (y + size * 1.5 > canvas.height - margin) {
      capturePage();
      beginPage();
    }
    context.fillStyle = heading ? accent : "#24212b";
    const x = centered ? (canvas.width - context.measureText(text).width) / 2 : margin;
    context.fillText(text, x, y + size);
    y += size * 1.5;
  }
  function printText(text, size, heading = false, centered = false) {
    context.font = (heading ? "bold " : "") + size + "px " + resumeFonts[font].css;
    for (const paragraph of text.split("\n")) {
      let line = "";
      for (const character of paragraph) {
        if (line && context.measureText(line + character).width > canvas.width - margin * 2) {
          printLine(line, size, heading, centered);
          line = "";
        }
        line += character;
      }
      printLine(line, size, heading, centered);
    }
  }
  beginPage();
  const bodyPixels = bodySize * 2;
  printText(doc.title, bodyPixels + 19, true, layout === "centered");
  for (const section of resumeFileSections(doc)) {
    y += layout === "compact" ? 16 : 24;
    if (y + bodyPixels * 3.5 > canvas.height - margin) {
      capturePage();
      beginPage();
    }
    printText(section.label, bodyPixels + 5, true);
    if (layout === "compact") {
      context.fillStyle = accent;
      context.fillRect(margin, y, canvas.width - margin * 2, 2);
      y += 8;
    }
    printText(section.text, bodyPixels);
  }
  capturePage();

  const chunks = [];
  const offsets = [0];
  let length = 0;
  function append(value) {
    const bytes = typeof value === "string" ? resumeFileEncoder.encode(value) : value;
    chunks.push(bytes);
    length += bytes.length;
  }
  function object(id, content, stream) {
    offsets[id] = length;
    append(id + " 0 obj\n" + content);
    if (stream) {
      append("\nstream\n");
      append(stream);
      append("\nendstream");
    }
    append("\nendobj\n");
  }
  append("%PDF-1.4\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  const pages = images.map((image, index) => 3 + index * 3);
  object(2, "<< /Type /Pages /Count " + pages.length + " /Kids [" + pages.map(id => id + " 0 R").join(" ") + "] >>");
  images.forEach((image, index) => {
    const page = pages[index];
    const commands = "q 595 0 0 842 0 0 cm /Image Do Q";
    object(page, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents " + (page + 1) +
      " 0 R /Resources << /XObject << /Image " + (page + 2) + " 0 R >> >> >>");
    object(page + 1, "<< /Length " + commands.length + " >>", commands);
    object(page + 2, "<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + image.length + " >>", image);
  });
  const start = length;
  append("xref\n0 " + offsets.length + "\n0000000000 65535 f \n");
  for (const offset of offsets.slice(1)) append(String(offset).padStart(10, "0") + " 00000 n \n");
  append("trailer\n<< /Size " + offsets.length + " /Root 1 0 R >>\nstartxref\n" + start + "\n%%EOF\n");
  return new Blob(chunks, { type: "application/pdf" });
}
