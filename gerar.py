#!/usr/bin/env python3
"""Gera o site a partir da pasta conteudo/. Uso: python3 gerar.py

Para adicionar um craft: crie conteudo/<slug>.html (buscas, etapas e custos),
coloque os ícones em img/ e descreva o craft em conteudo/crafts.json.
A página inicial lê as etapas de lá e se atualiza sozinha.

Guia de Farm é uma área separada, em guia-de-farm/. Os textos ficam em
conteudo/farm/<slug>.html, a lista em conteudo/farm.json e as imagens em img/farm/.
Marcadores aceitos no texto: {{t 9:42}} liga ao minuto do vídeo,
{{img nome|legenda}} mostra img/farm/nome.webp e {{anim nome|legenda}} mostra a
animação, com nome-parado.webp para quem desativou movimento.
"""
import json, re, struct
from html import escape as e
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
URL = "https://pchiesi.github.io/PoE2-Crafts/"
SITE = "PoE2 Crafts"
crafts = json.loads((RAIZ / "conteudo/crafts.json").read_text("utf-8"))
farms = json.loads((RAIZ / "conteudo/farm.json").read_text("utf-8"))

RODAPE = """<footer><p>Os crafts são dos autores creditados em cada página. Este site só organiza os passos em português, com buscas prontas no trade.</p>
<p>Site de fã, sem ligação com a Grinding Gear Games. Path of Exile 2 e as imagens dos itens pertencem à Grinding Gear Games.</p></footer>"""
RODAPE_FARM = RODAPE.replace("Os crafts são", "Os farms são").replace(", com buscas prontas no trade", "")


def areas(base, farm):
    """Troca entre as duas áreas do site, no topo do menu."""
    c, f = ("", " aria-current=true") if farm else (" aria-current=true", "")
    return f'<div class="areas"><a href="{base or './'}"{c}>Crafts</a><a href="{base}guia-de-farm/"{f}>Guia de Farm</a></div>'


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
<nav id="menu" popover aria-label="Crafts"><a class="marca" href="{base or './'}">{SITE}</a>{areas(base, False)}<a class="m" href="{base or './'}"{inicio}>Todos os crafts</a>{listas}</nav>"""


def menu_farm(base, atual=None, secoes=()):
    """Menu da área Guia de Farm. Não mistura com os crafts."""
    raiz = f"{base}guia-de-farm/"
    itens = "".join(
        f'<li><a class="m" href="{raiz}{g["slug"]}/"{" aria-current=page" if g is atual else ""}>{e(g["menu"])}</a>'
        + (f'<ul>{"".join(f"<li><a href=#{i}>{t}</a></li>" for i, t in secoes)}</ul>' if g is atual else "") + "</li>" for g in farms)
    return f"""<div class="topo"><a href="{raiz}">Guia de Farm</a><button type="button" popovertarget="menu">Menu</button></div>
<nav id="menu" popover aria-label="Guia de Farm"><a class="marca" href="{base}">{SITE}</a>{areas(base, True)}<a class="m" href="{raiz}"{"" if atual else " aria-current=page"}>Todos os farms</a><h2>Farms</h2><ul>{itens}</ul></nav>"""


def tamanho(nome):
    """Largura e altura de um WebP, para a página não pular ao carregar."""
    b = (RAIZ / f"img/farm/{nome}").read_bytes()[:30]
    if b[12:16] == b"VP8X":
        return tuple(int.from_bytes(b[i:i + 3], "little") + 1 for i in (24, 27))
    assert b[12:16] == b"VP8 ", nome
    return tuple(v & 0x3FFF for v in struct.unpack("<HH", b[26:30]))


def marcadores(html, video):
    """Troca {{t}}, {{img}} e {{anim}} pelo HTML final."""
    def tempo(m):
        seg = 0
        for parte in m[1].split(":"):
            seg = seg * 60 + int(parte)
        return f'<a class="tempo" href="{video}?t={seg}" target="_blank" rel="noopener" aria-label="Ver no vídeo aos {m[1]}">{m[1]}</a>'

    def figura(m):
        tipo, nome, legenda = m[1], m[2], m[3]
        larg, alt = tamanho(f"{nome}.webp")
        img = f'<img src="../../img/farm/{nome}.webp" alt="{e(re.sub("<.*?>", "", legenda))}" width="{larg}" height="{alt}" loading="lazy">'
        if tipo == "anim":
            img = f'<picture><source media="(prefers-reduced-motion:reduce)" srcset="../../img/farm/{nome}-parado.webp">{img}</picture>'
        return f'<figure style="max-width:{max(larg, 300)}px">{img}<figcaption>{legenda}</figcaption></figure>'

    html = re.sub(r"\{\{(img|anim) ([\w-]+)\|(.*?)\}\}", figura, html)
    html = re.sub(r"\{\{t ([\d:]+)\}\}", tempo, html)
    assert "{{" not in html, "marcador desconhecido"
    return html


def pagina(titulo, desc, corpo, base, url, lateral, rodape=RODAPE):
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
{rodape}</div>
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

# Guia de Farm
linhas = ""
for g in farms:
    html = marcadores((RAIZ / f"conteudo/farm/{g['slug']}.html").read_text("utf-8"), g["video"])
    secoes = re.findall(r'<section[^>]*id="([\w-]+)"[^>]*><h2>(.*?)</h2>', html)
    assert len(secoes) == html.count("<section"), g["slug"]
    fatos = "<dl>" + "".join(f"<dt>{e(a)}</dt><dd>{e(b)}</dd>" for a, b in g["dados"]) + "</dl>"
    larg, alt = tamanho(g["capa"])
    corpo = f"""<header><div><h1>{e(g['titulo'])}</h1><p>{e(g['resumo'])}</p>
<p class="credito"><b>Farm de {e(g['autor'])}</b><br><a href="{g['video']}" target="_blank" rel="noopener">Assista ao vídeo original no YouTube</a></p></div>
<div>{fatos}<p>Os horários em dourado abrem o vídeo naquele ponto. Preços conferidos em {g['atualizado']}.</p></div></header>
<main class="farm">{html}</main>"""
    pasta = RAIZ / "guia-de-farm" / g["slug"]
    pasta.mkdir(parents=True, exist_ok=True)
    (pasta / "index.html").write_text(pagina(f"{g['titulo']} | Guia de Farm", g["resumo"], corpo, "../../", f"{URL}guia-de-farm/{g['slug']}/", menu_farm("../../", g, secoes), RODAPE_FARM), "utf-8")
    linhas += f"""<li class="linha larga"><div class="foto"><img src="../img/farm/{g['capa']}" alt="" width="{larg}" height="{alt}"></div>
<div><h3><a href="{g['slug']}/">{e(g['titulo'])}</a></h3><p>{e(g['chamada'])}</p><p class="autor">Farm de {e(g['autor'])}, <a href="{g['video']}" target="_blank" rel="noopener">vídeo no YouTube</a></p></div>{fatos}</li>"""
desc = "Guias de farm de Path of Exile 2 em português, passo a passo, com imagens e animações das mecânicas."
corpo = f"""<main><section class="abre"><h1>Guia de Farm</h1><p>Estratégias da comunidade para ganhar moeda, explicadas passo a passo, com imagens e animações das mecânicas.</p></section>
<section class="lista"><ul>{linhas}</ul></section></main>"""
(RAIZ / "guia-de-farm/index.html").write_text(pagina(f"Guia de Farm | {SITE}", desc, corpo, "../", f"{URL}guia-de-farm/", menu_farm("../"), RODAPE_FARM), "utf-8")
print(f"{len(crafts)} crafts e {len(farms)} farms gerados")
