const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

const page = readFileSync(new URL('../index.html', `file://${__filename}`), 'utf8');

test('public homepage contains the Netlify Armenian content and registration links', () => {
  for (const text of [
    '«ԹՐԻՓ» սպորտային պոկերի ինտելեկտուալ ակումբ ՍՊԸ',
    'Առաջին քայլը մրցաշարային պոկերում՝ ընկերական մթնոլորտում։',
    'TRIP OPEN CLUB',
    'Բացման մրցաշարի գրանցումը Երևանում արդեն մեկնարկել է։',
    'Մրցաշարերի մրցակցային համակարգ',
    'Կազմակերպչական գործընթաց',
    'Դուք վճարում եք միայն կազմակերպչական վճար՝ միջոցառման, դիլերի, գույքի և վարկանիշի համար։',
    'Աշխարհի ամենահայտնի մրցաշարային պոկերը՝ առանց խաղադրույքի սահմանափակման։',
    'Սեզոնի վարկանիշային աղյուսակ',
    'Ուշ գրանցում՝ առաջին 4 մակարդակի ընթացքում',
    'Մուտք դեպի Ակումբ',
    '18+ · Խաղ վարկանիշային միավորներով՝ առանց դրամական շահման'
  ]) assert.ok(page.includes(text), `Missing supplied page text: ${text}`);

  assert.ok(page.includes('href="https://app.pokertrip.am"'));
  assert.ok(page.includes('href="tel:+37495799284"'));
  assert.ok(page.includes('href="mailto:pokerclubtrip@gmail.com"'));
});

test('homepage matches the Netlify brand, trophy hero, and language selectors', () => {
  assert.ok(page.includes('<span class="brand-name"><span class="brand-poker">Poker</span><span class="brand-trip">Trip</span></span>'));
  assert.ok(page.includes('<img src="trip-cup.svg" alt="" aria-hidden="true"><span class="brand-poker">Poker</span><span class="brand-trip">Trip</span></h1>'));
  assert.ok(page.includes('<p class="hero-company">${w.company}</p>'));
  assert.ok(page.includes('<img src="trip-logo.png"'));
  assert.ok(page.includes('background:url("trip-logo.png") center/contain no-repeat'));
  assert.ok(page.includes('background:linear-gradient(145deg,#11764f,#063c2c)'));
  assert.ok(page.includes('--ink:#0a2e22'));
  assert.ok(page.includes('<h2 class="event-title">TRIP OPEN CUP</h2>'));
  assert.ok(page.includes('<h2 class="event-title">TRIP DAILY</h2>'));
  assert.ok(page.includes('background:linear-gradient(110deg,#f3dfa5,#c79a43 52%,#f3dfa5)'));
  assert.ok(page.includes('background:#061b15;color:var(--gold);border:1px solid var(--gold)'));
  assert.match(page, /hero-image\{grid-row:1;width:min\(100%,380px\);margin:0 auto\}/);
  assert.ok(page.includes("[['hy', 'ՀՅ'], ['ru', 'RU'], ['en', 'EN']]"));
  assert.ok(page.includes('background:var(--ink) url("trip-suits.svg") repeat'));
  assert.match(page, /grid-template-columns:repeat\(3,1fr\);max-width:640px/);
  assert.ok(readFileSync(new URL('../trip-logo.png', `file://${__filename}`)).length > 0);
  assert.ok(readFileSync(new URL('../trip-cup.svg', `file://${__filename}`)).length > 0);
  assert.ok(readFileSync(new URL('../trip-suits.svg', `file://${__filename}`)).length > 0);
  assert.match(readFileSync(new URL('../netlify.toml', `file://${__filename}`), 'utf8'), /cp index\.html grafik\.html trip-logo\.png trip-cup\.svg trip-suits\.svg dist\//);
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

  for (const [language, address, registration, levelNotice] of [
    ['hy', 'Երևան, Վարդանանց 15/5', 'Գրանցվել մրցաշարին', 'Ուշ գրանցում՝ առաջին 4 մակարդակի ընթացքում'],
    ['ru', 'Еревան, Вардананц 15/5', 'Зарегистрироваться на турнир', 'Поздняя регистрация — в течение первых 4 уровней'],
    ['en', 'Yerevan, Vardanants 15/5', 'Register for the tournament', 'Late registration during the first 4 levels']
  ]) {
    handlers.click({ target: { closest: () => ({ dataset: { language } }) } });
    assert.equal(document.documentElement.lang, language);
    assert.equal(storage['trip-language'], language);
    assert.match(app.innerHTML, /<h1><img src="trip-cup\.svg" alt="" aria-hidden="true"><span class="brand-poker">Poker<\/span><span class="brand-trip">Trip<\/span><\/h1>/);
    assert.ok(app.innerHTML.includes(`<p class="hero-company">${['«ԹՐԻՓ» սպորտային պոկերի ինտելեկտուալ ակումբ ՍՊԸ', 'ООО «ТРИП» — интеллектуальный клуб спортивного покера', '“TRIP” Intellectual Sport Poker Club LLC'][['hy', 'ru', 'en'].indexOf(language)]}</p>`));
    assert.ok(app.innerHTML.includes('<dt class="kicker">Բացումը</dt>') || language !== 'hy');
    assert.ok(address.endsWith('15/5') && app.innerHTML.includes('15/5'));
    assert.ok(app.innerHTML.includes(registration));
    assert.ok(app.innerHTML.includes('TRIP OPEN CLUB'));
    assert.ok(app.innerHTML.includes(levelNotice));
    assert.ok(app.innerHTML.includes('>4</strong>'));
    for (const section of ['system', 'games', 'rules', 'rating', 'structure']) {
      assert.ok(app.innerHTML.includes(`href="#${section}"`));
    }
    assert.match(app.innerHTML, /href="https:\/\/app\.pokertrip\.am"/);
    assert.doesNotMatch(app.innerHTML, /href="\/(?:td|tv|admin)"/i);
    assert.ok(app.innerHTML.includes(['Մրցաշարերի մրցակցային համակարգ', 'Соревновательная система турниров', 'Competitive tournament system'][['hy', 'ru', 'en'].indexOf(language)]));
  }
});

test('homepage contains no login or staff application views', () => {
  assert.doesNotMatch(page, /function (?:login|renderTV)\s*\(/);
  assert.doesNotMatch(page, /href="\/(?:td|tv|admin)"/i);
  assert.doesNotMatch(page, /data-form="login"/);
});
