(() => {
  const root = document.documentElement;
  const toggle = document.querySelector('.theme-toggle');
  try { root.dataset.theme = localStorage.getItem('forestTheme') === 'dark' ? 'dark' : 'light'; } catch {}
  function updateThemeButton() {
    if (!toggle) return;
    toggle.textContent = root.dataset.theme === 'dark' ? '☀' : '☾';
    toggle.setAttribute('aria-label', root.dataset.theme === 'dark' ? '切換淺色模式' : '切換深色模式');
  }
  updateThemeButton();
  toggle?.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('forestTheme', root.dataset.theme); } catch {}
    updateThemeButton();
  });
  const date = new Date();
  const today = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  document.querySelectorAll('[data-daily]').forEach(link => link.href = `normalmode.html?daily=${today}`);
  document.querySelectorAll('[data-today]').forEach(node => node.textContent = today.replaceAll('-', ' / '));
  const fortunes = ['今天的你，只差一張牌就能找到靈感。', '先看數量，再看顏色。巔林精靈偷偷告訴你的。', '沒有頭緒的時候，休息也是一種策略。', '心靈控制塔傳來訊息：你的下一組 Set 正在等你。', '手速可以慢，快樂一定要滿。'];
  let fortuneIndex = Math.floor(Math.random() * fortunes.length);
  document.querySelector('#fortuneBtn')?.addEventListener('click', () => {
    document.querySelector('#fortune').textContent = fortunes[fortuneIndex++ % fortunes.length];
  });
  const feedback = document.querySelector('#practiceFeedback');
  document.querySelectorAll('[data-answer]').forEach(button => button.addEventListener('click', () => {
    feedback.textContent = button.dataset.answer === 'yes' ? '答對了！數量與填色都相同，三種顏色各不相同，每個屬性都符合規則。' : '再觀察一下。三張都是 1 個橢圓、相同填色，顏色各不相同，所以這是一組 Set！';
  }));
})();
