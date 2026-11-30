// Agenda — a regra escrita UMA vez (plano docs/AGENDA_NO_SERVIDOR_PLANO.md, seção 3).
// Quem pode o quê (acesso), pessoas, avaliação, validação do formulário e repetição (com âncora).
// Puro: sem banco, sem tela, sem import. O servidor usa daqui; a tela recebe a cópia gerada
// dist/agenda/regras.js (window.CicluzAgendaRegras), feita por servidor/scripts/gerar-regras-agenda.mjs.
// Não edite o arquivo gerado: mude aqui e gere de novo (um teste falha se os dois estiverem diferentes).
//
// Copiado de dist/agenda/dominio.js SEM mudar comportamento (os 125 casos de tests/agenda-dominio.cjs
// passam com a cópia gerada). Datas 'AAAA-MM-DD' em horário local, meio-dia, como na tela.

/* ---------- Tipos (o compromisso como a tela o guarda) ---------- */

export type Permissoes = { ver: boolean; editar: boolean; concluir: boolean; excluir: boolean };
export type Pessoa = Permissoes & { id: string; responsavel: boolean };
export type Acesso = Permissoes & { gestor: boolean; responsavel: boolean };
export type PapelNota = "gestor" | "auto" | "supervisor";
/** atividadeId: nota do supervisor sobre a execução de uma atividade (0017); sem ele, a nota é do compromisso. */
export type Nota = { avaliadoId: string; porId?: string; papel: PapelNota; valor: number; comentario?: string; em?: string; atividadeId?: string };
export type AtividadeRegra = { id?: string; titulo?: string; concluida?: boolean; executorId?: string; supervisorIds?: string[] };
export type FimRepeticao = { tipo?: string; data?: string; vezes?: number | string };
export type Repeticao = {
  tipo?: string; intervalo?: number | string; unidade?: string; diasSemana?: number[];
  fim?: FimRepeticao; feitas?: number; ancora?: string;
};
export type Localizacao = { lat?: number; lng?: number; aviso?: string; raio?: number | string };
export type Compromisso = {
  titulo?: string; url?: string;
  data?: string; hora?: string; horaFim?: string;
  repeticao?: Repeticao | null;
  alerta?: number | string | null;
  prioridade?: string;
  subtarefas?: AtividadeRegra[];
  localizacao?: Localizacao | null;
  avaliacao?: { tipo?: string; notas?: Nota[] };
  concluida?: boolean;
  criadoPor?: string;
  pessoas?: Array<Partial<Pessoa> & { id: string }>;
};
export type DataHora = { data?: string | undefined; hora?: string | undefined };

/* ---------- Listas fixas ---------- */

/** Cinco níveis (Muito baixa … Muito alta). Padrão: Normal. */
export const PRIORIDADES = [
  ["muito-baixa", "Muito baixa"],
  ["baixa", "Baixa"],
  ["normal", "Normal"],
  ["alta", "Alta"],
  ["muito-alta", "Muito alta"]
] as const;
const PESO_PRIORIDADE: Record<string, number> = Object.fromEntries(PRIORIDADES.map(([id], i) => [id, i]));

/** Repetição: as opções do Lembretes/Calendário. */
export const REPETICOES = [
  ["nunca", "Nunca"],
  ["hora", "De hora em hora"],
  ["dia", "Todo dia"],
  ["dias-uteis", "Dias úteis (seg. a sex.)"],
  ["fins-de-semana", "Fins de semana"],
  ["semana", "Toda semana"],
  ["quinzena", "A cada 2 semanas"],
  ["mes", "Todo mês"],
  ["trimestre", "A cada 3 meses"],
  ["semestre", "A cada 6 meses"],
  ["ano", "Todo ano"],
  ["personalizada", "Personalizada"]
] as const;

export const ORDENACOES = [
  ["manual", "Manual"],
  ["data", "Data"],
  ["criacao", "Criação"],
  ["prioridade", "Prioridade"],
  ["titulo", "Título"]
] as const;

/** Hora fora do expediente (0018, P-58 (c), Zé 27/11/2026): configuração da Agenda, só registro (nada vai para a folha). */
export const REMUNERACOES_FORA = [
  ["nao-remunerada", "Não remunerada"],
  ["comum", "Hora comum"],
  ["extra-50", "Hora extra 50%"],
  ["extra-100", "Hora extra 100%"]
] as const;
export const nomeRemuneracao = (id: string | undefined) => (REMUNERACOES_FORA.find(([k]) => k === id) || ["", "Não definida"])[1];

/* ---------- Perfis comportamentais (0019, P-67; Rodrigo 25/11/2026, nota 49) ---------- */
/**
 * Os seis traços, fixos: nome, cor e forma (a figura que o Rodrigo mandou, enviada pelo Zé em 30/11/2026). A forma é desenhada
 * em SVG pela tela (formaPerfilSvg). As características de cada traço são da empresa (tela Perfis Comportamentais).
 */
export const TRACOS_PERFIL = [
  { id: "criatividade", nome: "Criatividade", cor: "#dc2626", forma: "barra" },
  { id: "comunicacao", nome: "Comunicação", cor: "#ea580c", forma: "oval" },
  { id: "conexao", nome: "Conexão", cor: "#eab308", forma: "circulo" },
  { id: "influencia", nome: "Influência", cor: "#16a34a", forma: "triangulo" },
  { id: "planejamento", nome: "Planejamento", cor: "#2563eb", forma: "quadrado" },
  { id: "execucao", nome: "Execução", cor: "#7c3aed", forma: "ampulheta" }
] as const;
export type TracoPerfil = (typeof TRACOS_PERFIL)[number]["id"];
/** O desenho de cada forma (viewBox 0 0 24 24, preenchido na cor do traço). */
export const FORMAS_PERFIL: Record<string, string> = {
  barra: '<rect x="8" y="2.5" width="8" height="19" rx="1.5"/>',
  oval: '<ellipse cx="12" cy="12" rx="6" ry="9.5"/>',
  circulo: '<circle cx="12" cy="12" r="8.5"/>',
  triangulo: '<path d="M3 5h18l-9 15z"/>',
  quadrado: '<rect x="4" y="4" width="16" height="16" rx="1.5"/>',
  ampulheta: '<path d="M5 3h14l-7 9zM5 21h14l-7-9z"/>'
};
export const tracoPerfil = (id: string) => TRACOS_PERFIL.find((t) => t.id === id) || null;
export const formaPerfilSvg = (id: string) => {
  const t = tracoPerfil(id);
  return t ? '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="' + t.cor + '">' + (FORMAS_PERFIL[t.forma] || "") + "</g></svg>" : "";
};
export type PerfilPessoa = { niveis?: Record<string, number>; caracteristicaIds?: string[] };
/**
 * Questionário do perfil (0022; Zé 30/11/2026: a própria pessoa responde e o sistema calcula). Três frases por traço, de 1
 * (discordo totalmente) a 5 (concordo totalmente). SUGESTÃO para o Rodrigo revisar: mudar uma frase não muda o perfil já salvo.
 */
export const QUESTIONARIO_PERFIL = [
  { id: "cri-1", traco: "criatividade", frase: "Gosto de inventar jeitos novos de fazer as coisas." },
  { id: "cri-2", traco: "criatividade", frase: "Quando algo dá errado, logo penso em outra saída." },
  { id: "cri-3", traco: "criatividade", frase: "Me animo com mudanças e com coisas diferentes." },
  { id: "com-1", traco: "comunicacao", frase: "Consigo explicar uma tarefa de um jeito que todos entendem." },
  { id: "com-2", traco: "comunicacao", frase: "Fico à vontade para falar com clientes e com a equipe." },
  { id: "com-3", traco: "comunicacao", frase: "Escuto com atenção antes de responder." },
  { id: "con-1", traco: "conexao", frase: "Percebo quando um colega precisa de ajuda." },
  { id: "con-2", traco: "conexao", frase: "Gosto de trabalhar junto com outras pessoas." },
  { id: "con-3", traco: "conexao", frase: "Os clientes se sentem bem recebidos por mim." },
  { id: "inf-1", traco: "influencia", frase: "Consigo convencer as pessoas com bons argumentos." },
  { id: "inf-2", traco: "influencia", frase: "Quando o grupo trava, eu puxo a frente." },
  { id: "inf-3", traco: "influencia", frase: "As pessoas costumam seguir as minhas sugestões." },
  { id: "pla-1", traco: "planejamento", frase: "Organizo o que vou fazer antes de começar." },
  { id: "pla-2", traco: "planejamento", frase: "Penso no que pode faltar antes que falte." },
  { id: "pla-3", traco: "planejamento", frase: "Gosto de seguir um passo a passo definido." },
  { id: "exe-1", traco: "execucao", frase: "Termino o que começo, mesmo quando é difícil." },
  { id: "exe-2", traco: "execucao", frase: "Cumpro horários e prazos." },
  { id: "exe-3", traco: "execucao", frase: "Faço rápido sem deixar de conferir." }
] as const;
/** Falta responder alguma frase? Devolve a primeira que falta (ou ''). */
export const faltaNoQuestionario = (respostas: Record<string, number>) =>
  (QUESTIONARIO_PERFIL.find((q) => !(Number(respostas[q.id]) >= 1 && Number(respostas[q.id]) <= 5)) || { frase: "" }).frase;
/** Nível de 0 a 5 de cada traço: a média das três frases (1 a 5) levada para 0 a 5 (média 1 = 0; média 5 = 5). */
export function niveisDoQuestionario(respostas: Record<string, number>) {
  const out: Record<string, number> = {};
  for (const t of TRACOS_PERFIL) {
    const vs = QUESTIONARIO_PERFIL.filter((q) => q.traco === t.id).map((q) => Number(respostas[q.id]) || 0).filter((v) => v >= 1 && v <= 5);
    out[t.id] = vs.length ? Math.round(((vs.reduce((a, b) => a + b, 0) / vs.length - 1) * 5) / 4) : 0;
  }
  return out;
}
export type PedidoPerfil = { tracos?: string[]; caracteristicaIds?: string[] };
/**
 * Quanto a pessoa combina com o que a atividade pede (0 a 100). Sugestão de estrutura (P-67, adotada em 30/11/2026, a confirmar
 * com o Rodrigo): as características pedidas valem 60% (quantas a pessoa tem) e os traços valem 40% (a média do nível da pessoa,
 * de 0 a 5, nos traços pedidos — os escolhidos e os das características). Sem característica pedida, só os traços contam; sem nada
 * pedido, não há sugestão (null).
 */
export function combinaPerfil(pessoa: PerfilPessoa | null | undefined, pedido: PedidoPerfil, tracoDe: (caracteristicaId: string) => string | undefined) {
  const cs = [...new Set(pedido.caracteristicaIds || [])];
  const ts = [...new Set([...(pedido.tracos || []), ...cs.map(tracoDe).filter((x): x is string => Boolean(x))])];
  if (!cs.length && !ts.length) return null;
  const tem = new Set((pessoa && pessoa.caracteristicaIds) || []);
  const niveis = (pessoa && pessoa.niveis) || {};
  const iguais = cs.filter((c) => tem.has(c)).length;
  const mediaTracos = ts.length ? ts.reduce((s, t) => s + Math.max(0, Math.min(5, Number(niveis[t]) || 0)), 0) / ts.length / 5 : 0;
  const nota = cs.length ? (iguais / cs.length) * 0.6 + mediaTracos * 0.4 : mediaTracos;
  return { pontos: Math.round(nota * 100), caracteristicas: iguais, deCaracteristicas: cs.length };
}

/* ---------- Regra de interação (0020, P-58 item 6) ---------- */
/** Só no expediente, ou também fora (por quanto tempo). '' = segue a configuração da pessoa (no compromisso) ou a de cima. */
export const INTERACOES_FORA = [
  ["so-expediente", "Só no expediente"],
  ["tambem-fora", "Também fora do expediente"]
] as const;
export type RegraInteracao = { interacaoFora?: string; interacaoForaMinutos?: number | null };
/** A regra que vale: a da subatividade, senão a da atividade, senão a do compromisso ('' em todos = nenhuma). */
export function regraInteracao(...niveis: Array<RegraInteracao | null | undefined>): { tipo: string; minutos: number | null } {
  for (const n of niveis) if (n && n.interacaoFora) return { tipo: n.interacaoFora, minutos: n.interacaoFora === "tambem-fora" ? n.interacaoForaMinutos ?? null : null };
  return { tipo: "", minutos: null };
}
/** Texto da regra: "Só no expediente", "Também fora (até 60 min)", "Também fora (sem limite)". */
export const textoInteracao = (r: { tipo: string; minutos: number | null }) =>
  r.tipo === "so-expediente" ? "Só no expediente" : r.tipo === "tambem-fora" ? "Também fora do expediente" + (r.minutos ? " (até " + r.minutos + " min)" : " (sem limite)") : "Segue a configuração da pessoa";
/**
 * Pode interagir agora? (situacao: onde a pessoa está em relação ao expediente dela.) Devolve o motivo da recusa ou ''.
 * Dentro do expediente, ou pessoa sem expediente configurado: sempre pode. Folga com limite = fora do limite.
 */
export function recusaInteracao(r: { tipo: string; minutos: number | null }, s: { onde: string; minutos: number | null }) {
  if (!r.tipo || s.onde === "dentro" || s.onde === "sem-expediente") return "";
  if (r.tipo === "so-expediente") return "Esta atividade é só no expediente: faça no seu horário.";
  if (r.tipo === "tambem-fora" && r.minutos !== null && (s.onde === "folga" || (s.minutos ?? 0) > r.minutos))
    return "Fora do expediente, esta atividade vale só até " + r.minutos + " minutos " + (s.onde === "antes" ? "antes do início" : "depois do fim") + " do seu horário.";
  return "";
}

export const PERMISSOES = [["ver", "Ver"], ["editar", "Editar"], ["concluir", "Concluir"], ["excluir", "Excluir"]] as const;
export const TIPOS_AVALIACAO = [
  ["", "Sem avaliação"],
  ["estrelas", "Estrelas (1 a 5)"],
  ["niveis", "5 níveis"],
  ["nps", "NPS (0 a 10)"],
  ["feito", "Feito (sim ou não)"]
] as const;

/* ---------- Datas ---------- */

const doisDigitos = (n: number) => String(n).padStart(2, "0");
/** Data local (não UTC) no formato AAAA-MM-DD. */
export const isoData = (d: Date) => d.getFullYear() + "-" + doisDigitos(d.getMonth() + 1) + "-" + doisDigitos(d.getDate());
const paraData = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number) as [number, number, number];
  return new Date(a, m - 1, d, 12);
};
export function somarDias(iso: string, n: number) {
  const d = paraData(iso);
  d.setDate(d.getDate() + n);
  return isoData(d);
}
const ultimoDia = (ano: number, mes0: number) => new Date(ano, mes0 + 1, 0).getDate();
/** Soma meses mantendo o dia (ou o último dia do mês, se faltar). diaAlvo: o dia original da repetição. */
export function somarMeses(iso: string, n: number, diaAlvo?: number) {
  const d = paraData(iso);
  const alvo = new Date(d.getFullYear(), d.getMonth() + n, 1, 12);
  alvo.setDate(Math.min(diaAlvo || d.getDate(), ultimoDia(alvo.getFullYear(), alvo.getMonth())));
  return isoData(alvo);
}
export const diaDaSemana = (iso: string) => paraData(iso).getDay();
/** Domingo da semana do dia (a semana começa no domingo). */
export const inicioDaSemana = (iso: string) => somarDias(iso, -diaDaSemana(iso));
const minutos = (h: string | undefined) => (h ? +h.slice(0, 2) * 60 + +h.slice(3, 5) : 0);
const paraHora = (m: number) => doisDigitos(Math.floor(m / 60)) + ":" + doisDigitos(m % 60);

export function dataValida(iso: string | undefined) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  if (!m || !iso) return false;
  const d = paraData(iso);
  return d.getFullYear() === +(m[1] ?? "") && d.getMonth() + 1 === +(m[2] ?? "") && d.getDate() === +(m[3] ?? "");
}
export const horaValida = (h: string | undefined) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h || "");

/* ---------- Repetição ---------- */

export const temRepeticao = (item: Compromisso) => Boolean(item.repeticao && item.repeticao.tipo && item.repeticao.tipo !== "nunca");

/** Próxima data (e hora) depois de { data, hora }, ou null quando a repetição terminou. */
export function proxima(item: Compromisso, de: DataHora = { data: item.data, hora: item.hora }): { data: string; hora: string | undefined } | null {
  const r = item.repeticao;
  if (!r || !temRepeticao(item) || !de.data) return null;
  const ancora = r.ancora || item.data || de.data;
  const diaAlvo = +ancora.slice(8, 10);
  const n = Math.max(1, +(r.intervalo ?? 1) || 1);
  let data = de.data;
  let hora = de.hora;
  const proximoDiaEm = (dias: number[]) => {
    let d = somarDias(data, 1);
    while (!dias.includes(diaDaSemana(d))) d = somarDias(d, 1);
    return d;
  };
  switch (r.tipo) {
    case "hora":
      if (!hora) { data = somarDias(data, 1); break; }
      if (minutos(hora) + 60 >= 1440) { data = somarDias(data, 1); hora = paraHora(minutos(hora) + 60 - 1440); } else hora = paraHora(minutos(hora) + 60);
      break;
    case "dia": data = somarDias(data, 1); break;
    case "dias-uteis": data = proximoDiaEm([1, 2, 3, 4, 5]); break;
    case "fins-de-semana": data = proximoDiaEm([0, 6]); break;
    case "semana": data = somarDias(data, 7); break;
    case "quinzena": data = somarDias(data, 14); break;
    case "mes": data = somarMeses(data, 1, diaAlvo); break;
    case "trimestre": data = somarMeses(data, 3, diaAlvo); break;
    case "semestre": data = somarMeses(data, 6, diaAlvo); break;
    case "ano": data = somarMeses(data, 12, diaAlvo); break;
    case "personalizada": {
      const u = r.unidade || "semana";
      if (u === "dia") data = somarDias(data, n);
      else if (u === "mes") data = somarMeses(data, n, diaAlvo);
      else if (u === "ano") data = somarMeses(data, 12 * n, diaAlvo);
      else {
        const dias = (r.diasSemana && r.diasSemana.length ? r.diasSemana : [diaDaSemana(ancora)]).slice().sort();
        const hojeNaSemana = diaDaSemana(data);
        const resto = dias.filter((d) => d > hojeNaSemana);
        // Ainda nesta semana; senão, o primeiro dia escolhido daqui a n semanas.
        data = resto.length ? somarDias(data, (resto[0] ?? 0) - hojeNaSemana) : somarDias(inicioDaSemana(data), 7 * n + (dias[0] ?? 0));
      }
      break;
    }
    default: return null;
  }
  const fim: FimRepeticao = r.fim || { tipo: "nunca" };
  if (fim.tipo === "data" && fim.data && data > fim.data) return null;
  if (fim.tipo === "vezes" && (r.feitas || 0) + 1 >= Math.max(1, +(fim.vezes ?? 1) || 1)) return null;
  return { data, hora };
}

/* ---------- Pessoas e permissões ---------- */
// Gestor = quem criou. Ele escolhe quem participa (responsáveis e outros) e o que cada um pode:
// ver, editar, concluir, excluir. Quem não participa não vê. Não depende de cargo nem de papel no login.
// Sem usuário logado (revisão local) ou compromisso sem criador (feito antes do login): sem controle.
// (No servidor, depois da transferência, todo compromisso tem gestor: o "sem criador" deixa de existir.)

const TUDO: Permissoes = { ver: true, editar: true, concluir: true, excluir: true };

/** Lista de pessoas limpa: sem repetir, e quem pode fazer algo também pode ver. */
export function normalizarPessoas(lista: ReadonlyArray<Partial<Pessoa> | null | undefined> | null | undefined): Pessoa[] {
  const vistos = new Set<unknown>();
  return (lista || [])
    .filter((p): p is Partial<Pessoa> => Boolean(p && p.id && !vistos.has(p.id) && vistos.add(p.id)))
    .map((p) => {
      const x: Pessoa = { id: String(p.id), responsavel: Boolean(p.responsavel), ver: Boolean(p.ver), editar: Boolean(p.editar), concluir: Boolean(p.concluir), excluir: Boolean(p.excluir) };
      if (x.responsavel || x.editar || x.concluir || x.excluir) x.ver = true;
      return x;
    });
}
/** Permissões iniciais de quem é posto como responsável (o gestor pode mudar). */
export const pessoaResponsavel = (id: string): Pessoa => ({ id, responsavel: true, ver: true, editar: true, concluir: true, excluir: false });
export const responsaveis = (item: Compromisso) => (item.pessoas || []).filter((p) => p.responsavel).map((p) => p.id);

/** O que o usuário pode fazer no compromisso. */
export function acesso(item: Compromisso, usuarioId: string): Acesso {
  if (!usuarioId || !item.criadoPor || item.criadoPor === usuarioId) return { ...TUDO, gestor: true, responsavel: responsaveis(item).includes(usuarioId) };
  const p = (item.pessoas || []).find((x) => x.id === usuarioId);
  if (!p) return { ver: false, editar: false, concluir: false, excluir: false, gestor: false, responsavel: false };
  return {
    ver: Boolean(p.ver || p.editar || p.concluir || p.excluir || p.responsavel),
    editar: Boolean(p.editar), concluir: Boolean(p.concluir), excluir: Boolean(p.excluir),
    gestor: false, responsavel: Boolean(p.responsavel)
  };
}

/* ---------- Avaliação ---------- */
// Depois de concluído, o gestor avalia a execução de cada responsável e cada responsável se autoavalia;
// o gestor vê a comparação. Nota registrada não muda.

export function valorValido(tipo: string | undefined, v: unknown) {
  if (typeof v !== "number" || !Number.isInteger(v)) return false;
  if (tipo === "estrelas" || tipo === "niveis") return v >= 1 && v <= 5;
  if (tipo === "nps") return v >= 0 && v <= 10;
  if (tipo === "feito") return v === 0 || v === 1;
  return false;
}

/** Pode avaliar a execução de avaliadoId? Devolve { papel } ou { erro }. */
export function podeAvaliar(item: Compromisso, usuarioId: string, avaliadoId: string): { papel: PapelNota } | { erro: string } {
  const tipo = item.avaliacao && item.avaliacao.tipo;
  if (!tipo) return { erro: "Este compromisso não tem avaliação." };
  if (!item.concluida) return { erro: "A avaliação é feita depois de concluído." };
  if (!usuarioId) return { erro: "Entre com seu usuário para avaliar." };
  if (!responsaveis(item).includes(avaliadoId)) return { erro: "Só a execução dos responsáveis é avaliada." };
  const papel: PapelNota | "" = item.criadoPor === usuarioId ? "gestor" : usuarioId === avaliadoId ? "auto" : "";
  if (!papel) return { erro: "Só o gestor e o próprio responsável avaliam." };
  if ((item.avaliacao?.notas || []).some((n) => !n.atividadeId && n.avaliadoId === avaliadoId && n.papel === papel)) return { erro: "Avaliação já registrada; ela não muda." };
  return { papel };
}

/** Tipo da nota do supervisor: o da avaliação do compromisso; sem avaliação no compromisso, estrelas (adotado em 30/11/2026). */
export const tipoDoSupervisor = (item: Compromisso) => (item.avaliacao && item.avaliacao.tipo) || "estrelas";

/**
 * O supervisor avalia a execução da atividade (Rodrigo, 27/11/2026: "apenas avalia a execução e fiscaliza o prazo e
 * detalhes"): depois de feita, cada supervisor dá uma nota ao executor; o próprio executor não se avalia. Registrada não muda.
 */
export function podeAvaliarAtividade(item: Compromisso, atividadeId: string, usuarioId: string): { avaliadoId: string } | { erro: string } {
  const a = (item.subtarefas || []).find((s) => s.id === atividadeId);
  if (!a) return { erro: "Atividade não encontrada." };
  if (!usuarioId) return { erro: "Entre com seu usuário para avaliar." };
  if (!(a.supervisorIds || []).includes(usuarioId)) return { erro: "Só os supervisores da atividade avaliam a execução dela." };
  if (!a.concluida) return { erro: "A avaliação é feita depois de a atividade ser feita." };
  // Compromisso que repete: as atividades voltam a zero a cada volta; a nota vai na ocorrência concluída (o retrato), como a do gestor.
  if (item.repeticao && item.repeticao.tipo && item.repeticao.tipo !== "nunca") return { erro: "Compromisso que repete: avalie na ocorrência concluída." };
  const avaliadoId = a.executorId || item.criadoPor || "";
  if (!avaliadoId || avaliadoId === usuarioId) return { erro: "O executor não avalia a própria execução." };
  if ((item.avaliacao?.notas || []).some((n) => n.atividadeId === atividadeId && n.porId === usuarioId)) return { erro: "Avaliação já registrada; ela não muda." };
  return { avaliadoId };
}

/** Notas dos supervisores sobre uma atividade (o que a pessoa vê: o gestor, todas; o supervisor, a dele). */
export const notasDaAtividade = (item: Compromisso, atividadeId: string) => (item.avaliacao?.notas || []).filter((n) => n.atividadeId === atividadeId);

/**
 * Comparação por responsável { id, gestor, auto } que o usuário pode ver:
 * o gestor vê as duas; o responsável vê só a própria autoavaliação.
 */
export function comparativo(item: Compromisso, usuarioId: string) {
  const notas = (item.avaliacao && item.avaliacao.notas) || [];
  const gestor = !usuarioId || !item.criadoPor || item.criadoPor === usuarioId;
  return responsaveis(item).filter((id) => gestor || id === usuarioId).map((id) => ({
    id,
    gestor: gestor ? notas.find((n) => !n.atividadeId && n.avaliadoId === id && n.papel === "gestor") || null : null,
    auto: notas.find((n) => !n.atividadeId && n.avaliadoId === id && n.papel === "auto") || null
  }));
}

/* ---------- Validação do formulário ---------- */

export const temPonto = (loc: Localizacao | null | undefined): loc is Localizacao & { lat: number; lng: number } =>
  Boolean(loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng));

/** Erro de preenchimento (texto) ou '' quando está tudo certo. */
export function validar(item: Compromisso): string {
  const titulo = String(item.titulo || "").trim();
  if (!titulo) return "Informe o título do compromisso.";
  if (titulo.length > 200) return "O título passa de 200 letras.";
  if (item.data && !dataValida(item.data)) return "Informe uma data válida (DD/MM/AA).";
  if (item.hora && !horaValida(item.hora)) return "Informe uma hora válida (HH:MM).";
  if (item.hora && !item.data) return "Para marcar a hora, informe também a data.";
  if (item.horaFim && !horaValida(item.horaFim)) return "Informe uma hora de término válida (HH:MM).";
  if (item.horaFim && !item.hora) return "Para marcar o término, informe a hora de início.";
  if (item.horaFim && item.hora && item.horaFim <= item.hora) return "O término precisa ser depois do início.";
  if (item.prioridade && !(item.prioridade in PESO_PRIORIDADE)) return "Prioridade inválida.";
  if ((item.subtarefas || []).some((s) => !String(s.titulo || "").trim())) return "Há atividade sem nome.";
  if (item.url && !/^https?:\/\/[^\s]+\.[^\s]+/i.test(item.url)) return "Informe o endereço completo, começando com http:// ou https://.";
  const r = item.repeticao;
  if (r && r.tipo && r.tipo !== "nunca") {
    if (!item.data) return "Para repetir, informe a data.";
    if (r.tipo === "hora" && !item.hora) return "Para repetir de hora em hora, informe a hora.";
    if (r.tipo === "personalizada" && !(+(r.intervalo ?? NaN) >= 1 && +(r.intervalo ?? NaN) <= 99)) return "Informe de quanto em quanto tempo repete (1 a 99).";
    if (r.fim && r.fim.tipo === "data" && (!dataValida(r.fim.data) || (r.fim.data ?? "") < item.data)) return "O fim da repetição precisa ser uma data a partir do primeiro dia.";
    if (r.fim && r.fim.tipo === "vezes" && !(+(r.fim.vezes ?? NaN) >= 1 && +(r.fim.vezes ?? NaN) <= 999)) return "Informe quantas vezes repete (1 a 999).";
  }
  if (item.alerta !== null && item.alerta !== undefined && item.alerta !== "" && !item.data) return "Para o alerta, informe a data.";
  const loc = item.localizacao;
  if (loc && (loc.lat !== undefined || loc.lng !== undefined) && !(temPonto(loc) && Math.abs(loc.lat) <= 90 && Math.abs(loc.lng) <= 180)) return "O ponto marcado no mapa é inválido.";
  if (loc && loc.aviso && !temPonto(loc)) return "Para avisar ao entrar ou sair, marque o lugar no mapa.";
  if (loc && loc.aviso && !["entrar", "sair"].includes(loc.aviso)) return "Aviso por lugar inválido.";
  if (loc && loc.aviso && !(+(loc.raio ?? NaN) >= 50 && +(loc.raio ?? NaN) <= 50000)) return "Informe o raio do aviso.";
  if (item.avaliacao && item.avaliacao.tipo && !TIPOS_AVALIACAO.some(([k]) => k === item.avaliacao?.tipo)) return "Tipo de avaliação inválido.";
  return "";
}

/* ---------- Etiquetas ---------- */

// Sem acento e sem maiúscula, para comparar (U+0300 a U+036F: marcas de acento depois do NFD).
const MARCAS = new RegExp("[" + String.fromCharCode(0x300) + "-" + String.fromCharCode(0x36f) + "]", "g");
/** Sem acento e sem maiúscula (busca e comparação de nomes). */
export const dobrar = (s: unknown) => String(s || "").normalize("NFD").replace(MARCAS, "").toLocaleLowerCase("pt-BR");

/** Etiquetas: sem "#", sem espaços nas pontas, sem repetir (ignorando maiúsculas), até 30 letras. */
export function normalizarEtiquetas(lista: unknown): string[] {
  const vistas = new Set<string>();
  const saida: string[] = [];
  ([] as unknown[]).concat(lista || []).forEach((bruta) => {
    String(bruta || "").split(/[,;]/).forEach((parte) => {
      const t = parte.trim().replace(/^#+/, "").replace(/\s+/g, " ").slice(0, 30);
      const k = dobrar(t);
      if (t && !vistas.has(k)) { vistas.add(k); saida.push(t); }
    });
  });
  return saida;
}
