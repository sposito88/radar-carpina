import {useState} from 'react';
import {TextInput} from '@astryxdesign/core/TextInput';
import {dataLonga, plural, type Radar, type Vereador} from '../dados';
import {Placa} from './Placa';

export function FotoVereador({v, grande = false, primeira = false}: {v: Pick<Vereador, 'foto' | 'nome'>; grande?: boolean; primeira?: boolean}) {
  const cls = grande ? 'foto foto--grande' : 'foto';
  if (!v.foto) return <span className={cls} role="img" aria-label={`Sem foto de ${v.nome} no SAPL`} />;
  return <img className={cls} src={`${import.meta.env.BASE_URL}${v.foto}`} alt={`Foto oficial de ${v.nome}`} loading={grande || primeira ? 'eager' : 'lazy'} fetchPriority={grande ? 'high' : undefined} width={56} height={72} />;
}

export function BuscaRua({inicial = '', autoFocus = false}: {inicial?: string; autoFocus?: boolean}) {
  const [q, setQ] = useState(inicial);
  const ir = () => {
    window.location.hash = q.trim() ? `#/rua?q=${encodeURIComponent(q.trim())}` : '#/rua';
  };
  return (
    <form
      className="busca"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        ir();
      }}>
      <div className="busca__linha">
        <TextInput
          label="Sua rua ou bairro"
          description="Veja o que os vereadores pediram para lá"
          value={q}
          onChange={(v) => setQ(v)}
          type="search"
          size="lg"
          enterKeyHint="search"
          hasAutoFocus={autoFocus}
          placeholder="Ex.: Rua Barão do Rio Branco, Cajá"
        />
        <button className="botao" type="submit">
          Buscar
        </button>
      </div>
    </form>
  );
}

function LinhaVereador({v, primeira = false}: {v: Vereador; primeira?: boolean}) {
  const p = v.presenca;
  const pr = v.propostas;
  return (
    <li className="vereador">
      <a className="vereador__link" href={`#/vereador/${v.id}`}>
        <FotoVereador v={v} primeira={primeira} />
        <div>
          <div className="vereador__nome">{v.nome}</div>
          <div className="discreto">{v.partido ?? 'partido não informado'}</div>
          <div className="vereador__dados">
            <span>
              Presente em <span className="numero">{p.presente}</span> de <span className="numero">{p.sessoes_com_registro}</span> sessões
            </span>
            <span>
              {plural(pr.melhoria, 'pedido de melhoria', 'pedidos de melhoria')}, {plural(pr.homenagem, 'homenagem', 'homenagens')},{' '}
              {plural(pr.lei, 'proposta de lei', 'propostas de lei')}
            </span>
          </div>
        </div>
      </a>
    </li>
  );
}

export function Inicio({radar}: {radar: Radar}) {
  const emExercicio = radar.vereadores.filter((v) => v.em_exercicio);
  const sairam = radar.vereadores.filter((v) => !v.em_exercicio);
  const destaque = radar.repetidos.slice(0, 3);
  return (
    <>
      <section className="abertura">
        <h1 className="titulo titulo--1">O que cada vereador de Carpina faz</h1>
        <p className="texto">
          Presença nas sessões, propostas e votos de cada um, tirados do sistema oficial da Câmara. Sem nota e sem opinião: só o dado, com o link
          para conferir.
        </p>
        <BuscaRua />
      </section>

      <section className="secao" aria-labelledby="t-vereadores">
        <div className="secao__cabeca">
          <h2 className="titulo titulo--2" id="t-vereadores">
            Vereadores em exercício
          </h2>
          <span className="discreto">
            {radar.legislatura}, dados de {dataLonga(radar.atualizado_em)}
          </span>
        </div>
        <ul className="vereadores">
          {emExercicio.map((v, i) => (
            <LinhaVereador key={v.id} v={v} primeira={i < 3} />
          ))}
        </ul>
      </section>

      {destaque.length > 0 && (
        <section className="secao" aria-labelledby="t-repetidos">
          <div className="secao__cabeca">
            <h2 className="titulo titulo--2" id="t-repetidos">
              O mesmo pedido, de novo
            </h2>
            <a href="#/rua">Ver todas as ruas</a>
          </div>
          <p className="texto discreto" style={{marginBottom: 'var(--space-5)'}}>
            Ruas que receberam o mesmo tipo de pedido mais de uma vez desde 2023. Pedido repetido não prova que a Prefeitura ignorou: pode ser outra
            parte da rua ou uma obra que não terminou.
          </p>
          <ul className="placas">
            {destaque.map((r) => (
              <Placa key={`${r.lugar}-${r.servico}`} r={r} radar={radar} />
            ))}
          </ul>
        </section>
      )}

      {(sairam.length > 0 || radar.sem_exercicio.length > 0) && (
        <section className="secao" aria-labelledby="t-sairam">
          <h2 className="titulo titulo--3" id="t-sairam" style={{marginBottom: 'var(--space-3)'}}>
            Passaram pela Câmara nesta legislatura
          </h2>
          <p className="texto discreto">
            Vereadores que o sistema da Câmara não mostra mais em exercício. Os números contam só o período em que eles aparecem nas sessões.
          </p>
          <ul className="vereadores">
            {sairam.map((v) => (
              <LinhaVereador key={v.id} v={v} />
            ))}
          </ul>
          {radar.sem_exercicio.length > 0 && (
            <p className="texto discreto" style={{marginTop: 'var(--space-4)'}}>
              Eleitos que não aparecem em nenhuma sessão registrada desta legislatura:{' '}
              {radar.sem_exercicio.map((s) => `${s.nome}${s.partido ? ` (${s.partido})` : ''}`).join(', ')}.
            </p>
          )}
        </section>
      )}
    </>
  );
}
