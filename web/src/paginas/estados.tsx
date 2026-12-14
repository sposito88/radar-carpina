import {lazy, Suspense} from 'react';
import {AVISAR_ERRO} from '../dados';

// A figura só é baixada quando a busca não encontra nada.
const Loupe = lazy(() => import('@lucasmarkes/hairline/react').then((m) => ({default: m.Loupe})));

export function Carregando({linhas = 6}: {linhas?: number}) {
  return (
    <div className="secao" aria-busy="true" aria-label="Carregando os dados">
      {Array.from({length: linhas}, (_, i) => (
        <div key={i} className="esqueleto" style={{inlineSize: `${90 - ((i * 13) % 40)}%`}} />
      ))}
    </div>
  );
}

export function Falhou({mensagem}: {mensagem: string}) {
  return (
    <section className="secao">
      <h1 className="titulo titulo--2">Os dados não carregaram</h1>
      <p className="texto">
        Pode ser a internet. Recarregue a página. Se continuar, <a href={AVISAR_ERRO}>avise a gente</a>.
      </p>
      <p className="discreto">Detalhe técnico: {mensagem}</p>
    </section>
  );
}

/** Nada encontrado: a lupa passa sobre a folha pautada e não há nada entre as linhas. */
export function NadaEncontrado({titulo, children}: {titulo: string; children: React.ReactNode}) {
  return (
    <div className="vazio">
      <Suspense fallback={<div aria-hidden="true" />}>
        <Loupe intensity={0.5} label="Uma lupa sobre uma folha pautada em branco" />
      </Suspense>
      <div>
        <h2 className="titulo titulo--3">{titulo}</h2>
        <div className="texto">{children}</div>
      </div>
    </div>
  );
}
