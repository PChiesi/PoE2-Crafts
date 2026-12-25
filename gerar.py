#!/usr/bin/env python3
"""Gera o site a partir da pasta conteudo/. Uso: python3 gerar.py

Para adicionar um craft: crie conteudo/<slug>.html (buscas, etapas e custos),
coloque os ícones em img/ e descreva o craft em conteudo/crafts.json.
A página inicial lê as etapas de lá e se atualiza sozinha.
"""
import json, re
from html import escape as e
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
URL = "https://pchiesi.github.io/PoE2-Crafts/"
SITE = "PoE2 Crafts"
crafts = json.loads((RAIZ / "conteudo/crafts.json").read_text("utf-8"))

RODAPE = """<footer><p>Os crafts são dos autores dos vídeos creditados em cada página. Este site só organiza os passos em português, com buscas prontas no trade.</p>
<p>Site de fã, sem ligação com a Grinding Gear Games. Path of Exile 2 e as imagens dos itens pertencem à Grinding Gear Games.</p></footer>"""


def pagina(titulo, desc, corpo, base, url, extra=""):
    return f"""<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(titulo)}</title>
<meta name="description" content="{e(desc)}">
<meta property="og:type" content="website"><meta property="og:title" content="{e(titulo)}"><meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}"><meta property="og:image" content="{URL}img/capa.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{base}img/gold-ring.png"><link rel="stylesheet" href="{base}site.css"></head><body>
{corpo}
{RODAPE}{extra}
</body></html>
"""


def etapas(html):
    """Devolve (nome da etapa, cartão do item) de cada etapa do craft."""
    return re.findall(r'<li><div><h3>(.*?)</h3>.*?</div>(<div class="c.*?</ul></div>)', html, re.S)


blocos = []
for n, c in enumerate(crafts):
    html = (RAIZ / f"conteudo/{c['slug']}.html").read_text("utf-8")
    passos = etapas(html)
    assert len(passos) == html.count("<li><div><h3>"), c["slug"]
    img, larg, alt = c["imagem"]
    outro = crafts[(n + 1) % len(crafts)]
    corpo = f"""<nav class="nav"><a href="../">{SITE}</a><a href="../{outro['slug']}/">{e(outro['titulo'])}</a></nav>
<header><div><h1>{e(c['titulo'])}</h1><p>{e(c['resumo'])}</p>
<p class="credito"><b>Craft de {e(c['autor'])}</b><br><a href="{c['video']}" target="_blank" rel="noopener">Assista ao vídeo original no YouTube</a></p>
<p><a href="#craft">Ir para o craft passo a passo</a><br><a href="#custo">Ver os custos</a></p></div>
<div class="item"><img src="../img/{img}" alt="{e(c['item'])}" width="{larg}" height="{alt}"><b>{e(c['item'])}</b><span class="g">{e(c['nota'])}</span>{''.join(f'<span>{e(m)}</span>' for m in c['mods'])}</div></header>
<main>{html}</main>"""
    pasta = RAIZ / c["slug"]
    pasta.mkdir(exist_ok=True)
    (pasta / "index.html").write_text(pagina(f"{c['titulo']} | {SITE}", c["resumo"], corpo, "../", f"{URL}{c['slug']}/"), "utf-8")

    cartoes = "".join(
        re.sub(r'<div class="(c.*?)"', lambda m, nome=nome, i=i: f'<div class="{m[1]}{" on" if i == len(passos) - 1 else ""}" data-etapa="{nome}"', cartao, count=1)
        for i, (nome, cartao) in enumerate(passos)).replace("../img/", "img/")
    blocos.append(f"""<section class="craft"><div><h2><a href="{c['slug']}/">{e(c['titulo'])}</a></h2><p>{e(c['chamada'])}</p>
<p class="credito"><b>Craft de {e(c['autor'])}</b><br><a href="{c['video']}" target="_blank" rel="noopener">Assista ao vídeo original no YouTube</a></p>
<dl><dt>Etapas</dt><dd>{len(passos)}</dd><dt>Custo</dt><dd>{e(c['custo'])}</dd><dt>Risco</dt><dd>{e(c['risco'])}</dd><dt>Preços de</dt><dd>{c['atualizado']}</dd></dl>
<div class="b"><a href="{c['slug']}/">Abrir o passo a passo</a></div></div>
<div><div class="palco">{cartoes}</div>
<label class="regua" hidden><output></output><input type="range" min="1" max="{len(passos)}" value="{len(passos)}" aria-label="Etapa do craft"></label></div></section>""")

desc = "Crafts de Path of Exile 2 explicados em português, etapa por etapa, com ícones do jogo, custos e buscas prontas no trade."
inicio = f"""<main><section class="abre"><div><h1>{SITE}</h1><p>Crafts de vídeos da comunidade, explicados em português etapa por etapa, com custos e buscas prontas no trade. Arraste a régua para ver o item mudar.</p></div><img src="img/dueling-wand-grande.webp" alt="" width="100" height="300"></section>
{chr(10).join(blocos)}</main>"""
(RAIZ / "index.html").write_text(pagina(f"{SITE} | Path of Exile 2 em português", desc, inicio, "", URL, '<script src="site.js"></script>'), "utf-8")
print(f"{len(crafts)} crafts gerados")
