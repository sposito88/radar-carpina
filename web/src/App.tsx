import {useEffect} from 'react';
import {Theme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';
import {AVISAR_ERRO, REPOSITORIO, dataLonga, useArquivo, useRota, type Radar} from './dados';
import {Inicio} from './paginas/Inicio';
import {PaginaVereador} from './paginas/Vereador';
import {PaginaRua} from './paginas/Rua';
import {PaginaVotacoes} from './paginas/Votacoes';
import {ComoFunciona} from './paginas/ComoFunciona';
import {Carregando, Falhou} from './paginas/estados';

const NAV = [
  {href: '#/', rota: '', rotulo: 'Vereadores'},
  {href: '#/rua', rota: 'rua', rotulo: 'Sua rua'},
  {href: '#/votacoes', rota: 'votacoes', rotulo: 'Votações'},
  {href: '#/como-funciona', rota: 'como-funciona', rotulo: 'Como funciona'},
];

export function App() {
  const rota = useRota();
  const radar = useArquivo<Radar>('radar.json');
  const atual = rota.caminho[0] ?? '';

  useEffect(() => {
    window.scrollTo({top: 0});
  }, [rota.caminho.join('/')]);

  let pagina;
  if (radar.erro) pagina = <Falhou mensagem={radar.erro} />;
  else if (!radar.dado) pagina = <Carregando />;
  else if (atual === 'vereador') pagina = <PaginaVereador radar={radar.dado} id={Number(rota.caminho[1])} />;
  else if (atual === 'rua') pagina = <PaginaRua radar={radar.dado} busca={rota.busca} />;
  else if (atual === 'votacoes') pagina = <PaginaVotacoes radar={radar.dado} busca={rota.busca} />;
  else if (atual === 'como-funciona') pagina = <ComoFunciona radar={radar.dado} />;
  else pagina = <Inicio radar={radar.dado} />;

  return (
    <Theme theme={neutralTheme}>
      <header className="topo">
        <div className="casca topo__linha">
          <a className="marca" href="#/">
            <span className="marca__bloco" aria-hidden="true" />
            Radar Carpina
          </a>
          <nav className="nav" aria-label="Seções">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} aria-current={atual === n.rota || (n.rota === '' && atual === 'vereador') ? 'page' : undefined}>
                {n.rotulo}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main className="casca">{pagina}</main>
      <footer className="casca rodape">
        <p className="texto">
          Feito só com dados oficiais do <a href="https://sapl.carpina.pe.leg.br">sistema da Câmara Municipal de Carpina (SAPL)</a>.
          {radar.dado ? ` Dados de ${dataLonga(radar.dado.atualizado_em)}.` : ''} Não é um site da Câmara.
        </p>
        <p className="texto">
          Viu um número errado? <a href={AVISAR_ERRO}>Avise aqui</a> e a gente corrige. O código é aberto: <a href={REPOSITORIO}>veja no GitHub</a>.
        </p>
      </footer>
    </Theme>
  );
}
