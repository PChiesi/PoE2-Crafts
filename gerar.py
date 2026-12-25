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

RODAPE = """<footer><p>Os crafts são dos autores creditados em cada página. Este site só organiza os passos em português, com buscas prontas no trade.</p>
<p>Site de fã, sem ligação com a Grinding Gear Games. Path of Exile 2 e as imagens dos itens pertencem à Grinding Gear Games.</p></footer>"""


def menu(base, atual=None, secoes=()):
    """Menu lateral: crafts por grupo e, no craft aberto, os atalhos da página."""
    grupos = {}
    for c in crafts:
        img, larg, alt = c["icone"]
        aqui = c is atual
        sub = "".join(f'<li><a href="#{i}">{t.split(',')[0]}</a></li>' for i, t in secoes) if aqui else ""
        grupos.setdefault(c["grupo"], []).append(
            f'<li><a class="m" href="{base}{c["slug"]}/"{" aria-current=page" if aqui else ""}><span><img src="{base}img/{img}" alt="" width="{larg}" height="{alt}"></span>{e(c["menu"])}</a>{f"<ul>{sub}</ul>" if sub else ""}</li>')
    listas = "".join(f"<h2>{e(g)}</h2><ul>{''.join(ls)}</ul>" for g, ls in grupos.items())
    inicio = "" if atual else " aria-current=page"
    return f"""<div class="topo"><a href="{base or './'}">{SITE}</a><button type="button" popovertarget="menu">Menu</button></div>
<nav id="menu" popover aria-label="Crafts"><a class="marca" href="{base or './'}">{SITE}</a><a class="m" href="{base or './'}"{inicio}>Todos os crafts</a>{listas}</nav>"""


def pagina(titulo, desc, corpo, base, url, lateral):
    return f"""<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(titulo)}</title>
<meta name="description" content="{e(desc)}">
<meta property="og:type" content="website"><meta property="og:title" content="{e(titulo)}"><meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}"><meta property="og:image" content="{URL}img/capa.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{base}img/gold-ring.png"><link rel="stylesheet" href="{base}site.css"></head><body>
{lateral}
<div class="pagina">
{corpo}
{RODAPE}</div>
<script src="{base}site.js"></script>
</body></html>
"""


def etapas(html):
    """Devolve (nome da etapa, cartão do item) de cada etapa do craft."""
    return re.findall(r'<li><div><h3>(.*?)</h3>.*?</div>(<div class="c.*?</ul></div>)', html, re.S)


def credito(c):
    # "fonte" no crafts.json indica um guia em texto. Sem ela, a fonte é um vídeo do YouTube.
    chamada = f'Leia o guia original no {e(c["fonte"])}' if "fonte" in c else "Assista ao vídeo original no YouTube"
    return f'<p class="credito"><b>Craft de {e(c["autor"])}</b><br><a href="{c["video"]}" target="_blank" rel="noopener">{chamada}</a></p>'


def dados(c, passos):
    return f"""<dl><dt>Etapas</dt><dd>{e(c.get('etapas', str(len(passos))))}</dd><dt>Custo</dt><dd>{e(c['custo'])}</dd><dt>Risco</dt><dd>{e(c['risco'])}</dd></dl>"""


grupos, destaque = {}, ""
for c in crafts:
    html = (RAIZ / f"conteudo/{c['slug']}.html").read_text("utf-8")
    passos = etapas(html)
    assert len(passos) == html.count("<li><div><h3>"), c["slug"]
    secoes = re.findall(r'<section[^>]*id="([\w-]+)"[^>]*><h2>(.*?)</h2>', html)
    assert len(secoes) == html.count("<section"), c["slug"]
    img, larg, alt = c["imagem"]
    corpo = f"""<header><div><h1>{e(c['titulo'])}</h1><p>{e(c['resumo'])}</p>
{credito(c)}
{dados(c, passos)}</div>
<div class="item"><img src="../img/{img}" alt="{e(c['item'])}" width="{larg}" height="{alt}"><b>{e(c['item'])}</b><span class="g">{e(c['nota'])}</span>{''.join(f'<span>{e(m)}</span>' for m in c['mods'])}</div></header>
<main>{html}</main>"""
    pasta = RAIZ / c["slug"]
    pasta.mkdir(exist_ok=True)
    (pasta / "index.html").write_text(pagina(f"{c['titulo']} | {SITE}", c["resumo"], corpo, "../", f"{URL}{c['slug']}/", menu("../", c, secoes)), "utf-8")

    grupos.setdefault(c["grupo"], []).append(f"""<li class="linha"><div class="foto"><img src="img/{img}" alt="" width="{larg}" height="{alt}"></div>
<div><h3><a href="{c['slug']}/">{e(c['titulo'])}</a></h3><p>{e(c['chamada'])}</p><p class="autor">Craft de {e(c['autor'])}, <a href="{c['video']}" target="_blank" rel="noopener">{f"guia no {e(c['fonte'])}" if "fonte" in c else "vídeo no YouTube"}</a></p></div>
{dados(c, passos)}</li>""")

    # A régua da página inicial usa o craft marcado com "destaque" no crafts.json
    if c.get("destaque"):
        cartoes = "".join(
            re.sub(r'<div class="(c.*?)"', lambda m: f'<div class="{m[1]}{" on" if i == len(passos) - 1 else ""}" data-etapa="{nome}"', cartao, count=1)
            for i, (nome, cartao) in enumerate(passos)).replace("../img/", "img/")
        destaque = f"""<section class="craft"><div><h2>Veja o item mudar</h2><p>Arraste a régua para acompanhar o {e(c['item'])} do começo ao fim. Cada página mostra o item assim, etapa por etapa.</p>
<div class="b"><a href="{c['slug']}/">Abrir este craft</a></div></div>
<div><div class="palco">{cartoes}</div>
<label class="regua" hidden><output></output><input type="range" min="1" max="{len(passos)}" value="{len(passos)}" aria-label="Etapa do craft"></label></div></section>"""

desc = "Crafts de Path of Exile 2 explicados em português, etapa por etapa, com ícones do jogo, custos e buscas prontas no trade."
inicio = f"""<main><section class="abre"><h1>Crafts de Path of Exile 2, etapa por etapa</h1><p>Vídeos e guias da comunidade explicados em português, com os custos e as buscas prontas no trade.</p></section>
<section class="lista">{''.join(f'<h2>{e(g)}</h2><ul>{"".join(ls)}</ul>' for g, ls in grupos.items())}</section>
{destaque}</main>"""
(RAIZ / "index.html").write_text(pagina(f"{SITE} | Path of Exile 2 em português", desc, inicio, "", URL, menu("")), "utf-8")
print(f"{len(crafts)} crafts gerados")
