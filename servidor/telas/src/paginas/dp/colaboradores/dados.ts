import type { ColaboradorResumo, LugarDp, PostoDp, SituacaoColaborador } from "@cicluz/shared";
import type { NoArvore } from "../../../componentes/Arvore";

// DES - Simples Colaborador (DP bloco 04a): o que a tela calcula sem React (testável).

const dobrar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");

/** Lugares na ordem do organograma (pai antes dos filhos, cada nível pela ordem gravada). */
export function lugaresEmOrdem(lugares: readonly LugarDp[]) {
  const filhos = new Map<string | null, LugarDp[]>();
  for (const l of lugares) filhos.set(l.paiId, [...(filhos.get(l.paiId) ?? []), l]);
  for (const lista of filhos.values()) lista.sort((a, b) => a.ordem - b.ordem);
  const emOrdem: LugarDp[] = [];
  const andar = (pai: string | null) => (filhos.get(pai) ?? []).forEach((l) => (emOrdem.push(l), andar(l.id)));
  andar(null);
  return emOrdem;
}

export const rotuloDoPosto = (p: PostoDp) =>
  [p.cargoNome ?? "Cargo fora do cadastro", p.horarioNome].filter(Boolean).join(" · ");

/** Árvore de escolha do posto: os lugares aparecem como caminho (não se escolhem); os postos são as folhas. Lugar sem posto some. */
export function nosDosPostos(lugares: readonly LugarDp[], postos: readonly PostoDp[]): NoArvore[] {
  const porId = new Map(lugares.map((l) => [l.id, l]));
  const caminhoDe = (l: LugarDp): string[] => {
    const pai = l.paiId ? porId.get(l.paiId) : undefined;
    return pai ? [...caminhoDe(pai), l.nome] : [l.nome];
  };
  const comPosto = new Set<string>();
  for (const p of postos) {
    let l = porId.get(p.localId);
    while (l) {
      comPosto.add(l.id);
      l = l.paiId ? porId.get(l.paiId) : undefined;
    }
  }
  const nos: NoArvore[] = [];
  for (const l of lugaresEmOrdem(lugares)) {
    if (!comPosto.has(l.id)) continue;
    const caminho = caminhoDe(l);
    nos.push({ id: `lugar:${l.id}`, rotulo: l.nome, caminho, nivel: l.nivel, desabilitado: true });
    for (const p of postos.filter((x) => x.localId === l.id)) {
      const vagas = p.vagasPrevistas === 1 ? "1 vaga" : `${p.vagasPrevistas} vagas`;
      nos.push({
        id: p.id,
        rotulo: rotuloDoPosto(p),
        caminho: [...caminho, rotuloDoPosto(p)],
        nivel: l.nivel + 1,
        detalhe: vagas,
      });
    }
  }
  return nos;
}

export const ABAS: { situacao: SituacaoColaborador; titulo: string; vazio: string }[] = [
  { situacao: "candidato", titulo: "Candidatos", vazio: "Nenhum candidato em admissão." },
  { situacao: "ativo", titulo: "Ativos", vazio: "Nenhum colaborador ativo." },
  { situacao: "inativo", titulo: "Inativos", vazio: "Nenhum colaborador inativo." },
  { situacao: "cancelado", titulo: "Cancelados", vazio: "Nenhuma candidatura cancelada." },
];

/** Busca por nome, cargo, lugar ou os 3 dígitos do meio do CPF que a lista mostra. */
export function filtrar(lista: readonly ColaboradorResumo[], situacao: SituacaoColaborador, busca: string) {
  const t = dobrar(busca.trim());
  return lista
    .filter((c) => c.situacao === situacao)
    .filter(
      (c) =>
        !t ||
        dobrar(
          [c.nome, c.posto?.posto?.cargoNome, c.posto?.localNome, c.contato?.cpfMascarado, c.contato?.email]
            .filter(Boolean)
            .join(" "),
        ).includes(t),
    );
}

export const contarPorSituacao = (lista: readonly ColaboradorResumo[]) => {
  const conta: Record<SituacaoColaborador, number> = { candidato: 0, ativo: 0, inativo: 0, cancelado: 0 };
  for (const c of lista) conta[c.situacao]++;
  return conta;
};

export const dataBr = (iso: string | null | undefined) => (iso ? iso.split("-").reverse().join("/") : "");
