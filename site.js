(() => {
  const root = document.documentElement;
  const toggle = document.querySelector('.theme-toggle');
  try { root.dataset.theme = localStorage.getItem('forestTheme') === 'dark' ? 'dark' : 'light'; } catch {}

  function updateThemeButton() {
    const dark = root.dataset.theme === 'dark';
    toggle.textContent = dark ? '☀' : '☾';
    toggle.setAttribute('aria-label', dark ? '切換淺色模式' : '切換深色模式');
  }

  updateThemeButton();
  toggle.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('forestTheme', root.dataset.theme); } catch {}
    updateThemeButton();
  });

  const date = new Date();
  const today = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(value => String(value).padStart(2, '0')).join('-');
  document.querySelectorAll('[data-daily]').forEach(link => {
    link.href = 'normalmode.html?daily=' + today;
  });
})();
