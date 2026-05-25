import * as pdfjsLib from 'pdfjs-dist';
import * as mammoth from 'mammoth';

pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

export class DocumentReader {
  constructor() {
    this.pages = [];
    this.pageCount = 0;
  }

  async loadPDF(arrayBuffer) {
    try {
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      this.pageCount = pdf.numPages;
      this.pages = [];

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        const viewport = page.getViewport({ scale: 2 });

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        await page.render({
          canvasContext: context,
          viewport: viewport,
        }).promise;

        this.pages.push({ canvas, text: null });
      }
    } catch (error) {
      throw new Error(`Failed to load PDF: ${error.message}`);
    }
  }

  async loadDOCX(arrayBuffer) {
    try {
      const result = await mammoth.extractRawText({ arrayBuffer });
      const text = result.value;
      this.pages = [{ canvas: null, text }];
      this.pageCount = 1;
    } catch (error) {
      throw new Error(`Failed to load DOCX: ${error.message}`);
    }
  }

  async loadTXT(arrayBuffer) {
    try {
      const text = new TextDecoder().decode(arrayBuffer);
      this.pages = [{ canvas: null, text }];
      this.pageCount = 1;
    } catch (error) {
      throw new Error(`Failed to load TXT: ${error.message}`);
    }
  }

  async loadImage(arrayBuffer, mimeType) {
    try {
      const blob = new Blob([arrayBuffer], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const img = new Image();

      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        this.pages = [{ canvas, text: null }];
        this.pageCount = 1;
        URL.revokeObjectURL(url);
      };

      img.src = url;

      return new Promise((resolve) => {
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          this.pages = [{ canvas, text: null }];
          this.pageCount = 1;
          URL.revokeObjectURL(url);
          resolve();
        };
      });
    } catch (error) {
      throw new Error(`Failed to load image: ${error.message}`);
    }
  }

  getPage(index) {
    return this.pages[index] || null;
  }

  getPageCount() {
    return this.pageCount;
  }
}
