import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

// Native PWA feel: suppress browser long-press context menu on non-editable UI elements
if (typeof window !== 'undefined') {
  const isTouchOrStandalone =
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator?.standalone === true ||
    window.matchMedia?.('(pointer: coarse)')?.matches;

  if (isTouchOrStandalone) {
    window.addEventListener('contextmenu', (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (target.closest('input, textarea, select, [contenteditable="true"], .allow-select')) {
        return;
      }
      e.preventDefault();
    });
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
