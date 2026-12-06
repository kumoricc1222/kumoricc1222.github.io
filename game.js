(function () {
  'use strict';
  const engine = window.SetEngine;
  const $ = id => document.getElementById(id);
  const mode = document.body.dataset.mode || 'normal';
  const size = engine.setSize(mode);
  const minimum = mode === 'hard' ? 24 : 12;
  const board = $('board');
  const names = { normal: 'IN', hard: 'AT' };
  const attributes = { num: '數量', shape: '形狀', fill: '填色', color: '顏色' };
  const words = { red: '紅色', green: '綠色', purple: '紫色', yellow: '黃色', oval: '橢圓', diamond: '菱形', squiggle: '曲線', rectangle: '矩形', solid: '實心', striped: '條紋', open: '空心', dotted: '點點' };
  const rawDate = new URLSearchParams(location.search).get('daily');
  const parsedDate = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? new Date(rawDate + 'T12:00:00Z') : null;
  const daily = parsedDate && !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === rawDate ? rawDate : '';
  const storageKey = 'forest-set-history-v2';
  let deck, cards, selected, score, wrong, hints, started, paused, ended, processing;
  let generation = 0;
  let elapsed = 0;
  let runStart = 0;
  let clock;
  let message = '';
  let notice = '';
  $('modeLabel').textContent = names[mode];
  $('dailyLabel').textContent = daily ? `每日牌局 · ${daily}` : '';

  $('dailyLabel').hidden = !daily;
  function readRecords(key) {
    try {
      const records = JSON.parse(localStorage.getItem(key) || '[]');
      if (!Array.isArray(records)) return [];
      return records.filter(record => record && typeof record === 'object' && !Array.isArray(record)).slice(0, 50).map(record => {
        const clean = {};
        for (const key of ['date', 'mode', 'daily', 'time', 'score', 'correct', 'wrong', 'hints']) {
          const value = record[key];
          clean[key] = typeof value === 'string' || typeof value === 'number' ? value : null;
        }
        return clean;
      });
    } catch { return []; }
  }
  function records() {
    return readRecords(storageKey).concat(readRecords('setGameHistory').map(record => ({ ...record, mode: 'legacy' })));
  }
  function renderHistory() {
    const rows = records();
    $('history').replaceChildren();
    for (const record of rows) {
      const row = document.createElement('tr');
      const label = names[record.mode] || '舊版';
      for (const value of [record.date, label + (record.daily ? ` · ${record.daily}` : ''), record.time, record.score, record.correct, record.wrong, record.hints ?? '—']) {
        const cell = document.createElement('td');
        cell.textContent = typeof value === 'string' || typeof value === 'number' ? String(value).slice(0, 100) : '—';
        row.append(cell);
      }
      $('history').append(row);
    }
    $('historyEmpty').hidden = rows.length > 0;
    const scores = rows.filter(record => record.mode === mode && record.score !== null && record.score !== '').map(record => Number(record.score)).filter(Number.isFinite);
    $('bestScore').textContent = scores.length ? Math.max(...scores) : '—';
  }
  function saveRecord() {
    const rows = readRecords(storageKey);
    rows.unshift({ date: new Date().toLocaleDateString('zh-TW'), mode, daily, time: $('timer').textContent, score, correct: score, wrong, hints });
    try { localStorage.setItem(storageKey, JSON.stringify(rows.slice(0, 50))); }
    catch { notice = '瀏覽器無法儲存紀錄，本局成績仍可在畫面查看。'; }
    renderHistory();
  }
  function cardSvg(card) {
    const color = { red: '#bd2e3b', green: '#087457', purple: '#713bad', yellow: '#886100' }[card.color];
    const id = `pattern-${card.id}`;
    const pattern = card.fill === 'dotted'
      ? `<circle cx="4" cy="4" r="2" fill="${color}"/>`
      : `<path d="M0 0V8" stroke="${color}" stroke-width="2.8"/>`;
    const fill = card.fill === 'solid' ? color : card.fill === 'open' ? 'none' : `url(#${id})`;
    const shape = {
      oval: '<ellipse cx="50" cy="25" rx="39" ry="17"',
      diamond: '<polygon points="50,3 94,25 50,47 6,25"',
      rectangle: '<rect x="10" y="7" width="80" height="36" rx="2"',
      squiggle: '<path d="M8 31 C11 11 28 3 46 14 C64 25 73 26 92 12 C89 33 72 46 54 35 C36 24 25 23 8 37 Z"'
    }[card.shape];
    const columns = card.num > 2 ? 2 : card.num;
    const rows = Math.ceil(card.num / columns);
    let symbols = '';
    for (let index = 0; index < card.num; index++) {
      const row = Math.floor(index / columns);
      const rowCount = Math.min(columns, card.num - row * columns);
      const x = (2 - rowCount) * 53 + (index % columns) * 106;
      const y = (2 - rows) * 27 + row * 54;
      symbols += `<g transform="translate(${x} ${y})">${shape} fill="${fill}" stroke="${color}" stroke-width="4"/></g>`;
    }
    return `<svg viewBox="0 0 206 104" aria-hidden="true"><defs><pattern id="${id}" width="8" height="8" patternTransform="rotate(35)" patternUnits="userSpaceOnUse">${pattern}</pattern></defs>${symbols}</svg>`;
  }
  function find() { return engine.findSet(cards, mode); }
  function replenish() {
    while (!find() && deck.length) cards.push(...deck.splice(0, size));
  }
  function updateTime() {
    const milliseconds = elapsed + (started && !paused && !ended ? Date.now() - runStart : 0);
    const seconds = Math.floor(milliseconds / 1000);
    $('timer').textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  }
  function render() {
    const focused = document.activeElement?.dataset.index;
    board.replaceChildren();
    cards.forEach((card, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'card' + (selected.includes(index) ? ' selected' : '');
      button.dataset.index = index;
      button.disabled = !started || paused || ended || processing;
      button.setAttribute('aria-label', `${card.num} 個${words[card.color]}${words[card.fill]}${words[card.shape]}`);
      button.setAttribute('aria-pressed', String(selected.includes(index)));
      button.innerHTML = cardSvg(card);
      button.addEventListener('click', () => choose(index));
      board.append(button);
    });
    board.classList.toggle('is-paused', paused);
    board.classList.toggle('is-ready', !started && !ended);
    if (paused) board.setAttribute('aria-label', '遊戲暫停，按繼續返回牌局');
    else board.setAttribute('aria-label', `選擇 ${size} 張卡牌`);
    if (focused !== undefined && !processing) board.querySelector(`[data-index="${focused}"]`)?.focus({ preventScroll: true });
    $('remaining').textContent = deck.length;
    $('score').textContent = score;
    $('correct').textContent = score;
    $('wrong').textContent = wrong;
    $('startBtn').disabled = started && !ended;
    $('pauseBtn').disabled = !started || ended || processing;
    $('pauseBtn').textContent = paused ? '繼續' : '暫停';
    $('hintBtn').disabled = !started || paused || ended || processing;
    $('hintBtn').textContent = `給我提示${hints ? ` (${hints})` : ''}`;
    $('status').textContent = paused ? '已暫停。' : message;
  }
  function hideModal() {
    $('modalRoot').style.display = 'none';
    $('modalRoot').replaceChildren();
  }
  function boot() {
    generation++;
    clearInterval(clock);
    hideModal();
    deck = engine.shuffle(engine.createDeck(mode), daily ? `${mode}-${daily}` : undefined);
    cards = deck.splice(0, minimum);
    replenish();
    selected = [];
    score = wrong = hints = elapsed = 0;
    started = paused = ended = processing = false;
    notice = '';
    message = `選 ${size} 張牌。`;
    updateTime();
    render();
  }
  function start() {
    if (started && !ended) return;
    if (ended) boot();
    started = true;
    runStart = Date.now();
    clock = setInterval(updateTime, 250);
    message = `選 ${size} 張牌。`;
    render();
    board.children[0]?.focus({ preventScroll: true });
  }
  function finish() {
    if (ended) return;
    if (!paused) elapsed += Date.now() - runStart;
    paused = false;
    ended = true;
    clearInterval(clock);
    updateTime();
    saveRecord();
    message = `結束：${score} 組 · ${$('timer').textContent}。${notice}`;
    const root = $('modalRoot');
    root.style.display = 'block';
    root.innerHTML = `<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="resultTitle"><h2 id="resultTitle">結束</h2><p>找到 ${score} 組 Set · ${$('timer').textContent}<br>錯誤 ${wrong} 次 · 提示 ${hints} 次</p><p id="saveNotice"></p><div class="actions"><button class="btn-primary" id="playAgain">再玩</button><button class="btn-ghost" id="closeResult">關閉</button></div></section></div>`;
    $('saveNotice').textContent = notice;
    $('playAgain').addEventListener('click', () => { boot(); start(); $('hintBtn').focus(); });
    $('closeResult').addEventListener('click', () => { hideModal(); $('resetBtn').focus(); });
    render();
    $('playAgain').focus();
  }
  function choose(index) {
    if (!started || paused || ended || processing) return;
    selected = selected.includes(index) ? selected.filter(value => value !== index) : selected.concat(index);
    if (selected.length < size) { message = `已選 ${selected.length} / ${size} 張。`; render(); return; }
    processing = true;
    const token = generation;
    const selectionFocus = document.activeElement;
    const chosen = selected.map(position => cards[position]);
    const valid = engine.isSet(chosen, mode);
    if (valid) {
      score++;
      message = '配對成功。';
    } else {
      wrong++;
      const failed = Object.keys(attributes).filter(key => {
        const count = new Set(chosen.map(card => card[key])).size;
        return count !== 1 && count !== size;
      });
      message = `${failed.map(key => attributes[key]).join('、')}要全部相同或全部不同。`;
    }
    render();
    setTimeout(() => {
      if (token !== generation) return;
      if (valid) {
        const positions = [...selected].sort((a, b) => a - b);
        const count = Math.max(0, minimum - (cards.length - positions.length));
        const replacements = deck.splice(0, count);
        positions.forEach((position, index) => { cards[position] = replacements[index] || null; });
        cards = cards.filter(Boolean);
        replenish();
      }
      selected = [];
      processing = false;
      if (!find() && !deck.length) finish();
      else {
        render();
        const active = document.activeElement;
        const restoreFocus = selectionFocus?.dataset.index !== undefined && (!active || active === document.body || active === selectionFocus || board.contains(active));
        if (!paused && restoreFocus) board.children[Math.min(index, cards.length - 1)]?.focus({ preventScroll: true });
      }
    }, 350);
  }
  function pauseGame() {
    if (!started || paused || ended) return;
    elapsed += Date.now() - runStart;
    paused = true;
    updateTime();
    render();
  }
  $('startBtn').addEventListener('click', start);
  $('resetBtn').addEventListener('click', boot);
  $('pauseBtn').addEventListener('click', () => {
    if (!paused) { pauseGame(); return; }
    paused = false;
    runStart = Date.now();
    render();
    board.children[0]?.focus({ preventScroll: true });
  });
  $('hintBtn').addEventListener('click', () => {
    if (!started || paused || ended || processing) return;
    selected = [];
    hints++;
    const group = find();
    message = `第 ${group.map(index => index + 1).join('、')} 張是一組。`;
    render();
    group.forEach(index => board.children[index].classList.add('hint'));
  });
  $('clearHistory').addEventListener('click', () => {
    if (!confirm('確定清除這個瀏覽器中的所有模式與舊版遊戲紀錄？')) return;
    try { localStorage.removeItem(storageKey); localStorage.removeItem('setGameHistory'); }
    catch { message = '瀏覽器無法清除紀錄。'; render(); }
    renderHistory();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    pauseGame();
  });
  document.addEventListener('keydown', event => {
    const modal = $('modalRoot');
    if (modal.style.display !== 'none') {
      if (event.key === 'Escape') { hideModal(); $('resetBtn').focus(); }
      if (event.key === 'Tab') {
        const buttons = modal.querySelectorAll('button');
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
      return;
    }
    if (event.target.closest('input,textarea,select') || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape' && !processing) { selected = []; message = '已取消選牌。'; render(); }
    if (event.key.toLowerCase() === 'h') $('hintBtn').click();
    if (event.key.toLowerCase() === 'p') $('pauseBtn').click();
  });
  renderHistory();
  boot();
})();
