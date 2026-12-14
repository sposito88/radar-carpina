"""Baixa os dados abertos do SAPL da Câmara Municipal de Carpina-PE.

Coleta devagar (uma requisição por vez, pausa entre páginas) e se identifica.
Grava um JSON por recurso em dados/bruto/. Só troca o arquivo antigo quando a
nova coleta vier completa (mesmo total que a API anunciou).

Uso: python coleta/coletar.py
"""
from __future__ import annotations

import json
import os
import sys
import time
import urllib.request
from pathlib import Path

BASE = "https://sapl.carpina.pe.leg.br/api"
UA = "radar-carpina/1.0 (projeto civico sem fins lucrativos; coleta 1 req/s)"
PAUSA = 0.6
RAIZ = Path(__file__).resolve().parent.parent
DESTINO = Path(os.environ.get("RADAR_BRUTO", RAIZ / "dados" / "bruto"))

RECURSOS = [
    "parlamentares/parlamentar",
    "parlamentares/mandato",
    "parlamentares/legislatura",
    "parlamentares/sessaolegislativa",
    "parlamentares/filiacao",
    "parlamentares/partido",
    "parlamentares/composicaomesa",
    "parlamentares/cargomesa",
    "base/autor",
    "materia/tipomaterialegislativa",
    "materia/materialegislativa",
    "materia/autoria",
    "sessao/tiposessaoplenaria",
    "sessao/sessaoplenaria",
    "sessao/sessaoplenariapresenca",
    "sessao/presencaordemdia",
    "sessao/justificativaausencia",
    "sessao/tiporesultadovotacao",
    "sessao/registrovotacao",
    "sessao/votoparlamentar",
    "sessao/ordemdia",
    "sessao/expedientemateria",
    "norma/tiponormajuridica",
    "norma/normajuridica",
    "norma/autorianorma",
]


def baixar(url: str, tentativas: int = 4) -> dict:
    for n in range(tentativas):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # noqa: BLE001
            espera = 5 * (n + 1)
            print(f"  erro {e!r}; nova tentativa em {espera}s", file=sys.stderr)
            time.sleep(espera)
    raise RuntimeError(f"falhou: {url}")


def coletar(recurso: str) -> list[dict]:
    url = f"{BASE}/{recurso}/?page_size=100&o=id&page=1"
    itens: list[dict] = []
    total = None
    while url:
        d = baixar(url)
        pag = d.get("pagination", {})
        total = pag.get("total_entries", total)
        itens.extend(d.get("results", []))
        nxt = pag.get("next_page")
        url = f"{BASE}/{recurso}/?page_size=100&o=id&page={nxt}" if nxt else None
        time.sleep(PAUSA)
    # remove duplicados (a ordenação da API pode mudar entre páginas)
    vistos = {}
    for it in itens:
        vistos[it.get("id")] = it
    itens = list(vistos.values())
    if total is not None and len(itens) < total:
        raise RuntimeError(f"{recurso}: veio {len(itens)} de {total}")
    return itens


def baixar_fotos() -> None:
    """Foto oficial de cada vereador da legislatura atual (fotografia do SAPL)."""
    pasta = Path(os.environ.get("RADAR_FOTOS", RAIZ / "web" / "public" / "fotos"))
    pasta.mkdir(parents=True, exist_ok=True)
    parl = json.loads((DESTINO / "parlamentares__parlamentar.json").read_text(encoding="utf-8"))
    mand = json.loads((DESTINO / "parlamentares__mandato.json").read_text(encoding="utf-8"))
    atuais = {m["parlamentar"] for m in mand if m["legislatura"] == 2}
    for p in parl:
        url = p.get("fotografia")
        destino = pasta / f"{p['id']}.jpg"
        if p["id"] not in atuais or not url or destino.exists():
            continue
        try:
            req = urllib.request.Request(url.replace("http://", "https://"), headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                destino.write_bytes(r.read())
        except Exception as e:  # noqa: BLE001
            print(f"  foto {p['id']}: {e!r}", file=sys.stderr)
        time.sleep(PAUSA)


def main() -> int:
    DESTINO.mkdir(parents=True, exist_ok=True)
    falhas = []
    escolhidos = [r for r in RECURSOS if not sys.argv[1:] or r in sys.argv[1:]]
    for rec in escolhidos:
        try:
            itens = coletar(rec)
        except Exception as e:  # noqa: BLE001
            print(f"FALHA {rec}: {e}", file=sys.stderr)
            falhas.append(rec)
            continue
        arq = DESTINO / (rec.replace("/", "__") + ".json")
        tmp = arq.with_suffix(".tmp")
        tmp.write_text(json.dumps(itens, ensure_ascii=False), encoding="utf-8")
        tmp.replace(arq)
        print(f"{rec}: {len(itens)}")
    if not sys.argv[1:]:
        baixar_fotos()
    (DESTINO / "_coleta.json").write_text(
        json.dumps({"quando": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "falhas": falhas}, ensure_ascii=False),
        encoding="utf-8",
    )
    return 1 if falhas else 0


if __name__ == "__main__":
    raise SystemExit(main())
