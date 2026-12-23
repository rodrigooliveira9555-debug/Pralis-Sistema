import { isoData, somarDias } from "@cicluz/shared/agenda/regras.ts";
import { A, contasEColaboradores, enviarExpedientes } from "./dados.ts";
import { perfil, site } from "./site.ts";

// Horários/Escalas → servidor (P-46 item 5). O cálculo do dia é o da tela de Horários/Escalas (CicluzJornada.dayInfo/shiftFor). Vai só o
// resultado — trabalha ou folga e o horário — dos colaboradores ligados a contas; nada de nome nem anotação do dia. Dia sem escala não vai
// (vale o expediente das Configurações da Agenda). Só manda quando mudou (marca no aparelho).

const MARCA_ESCALA = "cicluz-agenda-escala-enviada-v1";
type Dia = { dia: string; trabalha: boolean; inicio?: string; fim?: string };
type Jornada = NonNullable<ReturnType<typeof site>["CicluzJornada"]>;

const podeMandar = () => {
  const p = perfil();
  return p?.papel === "administrador" || Boolean(p?.permissoes?.includes("pessoas_editar"));
};

function diasDaEscala(J: Jornada, colaboradorId: string, de: string, ate: string) {
  const dias: Dia[] = [];
  for (let dia = de; dia <= ate; dia = somarDias(dia, 1)) {
    const info = J.dayInfo(colaboradorId, dia);
    if (info.work === null || info.work === undefined) continue;
    if (!info.work) {
      dias.push({ dia, trabalha: false });
      continue;
    }
    const turno = J.shiftFor(colaboradorId, dia, info.slot)?.shift;
    if (turno?.start && turno.end && turno.start !== turno.end)
      dias.push({ dia, trabalha: true, inicio: turno.start, fim: turno.end });
  }
  return dias;
}

async function mandarEscalas() {
  const J = site().CicluzJornada;
  if (!A.conectado() || !podeMandar() || !J) return;
  const contas = (await contasEColaboradores()).dados?.contas || [];
  const ligados = [...new Set(contas.map((c) => c.colaboradorId))].filter((id): id is string => Boolean(id));
  if (!ligados.length) return;
  const hoje = isoData(new Date());
  const de = somarDias(hoje, -31);
  const ate = somarDias(hoje, 62);
  try {
    J.load();
  } catch {
    /* lê o que já está carregado */
  }
  // Aparelho sem a escala (celular, computador: ela só mora no iPad) não manda nada — não pode apagar a do servidor.
  if (!J.get?.()?.links?.length) return;
  const colaboradores = ligados
    .map((colaboradorId) => ({ colaboradorId, dias: diasDaEscala(J, colaboradorId, de, ate) }))
    .filter((c) => c.dias.length);
  if (!colaboradores.length) return;
  const corpo = { de, ate, colaboradores };
  // Marca curta do que foi mandado (não guarda os horários de novo no aparelho).
  const marca = [...JSON.stringify(corpo)].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7).toString(36);
  try {
    if (localStorage.getItem(MARCA_ESCALA) === marca) return;
  } catch {
    /* sem armazenamento: manda */
  }
  if ((await enviarExpedientes(corpo)).erro) return;
  try {
    localStorage.setItem(MARCA_ESCALA, marca);
  } catch {
    /* manda de novo da próxima vez */
  }
}

let enviando = false;
async function enviarEscalas() {
  if (enviando) return;
  enviando = true;
  await mandarEscalas().catch(() => undefined);
  enviando = false;
}

/** Confere ao abrir e a cada 10 minutos (só manda o que mudou). */
export function ligarEscalas() {
  void enviarEscalas();
  setInterval(() => {
    if (document.visibilityState === "visible") void enviarEscalas();
  }, 10 * 60000);
}
