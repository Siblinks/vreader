export class TextProcessor {
  detectLanguage(text) {
    const t = text.trim();
    if (!t) return null;

    // Script-based detection
    if (/[\u3040-\u30ff]/.test(t)) return 'ja';
    if (/[\uac00-\ud7af]/.test(t)) return 'ko';
    if (/[\u4e00-\u9fff]/.test(t)) return 'zh';
    if (/[\u0600-\u06ff]/.test(t)) return 'ar';
    if (/[\u0400-\u04ff]/.test(t)) return 'ru';
    if (/[\u0590-\u05ff]/.test(t)) return 'he';
    if (/[\u0900-\u097f]/.test(t)) return 'hi';
    if (/[\u0e00-\u0e7f]/.test(t)) return 'th';

    const sample = ' ' + t.toLowerCase().slice(0, 600) + ' ';
    const score = {};

    const bump = (lang, words) => {
      let s = 0;
      for (const w of words) {
        const re = new RegExp(`\\s${w}\\s`, 'g');
        const m = sample.match(re);
        if (m) s += m.length;
      }
      score[lang] = s;
    };

    bump('en', ['the', 'and', 'is', 'of', 'to', 'in', 'that', 'it', 'you', 'for']);
    bump('es', ['el', 'la', 'los', 'las', 'y', 'de', 'que', 'es', 'en', 'un']);
    bump('fr', ['le', 'la', 'les', 'et', 'de', 'que', 'est', 'un', 'pour', 'dans']);
    bump('de', ['der', 'die', 'das', 'und', 'ist', 'ein', 'eine', 'nicht', 'mit', 'von']);

    let best = null;
    let bestScore = 1;
    for (const [k, v] of Object.entries(score)) {
      if (v > bestScore) {
        bestScore = v;
        best = k;
      }
    }
    return best;
  }

  async extractTextFromFile(file) {
    const type = file.type.toLowerCase();
    const name = file.name.toLowerCase();

    if (name.endsWith('.txt') || type === 'text/plain') {
      return file.text();
    }

    if (name.endsWith('.pdf') || type === 'application/pdf') {
      const { default: pdfjs } = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
      let text = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        text += content.items.map((item) => item.str).join(' ') + '\n';
      }
      return text;
    }

    if (name.endsWith('.docx') || type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      const { extractRawText } = await import('mammoth');
      const arrayBuffer = await file.arrayBuffer();
      const result = await extractRawText({ arrayBuffer });
      return result.value;
    }

    if (type.startsWith('image/')) {
      const { recognize } = await import('tesseract.js');
      const blob = new Blob([await file.arrayBuffer()], { type: file.type });
      const result = await recognize(blob, 'eng');
      return result.data.text;
    }

    throw new Error('Unsupported file type');
  }
}
