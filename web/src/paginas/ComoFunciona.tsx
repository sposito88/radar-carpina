import {AVISAR_ERRO, REPOSITORIO, SAPL, dataLonga, linkSessao, type Radar} from '../dados';

export function ComoFunciona({radar}: {radar: Radar}) {
  const semRegistro = radar.sessoes.filter((s) => radar.sessoes_legislatura_sem_registro.includes(s.id));
  const primeira = radar.sessoes.find((s) => s.legislatura === 2 && s.com_registro);
  return (
    <article className="secao texto-longo">
      <h1 className="titulo titulo--1">Como funciona</h1>
      <p>
        Todo número deste site vem do <a href={SAPL}>SAPL</a>, o sistema oficial onde a Câmara Municipal de Carpina publica sessões, presenças,
        propostas e votos. Um robô baixa os dados todo dia de madrugada, devagar e se identificando, e só publica se a coleta vier completa. Os dados
        atuais são de {dataLonga(radar.atualizado_em)}.
      </p>

      <h2 className="titulo titulo--2">Regras que valem para todos</h2>
      <ul>
        <li>Todos os vereadores, de todos os partidos, aparecem com a mesma regra. Não damos nota nem fazemos ranking.</li>
        <li>Só usamos dado oficial. Nada de print, boato ou reportagem.</li>
        <li>Só mostramos contato público. O site não mostra telefone nem e-mail de ninguém: use a ficha oficial na Câmara.</li>
        <li>Quando um número é conta nossa ou estimativa, dizemos isso ao lado dele.</li>
      </ul>

      <h2 className="titulo titulo--2">Presença</h2>
      <p>
        Contamos as sessões em que o vereador está na lista de presença do SAPL. Se uma sessão não tem nenhuma presença registrada, ela não entra na
        conta: dado ausente não é falta.
      </p>
      <p>
        <strong>Estimativa:</strong> o SAPL mostra todos os mandatos de 2025 a 2028 e não registra licenças nem a troca por suplente. Por isso o
        período em exercício de cada vereador é estimado da primeira à última sessão em que ele aparece (na presença ou na votação). Para quem
        continua em exercício, vai até a última sessão registrada.
      </p>
      <p>
        O SAPL só tem as sessões desta legislatura com presença a partir de {dataLonga(primeira?.data)}.
        {semRegistro.length > 0 && (
          <>
            {' '}
            Sessões sem nenhuma presença registrada:{' '}
            {semRegistro.map((s, i) => (
              <span key={s.id}>
                {i > 0 && ', '}
                <a href={linkSessao(s.id)}>{dataLonga(s.data)}</a>
              </span>
            ))}
            .
          </>
        )}
      </p>
      <p>
        Conferimos a presença com uma segunda lista oficial do SAPL, a presença na Ordem do Dia. Elas quase sempre batem. As diferenças vêm de
        vereadores que chegaram depois da abertura ou saíram antes da votação:
      </p>
      <div className="rolagem">
        <table className="tabela-simples">
          <thead>
            <tr>
              <th scope="col">Vereador</th>
              <th scope="col">Sessões contadas</th>
              <th scope="col">Presente na abertura</th>
              <th scope="col">Presente na Ordem do Dia</th>
            </tr>
          </thead>
          <tbody>
            {radar.conferencia_presenca.map((c) => (
              <tr key={c.id}>
                <td>{c.nome}</td>
                <td className="n">{c.sessoes_com_registro}</td>
                <td className="n">{c.presente_abertura}</td>
                <td className="n">{c.presente_ordem_do_dia}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="titulo titulo--2">Grupos de propostas</h2>
      <p>Cada proposta cai em um grupo, pela mesma regra para todos, lendo o tipo e o texto da ementa:</p>
      <ul>
        <li>
          <strong>Homenagens:</strong> título de cidadão, voto de aplauso, pesar, congratulação, nome de rua ou prédio, dia ou semana comemorativa.
        </li>
        <li>
          <strong>Propostas de lei:</strong> projetos de lei, de decreto legislativo, de resolução, emendas e indicações (em Carpina, a indicação
          sugere um projeto de lei à Prefeitura).
        </li>
        <li>
          <strong>Perguntas e cobranças:</strong> requerimentos que pedem informação, explicação, documentos ou que a Prefeitura envie algo à
          Câmara.
        </li>
        <li>
          <strong>Pedidos de melhoria:</strong> requerimentos que pedem à Prefeitura para fazer algo, como calçamento, iluminação, creche ou posto.
          O tipo de serviço é lido por palavras do pedido.
        </li>
        <li>
          <strong>Outros:</strong> o que sobra, como votos de repúdio.
        </li>
      </ul>
      <p>
        A regra é automática e pode errar num caso ou outro. O código da regra é aberto, e cada proposta tem o link para o texto oficial.
      </p>

      <h2 className="titulo titulo--2">O mesmo pedido, de novo</h2>
      <p>
        Juntamos os pedidos de melhoria que citam a mesma rua com o mesmo tipo de serviço. Pedidos que citam só o bairro, ou ruas sem nome (como
        Rua Projetada 1), não entram nessa conta. Pedido repetido não prova que a Prefeitura ignorou o primeiro.
      </p>

      <h2 className="titulo titulo--2">Achou um erro?</h2>
      <p>
        <a href={AVISAR_ERRO}>Avise aqui</a>, dizendo a página e o número. Corrigimos rápido e registramos a correção. O código e os dados estão em{' '}
        <a href={REPOSITORIO}>{REPOSITORIO.replace('https://', '')}</a>.
      </p>
    </article>
  );
}
