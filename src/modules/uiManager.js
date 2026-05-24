export class UIManager {
  constructor() {
    this.loadingElement = document.getElementById('loading');
    this.loadingText = document.getElementById('loading-text');
    this.toastContainer = document.getElementById('toast-container');
  }

  showLoading(text = 'Loading...') {
    this.loadingText.textContent = text;
    this.loadingElement.style.display = 'flex';
  }

  hideLoading() {
    this.loadingElement.style.display = 'none';
  }

  showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    this.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.animation = 'slideOut 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  disableButton(selector) {
    const btn = document.querySelector(selector);
    if (btn) btn.disabled = true;
  }

  enableButton(selector) {
    const btn = document.querySelector(selector);
    if (btn) btn.disabled = false;
  }
}
