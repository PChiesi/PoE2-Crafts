const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { parseItem, possibleMods, readReveal, poolOf } = require('../src/mods');
const { Trade } = require('../src/trade');
const ocr = require('../src/ocr');

const HEART = `Item Class: Jewels
Rarity: Unique
Heart of the Well
Diamond
--------
Limited to: 1
--------
Item Level: 82
--------
{ Desecrated Prefix Modifier }
Gain 13(9-15)% of Damage as Extra Lightning Damage (desecrated)
{ Desecrated Suffix Modifier }
Desecrated Suffix
--------
Countless souls scream in agonising harmony,
forever sinking under the weight of the newly dead.
--------
Place into an allocated Jewel Socket on the Passive Skill Tree. Right click to remove from the Socket.
--------
Take this item to the Well of Souls to reveal the Desecrated Modifier`;

test('Heart of the Well: usa a lista dela e guarda só os mods revelados', () => {
  const item = parseItem(HEART);
  assert.equal(poolOf('heart').length, 68);
  assert.deepEqual(item.mods.map((m) => [m.type, m.stats[0].value]), [['Prefix', 13]]);
  const mods = possibleMods(item);
  assert.equal(mods.length, 67);
  const full = parseItem(HEART.replace('Desecrated Suffix\n', '+1% to Maximum Fire Resistance\n+1% to Maximum Cold Resistance\n40% increased Ice Crystal Life\n'));
  assert.equal(possibleMods(full).length, 0);
});

test('Heart of the Well: lê o print do jogo com a dica do item por cima', async () => {
  const lines = await ocr.readLines(path.join(__dirname, 'fixtures', 'revelacao-heart.png'));
  await ocr.stop();
  const options = readReveal(lines, 'heart');
  assert.deepEqual(options.map((o) => o.match.label[0]), [
    '59% increased Energy Shield from Equipped Body Armour',
    '15% increased Damage while your Companion is in your Presence',
    '45% increased Evasion Rating from Equipped Body Armour',
  ]);
});

test('Heart of the Well: busca a joia pelo nome', async () => {
  const queries = [];
  const reply = (body) => ({ ok: true, status: 200, headers: new Headers(), json: async () => body });
  const fetch = async (url, o) => {
    if (url.includes('poe.ninja')) return reply({ lines: [{ id: 'exalted', primaryValue: 1 }] });
    if (url.includes('/search/')) { queries.push(JSON.parse(o.body).query); return reply({ id: 'q', total: 50, result: ['a'] }); }
    return reply({ result: [] });
  };
  const item = parseItem(HEART);
  const entry = possibleMods(item)[0];
  await new Trade({ fetch, league: 'L' }).compare(item, [{ match: { entry, stats: [{ stat: entry.parts[0].stat, value: 10 }] } }], () => {});
  assert.equal(queries[0].name, 'Heart of the Well');
  assert.equal(queries[0].type, 'Diamond');
  assert.equal(queries[0].filters, undefined);
  for (const q of queries) {
    assert.deepEqual(q.stats.at(-1), { type: 'not', filters: [{ id: 'pseudo.pseudo_number_of_crafted_mods', value: { min: 1 } }] });
    // Resistência vinda de runa (rune.* ou pseudo.*) não pode contar.
    assert.ok(q.stats.slice(0, -1).flatMap((g) => g.filters).every((f) => /^(explicit|fractured|desecrated|crafted)\./.test(f.id)));
  }
});
