# PoE2 Crafts

Crafts de Path of Exile 2 explicados em português, etapa por etapa, com ícones do jogo, custos e buscas prontas no trade.

Site: https://pchiesi.github.io/PoE2-Crafts/

## Créditos

Os crafts são dos autores dos vídeos e guias. Este site só organiza os passos.

| Craft | Autor | Fonte |
| --- | --- | --- |
| Wand para caster | ChibaTTV | https://youtu.be/Gyu-fHR8u8w |
| Adaga física | Diztoh | https://youtu.be/nzqnuB6cTZo |
| Ornate Knife e Plate Piercer | ChibaTTV | https://youtu.be/T3UnMZJnf30 |
| Sceptre de minions | ELITE_LEGIONS | https://youtu.be/A1UQJ8gNCVA |
| Slipstrike Vest com Evasion | ChibaTTV | https://youtu.be/giriVDMU3eY |
| Vile Robe com Energy Shield | ChibaTTV | https://youtu.be/WAHMnu37mkg |
| Joias da build do Fubgun | ChibaTTV | https://youtu.be/-fKY1DVyGlM |
| Espada de uma mão física | Diztoh | https://youtu.be/bL2fKUsnooQ |
| Espada de duas mãos | Diztoh | https://youtu.be/2mrbDno6WT8 |
| Maça de duas mãos para Warrior | Diztoh | https://youtu.be/Z3SUGNgGlSk |
| Crossbow para Incendiary Shot | PKHI | https://youtu.be/ZB62LnVJeic |
| Maça de uma mão para Thorns | shayd | https://maxroll.gg/poe2/build-guides/thorns-ritualist |
| Luvas +2 Projectile | XTheFarmerX | https://youtu.be/nMAnCiIoKEo |
| Elmo com 500 de Energy Shield | soul_gaming | https://youtu.be/Y9gX-ycu8A8 |
| Robe com Heart of Ice | animeprincess, com método de xshiroo | https://mobalytics.gg/poe-2/guides/cold-spellcaster-es-body-armour-heart-of-ice-crafting-guide |
| Abyssal Cuirass com Armour | SaVeQ | https://youtu.be/prQjetKypAA |
| Amuleto +4 com Rarity, vida e resistência | Ronarray | https://www.tiktok.com/@ronarray_poe2/video/7724531303399296269 |
| Amuleto +4 com Spirit | Diztoh | https://youtu.be/iCCO2VUEHgQ |
| Amuleto +3 com Spirit | Diztoh | https://youtu.be/dMXYtfgida8 |
| Heart of the Well | TheMidTierGamer | https://youtu.be/FzEsXOevBtE |
| Joias de Infiltrator | Método do ChibaTTV, com os mods mais usados no poe.ninja | https://youtu.be/-fKY1DVyGlM |
| Ruby para Master at Arms | Método do ChibaTTV, com os mods mais usados no poe.ninja | https://youtu.be/-fKY1DVyGlM |
| Joia de Energy Shield | PaintMasterPoE | https://mobalytics.gg/poe-2/profile/paintmaster/guides/recoup-chronomancer-gear-crafting-guide |
| Joia de minions | LilBotQ | https://youtu.be/l5E0ZKaFCq0 |
| Emerald para projétil | Seoks | https://youtu.be/S9RnW1BcA5A |
| Joias com Putrefaction | Unstoppablebtw | https://youtu.be/3AkQuaW7U4k |
| Time-Lost Sapphire para minions | Zen_M | https://youtu.be/IKC9DquM7GM |
| Anel com Item Rarity | Fre drik | https://youtu.be/jxR1-YrligI |

O [Guia de Farm](https://pchiesi.github.io/PoE2-Crafts/guia-de-farm/) é uma área separada dos crafts.

| Farm | Autor | Fonte |
| --- | --- | --- |
| Expedition com pouco investimento | Master T | https://youtu.be/OczmM_Dm9rU |
| Bat Idol com Strongboxes | Bjotao, com método de R3ci e KingPinUwU | https://youtu.be/wcwNvm-fYxM |

O [Overlay de Desecrated](overlay-desecrated/) é um programa para Windows que compara o preço dos mods Desecrated durante o craft. As instruções estão na pasta dele. A página dele no site é `programa/`, com o texto em `conteudo/programa.html`, e `"programa": true` em um craft mostra a chamada no topo da página.

Site de fã, sem ligação com a Grinding Gear Games. Path of Exile 2 e as imagens dos itens pertencem à Grinding Gear Games. As fontes Alegreya usam a licença SIL OFL (veja `fontes/`).

## Adicionar um craft

1. Crie `conteudo/<slug>.html` com as buscas, as etapas e os custos, no formato dos que já existem. As buscas usam sempre Instant Buyout e não têm preço máximo.
2. Coloque os ícones em `img/`.
3. Descreva o craft em `conteudo/crafts.json`, com o autor e o link da fonte em `video`. Se a fonte for um guia em texto, preencha também `fonte` com o nome do site, como `Maxroll`. O campo `grupo` diz em que parte do menu lateral ele aparece, e `tipo` é a lista de tipos de item dentro dela, com os nomes de `TIPOS` do `gerar.py`. Joia usa a cor (`Sapphire`, `Emerald` ou `Ruby`), e uma joia de várias cores leva todas, com a principal primeiro. Tipo novo entra em `TIPOS`. Já `"destaque": true` escolhe o craft da régua da página inicial.
4. Preencha `chance` no mesmo arquivo. Em `sorte`, liste só as etapas que dependem de sorte, cada uma com `etapa` (número), `texto`, `pct`, `conta` (de onde vem o número), `falha` (`repete` se dá para tentar de novo na mesma peça, `perde` se não dá) e, se for o caso, `estimativa: true`. Use a quantidade de material da tabela de custo. O total é multiplicado pelo `gerar.py`: vermelho abaixo de 25%, amarelo até 59% e verde a partir de 60%.
5. Rode `python3 gerar.py` e suba o resultado, que inclui o `busca.json`, o índice da busca do site. Não edite os `index.html` à mão.

Se o método é de um autor, mas os mods são outros, preencha `adaptado` com o texto do crédito.

Regras das buscas no trade:

- Sempre em Instant Buyout (`securable`) e sem preço máximo.
- Sempre sem item craftado: um grupo `not` com `pseudo.pseudo_number_of_crafted_mods` (mínimo 1). A exceção é o preço da peça pronta quando o mod que ela precisa ter só existe craftado.
- Resistência nunca com `pseudo.*`, que também soma as runas dos soquetes. Use os ids `explicit`, `fractured` e `desecrated`, em um grupo `count` ou `weight`.

## Adicionar uma análise

1. Crie `conteudo/analises/<slug>.html`. Cada parte é uma `<section id="...">` que começa com `<h2>`. Uma barra de uso é uma `<table class="uso">` com `<i style="--u:41%"></i>` na primeira célula.
2. Descreva a análise em `conteudo/analises.json`, com a data e a fonte em `dados`, e rode `python3 gerar.py`.

## Adicionar um farm

1. Crie `conteudo/farm/<slug>.html`. Cada parte é uma `<section id="...">` que começa com `<h2>`.
2. Coloque as imagens em `img/farm/`, em WebP. Uma animação precisa também de `<nome>-parado.webp`.
3. No texto, use `{{t 9:42}}` para ligar ao minuto do vídeo, `{{img nome|legenda}}` e `{{anim nome|legenda}}`.
4. Descreva o farm em `conteudo/farm.json` e rode `python3 gerar.py`.
