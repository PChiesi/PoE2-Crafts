// Consultas ao trade oficial, sem login, e cálculo de preço.
const { DATA } = require('./mods');

const API = 'https://www.pathofexile.com/api/trade2';
// O site corta a busca em 10 mil itens antes de ordenar, então os mais baratos podem ficar de fora.
const CAP = 10000;
const DAY = 24 * 3600e3;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// O limite do site é por IP, dividido com o Exiled Exchange 2 e o navegador, então nunca usamos tudo.
// A lista de mods para em 40% para sobrar consulta para a revelação, que é quando há pressa.
const SHARE = { list: 0.4, reveal: 0.8 };
class Limiter {
  constructor(rules) { this.rules = rules; this.sent = []; this.others = []; this.blockedUntil = 0; this.queue = Promise.resolve(); }

  // Quanto esperar até a próxima consulta caber em todas as janelas do limite.
  delay(share, now = Date.now()) {
    let wait = Math.max(0, this.blockedUntil - now);
    this.rules.forEach(([max, seconds], i) => {
      const span = (seconds + 1) * 1000;
      const allowed = Math.max(1, Math.floor(max * share));
      const other = this.others[i];
      // O site informa quantas consultas são de outros programas, não quando: supõe que vencem aos poucos.
      const used = (t) => this.sent.filter((x) => x > t - span).length + (other ? other.count * Math.max(0, 1 - (t - other.at) / span) : 0);
      while (wait < span && used(now + wait) > allowed - 1) wait += Math.max(100, span / 100);
    });
    return wait;
  }

  // Uma consulta por vez, na ordem em que foram pedidas.
  take(isCancelled, share, onWait) {
    const turn = this.queue.then(async () => {
      for (let ms = this.delay(share); ms > 0; ms = this.delay(share)) {
        if (isCancelled()) return;
        if (ms > 3000) onWait(Math.ceil(ms / 1000));
        await sleep(Math.min(ms, 500));
      }
      if (!isCancelled()) this.sent.push(Date.now());
    });
    this.queue = turn;
    return turn;
  }

  update(headers, now = Date.now()) {
    const limits = headers.get('x-rate-limit-ip'); const state = headers.get('x-rate-limit-ip-state');
    if (limits && state) {
      this.rules = limits.split(',').map((r) => r.split(':').map(Number));
      this.others = state.split(',').map((r, i) => {
        const [count, , penalty] = r.split(':').map(Number);
        if (penalty) this.blockedUntil = Math.max(this.blockedUntil, now + penalty * 1000);
        const mine = this.sent.filter((t) => t > now - this.rules[i][1] * 1000).length;
        return { count: Math.max(0, count - mine), at: now };
      });
    }
    const retry = Number(headers.get('retry-after'));
    if (retry) this.blockedUntil = Math.max(this.blockedUntil, now + retry * 1000);
    this.sent = this.sent.filter((t) => t > now - 6 * 3600e3);
  }
}

class Cancelled extends Error {}

class Trade {
  constructor({ fetch, league, cache = {}, save = () => {}, onWait = () => {} }) {
    Object.assign(this, { fetch, league, cache, save, onWait });
    this.share = SHARE.list;
    this.searchLimit = new Limiter([[5, 10], [15, 60], [30, 300]]);
    this.fetchLimit = new Limiter([[12, 4], [16, 12], [50, 300]]);
  }

  async request(limiter, url, options, isCancelled) {
    await limiter.take(isCancelled, this.share, this.onWait);
    if (isCancelled()) throw new Cancelled();
    const res = await this.fetch(url, options);
    limiter.update(res.headers);
    if (res.status === 429) throw new Error(`O trade pediu uma pausa. Tente de novo em ${Math.ceil(limiter.delay(1) / 1000)} segundos.`);
    const body = await res.json().catch(() => null);
    if (!res.ok || !body || body.error) throw new Error(`O trade recusou a consulta (${res.status}${body && body.error ? `: ${body.error.message}` : ''}).`);
    return body;
  }

  search(query, isCancelled) {
    return this.request(this.searchLimit, `${API}/search/poe2/${encodeURIComponent(this.league)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, sort: { price: 'asc' } }),
    }, isCancelled);
  }

  // Preços em Exalted de até 10 anúncios, um por vendedor.
  async prices(found, from, isCancelled) {
    const ids = found.result.slice(from, from + 10);
    if (!ids.length) return [];
    const { result } = await this.request(this.fetchLimit, `${API}/fetch/${ids.join(',')}?query=${found.id}`, { headers: { Accept: 'application/json' } }, isCancelled);
    const rates = await this.rates();
    const bySeller = new Map();
    for (const { listing } of result.filter(Boolean)) {
      const rate = listing.price && rates[listing.price.currency];
      if (rate && !bySeller.has(listing.account.name)) bySeller.set(listing.account.name, listing.price.amount * rate);
    }
    return [...bySeller.values()].sort((a, b) => a - b);
  }

  async rates() {
    if (this.rateCache && this.rateCache.at > Date.now() - 3600e3) return this.rateCache.values;
    const res = await this.fetch(`https://poe.ninja/poe2/api/economy/exchange/current/overview?league=${encodeURIComponent(this.league)}&type=Currency`);
    if (!res.ok) throw new Error('O poe.ninja não respondeu, e sem ele não dá para converter as moedas.');
    const { lines } = await res.json();
    const exalted = lines.find((l) => l.id === 'exalted');
    if (!exalted) throw new Error('O poe.ninja não trouxe a cotação do Exalted.');
    const values = Object.fromEntries(lines.map((l) => [l.id, l.primaryValue / exalted.primaryValue]));
    this.rateCache = { at: Date.now(), values };
    return values;
  }

  // Etapa 1: por quanto começam a ser anunciados os itens deste tipo com o mod.
  async modPrice(item, entry, isCancelled = () => false) {
    this.share = SHARE.list;
    const key = `${this.league}|${item.tradeCategory}|${entry.id}|sem craftado`;
    const hit = this.cache[key];
    if (hit && hit.at > Date.now() - DAY) return hit;
    const found = await this.search(query(item, entry.parts.map((p) => statGroup(p.stat, true))), isCancelled);
    // shortcut: o site só devolve os 50 mais baratos; com mais de 400 anúncios o ponto fica abaixo dos 10%.
    const from = Math.max(0, Math.min(found.result.length - 10, Math.floor(found.total * 0.1)));
    const prices = await this.prices(found, from, isCancelled);
    const value = { at: Date.now(), total: found.total, price: prices.length ? median(prices) : null };
    this.cache[key] = value;
    this.save(this.cache);
    return value;
  }

  // Etapa 2: o seu item sem o mod, e com cada uma das opções.
  async compare(item, options, onResult, isCancelled = () => false) {
    this.share = SHARE.reveal;
    const own = item.mods.flatMap((m) => (m.hidden || m.desecrated ? [] : m.stats)).filter((s) => !s.dec && (DATA.trade[s.stat] || []).includes('explicit'));
    // Só "explicit": o site conta duas vezes o mod fraturado que casa com explicit e fractured.
    const similar = (need) => (need > 0 ? [{ type: 'count', value: { min: need }, filters: own.map((s) => statFilter(item.unique ? 'desecrated' : 'explicit', s.stat, s.value && s.value * 0.85)) }] : []);
    const wanted = options.map(({ match }) => match.stats.map((s) => statGroup(s.stat, match.entry.ex, s.value && !s.dec ? s.value * 0.9 : undefined)));
    // Começa exigindo 80% dos mods do item e afrouxa até toda opção ter anúncios.
    // As três usam a mesma exigência, senão os preços não seriam comparáveis.
    let need = Math.ceil(own.length * 0.8);
    let found = [];
    while (found.length < options.length) {
      const result = await this.search(query(item, [...similar(need), ...wanted[found.length]]), isCancelled);
      if (result.total < 5 && need > Math.min(1, own.length)) { need -= 1; found = []; } else found.push(result);
    }
    for (const [i, f] of found.entries()) onResult(i, summary(await this.prices(f, 0, isCancelled), f.total));
    const base = await this.search(query(item, similar(need)), isCancelled);
    const capped = base.total >= CAP;
    onResult('base', { ...summary(capped ? [] : await this.prices(base, 0, isCancelled), base.total), capped, need, of: own.length });
  }
}

const statFilter = (kind, stat, min) => ({ id: `${kind}.stat_${stat}`, ...(min ? { value: { min: Math.floor(min * 10) / 10 } } : {}) });

function statGroup(stat, exclusive, min) {
  const kinds = exclusive ? ['desecrated'] : DATA.trade[stat];
  return { type: 'count', value: { min: 1 }, filters: kinds.map((k) => statFilter(k, stat, min)) };
}

// Item com mod craftado tem preço próprio e fica fora de todas as buscas.
const NOT_CRAFTED = { type: 'not', filters: [{ id: 'pseudo.pseudo_number_of_crafted_mods', value: { min: 1 } }] };

const query = (item, stats) => ({
  status: { option: 'securable' },
  stats: [...stats, NOT_CRAFTED],
  ...(item.unique ? { name: item.unique, type: item.base }
    : { filters: { type_filters: { filters: { category: { option: item.tradeCategory }, rarity: { option: 'rare' } } } } }),
});

function summary(prices, total) {
  if (!prices.length) return { total, price: null };
  // Anúncio muito abaixo dos outros costuma ser isca ou erro.
  const kept = prices.filter((p) => p >= median(prices) * 0.35);
  return { total, price: median(kept), low: kept[0], high: kept[kept.length - 1], sure: total >= 20 && total < CAP && kept.length >= 5 && kept[kept.length - 1] <= kept[0] * 3 };
}

module.exports = { Trade, Limiter, Cancelled, summary };
