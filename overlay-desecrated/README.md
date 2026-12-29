# Overlay de Desecrated

Overlay para o Path of Exile 2. Mostra quais mods Desecrated valem mais no seu item e compara as três opções do Well of Souls pelo preço de itens parecidos.

![Painel do overlay comparando três opções da Heart of the Well](exemplo.png)

## Instalar

Funciona no Windows e precisa do [Node.js](https://nodejs.org/) 22 ou mais novo.

1. Baixe o repositório em **Code > Download ZIP** e extraia.
2. Abra um terminal na pasta `overlay-desecrated` e rode `npm install`. Isso só é preciso na primeira vez.
3. Rode `npm start` para abrir o overlay.

## Como usar

1. Deixe o jogo em inglês e em janela sem borda (Windowed Fullscreen).
2. Abra o overlay com `npm start`. Ele fica na bandeja, ao lado do relógio.
3. Antes do osso: pare o mouse no item, aperte **Ctrl+C** e depois **Alt+Q**.
4. Na revelação: com as três opções na tela, aperte **Alt+X**. O overlay compara com o último item copiado.
5. **Esc** fecha o painel. Para sair, clique com o botão direito no losango ao lado do relógio.

Para trocar as teclas ou a liga, edite `config.json` e abra o overlay de novo.

## Heart of the Well

A joia tem uma lista própria de 68 mods. **Alt+Q** mostra os mais usados, sem consultar o trade. **Alt+X** compara o preço das três opções, contando os mods que a joia já revelou. Aperte Ctrl+C na joia de novo depois de cada revelação, para o overlay saber o que ela já tem. As outras joias únicas ainda não funcionam.

## De onde vêm os preços

- **Alt+Q:** para cada mod, busca no trade os itens raros do mesmo tipo em Instant Buyout e mostra por quanto eles começam a ser anunciados. Vale por 24 horas. A primeira consulta de cada tipo de item demora alguns minutos, porque o trade limita as buscas.
- **Alt+X:** busca itens com a maioria dos mods do seu, uma vez para cada opção, e mostra o preço típico dos dez anúncios mais baratos.
- O limite de buscas é dividido com o Exiled Exchange 2 e com o site do trade no navegador. Usar tudo ao mesmo tempo deixa os três mais lentos.
- São preços pedidos, não vendas fechadas. Com menos de 20 anúncios, ou preços muito espalhados, o painel avisa que o preço é incerto.

## O que ele não faz

Não envia tecla nem clique ao jogo, não lê a memória nem os arquivos dele e não usa seu login. A tela e o texto copiado são lidos uma vez a cada tecla que você aperta. A GGG não aprova nenhuma ferramenta de terceiros, então o risco não é zero.

## Desenvolvimento

Rode os testes com `npm test`. Os dados de mods vêm do [Path of Building PoE2](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) 0.27.0 (MIT), no formato do [exile-appraiser](https://github.com/Hsiung-Shao/exile-appraiser) (MIT). Um dos prints de teste também é dele. A lista da Heart of the Well e o uso de cada mod (28/12/2026) vêm do [PoE2 Crafts](https://pchiesi.github.io/PoE2-Crafts/heart-of-the-well/). Os códigos do trade vêm do [Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2) (MIT). As licenças estão em `terceiros/`. Quando sair um patch com mods novos, `data/` precisa ser gerado de novo.
