// Shared across all pages. Loaded synchronously in <head> so the saved theme applies before first paint.
(function () {
  var KEY = 'atvi-theme';
  var root = document.documentElement;

  function getSaved() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function save(value) {
    try { localStorage.setItem(KEY, value); } catch (e) { /* storage unavailable: theme just won't persist */ }
  }

  if (getSaved() === 'light') root.setAttribute('data-theme', 'light');

  window.toggleTheme = function () {
    var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    root.setAttribute('data-theme', next);
    save(next);
    var btn = document.getElementById('theme-toggle');
    if (btn) btn.setAttribute('aria-pressed', String(next === 'light'));
  };

  window.escHtml = function (str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.addEventListener('click', window.toggleTheme);
      btn.setAttribute('aria-pressed', String(root.getAttribute('data-theme') === 'light'));
    }
  });
})();
