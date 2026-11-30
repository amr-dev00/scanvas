// Served at /s-assets/page.js. Copy-to-clipboard buttons only; no network calls, no HTML injection.
export const PAGE_JS = `(function () {
  function fallbackCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(area);
    return Promise.resolve();
  }
  document.addEventListener('click', function (event) {
    var target = event.target;
    var button = target && target.closest ? target.closest('[data-copy]') : null;
    if (!button) return;
    var text = button.getAttribute('data-copy') || '';
    var copy = navigator.clipboard && window.isSecureContext ? navigator.clipboard.writeText(text) : fallbackCopy(text);
    copy.catch(function () { return fallbackCopy(text); }).then(function () {
      var label = button.textContent;
      button.textContent = button.getAttribute('data-copied') || label;
      button.disabled = true;
      setTimeout(function () { button.textContent = label; button.disabled = false; }, 1500);
    });
  });
})();
`;
