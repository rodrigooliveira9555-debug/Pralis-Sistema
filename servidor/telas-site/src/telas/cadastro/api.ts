import type { ExameGravado as ExameDoServidor, ExamesResposta } from "@cicluz/shared/dp/admissao.ts";
import type { ColaboradoresResposta } from "@cicluz/shared/dp/colaboradores.ts";
import type { PostosDpResposta } from "@cicluz/shared/dp/postos.ts";
import { pedir } from "../../api/dp.ts";
import { hoje } from "../../site/formato.ts";
import type { Pessoa } from "../../site/globais.ts";
import type { ExamesDoCargo } from "../exames/tipos.ts";
import { exameParaServidor, type ExameDaTela } from "./conversao.ts";
import type { CamposDoSimples } from "./simples-regras.ts";

// As chamadas do cadastro de pessoas e da admissão (servidor/api/src/dp): a lista de colaboradores, exames, período de teste, decisão, contrato
// de experiência e exames por cargo. Cada uma devolve { erro } ou o que a tela precisa. Antes em dist/dp/admissao-api.js e dist/people.js.

const doColaborador = (id: string, ato: string) => "colaboradores/" + encodeURIComponent(id) + "/" + ato;

/** A leitura que o site repete sozinho (ao abrir e ao voltar para a aba) não conta como uso da sessão. */
const AUTOMATICA = { automatica: true };
export async function lerColaboradores(): Promise<ColaboradoresResposta | null> {
  const r = await pedir<ColaboradoresResposta>("GET", "colaboradores", undefined, AUTOMATICA);
  return r.ok && Array.isArray(r.data?.colaboradores) ? r.data : null;
}
export async function lerPostosDoOrganograma(): Promise<PostosDpResposta | null> {
  const r = await pedir<PostosDpResposta>("GET", "postos", undefined, AUTOMATICA);
  return r.ok && Array.isArray(r.data?.postos) ? r.data : null;
}

/* ---------- Cadastro Simples ---------- */
/** repetido: o id de quem já tem o CPF; dadosGravados: os dados entraram e só o posto foi recusado. */
type Gravado = { id: string } | { erro: string; repetido?: string | undefined; dadosGravados?: boolean };
const recusa = (r: { codigo: string; erro: string; detalhes?: unknown }) => ({
  erro: r.erro,
  repetido: r.codigo === "COLABORADOR_CPF_REPETIDO" ? (r.detalhes as { id?: string } | undefined)?.id : undefined,
});
export async function criarSimples(c: CamposDoSimples, postoId: string | null): Promise<Gravado> {
  const r = await pedir<{ id: string }>("POST", "colaboradores", { ...c, postoId });
  return r.ok ? { id: r.data.id } : recusa(r);
}
/** Manda só o que mudou: os dados e, separado, o posto, com a versão que a primeira gravação devolveu. */
export async function alterarSimples(
  atual: Pessoa,
  c: CamposDoSimples,
  postoId: string | null,
  cpfTravado: boolean,
): Promise<Gravado> {
  const caminho = "colaboradores/" + encodeURIComponent(atual.id);
  let versao = atual.versao ?? 0;
  const mudou =
    atual.name !== c.nome ||
    atual.whatsapp !== c.whatsapp ||
    (atual.email || "") !== c.email.toLowerCase() ||
    atual.birthDate !== c.nascimento ||
    atual.shift !== c.turno ||
    (!cpfTravado && atual.cpf !== c.cpf);
  if (mudou) {
    const r = await pedir<ColaboradoresResposta>("PUT", caminho, { ...c, versao });
    if (!r.ok) return recusa(r);
    versao = r.data.colaboradores.find((x) => x.id === atual.id)?.versao || versao + 1;
  }
  if ((atual.postoId || "") !== (postoId || "")) {
    const r = await pedir("POST", caminho + "/posto", { postoId, inicio: hoje(), versao });
    if (!r.ok) return { ...recusa(r), dadosGravados: mudou };
  }
  return { id: atual.id };
}

export async function lerExames(): Promise<ExameDoServidor[] | null> {
  const r = await pedir<ExamesResposta>("GET", "exames");
  return r.ok && Array.isArray(r.data?.exames) ? r.data.exames : null;
}
export async function gravarExame(e: ExameDaTela): Promise<{ id?: string; erro?: string }> {
  const corpo = exameParaServidor(e);
  const r = e.id
    ? await pedir<{ id: string }>("PUT", "exames/" + encodeURIComponent(e.id), corpo)
    : await pedir<{ id: string }>("POST", "exames", corpo);
  return r.ok ? { id: r.data.id } : { erro: r.erro };
}
export async function excluirExame(e: { id: string; versao?: number }): Promise<string | null> {
  const r = await pedir(
    "DELETE",
    "exames/" + encodeURIComponent(e.id) + "?versao=" + encodeURIComponent(String(e.versao)),
  );
  return r.ok ? null : r.erro;
}

export type DadosDoPeriodo = {
  inicio: string;
  fim: string;
  cancelado: boolean;
  observacoes: string;
  versao: number | null;
};
export async function gravarPeriodo(id: string, p: DadosDoPeriodo): Promise<{ erro?: string; primeiro?: boolean }> {
  const r = await pedir<{ primeiro?: boolean }>("PUT", doColaborador(id, "periodo-teste"), p);
  return r.ok ? { primeiro: !!r.data.primeiro } : { erro: r.erro };
}
export async function decidirPeriodo(
  id: string,
  aprovado: boolean,
  versao: number | undefined,
): Promise<string | null> {
  const r = await pedir("POST", doColaborador(id, "periodo-teste/decisao"), {
    decisao: aprovado ? "aprovado" : "reprovado",
    versao,
  });
  return r.ok ? null : r.erro;
}

export type DadosDaExperiencia = {
  start: string;
  stage1Days: number;
  stage2Days: number;
  notes: string;
  versao: number | null;
};
/** Contrato de experiência (0074, P-89): registrado em DES - Contrato de Trabalho e acompanhado em DES - Período de Teste. */
export async function gravarExperiencia(id: string, x: DadosDaExperiencia): Promise<{ erro?: string }> {
  const r = await pedir("PUT", doColaborador(id, "experiencia"), {
    inicio: x.start,
    primeiraEtapaDias: x.stage1Days,
    prorrogacaoDias: x.stage2Days,
    observacoes: x.notes || "",
    versao: x.versao || null,
  });
  return r.ok ? {} : { erro: r.erro };
}

/* ---------- Exames por cargo (bloco 06) ---------- */
type ExamesPorCargo = {
  cargos: ExamesDoCargo[];
  avisoDias: number;
  postos?: (ExamesDoCargo & { postoId: string })[];
};
const FALHOU = "Não foi possível gravar no servidor. Confira a internet e tente de novo.";
export async function lerExamesCargo(): Promise<ExamesPorCargo | { erro: string }> {
  const r = await pedir<ExamesPorCargo>("GET", "exames-cargo");
  if (r.ok) return r.data ?? { erro: FALHOU };
  return { erro: r.status === 403 ? "Só quem edita pessoas vê os exames por cargo." : r.erro };
}
export async function gravarExamesCargo(
  chave: string,
  corpo: { periodicidadeMeses: number | null; complementares: string[]; observacao: string; versao: number | null },
): Promise<{ dados: ExamesPorCargo } | { erro: string }> {
  const r = await pedir<ExamesPorCargo>("PUT", "exames-cargo/" + encodeURIComponent(chave), corpo);
  return r.ok ? { dados: r.data } : { erro: r.erro };
}
