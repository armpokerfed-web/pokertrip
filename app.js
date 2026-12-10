const app = document.querySelector('#app');
const notice = document.querySelector('#notice');
const page = location.pathname.replace(/\/+$/, '') || '/';
let token = sessionStorage.getItem('trip-token') || '';
let state = null;
let displayedData = '';
let language = localStorage.getItem('trip-language') || 'ru';
let messageTimer;
if (page === '/tv') document.body.classList.add('tv-mode');

const words = {
  ru: { tag: 'Покер объединяет', intro: 'Место, где встречаются азарт, мастерство и лучшие моменты за покерным столом.', join: 'Зарегистрироваться', about: 'Игра начинается здесь', aboutText: 'TRIP OPEN CUP — турнир для тех, кто любит покер. Регистрируйтесь, следите за игрой и становитесь частью сообщества TRIP.', registration: 'Регистрация игрока', registrationText: 'Оставьте своё имя, чтобы присоединиться к игре.', name: 'Имя и фамилия', send: 'Отправить заявку', success: 'Вы зарегистрированы!' },
  hy: { tag: 'Պոկերը միավորում է', intro: 'Վայր, որտեղ հանդիպում են խաղը, վարպետությունն ու պոկերի լավագույն պահերը։', join: 'Գրանցվել', about: 'Խաղը սկսվում է այստեղ', aboutText: 'TRIP OPEN CUP-ը մրցաշար է պոկեր սիրողների համար։ Գրանցվեք, հետևեք խաղին և միացեք TRIP համայնքին։', registration: 'Խաղացողի գրանցում', registrationText: 'Մուտքագրեք ձեր անունը՝ խաղին միանալու համար։', name: 'Անուն և ազգանուն', send: 'Ուղարկել հայտը', success: 'Դուք գրանցված եք։' },
  en: { tag: 'Poker brings us together', intro: 'A place where skill, excitement and the best moments at the poker table come together.', join: 'Register to play', about: 'The game starts here', aboutText: 'TRIP OPEN CUP is a tournament for people who love poker. Register, follow the action and become part of the TRIP community.', registration: 'Player registration', registrationText: 'Leave your name to join the game.', name: 'Full name', send: 'Submit registration', success: 'You are registered!' }
};
const roles = { dealer: 'Дилер', administrator: 'Администратор', cashier: 'Кассир', waiter: 'Официант', security: 'Охрана' };
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const time = seconds => `${String(Math.floor(Math.max(0, seconds) / 60)).padStart(2, '0')}:${String(Math.max(0, seconds) % 60).padStart(2, '0')}`;
function notify(text) {
  notice.textContent = text;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => { notice.textContent = ''; }, 5000);
}
async function request(data) {
  const response = await fetch('/api', { method: data ? 'POST' : 'GET', headers: { ...(data ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: token } : {}) }, ...(data ? { body: JSON.stringify(data) } : {}), cache: 'no-store' });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Ошибка соединения');
  return result;
}
async function refresh(renderPage = false) {
  state = await request();
  if (token && !state.players && page !== '/' && page !== '/tv') {
    token = '';
    sessionStorage.removeItem('trip-token');
    renderPage = true;
  }
  const focused = document.activeElement?.matches('input, select, textarea');
  if (!focused && token && state.players && displayKey() !== displayedData) renderPage = true;
  if (renderPage) render();
  else if (page === '/tv') renderTV();
  else updateTimer();
}
function displayKey() {
  const t = state?.tournament;
  return JSON.stringify([state?.players, state?.staff, t && [t.name, t.started, t.finished, t.entries]]);
}
function home() {
  const w = words[language] || words.ru;
  document.documentElement.lang = language;
  app.innerHTML = `<div class="languages">${['ru', 'hy', 'en'].map(l => `<button type="button" data-language="${l}" class="${language === l ? 'active' : ''}">${l.toUpperCase()}</button>`).join('')}</div>
    <section class="hero"><div><p class="eyebrow">${w.tag} · ♠</p><h1>TRIP<br><span class="gold">OPEN CUP</span></h1><p>${w.intro}</p><a class="button" href="#register">${w.join} →</a></div><div class="suit" aria-hidden="true">♠</div></section>
    <section class="grid"><div class="card"><p class="eyebrow">01 / TRIP OPEN CUP</p><h2>${w.about}</h2><p>${w.aboutText}</p></div><div class="card" id="register"><p class="eyebrow">02 / JOIN THE TABLE</p><h2>${w.registration}</h2><p>${w.registrationText}</p><form data-form="register" class="form-row"><label>${w.name}<input name="name" maxlength="100" required autocomplete="name"></label><button>${w.send}</button></form></div></section>`;
}
function login() {
  app.innerHTML = `<div class="stack"><div><p class="eyebrow">TRIP / ${escapeHTML(page.slice(1).toUpperCase())}</p><h1 class="page-title">Вход</h1></div><div class="card"><p>Введите общий пароль TD и Admin.</p><form data-form="login" class="form-row"><label>Пароль<input type="password" name="password" autocomplete="current-password" required></label><button>Войти</button></form><p>Для настройки задайте переменную <strong>TRIP_ADMIN_PASSWORD</strong> в Netlify → Site configuration → Environment variables (поле Value), затем заново опубликуйте сайт.</p></div></div>`;
}
function timerMarkup(t) {
  if (!t) return '<p class="muted">Турнир ещё не создан.</p>';
  return `<div class="clock" id="clock">${time(t.remaining)}</div><p id="clock-status" class="eyebrow">${t.finished ? 'Турнир завершён' : t.break ? 'Перерыв' : t.running ? 'Идёт игра' : 'Пауза'}</p><div class="stats"><div>Уровень<strong id="level">${t.level}</strong></div><div>Блайнды<strong id="blinds">${t.blinds.join(' / ')}</strong></div><div>До перерыва<strong id="until-break">${time(t.untilBreak)}</strong></div><div>Игроки<strong id="players-left">${t.left} / ${t.total}</strong></div></div>`;
}
function updateTimer() {
  const t = state?.tournament;
  if (!t || !document.querySelector('#clock')) return;
  document.querySelector('#clock').textContent = time(t.remaining);
  document.querySelector('#clock-status').textContent = t.finished ? 'Турнир завершён' : t.break ? 'Перерыв' : t.running ? 'Идёт игра' : 'Пауза';
  document.querySelector('#level').textContent = t.level;
  document.querySelector('#blinds').textContent = t.blinds.join(' / ');
  document.querySelector('#until-break').textContent = time(t.untilBreak);
  document.querySelector('#players-left').textContent = `${t.left} / ${t.total}`;
}
function renderTV() {
  const t = state?.tournament;
  app.innerHTML = `<section class="tv"><div class="brand">TRIP <span>OPEN CUP</span></div><h1>${t ? escapeHTML(t.name) : 'Ожидание турнира'}</h1>${timerMarkup(t)}</section>`;
}
function td() {
  const t = state.tournament;
  const players = state.players;
  const entryIDs = new Set(t?.entries.map(e => e.id));
  const entries = t?.entries.map(e => {
    const p = players.find(p => p.id === e.id);
    if (!p) return '';
    const action = !t.started ? `<button class="danger" data-action="removePlayer" data-id="${e.id}">Удалить</button>` : !e.place && !t.finished ? `<button class="danger" data-action="eliminate" data-id="${e.id}">Выбыл</button>` : `<span>${e.place ? `${e.place} место · ${e.points} очков` : ''}</span>`;
    return `<li><span>${escapeHTML(p.name)}</span>${action}</li>`;
  }).join('') || '<li class="muted">Пока нет игроков</li>';
  app.innerHTML = `<div class="stack"><div><p class="eyebrow">Tournament director</p><h1 class="page-title">TD TRIP</h1><button class="secondary" data-action="logout">Выйти</button></div>
    <section class="card"><h2>Создать турнир</h2><p>Стек 20 000 · уровни 20 минут · перерыв 15 минут после каждого 4-го уровня</p><form data-form="create" class="form-row"><label>Название турнира<input name="name" maxlength="100" required></label><button>Создать</button></form></section>
    ${t ? `<section class="card"><h2>${escapeHTML(t.name)}</h2>${timerMarkup(t)}<div class="controls"><button data-action="start" ${t.finished ? 'disabled' : ''}>Старт / продолжить</button><button class="secondary" data-action="pause">Пауза</button><button class="secondary" data-action="next">Следующий уровень</button><button class="secondary" data-action="break">Перерыв</button></div></section>
    <section class="card"><h2>Игроки турнира</h2>${!t.started ? `<form data-form="addPlayer" class="form-row"><label>Добавить игрока<select name="id" required><option value="">Выберите игрока</option>${players.filter(p => !entryIDs.has(p.id)).map(p => `<option value="${p.id}">${escapeHTML(p.name)}</option>`).join('')}</select></label><button>Добавить</button></form><p>Новые игроки могут зарегистрироваться на главной странице.</p>` : ''}<ul class="list">${entries}</ul></section>` : ''}</div>`;
}
function admin() {
  const players = [...state.players].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
  app.innerHTML = `<div class="stack"><div><p class="eyebrow">TRIP / management</p><h1 class="page-title">Admin</h1><button class="secondary" data-action="logout">Выйти</button></div>
    <section class="card"><h2>Игроки и рейтинг</h2><p>Очки за турнир: 10 × (число участников − место + 1).</p><label>Поиск<input id="search" type="search" placeholder="Имя игрока"></label><ul class="list" id="player-list">${players.map((p, i) => `<li data-name="${escapeHTML(p.name.toLocaleLowerCase())}"><span>${i + 1}. ${escapeHTML(p.name)} · ${p.points} очков</span><button class="danger" data-action="deletePlayer" data-id="${p.id}">Удалить</button></li>`).join('') || '<li class="muted">Пока нет игроков</li>'}</ul></section>
    <section class="card"><h2>Персонал</h2><form data-form="addStaff" class="form-row"><label>Имя<input name="name" maxlength="100" required></label><label>Должность<select name="role">${Object.entries(roles).map(([id, name]) => `<option value="${id}">${name}</option>`).join('')}</select></label><button>Добавить</button></form><ul class="list">${state.staff.map(p => `<li><span>${escapeHTML(p.name)} · ${roles[p.role] || ''}</span><button class="danger" data-action="deleteStaff" data-id="${p.id}">Удалить</button></li>`).join('') || '<li class="muted">Пока нет сотрудников</li>'}</ul></section></div>`;
}
function render() {
  displayedData = displayKey();
  if (page === '/') return home();
  if (page === '/tv') return renderTV();
  if (!token || !state?.players) return login();
  if (page === '/td') return td();
  if (page === '/admin') return admin();
  app.innerHTML = '<h1 class="page-title">404</h1><a href="/">На главную</a>';
}
app.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target;
  const action = form.dataset.form;
  const data = Object.fromEntries(new FormData(form));
  const button = form.querySelector('button');
  if (action === 'create' && state?.tournament && !confirm('Создать новый турнир и заменить текущий?')) return;
  button.disabled = true;
  try {
    const result = await request({ action, ...data });
    if (action === 'login') {
      token = result.token;
      sessionStorage.setItem('trip-token', token);
    }
    if (action === 'register') {
      form.reset();
      notify((words[language] || words.ru).success);
    } else await refresh(true);
  } catch (error) { notify(error.message); }
  finally { button.disabled = false; }
});
app.addEventListener('click', async event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.language) {
    language = button.dataset.language;
    localStorage.setItem('trip-language', language);
    return home();
  }
  const action = button.dataset.action;
  if (!action) return;
  if (action === 'logout') {
    token = '';
    sessionStorage.removeItem('trip-token');
    return login();
  }
  if (['deletePlayer', 'deleteStaff', 'eliminate'].includes(action) && !confirm('Подтвердить действие?')) return;
  button.disabled = true;
  try { await request({ action, id: button.dataset.id }); await refresh(true); }
  catch (error) { notify(error.message); button.disabled = false; }
});
app.addEventListener('input', event => {
  if (event.target.id !== 'search') return;
  const query = event.target.value.toLocaleLowerCase().trim();
  document.querySelectorAll('#player-list [data-name]').forEach(item => { item.hidden = !item.dataset.name.includes(query); });
});
render();
if (page !== '/') {
  refresh(true).catch(error => notify(error.message));
  setInterval(() => refresh().catch(error => notify(error.message)), 2000);
}
