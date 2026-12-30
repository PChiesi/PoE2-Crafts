#!/usr/bin/env python3
"""Gera o site a partir da pasta conteudo/. Uso: python3 gerar.py

Para adicionar um craft: crie conteudo/<slug>.html (buscas, etapas e custos),
coloque os ícones em img/ e descreva o craft em conteudo/crafts.json.
A página inicial lê as etapas de lá e se atualiza sozinha.

Guia de Farm é uma área separada, em guia-de-farm/. Os textos ficam em
conteudo/farm/<slug>.html, a lista em conteudo/farm.json e as imagens em img/farm/.
Análises ficam em conteudo/analises/<slug>.html, com a lista em conteudo/analises.json.
Marcadores aceitos no texto: {{t 9:42}} liga ao minuto do vídeo,
{{img nome|legenda}} mostra img/farm/nome.webp e {{anim nome|legenda}} mostra a
animação, com nome-parado.webp para quem desativou movimento.
"""
import json, re, struct, unicodedata, zlib
from html import escape as e, unescape
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
URL = "https://pchiesi.github.io/PoE2-Crafts/"
SITE = "PoE2 Crafts"
OVERLAY = "https://github.com/PChiesi/PoE2-Crafts/tree/main/overlay-desecrated"
INSTALADOR = "https://github.com/PChiesi/PoE2-Crafts/releases/latest/download/Instalar-Overlay-de-Desecrated.exe"
crafts = json.loads((RAIZ / "conteudo/crafts.json").read_text("utf-8"))
farms = json.loads((RAIZ / "conteudo/farm.json").read_text("utf-8"))
analises = json.loads((RAIZ / "conteudo/analises.json").read_text("utf-8"))

# Tipos de item: a ordem deles no menu e na página inicial, e outras palavras que a busca aceita.
# As joias ficam separadas pela cor, e uma joia de várias cores aparece em cada uma.
TIPOS = {
    "Adagas": "arma dagger faca kris", "Espadas": "arma sword", "Maças": "arma mace martelo", "Crossbows": "arma besta", "Wands": "arma varinha", "Sceptres": "arma cetro",
    "Peitorais": "peito body armour armadura", "Elmos": "armadura capacete helmet", "Luvas": "armadura gloves",
    "Amuletos": "amulet colar", "Anéis": "anel ring",
    "Sapphire": "joia safira azul jewel", "Emerald": "joia esmeralda verde jewel", "Ruby": "joia rubi vermelha jewel", "Diamond": "joia diamante jewel",
}
CORES = {t: [f"{t.lower()}.webp", 40, 40] for t in ("Sapphire", "Emerald", "Ruby")}
crafts.sort(key=lambda c: list(TIPOS).index(c["tipo"][0]))

RODAPE = """<footer><p>Os crafts são dos autores creditados em cada página. Este site só organiza os passos em português, com buscas prontas no trade.</p>
<p>Site de fã, sem ligação com a Grinding Gear Games. Path of Exile 2 e as imagens dos itens pertencem à Grinding Gear Games.</p></footer>"""
RODAPE_FARM = RODAPE.replace("Os crafts são", "Os farms são").replace(", com buscas prontas no trade", "")


def areas(base, farm):
    """Troca entre as duas áreas do site, no topo do menu."""
    c, f = ("", " aria-current=true") if farm else (" aria-current=true", "")
    return f'<div class="areas"><a href="{base or './'}"{c}>Crafts</a><a href="{base}guia-de-farm/"{f}>Guia de Farm</a></div>'


def programa(base):
    """Chamada do overlay, com o botão de baixar. Fica no topo da inicial e dos crafts com "programa": true."""
    return f"""<aside class="programa"><img src="{base}img/preserved-jawbone.webp" alt="" width="64" height="64"><div><h2>Overlay de Desecrated</h2><p>Programa gratuito para Windows. Lê as três opções do Well of Souls na tela e compara o preço de cada uma no trade.</p></div>
<div class="b"><a href="{INSTALADOR}">Baixar para Windows</a><a href="{base}programa/">Como funciona</a></div></aside>"""


def busca(base):
    """Campo de busca do topo do menu. Só aparece quando o site.js está ativo."""
    return f"""<div class="busca" data-base="{base}" hidden><label for="q">Buscar no site</label><input id="q" type="search" placeholder="Item, mod ou material" autocomplete="off" spellcheck="false"></div>"""


def moldura(base, marca, rotulo, farm, itens, no_programa=False):
    """Barra do topo no celular e menu lateral: a parte de cima fica fixa e a lista rola."""
    link = f'<a class="m baixar" href="{base}programa/"{" aria-current=page" if no_programa else ""}><span><img src="{base}img/preserved-jawbone.webp" alt="" width="40" height="40"></span><div>Overlay de Desecrated<small>Programa para baixar</small></div></a>'
    return f"""<div class="topo"><a href="{marca[0]}">{marca[1]}</a><div><button type="button" popovertarget="menu" data-buscar hidden>Buscar</button><button type="button" popovertarget="menu">Menu</button></div></div>
<nav id="menu" popover aria-label="{rotulo}"><div class="fixo"><a class="marca" href="{base or './'}">{SITE}</a>{areas(base, farm)}{busca(base)}{link}</div>
<div class="achados" hidden><p role="status"></p><ul></ul></div><div class="arvore">{itens}</div></nav>"""


def item_menu(base, x, icone, atual, secoes):
    """Um link do menu. Na página aberta, leva junto os atalhos dela."""
    img, larg, alt = icone
    sub = "".join(f'<li><a href="#{i}">{t.split(',')[0]}</a></li>' for i, t in secoes) if x is atual else ""
    return f'<li><a class="m" href="{base}{x["slug"]}/"{" aria-current=page" if x is atual else ""}><span><img src="{base}img/{img}" alt="" width="{larg}" height="{alt}"></span>{e(x["menu"])}</a>{f"<ul>{sub}</ul>" if sub else ""}</li>'


def pasta_menu(nome, total, itens, aberta, icone="", chave=""):
    """Um nível do menu que abre e fecha."""
    return f'<details data-pasta="{e(chave or nome)}"{" open" if aberta else ""}><summary>{icone}{e(nome)}<small>{total}</small></summary><ul>{itens}</ul></details>'


def menu(base, atual=None, secoes=(), no_programa=False):
    """Menu lateral em cascata: grupo, tipo de item e craft. Tipo com um craft só vira link direto."""
    arvore = {}
    for c in crafts:
        for t in c["tipo"]:
            arvore.setdefault(c["grupo"], {}).setdefault(t, []).append(c)
    listas = ""
    for g, tipos in arvore.items():
        partes = ""
        for t, cs in tipos.items():
            # Uma joia de várias cores só fica marcada e com os atalhos na primeira cor
            itens = "".join(item_menu(base, c, CORES.get(t, c["icone"]), atual if t == c["tipo"][0] else None, secoes) for c in cs)
            if len(cs) == 1:
                partes += itens
                continue
            img, larg, alt = CORES.get(t, cs[0]["icone"])
            foto = f'<span><img src="{base}img/{img}" alt="" width="{larg}" height="{alt}"></span>'
            partes += f'<li>{pasta_menu(t, len(cs), itens, any(c is atual for c in cs) and atual["tipo"][0] == t, foto, f"{g}/{t}")}</li>'
        listas += pasta_menu(g, sum(c["grupo"] == g for c in crafts), partes, atual is not None and atual.get("grupo") == g)
    itens = "".join(item_menu(base, a, [a["icone"], 40, 40], atual, secoes) for a in analises)
    itens = f"<ul>{itens}</ul>" if len(analises) == 1 else pasta_menu("Análises", len(analises), itens, atual in analises)
    todos = f'<a class="m" href="{base or './'}"{"" if atual or no_programa else " aria-current=page"}>Todos os crafts</a>'
    return moldura(base, (base or "./", SITE), "Crafts", False, todos + itens + listas, no_programa)


def menu_farm(base, atual=None, secoes=()):
    """Menu da área Guia de Farm. Não mistura com os crafts."""
    raiz = f"{base}guia-de-farm/"
    itens = "".join(
        f'<li><a class="m" href="{raiz}{g["slug"]}/"{" aria-current=page" if g is atual else ""}>{e(g["menu"])}</a>'
        + (f'<ul>{"".join(f"<li><a href=#{i}>{t}</a></li>" for i, t in secoes)}</ul>' if g is atual else "") + "</li>" for g in farms)
    todos = f'<a class="m" href="{raiz}"{"" if atual else " aria-current=page"}>Todos os farms</a>'
    return moldura(base, (raiz, "Guia de Farm"), "Guia de Farm", True, f"{todos}<h2>Farms</h2><ul>{itens}</ul>")


def limpa(texto):
    """Texto sem marcação, acento nem pontuação, como a busca compara. O site.js faz o mesmo com o que é digitado."""
    texto = unicodedata.normalize("NFD", unescape(re.sub(r"<.*?>", " ", texto)).lower())
    return " ".join(re.findall(r"[a-z0-9]+", "".join(c for c in texto if not unicodedata.combining(c))))


indice = []


def indexa(url, titulo, onde, icone, chaves, texto):
    """Guarda a página no índice da busca (busca.json). No texto, cada palavra entra uma vez."""
    t, k = limpa(titulo), limpa(chaves)
    ja = set(f"{t} {k}".split())
    indice.append({"u": url, "t": titulo, "o": onde, "i": icone, "n": t, "k": k, "x": " ".join(sorted(set(limpa(texto).split()) - ja))})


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


def versao(nome):
    """Muda com o conteúdo do arquivo, para ninguém abrir a página nova com o CSS ou JS antigo do cache."""
    return f"{zlib.crc32((RAIZ / nome).read_bytes()):x}"


def pagina(titulo, desc, corpo, base, url, lateral, rodape=RODAPE):
    return f"""<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(titulo)}</title>
<meta name="description" content="{e(desc)}">
<meta property="og:type" content="website"><meta property="og:title" content="{e(titulo)}"><meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}"><meta property="og:image" content="{URL}img/capa.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{base}img/gold-ring.png"><link rel="stylesheet" href="{base}site.css?v={versao("site.css")}"></head><body>
{lateral}
<div class="pagina">
{corpo}
{rodape}</div>
<script src="{base}site.js?v={versao("site.js")}"></script>
</body></html>
"""


def etapas(html):
    """Devolve (nome da etapa, cartão do item) de cada etapa do craft."""
    return re.findall(r'<li><div><h3>(.*?)</h3>.*?</div>(<div class="c.*?</ul></div>)', html, re.S)


def autoria(c):
    """"adaptado" no crafts.json troca o crédito quando o método é do autor, mas os mods são outros."""
    return e(c.get("adaptado", f"Craft de {c['autor']}"))


def rede(c):
    return "TikTok" if "tiktok.com" in c["video"] else "YouTube"


def credito(c):
    # "fonte" no crafts.json indica um guia em texto. Sem ela, a fonte é um vídeo do YouTube ou do TikTok.
    chamada = f'Leia o guia original no {e(c["fonte"])}' if "fonte" in c else f"Assista ao vídeo original no {rede(c)}"
    return f'<p class="credito"><b>{autoria(c)}</b><br><a href="{c["video"]}" target="_blank" rel="noopener">{chamada}</a></p>'


def numero(p):
    """Percentual como aparece na página: inteiro ou, abaixo de 1%, com uma casa."""
    return f"{p:.0f}%" if p >= 1 else f"{p:.1f}%".replace(".", ",")


def faixa(p):
    """Cor e nome da faixa. Os limites são os mesmos do degradê da barra no site.css."""
    p = round(p)
    return ("alta", "Mais certo") if p >= 60 else ("media", "Incerto") if p >= 25 else ("baixa", "Arriscado")


def chance(c):
    """Chance total do craft: todas as etapas de sorte multiplicadas."""
    total = 100
    for s in c["chance"]["sorte"]:
        total *= s["pct"] / 100
    return total


def barra(p):
    return f'<div class="barra" style="--p:{p:.1f}%"><i></i></div>'


def medidor(c):
    """Número grande e barra, no topo da página do craft."""
    p = chance(c)
    cor, nome = faixa(p)
    vezes = round(100 / p) if p >= 1 else round(10 / p) * 10
    resumo = f"Cerca de 1 em cada {vezes} dá certo" if vezes > 1 else "Quase sempre dá certo" if p >= 80 else "Dá certo na maioria das vezes"
    return f"""<div class="chance {cor}"><p><b>{numero(p)}</b><span><strong>de chance de sucesso</strong>{resumo}. <a href="#chance">Ver a conta</a></span></p>
{barra(p)}<ul aria-hidden="true"><li>Arriscado</li><li>Incerto</li><li>Mais certo</li></ul></div>"""


def mini(c):
    """Versão pequena do medidor, para a lista da página inicial."""
    p = chance(c)
    cor, nome = faixa(p)
    return f'<div class="chance mini {cor}"><p><b>{numero(p)}</b> de chance. {nome}</p>{barra(p)}</div>'


def conta(c):
    """Seção que abre o percentual etapa por etapa."""
    p, sorte = chance(c), c["chance"]["sorte"]
    falhas = {"repete": "Se falhar, dá para tentar de novo pagando mais.", "perde": "Se falhar, recomece com outra base ou aceite o resultado."}
    linhas = "".join(
        f"""<li class="{faixa(s['pct'])[0]}"><div><h3>{e(s['texto'])}</h3><p>Etapa {s['etapa']}. {e(s['conta'])}{' (estimativa)' if s.get('estimativa') else ''}. {falhas[s['falha']]}</p></div><b>{numero(s['pct'])}</b>{barra(s['pct'])}</li>""" for s in sorte)
    soma = f'<p class="total {faixa(p)[0]}">{" × ".join(numero(s["pct"]) for s in sorte)} = <b>{numero(p)}</b></p>' if len(sorte) > 1 else ""
    return f"""<section id="chance"><h2>Chance de sucesso</h2><p>É a chance de terminar com a peça boa gastando só o material da parte de custo. Cada etapa que depende de sorte diminui o total. As etapas que não aparecem aqui são garantidas ou não mudam o resultado.</p>
<ul class="conta">{linhas}</ul>{soma}<p>{e(c['chance']['nota'])}</p><p class="fonte">Conta desta página, feita com os pesos dos mods publicados no poe2db em 28/12/2026. Nas linhas marcadas como estimativa, parte dos pesos não é pública.</p></section>"""


def dados(c, passos):
    return f"""<dl><dt>Etapas</dt><dd>{e(c.get('etapas', str(len(passos))))}</dd><dt>Custo</dt><dd>{e(c['custo'])}</dd><dt>Risco</dt><dd>{e(c['risco'])}</dd></dl>"""


grupos, destaque = {}, ""
for c in crafts:
    html = (RAIZ / f"conteudo/{c['slug']}.html").read_text("utf-8")
    passos = etapas(html)
    assert len(passos) == html.count("<li><div><h3>"), c["slug"]
    assert all(s["etapa"] <= len(passos) for s in c["chance"]["sorte"]), c["slug"]
    html = conta(c) + html
    secoes = re.findall(r'<section[^>]*id="([\w-]+)"[^>]*><h2>(.*?)</h2>', html)
    assert len(secoes) == html.count("<section"), c["slug"]
    img, larg, alt = c["imagem"]
    corpo = f"""<header><div><h1>{e(c['titulo'])}</h1><p>{e(c['resumo'])}</p>
{medidor(c)}
{credito(c)}
{dados(c, passos)}</div>
<div class="item"><img src="../img/{img}" alt="{e(c['item'])}" width="{larg}" height="{alt}"><b>{e(c['item'])}</b><span class="g">{e(c['nota'])}</span>{''.join(f'<span>{e(m)}</span>' for m in c['mods'])}</div></header>
{programa("../") if c.get("programa") else ""}<main>{html}</main>"""
    pasta = RAIZ / c["slug"]
    pasta.mkdir(exist_ok=True)
    (pasta / "index.html").write_text(pagina(f"{c['titulo']} | {SITE}", c["resumo"], corpo, "../", f"{URL}{c['slug']}/", menu("../", c, secoes)), "utf-8")

    indexa(f"{c['slug']}/", c["titulo"], " e ".join(c["tipo"]) if len(c["tipo"]) < 3 else "Joias de três cores", c["icone"][0],
           " ".join([c["menu"], c["item"], c["autor"], *c["tipo"], *(TIPOS[t] for t in c["tipo"]), *c["mods"]]), f"{c['resumo']} {c['chamada']} {html}")
    grupos.setdefault(c["grupo"], []).append(f"""<li class="linha"><div class="foto"><img src="img/{img}" alt="" width="{larg}" height="{alt}"></div>
<div><h3><a href="{c['slug']}/">{e(c['titulo'])}</a></h3><p>{e(c['chamada'])}</p><p class="autor">{autoria(c)}, <a href="{c['video']}" target="_blank" rel="noopener">{f"guia no {e(c['fonte'])}" if "fonte" in c else f"vídeo no {rede(c)}"}</a></p></div>
<div>{mini(c)}{dados(c, passos)}</div></li>""")

    # A régua da página inicial usa o craft marcado com "destaque" no crafts.json
    if c.get("destaque"):
        cartoes = "".join(
            re.sub(r'<div class="(c.*?)"', lambda m: f'<div class="{m[1]}{" on" if i == len(passos) - 1 else ""}" data-etapa="{nome}"', cartao, count=1)
            for i, (nome, cartao) in enumerate(passos)).replace("../img/", "img/")
        destaque = f"""<section class="craft"><div><h2>Veja o item mudar</h2><p>Arraste a régua para acompanhar o {e(c['item'])} do começo ao fim. Cada página mostra o item assim, etapa por etapa.</p>
<div class="b"><a href="{c['slug']}/">Abrir este craft</a></div></div>
<div><div class="palco">{cartoes}</div>
<label class="regua" hidden><output></output><input type="range" min="1" max="{len(passos)}" value="{len(passos)}" aria-label="Etapa do craft"></label></div></section>"""

# Análises: páginas de dados, sem etapas nem chance de sucesso
linhas = ""
for a in analises:
    html = (RAIZ / f"conteudo/analises/{a['slug']}.html").read_text("utf-8")
    secoes = re.findall(r'<section[^>]*id="([\w-]+)"[^>]*><h2>(.*?)</h2>', html)
    assert len(secoes) == html.count("<section"), a["slug"]
    fatos = "<dl>" + "".join(f"<dt>{e(x)}</dt><dd>{e(y)}</dd>" for x, y in a["dados"]) + "</dl>"
    corpo = f"""<header><div><h1>{e(a['titulo'])}</h1><p>{e(a['resumo'])}</p></div><div>{fatos}</div></header>
<main>{html}</main>"""
    (RAIZ / a["slug"]).mkdir(exist_ok=True)
    (RAIZ / a["slug"] / "index.html").write_text(pagina(f"{a['titulo']} | {SITE}", a["resumo"], corpo, "../", f"{URL}{a['slug']}/", menu("../", a, secoes)), "utf-8")
    indexa(f"{a['slug']}/", a["titulo"], "Análise", a["icone"], a["menu"], f"{a['resumo']} {a['chamada']} {html}")
    linhas += f"""<li class="linha"><div class="foto"><img src="img/{a['icone']}" alt="" width="112" height="112"></div>
<div><h3><a href="{a['slug']}/">{e(a['titulo'])}</a></h3><p>{e(a['chamada'])}</p></div>{fatos}</li>"""

# Página do overlay
html = (RAIZ / "conteudo/programa.html").read_text("utf-8")
resumo = "Programa gratuito para Windows que mostra, por cima do Path of Exile 2, quais mods Desecrated valem mais no seu item e quanto vale cada opção do Well of Souls."
corpo = f"""<header><div><h1>Overlay de Desecrated</h1><p>{resumo}</p>
<div class="b"><a href="{INSTALADOR}">Baixar para Windows</a><a href="{OVERLAY}" target="_blank" rel="noopener">Ver no GitHub</a></div></div>
<div class="tela"><img src="../img/overlay-desecrated.webp" alt="Painel do programa com o preço das três opções de uma Heart of the Well: 1 Divine, 200 Exalted e 179 Exalted" width="660" height="690"></div></header>
<main>{html}</main>"""
(RAIZ / "programa").mkdir(exist_ok=True)
(RAIZ / "programa/index.html").write_text(pagina(f"Overlay de Desecrated | {SITE}", resumo, corpo, "../", f"{URL}programa/", menu("../", no_programa=True)), "utf-8")
indexa("programa/", "Overlay de Desecrated", "Programa para baixar", "preserved-jawbone.webp", "programa overlay baixar download instalador instalar exe windows aplicativo app preço price check well of souls", html)
desc = "Crafts de Path of Exile 2 explicados em português, etapa por etapa, com ícones do jogo, custos e buscas prontas no trade."
inicio = f"""<main><section class="abre"><h1>Crafts de Path of Exile 2, etapa por etapa</h1><p>Vídeos e guias da comunidade explicados em português, com os custos e as buscas prontas no trade.</p></section>
{programa("")}<section class="lista"><h2>Análises</h2><ul>{linhas}</ul>{''.join(f'<h2>{e(g)}</h2><ul>{"".join(ls)}</ul>' for g, ls in grupos.items())}</section>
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
    indexa(f"guia-de-farm/{g['slug']}/", g["titulo"], "Guia de Farm", "", f"farm {g['menu']} {g['autor']}", f"{g['resumo']} {g['chamada']} {html}")
    linhas += f"""<li class="linha larga"><div class="foto"><img src="../img/farm/{g['capa']}" alt="" width="{larg}" height="{alt}"></div>
<div><h3><a href="{g['slug']}/">{e(g['titulo'])}</a></h3><p>{e(g['chamada'])}</p><p class="autor">Farm de {e(g['autor'])}, <a href="{g['video']}" target="_blank" rel="noopener">vídeo no YouTube</a></p></div>{fatos}</li>"""
desc = "Guias de farm de Path of Exile 2 em português, passo a passo, com imagens e animações das mecânicas."
corpo = f"""<main><section class="abre"><h1>Guia de Farm</h1><p>Estratégias da comunidade para ganhar moeda, explicadas passo a passo, com imagens e animações das mecânicas.</p></section>
<section class="lista"><ul>{linhas}</ul></section></main>"""
(RAIZ / "guia-de-farm/index.html").write_text(pagina(f"Guia de Farm | {SITE}", desc, corpo, "../", f"{URL}guia-de-farm/", menu_farm("../"), RODAPE_FARM), "utf-8")
(RAIZ / "busca.json").write_text(json.dumps(indice, ensure_ascii=False, separators=(",", ":")), "utf-8")
print(f"{len(analises)} análises, {len(crafts)} crafts e {len(farms)} farms gerados")
