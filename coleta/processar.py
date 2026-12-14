"""Transforma os dados brutos do SAPL nos arquivos que o site lê.

Entrada: dados/bruto/*.json (coletar.py)
Saída:   web/public/dados/radar.json, propostas.json, votacoes.json
         dados/conferencia.json (números para conferência, ver conferir.py)

Regras de classificação: ver REGRAS abaixo e a página "Como funciona" do site.
"""
from __future__ import annotations

import json
import os
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
BRUTO = Path(os.environ.get("RADAR_BRUTO", RAIZ / "dados" / "bruto"))
SAIDA = Path(os.environ.get("RADAR_SAIDA", RAIZ / "web" / "public" / "dados"))
SAPL = "https://sapl.carpina.pe.leg.br"
LEGISLATURA_ATUAL = 2  # 24ª (2025-2028)


def ler(nome: str) -> list[dict]:
    return json.loads((BRUTO / f"{nome}.json").read_text(encoding="utf-8"))


def sem_acento(s: str) -> str:
    s = unicodedata.normalize("NFD", s or "")
    return "".join(c for c in s if unicodedata.category(c) != "Mn").lower()


def limpa(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "").replace(" ", " ")).strip()


# ---------------------------------------------------------------- regras
# Tipos de matéria do SAPL de Carpina (materia/tipomaterialegislativa)
TIPOS_VEREADOR = {1, 2, 4, 5, 6, 7, 9, 12, 13}  # o que um vereador apresenta
TIPOS_REQUERIMENTO = {2, 9}
TIPOS_LEI = {1, 4, 5, 6, 7, 12, 13}  # indicação (sugere projeto), PLC, PDL, resolução, LC, emenda LO, emenda

GRUPOS = {
    "melhoria": "Pedidos de melhoria",
    "cobranca": "Perguntas e cobranças",
    "homenagem": "Homenagens",
    "lei": "Propostas de lei",
    "outros": "Outros",
}

HOMENAGEM = [
    r"titulo de cidad", r"cidadao carpinense", r"cidada carpinense", r"cidadania carpinense",
    r"voto[s]? de aplauso", r"aplausos", r"voto[s]? de pesar", r"\bpesar\b", r"congratula",
    r"parabeniz", r"parabens", r"louvor", r"honra ao merito", r"medalha", r"comenda",
    r"homenage", r"denomina", r"\bdia municipal\b", r"semana municipal", r"calendario oficial",
    r"institui o dia\b", r"institui a semana", r"data comemorativa", r"voto[s]? de reconhecimento",
    r"mocao de reconhecimento", r"voto[s]? de felicita",
]
COBRANCA_INICIO = r"^(?:\s*(?:atraves|por meio|junto)[^,]*,)?\s*(apresente|encaminhe|envie|informe|preste|disponibilize|forneca|esclareca|remeta|justifique)"
COBRANCA = [r"informac", r"esclarec", r"prestacao de contas", r"relatorio", r"copia d", r"convoca",
            r"fiscaliza", r"justificativa", r"explicac", r"\bdados\b"]
MELHORIA = [
    r"providenc", r"calcament", r"paviment", r"saneament", r"ilumina", r"construc", r"reforma",
    r"instala", r"limpeza", r"capina", r"\bpoda", r"recupera", r"manutenc", r"drenag", r"asfalt",
    r"implanta", r"quebra.mola", r"redutor", r"sinaliza", r"tapa.buraco", r"buraco", r"viabiliz",
    r"medidas cabiveis", r"amplia", r"revitaliza", r"coleta", r"abastecimento", r"agua",
    r"melhoria", r"reparo", r"conserto", r"restaura", r"pintura", r"desobstru", r"retirada",
    r"aquisic", r"contrata", r"disponibiliz", r"criac", r"realizac", r"implementa",
]
SERVICOS = [
    ("Calçamento e asfalto", [r"calcament", r"paviment", r"asfalt", r"paralelepip", r"tapa.buraco", r"buraco", r"estrada", r"recapeamento"]),
    ("Saneamento, esgoto e drenagem", [r"saneament", r"esgoto", r"drenag", r"galeria", r"canaleta", r"pluvia", r"alagament"]),
    ("Iluminação", [r"ilumina", r"lampada", r"poste", r"luminaria", r"\bled\b"]),
    ("Limpeza e lixo", [r"limpeza", r"capina", r"\bpoda", r"coleta", r"lixo", r"residuo", r"entulho", r"metralha", r"terreno baldio"]),
    ("Água", [r"abastecimento", r"\bagua\b", r"compesa", r"poco", r"cisterna", r"caixa d"]),
    ("Trânsito e sinalização", [r"sinaliza", r"quebra.mola", r"redutor", r"lombada", r"semaforo", r"faixa de pedestre", r"transito", r"estacionamento", r"ciclovia"]),
    ("Saúde", [r"saude", r"\bubs\b", r"\bpsf\b", r"posto", r"hospital", r"medic", r"farmacia", r"caps\b", r"ambulancia", r"vacina"]),
    ("Educação e creche", [r"escola", r"creche", r"educac", r"ensino", r"aluno", r"estudant"]),
    ("Praça, esporte e lazer", [r"praca", r"quadra", r"campo", r"academia", r"esport", r"lazer", r"parque", r"ginasio"]),
    ("Segurança", [r"seguranca", r"policia", r"guarda", r"camera", r"videomonitor", r"ronda"]),
    ("Transporte", [r"transporte", r"onibus", r"parada", r"abrigo", r"moto.taxi", r"mototaxi"]),
]


def tem(padroes: list[str], texto: str) -> bool:
    return any(re.search(p, texto) for p in padroes)


def pedido(ementa_norm: str) -> str:
    """Trecho do requerimento que diz o que foi pedido (depois de 'no sentido de que ...')."""
    m = re.search(r"no sentido (?:de )?(?:que )?(?:o|a|os|as)? ?(?:mesm[oa]s?)?,?(.*)", ementa_norm)
    if m:
        return m.group(1)
    m = re.search(r"requer(?:em)?(.*)", ementa_norm)
    return m.group(1) if m else ementa_norm


def resumo(ementa: str) -> str:
    """O pedido em si, sem o cabeçalho protocolar do requerimento."""
    e = limpa(ementa)
    m = re.search(r"(?:no sentido (?:de )?(?:que )?|solicitando que |solicitando a |solicitando )(?:(?:o|a|os|as) )?(?:mesm[oa]s?)?\s*,?\s*(.+)", e, flags=re.I)
    if m and len(m.group(1)) > 15:
        r = re.sub(r"^(?:juntamente com|atrav[ée]s d[aoe]|por meio d[aoe])[^,]+,\s*", "", m.group(1), flags=re.I)
        return r[:1].upper() + r[1:]
    return e


def classificar(tipo: int, ementa: str) -> tuple[str, str | None]:
    e = sem_acento(ementa)
    if tem(HOMENAGEM, e):
        return "homenagem", None
    if tipo in TIPOS_LEI:
        return "lei", None
    if tipo in TIPOS_REQUERIMENTO:
        p = pedido(e)
        if re.search(COBRANCA_INICIO, p):
            return "cobranca", None
        if tem(MELHORIA, p):
            serv = next((nome for nome, pads in SERVICOS if tem(pads, p)), "Outros pedidos")
            return "melhoria", serv
        if tem(COBRANCA, p):
            return "cobranca", None
        if re.search(r"no sentido|oficiad", e) and len(p.strip()) > 15:
            serv = next((nome for nome, pads in SERVICOS if tem(pads, p)), "Outros pedidos")
            return "melhoria", serv
    return "outros", None


# ---------------------------------------------------------------- lugares
PREFIXOS_RUA = r"(?:rua|avenida|av\.|travessa|trav\.|estrada|rodovia|alameda|beco|vila|loteamento|conjunto habitacional|conjunto|condominio|sitio|engenho|corrego|povoado|distrito|comunidade|ruas projetadas|rua projetada)"


def _corta(s: str) -> str:
    s = re.split(r"\s*(?:,|;|\.(?:\s|$)|\(|\)| - | no bairro| bairro| localizad| situad| neste munic| deste munic| nesta cidade| em carpina| no municipio| do municipio| que | para | com | e da | e do | e na | e no | entre | proximo| ao lado| em frente| no loteamento| na comunidade| na localidade| no distrito| na zona)", s, maxsplit=1)[0]
    return s.strip(" .,-")


BAIRROS = {  # nome normalizado -> nome de exibição (bairros que aparecem nas proposições)
    "bairro novo": "Bairro Novo", "santo antonio": "Santo Antônio", "caja": "Cajá",
    "tres marias": "Três Marias", "carneiro leao": "Carneiro Leão", "senzala": "Senzala",
    "sao jose": "São José", "ipsep": "IPSEP", "lpsep": "IPSEP", "florestinha": "Florestinha",
    "jardim neopolis": "Jardim Neópolis", "santa cruz": "Santa Cruz", "nova santa cruz": "Santa Cruz",
    "cohab": "COHAB", "vila da cohab": "COHAB", "centro": "Centro", "madre rosa": "Madre Rosa",
    "sao sebastiao": "São Sebastião", "aparecida": "Aparecida", "nossa senhora aparecida": "Aparecida",
    "santa terezinha": "Santa Terezinha", "caramuru": "Caramuru", "mangueira": "Mangueira", "jua": "Juá",
    "cidade jardim": "Cidade Jardim", "novo horizonte": "Novo Horizonte", "guadalupe": "Guadalupe",
}
_SEM_BAIRRO = "bairro novo"  # "Bairro Novo" é o próprio nome


def _bairros(n: str) -> list[str]:
    achados = []
    if re.search(r"\bbairro novo\b", n):
        achados.append("Bairro Novo")
    for chave, nome in BAIRROS.items():
        if chave == _SEM_BAIRRO:
            continue
        k = re.escape(chave)
        contexto = rf"\bbairros?:? (?:d[aoe]s? |de )?(?:[\w ]+, )*{k}\b"
        if chave not in ("centro", "santa cruz", "aparecida", "mangueira", "jua", "sao jose", "santo antonio", "sao sebastiao", "santa terezinha", "novo horizonte", "guadalupe", "cidade jardim"):
            contexto += rf"|\b(?:n[oa]|d[oa]|em|ao|a) {k}\b"
        if re.search(contexto, n):
            achados.append(nome)
    return list(dict.fromkeys(achados))


LOGRADOURO = r"(?:rua|avenida|av\.|travessa|trav\.|estrada|rodovia|alameda|beco)"


NOMES_RUAS: dict[str, str] = {}  # chave normalizada -> nome como escrito na proposição (com acentos)
_MINUSC = {"de", "da", "do", "das", "dos", "e"}


def _chave_rua(s: str) -> str:
    s = re.sub(r"\boswaldo\b", "osvaldo", s)
    s = re.sub(r" de pernambuco$", "", s)
    return re.sub(r"\s+", " ", s).strip()


def _exibe(s: str) -> str:
    ps = s.split(" ")
    return " ".join(w if (w.isupper() and len(w) > 1) or (w.lower() in _MINUSC and i) else w[:1].upper() + w[1:].lower() for i, w in enumerate(ps))


def lugares(ementa: str) -> dict:
    original = limpa(ementa)
    n = sem_acento(original)
    mesmo_tamanho = len(n) == len(original)
    ruas = []
    for m in re.finditer(rf"\b({LOGRADOURO}) (.{{2,80}})", n):
        nome = _corta(m.group(2))
        nome = re.sub(r"^(?:d[aoe]s? |de )", "", nome) if m.group(1) != "rua" else nome
        if 2 < len(nome) <= 60 and not re.match(r"(municipal|de saude|estadual|federal|e |principal|centra)", nome):
            tipo = {"av.": "avenida", "trav.": "travessa"}.get(m.group(1), m.group(1))
            chave = _chave_rua(f"{tipo} {nome}")
            ruas.append(chave)
            if chave not in NOMES_RUAS:
                ini = m.start(2) + m.group(2).find(nome)
                bruto = original[ini:ini + len(nome)] if mesmo_tamanho else nome
                NOMES_RUAS[chave] = _exibe(f"{tipo} {bruto}")
    return {"bairros": _bairros(n), "ruas": list(dict.fromkeys(ruas))}


# ---------------------------------------------------------------- principal
def main() -> int:
    parl = {p["id"]: p for p in ler("parlamentares__parlamentar")}
    mandatos = ler("parlamentares__mandato")
    partidos = {p["id"]: p["sigla"] for p in ler("parlamentares__partido")}
    filiacoes = defaultdict(list)
    for f in ler("parlamentares__filiacao"):
        filiacoes[f["parlamentar"]].append(f)
    autores = {a["id"]: a for a in ler("base__autor")}
    tipos = {t["id"]: t for t in ler("materia__tipomaterialegislativa")}
    materias = {m["id"]: m for m in ler("materia__materialegislativa")}
    autorias = ler("materia__autoria")
    sessoes = {s["id"]: s for s in ler("sessao__sessaoplenaria")}
    tipos_sessao = {t["id"]: t["nome"] for t in ler("sessao__tiposessaoplenaria")}
    presencas = ler("sessao__sessaoplenariapresenca")
    presencas_od = ler("sessao__presencaordemdia")
    justificativas = ler("sessao__justificativaausencia")
    registros = {r["id"]: r for r in ler("sessao__registrovotacao")}
    votos = ler("sessao__votoparlamentar")
    ordens = {o["id"]: o for o in ler("sessao__ordemdia")}
    expedientes = {o["id"]: o for o in ler("sessao__expedientemateria")}
    resultados = {r["id"]: r["nome"] for r in ler("sessao__tiporesultadovotacao")}

    hoje = date.today().isoformat()

    # autor (base/autor) -> parlamentar
    autor_parl = {a["id"]: a["object_id"] for a in autores.values() if a.get("content_type") == 2 or (a.get("autor_related") or {}).get("value") == a.get("object_id") and a["object_id"] in parl and a.get("tipo") == 2}
    autor_nome = {a["id"]: a["nome"] for a in autores.values()}

    autoria_por_materia = defaultdict(list)
    for au in sorted(autorias, key=lambda x: (not x.get("primeiro_autor"), x["id"])):
        autoria_por_materia[au["materia"]].append(au["autor"])

    # ------------------------------------------------ propostas
    propostas = []
    for m in materias.values():
        if m["tipo"] not in TIPOS_VEREADOR:
            continue
        ementa = limpa(m["ementa"])
        grupo, servico = classificar(m["tipo"], ementa)
        auts = autoria_por_materia.get(m["id"], [])
        item = {
            "id": m["id"],
            "tipo": tipos[m["tipo"]]["descricao"],
            "sigla": tipos[m["tipo"]]["sigla"],
            "numero": m["numero"],
            "ano": m["ano"],
            "data": m["data_apresentacao"],
            "ementa": ementa,
            "resumo": resumo(ementa) if m["tipo"] in TIPOS_REQUERIMENTO else ementa,
            "grupo": grupo,
            "autores": [autor_parl[a] for a in auts if a in autor_parl],
            "outros_autores": [autor_nome[a] for a in auts if a not in autor_parl and a in autor_nome],
            "resultado": limpa(m.get("resultado") or ""),
        }
        if servico:
            item["servico"] = servico
        if grupo in ("melhoria", "cobranca", "outros"):
            item.update(lugares(ementa))
        propostas.append(item)
    propostas.sort(key=lambda p: (p["data"] or "", p["id"]), reverse=True)

    # ------------------------------------------------ problemas que voltam
    grupos_rep = defaultdict(list)
    for p in propostas:
        if p["grupo"] != "melhoria":
            continue
        for tipo_lugar, lugar in [("rua", r) for r in p.get("ruas", [])]:
            if re.search(r"projetad|^\w+ (?:\d+|[a-z]\d*|sem nome)$", lugar):
                continue  # nomes genéricos demais para cruzar
            grupos_rep[(tipo_lugar, lugar, p["servico"])].append(p["id"])
    repetidos = []
    for (tipo_lugar, lugar, serv), ids in grupos_rep.items():
        ids = list(dict.fromkeys(ids))
        if len(ids) >= 2:
            ps = sorted((next(x for x in propostas if x["id"] == i) for i in ids), key=lambda x: x["data"] or "")
            repetidos.append({
                "lugar": lugar, "tipo_lugar": tipo_lugar, "servico": serv, "vezes": len(ids),
                "propostas": [x["id"] for x in ps],
                "primeira": ps[0]["data"], "ultima": ps[-1]["data"],
            })
    repetidos.sort(key=lambda r: (-r["vezes"], r["ultima"] or ""), reverse=False)

    # ------------------------------------------------ presença
    pres_por_sessao = defaultdict(set)
    for pr in presencas:
        pres_por_sessao[pr["sessao_plenaria"]].add(pr["parlamentar"])
    pres_od_por_sessao = defaultdict(set)
    for pr in presencas_od:
        pres_od_por_sessao[pr["sessao_plenaria"]].add(pr["parlamentar"])
    just = defaultdict(set)
    for j in justificativas:
        just[j["sessao_plenaria"]].add(j["parlamentar"])

    sessoes_lista = []
    for s in sorted(sessoes.values(), key=lambda s: (s["data_inicio"], s["id"])):
        if s["data_inicio"] > hoje:
            continue
        sessoes_lista.append({
            "id": s["id"], "data": s["data_inicio"], "nome": s["__str__"],
            "tipo": tipos_sessao.get(s["tipo"], ""), "legislatura": s["legislatura"],
            "com_registro": bool(pres_por_sessao.get(s["id"])),
            "presentes": len(pres_por_sessao.get(s["id"], ())),
        })

    # ------------------------------------------------ votações nominais
    votos_por_reg = defaultdict(dict)
    for v in votos:
        votos_por_reg[v["votacao"]][v["parlamentar"]] = v["voto"]
    votacoes = []
    for rid, r in registros.items():
        item_pauta = ordens.get(r.get("ordem")) or expedientes.get(r.get("expediente"))
        sid = item_pauta["sessao_plenaria"] if item_pauta else None
        mat = materias.get(r.get("materia"))
        vs = votos_por_reg.get(rid, {})
        votacoes.append({
            "id": rid,
            "sessao": sid,
            "data": (r.get("data_hora") or "")[:10],
            "materia": r.get("materia"),
            "materia_nome": (mat or {}).get("__str__", ""),
            "materia_ementa": limpa((mat or {}).get("ementa", ""))[:400],
            "materia_tipo": tipos.get((mat or {}).get("tipo"), {}).get("sigla", ""),
            "resultado": resultados.get(r.get("tipo_resultado_votacao"), ""),
            "sim": r["numero_votos_sim"], "nao": r["numero_votos_nao"], "abstencoes": r["numero_abstencoes"],
            "votos": {str(k): v for k, v in vs.items()},
        })
    votacoes.sort(key=lambda v: (v["data"], v["id"]), reverse=True)
    votou_na_sessao = defaultdict(set)
    for v in votacoes:
        if v["sessao"]:
            votou_na_sessao[v["sessao"]].update(int(k) for k in v["votos"])
    votou_de_fato = defaultdict(set)
    for v in votacoes:
        if v["sessao"]:
            votou_de_fato[v["sessao"]].update(int(k) for k, x in v["votos"].items() if x in ("Sim", "Não", "Abstenção"))
    membros = defaultdict(set)
    for sid, ps_ in pres_por_sessao.items():
        membros[sid] |= ps_
    for sid, ps_ in votou_na_sessao.items():
        membros[sid] |= ps_

    # ------------------------------------------------ vereadores
    conferencia = {"presenca": [], "avisos": []}
    sem_exercicio = []
    vereadores = []
    for mand in mandatos:
        if mand["legislatura"] != LEGISLATURA_ATUAL:
            continue
        pid = mand["parlamentar"]
        p = parl[pid]
        ini, fim = mand["data_inicio_mandato"], mand["data_fim_mandato"] or "9999-12-31"
        filis = sorted(filiacoes.get(pid, []), key=lambda f: f["data"] or "")
        partido = partidos.get(filis[-1]["partido"]) if filis else None
        # presença: só sessões dentro do período em exercício e com algum registro de presença.
        # O SAPL não registra licenças nem a troca por suplente (todo mandato vai de 2025 a 2028),
        # então o período em exercício é ESTIMADO: da primeira à última sessão em que o vereador
        # aparece (presença ou registro de voto, inclusive "Não votou"); se o SAPL o marca como
        # ativo, vai até a última sessão com registro.
        dentro = [s for s in sessoes_lista if ini <= s["data"] <= min(fim, hoje)]
        aparece = [s for s in dentro if pid in membros[s["id"]]]
        com_reg_todas = [s for s in dentro if s["com_registro"]]
        if aparece:
            primeira = aparece[0]["data"]
            ultima = com_reg_todas[-1]["data"] if p.get("ativo") and com_reg_todas else aparece[-1]["data"]
        else:
            primeira = ultima = None
        exercicio = [s for s in dentro if primeira and primeira <= s["data"] <= ultima]
        com_reg = [s for s in exercicio if s["com_registro"]]
        votou_sem_presenca = [s for s in com_reg if pid in votou_de_fato[s["id"]] and pid not in pres_por_sessao[s["id"]]]
        for s in votou_sem_presenca:
            conferencia["avisos"].append(f"{p['nome_parlamentar']}: votou (Sim/Não/Abstenção) mas não está na lista de presença da sessão {s['id']} ({s['data']})")
        presente = [s for s in com_reg if pid in pres_por_sessao[s["id"]]]
        ausente = [s for s in com_reg if pid not in pres_por_sessao[s["id"]]]
        justificadas = [s for s in ausente if pid in just[s["id"]]]
        presente_od = [s for s in com_reg if pid in pres_od_por_sessao.get(s["id"], ())]
        presente_od = [s for s in com_reg if pid in pres_od_por_sessao.get(s["id"], ())]
        conferencia["presenca"].append({
            "id": pid, "nome": p["nome_parlamentar"], "sessoes_com_registro": len(com_reg),
            "presente_abertura": len(presente), "presente_ordem_do_dia": len(presente_od),
        })
        minhas = [x for x in propostas if pid in x["autores"] and ini <= (x["data"] or "") <= fim]
        if not aparece and not minhas:
            sem_exercicio.append({"id": pid, "nome": limpa(p["nome_parlamentar"]), "partido": partido})
            continue
        cont = Counter(x["grupo"] for x in minhas)
        meus_votos = Counter()
        for v in votacoes:
            if str(pid) in v["votos"] and (not primeira or primeira <= v["data"] <= ultima or v["data"] > ultima):
                meus_votos[v["votos"][str(pid)]] += 1
        vereadores.append({
            "id": pid,
            "nome": limpa(p["nome_parlamentar"]),
            "nome_completo": limpa(p["nome_completo"]),
            "partido": partido,
            "foto": f"fotos/{pid}.jpg" if p.get("fotografia") else None,
            "em_exercicio": bool(p.get("ativo")),
            "mandato": {"inicio": ini, "fim": mand["data_fim_mandato"], "titular": mand["titular"]},
            "presenca": {
                "sessoes_com_registro": len(com_reg),
                "sessoes_sem_registro": len(exercicio) - len(com_reg),
                "exercicio_estimado": {"primeira": primeira, "ultima": ultima},
                "presente": len(presente),
                "ausente": len(ausente),
                "ausencias_justificadas": len(justificadas),
                "votou_sem_presenca": [s["id"] for s in votou_sem_presenca],
                "ausencias": [s["id"] for s in ausente],
            },
            "propostas": {g: cont.get(g, 0) for g in GRUPOS},
            "total_propostas": len(minhas),
            "votos": dict(meus_votos),
        })
    vereadores.sort(key=lambda v: (not v["em_exercicio"], sem_acento(v["nome"])))

    # ------------------------------------------------ checagens de sanidade
    erros = []
    if len(vereadores) < 13:
        erros.append(f"só {len(vereadores)} vereadores na legislatura atual")
    if len(propostas) < 500:
        erros.append(f"só {len(propostas)} propostas")
    if len(votacoes) < 300:
        erros.append(f"só {len(votacoes)} votações")
    if sum(1 for s in sessoes_lista if s["com_registro"]) < 30:
        erros.append("poucas sessões com presença registrada")
    if erros:
        print("DADOS ESTRANHOS, nada foi publicado:\n- " + "\n- ".join(erros), file=sys.stderr)
        return 2

    coleta = json.loads((BRUTO / "_coleta.json").read_text(encoding="utf-8"))
    SAIDA.mkdir(parents=True, exist_ok=True)
    radar = {
        "atualizado_em": coleta["quando"],
        "fonte": SAPL,
        "legislatura": "24ª legislatura (2025 a 2028)",
        "grupos": GRUPOS,
        "vereadores": vereadores,
        "sem_exercicio": sem_exercicio,
        "sessoes_legislatura_sem_registro": [s["id"] for s in sessoes_lista if s["legislatura"] == LEGISLATURA_ATUAL and not s["com_registro"]],
        "sessoes": sessoes_lista,
        "autores_nomes": {str(k): limpa(v["nome_parlamentar"]) for k, v in parl.items()},
        "repetidos": repetidos,
        "conferencia_presenca": conferencia["presenca"],
        "nomes_ruas": {k: v for k, v in NOMES_RUAS.items() if any(k in p.get("ruas", []) for p in propostas)},
    }
    escreve = lambda nome, obj: (SAIDA / nome).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    escreve("radar.json", radar)
    escreve("propostas.json", propostas)
    escreve("votacoes.json", votacoes)
    (BRUTO.parent / "conferencia.json").write_text(json.dumps(conferencia, ensure_ascii=False, indent=1), encoding="utf-8")

    print(f"vereadores {len(vereadores)} · propostas {len(propostas)} · votações {len(votacoes)} · repetidos {len(repetidos)}")
    print("grupos:", Counter(p["grupo"] for p in propostas))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
