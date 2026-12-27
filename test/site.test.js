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
  assert.ok(page.includes('--ink:#04120d;--gold:#f3d27a'));
  assert.ok(page.includes('background:radial-gradient(ellipse at 50% 12%,#0a2a1e 0%,#04120d 68%) fixed'));
  assert.ok(!page.includes('url("trip-suits.svg") repeat'));
  assert.ok(page.includes('width:min(100%,180px)'));
  assert.ok(page.includes('object-fit:contain;object-position:center'));
  assert.ok(page.includes('background:#071a12'));
  assert.ok(page.includes('<h2 class="event-title">TRIP OPEN CUP</h2>'));
  assert.ok(page.includes('<h2 class="event-title">TRIP DAILY</h2>'));
  assert.ok(page.includes('linear-gradient(110deg,#f3d27a,#b8862f 52%,#f3d27a)'));
  assert.ok(page.includes('align-self:stretch;width:100%;padding:12px 6px;font-size:clamp(10px,2.8vw,14px);letter-spacing:.02em'));
  assert.ok(page.includes('white-space:nowrap'));
  assert.match(page, /\.brand-mark\{width:44px;height:44px/);
  assert.match(page, /\.footer-brand \.brand-mark\{width:44px;height:44px\}/);
  assert.ok(page.includes("[['hy', 'ՀՅ'], ['ru', 'RU'], ['en', 'EN']]"));
  assert.match(page, /grid-template-columns:repeat\(3,minmax\(0,1fr\)\);max-width:640px/);
  const logo = readFileSync(new URL('../trip-logo.png', `file://${__filename}`));
  assert.equal(logo.toString('ascii', 12, 16), 'IHDR');
  assert.equal(logo.readUInt32BE(16), 515);
  assert.equal(logo.readUInt32BE(20), 590);
  assert.equal(logo[25], 6, 'Logo should use transparency instead of a solid background');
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

  for (const [language, address, registration, levelNotice, opening, when, date, ratingNote] of [
    ['hy', 'Երևան, Վարդանանց 15/5', 'Գրանցվել մրցաշարին', 'Ուշ գրանցում՝ առաջին 4 մակարդակի ընթացքում', 'Բացումը', 'Երբ', '20 հունվարի 2027', 'Աղյուսակը կլրացվի առաջին մրցաշարից հետո՝ 20 հունվարի 2027։'],
    ['ru', 'Еревան, Вардананц 15/5', 'Зарегистрироваться на турнир', 'Поздняя регистрация — в течение первых 4 уровней', 'Открытие', 'Когда', '20 января 2027', 'Таблица будет заполнена после первого турнира — 20 января 2027.'],
    ['en', 'Yerevan, Vardanants 15/5', 'Register for the tournament', 'Late registration during the first 4 levels', 'Opening', 'When', 'January 20, 2027', 'The table will be filled in after the first tournament — January 20, 2027.']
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
    assert.ok(app.innerHTML.includes(`<dt class="kicker">${opening}</dt><dd>${date}</dd>`));
    assert.ok(app.innerHTML.includes(`<dt class="kicker">${when}</dt><dd>${date}</dd>`));
    assert.ok(app.innerHTML.includes(`<p class="rating-note">${ratingNote}</p>`));
    assert.doesNotMatch(app.innerHTML, /դեկտեմբեր 2026|декабрь 2026|december 2026/i);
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
