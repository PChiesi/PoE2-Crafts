const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { parseItem, possibleMods, readReveal, matchOption, poolOf, DATA } = require('../src/mods');
const { Limiter, Trade, summary } = require('../src/trade');
const ocr = require('../src/ocr');

const fixture = (f) => path.join(__dirname, 'fixtures', f);
const amulet = fs.readFileSync(fixture('amuleto.txt'), 'utf8');

test('item com três prefixos só aceita sufixo e não repete grupo', () => {
  const item = parseItem(amulet);
  assert.equal(item.tradeCategory, 'accessory.amulet');
  assert.deepEqual(item.mods.map((m) => m.stats[0].value), [30, 90, 29, 37, 3]);
  const mods = possibleMods(item);
  assert.ok(mods.length && mods.every((m) => m.type === 'Suffix' && m.ex));
  assert.ok(mods.some((m) => m.parts[0].src === '+1 to Level of all Skills'));
});

test('recusa item já profanado, corrompido, abaixo do nível ou que não é item', () => {
  assert.throws(() => possibleMods(parseItem(amulet.replace('+37(36-40)% to Cold Resistance', '+37(36-40)% to Cold Resistance (desecrated)'))), /já tem/);
  assert.throws(() => possibleMods(parseItem(`${amulet}\n--------\nCorrupted`)), /corrompido/i);
  assert.equal(possibleMods(parseItem(amulet.replace('Item Level: 81', 'Item Level: 60'))).length, 0);
  assert.throws(() => parseItem('oi'), /Ctrl\+C/);
});

test('mod ainda não revelado define o lado', () => {
  const item = parseItem(`${amulet}{ Desecrated Suffix Modifier }\nDesecrated Suffix\n`);
  assert.equal(item.unrevealed, 'Suffix');
  assert.ok(possibleMods(item).every((m) => m.type === 'Suffix'));
});

test('todo mod exclusivo é reconhecido pelo próprio texto', () => {
  for (const e of DATA.entries.filter((x) => x.ex)) {
    const text = e.parts.map((p) => p.src.replace(/\((-?[\d.]+)-[\d.]+\)/g, '$1')).join(' ');
    const pool = poolOf(Object.keys(e.tiers)[0]);
    const { entry } = matchOption(text.toUpperCase(), pool);
    assert.deepEqual(entry.parts.map((p) => p.stat).sort(), e.parts.map((p) => p.stat).sort(), text);
  }
});

test('lê as três opções de um print real do jogo', async () => {
  const options = readReveal(await ocr.readLines(fixture('revelacao-real.png')), null);
  await ocr.stop();
  assert.deepEqual(options.map((o) => o.match.stats[0].stat), ['3398283493', '1037193709', '1940865751']);
  assert.equal(options[0].match.stats[0].value, 25);
});

test('limite: a lista deixa folga para a revelação e respeita o consumo de outros programas e as pausas', () => {
  const l = new Limiter([[5, 10]]);
  const now = 1e6;
  l.sent = [now - 100, now - 50];
  assert.ok(l.delay(0.4, now) > 0);
  assert.equal(l.delay(0.8, now), 0);
  l.update(new Headers({ 'x-rate-limit-ip': '5:10:60', 'x-rate-limit-ip-state': '4:10:0' }), now);
  assert.ok(l.delay(0.8, now) > 3000);
  l.update(new Headers({ 'x-rate-limit-ip': '5:10:60', 'x-rate-limit-ip-state': '6:10:60' }), now);
  assert.equal(l.delay(0.8, now), 60000);
});

test('mod com muitos anúncios lê dentro dos 50 que o site devolve', async () => {
  const reply = (body) => ({ ok: true, status: 200, headers: new Headers(), json: async () => body });
  const ids = Array.from({ length: 50 }, (_, i) => `i${i}`);
  let asked;
  const fetch = async (url) => {
    if (url.includes('poe.ninja')) return reply({ lines: [{ id: 'exalted', primaryValue: 1 }] });
    if (url.includes('/search/')) return reply({ id: 'q', total: 2000, result: ids });
    asked = url;
    return reply({ result: [{ listing: { price: { amount: 7, currency: 'exalted' }, account: { name: 'x' } } }] });
  };
  const item = parseItem(amulet);
  const { price } = await new Trade({ fetch, league: 'L' }).modPrice(item, possibleMods(item)[0]);
  assert.equal(price, 7);
  assert.match(asked, /fetch\/i40,.*i49\?/);
  assert.deepEqual(matchOption('+1 TO LEVEL OF ALL SKILLS', poolOf(item.profile)).label, ['+1 to Level of all Skills']);
});

test('preço ignora isca e compara as opções com o mesmo item', async () => {
  assert.equal(summary([1, 100, 110, 120], 4).low, 100);
  const queries = [];
  const reply = (body) => ({ ok: true, status: 200, headers: new Headers(), json: async () => body });
  const fetch = async (url, o) => {
    if (url.includes('poe.ninja')) return reply({ lines: [{ id: 'exalted', primaryValue: 0.01 }, { id: 'divine', primaryValue: 1 }] });
    if (url.includes('/search/')) { queries.push(JSON.parse(o.body).query); return reply({ id: `q${queries.length}`, total: 50, result: ['a', 'b'] }); }
    return reply({ result: [{ listing: { price: { amount: 2, currency: 'divine' }, account: { name: 'x' } } }] });
  };
  const item = parseItem(amulet);
  const entry = possibleMods(item)[0];
  const out = [];
  await new Trade({ fetch, league: 'L' }).compare(item, [{ match: { entry, stats: [{ stat: entry.parts[0].stat, value: 10 }] } }], (i, p) => out.push([i, p.price]));
  assert.deepEqual(out.map(([i, p]) => [i, Math.round(p)]), [[0, 200], ['base', 200]]);
  assert.equal(queries[0].status.option, 'securable');
  assert.equal(queries[0].stats[0].value.min, 4);
  assert.equal(queries[0].stats[1].filters[0].value.min, 9);
});
