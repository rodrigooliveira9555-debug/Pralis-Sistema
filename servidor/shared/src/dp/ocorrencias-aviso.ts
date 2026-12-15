// Aviso de ausência (DP bloco 09a, migration 0057; SQL aprovado pelo Marco em 09/12/2026). Fonte única da tela e do servidor (o site recebe
// a cópia gerada em dist/dp/ocorrencias-aviso-regras.js). Fontes: bloco 09 ("aviso de falta 20 min antes da entrada → fora do prazo →
// ocorrência sugerida"), PLT §4.3 (aviso recebido com hora), ESP §3 (avisar a falta no mínimo 30 min antes; exceção = situação grave e
// atípica da pessoa ou da família próxima, marcada pelo gestor com justificativa) e D-05 (só links wa.me, sem envio automático).
// O prazo vem dos Parâmetros do DP (aviso_falta_min). Tudo aqui só avisa e sugere: nenhuma medida é lançada sozinha.
// Atraso fica para o bloco 10 (ponto), porque depende da batida.

export const TIPOS_COM_AVISO = ["falta_injustificada", "falta_justificada"] as const;
export const CANAIS = ["whatsapp", "ligacao", "pessoalmente", "outro"] as const;
export type Canal = (typeof CANAIS)[number];
export const CANAL_ROTULO: Record<Canal, string> = {
  whatsapp: "WhatsApp",
  ligacao: "Ligação",
  pessoalmente: "Pessoalmente",
  outro: "Outro"
};
export const PARAMETRO_AVISO_FALTA = "aviso_falta_min";
export const JUSTIFICATIVA_MAX = 1000;

export const temAviso = (tipo: string) => (TIPOS_COM_AVISO as readonly string[]).includes(tipo);

// Hora local da loja, sem fuso: "HH:MM" e "AAAA-MM-DDTHH:MM".
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATA_HORA = /^(\d{4})-(\d{2})-(\d{2})T(([01]\d|2[0-3]):[0-5]\d)$/;
export const horaValida = (v: string) => HORA.test(v);
export function dataHoraValida(v: string) {
  const m = DATA_HORA.exec(v);
  if (!m) return false;
  const [a, ms, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(a, ms - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === ms - 1 && dt.getUTCDate() === d;
}

export type DadosAviso = {
  tipo: string;
  comunicado: boolean;
  avisoEm: string | null;
  avisoCanal: string | null;
  entradaPrevista: string | null;
  excecaoGrave: boolean;
  excecaoJustificativa: string | null;
};

// O que o banco também recusa (CHECKs da 0057). Lista vazia = pode gravar.
export function errosDoAviso(v: DadosAviso): string[] {
  const erros: string[] = [];
  const algum = v.avisoEm !== null || v.avisoCanal !== null || v.entradaPrevista !== null || v.excecaoGrave;
  if (algum && !temAviso(v.tipo)) return ["Aviso de ausência e exceção grave só na falta (justificada ou injustificada)."];
  if ((v.avisoEm === null) !== (v.avisoCanal === null)) erros.push("Informe quando a pessoa avisou e por onde (os dois juntos).");
  if (v.avisoEm !== null && !v.comunicado) erros.push("A hora do aviso só vale quando a falta foi comunicada.");
  if (v.avisoEm !== null && !dataHoraValida(v.avisoEm)) erros.push("Data e hora do aviso inválidas.");
  if (v.avisoCanal !== null && !(CANAIS as readonly string[]).includes(v.avisoCanal)) erros.push("Canal do aviso fora da lista.");
  if (v.entradaPrevista !== null && !horaValida(v.entradaPrevista)) erros.push("Hora da entrada prevista inválida.");
  if (v.excecaoGrave && !(v.excecaoJustificativa ?? "").trim()) erros.push("A exceção grave exige a justificativa do gestor.");
  if ((v.excecaoJustificativa ?? "").length > JUSTIFICATIVA_MAX) erros.push(`Justificativa da exceção até ${JUSTIFICATIVA_MAX} caracteres.`);
  return erros;
}

// ---------- Prazo ----------
const emMinutos = (data: string, hora: string) =>
  Date.UTC(Number(data.slice(0, 4)), Number(data.slice(5, 7)) - 1, Number(data.slice(8, 10))) / 60000 +
  Number(hora.slice(0, 2)) * 60 +
  Number(hora.slice(3, 5));
const dois = (n: number) => String(n).padStart(2, "0");
function deMinutos(min: number) {
  const d = new Date(min * 60000);
  return `${d.getUTCFullYear()}-${dois(d.getUTCMonth() + 1)}-${dois(d.getUTCDate())}T${dois(d.getUTCHours())}:${dois(d.getUTCMinutes())}`;
}
// Até quando a pessoa podia avisar: a entrada prevista do dia da falta menos a antecedência dos Parâmetros do DP (pode cair no dia anterior).
export const limiteDoAviso = (data: string, entrada: string, antecedenciaMin: number) =>
  deMinutos(emMinutos(data, entrada) - antecedenciaMin);

export type EstadoAviso = "sem_dados" | "no_prazo" | "fora_do_prazo" | "nao_comunicado";
export type SituacaoAviso = {
  estado: EstadoAviso;
  // Quanto antes da entrada a pessoa avisou (negativo = depois da entrada).
  antecedenciaMin: number | null;
  limite: string | null;
  // Fora do prazo ou sem aviso, sem exceção grave: cabe medida pela falta de aviso (só sugere).
  cabeMedida: boolean;
};

export function situacaoDoAviso(v: DadosAviso & { data: string }, antecedenciaMin: number): SituacaoAviso | null {
  if (!temAviso(v.tipo)) return null;
  if (!v.comunicado) return { estado: "nao_comunicado", antecedenciaMin: null, limite: null, cabeMedida: !v.excecaoGrave };
  if (!v.avisoEm || !v.entradaPrevista || !dataHoraValida(v.avisoEm) || !horaValida(v.entradaPrevista)) {
    return { estado: "sem_dados", antecedenciaMin: null, limite: null, cabeMedida: false };
  }
  const limite = limiteDoAviso(v.data, v.entradaPrevista, antecedenciaMin);
  const antes = emMinutos(v.data, v.entradaPrevista) - emMinutos(v.avisoEm.slice(0, 10), v.avisoEm.slice(11));
  const noPrazo = v.avisoEm <= limite;
  return { estado: noPrazo ? "no_prazo" : "fora_do_prazo", antecedenciaMin: antes, limite, cabeMedida: !noPrazo && !v.excecaoGrave };
}

// ---------- Textos ----------
const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const horaTexto = (hhmm: string) => `${hhmm.slice(0, 2)}h${hhmm.slice(3, 5)}`;
export const quandoTexto = (dataHora: string) => `${diaMes(dataHora)} às ${horaTexto(dataHora.slice(11, 16))}`;
export function duracaoTexto(min: number) {
  const m = Math.abs(min);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h${m % 60 ? dois(m % 60) : ""}`;
}

export function textoDoAviso(s: SituacaoAviso, excecaoGrave: boolean, antecedenciaMin: number): string {
  const excecao = excecaoGrave ? " Exceção grave registrada: não cabe medida pela falta de aviso." : "";
  const medida = s.cabeMedida ? " Cabe medida pela falta de aviso: só sugere, a decisão é do DP." : "";
  const parametro = `${antecedenciaMin} min antes da entrada, Parâmetros de DES - Tipos de Ocorrência`;
  if (s.estado === "nao_comunicado") return `Falta sem aviso.${excecao}${medida}`;
  if (s.estado === "sem_dados") return "Informe quando a pessoa avisou, por onde e a entrada prevista para conferir o prazo do aviso.";
  const veio =
    s.antecedenciaMin! < 0 ? `O aviso veio ${duracaoTexto(s.antecedenciaMin!)} depois da entrada.` : `Veio ${duracaoTexto(s.antecedenciaMin!)} antes da entrada.`;
  if (s.estado === "no_prazo") return `Aviso no prazo (mínimo de ${parametro}). ${veio}`;
  return `Aviso fora do prazo: precisava ser até ${quandoTexto(s.limite!)} (${parametro}). ${veio}${excecao}${medida}`;
}

// Confirmação pelo WhatsApp (D-05: só o link wa.me; quem envia é o gestor). Texto neutro: sem motivo, sem dado de saúde.
export const textoDaConfirmacao = (data: string, avisoEm: string) =>
  `Olá! Recebemos seu aviso de ausência para o dia ${diaMes(data)}, enviado em ${quandoTexto(avisoEm)}. Registro feito pelo DP.`;

// Motivo que já vem preenchido na medida sugerida pela falta de aviso.
export const motivoDaMedida = (data: string) =>
  `Falta de ${diaMes(data)}/${data.slice(0, 4)} sem aviso no prazo da empresa.`;

// ---------- Atestado pendente (DP bloco 09b, 0058; SQL aprovado pelo Marco em 09/12/2026) ----------
// Na falta, quando a pessoa diz que vai trazer atestado: a ciência do prazo (quando e por onde foi avisada) e a entrega. O prazo é fixado
// pelo servidor na ciência (ciência + atestado_prazo_h vigente, padrão 48 h até o Rodrigo definir na D-06) e não muda se o parâmetro mudar.
// Vencido sem atestado: a falta segue sem justificativa (só sugere; nada muda sozinho).
export const PARAMETRO_ATESTADO_PRAZO = "atestado_prazo_h";

export type DadosAtestado = {
  tipo: string;
  // Data da falta: a ciência do prazo não vem antes dela.
  data?: string;
  atestadoCienciaEm: string | null;
  atestadoCienciaCanal: string | null;
  atestadoEntregueEm: string | null;
};

// O que o banco também recusa (CHECKs da 0058), menos o prazo, que é do servidor.
export function errosDoAtestado(v: DadosAtestado): string[] {
  const algum = v.atestadoCienciaEm !== null || v.atestadoCienciaCanal !== null || v.atestadoEntregueEm !== null;
  if (algum && !temAviso(v.tipo)) return ["Atestado pendente só na falta (justificada ou injustificada)."];
  const erros: string[] = [];
  if ((v.atestadoCienciaEm === null) !== (v.atestadoCienciaCanal === null)) {
    erros.push("Informe quando a pessoa foi avisada do prazo do atestado e por onde (os dois juntos).");
  }
  if (v.atestadoCienciaEm !== null && !dataHoraValida(v.atestadoCienciaEm)) erros.push("Data e hora da ciência do prazo inválidas.");
  else if (v.atestadoCienciaEm !== null && v.data && v.atestadoCienciaEm.slice(0, 10) < v.data) {
    erros.push("A ciência do prazo do atestado não pode ser antes do dia da falta.");
  }
  if (v.atestadoCienciaCanal !== null && !(CANAIS as readonly string[]).includes(v.atestadoCienciaCanal)) {
    erros.push("Canal da ciência fora da lista.");
  }
  if (v.atestadoEntregueEm !== null && v.atestadoCienciaEm === null) erros.push("Registre a ciência do prazo antes da entrega do atestado.");
  if (v.atestadoEntregueEm !== null && !dataHoraValida(v.atestadoEntregueEm)) erros.push("Data e hora da entrega do atestado inválidas.");
  else if (v.atestadoEntregueEm !== null && v.atestadoCienciaEm !== null && v.atestadoEntregueEm < v.atestadoCienciaEm) {
    erros.push("A entrega do atestado não pode ser antes da ciência do prazo.");
  }
  return erros;
}

// Prazo: a ciência mais as horas do parâmetro.
export const prazoDoAtestado = (cienciaEm: string, horas: number) =>
  deMinutos(emMinutos(cienciaEm.slice(0, 10), cienciaEm.slice(11, 16)) + horas * 60);

export type EstadoAtestado = "pendente" | "vencido" | "entregue_no_prazo" | "entregue_fora";
// agora: "AAAA-MM-DDTHH:MM", hora local da loja. null = sem pendência de atestado.
export function situacaoDoAtestado(v: { atestadoPrazoEm: string | null; atestadoEntregueEm: string | null }, agora: string): EstadoAtestado | null {
  if (!v.atestadoPrazoEm) return null;
  if (v.atestadoEntregueEm) return v.atestadoEntregueEm <= v.atestadoPrazoEm ? "entregue_no_prazo" : "entregue_fora";
  return agora <= v.atestadoPrazoEm ? "pendente" : "vencido";
}

export function textoDoAtestado(estado: EstadoAtestado, prazo: string): string {
  if (estado === "pendente") return `Atestado pendente: prazo até ${quandoTexto(prazo)}.`;
  if (estado === "vencido") {
    return `Prazo do atestado vencido em ${quandoTexto(prazo)} sem entrega: a falta segue sem justificativa (só sugere; a decisão é do DP).`;
  }
  if (estado === "entregue_no_prazo") return `Atestado entregue no prazo (até ${quandoTexto(prazo)}).`;
  return `Atestado entregue fora do prazo (era até ${quandoTexto(prazo)}): a decisão de aceitar é do DP.`;
}
// Rótulo curto para a lista.
export const ROTULO_ATESTADO: Record<EstadoAtestado, string> = {
  pendente: "atestado pendente",
  vencido: "atestado vencido",
  entregue_no_prazo: "atestado entregue",
  entregue_fora: "atestado entregue fora do prazo"
};

// Lembrete pelo WhatsApp (D-05: só o link). Texto neutro: sem motivo, sem dado de saúde.
export const textoDoLembrete = (data: string, prazo: string) =>
  `Olá! Lembrete do DP: o prazo para entregar o atestado referente a ${diaMes(data)} vai até ${quandoTexto(prazo)}.`;
