// No permissions or private host data are exposed. This is a status-only bridge.
(() => {
  const send = type => { if (window.parent !== window) window.parent.postMessage({ type }, '*'); };
  window.addEventListener('error', () => send('mann:plugin-error'));
  window.addEventListener('unhandledrejection', () => send('mann:plugin-error'));
  window.addEventListener('DOMContentLoaded', () => send('mann:plugin-ready'), { once: true });
})();
