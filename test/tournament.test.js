const test = require('node:test');
const assert = require('node:assert/strict');
const { apply, updateClock, viewTournament, authorized, signature, initial } = require('../netlify/functions/api')._test;

test('registration, tournament, eliminations and points', () => {
  const state = initial();
  apply(state, 'register', { name: 'Alice' });
  apply(state, 'register', { name: 'Bob' });
  assert.throws(() => apply(state, 'register', { name: ' ALICE ' }));
  apply(state, 'create', { name: 'Cup' }, 1000);
  for (const p of state.players) apply(state, 'addPlayer', { id: p.id }, 1000);
  apply(state, 'start', {}, 1000);
  assert.throws(() => apply(state, 'removePlayer', { id: state.players[0].id }, 1000));
  assert.throws(() => apply(state, 'deletePlayer', { id: state.players[0].id }, 1000));
  apply(state, 'eliminate', { id: state.players[0].id }, 1000);
  assert.deepEqual(state.tournament.entries.map(e => [e.place, e.points]), [[2, 10], [1, 20]]);
  assert.deepEqual(state.players.map(p => p.points), [10, 20]);
  assert.equal(state.tournament.finished, true);
  assert.throws(() => apply(state, 'eliminate', { id: state.players[1].id }, 1000));
});

test('tournament participation is counted once per started tournament', () => {
  const state = initial();
  for (const name of ['Alice', 'Bob', 'Carol']) apply(state, 'register', { name });
  apply(state, 'create', { name: 'First' }, 1000);
  for (const p of state.players.slice(0, 2)) apply(state, 'addPlayer', { id: p.id }, 1000);
  apply(state, 'start', {}, 1000);
  apply(state, 'pause', {}, 1000);
  apply(state, 'start', {}, 1000);
  assert.deepEqual(state.players.map(p => p.tournaments), [1, 1, 0]);
  apply(state, 'eliminate', { id: state.players[0].id }, 1000);
  apply(state, 'create', { name: 'Second' }, 1000);
  for (const p of state.players) apply(state, 'addPlayer', { id: p.id }, 1000);
  apply(state, 'start', {}, 1000);
  assert.deepEqual(state.players.map(p => p.tournaments), [2, 2, 1]);
  assert.deepEqual(state.players.map(p => p.points), [10, 20, 0]);
});

test('legacy participation is recovered from the current tournament only', () => {
  const state = initial();
  apply(state, 'register', { name: 'Alice' });
  apply(state, 'register', { name: 'Bob' });
  apply(state, 'create', { name: 'First' }, 1000);
  for (const p of state.players) apply(state, 'addPlayer', { id: p.id }, 1000);
  apply(state, 'start', {}, 1000);
  for (const p of state.players) delete p.tournaments;
  apply(state, 'create', { name: 'Second' }, 1000);
  assert.deepEqual(state.players.map(p => p.tournaments), [1, 1]);
  for (const p of state.players) apply(state, 'addPlayer', { id: p.id }, 1000);
  apply(state, 'start', {}, 1000);
  assert.deepEqual(state.players.map(p => p.tournaments), [2, 2]);
});

test('deleting all players preserves active tournaments and clears inactive entries', () => {
  const state = initial();
  for (const name of ['Alice', 'Bob']) apply(state, 'register', { name });
  apply(state, 'create', { name: 'Cup' }, 1000);
  for (const p of state.players) apply(state, 'addPlayer', { id: p.id }, 1000);
  apply(state, 'start', {}, 1000);
  assert.throws(() => apply(state, 'deleteAllPlayers', {}, 1000));
  assert.equal(state.players.length, 2);
  apply(state, 'eliminate', { id: state.players[0].id }, 1000);
  apply(state, 'deleteAllPlayers', {}, 1000);
  assert.deepEqual(state.players, []);
  assert.deepEqual(state.tournament.entries, []);
});

test('timer progresses across levels and breaks and pauses', () => {
  const state = initial();
  apply(state, 'create', { name: 'Cup' }, 1000);
  apply(state, 'register', { name: 'A' });
  apply(state, 'register', { name: 'B' });
  apply(state, 'start', {}, 1000);
  updateClock(state.tournament, 1000 + 4 * 20 * 60 * 1000);
  assert.equal(state.tournament.break, true);
  assert.equal(state.tournament.remaining, 15 * 60);
  updateClock(state.tournament, 1000 + (4 * 20 + 15) * 60 * 1000);
  assert.equal(state.tournament.level, 5);
  assert.equal(state.tournament.break, false);
  assert.deepEqual(viewTournament(state.tournament).blinds, [500, 1000]);
  apply(state, 'pause', {}, 1000 + (4 * 20 + 15) * 60 * 1000);
  updateClock(state.tournament, 1000 + 10000000);
  assert.equal(state.tournament.remaining, 1200);
});

test('access tokens expire and require the configured password', () => {
  const password = 'example password';
  const expires = String(Date.now() + 10000);
  const token = `${expires}.${signature(expires, password)}`;
  assert.equal(authorized(token, password), true);
  assert.equal(authorized(token, 'other'), false);
  assert.equal(authorized(token, ''), false);
  const old = '1';
  assert.equal(authorized(`${old}.${signature(old, password)}`, password), false);
});

test('manual controls and staff management', () => {
  const state = initial();
  apply(state, 'create', { name: 'Cup' }, 1000);
  apply(state, 'register', { name: 'A' });
  apply(state, 'register', { name: 'B' });
  apply(state, 'start', {}, 1000);
  apply(state, 'break', {}, 1000);
  assert.equal(state.tournament.remaining, 900);
  apply(state, 'next', {}, 1000);
  assert.equal(state.tournament.level, 2);
  assert.equal(state.tournament.break, false);
  apply(state, 'register', { name: 'C' }, 1000);
  assert.equal(state.tournament.entries.length, 2);
  apply(state, 'addStaff', { name: 'Dealer', role: 'dealer' }, 1000);
  assert.throws(() => apply(state, 'addStaff', { name: 'Invalid', role: 'other' }, 1000));
  apply(state, 'deleteStaff', { id: state.staff[0].id }, 1000);
  assert.equal(state.staff.length, 0);
});
