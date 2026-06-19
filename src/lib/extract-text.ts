// Browser-side text extraction from various file types.
// Supports: plain text, PDF, DOCX, PPTX, and images (via OCR).

import JSZip from "jszip";

const TEXT_EXT = /\.(txt|md|csv|json|html?|xml|log|srt|vtt|rtf)$/i;
const PDF_EXT = /\.pdf$/i;
const DOCX_EXT = /\.docx$/i;
const DOC_EXT = /\.doc$/i;
const PPTX_EXT = /\.pptx$/i;
const PPT_EXT = /\.ppt$/i;
const IMG_EXT = /\.(png|jpe?g|webp|gif|bmp|tiff?)$/i;

export type ExtractResult = { text: string; note?: string };

export async function extractTextFromFile(file: File): Promise<ExtractResult> {
  const name = file.name;
  const type = file.type;

  if (type.startsWith("text/") || TEXT_EXT.test(name)) {
    return { text: await file.text() };
  }
  if (PDF_EXT.test(name) || type === "application/pdf") {
    return { text: await extractPdf(file) };
  }
  if (DOCX_EXT.test(name)) {
    return { text: await extractDocx(file) };
  }
  if (PPTX_EXT.test(name)) {
    return { text: await extractPptx(file) };
  }
  if (IMG_EXT.test(name) || type.startsWith("image/")) {
    return {
      text: await extractImage(file),
      note: "Image OCR can take a moment on the first run.",
    };
  }
  if (DOC_EXT.test(name) || PPT_EXT.test(name)) {
    throw new Error(
      "Legacy .doc and .ppt files are not supported. Please save as .docx or .pptx and try again.",
    );
  }
  // Fallback: try as text
  try {
    return { text: await file.text() };
  } catch {
    throw new Error(`Unsupported file type: ${name}`);
  }
}

async function extractPdf(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = (worker as { default: string }).default;
  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buf }).promise;
  const parts: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const text = content.items
      .map((it: unknown) => (it as { str?: string }).str ?? "")
      .join(" ");
    parts.push(text);
  }
  return parts.join("\n\n").trim();
}

async function extractDocx(file: File): Promise<string> {
  // @ts-ignore - browser build has no types
  const mammoth = (await import("mammoth/mammoth.browser.js")) as {
    extractRawText: (opts: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
  };
  const buf = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer: buf });
  return (result.value || "").trim();
}

async function extractPptx(file: File): Promise<string> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const slideFiles = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/i.test(n))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)/i)?.[1] ?? "0", 10);
      const nb = parseInt(b.match(/slide(\d+)/i)?.[1] ?? "0", 10);
      return na - nb;
    });
  const out: string[] = [];
  for (const path of slideFiles) {
    const xml = await zip.files[path].async("string");
    // Extract text from <a:t>...</a:t> nodes
    const texts: string[] = [];
    const re = /<a:t[^>]*>([\s\S]*?)<\/a:t>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(xml)) !== null) {
      texts.push(decodeXml(m[1]));
    }
    if (texts.length) out.push(texts.join(" "));
  }
  return out.join("\n\n").trim();
}

function decodeXml(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

async function extractImage(file: File): Promise<string> {
  const { recognize } = await import("tesseract.js");
  const url = URL.createObjectURL(file);
  try {
    const { data } = await recognize(url, "eng");
    return (data.text || "").trim();
  } finally {
    URL.revokeObjectURL(url);
  }
}
// Browser-side text extraction from various file types.
// Supports: plain text, PDF, DOCX, PPTX, and images (via OCR).

import JSZip from "jszip";

const TEXT_EXT = /\.(txt|md|csv|json|html?|xml|log|srt|vtt|rtf)$/i;
const PDF_EXT = /\.pdf$/i;
const DOCX_EXT = /\.docx$/i;
const DOC_EXT = /\.doc$/i;
const PPTX_EXT = /\.pptx$/i;
const PPT_EXT = /\.ppt$/i;
const IMG_EXT = /\.(png|jpe?g|webp|gif|bmp|tiff?)$/i;

export type ExtractResult = { text: string; note?: string };

export async function extractTextFromFile(file: File): Promise<ExtractResult> {
  const name = file.name;
  const type = file.type;

  if (type.startsWith("text/") || TEXT_EXT.test(name)) {
    return { text: await file.text() };
  }
  if (PDF_EXT.test(name) || type === "application/pdf") {
    return { text: await extractPdf(file) };
  }
  if (DOCX_EXT.test(name)) {
    return { text: await extractDocx(file) };
  }
  if (PPTX_EXT.test(name)) {
    return { text: await extractPptx(file) };
  }
  if (IMG_EXT.test(name) || type.startsWith("image/")) {
    return {
      text: await extractImage(file),
      note: "Image OCR can take a moment on the first run.",
    };
  }
  if (DOC_EXT.test(name) || PPT_EXT.test(name)) {
    throw new Error(
      "Legacy .doc and .ppt files are not supported. Please save as .docx or .pptx and try again.",
    );
  }
  // Fallback: try as text
  try {
    return { text: await file.text() };
  } catch {
    throw new Error(`Unsupported file type: ${name}`);
  }
}

async function extractPdf(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = (worker as { default: string }).default;
  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buf }).promise;
  const parts: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const text = content.items
      .map((it: unknown) => (it as { str?: string }).str ?? "")
      .join(" ");
    parts.push(text);
  }
  return parts.join("\n\n").trim();
}

async function extractDocx(file: File): Promise<string> {
  // @ts-ignore - browser build has no types
  const mammoth = (await import("mammoth/mammoth.browser.js")) as {
    extractRawText: (opts: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
  };
  const buf = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer: buf });
  return (result.value || "").trim();
}

async function extractPptx(file: File): Promise<string> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const slideFiles = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/i.test(n))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)/i)?.[1] ?? "0", 10);
      const nb = parseInt(b.match(/slide(\d+)/i)?.[1] ?? "0", 10);
      return na - nb;
    });
  const out: string[] = [];
  for (const path of slideFiles) {
    const xml = await zip.files[path].async("string");
    // Extract text from <a:t>...</a:t> nodes
    const texts: string[] = [];
    const re = /<a:t[^>]*>([\s\S]*?)<\/a:t>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(xml)) !== null) {
      texts.push(decodeXml(m[1]));
    }
    if (texts.length) out.push(texts.join(" "));
  }
  return out.join("\n\n").trim();
}

function decodeXml(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

async function extractImage(file: File): Promise<string> {
  const { recognize } = await import("tesseract.js");
  const url = URL.createObjectURL(file);
  try {
    const { data } = await recognize(url, "eng");
    return (data.text || "").trim();
  } finally {
    URL.revokeObjectURL(url);
  }
    }
      
