const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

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

test('homepage reserves a centered logo space and offers all three languages', () => {
  assert.ok(page.includes('<div class="logo-placeholder" aria-hidden="true"></div>'));
  assert.ok(page.includes("['hy', 'Հայերեն'], ['ru', 'Русский'], ['en', 'English']"));
  assert.match(page, /width:min\(88vw,640px\);height:clamp\(120px,24vw,210px\)/);
});

test('public homepage does not mention the federation', () => {
  assert.doesNotMatch(page, /federation/i);
});
