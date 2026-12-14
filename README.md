# Radar Carpina

O que cada vereador de Carpina (PE) faz: presença nas sessões, propostas e votos, só com dados oficiais do
[SAPL da Câmara Municipal](https://sapl.carpina.pe.leg.br). Sem nota e sem opinião: cada número tem o link
para a fonte.

Feito seguindo o manual "Como criar o Radar da sua cidade" (radarptlandia.org).

## O que tem no site

- **Vereadores**: presença, propostas separadas em grupos (pedidos de melhoria, perguntas e cobranças,
  propostas de lei, homenagens, outros) e votos de cada um.
- **Sua rua**: busca por rua ou bairro em todos os pedidos desde 2023, e as ruas que receberam o mesmo
  tipo de pedido mais de uma vez.
- **Votações**: o voto de cada vereador, começando pelas votações que não foram unânimes.
- **Como funciona**: as regras, o que é estimativa e a conferência da presença com uma segunda lista oficial.

## Como funciona por dentro

```
coleta/coletar.py    baixa a API pública do SAPL (devagar, 1 requisição por vez) para dados/bruto/
coleta/processar.py  classifica, cruza e confere; grava web/public/dados/*.json
web/                 site estático (React + Astryx), lê os JSON
.github/workflows/   robô diário: coleta, confere, monta e publica no GitHub Pages
```

O robô não publica se a coleta vier incompleta (menos itens do que a API anuncia) ou se os números
estiverem estranhos (poucos vereadores, propostas ou votações). Nesse caso o site continua com a última
versão boa.

Para rodar no seu computador:

```sh
python3 coleta/coletar.py      # ~6 minutos
python3 coleta/processar.py
cd web && npm install && npm run dev
```

## Publicar no Easypanel

O `Dockerfile` monta o site e serve com Caddy na porta 80. Dentro do container, um laço roda a coleta
todo dia às 03h30 (horário de Recife, `HORA_COLETA`) e só troca os dados se tudo vier completo e
conferido. O site sobe na hora com os dados que vieram na imagem e faz uma primeira atualização 1 minuto
depois.

No Easypanel: crie um App, em Source escolha este repositório do GitHub (branch `main`, build por
Dockerfile), em Domains aponte o domínio para a porta 80. Opcional: um volume em `/data` guarda os dados
brutos da última coleta entre reinícios.

Alternativa gratuita: o workflow `.github/workflows/radar.yml` publica no GitHub Pages (hoje só manual).

## Cuidados

- Só dado oficial; a mesma regra para todos os vereadores.
- Presença: sessão sem nenhuma presença registrada não conta como falta. O SAPL não registra licenças
  nem trocas de suplente, então o período em exercício é estimado pela primeira e última sessão em que o
  vereador aparece. O site diz isso ao lado do número.
- O site não mostra telefone nem e-mail de ninguém.
- Achou um erro? Abra uma issue neste repositório.

## Para outra cidade

Se a Câmara usa o SAPL, troque `BASE` em `coleta/coletar.py`, os tipos de matéria em `coleta/processar.py`
(`TIPOS_*`) e a lista de bairros (`BAIRROS`).

## Créditos

Design com [Hallmark](https://github.com/Nutlope/hallmark) (tema Formwork), [Astryx](https://github.com/meta/astryx),
figura [Hairline](https://github.com/lucasmarkes/hairline) e revisão com [unslop](https://github.com/heydamir/unslop)
(CC BY 4.0, de Damir Sokolovsky). Licença do código: AGPL-3.0.
