import {dataCurta, plural, type Radar, type Repetido} from '../dados';

/** A assinatura do site: uma placa de obra para cada rua que recebeu o mesmo pedido mais de uma vez. */
export function Placa({r, radar}: {r: Repetido; radar: Radar}) {
  const nome = radar.nomes_ruas[r.lugar] ?? r.lugar;
  return (
    <li className="placa">
      <div className="placa__vezes">
        <span className="placa__numero">{r.vezes}</span>
        <span>vezes</span>
        <span className="placa__marca" aria-hidden="true" />
      </div>
      <div className="placa__rua">{nome}</div>
      <div>{r.servico}</div>
      <div className="discreto">
        Primeiro pedido em {dataCurta(r.primeira)}, último em {dataCurta(r.ultima)}
      </div>
      <a href={`#/rua?q=${encodeURIComponent(nome)}`}>Ver os {plural(r.propostas.length, 'pedido', 'pedidos')}</a>
    </li>
  );
}
