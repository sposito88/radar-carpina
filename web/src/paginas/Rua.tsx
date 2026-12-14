import {useMemo} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {normaliza, nomeAutores, plural, useArquivo, type Proposta, type Radar} from '../dados';
import {BuscaRua} from './Inicio';
import {Placa} from './Placa';
import {ItemProposta} from './Vereador';
import {Carregando, Falhou, NadaEncontrado} from './estados';

const LIMITE = 80;

export function PaginaRua({radar, busca}: {radar: Radar; busca: URLSearchParams}) {
  const q = busca.get('q') ?? '';
  const propostas = useArquivo<Proposta[]>('propostas.json');
  const termos = normaliza(q)
    .replace(/^(rua|avenida|av\.?|travessa|bairro|loteamento)\s+/, '')
    .split(' ')
    .filter((t) => t.length > 1 && !['de', 'da', 'do', 'das', 'dos', 'e'].includes(t));

  const achados = useMemo(() => {
    if (!propostas.dado || !termos.length) return [];
    return propostas.dado.filter((p) => {
      if (p.grupo !== 'melhoria' && p.grupo !== 'cobranca' && p.grupo !== 'outros') return false;
      const alvo = normaliza(`${p.ementa} ${(p.bairros ?? []).join(' ')}`);
      return termos.every((t) => alvo.includes(t));
    });
  }, [propostas.dado, q]);

  const repetidos = useMemo(() => {
    if (!termos.length) return radar.repetidos;
    const porId = new Map((propostas.dado ?? []).map((p) => [p.id, p]));
    return radar.repetidos.filter((r) => {
      const bairros = r.propostas.flatMap((id) => porId.get(id)?.bairros ?? []);
      const nome = normaliza(`${r.lugar} ${radar.nomes_ruas[r.lugar] ?? ''} ${bairros.join(' ')}`);
      return termos.every((t) => nome.includes(t));
    });
  }, [radar, q, propostas.dado]);

  const bairros = useMemo(() => {
    if (!propostas.dado) return [];
    const c = new Map<string, number>();
    for (const p of propostas.dado) for (const b of p.bairros ?? []) c.set(b, (c.get(b) ?? 0) + 1);
    return [...c.entries()].filter(([, n]) => n >= 3).sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'));
  }, [propostas.dado]);

  return (
    <>
      <section className="abertura">
        <h1 className="titulo titulo--1">{q ? q : 'O que pediram para a sua rua'}</h1>
        <BuscaRua inicial={q} key={q} autoFocus={!q} />
        {bairros.length > 0 && (
          <nav className="filtros" aria-label="Bairros">
            {bairros.map(([b, n]) => (
              <a key={b} className="filtro" href={`#/rua?q=${encodeURIComponent(b)}`} aria-pressed={normaliza(q) === normaliza(b)} style={{display: 'inline-flex', alignItems: 'center', textDecoration: 'none'}}>
                {b} <span className="numero" style={{marginInlineStart: 'var(--space-2)'}}>{n}</span>
              </a>
            ))}
          </nav>
        )}
      </section>

      <Banner
        status="info"
        title="Pedido repetido não prova que a Prefeitura ignorou"
        description="Pode ser outra parte da rua, uma obra que começou e parou, ou um pedido feito por mais de um vereador. Abra cada pedido no sistema da Câmara para ver o texto completo."
        collapsible={false}
      />

      {repetidos.length > 0 && (
        <section className="secao" aria-labelledby="t-rep">
          <div className="secao__cabeca">
            <h2 className="titulo titulo--2" id="t-rep">
              O mesmo pedido, de novo
            </h2>
            <span className="discreto">{plural(repetidos.length, 'rua', 'ruas')}</span>
          </div>
          <ul className="placas">
            {repetidos.map((r) => (
              <Placa key={`${r.lugar}-${r.servico}`} r={r} radar={radar} />
            ))}
          </ul>
        </section>
      )}

      {q && (
        <section className="secao" aria-labelledby="t-pedidos">
          <div className="secao__cabeca">
            <h2 className="titulo titulo--2" id="t-pedidos">
              Todos os pedidos
            </h2>
            {propostas.dado && <span className="discreto">{plural(achados.length, 'pedido encontrado', 'pedidos encontrados')} desde 2023</span>}
          </div>
          {propostas.erro && <Falhou mensagem={propostas.erro} />}
          {!propostas.dado && !propostas.erro && <Carregando />}
          {propostas.dado && achados.length === 0 && (
            <NadaEncontrado titulo="Nenhum pedido com esse nome">
              <p>
                Tente só uma parte do nome, como <a href="#/rua?q=Rio%20Branco">Rio Branco</a> em vez de Rua Barão do Rio Branco, ou o nome do bairro.
                Muitos pedidos citam só o bairro.
              </p>
            </NadaEncontrado>
          )}
          {propostas.dado && achados.length > 0 && (
            <ul className="itens">
              {achados.slice(0, LIMITE).map((p) => (
                <ItemProposta key={p.id} p={p} autores={nomeAutores(p, radar)} />
              ))}
            </ul>
          )}
          {achados.length > LIMITE && (
            <p className="discreto">
              Mostrando os {LIMITE} mais recentes de {achados.length}. Busque um nome mais específico para ver menos.
            </p>
          )}
        </section>
      )}
    </>
  );
}
