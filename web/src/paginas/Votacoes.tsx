import {useMemo} from 'react';
import {dataCurta, linkMateria, linkVotacoes, plural, useArquivo, type Radar, type Votacao} from '../dados';
import {Carregando, Falhou} from './estados';

const LIMITE = 100;

function Nomes({lista}: {lista: string[]}) {
  return <>{lista.length ? lista.join(', ') : 'ninguém'}</>;
}

export function PaginaVotacoes({radar, busca}: {radar: Radar; busca: URLSearchParams}) {
  const todas = busca.get('todas') === '1';
  const votacoes = useArquivo<Votacao[]>('votacoes.json');
  const nome = (id: string) => radar.autores_nomes[id] ?? `parlamentar ${id}`;

  const lista = useMemo(() => {
    if (!votacoes.dado) return [];
    return votacoes.dado.filter((v) => v.data >= '2025-01-01' && (todas || v.nao > 0 || v.abstencoes > 0));
  }, [votacoes.dado, todas]);

  const total2025 = votacoes.dado?.filter((v) => v.data >= '2025-01-01').length ?? 0;

  return (
    <>
      <section className="abertura">
        <h1 className="titulo titulo--1">Como votaram</h1>
        <p className="texto">
          Cada votação registrada no plenário desde 2025, com o voto de cada vereador. A maioria é unânime, por isso começamos pelas que tiveram voto
          contrário ou abstenção.
        </p>
        <div className="filtros" role="group" aria-label="Quais votações mostrar">
          <a className="filtro" href="#/votacoes" aria-pressed={!todas} style={{display: 'inline-flex', alignItems: 'center', textDecoration: 'none'}}>
            Só as divididas
          </a>
          <a className="filtro" href="#/votacoes?todas=1" aria-pressed={todas} style={{display: 'inline-flex', alignItems: 'center', textDecoration: 'none'}}>
            Todas{total2025 ? ` (${total2025.toLocaleString('pt-BR')})` : ''}
          </a>
        </div>
      </section>

      <section className="secao" aria-label="Votações">
        {votacoes.erro && <Falhou mensagem={votacoes.erro} />}
        {!votacoes.dado && !votacoes.erro && <Carregando />}
        {votacoes.dado && (
          <>
            <p className="discreto">{plural(lista.length, 'votação', 'votações')}</p>
            <ul className="itens">
              {lista.slice(0, LIMITE).map((v) => {
                const por = (tipo: string) =>
                  Object.entries(v.votos)
                    .filter(([, x]) => x === tipo)
                    .map(([id]) => nome(id))
                    .sort((a, b) => a.localeCompare(b, 'pt-BR'));
                return (
                  <li key={v.id} className="item">
                    <div className="item__meta">
                      <span>{dataCurta(v.data)}</span>
                      <span>{v.resultado}</span>
                    </div>
                    <div className="item__texto">
                      <strong>{v.materia_nome || 'Matéria sem nome no sistema'}</strong>
                      {v.materia_ementa && `: ${v.materia_ementa.slice(0, 240)}${v.materia_ementa.length > 240 ? '…' : ''}`}
                    </div>
                    <div>
                      <span className="voto voto--sim">Sim, {v.sim}:</span> <Nomes lista={por('Sim')} />
                    </div>
                    {v.nao > 0 && (
                      <div>
                        <span className="voto voto--nao">Não, {v.nao}:</span> <Nomes lista={por('Não')} />
                      </div>
                    )}
                    {v.abstencoes > 0 && (
                      <div>
                        <span className="voto voto--outro">Abstenção, {v.abstencoes}:</span> <Nomes lista={por('Abstenção')} />
                      </div>
                    )}
                    <div className="item__meta">
                      {v.materia && <a href={linkMateria(v.materia)}>Abrir a matéria</a>}
                      {v.sessao && <a href={linkVotacoes(v.sessao)}>Ordem do dia da sessão</a>}
                    </div>
                  </li>
                );
              })}
            </ul>
            {lista.length > LIMITE && <p className="discreto">Mostrando as {LIMITE} mais recentes. A lista completa está em dados/votacoes.json.</p>}
          </>
        )}
      </section>
    </>
  );
}
