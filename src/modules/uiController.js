export class UIController {
  updateStatus(isSpeaking, isPaused) {
    const statusDot = document.getElementById('status-dot');
    const statusText = document.getElementById('status-text');

    statusDot.classList.remove('speaking', 'paused');

    if (isSpeaking) {
      if (isPaused) {
        statusDot.classList.add('paused');
        statusText.textContent = 'Paused';
      } else {
        statusDot.classList.add('speaking');
        statusText.textContent = 'Speaking';
      }
    } else {
      statusText.textContent = 'Idle';
    }
  }
}
