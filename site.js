// Régua da página inicial: mostra como o item fica em cada etapa.
document.querySelectorAll('.regua').forEach(function (regua) {
  var cartoes = regua.parentNode.querySelectorAll('.palco .c');
  var barra = regua.querySelector('input'), texto = regua.querySelector('output');
  function mostra() {
    cartoes.forEach(function (c, i) { c.classList.toggle('on', i === barra.value - 1); });
    texto.textContent = 'Etapa ' + barra.value + ' de ' + barra.max + ': ' + cartoes[barra.value - 1].dataset.etapa;
    barra.setAttribute('aria-valuetext', texto.textContent);
  }
  barra.addEventListener('input', mostra);
  regua.hidden = false;
  mostra();
});

// No celular, fecha o menu ao escolher um atalho da própria página.
document.querySelectorAll('#menu a[href^="#"]').forEach(function (a) {
  a.addEventListener('click', function () { var m = document.getElementById('menu'); if (m.matches(':popover-open')) m.hidePopover(); });
});

// Menu em cascata: lembra, de uma página para a outra, o que está aberto.
(function () {
  var menu = document.getElementById('menu'), arvore = menu.querySelector('.arvore');
  var pastas = arvore.querySelectorAll('details'), salvo = [];
  try { salvo = JSON.parse(sessionStorage.getItem('pastas')) || []; } catch (e) { /* sem armazenamento, o menu só não lembra */ }
  pastas.forEach(function (d) {
    if (salvo.indexOf(d.dataset.pasta) >= 0) d.open = true;
    d.addEventListener('toggle', function () {
      var abertas = [].filter.call(pastas, function (p) { return p.open; }).map(function (p) { return p.dataset.pasta; });
      try { sessionStorage.setItem('pastas', JSON.stringify(abertas)); } catch (e) { /* idem */ }
    });
  });
  // Deixa à vista a página aberta e os atalhos dela
  function mostraAtual() {
    var atual = arvore.querySelector('li > [aria-current]');
    if (atual) arvore.scrollTop += atual.getBoundingClientRect().top - arvore.getBoundingClientRect().top - arvore.clientHeight / 3;
  }
  mostraAtual();
  menu.addEventListener('toggle', function (ev) { if (ev.target === menu && ev.newState === 'open') mostraAtual(); });
  requestAnimationFrame(function () { menu.classList.add('anima'); });
})();

// Busca do site. O índice (busca.json) só é baixado quando alguém vai buscar.
(function () {
  var menu = document.getElementById('menu'), caixa = menu.querySelector('.busca'), campo = caixa.querySelector('input');
  var arvore = menu.querySelector('.arvore'), achados = menu.querySelector('.achados'), aviso = achados.querySelector('p'), lista = achados.querySelector('ul');
  var base = caixa.dataset.base, botao = document.querySelector('[data-buscar]'), pedido;
  caixa.hidden = botao.hidden = false;

  function carrega() {
    pedido = pedido || fetch(base + 'busca.json').then(function (r) { if (!r.ok) throw r; return r.json(); });
    pedido.catch(function () { pedido = null; });
    return pedido;
  }
  // Mesma limpeza da função limpa() do gerar.py. O "s" final sai para "adagas" achar "adaga".
  function palavras(t) {
    return (t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]+/g) || [])
      .map(function (p) { return p.length > 3 ? p.replace(/s$/, '') : p; });
  }
  // Todas as palavras precisam aparecer. Título vale mais que mods e tipo, que valem mais que o texto.
  function nota(pagina, ps) {
    var total = 0;
    for (var i = 0; i < ps.length; i++) {
      var p = ' ' + ps[i];
      var n = (' ' + pagina.n).includes(p) ? 9 : (' ' + pagina.k).includes(p) ? 4 : (' ' + pagina.x).includes(p) ? 1 : 0;
      if (!n) return 0;
      total += n;
    }
    return total;
  }
  function linha(r) {
    var li = document.createElement('li'), a = document.createElement('a'), foto = document.createElement('span'), texto = document.createElement('div'), onde = document.createElement('small');
    a.className = 'm';
    a.href = /^https:/.test(r.p.u) ? r.p.u : base + r.p.u;
    if (r.p.i) { var img = new Image(); img.alt = ''; img.src = base + 'img/' + r.p.i; foto.append(img); }
    onde.textContent = r.p.o + (r.so ? ', citado no texto' : '');
    texto.append(r.p.t, onde);
    a.append(foto, texto);
    li.append(a);
    return li;
  }
  function busca() {
    var ps = palavras(campo.value), vazio = !ps.length;
    achados.hidden = vazio;
    arvore.hidden = !vazio;
    if (vazio) return;
    carrega().then(function (paginas) {
      if (palavras(campo.value).join() !== ps.join()) return;
      var rs = paginas.map(function (p) { var n = nota(p, ps); return { p: p, n: n, so: n === ps.length }; })
        .filter(function (r) { return r.n; }).sort(function (a, b) { return b.n - a.n; });
      aviso.textContent = rs.length ? rs.length + (rs.length > 1 ? ' resultados' : ' resultado') : 'Nada encontrado. Tente o nome do item em inglês ou uma palavra só.';
      lista.replaceChildren.apply(lista, rs.map(linha));
      achados.scrollTop = 0;
    }).catch(function () { lista.replaceChildren(); aviso.textContent = 'A busca não carregou. Confira a internet e digite de novo.'; });
  }
  campo.addEventListener('focus', function () { carrega().catch(function () {}); });
  campo.addEventListener('input', busca);
  // Setas andam pelos resultados, Enter abre o primeiro e Esc limpa
  menu.addEventListener('keydown', function (ev) {
    var links = [].slice.call(lista.querySelectorAll('a')), i = links.indexOf(document.activeElement);
    if (achados.hidden || (i < 0 && document.activeElement !== campo)) return;
    if (ev.key === 'ArrowDown' && links[i + 1]) links[i + 1].focus();
    else if (ev.key === 'ArrowUp' && i >= 0) (links[i - 1] || campo).focus();
    else if (ev.key === 'Enter' && i < 0 && links[0]) links[0].click();
    else if (ev.key === 'Escape') { campo.value = ''; busca(); campo.focus(); }
    else return;
    ev.preventDefault();
  });
  // A tecla / leva para a busca
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== '/' || ev.ctrlKey || ev.metaKey || ev.altKey || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || !campo.offsetParent) return;
    ev.preventDefault();
    campo.focus();
  });
  botao.addEventListener('click', function () { setTimeout(function () { campo.focus(); }); });
  if (campo.value) busca();
})();
