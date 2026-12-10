// Ponto (0068, revisão da #283, item 6): até que hora o dia de uma pessoa está coberto por arquivo importado. Sem isso, o arquivo de
// hoje (gerado às 10h) deixava todo mundo da tarde "sem marcação", e o relógio da loja A deixava a loja B pendente.
// - Cada relógio cadastrado fica num lugar (local_id). Cobre a pessoa o relógio do lugar do posto dela ou de um lugar acima dele.
// - O dia está coberto quando TODO relógio que cobre a pessoa (ativo desde antes do dia, ou que mandou arquivo do dia) tem arquivo com o
//   dia no período. O relógio novo não tira a cobertura dos dias de antes dele (as pendências antigas continuam).
// - Arquivo gerado no próprio dia cobre só até a hora em que foi gerado; vale a menor hora entre os relógios da pessoa.
// - O exemplo (sem relógio) cobre todo mundo, o dia inteiro (relógio e exemplo não se misturam no mesmo dia).
import { doInstante } from "./ponto-afd.ts";

/** desde: o dia (America/Sao_Paulo) em que o relógio foi cadastrado. */
export type RelogioCobre = { id: string; localId: string; ativo: boolean; desde: string };
export type ImportacaoCobre = { relogioId: string | null; de: string | null; ate: string | null; geradoEm: string | null };
/** coberto: há arquivo para o dia desta pessoa. ate: "hh:mm" quando o arquivo mais novo foi gerado no próprio dia (o resto do dia
 *  aguarda o próximo arquivo); null = o dia inteiro. */
export type Cobertura = { coberto: boolean; ate: string | null };

export const SEM_COBERTURA: Cobertura = { coberto: false, ate: null };
export const DIA_INTEIRO: Cobertura = { coberto: true, ate: null };

type LugarComPai = { id: string; paiId: string | null };

/** O lugar e todos os de cima dele (Sublocal → Local → Setor → Área). */
export function lugarEAcima(localId: string | null | undefined, lugares: readonly LugarComPai[]): string[] {
  const pai = new Map(lugares.map((l) => [l.id, l.paiId]));
  const linha: string[] = [];
  for (let id = localId ?? null; id && !linha.includes(id); id = pai.get(id) ?? null) linha.push(id);
  return linha;
}

/** Hora até onde o arquivo cobre o dia: a hora da geração, se foi gerado no próprio dia; null = o dia inteiro. */
function corteDoArquivo(i: ImportacaoCobre, dia: string): string | null {
  if (!i.geradoEm) return null;
  const g = doInstante(new Date(i.geradoEm));
  return g.data === dia ? g.hora : null;
}

const cobreODia = (i: ImportacaoCobre, dia: string) =>
  i.de !== null && i.ate !== null && i.de <= dia && i.ate >= dia && (!i.geradoEm || doInstante(new Date(i.geradoEm)).data >= dia);

/**
 * A cobertura do dia para uma pessoa. `lugaresDaPessoa`: o lugar do posto dela e os de cima (lugarEAcima); null = sem posto (vale
 * qualquer relógio da empresa).
 */
export function coberturaDoDia(
  dia: string,
  lugaresDaPessoa: readonly string[] | null,
  relogios: readonly RelogioCobre[],
  importacoes: readonly ImportacaoCobre[]
): Cobertura {
  const doDia = importacoes.filter((i) => cobreODia(i, dia));
  if (doDia.some((i) => i.relogioId === null)) return DIA_INTEIRO;
  const daPessoa = lugaresDaPessoa ? relogios.filter((r) => lugaresDaPessoa.includes(r.localId)) : relogios;
  const valem = daPessoa.filter((r) => (r.ativo && r.desde <= dia) || doDia.some((i) => i.relogioId === r.id));
  if (!valem.length) return SEM_COBERTURA;
  let ate: string | null = null;
  for (const r of valem) {
    const deste = doDia.filter((i) => i.relogioId === r.id);
    if (!deste.length) return SEM_COBERTURA;
    const cortes = deste.map((i) => corteDoArquivo(i, dia));
    // O arquivo mais novo do relógio manda: um que cobre o dia inteiro vence os parciais.
    const fim = cortes.includes(null) ? null : [...(cortes as string[])].sort().at(-1)!;
    if (fim !== null && (ate === null || fim < ate)) ate = fim;
  }
  return { coberto: true, ate };
}
