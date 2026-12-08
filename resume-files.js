// Export self-contained files so archived versions can be downloaded offline.
const resumeFileEncoder = new TextEncoder();
const resumeFileAccents = {
  "簡約商務": "#344152",
  "科技現代": "#245577",
  "創意設計": "#75528c",
};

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
  const accent = (resumeFileAccents[doc.style] ?? "#344152").slice(1);
  const paragraph = (text, heading = false) =>
    '<w:p><w:r>' + (heading ? '<w:rPr><w:b/><w:color w:val="' + accent + '"/><w:sz w:val="30"/></w:rPr>' : '') +
    '<w:t xml:space="preserve">' + xml(text) + '</w:t></w:r></w:p>';
  const body = paragraph(doc.title, true) + resumeFileSections(doc).map(section =>
    paragraph(section.label, true) + section.text.split("\n").map(line => paragraph(line)).join("")
  ).join("");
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
  const accent = resumeFileAccents[doc.style] ?? "#344152";
  const images = [];
  let y;
  function beginPage() {
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    y = 84;
  }
  function capturePage() {
    const jpeg = canvas.toDataURL("image/jpeg", 0.9).split(",")[1];
    images.push(Uint8Array.from(atob(jpeg), character => character.charCodeAt(0)));
  }
  function printLine(text, size, heading) {
    if (y + size * 1.5 > canvas.height - 84) {
      capturePage();
      beginPage();
    }
    context.fillStyle = heading ? accent : "#24212b";
    context.fillText(text, 84, y + size);
    y += size * 1.5;
  }
  function printText(text, size, heading = false) {
    context.font = (heading ? "bold " : "") + size + 'px "Microsoft JhengHei", "PingFang TC", sans-serif';
    for (const paragraph of text.split("\n")) {
      let line = "";
      for (const character of paragraph) {
        if (line && context.measureText(line + character).width > canvas.width - 168) {
          printLine(line, size, heading);
          line = "";
        }
        line += character;
      }
      printLine(line, size, heading);
    }
  }
  beginPage();
  printText(doc.title, 48, true);
  for (const section of resumeFileSections(doc)) {
    y += 22;
    printText(section.label, 34, true);
    printText(section.text, 29);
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
