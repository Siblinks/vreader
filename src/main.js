import { DocumentReader } from './modules/documentReader.js';
import { UIManager } from './modules/uiManager.js';
import { FileHandler } from './modules/fileHandler.js';
import { OCRManager } from './modules/ocrManager.js';

// Initialize the application
class VReaderApp {
  constructor() {
    this.documentReader = null;
    this.uiManager = null;
    this.fileHandler = null;
    this.ocrManager = null;
    this.currentFile = null;
    this.currentPageIndex = 0;
    this.zoomLevel = 100;
    this.maxZoom = 300;
    this.minZoom = 50;
    this.zoomStep = 25;
  }

  async init() {
    console.log('Initializing VReader...');
    
    this.uiManager = new UIManager();
    this.fileHandler = new FileHandler();
    this.documentReader = new DocumentReader();
    this.ocrManager = new OCRManager(this.uiManager);

    this.setupEventListeners();
    console.log('VReader initialized successfully');
  }

  setupEventListeners() {
    // File upload
    const uploadBtn = document.getElementById('upload-btn');
    const fileInput = document.getElementById('file-input');

    uploadBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => this.handleFileUpload(e));

    // Navigation
    document.getElementById('prev-btn').addEventListener('click', () => this.previousPage());
    document.getElementById('next-btn').addEventListener('click', () => this.nextPage());

    // Zoom controls
    document.getElementById('zoom-in-btn').addEventListener('click', () => this.zoomIn());
    document.getElementById('zoom-out-btn').addEventListener('click', () => this.zoomOut());

    // OCR
    document.getElementById('ocr-btn').addEventListener('click', () => this.performOCR());

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => this.handleKeyboardShortcuts(e));
  }

  async handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    try {
      this.uiManager.showLoading('Reading document...');
      const fileType = this.fileHandler.getFileType(file);
      
      this.currentFile = {
        file,
        type: fileType,
        name: file.name,
      };

      await this.loadDocument(file, fileType);
      this.uiManager.hideLoading();
      this.uiManager.showToast(`Loaded: ${file.name}`, 'success');
    } catch (error) {
      console.error('Error loading file:', error);
      this.uiManager.hideLoading();
      this.uiManager.showToast(`Error: ${error.message}`, 'error');
    }
  }

  async loadDocument(file, fileType) {
    const arrayBuffer = await file.arrayBuffer();

    switch (fileType) {
      case 'pdf':
        await this.documentReader.loadPDF(arrayBuffer);
        break;
      case 'docx':
        await this.documentReader.loadDOCX(arrayBuffer);
        break;
      case 'txt':
        await this.documentReader.loadTXT(arrayBuffer);
        break;
      case 'image':
        await this.documentReader.loadImage(arrayBuffer, file.type);
        break;
      default:
        throw new Error('Unsupported file type');
    }

    this.currentPageIndex = 0;
    this.updatePageNavigation();
    this.renderCurrentPage();
  }

  renderCurrentPage() {
    const page = this.documentReader.getPage(this.currentPageIndex);
    if (!page) return;

    const viewer = document.getElementById('viewer');
    viewer.innerHTML = '';

    if (page.canvas) {
      const container = document.createElement('div');
      container.className = 'canvas-container';
      const canvas = page.canvas;
      canvas.style.transform = `scale(${this.zoomLevel / 100})`;
      canvas.style.transformOrigin = 'center';
      container.appendChild(canvas);
      viewer.appendChild(container);
    } else if (page.text) {
      const textDiv = document.createElement('div');
      textDiv.className = 'text-content';
      textDiv.innerHTML = this.escapeHtml(page.text).replace(/\n/g, '<br>');
      viewer.appendChild(textDiv);
    }

    this.updatePageInfo();
  }

  updatePageNavigation() {
    const pagesList = document.getElementById('pages-list');
    pagesList.innerHTML = '';

    const totalPages = this.documentReader.getPageCount();
    for (let i = 0; i < totalPages; i++) {
      const btn = document.createElement('button');
      btn.className = 'page-thumbnail';
      btn.textContent = `Page ${i + 1}`;
      if (i === this.currentPageIndex) {
        btn.classList.add('active');
      }
      btn.addEventListener('click', () => this.goToPage(i));
      pagesList.appendChild(btn);
    }

    this.updateNavigationButtons();
  }

  updateNavigationButtons() {
    const totalPages = this.documentReader.getPageCount();
    const prevBtn = document.getElementById('prev-btn');
    const nextBtn = document.getElementById('next-btn');

    prevBtn.disabled = this.currentPageIndex === 0;
    nextBtn.disabled = this.currentPageIndex === totalPages - 1;
  }

  updatePageInfo() {
    const totalPages = this.documentReader.getPageCount();
    const pageInfo = document.getElementById('page-info');
    pageInfo.textContent = `Page ${this.currentPageIndex + 1} of ${totalPages}`;
  }

  goToPage(index) {
    const totalPages = this.documentReader.getPageCount();
    if (index < 0 || index >= totalPages) return;
    this.currentPageIndex = index;
    this.updatePageNavigation();
    this.renderCurrentPage();
  }

  previousPage() {
    this.goToPage(this.currentPageIndex - 1);
  }

  nextPage() {
    this.goToPage(this.currentPageIndex + 1);
  }

  zoomIn() {
    if (this.zoomLevel < this.maxZoom) {
      this.zoomLevel += this.zoomStep;
      this.updateZoomLevel();
      this.renderCurrentPage();
    }
  }

  zoomOut() {
    if (this.zoomLevel > this.minZoom) {
      this.zoomLevel -= this.zoomStep;
      this.updateZoomLevel();
      this.renderCurrentPage();
    }
  }

  updateZoomLevel() {
    document.getElementById('zoom-level').textContent = `${this.zoomLevel}%`;
  }

  async performOCR() {
    const page = this.documentReader.getPage(this.currentPageIndex);
    if (!page || !page.canvas) {
      this.uiManager.showToast('OCR only works with image-based pages', 'warning');
      return;
    }

    try {
      const result = await this.ocrManager.extractText(page.canvas);
      this.uiManager.showToast('OCR completed', 'success');
      console.log('Extracted text:', result.data.text);
    } catch (error) {
      console.error('OCR error:', error);
      this.uiManager.showToast('OCR failed', 'error');
    }
  }

  handleKeyboardShortcuts(event) {
    switch (event.key) {
      case 'ArrowLeft':
        this.previousPage();
        break;
      case 'ArrowRight':
        this.nextPage();
        break;
      case '+':
      case '=':
        this.zoomIn();
        break;
      case '-':
        this.zoomOut();
        break;
    }
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', async () => {
    const app = new VReaderApp();
    await app.init();
  });
} else {
  const app = new VReaderApp();
  app.init();
}
