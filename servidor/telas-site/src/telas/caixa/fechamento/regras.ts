import { gerentesDoOperador, type PessoaDoOrganograma } from "@cicluz/shared/caixa/gerente-regras.ts";
import { centavos, moeda, reais } from "@cicluz/shared/caixa/motor.ts";
import type { Fechamento, ItemDaMaquininha } from "@cicluz/shared/caixa/tipos.ts";
import { siteDoCaixa } from "../../../site/globais-vendas-caixa.ts";
import { caixa } from "../ponte.ts";

// Caixa — Fechamento: as contas e as pendências da tela. Portadas iguais de dist/caixa/fechamento-comum.js, -vendas.js, -maquininha.js,
// -revisao.js e fechamento.js (migração para TypeScript, 22/12/2026). O fechamento mora no estado do motor; ctx guarda só o que é da TELA.
// A leitura da folha e dos relatórios da maquininha (uma IA, no principal) é SIMULADA. Dados fictícios, em centavos, só em memória.

export type FormaPaga = "credito" | "debito" | "dinheiro" | "pix" | "voucher";
type FormaDoCartao = Exclude<FormaPaga, "dinheiro">;
/** [chave, nome na folha, se entra na comparação com o PDV] */
export const CAMPOS_FOLHA: [string, string, boolean][] = [
  ["trocoInicial", "Troco Inicial", true],
  ["saldoInicial", "Saldo Inicial", false],
  ["clientes", "CLIENTES (VND/TRANS)", false],
  ["credito", "Crédito", true],
  ["debito", "Débito", true],
  ["dinheiro", "Dinheiro", true],
  ["pix", "Pix", true],
  ["voucher", "Voucher", true],
  ["total", "Total", true],
  ["despesas", "Despesas", true],
  ["sangria", "Sangria", true],
  ["saldoFinal", "Saldo Final Dinheiro", false],
];
export const FORMAS_CARTAO: [FormaDoCartao, string][] = [
  ["credito", "Crédito"],
  ["debito", "Débito"],
  ["pix", "Pix"],
  ["voucher", "Voucher"],
];

export const ctx = {
  erroGerar: "",
  justContagem: "",
  corrigindoContagem: false,
  /** Muda a cada folha anexada: os campos lidos nascem de novo com os valores novos. */
  vezFolha: 0,
};
export const recomecar = () => Object.assign(ctx, { erroGerar: "", justContagem: "", corrigindoContagem: false });

/** Os totais do PDV lidos da API (P-66), quando ela respondeu; na demonstração (API fora do ar) vale o turno fictício. */
const totaisDaApi = () => {
  const x = caixa().estado.fechamento?.totaisApi;
  return x && x.fonte === "api" && x.totais ? x.totais : null;
};
/** O que o PDV vendeu e o que passou pelo caixa: a referência da comparação. */
export function pralis(): Record<string, number> {
  const C = caixa();
  const r = C.resumo()!;
  const forma = (n: string) => (r.porForma.find((x) => x[0] === n) || [n, 0])[1];
  const api = totaisDaApi();
  return {
    trocoInicial: C.estado.abertura!.valorInicial,
    credito: api ? api.credito : forma("Crédito"),
    debito: api ? api.debito : forma("Débito"),
    dinheiro: api ? api.dinheiro : forma("Dinheiro"),
    pix: api ? api.pix : forma("Pix"),
    voucher: api ? api.voucher : forma("Voucher"),
    total: api ? api.total : r.entradas,
    despesas: r.saidasDinheiro,
    sangria: r.sangrias,
  };
}
/** O que a folha do CREARE e a maquininha imprimem: tudo que o PDV vendeu, inclusive o que ainda está SEM caixa. A API já conta tudo. */
export function lidoNoPdv(): Record<string, number> {
  const p = pralis();
  if (totaisDaApi()) return p;
  const s = (nome?: string) => caixa().totalSemCaixa(nome);
  return {
    ...p,
    credito: p["credito"]! + s("Crédito"),
    debito: p["debito"]! + s("Débito"),
    dinheiro: p["dinheiro"]! + s("Dinheiro"),
    pix: p["pix"]! + s("Pix"),
    voucher: p["voucher"]! + s("Voucher"),
    total: p["total"]! + s(),
  };
}

/* ---------- Etapa 1: contagem e folha ---------- */

export const somaContada = (f: Fechamento) => (centavos(f.contagem.especie) || 0) + (centavos(f.contagem.moedas) || 0);

/** "Leitura" da folha: o que o CREARE imprimiria, igual ao PDV (o operador pode corrigir). */
function lerFolhaSimulada() {
  const p = lidoNoPdv();
  const campos: Record<string, number> = {
    trocoInicial: p["trocoInicial"]!,
    saldoInicial: p["trocoInicial"]!,
    clientes: 0,
    credito: p["credito"]!,
    debito: p["debito"]!,
    dinheiro: p["dinheiro"]!,
    pix: p["pix"]!,
    voucher: p["voucher"]!,
    total: p["total"]!,
    despesas: p["despesas"]!,
    sangria: p["sangria"]!,
    saldoFinal: caixa().resumo()!.saldo + caixa().totalSemCaixa("Dinheiro"),
  };
  return Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, reais(v)]));
}
/** Anexar já lê (P-66); a leitura parte dos totais da API, para sair coerente com o PDV. Uma folha nova invalida o relatório já gerado. */
export async function anexarFolha(f: Fechamento) {
  const C = caixa();
  const a = C.estado.abertura!;
  f.folha.anexo = "relatorio-fechamento-" + a.pdv.toLowerCase() + ".jpg";
  f.totaisApi = await C.lerTotaisDoPdv(a.pdv, a.abertoEm);
  Object.assign(f.folha, { campos: lerFolhaSimulada(), travados: true, correcao: "", periodoDe: C.primeiraVendaPdv() });
  f.relatorioGerado = false;
  ctx.vezFolha += 1;
}
/** O que falta para conferir a maquininha. */
export function pendenciasDaEtapa1(f: Fechamento) {
  const p: string[] = [];
  if (!f.folha.anexo) p.push("Anexe o relatório de fechamento do PDV.");
  if (centavos(f.contagem.especie) === null || centavos(f.contagem.moedas) === null)
    p.push("Informe cédulas e moedas na contagem do dinheiro.");
  if (ctx.corrigindoContagem && ctx.justContagem.trim().length < 5) p.push("Explique por que a contagem mudou.");
  if (f.folha.campos && !f.folha.travados && f.folha.correcao.trim().length < 5)
    p.push("Explique por que o valor da folha mudou (mínimo 5 letras).");
  return p;
}
/**
 * "Conferir maquininha" conclui a etapa 1 (P-66): registra a contagem com o esperado CONGELADO neste instante, lê na API os totais do PDV e
 * marca o relatório como gerado. Devolve a mensagem de erro ou "".
 */
export async function concluirEtapa1(f: Fechamento) {
  const C = caixa();
  const c = f.contagem;
  const especie = centavos(c.especie) ?? 0;
  const moedas = centavos(c.moedas) ?? 0;
  const total = especie + moedas;
  const mudou = Boolean(c.registrada) && total !== c.registrada!.total;
  const justificativa = ctx.justContagem.trim();
  if (mudou && justificativa.length < 5)
    return "A contagem física já foi registrada. Para corrigir, explique o motivo.";
  const a = C.estado.abertura!;
  f.totaisApi = await C.lerTotaisDoPdv(a.pdv, a.abertoEm);
  const esperado = C.resumo()!.saldo;
  const correcoes = c.registrada ? c.registrada.correcoes.slice() : [];
  if (mudou) correcoes.push({ de: c.registrada!.total, para: total, justificativa });
  c.registrada = {
    total,
    especie,
    moedas,
    esperado,
    diferenca: C.diferencaDe(total, esperado),
    correcoes,
    em: C.hora(),
  };
  f.relatorioGerado = true;
  ctx.corrigindoContagem = false;
  ctx.justContagem = "";
  return "";
}

/* ---------- Etapa 2: maquininhas ---------- */

/**
 * Leitura SIMULADA dos relatórios: reparte o cartão do PDV entre as maquininhas que já têm relatório, para a soma bater com o PDV (a primeira
 * fica com 70%, as outras dividem o resto; a última leva a sobra de centavos). Com uma só, ela lê tudo.
 */
export function lerRelatorios(itens: ItemDaMaquininha[]) {
  const p = lidoNoPdv();
  const lidas = itens.filter((i) => i.comprovante);
  lidas.forEach((i) => {
    i.valores = { credito: "", debito: "", pix: "", voucher: "" };
  });
  FORMAS_CARTAO.forEach(([k]) => {
    const total = p[k] || 0;
    const primeira = Math.round(total * 0.7);
    let resto = total;
    lidas.forEach((i, j) => {
      const fatia =
        j === lidas.length - 1 ? resto : j === 0 ? primeira : Math.floor((total - primeira) / (lidas.length - 1));
      i.valores![k] = reais(fatia);
      resto -= fatia;
    });
  });
}

/* ---------- Etapa 4: o que falta para encerrar ---------- */

export function pendenciasFinais(f: Fechamento) {
  const l: string[] = [];
  const reg = f.contagem.registrada;
  const falta = reg && reg.diferenca < 0 ? -reg.diferenca : 0;
  if (!reg) l.push("Registre a contagem do dinheiro em Vendas e gere o relatório.");
  if (!f.lacre) l.push("Informe o lacre de fechamento.");
  if (falta && !(f.quebraAceita && f.quebraAceita.valor === falta))
    l.push(
      caixa().estado.perfil === "operador"
        ? "Aceite a quebra de " + moeda(falta) + " (será descontada da sua folha de pagamento)."
        : "A quebra de " + moeda(falta) + " precisa ser aceita pelo operador que abriu o caixa (Ver como: Operador).",
    );
  if (reg && reg.diferenca !== 0 && !f.observacao.trim())
    l.push(reg.diferenca < 0 ? "Explique a falta na observação." : "Explique a sobra na observação.");
  if (!f.gerenteOk)
    l.push(
      f.gerenteBusca && f.gerenteBusca.motivo
        ? "Gerente responsável: " + f.gerenteBusca.motivo
        : "Escolha o gerente responsável.",
    );
  if (f.maq.itens.some((i) => !i.comprovante)) l.push("Anexe o relatório de cada maquininha.");
  if (!f.folhaFechamento) l.push("Anexe a foto da folha de fechamento.");
  return l;
}

/* ---------- Gerente responsável ---------- */

/**
 * O gerente responsável (P-66): o líder direto do cargo de quem abriu o caixa, achado por id no organograma; não se digita. Um só: confirma
 * sozinho. Mais de um: o operador escolhe na lista. Quando o organograma não resolve, o administrador assume e fecha (Washington, 01/12/2026).
 */
export function resolverGerente(f: Fechamento) {
  if (f.gerenteOk) return;
  const H = siteDoCaixa().CicluzHierarquia;
  const J = siteDoCaixa().CicluzJobCards;
  f.gerenteBusca = gerentesDoOperador({
    colaboradorId: caixa().estado.abertura!.colaboradorId,
    pessoas: (H ? H.pessoas() : []) as PessoaDoOrganograma[],
    liderDoCargo: (id) => (J && J.liderDoCargo ? J.liderDoCargo(String(id)) : ""),
    nomeDoCargo: (id) => {
      const c = H ? H.cargos().find((x) => String(x.id) === String(id)) : null;
      return c ? c.nomeReduzido || c.nome : "";
    },
  });
  const { situacao, candidatos, motivo } = f.gerenteBusca;
  if (situacao === "ok")
    Object.assign(f, { gerente: candidatos[0]!.name, gerenteId: candidatos[0]!.id, gerenteOk: true });
  else if (situacao !== "varios" && caixa().ehAdministrador())
    Object.assign(f, {
      gerenteMotivoOriginal: motivo || "",
      gerente: caixa().usuarioLogado() || "Administrador",
      gerenteId: "",
      gerenteOk: true,
      gerentePorAdministrador: true,
    });
}
