import Tesseract from 'tesseract.js';

export class OCRManager {
  constructor(uiManager) {
    this.uiManager = uiManager;
  }

  async extractText(canvas) {
    try {
      this.uiManager.showLoading('Performing OCR...');
      
      const result = await Tesseract.recognize(canvas, 'eng', {
        logger: (m) => console.log('OCR Progress:', m),
      });

      this.uiManager.hideLoading();
      return result;
    } catch (error) {
      this.uiManager.hideLoading();
      throw new Error(`OCR failed: ${error.message}`);
    }
  }
}
