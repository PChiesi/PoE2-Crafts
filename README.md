# PoE2 Crafts

Crafts de Path of Exile 2 explicados em português, etapa por etapa, com ícones do jogo, custos e buscas prontas no trade.

Site: https://pchiesi.github.io/PoE2-Crafts/

## Créditos

Os crafts são dos autores dos vídeos. Este site só organiza os passos.

| Craft | Autor | Vídeo |
| --- | --- | --- |
| Wand para caster | ChibaTTV | https://youtu.be/Gyu-fHR8u8w |
| Slipstrike Vest com Evasion | ChibaTTV | https://youtu.be/giriVDMU3eY |
| Vile Robe com Energy Shield | ChibaTTV | https://youtu.be/WAHMnu37mkg |
| Joias da build do Fubgun | ChibaTTV | https://youtu.be/-fKY1DVyGlM |
| Espada de uma mão física | Diztoh | https://youtu.be/bL2fKUsnooQ |
| Espada de duas mãos | Diztoh | https://youtu.be/2mrbDno6WT8 |
| Maça de duas mãos para Warrior | Diztoh | https://youtu.be/Z3SUGNgGlSk |
| Amuleto +4 com Spirit | Diztoh | https://youtu.be/iCCO2VUEHgQ |
| Amuleto +3 com Spirit | Diztoh | https://youtu.be/dMXYtfgida8 |
| Anel com Item Rarity | Fre drik | https://youtu.be/jxR1-YrligI |

Site de fã, sem ligação com a Grinding Gear Games. Path of Exile 2 e as imagens dos itens pertencem à Grinding Gear Games. As fontes Alegreya usam a licença SIL OFL (veja `fontes/`).

## Adicionar um craft

1. Crie `conteudo/<slug>.html` com as buscas, as etapas e os custos, no formato dos que já existem.
2. Coloque os ícones em `img/`.
3. Descreva o craft em `conteudo/crafts.json`, com o autor e o link do vídeo. O campo `grupo` diz em que parte do menu lateral ele aparece, e `"destaque": true` escolhe o craft da régua da página inicial.
4. Rode `python3 gerar.py` e suba o resultado. Não edite os `index.html` à mão.
