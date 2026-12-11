const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

const page = readFileSync(new URL('../index.html', `file://${__filename}`), 'utf8');

test('public homepage contains the supplied Armenian TRIP content and registration link', () => {
  for (const text of [
    'ԹՐԻՓ» սպորտային պոկերի ինտելեկտուալ ակումբ ՍՊԸ',
    'Առաջին քայլը մրցաշարային պոկերում՝ ընկերական մթնոլորտում։',
    'TRIP OPEN CLUB',
    'Մրցաշարերի մրցակցային համակարգ',
    'Կազմակերպչական գործընթաց',
    'Դուք վճարում եք միայն կազմակերպչական վճար՝ միջոցառման, դիլերի, գույքի և վարկանիշի համար։',
    'No Limit Texas Hold’em - Աշխարհի ամենահայտնի մրցաշարային պոկերը՝ առանց խաղադրույքի սահմանափակման։',
    'Սեզոնի վարկանիշային աղյուսակ',
    'Մուտք դեպի Ակումբ',
    '18+ · Խաղ վարկանիշային միավորներով՝ առանց դրամական շահման'
  ]) assert.ok(page.includes(text), `Missing supplied page text: ${text}`);

  assert.ok(page.includes('href="https://app.pokertrip.am"'));
  assert.ok(page.includes('href="tel:+37495799284"'));
  assert.ok(page.includes('href="mailto:pokerclubtrip@gmail.com"'));
});

test('homepage displays the centered logo and offers all three languages', () => {
  assert.ok(page.includes('<img class="logo" src="trip-logo.png" alt="TRIP">'));
  assert.doesNotMatch(page, /src="\/trip-logo\.png"/);
  assert.ok(page.includes("['hy', 'Հայերեն'], ['ru', 'Русский'], ['en', 'English']"));
  assert.match(page, /width:min\(55vw,200px\);height:auto;object-fit:contain;margin:0 auto/);
  assert.ok(readFileSync(new URL('../trip-logo.png', `file://${__filename}`)).length > 0);
  assert.match(readFileSync(new URL('../netlify.toml', `file://${__filename}`), 'utf8'), /cp index\.html grafik\.html trip-logo\.png dist\//);
});

test('public homepage does not mention the federation', () => {
  assert.doesNotMatch(page, /federation/i);
});

test('homepage renders its content and registration in each language', () => {
  const handlers = {};
  const storage = {};
  const app = {
    innerHTML: '',
    addEventListener: (event, handler) => { handlers[event] = handler; },
    querySelector: () => ({ focus() {} })
  };
  const document = {
    querySelector: () => app,
    documentElement: {},
    body: { classList: { add() {} } }
  };
  const localStorage = {
    getItem: key => storage[key],
    setItem: (key, value) => { storage[key] = value; }
  };
  vm.runInNewContext(page.match(/<script>([\s\S]*?)<\/script>/i)[1], { document, localStorage });

  for (const [language, address, registration] of [
    ['hy', 'Երևան, Վարդանանց 15/2', 'Գրանցվել մրցաշարին'],
    ['ru', 'Ереван, Вардананц 15/2', 'Зарегистрироваться на турнир'],
    ['en', '15/2 Vardanants, Yerevan', 'Register for the tournament']
  ]) {
    handlers.click({ target: { closest: () => ({ dataset: { language } }) } });
    assert.equal(document.documentElement.lang, language);
    assert.equal(storage['trip-language'], language);
    assert.match(app.innerHTML, /<h1>TRIP OPEN CUP<\/h1>/);
    assert.ok(app.innerHTML.includes(address));
    assert.ok(app.innerHTML.includes(registration));
    assert.match(app.innerHTML, /href="https:\/\/app\.pokertrip\.am"/);
    assert.doesNotMatch(app.innerHTML, /href="\/(?:td|tv|admin)"/i);
  }
});

test('homepage contains no login or staff application views', () => {
  assert.doesNotMatch(page, /function (?:login|renderTV)\s*\(/);
  assert.doesNotMatch(page, /href="\/(?:td|tv|admin)"/i);
  assert.doesNotMatch(page, /data-form="login"/);
});
