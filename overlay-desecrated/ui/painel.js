const $ = (id) => document.getElementById(id);
let state = {};

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const money = (ex, signed) => {
  const div = Math.abs(ex) / state.divine;
  const sign = signed ? (ex < 0 ? '−' : '+') : '';
  const n = (v, d) => v.toLocaleString('pt-BR', { maximumFractionDigits: d });
  return sign + (div >= 0.95 ? `${n(div, div < 10 ? 1 : 0)} div` : `${n(Math.abs(ex), Math.abs(ex) < 10 ? 1 : 0)} ex`);
};
const NAMES = { amanamu: 'Amanamu', kurgal: 'Kurgal', ulaman: 'Ulaman' };
const LADO = { Prefix: 'Prefixo', Suffix: 'Sufixo' };

function row(o, best, price, note) {
  const li = el('li', [best && 'melhor', !o.price && 'espera'].filter(Boolean).join(' '));
  const p = el('div', 'preco', price);
  if (note) p.append(el('small', '', note));
  const body = el('div');
  body.append(el('div', 'texto', o.text.join(' / ')));
  const detail = el('div', 'detalhe', o.god ? '' : LADO[o.side] + (o.use == null ? ' comum' : ''));
  if (o.god) detail.append(el('span', `lich ${o.god}`, NAMES[o.god]), `, ${LADO[o.side].toLowerCase()}`);
  if (o.extra) detail.append(`. ${o.extra}`);
  body.append(detail);
  li.append(p, body);
  return li;
}

const value = (o) => (o.price ? o.price.price ?? -1 : -2);
const mods = ({ need, of }) => (need < of ? `pelo menos ${need} dos seus ${of} mods` : of === 1 ? 'o mod que o seu já tem' : `os ${of} mods que o seu já tem`);
const percent = (n) => `${n.toLocaleString('pt-BR')}%`;
// Diferença menor que 30% é ruído de anúncio: aí quem decide é o uso, quando existe.
function rank(options) {
  const sorted = [...options].sort((a, b) => value(b) - value(a));
  const top = sorted.filter((o) => value(o) > 0 && value(o) * 1.3 >= value(sorted[0])).sort((a, b) => (b.use ?? 0) - (a.use ?? 0));
  const tie = top.length > 1;
  return { sorted: [...top, ...sorted.filter((o) => !top.includes(o))], tie, winner: top.length > 0 && (!tie || (top[0].use ?? 0) > (top[1].use ?? 0)) };
}

function drawMods() {
  const sorted = [...state.mods].sort((a, b) => value(b) - value(a));
  $('lista').className = '';
  $('lista').replaceChildren(...sorted.map((o, i) => {
    const has = o.price && o.price.price != null;
    return row(o, i === 0 && has, !o.price ? '…' : has ? money(o.price.price) : o.price.total ? 'Sem preço' : 'Sem anúncio', o.price && o.price.total > 0 && o.price.total < 20 ? 'incerto' : '');
  }));
  const done = state.mods.filter((o) => o.price).length;
  $('rodape').textContent = done < state.mods.length
    ? `Consultando o trade: ${done} de ${state.mods.length}. A ordem muda conforme os preços chegam.`
    : 'Os mods comuns também podem aparecer entre as três opções.';
}

function drawReveal() {
  const { base, options } = state;
  const ready = base && options.every((o) => o.price);
  const { sorted, tie, winner } = ready ? rank(options) : { sorted: options };
  $('contexto').textContent = !base ? 'Procurando itens parecidos com o seu…'
    : base.capped ? `Preço dos itens ${!base.of ? 'com' : `com ${mods(base)} e`} cada opção.`
    : base.price == null ? 'Não achei itens parecidos com o seu à venda.'
      : `Itens com ${mods(base)} começam em ${money(base.price)}. Abaixo, os mesmos itens com cada opção.`;
  $('lista').className = 'revelacao';
  $('lista').replaceChildren(...sorted.map((o, i) => {
    const has = o.price && o.price.price != null;
    const gain = has && base && base.price != null ? o.price.price - base.price : null;
    const line = { ...o, extra: (o.use == null ? '' : `Aparece em ${percent(o.use)} das joias em uso. `) + (!o.price ? '' : !has ? 'Ninguém vende um item parecido com este mod' : o.price.total < 5 ? `Só ${o.price.total} à venda, não dá para confiar no preço` : `${o.price.total.toLocaleString('pt-BR')} anúncios, ${o.price.sure ? 'preço confiável' : 'preço incerto'}`) };
    return row(line, winner && i === 0 && has && o.price.total >= 5, !o.price ? '…' : has ? money(o.price.price) : 'Sem preço', gain == null ? '' : money(gain, true));
  }));
  $('rodape').textContent = ready ? `${!tie ? '' : winner ? 'Os preços do topo são quase iguais, então a ordem é pelo uso. ' : 'Os preços do topo são quase iguais: tanto faz para vender. '}São preços pedidos nos anúncios, não vendas fechadas.` : 'Consultando o trade…';
}

const handlers = {
  inicio({ keys }) {
    $('titulo').textContent = 'Overlay de Desecrated';
    $('base').textContent = '';
    $('contexto').textContent = 'O overlay está pronto. Aperte Esc para fechar este aviso.';
    $('lista').replaceChildren(...[['Copie o item com Ctrl+C e aperte para ver os melhores mods.', keys[0]], ['Com as três opções na tela, aperte para comparar os preços.', keys[1]]].map(([text, key]) => {
      const li = el('li'); const p = el('div', 'preco'); p.append(el('kbd', '', key)); li.append(p, el('div', '', text)); return li;
    }));
    $('rodape').textContent = 'Para sair, use o losango ao lado do relógio do Windows.';
  },
  erro({ message }) {
    $('titulo').textContent = 'Não deu para consultar';
    $('base').textContent = '';
    $('contexto').textContent = message;
    $('lista').replaceChildren();
    $('rodape').textContent = '';
  },
  mods(s) { state = s; header(s.item); $('contexto').textContent = 'Preço em que começam os itens deste tipo com cada mod.'; drawMods(); },
  uso({ item, mods }) {
    header(item);
    $('contexto').textContent = 'Os mods mais usados nesta joia, entre os personagens do poe.ninja.';
    $('lista').className = '';
    $('lista').replaceChildren(...mods.sort((a, b) => b.use - a.use).map((o, i) => row({ ...o, price: true }, i === 0, percent(o.use))));
    $('rodape').textContent = 'Uso em 28/12/2026. Na revelação, o overlay compara o preço das três opções.';
  },
  preco({ id, price }) { state.mods.find((m) => m.id === id).price = price; drawMods(); },
  revelacao(s) { state = s; header(s.item); drawReveal(); },
  comparacao({ index, price }) { if (index === 'base') state.base = price; else state.options[index].price = price; drawReveal(); },
  espera({ seconds }) { $('rodape').textContent = `O trade limita as consultas. A próxima sai em ${seconds} s.`; },
  fim() {},
};
function header(item) { $('titulo').textContent = item.name; $('base').textContent = `${item.base}, item level ${item.ilvl}`; }

overlay.onState((s) => handlers[s.type](s));
$('fechar').addEventListener('click', () => overlay.close());
