import { and, asc, eq, inArray, ne } from "drizzle-orm";
import {
  patrimonioBemProcessos,
  patrimonioBens,
  producaoComponentes,
  producaoFichaEstrutura,
  producaoFichaEtapaApoio,
  producaoFichaEtapaApoioBens,
  producaoFichaEtapaBens,
  producaoFichaEtapaItens,
  producaoFichaEtapas,
  producaoFichasTecnicas,
  producaoLocais,
  produtos
} from "@cicluz/db/schema";
import { FichaTecnica as FT, serveDeBase, type ComponenteFicha, type EtapaFicha, type FichaTecnicaDados } from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// Ficha Técnica (Bloco C, 0072): o acesso ao banco das fichas técnicas, da estrutura, das etapas (com itens, equipamentos e apoio) e dos
// componentes. A ficha é gravada inteira: o cabeçalho com a versão e as listas trocadas na mesma transação.
type Executor = typeof banco | TransacaoBanco;
const num = (v: string | null): number | null => (v == null ? null : Number(v));
const txt = (v: number | null | undefined): string | null => (v == null ? null : String(v));

/* ---------- Componentes ---------- */
/** A carga inicial dos 5 componentes (a mesma da migration 0072). Só insere: o que a empresa já tem fica como está. */
export async function inserirComponentesIniciais(empresaId: string, executor: Executor = banco) {
  await executor
    .insert(producaoComponentes)
    .values(FT.COMPONENTES_INICIAIS.map(([id, nome], ordem) => ({ empresaId, id, nome, ordem })))
    .onConflictDoNothing();
}
export async function listarComponentes(empresaId: string, executor: Executor = banco): Promise<ComponenteFicha[]> {
  const linhas = await executor
    .select({ id: producaoComponentes.id, nome: producaoComponentes.nome, ordem: producaoComponentes.ordem, ativo: producaoComponentes.ativo })
    .from(producaoComponentes)
    .where(eq(producaoComponentes.empresaId, empresaId))
    .orderBy(asc(producaoComponentes.ordem), asc(producaoComponentes.nome));
  return linhas;
}
/** false = o nome já existe na empresa. */
export async function inserirComponente(empresaId: string, id: string, nome: string, ordem: number): Promise<boolean> {
  const r = await banco.insert(producaoComponentes).values({ empresaId, id, nome, ordem }).onConflictDoNothing().returning({ id: producaoComponentes.id });
  return r.length > 0;
}
export async function atualizarComponente(empresaId: string, id: string, nome: string, ativo: boolean): Promise<boolean> {
  const r = await banco
    .update(producaoComponentes)
    .set({ nome, ativo, atualizadoEm: new Date() })
    .where(and(eq(producaoComponentes.empresaId, empresaId), eq(producaoComponentes.id, id)))
    .returning({ id: producaoComponentes.id });
  return r.length > 0;
}

/* ---------- Fichas ---------- */
export async function listarFichas(empresaId: string, executor: Executor = banco, ids?: string[]): Promise<FichaTecnicaDados[]> {
  if (ids && !ids.length) return [];
  const daEmpresa = <T extends { empresaId: unknown }>(t: T) => eq(t.empresaId as never, empresaId);
  const fichaFiltro = ids ? and(daEmpresa(producaoFichasTecnicas), inArray(producaoFichasTecnicas.id, ids)) : daEmpresa(producaoFichasTecnicas);
  const [fichas, estrutura, etapas, itens, bens, apoio, apoioBens] = await Promise.all([
    executor.select().from(producaoFichasTecnicas).where(fichaFiltro).orderBy(asc(producaoFichasTecnicas.nome)),
    executor.select().from(producaoFichaEstrutura).where(daEmpresa(producaoFichaEstrutura)).orderBy(asc(producaoFichaEstrutura.ordem)),
    executor.select().from(producaoFichaEtapas).where(daEmpresa(producaoFichaEtapas)).orderBy(asc(producaoFichaEtapas.ordem)),
    executor.select().from(producaoFichaEtapaItens).where(daEmpresa(producaoFichaEtapaItens)),
    executor.select().from(producaoFichaEtapaBens).where(daEmpresa(producaoFichaEtapaBens)).orderBy(asc(producaoFichaEtapaBens.ordem)),
    executor.select().from(producaoFichaEtapaApoio).where(daEmpresa(producaoFichaEtapaApoio)).orderBy(asc(producaoFichaEtapaApoio.ordem)),
    executor.select().from(producaoFichaEtapaApoioBens).where(daEmpresa(producaoFichaEtapaApoioBens))
  ]);
  const agrupar = <T, K>(lista: T[], chave: (x: T) => K) => {
    const m = new Map<K, T[]>();
    for (const x of lista) m.set(chave(x), [...(m.get(chave(x)) ?? []), x]);
    return m;
  };
  const estruturaPor = agrupar(estrutura, (x) => x.fichaId);
  const etapasPor = agrupar(etapas, (x) => x.fichaId);
  const itensPor = agrupar(itens, (x) => x.etapaId);
  const bensPor = agrupar(bens, (x) => x.etapaId);
  const apoioPor = agrupar(apoio, (x) => x.etapaId);
  const bensDoApoio = agrupar(apoioBens, (x) => x.apoioId);
  return fichas.map((f) => ({
    id: f.id,
    produtoId: f.produtoId,
    nome: f.nome,
    padrao: f.padrao,
    ativa: f.ativa,
    rende: Number(f.rende),
    producaoDe: num(f.producaoDe),
    producaoAte: num(f.producaoAte),
    pesoFinalKg: num(f.pesoFinalKg),
    pesoUnitarioG: num(f.pesoUnitarioG),
    porcaoG: num(f.porcaoG),
    versao: f.versao,
    estrutura: (estruturaPor.get(f.id) ?? []).map((x) => ({ id: x.id, componenteId: x.componenteId, produtoId: x.produtoId, quantidade: Number(x.quantidade), unidade: x.unidade, corte: x.corte ?? null, ingredienteId: x.ingredienteId ?? null })),
    etapas: (etapasPor.get(f.id) ?? []).map(
      (e): EtapaFicha => ({
        id: e.id,
        automatica: (e.automatica as EtapaFicha["automatica"]) ?? null,
        processoId: e.processoId,
        processoAntigo: e.processoAntigo,
        alvoComponenteId: e.alvoComponenteId,
        localId: e.localId,
        instrucao: e.instrucao ?? "",
        faixaDe: num(e.faixaDe),
        faixaAte: num(e.faixaAte),
        gargalo: e.gargalo,
        capacidadeMin: num(e.capacidadeMin),
        capacidadeMax: num(e.capacidadeMax),
        capacidadeUnidade: (e.capacidadeUnidade as EtapaFicha["capacidadeUnidade"]) ?? null,
        tempoMin: Number(e.tempoMin),
        tempoModo: e.tempoModo as FT.ModoTempo,
        acompanhamento: e.acompanhamento as EtapaFicha["acompanhamento"],
        minutosPresos: num(e.minutosPresos),
        nivelMinimo: (e.nivelMinimo as EtapaFicha["nivelMinimo"]) ?? null,
        cargoKey: e.cargoKey,
        cargoNome: e.cargoNome,
        cargosAlternativos: Array.isArray(e.cargosAlternativos) ? (e.cargosAlternativos as EtapaFicha["cargosAlternativos"]) : [],
        itens: (itensPor.get(e.id) ?? []).map((x) => x.estruturaId),
        bens: (bensPor.get(e.id) ?? []).map((b) => ({
          bemId: b.bemId,
          papel: b.papel as "equipamento" | "utensilio",
          principal: b.principal,
          tempoMin: num(b.tempoMin),
          tempoModo: (b.tempoModo as FT.ModoTempo | null) ?? null,
          acompanhamento: (b.acompanhamento as EtapaFicha["acompanhamento"] | null) ?? null,
          minutosPresos: num(b.minutosPresos),
          juntoAnterior: b.juntoAnterior
        })),
        apoio: (apoioPor.get(e.id) ?? []).map((a) => ({
          id: a.id,
          senso: a.senso as FT.Senso5S,
          tipo: a.tipo ?? null,
          escopo: a.escopo as FT.EscopoApoio,
          tempoMin: Number(a.tempoMin),
          tempoModo: a.tempoModo as FT.ModoTempo5S,
          bemIds: (bensDoApoio.get(a.id) ?? []).map((b) => b.bemId)
        }))
      })
    )
  }));
}
export async function obterFicha(empresaId: string, id: string, executor: Executor = banco): Promise<FichaTecnicaDados | null> {
  return (await listarFichas(empresaId, executor, [id]))[0] ?? null;
}

type Cabecalho = Omit<FichaTecnicaDados, "estrutura" | "etapas" | "versao">;
const colunasDoCabecalho = (f: Cabecalho, atualizadoPor: string) => ({
  produtoId: f.produtoId,
  nome: f.nome,
  padrao: f.padrao,
  ativa: f.ativa,
  rende: String(f.rende),
  producaoDe: txt(f.producaoDe),
  producaoAte: txt(f.producaoAte),
  pesoFinalKg: txt(f.pesoFinalKg),
  pesoUnitarioG: txt(f.pesoUnitarioG),
  porcaoG: txt(f.porcaoG),
  atualizadoPor
});

/** Troca a estrutura e as etapas da ficha (as filhas das etapas saem em cascata). */
async function trocarListas(tx: Executor, empresaId: string, f: Pick<FichaTecnicaDados, "id" | "estrutura" | "etapas">) {
  await tx.delete(producaoFichaEtapas).where(and(eq(producaoFichaEtapas.empresaId, empresaId), eq(producaoFichaEtapas.fichaId, f.id)));
  await tx.delete(producaoFichaEstrutura).where(and(eq(producaoFichaEstrutura.empresaId, empresaId), eq(producaoFichaEstrutura.fichaId, f.id)));
  if (f.estrutura.length)
    await tx.insert(producaoFichaEstrutura).values(
      f.estrutura.map((x, ordem) => ({ empresaId, id: x.id, fichaId: f.id, ordem, componenteId: x.componenteId, produtoId: x.produtoId, quantidade: String(x.quantidade), unidade: x.unidade, corte: x.corte ?? null, ingredienteId: x.ingredienteId ?? null }))
    );
  if (!f.etapas.length) return;
  await tx.insert(producaoFichaEtapas).values(
    f.etapas.map((e, ordem) => ({
      empresaId,
      id: e.id,
      fichaId: f.id,
      ordem,
      automatica: e.automatica,
      processoId: e.processoId,
      processoAntigo: e.processoAntigo,
      alvoComponenteId: e.alvoComponenteId,
      localId: e.localId,
      instrucao: e.instrucao || null,
      faixaDe: txt(e.faixaDe),
      faixaAte: txt(e.faixaAte),
      gargalo: e.gargalo,
      capacidadeMin: txt(e.capacidadeMin),
      capacidadeMax: txt(e.capacidadeMax),
      capacidadeUnidade: e.capacidadeUnidade,
      tempoMin: String(e.tempoMin),
      tempoModo: e.tempoModo,
      acompanhamento: e.acompanhamento,
      minutosPresos: txt(e.minutosPresos),
      nivelMinimo: e.nivelMinimo,
      cargoKey: e.cargoKey,
      cargoNome: e.cargoNome,
      cargosAlternativos: e.cargosAlternativos
    }))
  );
  const itens = f.etapas.flatMap((e) => e.itens.map((estruturaId) => ({ empresaId, etapaId: e.id, estruturaId })));
  if (itens.length) await tx.insert(producaoFichaEtapaItens).values(itens);
  // P-97, entrega 4: o tempo de cada bem (sem tempo, nada de modo nem acompanhamento: o banco confere).
  const bens = f.etapas.flatMap((e) =>
    e.bens.map((b, ordem) => {
      const comTempo = b.tempoMin != null && b.acompanhamento != null;
      return {
        empresaId, etapaId: e.id, bemId: b.bemId, papel: b.papel, principal: b.principal, ordem,
        tempoMin: comTempo ? String(b.tempoMin) : null,
        tempoModo: comTempo ? (b.tempoModo ?? "por_ciclo") : null,
        acompanhamento: comTempo ? b.acompanhamento : null,
        minutosPresos: comTempo && b.acompanhamento === "parcial" ? txt(b.minutosPresos) : null,
        juntoAnterior: ordem > 0 && Boolean(b.juntoAnterior)
      };
    })
  );
  if (bens.length) await tx.insert(producaoFichaEtapaBens).values(bens);
  const apoio = f.etapas.flatMap((e) =>
    e.apoio.map((a, ordem) => ({ empresaId, id: a.id, etapaId: e.id, ordem, senso: a.senso, tipo: a.tipo ?? null, escopo: a.escopo, tempoMin: String(a.tempoMin), tempoModo: a.tempoModo }))
  );
  if (apoio.length) await tx.insert(producaoFichaEtapaApoio).values(apoio);
  // P-97, entrega 3: quais bens cada 5S trata (sai em cascata com o 5S).
  const apoioBens = f.etapas.flatMap((e) => e.apoio.flatMap((a) => a.bemIds.map((bemId) => ({ empresaId, apoioId: a.id, bemId }))));
  if (apoioBens.length) await tx.insert(producaoFichaEtapaApoioBens).values(apoioBens);
}

/** A ficha padrão do produto é esta: as outras deixam de ser (antes de marcar esta, por causa do índice único). */
export async function tirarPadraoDasOutras(tx: Executor, empresaId: string, produtoId: string, fichaId: string) {
  await tx
    .update(producaoFichasTecnicas)
    .set({ padrao: false })
    .where(and(eq(producaoFichasTecnicas.empresaId, empresaId), eq(producaoFichasTecnicas.produtoId, produtoId), ne(producaoFichasTecnicas.id, fichaId)));
}
export async function marcarPadrao(tx: Executor, empresaId: string, fichaId: string) {
  await tx
    .update(producaoFichasTecnicas)
    .set({ padrao: true, ativa: true })
    .where(and(eq(producaoFichasTecnicas.empresaId, empresaId), eq(producaoFichasTecnicas.id, fichaId)));
}

export async function inserirFicha(tx: Executor, empresaId: string, f: Omit<FichaTecnicaDados, "versao">, atualizadoPor: string) {
  await tx.insert(producaoFichasTecnicas).values({ empresaId, id: f.id, ...colunasDoCabecalho(f, atualizadoPor) });
  await trocarListas(tx, empresaId, f);
}
/** Gravação com a versão lida pela tela: se outra pessoa salvou antes, não grava (false). */
export async function atualizarFicha(tx: Executor, empresaId: string, f: Omit<FichaTecnicaDados, "versao">, versao: number, atualizadoPor: string): Promise<boolean> {
  const [l] = await tx
    .update(producaoFichasTecnicas)
    .set({ ...colunasDoCabecalho(f, atualizadoPor), versao: versao + 1, atualizadoEm: new Date() })
    .where(and(eq(producaoFichasTecnicas.empresaId, empresaId), eq(producaoFichasTecnicas.id, f.id), eq(producaoFichasTecnicas.versao, versao)))
    .returning({ id: producaoFichasTecnicas.id });
  if (!l) return false;
  await trocarListas(tx, empresaId, f);
  return true;
}
export async function excluirFicha(empresaId: string, id: string, executor: Executor = banco): Promise<boolean> {
  const r = await executor
    .delete(producaoFichasTecnicas)
    .where(and(eq(producaoFichasTecnicas.empresaId, empresaId), eq(producaoFichasTecnicas.id, id)))
    .returning({ id: producaoFichasTecnicas.id });
  return r.length > 0;
}
/** Ids de todas as linhas filhas (estrutura, etapas, apoio) que já existem na empresa, para a ficha nova não repetir id de outra. */
export async function idsEmUso(empresaId: string, executor: Executor = banco): Promise<Set<string>> {
  const [a, b, c, d] = await Promise.all([
    executor.select({ id: producaoFichasTecnicas.id }).from(producaoFichasTecnicas).where(eq(producaoFichasTecnicas.empresaId, empresaId)),
    executor.select({ id: producaoFichaEstrutura.id }).from(producaoFichaEstrutura).where(eq(producaoFichaEstrutura.empresaId, empresaId)),
    executor.select({ id: producaoFichaEtapas.id }).from(producaoFichaEtapas).where(eq(producaoFichaEtapas.empresaId, empresaId)),
    executor.select({ id: producaoFichaEtapaApoio.id }).from(producaoFichaEtapaApoio).where(eq(producaoFichaEtapaApoio.empresaId, empresaId))
  ]);
  return new Set([...a, ...b, ...c, ...d].map((x) => x.id));
}

/* ---------- O que a regra precisa saber (produtos, bens, processos dos bens, locais) ---------- */
export type ProdutoParaFicha = FT.ProdutoDaFicha & {
  fabricado: boolean;
  ativo: boolean;
  /** Custo da unidade de estoque (custo ÷ quantidade da embalagem de compra, a conta do site); null = sem custo. */
  custoUnitario: number | null;
  margem: number | null;
  grupoId: string | null;
  subgrupoId: string | null;
  transformacao: { quantidade: number; unidade: string } | null;
};
export async function produtosParaFicha(empresaId: string, executor: Executor = banco): Promise<Map<string, ProdutoParaFicha>> {
  const linhas = await executor
    .select({ id: produtos.id, status: produtos.status, descricao: produtos.descricao, origem: produtos.origem, papel: produtos.papelProducao, insumo: produtos.insumo, dados: produtos.dados, custo: produtos.custo, margem: produtos.margem, grupoId: produtos.grupoId, subgrupoId: produtos.subgrupoId })
    .from(produtos)
    .where(eq(produtos.empresaId, empresaId));
  return new Map(
    linhas.map((p) => {
      const d = (p.dados ?? {}) as { unidade?: unknown; quantidadeIndividual?: unknown; unidadeIndividual?: unknown; pesoUnidadeG?: unknown; pesoDrenado?: unknown; densidade?: unknown; qtdEmbalagem?: unknown; transformacao?: { quantidade?: unknown; unidade?: unknown } | null };
      return [
        p.id,
        {
          id: p.id,
          nome: p.descricao,
          base: serveDeBase(p),
          fabricado: p.origem === "fabricado",
          ativo: p.status === "ativo",
          unidade: typeof d.unidade === "string" ? d.unidade : null,
          quantidadeIndividual: Number(d.quantidadeIndividual) > 0 ? Number(d.quantidadeIndividual) : null,
          unidadeIndividual: typeof d.unidadeIndividual === "string" ? d.unidadeIndividual : null,
          pesoUnidadeG: Number(d.pesoUnidadeG) > 0 ? Number(d.pesoUnidadeG) : null,
          pesoDrenado: Number(d.pesoDrenado) > 0 ? Number(d.pesoDrenado) : null,
          densidade: Number(d.densidade) > 0 ? Number(d.densidade) : null,
          custoUnitario: p.custo != null && Number(p.custo) > 0 ? Number(p.custo) / (Number(d.qtdEmbalagem) > 0 ? Number(d.qtdEmbalagem) : 1) : null,
          margem: p.margem != null ? Number(p.margem) : null,
          grupoId: p.grupoId,
          subgrupoId: p.subgrupoId,
          transformacao: d.transformacao && Number(d.transformacao.quantidade) > 0 ? { quantidade: Number(d.transformacao.quantidade), unidade: String(d.transformacao.unidade ?? "") } : null
        }
      ];
    })
  );
}
export async function bensParaFicha(empresaId: string, executor: Executor = banco) {
  const [bens, processos, locais] = await Promise.all([
    executor.select({ id: patrimonioBens.id }).from(patrimonioBens).where(eq(patrimonioBens.empresaId, empresaId)),
    executor.select().from(patrimonioBemProcessos).where(eq(patrimonioBemProcessos.empresaId, empresaId)),
    executor.select({ id: producaoLocais.id }).from(producaoLocais).where(eq(producaoLocais.empresaId, empresaId))
  ]);
  const processosDo = new Map<string, string[]>();
  for (const p of processos) processosDo.set(p.bemId, [...(processosDo.get(p.bemId) ?? []), p.tipoProcessoId]);
  return { bens: new Set(bens.map((b) => b.id)), processosDo, locais: new Set(locais.map((l) => l.id)) };
}

/** Os bens como a conta da ficha os lê: nome, energia, consumo por hora e os ciclos. */
export async function bensParaContas(empresaId: string, executor: Executor = banco): Promise<Map<string, FT.BemDaConta>> {
  const linhas = await executor.select({ id: patrimonioBens.id, nome: patrimonioBens.nome, dados: patrimonioBens.dados }).from(patrimonioBens).where(eq(patrimonioBens.empresaId, empresaId));
  return new Map(
    linhas.map((b) => {
      const d = (b.dados ?? {}) as { energia?: unknown; consumoHora?: unknown; ciclos?: unknown };
      return [
        b.id,
        {
          id: b.id,
          nome: b.nome,
          energia: typeof d.energia === "string" ? d.energia : null,
          consumoHora: Number(d.consumoHora) > 0 ? Number(d.consumoHora) : null,
          ciclos: Array.isArray(d.ciclos) ? (d.ciclos as FT.CicloDoBem[]) : []
        }
      ];
    })
  );
}