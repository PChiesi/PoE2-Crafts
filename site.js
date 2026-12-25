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

// Com muitos crafts o menu rola: deixa o craft aberto e os atalhos dele à vista
const lateral = document.querySelector("#menu"), aberto = lateral.querySelector("li > [aria-current]");
if (aberto) lateral.scrollTop += aberto.getBoundingClientRect().top - lateral.getBoundingClientRect().top - lateral.clientHeight / 3;
