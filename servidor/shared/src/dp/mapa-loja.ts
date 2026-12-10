import type { HorarioDp } from "./horarios.ts";
import { montarQuadro } from "./lotacao.ts";
import { temAviso } from "./ocorrencias-aviso.ts";
import { COM_DIAS, type Tipo } from "./ocorrencias-regras.ts";
import type { LugarDp, PostoDp } from "./postos.ts";
import { linkWaMe } from "../whatsapp-regras.ts";

// DES - Mapa da Loja (DP bloco 11, PROVISÓRIO desde 10/12/2026). Fontes: ESP §6.1 ("por posto e turno, quem está presente e quem
// está faltando"), §6.2 (posto sem batida depois da tolerância fica "vago hoje"), §6.3 (reservas filtradas pelo posto vago e a
// mensagem "Você pode vir trabalhar hoje, das X às Y, no posto Z?"), PLT §4.7 (previstos × presentes × avisados × afastados) e a
// conversa de 03/12 (L1096: "não confundir ausência de batida com falta comprovada").
// A estrutura (lugares, postos, vagas, horários, pessoas) e as ausências registradas em Ocorrências são reais. A PRESENÇA é
// simulada (presencaSimulada) até o ponto do bloco 10 existir: o servidor escolhe a fonte e a resposta diz qual é ("fonte").

export const FONTES_PRESENCA = ["simulada", "ponto"] as const;
export type FontePresenca = (typeof FONTES_PRESENCA)[number];

// presente: bateu até a entrada + tolerância. atrasado: bateu depois. sem-entrada: passou da tolerância sem batida e sem aviso (não
// é falta comprovada). aguardando: ainda não chegou a hora. avisou: falta comunicada registrada em Ocorrências. ausente: férias,
// afastamento, licença, suspensão ou falta registrada sem aviso (o motivo não aparece aqui). folga: o horário não tem hoje.
export const MARCAS = ["presente", "atrasado", "sem-entrada", "aguardando", "avisou", "ausente", "folga"] as const;
export type MarcaPresenca = (typeof MARCAS)[number];
export const MARCA_ROTULO: Record<MarcaPresenca, string> = {
  presente: "Presente",
  atrasado: "Atrasado",
  "sem-entrada": "Sem entrada",
  aguardando: "Ainda não é a hora",
  avisou: "Avisou que não vem",
  ausente: "Ausência registrada",
  folga: "Folga hoje"
};

export type HorarioDoDia = { entrada: string | null; saida: string | null };
export type PostoDoMapa = PostoDp & { hoje: HorarioDoDia | null };
// cobertura: reserva que aceitou o convite pelo WhatsApp e cobre a vaga hoje (decisão do Marco, 10/12/2026), com a hora do aceite.
export type PessoaDoMapa = {
  id: string;
  nome: string;
  postoId: string;
  marca: MarcaPresenca;
  batida: string | null;
  cobertura?: { aceitouEm: string };
};
export type ReservaDoMapa = { id: string; nome: string; situacao: string; turno: string | null; whatsapp: string | null };

// ---------- Convite às reservas pelo WhatsApp (Evolution, TESTE desde 10/12/2026; 11.3 e 11.5) ----------
export const SITUACOES_CONVITE = ["enviado", "aceito", "recusado", "vaga_preenchida"] as const;
export type SituacaoConvite = (typeof SITUACOES_CONVITE)[number];
export const CONVITE_ROTULO: Record<SituacaoConvite, string> = {
  enviado: "Convidado",
  aceito: "Aceitou",
  recusado: "Recusou",
  vaga_preenchida: "Vaga preenchida"
};
// Horas na hora da loja ("HH:MM").
export type ConviteDoMapa = { colaboradorId: string; situacao: SituacaoConvite; enviadoEm: string; respondidoEm: string | null };
export type CoberturaDoMapa = { postoId: string; vagas: number; situacao: "aberto" | "preenchido"; convites: ConviteDoMapa[] };
export type CanalDoMapa = { ativo: boolean; podeConvidar: boolean };

export type MapaLojaResposta = {
  hoje: string;
  agora: string;
  fonte: FontePresenca;
  // Estrutura real vazia: a resposta é a padaria de exemplo (tudo fictício).
  exemplo: boolean;
  toleranciaMin: number;
  lugares: LugarDp[];
  postos: PostoDoMapa[];
  pessoas: PessoaDoMapa[];
  // Banco de reservas: candidatos e ativos sem posto. WhatsApp só para quem vê pessoas.
  reservas: ReservaDoMapa[];
  // Convites do dia por posto e se o convite sai pelo servidor (Evolution ligada para a empresa e quem vê edita pessoas).
  coberturas: CoberturaDoMapa[];
  whatsapp: CanalDoMapa;
};

// ---------- Horário ----------
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
export const minutos = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
export const hhmm = (min: number) => {
  const m = ((min % 1440) + 1440) % 1440;
  return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
};
/** 0 = domingo … 6 = sábado, do dia AAAA-MM-DD. */
export const diaDaSemana = (dia: string) => new Date(dia + "T12:00:00Z").getUTCDay();

type HorarioLido = Pick<HorarioDp, "diasSemana" | "entrada" | "saida" | "porDia" | "ativo">;
const hora = (v: unknown) => (typeof v === "string" && HORA.test(v.slice(0, 5)) ? v.slice(0, 5) : null);

/** Entrada e saída do horário no dia (com o horário diferente do dia, se houver); null = o horário não trabalha nesse dia. Posto sem
 *  horário: trabalha todo dia, sem hora conhecida (a presença não sabe dizer se atrasou). */
export function horarioDoDia(h: HorarioLido | null | undefined, diaSemana: number): HorarioDoDia | null {
  if (!h) return { entrada: null, saida: null };
  if (!h.ativo || !h.diasSemana.includes(diaSemana)) return null;
  const outro = h.porDia?.[String(diaSemana)];
  const o = outro && typeof outro === "object" ? (outro as Record<string, unknown>) : {};
  // O banco devolve "hh:mm:ss": a tela e a mensagem do WhatsApp usam "hh:mm".
  return { entrada: hora(o["entrada"]) ?? hora(h.entrada), saida: hora(o["saida"]) ?? hora(h.saida) };
}

// ---------- Ausências reais (DES - Ocorrências) ----------
// Os tipos que tiram a pessoa do dia são os que têm dias (COM_DIAS: faltas, suspensão, férias, afastamento, licença, falta legal).
// Falta comunicada (TIPOS_COM_AVISO + comunicado) = "avisou"; o resto = "ausente", sem dizer o tipo nem o motivo.
export const TIPOS_AUSENCIA: readonly Tipo[] = COM_DIAS;
export type AusenciaDoDia = { tipo: string; comunicado: boolean };
/** A marca de quem tem ausência registrada no dia; basta uma que não seja falta comunicada para valer "ausente". */
export function marcaDaAusencia(lista: readonly AusenciaDoDia[]): MarcaPresenca | null {
  if (!lista.length) return null;
  return lista.every((a) => a.comunicado && temAviso(a.tipo)) ? "avisou" : "ausente";
}

/** Sem batida (a fonte não devolveu a pessoa): folga, ainda não é a hora ou sem entrada, pela entrada + tolerância. */
export function marcaSemBatida(hoje: HorarioDoDia | null, agora: string, toleranciaMin: number): MarcaPresenca {
  if (!hoje) return "folga";
  if (!hoje.entrada) return "aguardando";
  return minutos(agora) > minutos(hoje.entrada) + toleranciaMin ? "sem-entrada" : "aguardando";
}

/** Turno do posto pela entrada (os turnos do cadastro de pessoas): até 11:59 Manhã, depois Tarde. */
export function turnoDoHorario(h: HorarioDoDia | null) {
  if (!h?.entrada) return null;
  return minutos(h.entrada) < 12 * 60 ? "Manhã" : "Tarde";
}

// ---------- Presença simulada (troca pelo ponto no bloco 10) ----------
// Determinística: o mesmo dia mostra o mesmo resultado a cada abertura, e muda de um dia para o outro. Uns 76 em 100 chegam no
// horário, 12 atrasam e 12 não batem; a hora da batida respeita o "agora" (ninguém bateu no futuro).
function sorteio(texto: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export type EntradaPresenca = { id: string; hoje: HorarioDoDia | null };

export function presencaSimulada(dia: string, agora: string, toleranciaMin: number, pessoas: readonly EntradaPresenca[]) {
  const ja = minutos(agora);
  return pessoas.map(({ id, hoje }): { id: string; marca: MarcaPresenca; batida: string | null } => {
    if (!hoje) return { id, marca: "folga", batida: null };
    const s = sorteio(dia + "|" + id);
    const faixa = s % 100;
    if (!hoje.entrada) return faixa < 12 ? { id, marca: "sem-entrada", batida: null } : { id, marca: "presente", batida: null };
    const entrada = minutos(hoje.entrada);
    const limite = entrada + toleranciaMin;
    if (faixa < 12) return { id, marca: ja > limite ? "sem-entrada" : "aguardando", batida: null };
    const bate = faixa < 24 ? limite + 1 + ((s >>> 8) % 35) : entrada - ((s >>> 8) % 11);
    if (ja >= bate) return { id, marca: bate > limite ? "atrasado" : "presente", batida: hhmm(bate) };
    return { id, marca: ja > limite ? "sem-entrada" : "aguardando", batida: null };
  });
}

// ---------- Mapa ----------
const CONTA_PRESENTE: readonly MarcaPresenca[] = ["presente", "atrasado"];
const FALTANDO: readonly MarcaPresenca[] = ["sem-entrada", "avisou", "ausente"];

export type SituacaoPosto = "completo" | "vago" | "aguardando" | "folga" | "sem-vaga";
export const SITUACAO_ROTULO: Record<SituacaoPosto, string> = {
  completo: "Completo",
  vago: "Vago hoje",
  aguardando: "Aguardando entrada",
  folga: "Folga hoje",
  "sem-vaga": "Sem vaga prevista"
};

export type LinhaMapa = {
  posto: PostoDoMapa;
  caminho: string;
  previstas: number;
  escalados: PessoaDoMapa[];
  presentes: PessoaDoMapa[];
  atrasados: PessoaDoMapa[];
  faltando: PessoaDoMapa[];
  aguardando: PessoaDoMapa[];
  // Vagas sem ninguém que venha hoje: previstas − (presentes + aguardando).
  vagas: number;
  // Vagas que existem sem olhar a batida: previstas − escalados sem ausência registrada. Só estas são reais enquanto a presença é
  // simulada (posto sem gente suficiente ou com falta/afastamento lançado em Ocorrências).
  vagasReais: number;
  situacao: SituacaoPosto;
};
export type GrupoMapa = { lugar: LugarDp; caminho: string; linhas: LinhaMapa[] };
export type ResumoMapa = { previstas: number; presentes: number; atrasados: number; faltando: number; postosVagos: number };

export function linhaDoPosto(posto: PostoDoMapa, caminho: string, doPosto: PessoaDoMapa[]): LinhaMapa {
  const escalados = doPosto.filter((p) => p.marca !== "folga");
  const presentes = escalados.filter((p) => CONTA_PRESENTE.includes(p.marca));
  const aguardando = escalados.filter((p) => p.marca === "aguardando");
  const faltando = escalados.filter((p) => FALTANDO.includes(p.marca));
  const atrasados = presentes.filter((p) => p.marca === "atrasado");
  const previstas = posto.hoje ? posto.vagasPrevistas : 0;
  const vagas = Math.max(0, previstas - presentes.length - aguardando.length);
  const vagasReais = Math.max(0, previstas - escalados.filter((p) => p.marca !== "avisou" && p.marca !== "ausente").length);
  const situacao: SituacaoPosto = !posto.hoje
    ? "folga"
    : previstas === 0
      ? "sem-vaga"
      : vagas > 0
        ? "vago"
        : aguardando.length
          ? "aguardando"
          : "completo";
  return { posto, caminho, previstas, escalados, presentes, atrasados, faltando, aguardando, vagas, vagasReais, situacao };
}

/** Grupos por lugar na ordem da árvore (a mesma do Quadro de Lotação), o resumo do dia e os postos vagos para o alerta. */
export function montarMapa(d: Pick<MapaLojaResposta, "lugares" | "postos" | "pessoas">) {
  const porId = new Map(d.postos.map((p) => [p.id, p]));
  const doPosto = new Map<string, PessoaDoMapa[]>();
  for (const p of d.pessoas) doPosto.set(p.postoId, [...(doPosto.get(p.postoId) ?? []), p]);
  const { grupos: base } = montarQuadro(d.lugares, d.postos, new Map());
  const grupos: GrupoMapa[] = base.map((g) => ({
    lugar: g.lugar,
    caminho: g.caminho,
    linhas: g.linhas.map((l) => linhaDoPosto(porId.get(l.posto.id)!, g.caminho, doPosto.get(l.posto.id) ?? []))
  }));
  const resumo: ResumoMapa = { previstas: 0, presentes: 0, atrasados: 0, faltando: 0, postosVagos: 0 };
  const vagos: LinhaMapa[] = [];
  for (const g of grupos)
    for (const l of g.linhas) {
      resumo.previstas += l.previstas;
      resumo.presentes += l.presentes.length;
      resumo.atrasados += l.atrasados.length;
      resumo.faltando += l.faltando.length;
      if (l.situacao === "vago") {
        resumo.postosVagos++;
        vagos.push(l);
      }
    }
  return { grupos, resumo, vagos };
}

/** Por que o posto está vago, para o gerente (ESP §6.3). Sem batida diz "sem entrada", não "não veio" (conversa L1096: ausência de
 *  batida não é falta comprovada); com a presença simulada, leva "(simulado)". */
export function motivoDoVago(l: LinhaMapa, simulada = false) {
  const partes = l.faltando.map((p) =>
    p.marca === "avisou"
      ? p.nome + " avisou que não vem"
      : p.marca === "ausente"
        ? p.nome + " está ausente hoje"
        : p.nome + " sem entrada" + (simulada ? " (simulado)" : "")
  );
  const semNinguem = l.vagas - l.faltando.length;
  if (semNinguem > 0) partes.push(semNinguem === 1 ? "1 vaga sem ninguém no posto" : semNinguem + " vagas sem ninguém no posto");
  return partes.join(" · ");
}

// ---------- Reservas ----------
// Com a Evolution ligada (TESTE), o convite sai pelo servidor e a resposta SIM/NÃO volta pelo webhook; desligada, é o link wa.me.
/** Chamar reserva pelo WhatsApp só quando a vaga é real: com a presença simulada, a vaga que vem só de "sem entrada" é de mentira e
 *  não pode virar convite a uma pessoa de verdade. */
export const conviteLiberado = (l: LinhaMapa, simulada: boolean) => !simulada || l.vagasReais > 0;

/** Quantas vagas o chamado de cobertura abre: as vagas de hoje; com a presença simulada, só as reais. */
export const vagasDoChamado = (l: LinhaMapa, simulada: boolean) => Math.max(1, simulada ? Math.min(l.vagas, l.vagasReais) : l.vagas);


/** Banco de reservas para o posto vago: primeiro quem prefere o turno do posto (ou Integral), depois sem preferência, depois o resto. */
export function reservasDoPosto(l: LinhaMapa, reservas: readonly ReservaDoMapa[]) {
  const turno = turnoDoHorario(l.posto.hoje);
  const peso = (r: ReservaDoMapa) => (!turno ? 0 : r.turno === turno || r.turno === "Integral" ? 0 : r.turno ? 2 : 1);
  return [...reservas]
    .sort((a, b) => peso(a) - peso(b) || a.nome.localeCompare(b.nome, "pt-BR"))
    .map((r) => ({ ...r, combina: peso(r) === 0 }));
}

/** A mensagem da ESP §6.3, com o horário e o posto. */
export function mensagemReserva(l: LinhaMapa) {
  const h = l.posto.hoje;
  const quando = h?.entrada && h.saida ? `, das ${h.entrada} às ${h.saida}` : "";
  return `Você pode vir trabalhar hoje${quando}, no posto ${l.posto.cargoNome || "do cargo"} (${l.caminho})?`;
}

/** Link wa.me com a mensagem pronta: a reserva do canal (Evolution desligada); quem envia é o gerente. */
export const linkWhatsapp = (numero: string | null, texto: string) => linkWaMe(numero, texto);
