import {useEffect, useState} from 'react';

export const SAPL = 'https://sapl.carpina.pe.leg.br';
// Endereço do repositório (para avisar erro). Trocar quando o repositório público for criado.
export const REPOSITORIO = 'https://github.com/sposito88/radar-carpina';
export const AVISAR_ERRO = `${REPOSITORIO}/issues/new`;

export type Grupo = 'melhoria' | 'cobranca' | 'homenagem' | 'lei' | 'outros';

export type Vereador = {
  id: number;
  nome: string;
  nome_completo: string;
  partido: string | null;
  foto: string | null;
  em_exercicio: boolean;
  mandato: {inicio: string; fim: string | null; titular: boolean};
  presenca: {
    sessoes_com_registro: number;
    sessoes_sem_registro: number;
    exercicio_estimado: {primeira: string | null; ultima: string | null};
    presente: number;
    ausente: number;
    ausencias_justificadas: number;
    votou_sem_presenca: number[];
    ausencias: number[];
  };
  propostas: Record<Grupo, number>;
  total_propostas: number;
  votos: Record<string, number>;
};

export type Sessao = {
  id: number;
  data: string;
  nome: string;
  tipo: string;
  legislatura: number;
  com_registro: boolean;
  presentes: number;
};

export type Repetido = {
  lugar: string;
  tipo_lugar: string;
  servico: string;
  vezes: number;
  propostas: number[];
  primeira: string;
  ultima: string;
};

export type Radar = {
  atualizado_em: string;
  fonte: string;
  legislatura: string;
  grupos: Record<Grupo, string>;
  vereadores: Vereador[];
  sem_exercicio: {id: number; nome: string; partido: string | null}[];
  sessoes_legislatura_sem_registro: number[];
  sessoes: Sessao[];
  autores_nomes: Record<string, string>;
  repetidos: Repetido[];
  nomes_ruas: Record<string, string>;
  conferencia_presenca: {id: number; nome: string; sessoes_com_registro: number; presente_abertura: number; presente_ordem_do_dia: number}[];
};

export type Proposta = {
  id: number;
  tipo: string;
  sigla: string;
  numero: number;
  ano: number;
  data: string | null;
  ementa: string;
  resumo: string;
  grupo: Grupo;
  servico?: string;
  autores: number[];
  outros_autores: string[];
  resultado: string;
  bairros?: string[];
  ruas?: string[];
};

export type Votacao = {
  id: number;
  sessao: number | null;
  data: string;
  materia: number | null;
  materia_nome: string;
  materia_ementa: string;
  materia_tipo: string;
  resultado: string;
  sim: number;
  nao: number;
  abstencoes: number;
  votos: Record<string, string>;
};

type Estado<T> = {dado: T | null; erro: string | null};

const cache = new Map<string, Promise<unknown>>();

function buscar<T>(arquivo: string): Promise<T> {
  if (!cache.has(arquivo)) {
    const url = `${import.meta.env.BASE_URL}dados/${arquivo}`;
    cache.set(
      arquivo,
      fetch(url).then((r) => {
        if (!r.ok) throw new Error(`não consegui abrir ${arquivo} (${r.status})`);
        return r.json();
      }),
    );
  }
  return cache.get(arquivo) as Promise<T>;
}

export function useArquivo<T>(arquivo: string): Estado<T> {
  const [estado, setEstado] = useState<Estado<T>>({dado: null, erro: null});
  useEffect(() => {
    let vivo = true;
    buscar<T>(arquivo).then(
      (dado) => vivo && setEstado({dado, erro: null}),
      (e: Error) => {
        cache.delete(arquivo);
        if (vivo) setEstado({dado: null, erro: e.message});
      },
    );
    return () => {
      vivo = false;
    };
  }, [arquivo]);
  return estado;
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export function dataLonga(iso: string | null | undefined): string {
  if (!iso) return 'sem data';
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

export function dataCurta(iso: string | null | undefined): string {
  if (!iso) return 'sem data';
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

export function normaliza(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function plural(n: number, um: string, varios: string): string {
  return `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;
}

export const linkMateria = (id: number) => `${SAPL}/materia/${id}`;
export const linkSessao = (id: number) => `${SAPL}/sessao/${id}`;
export const linkPresenca = (id: number) => `${SAPL}/sessao/${id}/presenca`;
export const linkVotacoes = (id: number) => `${SAPL}/sessao/${id}/ordemdia`;
export const linkParlamentar = (id: number) => `${SAPL}/parlamentar/${id}`;

export function nomeAutores(p: Proposta, radar: Radar): string {
  const nomes = [...p.autores.map((a) => radar.autores_nomes[String(a)] ?? `autor ${a}`), ...p.outros_autores];
  return nomes.length ? nomes.join(', ') : 'autor não informado no SAPL';
}

/** Rota a partir do hash: #/vereador/12?x=1 -> {caminho: ['vereador','12'], busca} */
export function lerRota(): {caminho: string[]; busca: URLSearchParams} {
  const h = window.location.hash.replace(/^#/, '') || '/';
  const [p, q = ''] = h.split('?');
  return {caminho: p.split('/').filter(Boolean), busca: new URLSearchParams(q)};
}

export function useRota() {
  const [rota, setRota] = useState(lerRota);
  useEffect(() => {
    const f = () => {
      setRota(lerRota());
    };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return rota;
}
