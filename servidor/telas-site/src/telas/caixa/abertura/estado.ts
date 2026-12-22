import {
  codigoDoCaixa,
  faixaDoDia,
  horarioDeReferencia,
  postoDoSubgrupo,
  type Faixa,
  type QuadroDeHorarios,
} from "@cicluz/shared/caixa/abertura-regras.ts";
import { centavos } from "@cicluz/shared/caixa/motor.ts";
import { siteDoCaixa } from "../../../site/globais-vendas-caixa.ts";
import { caixa } from "../ponte.ts";

// Caixa — Abertura: o que a tela guarda enquanto se preenche, a consulta do lacre e o que falta para abrir. Portado igual de
// dist/caixa/abertura.js (migração para TypeScript, 22/12/2026). O valor inicial vem da TRANSFERÊNCIA (o malote do Cofre, pelo lacre); ao
// confirmar nasce o caixa com o identificador CX-AAAAMMDD-<subgrupo>-NNN. Dados FICTÍCIOS, em centavos; nada é gravado.

export type PrimeiraVenda = { pdv: string; status: "carregando" | "ok"; hora: string; fonte: string };
const novoEstado = () => ({
  grupoId: "",
  subgrupoId: "",
  lacre: "",
  encontrado: false,
  conferido: null as boolean | null,
  dinheiro: "",
  moedas: "",
  motivo: "",
  erroLacre: "",
  maquininha: "",
  tentou: false,
  pv: null as PrimeiraVenda | null,
});
export let estado = novoEstado();
export const recomecar = () => {
  estado = novoEstado();
};
/** O malote que a Tesouraria declarou para o lacre digitado (o 001 já existe de início). */
export const MALOTE = {
  id: "",
  lacre: "",
  dinheiro: 0,
  moedas: 0,
  lacresSangria: [] as string[],
  lacreFechamento: "",
  rota: "Malote Cofre → Conta do PDV",
};

/** O posto escolhido na tela do grupo. Trocar de posto limpa o malote conferido para o posto anterior. */
export function definirPosto(grupoId: string, subgrupoId: string) {
  if (estado.grupoId === grupoId && estado.subgrupoId === subgrupoId) return;
  Object.assign(estado, {
    grupoId,
    subgrupoId,
    lacre: "",
    encontrado: false,
    conferido: null,
    dinheiro: "",
    moedas: "",
    motivo: "",
    erroLacre: "",
  });
}

export const grupoAtual = () =>
  caixa()
    .gruposDeVendas()
    .find((g) => g.id === estado.grupoId) || null;
export const subgrupoAtual = () => grupoAtual()?.subgrupos.find((s) => s.id === estado.subgrupoId) || null;
/** Subgrupo de PDV (1M, 1T…) → a conta de posto; outro subgrupo ou conta que não existe → null. */
export function posto() {
  const s = subgrupoAtual();
  const p = s && postoDoSubgrupo(s.nome);
  const conta = p && caixa().estado.contas.find((c) => c.id === p.contaId && c.tipo === "caixa");
  return conta && p ? { pdv: conta.pdv ?? "", turno: conta.turno ?? "", letra: p.letra, contaId: conta.id } : null;
}
export const nomeDoDia = (d: Date) =>
  siteDoCaixa().CicluzHorariosEmpresaDominio?.nomeDoDia?.(String(d.getDay())) || "hoje";
/**
 * O hardware do posto (o nome do equipamento do subgrupo; sem ele no cadastro, o PDV da conta) e a faixa de hoje: a do horário próprio do
 * subgrupo ou a de Horários Empresa para o turno.
 */
export function hardwareDoPosto() {
  const C = caixa();
  const sub = subgrupoAtual();
  const p = posto();
  if (!sub || !p) return null;
  const doCadastro = C.nomeDoEquipamento(sub);
  const proprio = C.horarioDoSubgrupo(sub);
  const feriado = C.feriadoDeHoje() as { name: string } | null;
  const faixa: Faixa | null = proprio
    ? proprio.faixa
    : faixaDoDia(C.horariosEmpresa() as QuadroDeHorarios, new Date(), p.letra, Boolean(feriado));
  return {
    nome: doCadastro || p.pdv,
    doCadastro: Boolean(doCadastro),
    faixa,
    doSubgrupo: proprio ? proprio.nome : "",
    feriado: feriado ? feriado.name : "",
  };
}
export const operador = () => caixa().usuarioLogado() || "Usuário não identificado";
export const hoje = () => new Date().toLocaleDateString("pt-BR");

/** Consulta o lacre como o servidor: inexistente, já rompido ou de outro posto recusam. Devolve a mensagem de erro ou "". */
export function consultarLacre(digitado: string) {
  const p = posto();
  if (!p) return "Escolha o subgrupo de vendas antes de informar o lacre.";
  const m = caixa().malotePorLacre(digitado);
  if (!m) return "Lacre inexistente. Confira o número no malote.";
  if (m.situacao !== "disponivel") return "Lacre já rompido - não pode ser reutilizado.";
  if (m.pdv !== p.pdv || m.turno !== p.turno) return "A conta deste caixa não é destino desta transferência.";
  Object.assign(MALOTE, {
    id: m.id,
    lacre: m.lacre,
    dinheiro: m.especie,
    moedas: m.moedas,
    lacresSangria: m.lacresRetorno.slice(),
    lacreFechamento: m.lacreFechamento ?? "",
    rota: "Malote " + m.origem + " → " + m.destino,
  });
  return "";
}

export function bloqueios() {
  const lista: string[] = [];
  const p = posto();
  if (!estado.grupoId || !estado.subgrupoId) lista.push("Escolha o grupo e o subgrupo em Entradas › Criar / Lançar.");
  else if (!p) lista.push("Este subgrupo não é um posto de PDV: a demonstração só abre os postos 1M a 4T.");
  if (p && estado.pv && estado.pv.status === "carregando") lista.push("Aguarde a leitura da primeira venda do PDV.");
  if (!caixa().maquininhas().length) lista.push("Cadastre uma máquina de cartão em VND - Tipos de Operadoras Cartões.");
  else if (!estado.maquininha) lista.push("Escolha a maquininha de cartão.");
  if (p && estado.maquininha) {
    if (!estado.encontrado) lista.push("Informe o lacre do malote de abertura.");
    else if (estado.conferido === null) lista.push("Responda se o malote confere.");
    else if (estado.conferido === false) {
      const d = centavos(estado.dinheiro);
      const m = centavos(estado.moedas);
      if (d === null || m === null) lista.push("Informe o dinheiro e as moedas contados.");
      else if (d + m !== MALOTE.dinheiro + MALOTE.moedas && !estado.motivo.trim())
        lista.push("Explique o motivo da divergência.");
    }
  }
  return lista;
}

/**
 * Primeira venda do PDV (P-66 item 1): lida da API de vendas pelo PDV do posto, uma vez por PDV, a partir do minuto seguinte ao fechamento
 * do caixa anterior. Na demonstração, com a API fora do ar, a leitura é simulada e a tela diz isso.
 */
export function garantirPrimeiraVenda(aoChegar: () => void) {
  const p = posto();
  if (!p) {
    estado.pv = null;
    return;
  }
  if (estado.pv && estado.pv.pdv === p.pdv) return;
  const alvo: PrimeiraVenda = { pdv: p.pdv, status: "carregando", hora: "", fonte: "" };
  estado.pv = alvo;
  const C = caixa();
  void C.lerPrimeiraVenda(p.pdv, C.pisoCaixaAnterior(p.pdv)).then((r) => {
    if (estado.pv !== alvo) return;
    Object.assign(alvo, r, { status: "ok" });
    if (C.estado.status === "fechado") aoChegar();
  });
}

/**
 * Abre o caixa com o que está preenchido (já sem bloqueios). A hora de abertura É a primeira venda do PDV; sem venda na API, a hora atual.
 * O saldo inicial é o declarado (confere) ou o contado (divergência). Devolve { codigo, abertoEm } ou null se a máquina não está mais ativa.
 */
export function abrirOCaixa() {
  const C = caixa();
  const maquina = C.maquininhas().find((m) => m.id === estado.maquininha);
  if (!maquina) return null;
  const p = posto()!;
  const g = grupoAtual()!;
  const sub = subgrupoAtual()!;
  const hw = hardwareDoPosto()!;
  const declarado = MALOTE.dinheiro + MALOTE.moedas;
  const contado = (centavos(estado.dinheiro) || 0) + (centavos(estado.moedas) || 0);
  const abertoEm = C.horaDeAbertura({
    primeira: estado.pv ? estado.pv.hora : "",
    agora: C.hora(),
    piso: C.pisoCaixaAnterior(p.pdv),
  });
  const codigo = codigoDoCaixa({
    data: new Date(),
    subgrupo: sub.nome,
    existentes: C.estado.fechamentos.map((h) => h.codigo),
  });
  const sessao = C.usuarioSessao();
  C.abrirCaixa({
    codigo,
    grupoId: g.id,
    grupoNome: g.nome,
    subgrupoId: sub.id,
    subgrupoNome: sub.nome,
    hardware: hw.nome,
    horarioReferencia: hw.faixa ? horarioDeReferencia(hw.faixa.abre, hw.faixa.fecha) : "",
    dataOperacao: hoje(),
    pdv: p.pdv,
    turno: p.turno,
    pelaPrimeiraVenda: Boolean(estado.pv && estado.pv.hora),
    fontePrimeiraVenda: estado.pv ? estado.pv.fonte : "",
    usuario: operador(),
    usuarioId: sessao.id,
    colaboradorId: sessao.colaboradorId,
    abertoEm,
    lacre: estado.lacre.trim(),
    maquininha: maquina.rotulo,
    maquininhaId: maquina.id,
    // "responsavel" é o operador (o usuário que entrou): o campo que Turno, Fechamento e dossiê leem.
    responsavel: operador(),
    supervisor: "",
    valorInicial: estado.conferido ? declarado : contado,
    divergencia: estado.conferido ? 0 : contado - declarado,
    motivoDivergencia: estado.conferido ? "" : estado.motivo.trim(),
    lacresSangria: MALOTE.lacresSangria.slice(),
    lacreFechamento: MALOTE.lacreFechamento,
    contaId: p.contaId,
    maloteId: MALOTE.id,
    aCegas: sub.aCegas !== false,
  });
  recomecar(); // o formulário não carrega o malote antigo para a próxima abertura
  return { codigo, abertoEm };
}
