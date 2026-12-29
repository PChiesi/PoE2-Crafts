// Lista de mods, leitura do item copiado e leitura das três opções da revelação.
const fs = require('fs');
const path = require('path');

const load = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', f), 'utf8'));
const DATA = load('mods.json');
const BASES = load('base_profiles.json').profiles;

// Joia única com quatro mods Desecrated (dois de cada lado) e uma lista só dela.
const HEART = 'Heart of the Well';
const heart = load('heart.json');
DATA.entries.push(...heart.entries);
DATA.trade = { ...heart.trade, ...DATA.trade };
DATA.profiles.heart = 'jewel';

const TRADE_CATEGORY = {
  amulet: 'accessory.amulet', belt: 'accessory.belt', ring: 'accessory.ring',
  body_armour: 'armour.chest', boots: 'armour.boots', gloves: 'armour.gloves', helmet: 'armour.helmet',
  quiver: 'armour.quiver', focus: 'armour.focus', shield: 'armour.shield',
  bow: 'weapon.bow', claw: 'weapon.claw', crossbow: 'weapon.crossbow', dagger: 'weapon.dagger',
  flail: 'weapon.flail', sceptre: 'weapon.sceptre', spear: 'weapon.spear', staff: 'weapon.staff',
  quarterstaff: 'weapon.warstaff', talisman: 'weapon.talisman', trap: 'weapon.trap', wand: 'weapon.wand',
  one_hand_axe: 'weapon.oneaxe', one_hand_mace: 'weapon.onemace', one_hand_sword: 'weapon.onesword',
  two_hand_axe: 'weapon.twoaxe', two_hand_mace: 'weapon.twomace', two_hand_sword: 'weapon.twosword',
  jewel: 'jewel',
};

// Só letras e "#": some com acento, espaço e pontuação, que o OCR erra.
const skeleton = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/\d+(?:[.,]\d+)*/g, '#').replace(/[^a-z#]/g, '');
const numbers = (s) => (s.match(/\d+(?:[.,]\d{3})*(?:\.\d+)?/g) || []).map((n) => Number(n.replace(/,/g, '')));
const average = (a) => a.reduce((x, y) => x + y, 0) / a.length;

function similarity(a, b) {
  const max = Math.max(a.length, b.length);
  if (!max) return 0;
  if (a === b) return 1;
  if (Math.min(a.length, b.length) / max < 0.8) return 0;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    }
    row = next;
  }
  return 1 - row[b.length] / max;
}

for (const e of DATA.entries) {
  for (const p of e.parts) {
    p.skel = skeleton(p.src.replace(/\([^)]*\)/g, '1'));
    p.ranges ??= [];
    // No modelo, "#" é o valor sorteado; número escrito ("within 2m") é fixo.
    p.vars = (p.text.match(/#|\d+(?:\.\d+)?/g) || []).map((t) => t === '#');
  }
}

// Separa os números lidos entre as partes do mod e descarta os fixos.
function valuesOf(parts, found) {
  let i = 0;
  return parts.map((p) => found.slice(i, i += p.vars.length).filter((_, k) => p.vars[k]));
}

const poolOf = (profile) => DATA.entries.filter((e) => profile in e.tiers);

function findBase(name) {
  if (BASES[name]) return name;
  // Item mágico traz afixos em volta do nome da base.
  return Object.keys(BASES).filter((b) => name.includes(b)).sort((a, b) => b.length - a.length)[0];
}

// "25(23-25)% ... (desecrated)" vira "25% ..."
const cleanLine = (line) => line.replace(/\s*\((desecrated|fractured|crafted|rune|enchant|implicit)\)/g, '').replace(/(\d)\([^)]*\)/g, '$1');

function parseItem(raw) {
  const text = raw.replace(/\r/g, '').trim();
  if (/^(Classe do Item|Clase de objeto|Classe d'objet|Gegenstandsklasse)/.test(text)) throw new Error('O overlay só lê itens com o jogo em inglês.');
  if (!text.startsWith('Item Class: ')) throw new Error('Nenhum item copiado. Pare o mouse no item, aperte Ctrl+C e tente de novo.');
  const blocks = text.split(/\n-{4,}\n/).map((b) => b.split('\n'));
  const head = blocks[0];
  const rarity = (head.find((l) => l.startsWith('Rarity: ')) || '').slice(8);
  const names = head.slice(head.findIndex((l) => l.startsWith('Rarity: ')) + 1);
  const base = findBase(names[names.length - 1] || '');
  if (!base) throw new Error('Este tipo de item não recebe Desecrated.');
  const unique = names[0] === HEART ? HEART : null;
  const profile = unique ? 'heart' : BASES[base];
  const item = {
    name: names[0], base, profile, rarity, unique,
    category: DATA.profiles[profile],
    ilvl: Number((text.match(/Item Level: (\d+)/) || [])[1] || 0),
    corrupted: /^(Corrupted|Mirrored)$/m.test(text),
    mods: [], desecrated: false, unrevealed: null,
  };
  item.tradeCategory = TRADE_CATEGORY[item.category];

  const pool = poolOf(profile);
  if (unique) {
    // Os mods ainda não revelados não casam com nada da lista e ficam de fora.
    for (const line of blocks.slice(1).flat()) {
      const { entry, stats } = (/[a-z]/i.test(line) && matchOption(cleanLine(line), pool)) || {};
      if (entry) item.mods.push({ type: entry.type, lines: [line], stats, group: entry.group });
    }
    return item;
  }
  let current = null;
  for (const line of blocks.slice(1).flat()) {
    const header = line.match(/^\{ (.*?)(?:Modifier|\})(.*)$/);
    if (header) {
      const type = /Prefix/.test(header[1]) ? 'Prefix' : /Suffix/.test(header[1]) ? 'Suffix' : null;
      current = type && { type, lines: [], stats: [], desecrated: /Desecrated/.test(header[1]) };
      if (current) item.mods.push(current);
      continue;
    }
    if (/^-{4,}$/.test(line) || !line.trim()) { current = null; continue; }
    const hidden = line.match(/^(?:Desecrated|Unrevealed(?: Desecrated)?) (Prefix|Suffix)/i);
    if (hidden || /^Unrevealed/i.test(line)) {
      item.unrevealed = hidden ? hidden[1] : (current && current.type) || 'Unknown';
      if (current) current.hidden = true; else item.mods.push({ type: hidden ? hidden[1] : null, lines: [line], stats: [], hidden: true });
      continue;
    }
    if (/\(desecrated\)/.test(line)) { item.desecrated = true; if (current) current.desecrated = true; }
    if (current) current.lines.push(line);
  }
  for (const mod of item.mods) {
    if (mod.desecrated && !mod.lines.length && !mod.hidden) { mod.hidden = true; item.unrevealed ??= mod.type; }
    if (mod.desecrated && !mod.hidden) item.desecrated = true;
    for (const line of mod.lines) {
      const clean = cleanLine(line);
      const skel = skeleton(clean);
      const owner = pool.find((e) => e.type === mod.type && e.parts.some((p) => p.skel === skel));
      if (!owner) continue;
      mod.group = mod.group || owner.group;
      const part = owner.parts.find((p) => p.skel === skel);
      const [rolled] = valuesOf([part], numbers(clean));
      mod.stats.push({ stat: part.stat, value: rolled.length ? average(rolled) : null, dec: part.dec });
    }
  }
  return item;
}

// Quais lados (prefixo/sufixo) o osso ainda pode preencher.
function openSides(item) {
  if (item.unrevealed === 'Prefix' || item.unrevealed === 'Suffix') return [item.unrevealed];
  const max = item.category === 'jewel' ? 2 : 3;
  const count = (t) => item.mods.filter((m) => m.type === t && !m.hidden).length;
  const p = count('Prefix'); const s = count('Suffix');
  // Com tudo cheio, o osso troca um mod sorteado, então os dois lados valem.
  if (p >= max && s >= max) return ['Prefix', 'Suffix'];
  return [p < max && 'Prefix', s < max && 'Suffix'].filter(Boolean);
}

function possibleMods(item) {
  if (item.unique) {
    const taken = new Set(item.mods.map((m) => m.group));
    const open = (type) => item.mods.filter((m) => m.type === type).length < 2;
    return poolOf(item.profile).filter((e) => open(e.type) && !taken.has(e.group));
  }
  if (item.rarity !== 'Rare') throw new Error('O osso só funciona em item raro.');
  if (item.corrupted) throw new Error('Item corrompido ou espelhado não recebe Desecrated.');
  if (item.desecrated) throw new Error('Este item já tem um mod Desecrated.');
  const sides = openSides(item);
  const taken = new Set(item.mods.map((m) => m.group).filter(Boolean));
  return poolOf(item.profile).filter((e) => e.ex && sides.includes(e.type) && e.lvl <= (item.ilvl || 100) && !taken.has(e.group));
}

const permutations = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => permutations([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r])));

function matchOption(text, pool) {
  const skel = skeleton(text);
  const found = numbers(text);
  let best = null;
  for (const e of pool) {
    let score = 0; let order = e.parts;
    for (const o of permutations(e.parts)) {
      const s = similarity(skel, o.map((p) => p.skel).join(''));
      if (s > score) { score = s; order = o; }
    }
    if (score < 0.82) continue;
    // Entre os tiers do mesmo mod, vence o de faixa mais próxima do valor lido.
    const ranges = order.flatMap((p) => p.ranges);
    const values = valuesOf(order, found).flat();
    const miss = ranges.reduce((sum, [lo, hi], i) => {
      const v = values[i];
      if (v === undefined) return sum + 1;
      const [a, b] = [Math.min(Math.abs(lo), Math.abs(hi)), Math.max(Math.abs(lo), Math.abs(hi))];
      return sum + (v < a ? (a - v) / a : v > b ? (v - b) / b : 0);
    }, 0);
    if (!best || score > best.score + 0.001 || (Math.abs(score - best.score) <= 0.001 && miss < best.miss)) best = { entry: e, score, miss, order };
  }
  if (!best) return null;
  const rolled = valuesOf(best.order, found);
  const stats = best.order.map((p, i) => ({ stat: p.stat, value: rolled[i].length ? average(rolled[i]) : null, dec: p.dec }));
  // Texto do mod com os valores lidos, porque o jogo mostra a revelação toda em maiúsculas.
  const label = best.order.map((p, i) => { const v = [...rolled[i]]; return (p.src.startsWith('+') && !p.text.startsWith('+') ? '+' : '') + p.text.replace(/#/g, () => v.shift() ?? '#'); });
  return { entry: best.entry, score: best.score, stats, label };
}

// Recebe as linhas do OCR ({text,x,y,w,h}) e devolve as opções de cima para baixo.
// O título da janela sai ilegível no OCR, então a janela é achada pela forma:
// até três blocos de mods, centralizados na mesma coluna e com espaço entre eles.
function readReveal(lines, profile) {
  const words = lines.filter((l) => skeleton(l.text).replace(/#/g, '').length >= 4).sort((a, b) => a.y - b.y);
  const mid = (l) => l.x + l.w / 2;
  const find = (pool) => {
    const cache = new Map();
    const match = (text) => cache.get(text) ?? cache.set(text, matchOption(text, pool) || false).get(text);
    let best = [];
    for (const seed of words) {
      const groups = [];
      for (const l of words.filter((w) => Math.abs(mid(w) - mid(seed)) < seed.h * 1.5)) {
        const last = groups[groups.length - 1];
        const prev = last && last[last.length - 1];
        if (prev && l.y + l.h / 2 - (prev.y + prev.h / 2) < 1.9 * Math.max(prev.h, l.h)) last.push(l); else groups.push([l]);
      }
      const options = groups.filter((g) => g.length <= 3)
        .map((g) => ({ text: g.map((l) => l.text).join(' '), y: g[0].y })).map((o) => ({ ...o, match: match(o.text) }))
        .filter((o) => o.match);
      if (options.length > best.length && options.length <= 3) best = options;
    }
    return best;
  };
  const options = find(profile ? poolOf(profile) : DATA.entries);
  if (options.length >= 2) return options;
  if (profile && find(DATA.entries).length >= 2) throw new Error('As opções na tela não são do último item copiado. Copie o item certo e tente de novo.');
  throw new Error('Não achei as três opções na tela. Deixe a janela do Well of Souls aberta, sem nada na frente, e tente de novo.');
}

module.exports = { DATA, parseItem, possibleMods, openSides, readReveal, matchOption, poolOf, skeleton };
