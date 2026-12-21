(function () {
  'use strict';

  function isSettingsView() {
    const route = location.hash.replace(/^#\/?/, '').split('/')[0] || 'overview';
    return route === 'settings' && document.querySelector('[data-route="settings"]')?.classList.contains('active') === true;
  }

  function enforceSettingsOnly() {
    if (isSettingsView()) return;
    document.getElementById('uxRoleCard')?.remove();
    document.getElementById('uxAccountCard')?.remove();
  }

  let frame = 0;
  function scheduleGuard() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(enforceSettingsOnly);
  }

  new MutationObserver(scheduleGuard).observe(document.body, {
    childList: true,
    subtree: true
  });
  document.addEventListener('click', scheduleGuard);
  window.addEventListener('hashchange', scheduleGuard);
  scheduleGuard();
})();
