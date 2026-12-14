import {useMemo, useState} from 'react';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {
  dataCurta,
  dataLonga,
  linkMateria,
  linkParlamentar,
  linkPresenca,
  plural,
  useArquivo,
  type Grupo,
  type Proposta,
  type Radar,
  type Votacao,
} from '../dados';
import {FotoVereador} from './Inicio';
import {Carregando, Falhou} from './estados';

const ORDEM_GRUPOS: Grupo[] = ['melhoria', 'cobranca', 'lei', 'homenagem', 'outros'];
const EXPLICA: Record<Grupo, string> = {
  melhoria: 'Pedidos à Prefeitura para fazer algo: calçamento, iluminação, posto de saúde, creche',
  cobranca: 'Pedidos de informação e cobranças de explicação ou de documentos',
  lei: 'Projetos de lei, de resolução, emendas e indicações de projeto',
  homenagem: 'Títulos de cidadão, votos de aplauso ou pesar, nomes de rua, datas comemorativas',
  outros: 'O que não se encaixa nos grupos acima',
};

export function ItemProposta({p, autores}: {p: Proposta; autores?: string}) {
  return (
    <li className="item">
      <div className="item__meta">
        <span>
          {p.tipo} nº {p.numero}/{p.ano}
        </span>
        <span>{dataCurta(p.data)}</span>
        {p.servico && <span>{p.servico}</span>}
      </div>
      <div className="item__texto">{p.resumo}</div>
      {autores && <div className="discreto">Autoria: {autores}</div>}
      <a className="discreto" href={linkMateria(p.id)}>
        Abrir no sistema da Câmara
      </a>
    </li>
  );
}

function classeVoto(v: string) {
  if (v === 'Sim') return 'voto voto--sim';
  if (v === 'Não') return 'voto voto--nao';
  return 'voto voto--outro';
}

export function PaginaVereador({radar, id}: {radar: Radar; id: number}) {
  const v = radar.vereadores.find((x) => x.id === id);
  const propostas = useArquivo<Proposta[]>('propostas.json');
  const votacoes = useArquivo<Votacao[]>('votacoes.json');
  const [verAusencias, setVerAusencias] = useState(false);

  const minhas = useMemo(() => {
    if (!propostas.dado || !v) return [];
    const ini = v.mandato.inicio;
    return propostas.dado.filter((p) => p.autores.includes(v.id) && (p.data ?? '') >= ini);
  }, [propostas.dado, v]);

  const divididas = useMemo(() => {
    if (!votacoes.dado || !v) return [];
    return votacoes.dado.filter((x) => (x.nao > 0 || x.abstencoes > 0) && x.votos[String(v.id)]);
  }, [votacoes.dado, v]);

  if (!v) {
    return (
      <section className="secao">
        <h1 className="titulo titulo--2">Vereador não encontrado</h1>
        <p className="texto">
          <a href="#/">Voltar para a lista</a>
        </p>
      </section>
    );
  }

  const p = v.presenca;
  const sessoes = new Map(radar.sessoes.map((s) => [s.id, s]));
  const votos = v.votos;
  const exercicio = p.exercicio_estimado;

  return (
    <>
      <div className="ficha">
        <FotoVereador v={v} grande />
        <div>
          <a className="discreto" href="#/">
            Todos os vereadores
          </a>
          <h1 className="titulo titulo--1">{v.nome}</h1>
          <p className="texto">
            {v.nome_completo}, {v.partido ?? 'partido não informado'}. {v.em_exercicio ? 'Em exercício.' : 'Não está mais em exercício, segundo o SAPL.'}
          </p>
          <a className="discreto" href={linkParlamentar(v.id)}>
            Ficha oficial no sistema da Câmara
          </a>
        </div>
      </div>

      <section className="secao" aria-labelledby="t-presenca">
        <div className="secao__cabeca">
          <h2 className="titulo titulo--2" id="t-presenca">
            Presença
          </h2>
          <span className="discreto">
            De {dataLonga(exercicio.primeira)} a {dataLonga(exercicio.ultima)}
          </span>
        </div>
        <div className="figuras">
          <div className="figura">
            <span className="figura__valor">
              {p.presente} de {p.sessoes_com_registro}
            </span>
            <span>sessões com presença registrada</span>
          </div>
          <div className="figura">
            <span className="figura__valor">{p.ausente}</span>
            <span>
              sessões sem presença registrada, {plural(p.ausencias_justificadas, 'com justificativa', 'com justificativa')}
            </span>
          </div>
        </div>
        {p.votou_sem_presenca.length > 0 && (
          <p className="aviso" style={{marginTop: 'var(--space-5)'}}>
            Em {plural(p.votou_sem_presenca.length, 'dessas sessões', 'dessas sessões')} o sistema mostra {v.nome} votando, mas não na lista de
            presença. Pode ser erro de registro da Câmara. Contamos como o sistema mostra: sem presença.
          </p>
        )}
        <p className="texto discreto" style={{marginTop: 'var(--space-4)'}}>
          O período é estimado: o sistema da Câmara não informa licenças nem trocas de suplente, então contamos da primeira à última sessão em que{' '}
          {v.nome} aparece. Sessão sem nenhuma presença registrada não entra na conta.
        </p>
        {p.ausencias.length > 0 && (
          <Collapsible
            trigger={`Ver as ${plural(p.ausencias.length, 'sessão', 'sessões')} sem presença`}
            defaultIsOpen={false}
            isOpen={verAusencias}
            onOpenChange={setVerAusencias}>
            <ul className="itens">
              {p.ausencias.map((sid) => {
                const s = sessoes.get(sid);
                return (
                  <li key={sid} className="item">
                    <span>
                      {dataCurta(s?.data)}, {s?.nome}
                    </span>
                    <a className="discreto" href={linkPresenca(sid)}>
                      Lista de presença oficial
                    </a>
                  </li>
                );
              })}
            </ul>
          </Collapsible>
        )}
      </section>

      <section className="secao" aria-labelledby="t-propostas">
        <div className="secao__cabeca">
          <h2 className="titulo titulo--2" id="t-propostas">
            Propostas
          </h2>
          <span className="discreto">{plural(v.total_propostas, 'proposta desde 2025', 'propostas desde 2025')}</span>
        </div>
        {propostas.erro && <Falhou mensagem={propostas.erro} />}
        {!propostas.dado && !propostas.erro && <Carregando linhas={4} />}
        {propostas.dado &&
          ORDEM_GRUPOS.map((g) => {
            const lista = minhas.filter((x) => x.grupo === g);
            return (
              <details key={g} className="grupo">
                <summary>
                  <span>
                    {radar.grupos[g]}
                    <span className="discreto" style={{display: 'block', fontWeight: 400}}>
                      {EXPLICA[g]}
                    </span>
                  </span>
                  <span className="grupo__conta">{lista.length}</span>
                </summary>
                {lista.length ? (
                  <ul className="itens">
                    {lista.map((x) => (
                      <ItemProposta key={x.id} p={x} />
                    ))}
                  </ul>
                ) : (
                  <p className="discreto">Nenhuma neste grupo.</p>
                )}
              </details>
            );
          })}
      </section>

      <section className="secao" aria-labelledby="t-votos">
        <div className="secao__cabeca">
          <h2 className="titulo titulo--2" id="t-votos">
            Votos
          </h2>
          <a href="#/votacoes">Todas as votações</a>
        </div>
        <div className="figuras">
          {(['Sim', 'Não', 'Abstenção', 'Não Votou'] as const).map((k) => (
            <div className="figura" key={k}>
              <span className="figura__valor">{(votos[k] ?? 0).toLocaleString('pt-BR')}</span>
              <span>{k === 'Não Votou' ? 'não votou (inclui quando estava ausente)' : k === 'Abstenção' ? 'abstenções' : `votos ${k.toLowerCase()}`}</span>
            </div>
          ))}
        </div>
        <h3 className="titulo titulo--3" style={{marginTop: 'var(--space-6)', marginBottom: 'var(--space-2)'}}>
          Votações em que a Câmara não votou toda igual
        </h3>
        <p className="texto discreto">A maioria das votações é unânime. Aqui estão as que tiveram voto contrário ou abstenção.</p>
        {votacoes.erro && <Falhou mensagem={votacoes.erro} />}
        {!votacoes.dado && !votacoes.erro && <Carregando linhas={3} />}
        {votacoes.dado && (
          <ul className="itens">
            {divididas.map((x) => {
              const meu = x.votos[String(v.id)];
              return (
                <li key={x.id} className="item">
                  <div className="item__meta">
                    <span>{dataCurta(x.data)}</span>
                    <span>{x.resultado}</span>
                    <span className="numero">
                      {x.sim} sim, {x.nao} não, {x.abstencoes} abst.
                    </span>
                  </div>
                  <div className="item__texto">
                    <strong>{x.materia_nome}</strong>
                    {x.materia_ementa && `: ${x.materia_ementa.slice(0, 220)}${x.materia_ementa.length > 220 ? '…' : ''}`}
                  </div>
                  <div>
                    Voto de {v.nome}: <span className={classeVoto(meu)}>{meu === 'Não Votou' ? 'não votou' : meu}</span>
                  </div>
                  {x.materia && (
                    <a className="discreto" href={linkMateria(x.materia)}>
                      Abrir a matéria no sistema da Câmara
                    </a>
                  )}
                </li>
              );
            })}
            {divididas.length === 0 && <li className="discreto">Nenhuma votação dividida com registro deste vereador.</li>}
          </ul>
        )}
      </section>
    </>
  );
}
