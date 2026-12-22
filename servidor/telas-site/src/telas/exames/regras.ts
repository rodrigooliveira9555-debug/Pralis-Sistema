import type { ErroDaEtapa } from "../../site/etapas.ts";
import { dataBR, dobrar } from "../../site/formato.ts";
import type { GuiaDeExame, Prestadores, Unidade } from "./tipos.ts";

// Regras de DES - Emissão da Guia, DES - Resultado de Exames e do relatório (antes dist/exams.js e dist/exam-report.js), sem DOM: os
// textos, as máscaras, a mensagem do agendamento e as conferências da guia.

/** Tipos para novos exames. "MUDANÇA DE FUNÇÃO" continua sendo o valor guardado, mostrado como Mudança de riscos ocupacionais. */
export const TIPOS = ["ADMISSIONAL", "PERIÓDICO", "RETORNO AO TRABALHO", "MUDANÇA DE FUNÇÃO", "DEMISSIONAL"];
export const rotuloDoTipo = (t: string) => (t === "MUDANÇA DE FUNÇÃO" ? "MUDANÇA DE RISCOS OCUPACIONAIS" : t);
/** "Periódico", "Mudança de riscos ocupacionais"… */
export const tipoBonito = (t: string) => {
  const r = rotuloDoTipo(t);
  return r.charAt(0) + r.slice(1).toLocaleLowerCase("pt-BR");
};
export const AGENDAS = ["Pendente", "Agendado", "Realizado", "Cancelado"];
/** Sem resultado ainda. */
export const AGUARDANDO = "Aguardando resultado";
export const RESULTADOS = [AGUARDANDO, "APTO", "NÃO APTO"];
type DaLista = { scheduleStatus: string; result: string };
/** DES - Emissão da Guia: as guias sem resultado e as canceladas. DES - Resultado de Exames: tudo o que não foi cancelado. */
export const naGuia = (x: DaLista) => x.result === AGUARDANDO || x.scheduleStatus === "Cancelado";
export const noResultado = (x: DaLista) => x.scheduleStatus !== "Cancelado";
/** O exame da pessoa que espera resultado ou, sem ele, o lançado por último. */
export function exameDaPessoa<T extends DaLista & { personId: string; createdAt?: string }>(l: T[], pessoa: string) {
  const dela = l
    .filter((x) => x.personId === pessoa)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return dela.find((x) => x.result === AGUARDANDO) ?? dela[0];
}
export const PILL_DO_RESULTADO: Record<string, string> = {
  "Aguardando resultado": "p-yellow",
  APTO: "p-green",
  "NÃO APTO": "p-red",
};
export const PILL_DA_AGENDA: Record<string, string> = {
  Pendente: "p-yellow",
  Agendado: "p-yellow",
  Realizado: "p-green",
  Cancelado: "p-red",
};
export const COMPLEMENTAR = ["SIM", "NÃO", "NÃO SABE"];

/** Empresas definidas pelo usuário; o CNPJ vem da empresa escolhida e não é digitado. */
export const EMPRESAS = [
  { name: "Comercial tudinupao LTDA", cnpj: "08351168000153" },
  { name: "Comercial Lisboa Alimentos LTDA", cnpj: "34055795000157" },
];

// ---------- Máscaras ----------
export const soCnpj = (v: string | null | undefined) =>
  String(v || "")
    .replace(/\D/g, "")
    .slice(0, 14);
export const mascaraCnpj = (v: string | null | undefined) => {
  const d = soCnpj(v);
  return (
    d.slice(0, 2) +
    (d.length > 2 ? "." + d.slice(2, 5) : "") +
    (d.length > 5 ? "." + d.slice(5, 8) : "") +
    (d.length > 8 ? "/" + d.slice(8, 12) : "") +
    (d.length > 12 ? "-" + d.slice(12) : "")
  );
};
export function cnpjValido(v: string) {
  const d = soCnpj(v);
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const calc = (n: number) => {
    let s = 0,
      w = n - 7;
    for (let i = 0; i < n; i++) {
      s += +d[i]! * w--;
      if (w < 2) w = 9;
    }
    const r = s % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(12) === +d[12]! && calc(13) === +d[13]!;
}
export const mascaraHora = (v: string) => {
  const d = String(v || "")
    .replace(/\D/g, "")
    .slice(0, 4);
  return d.slice(0, 2) + (d.length > 2 ? ":" + d.slice(2) : "");
};
export const horaValida = (v: string | null | undefined) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v || "");

// ---------- Prestador e endereço ----------
/** A chave guardada é "prestador|endereço"; registros antigos (CENTRO/BENFICA) se resolvem pelo endereço de origem. */
export function unidadeDe(PR: Prestadores | undefined, chave: string | null | undefined): Unidade | null {
  const r = chave ? PR?.resolve(chave) : null;
  if (!r) return null;
  const p = r.provider;
  return {
    label: r.address.label,
    address: r.address.street,
    city: r.address.city,
    clinic: {
      name: p.name,
      phone: p.phone || "",
      mobile: p.mobile || "",
      site: p.site || "",
      hours: p.hours || "",
      payment: p.notes || "",
    },
  };
}
/** Um endereço do Google Maps por unidade, usado no Ver localização e na mensagem. */
export const linkDoMapa = (u: Unidade) =>
  "https://www.google.com/maps/search/?api=1&query=" +
  encodeURIComponent(u.clinic.name + ", " + u.address + ", " + u.city);

export type Opcao = { valor: string; texto: string };
/** Prestadores ativos de Medicina do Trabalho, mais o do exame sendo editado (marcado inativo, se for). */
export function opcoesDePrestador(PR: Prestadores | undefined, atual: string): Opcao[] {
  const l: Opcao[] = [{ valor: "", texto: "Selecione o prestador" }];
  const tem = new Set<string>();
  for (const p of PR ? PR.list({ service: "Medicina do Trabalho" }) : []) {
    l.push({ valor: p.id, texto: p.name });
    tem.add(p.id);
  }
  const r = atual && PR ? PR.resolve(atual) : null;
  if (r && !tem.has(r.provider.id))
    l.push({ valor: r.provider.id, texto: r.provider.name + (r.provider.active ? "" : " (inativo)") });
  return l;
}
/** Endereços do prestador escolhido (os ativos e o do exame editado); se a chave do exame não está entre eles, entra também. */
export function opcoesDeEndereco(PR: Prestadores | undefined, prestador: string, atual: string): Opcao[] {
  const p = prestador && PR ? PR.byId(prestador) : null;
  const l: Opcao[] = [{ valor: "", texto: p ? "Selecione o endereço" : "Escolha o prestador primeiro" }];
  if (p)
    for (const a of p.addresses)
      if (a.active !== false || (atual && atual.split("|")[1] === a.id))
        l.push({ valor: p.id + "|" + a.id, texto: a.label + " — " + a.street + ", " + a.city });
  if (atual && !l.some((o) => o.valor === atual)) {
    const r = PR?.resolve(atual);
    if (r) {
      const v = r.provider.id + "|" + r.address.id;
      if (!l.some((o) => o.valor === v))
        l.push({ valor: v, texto: r.address.label + " — " + r.address.street + ", " + r.address.city });
    }
  }
  return l;
}
/** O endereço que fica escolhido para a chave do exame (a própria, ou a nova chave "prestador|endereço" de um registro antigo). */
export function enderecoEscolhido(PR: Prestadores | undefined, opcoes: Opcao[], atual: string) {
  if (!atual) return "";
  if (opcoes.some((o) => o.valor === atual)) return atual;
  const r = PR?.resolve(atual);
  return r ? r.provider.id + "|" + r.address.id : "";
}
export function avisoDoPrestador(PR: Prestadores | undefined, prestador: string) {
  if (!PR) return "Cadastro de prestadores indisponível.";
  if (!PR.list({ service: "Medicina do Trabalho" }).length)
    return "Nenhuma clínica de Medicina do Trabalho ativa. Cadastre em DES - Tipos de Exame, no botão Clínicas.";
  const p = prestador ? PR.byId(prestador) : null;
  return p && !p.addresses.some((a) => a.active !== false) ? "Este prestador não tem endereço ativo." : "";
}

/** As clínicas do cadastro para os exames da guia, quando são mais de uma ou não são a escolhida; "" = nada a dizer. */
export function avisoDasClinicas(
  PR: Prestadores | undefined,
  clinicas: { prestadorId: string; exames: string[] }[],
  escolhido: string,
) {
  if (!clinicas.length || (clinicas.length === 1 && (!escolhido || clinicas[0]!.prestadorId === escolhido))) return "";
  return (
    "Clínica de cada exame em DES - Tipos de Exame: " +
    clinicas
      .map((c) => c.exames.join(", ") + " em " + (PR?.byId(c.prestadorId)?.name || "clínica não encontrada"))
      .join("; ") +
    "."
  );
}

// ---------- Mensagem do agendamento ----------
export type Preparo = { exame: string; preparo: string };
/** Texto do agendamento para o colaborador (sem CPF/RG); null enquanto faltam tipo, unidade, dia ou hora. */
export function mensagem(
  e: GuiaDeExame,
  u: Unidade | null,
  nome: string,
  whatsappOficial: string,
  preparos: Preparo[] = [],
): string | null {
  if (!e.type || !e.unit || !e.date || !horaValida(e.time) || !u) return null;
  const aso = whatsappOficial
    ? "\n\nApós o exame, envie o ASO para o WhatsApp da Gestão de Pessoas: " + whatsappOficial + "."
    : "";
  const preparo = preparos.length
    ? "\n\nPreparo para o exame:\n" + preparos.map((p) => p.exame + ": " + p.preparo).join("\n")
    : "";
  if (e.type === "DEMISSIONAL")
    return (
      "Olá" +
      (nome ? ", " + nome : "") +
      "!\n\nSeu Exame Demissional foi agendado.\n\n" +
      (e.company?.name ? "Empresa: " + e.company.name + "\n" : "") +
      "Clínica: " +
      u.clinic.name +
      "\nUnidade: " +
      u.label +
      "\nData: " +
      dataBR(e.date) +
      "\nHorário: " +
      e.time +
      "\nEndereço: " +
      u.address +
      " — " +
      u.city +
      "\nLocalização (Google Maps): " +
      linkDoMapa(u) +
      preparo +
      "\n\nPor favor, compareça na data e no horário informados." +
      aso
    );
  return (
    "Olá! Seu exame ocupacional foi agendado.\n\nTipo de exame: " +
    tipoBonito(e.type) +
    "\nData: " +
    dataBR(e.date) +
    "\nHorário: " +
    e.time +
    "\nClínica: " +
    u.clinic.name +
    "\nUnidade: " +
    u.label +
    "\nEndereço: " +
    u.address +
    " — " +
    u.city +
    "\nComo chegar (Google Maps): " +
    linkDoMapa(u) +
    preparo +
    "\n\nPor favor, compareça na data e horário informados." +
    aso
  );
}

// ---------- Setores do novo cargo ----------
/** Só os setores em que a Ficha de Cargos já lista o cargo; nada é inventado. */
export function setoresDoCargo(
  nome: string,
  doCartao: (nome: string) => string[],
  fichas: { jobName?: string; areaName?: string }[],
) {
  if (!nome) return [];
  return [
    ...new Set([
      ...doCartao(nome),
      ...fichas
        .filter((r) => dobrar(r.jobName) === dobrar(nome))
        .map((r) => r.areaName)
        .filter((a): a is string => !!a),
    ]),
  ].sort((a, b) => a.localeCompare(b, "pt-BR"));
}
export function dicaDosSetores(cargo: string, setores: string[]) {
  if (!cargo) return "Escolha o novo cargo para ver os setores vinculados a ele.";
  return setores.length
    ? "Setores vinculados a este cargo na Ficha de Cargos: " + setores.join(", ") + "."
    : "Nenhum setor vinculado a este cargo na Ficha de Cargos. Vincule em Gestão de Pessoas › Cadastros → DES - Ficha de Cargos ou informe o setor.";
}

// ---------- Conferência da guia ----------
export type PessoaDaGuia = {
  name: string;
  status: string;
  demo?: boolean;
  simple?: { status?: string };
};
/**
 * Etapas da guia (Marco, 15/12/2026: "trabalhar por etapa"): a guia, que era uma página com nove seções, abre em cinco etapas com o
 * cartão de etapas (anel). As conferências não mudaram: cada uma só diz em qual etapa está o campo dela.
 */
export const ETAPAS = ["Quem e qual exame", "Empresa", "Clínica e horário", "Responsável", "Revisar e enviar"] as const;
export const ETAPA = { pessoa: 0, empresa: 1, clinica: 2, responsavel: 3, revisao: 4 } as const;
export type ErroDaGuia = ErroDaEtapa;
type ConferenciaDaGuia = {
  cnpj: string;
  telefoneAutorizador: string;
  whatsapp: string;
  cpf: string;
  /** Cada data com a etapa em que está o campo dela. */
  datas: [preenchida: boolean, valida: boolean, nome: string, etapa: number][];
  hora: string;
  cnpjOk: (v: string) => boolean;
  telefoneOk: (v: string) => boolean;
  cpfOk: (v: string) => boolean;
  /** Exame Admissional: o Cadastro Simples OK (P.examReady), o APTO (P.isApto) e se o exame editado já é o APTO. */
  simplesOk: boolean;
  apto: boolean;
  proprioApto: boolean;
};
/** As conferências da guia, cada uma com a etapa do campo (na ordem de sempre). */
export function errosPorEtapa(e: GuiaDeExame, p: PessoaDaGuia | undefined, c: ConferenciaDaGuia): ErroDaGuia[] {
  const erros: ErroDaGuia[] = [];
  const erro = (etapa: number, texto: string) => erros.push({ etapa, texto });
  if (!p) erro(ETAPA.pessoa, "Selecione o colaborador.");
  if (!e.type) erro(ETAPA.pessoa, "Selecione o tipo de exame clínico.");
  if (!e.unit) erro(ETAPA.clinica, "Selecione o prestador e o endereço de atendimento.");
  if (c.cnpj && !c.cnpjOk(c.cnpj)) erro(ETAPA.empresa, "CNPJ inválido.");
  if (c.telefoneAutorizador && !c.telefoneOk(c.telefoneAutorizador))
    erro(ETAPA.empresa, "Telefone de quem autorizou inválido.");
  if (c.whatsapp && !c.telefoneOk(c.whatsapp)) erro(ETAPA.pessoa, "WhatsApp do colaborador inválido.");
  if (c.cpf && !c.cpfOk(c.cpf)) erro(ETAPA.pessoa, "CPF inválido.");
  for (const [preenchida, valida, nome, etapa] of c.datas)
    if (preenchida && !valida) erro(etapa, nome + " inválida (DD/MM/AAAA).");
  if (c.hora && !horaValida(c.hora)) erro(ETAPA.clinica, "Hora inválida (HH:MM).");
  if (e.scheduleStatus === "Agendado" && (!e.date || !horaValida(e.time)))
    erro(ETAPA.clinica, "Para marcar como Agendado, informe dia e hora.");
  if (p && e.type === "ADMISSIONAL") {
    if (p.demo || p.status !== "CANDIDATO")
      erro(
        ETAPA.pessoa,
        "Exame ADMISSIONAL é para candidatos em admissão; use outro tipo para colaboradores já cadastrados.",
      );
    else if (p.simple?.status !== "ok" || !c.simplesOk)
      erro(ETAPA.pessoa, "O Cadastro Simples de " + p.name + " ainda não está OK.");
    else if (c.apto && !c.proprioApto) erro(ETAPA.pessoa, p.name + " já possui exame admissional APTO.");
  }
  return erros;
}
export const errosDaGuia = (e: GuiaDeExame, p: PessoaDaGuia | undefined, c: ConferenciaDaGuia) =>
  errosPorEtapa(e, p, c)
    .map((x) => x.texto)
    .join(" ");
export { errosDaEtapa, primeiraEtapaComErro } from "../../site/etapas.ts";

/** Do agendamento mais recente ao mais antigo (sem data, pela criação). */
export const ordenarHistorico = <T extends { date?: string; createdAt?: string }>(l: T[]) =>
  [...l].sort((a, b) => String(b.date || b.createdAt).localeCompare(String(a.date || a.createdAt)));
export const fraseDoHistorico = (n: number) =>
  n ? n + " exame(s), do agendamento mais recente ao mais antigo." : "Nenhum exame registrado.";

// ---------- Relatório ----------
type ExameDoRelatorio = { scheduleStatus: string; date?: string; result: string };
export type Grupo = "pend" | "next" | "done";
export const GRUPOS: { chave: Grupo; nome: string; descricao: string }[] = [
  { chave: "pend", nome: "Exames pendentes", descricao: "Ainda sem data e hora de agendamento." },
  { chave: "next", nome: "Agendamentos próximos", descricao: "Agendados para hoje ou para os próximos dias." },
  { chave: "done", nome: "Exames realizados", descricao: "Marcados como realizados ou com resultado registrado." },
];
/** Os exames de cada quadro do relatório (os cancelados ficam de fora). statusOf: o andamento do exame (CicluzExamFlow). */
export function exames<T extends ExameDoRelatorio>(
  grupo: Grupo,
  todos: T[],
  hoje: string,
  statusOf: ((x: T) => [string, string]) | null,
): T[] {
  const vivos = todos.filter((e) => e.scheduleStatus !== "Cancelado");
  if (grupo === "pend")
    return vivos.filter((e) =>
      statusOf ? statusOf(e)[0] === "Pendente de agendamento" : e.scheduleStatus === "Pendente" || !e.date,
    );
  if (grupo === "next")
    return vivos
      .filter((e) => e.scheduleStatus === "Agendado" && e.date && e.date >= hoje)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return vivos
    .filter((e) => e.scheduleStatus === "Realizado" || e.result === "APTO" || e.result === "NÃO APTO")
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
}

/** "6 meses", "1 mês" ou "Sem periódico definido" (exames por cargo). */
export const meses = (n: number | null | undefined) =>
  n ? n + (n === 1 ? " mês" : " meses") : "Sem periódico definido";
/** Periodicidade da janela do cargo: vazio = sem periódico; de 1 a 60 meses. */
export function lerPeriodicidade(v: string): { n: number | null } | { erro: string } {
  const t = v.trim();
  const n = t === "" ? null : Number(t);
  if (n !== null && !(Number.isInteger(n) && n >= 1 && n <= 60))
    return { erro: "Periodicidade: um número inteiro de 1 a 60 meses, ou vazio." };
  return { n };
}
