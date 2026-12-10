const { connectLambda, getStore } = require('@netlify/blobs');
const { createHmac, createHash, timingSafeEqual, randomUUID } = require('node:crypto');

const LEVEL = 20 * 60;
const BREAK = 15 * 60;
const blinds = [[100, 200], [200, 400], [300, 600], [400, 800], [500, 1000], [1000, 2000], [1500, 3000], [2000, 4000], [3000, 6000], [4000, 8000], [5000, 10000], [10000, 20000]];
const initial = () => ({ players: [], staff: [], tournament: null });
const clean = value => typeof value === 'string' ? value.trim().slice(0, 100) : '';
class ValidationError extends Error {}
const fail = message => { throw new ValidationError(message); };

function advance(t) {
  if (t.break) {
    t.break = false;
    t.level++;
    t.remaining = LEVEL;
  } else if (t.level % 4 === 0) {
    t.break = true;
    t.remaining = BREAK;
  } else {
    t.level++;
    t.remaining = LEVEL;
  }
}

function updateClock(t, now = Date.now()) {
  if (!t || !t.running) return;
  let elapsed = Math.max(0, Math.floor((now - t.updatedAt) / 1000));
  // Skip whole four-level cycles when a timer has been unattended for a long time.
  while (elapsed >= t.remaining) {
    elapsed -= t.remaining;
    advance(t);
    if (!t.break && t.level % 4 === 1 && elapsed >= 4 * LEVEL + BREAK) {
      const cycles = Math.floor(elapsed / (4 * LEVEL + BREAK));
      t.level += cycles * 4;
      elapsed -= cycles * (4 * LEVEL + BREAK);
    }
  }
  t.remaining -= elapsed;
  t.updatedAt += Math.max(0, Math.floor((now - t.updatedAt) / 1000)) * 1000;
}

function viewTournament(t) {
  if (!t) return null;
  const pair = blinds[Math.min(t.level - 1, blinds.length - 1)];
  const untilBreak = t.break ? 0 : t.remaining + ((4 - (t.level - 1) % 4 - 1) * LEVEL);
  return { ...t, blinds: pair, untilBreak, total: t.entries.length, left: t.entries.filter(e => !e.place).length };
}

function updateTournamentCounts(state) {
  for (const p of state.players) {
    if (!Number.isInteger(p.tournaments) || p.tournaments < 0) {
      p.tournaments = state.tournament?.started && state.tournament.entries.some(e => e.id === p.id) ? 1 : 0;
    }
  }
}

function apply(state, action, input, now = Date.now()) {
  updateTournamentCounts(state);
  const t = state.tournament;
  updateClock(t, now);
  const player = id => state.players.find(p => p.id === id) || fail('Игрок не найден');
  const tournament = () => t || fail('Сначала создайте турнир');
  switch (action) {
    case 'register': {
      const name = clean(input.name);
      if (!name) fail('Введите имя игрока');
      if (state.players.some(p => p.name.toLocaleLowerCase() === name.toLocaleLowerCase())) fail('Игрок с таким именем уже зарегистрирован');
      const p = { id: randomUUID(), name, points: 0, tournaments: 0 };
      state.players.push(p);
      if (t && !t.started) t.entries.push({ id: p.id });
      break;
    }
    case 'create':
      if (!clean(input.name)) fail('Введите название турнира');
      state.tournament = { name: clean(input.name), stack: 20000, level: 1, break: false, remaining: LEVEL, running: false, started: false, updatedAt: now, entries: [] };
      break;
    case 'addPlayer':
      tournament();
      if (t.started) fail('Турнир уже начался');
      player(input.id);
      if (!t.entries.some(e => e.id === input.id)) t.entries.push({ id: input.id });
      break;
    case 'removePlayer':
      tournament();
      if (t.started) fail('Турнир уже начался');
      t.entries = t.entries.filter(e => e.id !== input.id);
      break;
    case 'start':
      tournament();
      if (!t.started && t.entries.length < 2) fail('Добавьте минимум двух игроков');
      if (t.finished) fail('Турнир завершён');
      if (!t.started) for (const entry of t.entries) player(entry.id).tournaments++;
      t.started = true;
      t.running = true;
      t.updatedAt = now;
      break;
    case 'pause':
      tournament().running = false;
      break;
    case 'next':
      tournament();
      if (!t.started || t.finished) fail('Турнир не активен');
      advance(t);
      t.updatedAt = now;
      break;
    case 'break':
      tournament();
      if (!t.started || t.finished || t.break) fail('Перерыв недоступен');
      t.break = true;
      t.remaining = BREAK;
      t.updatedAt = now;
      break;
    case 'eliminate': {
      tournament();
      if (!t.started || t.finished) fail('Турнир не активен');
      const entry = t.entries.find(e => e.id === input.id && !e.place) || fail('Игрок не найден');
      const left = t.entries.filter(e => !e.place);
      const award = (e, place) => {
        e.place = place;
        e.points = (t.entries.length - place + 1) * 10;
        player(e.id).points += e.points;
      };
      award(entry, left.length);
      if (left.length === 2) {
        award(left.find(e => e.id !== entry.id), 1);
        t.finished = true;
        t.running = false;
      }
      break;
    }
    case 'deletePlayer':
      player(input.id);
      if (t && t.started && !t.finished && t.entries.some(e => e.id === input.id)) fail('Нельзя удалить участника активного турнира');
      state.players = state.players.filter(p => p.id !== input.id);
      if (t) t.entries = t.entries.filter(e => e.id !== input.id);
      break;
    case 'deleteAllPlayers':
      if (t && t.started && !t.finished && t.entries.length) fail('Нельзя удалить участников активного турнира');
      state.players = [];
      if (t) t.entries = [];
      break;
    case 'addStaff': {
      const name = clean(input.name);
      if (!name || !['dealer', 'administrator', 'cashier', 'waiter', 'security'].includes(input.role)) fail('Укажите имя и должность');
      state.staff.push({ id: randomUUID(), name, role: input.role });
      break;
    }
    case 'deleteStaff':
      state.staff = state.staff.filter(p => p.id !== input.id);
      break;
    default: fail('Неизвестное действие');
  }
}

function signature(value, password) {
  return createHmac('sha256', password).update(value).digest('hex');
}
function equal(a, b) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
function authorized(token, password) {
  if (!password || typeof token !== 'string') return false;
  const [expires, mac, extra] = token.split('.');
  return !extra && /^\d+$/.test(expires) && Number(expires) > Date.now() && !!mac && equal(mac, signature(expires, password));
}
const response = (statusCode, body) => ({ statusCode, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, body: JSON.stringify(body) });

async function allowLogin(store, address, now = Date.now()) {
  const key = `login/${createHash('sha256').update(address).digest('hex')}`;
  for (let attempt = 0; attempt < 5; attempt++) {
    const blob = await store.getWithMetadata(key, { type: 'json' });
    const record = blob && blob.data.until > now ? blob.data : { count: 0, until: now + 15 * 60 * 1000 };
    if (record.count >= 10) return false;
    record.count++;
    const result = await store.setJSON(key, record, blob ? { onlyIfMatch: blob.etag } : { onlyIfNew: true });
    if (result.modified) return true;
  }
  return false;
}

exports.handler = async event => {
  try {
    const password = process.env.TRIP_ADMIN_PASSWORD;
    connectLambda(event);
    const store = getStore({ name: 'trip-data', consistency: 'strong' });
    if (event.httpMethod === 'GET') {
      const state = await store.get('state', { type: 'json' }) || initial();
      updateClock(state.tournament);
      updateTournamentCounts(state);
      const t = viewTournament(state.tournament);
      if (authorized(event.headers.authorization || '', password)) return response(200, { ...state, tournament: t });
      return response(200, { tournament: t && { name: t.name, level: t.level, break: t.break, remaining: t.remaining, running: t.running, finished: t.finished, blinds: t.blinds, untilBreak: t.untilBreak, total: t.total, left: t.left } });
    }
    if (event.httpMethod !== 'POST') return response(405, { error: 'Method not allowed' });
    if (!event.body || event.body.length > 4096) return response(400, { error: 'Invalid request' });
    const input = JSON.parse(event.body);
    if (input.action === 'login') {
      if (!password) return response(503, { error: 'Пароль не настроен: задайте TRIP_ADMIN_PASSWORD в Netlify' });
      if (!await allowLogin(store, event.headers['x-nf-client-connection-ip'] || 'unknown')) return response(429, { error: 'Слишком много попыток. Попробуйте через 15 минут.' });
      if (typeof input.password !== 'string' || !equal(input.password, password)) return response(401, { error: 'Неверный пароль' });
      const expires = String(Date.now() + 8 * 60 * 60 * 1000);
      return response(200, { token: `${expires}.${signature(expires, password)}` });
    }
    if (input.action !== 'register' && !authorized(event.headers.authorization || '', password)) return response(401, { error: 'Требуется вход' });
    for (let attempt = 0; attempt < 5; attempt++) {
      const blob = await store.getWithMetadata('state', { type: 'json' });
      const state = blob ? blob.data : initial();
      apply(state, input.action, input);
      const result = await store.setJSON('state', state, blob ? { onlyIfMatch: blob.etag } : { onlyIfNew: true });
      if (result.modified) return response(200, { ok: true });
    }
    return response(409, { error: 'Данные изменились. Повторите действие.' });
  } catch (error) {
    console.error(error);
    if (error instanceof ValidationError) return response(400, { error: error.message });
    if (error instanceof SyntaxError) return response(400, { error: 'Некорректный запрос' });
    return response(500, { error: 'Ошибка сервера. Попробуйте позже.' });
  }
};

exports._test = { apply, updateClock, viewTournament, authorized, signature, initial };
