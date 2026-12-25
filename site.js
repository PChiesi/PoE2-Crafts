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
