/*
 * Produção: regras puras, sem tela e sem armazenamento. Fonte única (P-97, entrega 6, parte 2; 15/12/2026): o site antigo usa a cópia
 * gerada dist/producao/dominio.js (window.CicluzProducaoDominio), por servidor/scripts/gerar-regras-producao.mjs; as telas React e o
 * servidor das partes 3 a 5 importam daqui. Testado em tests/producao-dominio.cjs (contra a cópia) e em
 * servidor/tests/unidade/producao-dominio.test.ts. Era dist/producao/dominio.js escrito à mão; as contas são as mesmas, linha a linha.
 * Fonte das regras: reunião com o Rodrigo (05/11/2026) e a planilha "NOVO SISTEMA PRALÍS" (docs/PRODUCAO_ESPECIFICACAO.md).
 * Nada aqui calcula dinheiro.
 */
import * as FR from "../ficha-regras.ts";
import * as PAT from "../patrimonio-dominio.ts";

type Opcao = readonly [string, string];
type Processo = PAT.ProcessoCatalogo;
/** O bem do Patrimônio como o site guarda (só o que as regras leem). */
type Bem = Parameters<typeof PAT.ciclosDoBem>[0] & { nome?: string };

/* ---------- Listas da planilha (grafia corrigida) ---------- */
// Processo da etapa: desde 10/12/2026 vem do catálogo único da empresa (tabela tipos_processo). Níveis profissionais: fonte única em
// servidor/shared/src/producao/quem-executa.ts.
export const PARTES: Opcao[] = [["massa", "Massa"], ["recheio", "Recheio"], ["cobertura", "Cobertura"], ["ingrediente", "Ingrediente"]];
export const CATEGORIAS = PAT.CATEGORIAS_TODAS;
export const ENERGIAS: Opcao[] = [["nenhuma", "Não consome"], ["eletrica", "Energia elétrica"], ["gas", "Gás"], ["solar", "Energia solar"]];
export const UNIDADE_CONSUMO: Record<string, string> = { eletrica: "kWh por hora", gas: "kg de gás por hora" };
export const CONFERENCIAS: Opcao[] = [["nenhuma", "Sem conferência"], ["1", "Conferência em 1 etapa (saída da produção)"], ["2", "Conferência em 2 etapas (saída e chegada na loja)"]];
export const VISOES: Opcao[] = [["horario", "Por horário"], ["turno", "Por turno"], ["processo", "Por processo"], ["setor", "Por setor"], ["cargo", "Por cargo"], ["produto", "Por produto"]];
// Turno pela hora em que a janela começa (decisão do Zé, 06/11/2026): Manhã das 05:00 às 14:00, Tarde das 14:00 às 22:00. Das 22:00 às
// 05:00 não há turno definido: "Fora do turno" (não se inventa um terceiro turno).
export const turnoDe = (janelaDe: string | null | undefined): string =>
  !janelaDe ? "" : janelaDe >= "05:00" && janelaDe < "14:00" ? "Manhã" : janelaDe >= "14:00" && janelaDe < "22:00" ? "Tarde" : "Fora do turno";
export const SITUACOES_PEDIDO: Record<string, readonly [string, string]> = {
  rascunho: ["Para fazer", "atencao"], enviado: ["Na produção", "info"], pronto: ["Pronto para abastecer", "marca"],
  conferencia_loja: ["Conferir na loja", "atencao"], abastecido: ["Abastecido", "positivo"], cancelado: ["Cancelado", "negativo"]
};
export const nomeDe = (lista: readonly Opcao[], id: string): string => (lista.find((x) => x[0] === id) ?? [null, ""])[1];

const EPS = 1e-9;
export const arred = (n: unknown, casas = 3): number => {
  const f = 10 ** casas;
  return Math.round((Number(n) + Number.EPSILON) * f) / f;
};
const numero = (v: unknown): number => Number(v) || 0;

/* ---------- Manutenção do patrimônio: as regras são do Patrimônio; ficam aqui com o mesmo nome para quem já as chama ---------- */
export const AVISO_MANUTENCAO_DIAS = PAT.AVISO_MANUTENCAO_DIAS;
export const proximaData = PAT.proximaData;
export const situacaoManutencao = PAT.situacaoManutencao;

/* ---------- Regra de pedido da Ficha do Produto (passo 5, 02/12/2026) ----------
 * Quem diz como o produto é pedido é a Ficha do Produto: mínimo, múltiplos, máximo, utensílio padrão e quanto cabe nele. As regras
 * puras da Ficha moram em servidor/shared/src/ficha-regras.ts. */
export const fichaRegras = () => FR;
type RegraPedido = Parameters<typeof FR.arredondarAoPedido>[1] & {
  utensilioPadraoId?: string | null;
  porUtensilio?: number | null;
  utensiliosPorCiclo?: number | null;
  equipamentoId?: string | null;
  papel?: string | null;
  modelo?: string | null;
  modoEstoque?: string | null;
};
type Formato = { utensilioId: string; colunas: number; linhas: number; aceitaMeia?: boolean };

/** Quantos cabem num utensílio (formato { colunas, linhas }: o da regra tem colunas = quanto cabe e linhas = 1). */
export const fornada = (f: Formato | null | undefined): number => (f && f.colunas > 0 && f.linhas > 0 ? f.colunas * f.linhas : 0);
/** O "formato" que o motor e o plano usam, tirado da regra da Ficha; sem utensílio padrão ou sem a quantidade, null. */
export const formatoDaRegra = (r: RegraPedido | null | undefined): Formato | null =>
  r && r.utensilioPadraoId && numero(r.porUtensilio) > 0 ? { utensilioId: r.utensilioPadraoId, colunas: numero(r.porUtensilio), linhas: 1, aceitaMeia: false } : null;
/** Quantos utensílios a quantidade ocupa (ex.: 54 un em utensílio de 36 = 1,5). */
export const utensilios = (qtd: number, f: Formato | null | undefined): number => (fornada(f) ? arred(qtd / fornada(f), 2) : 0);
/** Mensagem se a quantidade não respeita a regra da Ficha (mínimo, múltiplos, máximo); '' = em ordem. Sem regra, só pede > 0. */
export function validarQuantidade(qtd: number, regra: Parameters<typeof FR.conferirQuantidade>[1] | null | undefined): string {
  if (!(qtd > 0)) return "Informe uma quantidade maior que zero.";
  return regra ? FR.conferirQuantidade(qtd, regra) : "";
}
/** Mensagem de por que o produto não pode ser pedido à produção ('' = pode): sem a Etapa 1 ou com a ficha pendente (RN02). */
export const motivoSemPedido = (nome: string, regra: Parameters<typeof FR.motivoSemPedido>[1] | undefined): string => FR.motivoSemPedido(nome, regra ?? null);
/** O produto trabalha com estoque? Produto base sempre (P-72 resposta 1); o final, quando o modelo de pedido da Ficha é "estoque". */
export const comEstoqueDaRegra = (r: RegraPedido | null | undefined): boolean => Boolean(r && (r.papel === "base" || r.modelo === "estoque"));
/** P-76 (call de 04/12): como a loja pede. No "pede ao estoque", de N em N ao estoque (vazio = de 1 em 1); nos outros, pela Ficha. */
export const regraDaLoja = <R extends Parameters<typeof FR.regraDaLoja>[0]>(r: R | null | undefined): R | null | undefined => (r ? FR.regraDaLoja(r) : r);
/** P-76 (resposta 9): 'automatica', 'aval' (semiautomático) ou '' (manual). Sem o modo escolhido, 'aval' (como era). */
export const reposicaoDoModo = (r: RegraPedido | null | undefined): "" | "automatica" | "aval" =>
  r && r.modoEstoque === "manual" ? "" : r && r.modoEstoque === "automatico" ? "automatica" : "aval";
/** Janela sugerida no pedido extra e na reposição: começa daqui a 1 hora e dura `horas`, sempre dentro do dia. */
export function janelaSugerida(agora: Date, horas: number): { de: string; ate: string } {
  const inicio = Math.min(agora.getHours() + 1, 22);
  const fim = Math.min(inicio + horas, 23);
  const hh = (h: number) => String(h).padStart(2, "0") + ":00";
  return { de: hh(inicio), ate: hh(fim) };
}

/* ---------- Locais de produção e regra por vínculo (Produção Inteligente, P-71 F2, 01/12/2026) ---------- */
export const MODELOS_LOCAL: Opcao[] = [["unificada", "Unificada (atende várias unidades)"], ["individual", "Individual (só a própria unidade)"]];
export const TRATAMENTOS_VINCULO: Opcao[] = [["transferencia", "Transferência interna"], ["compra_venda", "Compra e venda (com nota fiscal)"]];
export const REGRAS_VINCULO_PADRAO: Record<string, string> = { matriz: "transferencia", filial: "transferencia", franquia: "compra_venda", parceira: "compra_venda" };
/** Regras em uso: as gravadas por cima do padrão; '' = a definir. */
export const regrasVinculo = (salvas: unknown): Record<string, string> => ({ ...REGRAS_VINCULO_PADRAO, ...(salvas && typeof salvas === "object" ? (salvas as Record<string, string>) : {}) });
const chaveTexto = (s: unknown) => String(s || "").replace(/\s+/g, " ").trim().normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");
type LocalProducao = { id?: string; nome?: string; localId?: string | null; modelo?: string; empresaId?: string | null; atende?: string[] | null };
/** Mensagem do primeiro problema do local ('' = em ordem). empresas: [{ id }] cadastradas; existentes: os outros locais. */
export function validarLocalProducao(l: LocalProducao, { existentes = [], empresas = [] }: { existentes?: LocalProducao[]; empresas?: { id: string }[] } = {}): string {
  const nome = String(l.nome || "").trim();
  if (nome.length < 2) return "Informe o nome do local de produção (ex.: Cozinha Central).";
  if (existentes.some((x) => x.id !== l.id && chaveTexto(x.nome) === chaveTexto(nome))) return 'Já existe um local de produção com o nome "' + nome + '".';
  if (!l.localId) return "Escolha onde fica (área ou setor da árvore de locais).";
  if (!MODELOS_LOCAL.some(([k]) => k === l.modelo)) return "Escolha o modelo: unificada ou individual.";
  if (empresas.length) {
    if (!l.empresaId) return "Escolha a unidade (empresa) dona da cozinha.";
    if (!empresas.some((e) => e.id === l.empresaId)) return "A unidade escolhida não existe mais em Configurações › Empresa.";
    if (l.modelo === "unificada") {
      if (!(l.atende || []).length) return "Marque as unidades que esta cozinha atende.";
      if ((l.atende || []).some((id) => !empresas.some((e) => e.id === id))) return "Uma unidade marcada não existe mais em Configurações › Empresa.";
    }
  }
  return "";
}
/** Unidades que o local atende: a própria (individual) ou as marcadas (unificada). */
export const unidadesAtendidas = (l: LocalProducao | null | undefined): string[] =>
  !l ? [] : l.modelo === "individual" ? (l.empresaId ? [l.empresaId] : []) : [...new Set(l.atende || [])];

/* ---------- Ficha técnica (o formato do motor: CicluzFichaTecnica.fichaParaMotor) ---------- */
type Faixa = { faixaDe?: number | null; faixaAte?: number | null };
type Ingrediente = { produtoId?: string; quantidade: number; unidade?: string; [k: string]: unknown };
type Capacidade = { valor: number; unidade: string };
type RecursoFicha = Faixa & {
  patrimonioId?: string | null;
  tempoMin?: unknown;
  acompanhamento?: unknown;
  porCiclo?: boolean;
  /** Demanda de 21/12, entrega 3: o tempo multiplica pela quantidade pedida. */
  porUnidade?: boolean;
  junto?: boolean;
  capacidade?: Capacidade | null;
  [k: string]: unknown;
};
type EtapaFicha = Faixa & { ingredientes?: Ingrediente[]; recursos?: RecursoFicha[]; processo?: string; [k: string]: unknown };
type FichaMotor = { quantidadeBase?: number; etapas?: EtapaFicha[]; massaBaseId?: string | null; pesoUnitarioG?: number | null; [k: string]: unknown };

export const tempoEfetivo = (tempoMin: unknown, acompanhamento: unknown): number => arred(numero(tempoMin) * numero(acompanhamento), 2);
export const naFaixa = (x: Faixa, qtd: number): boolean => (x.faixaDe == null || qtd >= x.faixaDe - EPS) && (x.faixaAte == null || qtd <= x.faixaAte + EPS);
/** Quilos de um ingrediente na unidade dada (só KG e G pesam; o resto não entra na capacidade). */
export const emKg = (quantidade: number, unidade: string | undefined): number => (unidade === "KG" ? quantidade : unidade === "G" ? quantidade / 1000 : 0);
/** Ingredientes da etapa escalados para a quantidade pedida (proporcional à quantidade-base da ficha). */
export function ingredientesPara(etapa: EtapaFicha, ficha: FichaMotor, qtd: number): Ingrediente[] {
  const fator = numero(ficha.quantidadeBase) > 0 ? qtd / numero(ficha.quantidadeBase) : 1;
  return (etapa.ingredientes || []).map((i) => ({ ...i, quantidade: arred(i.quantidade * fator) }));
}
/** Lotes: se a carga passa da capacidade do equipamento, o processo se repete [20:26]. KG/G compara com o peso; UN com a quantidade. */
export function lotes(capacidade: Capacidade | null | undefined, { kg, quantidade }: { kg: number; quantidade: number }): number {
  if (!capacidade || !(capacidade.valor > 0)) return 1;
  const cap = capacidade.unidade === "G" ? capacidade.valor / 1000 : capacidade.valor;
  const carga = capacidade.unidade === "KG" || capacidade.unidade === "G" ? kg : capacidade.unidade === "UN" ? quantidade : 0;
  if (!(carga > 0)) return 1;
  return Math.max(1, Math.ceil(carga / cap - 1e-9));
}
type CtxPlano = { formato?: Formato | null; bens?: Bem[] };
/** Capacidade que repete o processo: o primeiro ciclo por batida do bem em peso ou unidade; ou o ciclo em utensílio vezes a fornada. */
export function capacidadeDoBem(bem: Bem | null | undefined, { formato = null, bens = [] }: CtxPlano = {}): Capacidade | null {
  if (!bem) return null;
  const ciclos = PAT.ciclosDoBem(bem);
  const c = ciclos.find((x) => x.tipo === "discreto" && ["KG", "G", "UN"].includes(String(x.unidade)) && numero(x.maximo) > 0);
  if (c) return { valor: numero(c.maximo), unidade: String(c.unidade) };
  // Ciclo em utensílio (forno: 8 assadeiras): vira unidades do produto pela fornada (01/12/2026: 480 pães num forno de 240 = 2 fornadas).
  const u = formato && fornada(formato) ? ciclos.find((x) => x.tipo === "discreto" && x.unidade === "UTS" && numero(x.maximo) > 0) : null;
  const fator = u && formato ? PAT.fatorUtensilio(u.utensilioId, formato.utensilioId, bens) : null;
  return u && fator && formato ? { valor: Math.floor(numero(u.maximo) * fator * fornada(formato) + 1e-9), unidade: "UN" } : null;
}
/** Plano de uma ficha para uma quantidade: por etapa, os ingredientes escalados, os recursos da faixa, os lotes e os tempos. */
export function planoDaFicha(ficha: FichaMotor, qtd: number, patrimonio: (id: string) => Bem | null | undefined = () => null, ctx: CtxPlano = {}) {
  const etapas = (ficha.etapas || []).filter((e) => naFaixa(e, qtd)).map((e, i) => {
    const ingredientes = ingredientesPara(e, ficha, qtd);
    const kg = arred(ingredientes.reduce((s, x) => s + emKg(x.quantidade, x.unidade), 0));
    const recursos = (e.recursos || []).filter((r) => naFaixa(r, qtd)).map((r) => {
      const bem = r.patrimonioId ? (patrimonio(r.patrimonioId) ?? null) : null;
      // C15 (Bloco C): a capacidade gravada na etapa vale antes do ciclo do equipamento. P-97, entrega 4: o fixo conta uma vez. Demanda de
      // 21/12, entrega 3: o por unidade conta a quantidade pedida (o processo não se repete: 1 lote).
      const n = r.porUnidade || r.porCiclo === false ? 1 : lotes(r.capacidade || capacidadeDoBem(bem, ctx), { kg, quantidade: qtd });
      const tempo = arred(numero(r.tempoMin) * (r.porUnidade ? Math.max(0, qtd) : n), 2);
      return { ...r, bem, lotes: n, tempo, tempoEquipe: tempoEfetivo(tempo, r.acompanhamento) };
    });
    // P-97, entrega 4: o recurso "junto" roda com o anterior: a etapa conta o maior de cada grupo e soma os grupos (a equipe soma tudo).
    let grupo = 0;
    const tempo = arred(
      recursos.reduce((s, r, j) => {
        if (j > 0 && r.junto) {
          grupo = Math.max(grupo, r.tempo);
          return s;
        }
        const total = s + grupo;
        grupo = r.tempo;
        return total;
      }, 0) + grupo,
      2
    );
    const tempoEquipe = arred(recursos.reduce((s, r) => s + r.tempoEquipe, 0), 2);
    return { ...e, numero: i + 1, ingredientes, kg, recursos, tempo, tempoEquipe, lotes: recursos.reduce((m, r) => Math.max(m, r.lotes), 1) };
  });
  return { etapas, tempo: arred(etapas.reduce((s, e) => s + e.tempo, 0), 2), tempoEquipe: arred(etapas.reduce((s, e) => s + e.tempoEquipe, 0), 2) };
}

/* ---------- Pedido entre unidades (P-71 F4, 01/12/2026) ---------- */
type ConfigProducao = { conferencia?: string | null; porUnidade?: Record<string, { conferencia?: string }> | null };
/** O "com estoque" vem só da Ficha (P-76); por unidade muda só a conferência no recebimento. */
export function modeloDaUnidade(c: ConfigProducao | null | undefined, unidadeId: string | null | undefined, comEstoquePadrao: unknown) {
  const u = (c && c.porUnidade && unidadeId && c.porUnidade[unidadeId]) || {};
  const propria = CONFERENCIAS.some(([k]) => k === u.conferencia);
  return { comEstoque: Boolean(comEstoquePadrao), conferencia: propria ? String(u.conferencia) : (c && c.conferencia) || "nenhuma", proprio: propria };
}
type Empresa = { id: string; vinculo?: string };
/** '' (mesma unidade ou sem unidade), 'transferencia', 'compra_venda' ou 'a_definir'. Vale o vínculo da parte que não é a matriz. */
export function tratamentoEntre(empresaCozinha: Empresa | null | undefined, empresaPedido: Empresa | null | undefined, regras: Record<string, string> = {}): string {
  if (!empresaCozinha || !empresaPedido || empresaCozinha.id === empresaPedido.id) return "";
  const outra = empresaPedido.vinculo === "matriz" ? empresaCozinha : empresaPedido;
  return regras[String(outra.vinculo)] || "a_definir";
}
export const nomeTratamento = (t: string): string => (t === "a_definir" ? "Regra a definir" : nomeDe(TRATAMENTOS_VINCULO, t));
/** A cozinha atende a unidade? Cozinha cadastrada antes das empresas (sem dona e sem unidades marcadas) não bloqueia. */
export const cozinhaAtende = (local: LocalProducao | null | undefined, unidadeId: string | null | undefined): boolean =>
  !local || !unidadeId || (!local.empresaId && !(local.atende || []).length) || unidadesAtendidas(local).includes(unidadeId);

/* ---------- Motor de ciclo (P-71 F5, 01/12/2026; revisto em 02/12/2026) ----------
 * Agrupa os itens a produzir pela massa base, converte em massa e em utensílios, confere com a masseira e diz os ciclos no equipamento
 * da Ficha. TUDO É INFORMAÇÃO (P-72 resposta 3): não sugere completar a fornada e não trava abaixo do mínimo. */
type Masseira = { nome: string; minimo: number | null; maximo: number };
function masseiraDe(fichas: (FichaMotor | null | undefined)[], bem: (id: string) => Bem | null | undefined, processos: Processo[] = []): Masseira | null {
  // Primeiro os equipamentos das etapas de misturar; só depois qualquer ciclo em peso (um forno antigo com "capacidade em kg" não passa na frente).
  const misturar = PAT.processoDaEtapa("misturar", processos);
  const ehMisturar = (e: EtapaFicha) => PAT.processoDaEtapa(e.processo, processos) === misturar;
  const ordenados = (f: FichaMotor) => [...(f.etapas || []).filter(ehMisturar), ...(f.etapas || []).filter((e) => !ehMisturar(e))].flatMap((e) => e.recursos || []);
  for (const f of fichas) {
    if (!f) continue;
    for (const r of ordenados(f)) {
      const b = r.patrimonioId ? bem(r.patrimonioId) : null;
      const c = b ? PAT.ciclosDoBem(b).find((x) => x.tipo === "discreto" && (x.unidade === "KG" || x.unidade === "G") && numero(x.maximo) > 0) : null;
      if (b && c) {
        const k = (v: number | null | undefined) => (v == null ? null : c.unidade === "G" ? v / 1000 : v);
        return { nome: String(b.nome ?? ""), minimo: k(c.minimo), maximo: k(c.maximo) ?? 0 };
      }
    }
  }
  return null;
}
type ProdutoDoGrupo = { produtoId: string; quantidade: number; kg: number | null; utensilios: number | null };
type GrupoMassa = { chave: string; massaBaseId: string; nome: string; kg: number; kgConhecido: boolean; produtos: ProdutoDoGrupo[]; masseira: Masseira | null };
type CicloEquip = { equipamentoId: string; equipamento: string; ciclos: number; produtos: string[] };
export type CtxMotor = {
  ficha?: (produtoId: string) => FichaMotor | null | undefined;
  regra?: (produtoId: string) => RegraPedido | null | undefined;
  bem?: (id: string) => Bem | null | undefined;
  nome?: (id: string) => string;
  processos?: Processo[];
};
export function motorDeCiclo(itens: { produtoId: string; quantidade: number }[] | null | undefined, { ficha = () => null, regra = () => null, bem = () => null, nome = (id) => id, processos = [] }: CtxMotor = {}) {
  const grupos = new Map<string, GrupoMassa>();
  const equipamentos = new Map<string, CicloEquip>();
  for (const i of itens || []) {
    if (!(i.quantidade > 0)) continue;
    const r = regra(i.produtoId);
    // Ciclos no equipamento da Ficha (RN06/RN07); produtos com o mesmo equipamento somam. Só informação.
    const ciclos = r && r.equipamentoId ? FR.ciclosDoPedido(i.quantidade, numero(r.porUtensilio), numero(r.utensiliosPorCiclo)) : null;
    if (r && r.equipamentoId && ciclos != null) {
      const e = equipamentos.get(r.equipamentoId) || { equipamentoId: r.equipamentoId, equipamento: (bem(r.equipamentoId) || {}).nome || "Equipamento", ciclos: 0, produtos: [] };
      e.ciclos += ciclos;
      e.produtos.push(i.produtoId);
      equipamentos.set(r.equipamentoId, e);
    }
    const f = ficha(i.produtoId);
    if (!f) continue;
    const formato = formatoDaRegra(r);
    const chave = f.massaBaseId || i.produtoId;
    const g = grupos.get(chave) || { chave, massaBaseId: f.massaBaseId || "", nome: f.massaBaseId ? nome(f.massaBaseId) : nome(i.produtoId), kg: 0, kgConhecido: true, produtos: [], masseira: null };
    const kg = numero(f.pesoUnitarioG) > 0 ? arred((i.quantidade * numero(f.pesoUnitarioG)) / 1000, 3) : null;
    if (kg == null) g.kgConhecido = false;
    else g.kg += kg;
    if (!g.masseira) g.masseira = masseiraDe([f.massaBaseId ? ficha(f.massaBaseId) : null, f], bem, processos);
    g.produtos.push({ produtoId: i.produtoId, quantidade: i.quantidade, kg, utensilios: formato ? utensilios(i.quantidade, formato) : null });
    grupos.set(chave, g);
  }
  const lista = [...grupos.values()].map((g) => {
    const kg = arred(g.kg, 3);
    const m = g.masseira;
    const batidas = m && m.maximo > 0 && g.kgConhecido && kg > 0 ? Math.max(1, Math.ceil(kg / m.maximo - 1e-9)) : null;
    const kgPorBatida = batidas ? arred(kg / batidas, 3) : null;
    // O mínimo vale para cada batida (41 kg numa masseira de 30 a 40 = 2 batidas de 20,5 kg, abaixo do mínimo). Só informa: não trava.
    return { ...g, kg, batidas, kgPorBatida, abaixoDoMinimo: Boolean(m && m.minimo != null && g.kgConhecido && (kgPorBatida != null ? kgPorBatida : kg) < m.minimo) };
  });
  return { grupos: lista, ciclos: [...equipamentos.values()].map((e) => ({ ...e, ciclos: arred(e.ciclos, 3) })) };
}
/** Texto curto do grupo de massa: "Massa pão de sal: 31,2 kg em 1 batida (até 40 kg)". */
export function textoGrupoMassa(
  g: { nome: string; kg: number; kgConhecido: boolean; batidas: number | null; kgPorBatida: number | null; masseira: Masseira | null },
  numeroTxt: (v: number | null) => string = (v) => String(v)
): string {
  if (!g.kgConhecido) return g.nome + ": falta o peso por unidade em alguma ficha.";
  const m = g.masseira;
  return (
    g.nome + ": " + numeroTxt(g.kg) + " kg" +
    (g.batidas && m ? " em " + g.batidas + (g.batidas > 1 ? " batidas de " + numeroTxt(g.kgPorBatida) + " kg" : " batida") + " (" + m.nome + (m.minimo != null ? " " + numeroTxt(m.minimo) + " a " : " até ") + numeroTxt(m.maximo) + " kg)" : "")
  );
}

/* ---------- Tempo e cronograma (P-71 F6, 01/12/2026) ----------
 * Etapas em sequência dentro de cada ordem; um equipamento faz uma coisa por vez. Pessoas (pendência (h) da P-71): com a equipe
 * cadastrada, a linha com acompanhamento ocupa uma pessoa de um dos cargos que podem fazê-la; cargo fora da equipe não limita. */
const chaveCargo = (s: unknown) => String(s || "").trim().toLocaleUpperCase("pt-BR");
type RecursoOrdem = { patrimonioId?: string | null; acompanhamento?: unknown; cargosAptos?: { cargoNome?: string }[]; cargoNome?: string; cargosAlternativos?: { cargoNome?: string }[] };
type EtapaOrdem = { numero?: number; processo?: string | null; tempo?: unknown; fim?: unknown; inicio?: unknown; recursos?: RecursoOrdem[] };
type OrdemMotor = { id: string; numero?: number; produtoId?: string; janelaDe?: string; origem?: string; pedidoId?: string | null; status?: string; etapas?: EtapaOrdem[] };
// Bloco E2 (13/12/2026): quem pode fazer = cargosAptos. A ordem gravada antes guarda o cargo e o alternativo dela e continua sendo lida assim.
const cargosDoRecurso = (r: RecursoOrdem): string[] =>
  (Array.isArray(r.cargosAptos) ? r.cargosAptos.map((c) => c.cargoNome) : [r.cargoNome, ...(r.cargosAlternativos || []).map((x) => x.cargoNome)]).filter((x): x is string => Boolean(x));
export function cronograma(ordens: OrdemMotor[] | null | undefined, { inicioMin = 0, equipe = {} }: { inicioMin?: number; equipe?: Record<string, unknown> | null } = {}) {
  const livre = new Map<string, number>();
  const linhas: { ordemId: string; numero: number | undefined; produtoId: string | undefined; janelaDe: string; etapa: number | undefined; processo: string | null | undefined; inicioMin: number; fimMin: number; equipamentos: string[]; cargos: string[] }[] = [];
  let fim = inicioMin;
  const pessoas = new Map<string, number[]>(
    Object.entries(equipe || {})
      .filter(([, n]) => Number(n) > 0)
      .map(([k, n]) => [chaveCargo(k), Array.from({ length: Math.floor(Number(n)) }, () => inicioMin)])
  );
  const vagas = (r: RecursoOrdem) => cargosDoRecurso(r).map(chaveCargo).filter((k) => pessoas.has(k));
  const ehMassa = (o: OrdemMotor) => (o.origem === "massa_base" ? 0 : 1);
  const fila = [...(ordens || [])].sort((a, b) => String(a.janelaDe || "").localeCompare(String(b.janelaDe || "")) || ehMassa(a) - ehMassa(b) || (a.numero || 0) - (b.numero || 0));
  // As outras ordens do mesmo pedido começam depois que a massa base dele fica pronta.
  const fimMassa: Record<string, number> = {};
  for (const o of fila) {
    const daMassa = o.pedidoId ? fimMassa[o.pedidoId] : undefined;
    let t = o.origem !== "massa_base" && o.pedidoId && daMassa != null ? Math.max(inicioMin, daMassa) : inicioMin;
    for (const e of o.etapas || []) {
      if (e.fim) continue; // etapa já concluída não ocupa o cronograma
      const equip = [...new Set((e.recursos || []).map((r) => r.patrimonioId).filter((x): x is string => Boolean(x)))];
      let ini = Math.max(t, ...equip.map((id) => livre.get(id) ?? inicioMin));
      // Para cada linha com cargo controlado, a pessoa (de um dos cargos que podem fazer) que fica livre primeiro.
      const escolhas = (e.recursos || [])
        .filter((r) => Number(r.acompanhamento ?? 1) > 0 && vagas(r).length)
        .map((r) => {
          let melhor: { k: string; i: number; livreEm: number } | null = null;
          vagas(r).forEach((k) =>
            (pessoas.get(k) ?? []).forEach((livreEm, i) => {
              if (!melhor || livreEm < melhor.livreEm) melhor = { k, i, livreEm };
            })
          );
          return melhor as { k: string; i: number; livreEm: number } | null;
        })
        .filter((x): x is { k: string; i: number; livreEm: number } => x != null);
      escolhas.forEach((x) => {
        ini = Math.max(ini, x.livreEm);
      });
      const fimEtapa = ini + numero(e.tempo);
      equip.forEach((id) => livre.set(id, fimEtapa));
      escolhas.forEach((x) => {
        const lista = pessoas.get(x.k);
        if (lista) lista[x.i] = fimEtapa;
      });
      linhas.push({ ordemId: o.id, numero: o.numero, produtoId: o.produtoId, janelaDe: o.janelaDe || "", etapa: e.numero, processo: e.processo, inicioMin: ini, fimMin: fimEtapa, equipamentos: equip, cargos: [...new Set((e.recursos || []).flatMap(cargosDoRecurso).filter(Boolean))] });
      t = fimEtapa;
      fim = Math.max(fim, fimEtapa);
    }
    if (o.origem === "massa_base" && o.pedidoId) fimMassa[o.pedidoId] = Math.max(fimMassa[o.pedidoId] || 0, t);
  }
  const fimPorOrdem: Record<string, number> = {};
  linhas.forEach((l) => {
    fimPorOrdem[l.ordemId] = Math.max(fimPorOrdem[l.ordemId] || 0, l.fimMin);
  });
  return { linhas: linhas.sort((a, b) => a.inicioMin - b.inicioMin || (a.numero ?? 0) - (b.numero ?? 0)), fimMin: fim, fimPorOrdem };
}
/** "HH:MM" de minutos desde a meia-noite (passa de 24 h: "+1d"). */
export const horaDosMinutos = (m: number): string => {
  const d = Math.floor(m / 1440);
  const r = Math.round(m - d * 1440);
  return String(Math.floor(r / 60)).padStart(2, "0") + ":" + String(r % 60).padStart(2, "0") + (d > 0 ? " (+" + d + "d)" : "");
};
export const minutosDaHora = (h: unknown): number | null => {
  const m = /^(\d{2}):(\d{2})/.exec(String(h || ""));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/* ---------- Estoque (decisões do Zé, 05/11: usa o saldo do Compras e baixa os ingredientes) ---------- */
const FATOR: Record<string, readonly [string, number]> = { G: ["KG", 0.001], KG: ["KG", 1], ML: ["LT", 0.001], LT: ["LT", 1], L: ["LT", 1] };
const base = (qtd: number, un: string): [number, string] => {
  const f = FATOR[un];
  return f ? [qtd * f[1], f[0]] : [qtd, un];
};
type ProdutoEstoque = { unidade?: string; quantidadeIndividual?: number | null; unidadeIndividual?: string | null; transformacao?: { quantidade?: number; unidade?: string } | null };
/** Converte a quantidade da ficha para a unidade do estoque do produto (mesma unidade, kg↔g, l↔ml ou o conteúdo de uma unidade). */
export function converter(qtd: number, unidade: string, produto: ProdutoEstoque | null | undefined): number | null {
  if (!produto || !(qtd >= 0)) return null;
  if (unidade === produto.unidade) return arred(qtd, 4);
  const [q, b] = base(qtd, unidade);
  const fp = produto.unidade ? FATOR[produto.unidade] : undefined;
  if (fp && fp[0] === b) return arred(q / fp[1], 4);
  const conteudos: [number, string][] = [];
  if (numero(produto.quantidadeIndividual) > 0 && produto.unidadeIndividual) conteudos.push(base(numero(produto.quantidadeIndividual), produto.unidadeIndividual));
  if (produto.transformacao && numero(produto.transformacao.quantidade) > 0) conteudos.push(base(numero(produto.transformacao.quantidade), String(produto.transformacao.unidade)));
  const c = conteudos.find(([v, u]) => u === b && v > 0);
  return c ? arred(q / c[0], 4) : null;
}
/** Produto com estoque: o pedido sai do que está livre; o que faltar vira produção, arredondada pela regra da Ficha. */
export function aProduzir(qtd: number, livre: number | null | undefined, regra: Parameters<typeof FR.arredondarAoPedido>[1]): { doEstoque: number; produzir: number } {
  const doEstoque = arred(Math.max(0, Math.min(qtd, livre || 0)));
  const falta = arred(qtd - doEstoque);
  const produzir = falta > 0 ? arred(FR.arredondarAoPedido(falta, regra || null)) : 0;
  return { doEstoque, produzir };
}
/** Reposição sugerida abaixo do mínimo: completa até o máximo (ou o mínimo), arredondada pela regra da Ficha. */
export function sugestaoReposicao(livre: number, regra: Parameters<typeof FR.arredondarAoPedido>[1], estoque: { estoqueMin?: unknown; estoqueMax?: unknown } | null | undefined): number {
  const min = estoque && estoque.estoqueMin != null && estoque.estoqueMin !== "" ? Number(estoque.estoqueMin) : null;
  const max = estoque && estoque.estoqueMax != null && estoque.estoqueMax !== "" ? Number(estoque.estoqueMax) : null;
  if (!regra || min == null || !(min > 0) || livre >= min) return 0;
  const alvo = max != null && max > 0 ? max : min;
  const q = FR.arredondarAoPedido(alvo - livre, regra);
  return q > 0 ? arred(q) : 0;
}

/* ---------- Mapa de produção ---------- */
type Tarefa = { janela?: string; janelaDe?: string; processo?: string; setor?: string; cargo?: string; produto?: string; quantidadeTexto?: string; ordemId?: string; [k: string]: unknown };
/** Agrupa as tarefas do mapa por horário, processo, setor, turno, cargo ou produto [35:05]. */
export function agrupar<T extends Tarefa>(tarefas: T[], visao: string, processos: Processo[] = []) {
  const catalogo = PAT.ordenarProcessos(processos);
  const posicao = (id: string) => {
    const i = catalogo.findIndex((p) => p.id === id);
    const j = i >= 0 ? i : PAT.PROCESSOS_INICIAIS.findIndex(([k]) => k === id);
    return String(j >= 0 ? j : 999).padStart(3, "0");
  };
  // [título, ordem]; ordem null = grupo "sem …", que vai para o fim.
  const chaves: Record<string, (t: T) => [string, string | null]> = {
    horario: (t) => [t.janela || "Sem horário", t.janela || null],
    processo: (t) => (t.processo ? [PAT.nomeDoProcesso(t.processo, processos), posicao(PAT.processoDaEtapa(t.processo, processos))] : ["Sem processo", null]),
    setor: (t) => [t.setor || "Sem local", t.setor || null],
    turno: (t) => {
      const x = turnoDe(t.janelaDe);
      return [x || "Sem horário", x === "Manhã" ? "1" : x === "Tarde" ? "2" : x === "Fora do turno" ? "3" : null];
    },
    cargo: (t) => [t.cargo || "Sem cargo definido", t.cargo || null],
    produto: (t) => [String(t.produto) + " · " + String(t.quantidadeTexto), (t.janela || "") + String(t.ordemId)]
  };
  const chave = chaves[visao] || ((t: T): [string, string | null] => [t.janela || "", t.janela || ""]);
  const grupos = new Map<string, { titulo: string; ordem: string | null; tarefas: T[] }>();
  for (const t of tarefas) {
    const [titulo, ordem] = chave(t);
    const g = grupos.get(titulo) || { titulo, ordem, tarefas: [] };
    g.tarefas.push(t);
    grupos.set(titulo, g);
  }
  return [...grupos.values()].sort((a, b) => Number(a.ordem == null) - Number(b.ordem == null) || String(a.ordem).localeCompare(String(b.ordem), "pt-BR"));
}

/** Situação da ordem a partir das etapas. */
export function situacaoOrdem(o: { status?: string; etapas?: { fim?: unknown; inicio?: unknown }[] }): "cancelada" | "pronta" | "em_producao" | "aguardando" {
  if (o.status === "cancelada") return "cancelada";
  const e = o.etapas || [];
  if (e.length && e.every((x) => x.fim)) return "pronta";
  if (e.some((x) => x.inicio)) return "em_producao";
  return "aguardando";
}
export const SITUACOES_ORDEM: Record<string, readonly [string, string]> = { aguardando: ["Aguardando", "neutro"], em_producao: ["Em produção", "info"], pronta: ["Pronta", "positivo"], cancelada: ["Cancelada", "negativo"] };

type ItemRelatorio = { produtoId: string; quantidade?: number | null; recebido?: number | null; real?: number | null; sobra?: number | null; descarte?: number | null };
/** Relatório por produto no período (pela data de entrega): pedido, produzido (ordens prontas), abastecido (real), sobra e descarte. */
export function relatorio(
  pedidos: { status: string; dataEntrega: string; itens: ItemRelatorio[] }[],
  ordens: { status?: string; dataEntrega: string; produtoId: string; quantidade: number; etapas?: { fim?: unknown; inicio?: unknown }[] }[],
  de?: string | null,
  ate?: string | null
) {
  const dentro = (dia: string) => (!de || dia >= de) && (!ate || dia <= ate);
  const r = new Map<string, { produtoId: string; pedido: number; produzido: number; real: number; sobra: number; descarte: number }>();
  const linha = (id: string) => {
    const l = r.get(id) || { produtoId: id, pedido: 0, produzido: 0, real: 0, sobra: 0, descarte: 0 };
    r.set(id, l);
    return l;
  };
  pedidos
    .filter((p) => p.status !== "cancelado" && p.status !== "rascunho" && dentro(p.dataEntrega))
    .forEach((p) =>
      p.itens.forEach((i) => {
        const l = linha(i.produtoId);
        l.pedido += i.quantidade || 0;
        l.real += i.recebido ?? i.real ?? 0;
        l.sobra += i.sobra || 0;
        l.descarte += i.descarte || 0;
      })
    );
  ordens
    .filter((o) => o.status !== "cancelada" && situacaoOrdem(o) === "pronta" && dentro(o.dataEntrega))
    .forEach((o) => {
      linha(o.produtoId).produzido += o.quantidade;
    });
  return [...r.values()].map((l) => ({ ...l, pedido: arred(l.pedido), produzido: arred(l.produzido), real: arred(l.real), sobra: arred(l.sobra), descarte: arred(l.descarte), desperdicio: l.real > 0 ? arred(l.descarte / l.real, 4) : 0 }));
}

/** Fechamento da folha: real, sobra e descarte não podem ser negativos nem passar do que existe. */
export function validarFechamento(itens: { real?: number | null; sobra?: number | null; descarte?: number | null; nome?: string }[]): string {
  for (const i of itens) {
    for (const k of ["real", "sobra", "descarte"] as const) {
      const v = i[k];
      if (v != null && !(v >= 0)) return "Os valores não podem ser negativos.";
    }
    if ((i.sobra || 0) + (i.descarte || 0) > (i.real || 0) + EPS) return "Sobra + descarte não podem passar do que foi produzido (" + String(i.nome) + ").";
  }
  return "";
}

export const minutos = (m: unknown): string => {
  const t = Math.round(numero(m));
  if (t < 60) return t + " min";
  return Math.floor(t / 60) + " h" + (t % 60 ? " " + String(t % 60).padStart(2, "0") + " min" : "");
};
export const pct = (f: unknown): string => Math.round(numero(f) * 100) + "%";
