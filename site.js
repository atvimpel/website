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
    // two toggle buttons now exist in the DOM at once (icon-rail's for mobile,
    // top-bar's for desktop — only one is ever visible per breakpoint), so
    // keep both in sync rather than looking up a single id
    document.querySelectorAll('.theme-toggle-btn').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(next === 'light'));
    });
  };

  window.escHtml = function (str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  document.addEventListener('DOMContentLoaded', function () {
    var isLight = root.getAttribute('data-theme') === 'light';
    document.querySelectorAll('.theme-toggle-btn').forEach(function (btn) {
      btn.addEventListener('click', window.toggleTheme);
      btn.setAttribute('aria-pressed', String(isLight));
    });
  });
})();
