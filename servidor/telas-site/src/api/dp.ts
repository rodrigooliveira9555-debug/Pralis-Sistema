import type { ChecklistResposta, GravacaoItem, Processo } from "@cicluz/shared/dp/checklist.ts";
import type { TipoDevolucao, SituacaoDevolucao } from "@cicluz/shared/dp/devolucoes-regras.ts";
import type { SetorEtapasResposta } from "@cicluz/shared/dp/setor-etapas.ts";
import type { Envio as RotinaEnvio } from "@cicluz/shared/dp/rotina-setor.ts";
import type { RotinaDoCargoResposta } from "@cicluz/shared/dp/rotina-setor-regras.ts";
import type { ColaboradoresResposta } from "@cicluz/shared/dp/colaboradores.ts";
import type { PostosDpResposta } from "@cicluz/shared/dp/postos.ts";
import type {
  DoColaboradorResposta,
  RegistroEnvio,
  TreinamentoEnvio,
  TreinamentosResposta,
} from "@cicluz/shared/dp/treinamentos-regras.ts";

// Chamadas às rotas /api/dp do servidor (servidor/api/src/dp), com o mesmo cookie de sessão do site e as mesmas mensagens que as
// telas antigas mostravam. Nada fica guardado no aparelho.

const SEM_CONEXAO = "Sem conexão com o servidor. Nada foi gravado.";
const FALHOU = "Não foi possível gravar no servidor. Confira a internet e tente de novo.";
const MENSAGEM: Record<string, string> = {
  CHECKLIST_VERSAO: "Outro aparelho mudou este item agora. Feche e abra de novo antes de gravar.",
  DEVOLUCAO_VERSAO: "Outro aparelho mudou este item agora. Feche e abra de novo antes de gravar.",
  EXAME_VERSAO: "Outro aparelho mudou este exame agora. Feche e abra de novo antes de gravar.",
  PERIODO_VERSAO: "Outro aparelho mudou este período de teste agora. Feche e abra de novo antes de gravar.",
  COLABORADOR_VERSAO: "Outro aparelho mudou este cadastro agora. Feche e abra de novo antes de gravar.",
  EXPERIENCIA_VERSAO: "Outro aparelho mudou este contrato de experiência agora. Feche e abra de novo antes de gravar.",
};
const SEM_CAPACITACAO = "Você não tem acesso à capacitação. Peça a permissão de ver colaboradores ao administrador.";

/** campos: o que o servidor recusou em cada campo (VALIDATION_ERROR), numa frase só; vazio nos outros erros. detalhes: como vieram. */
export type Resposta<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; codigo: string; erro: string; campos: string; detalhes?: unknown };

/** automatica: leitura que o site repete sozinho; não conta como uso da sessão (servidor/api/src/auth/atividade.ts). */
export async function pedir<T>(
  metodo: string,
  caminho: string,
  corpo?: unknown,
  { automatica }: { automatica?: boolean } = {},
): Promise<Resposta<T>> {
  try {
    const r = await fetch("/api/dp/" + caminho, {
      method: metodo,
      credentials: "same-origin",
      // Sem corpo, sem content-type: o servidor recusa JSON vazio (o DELETE do PGR não leva corpo).
      ...(corpo === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(corpo) }),
      ...(automatica ? { headers: { "X-Cicluz-Automatico": "1" } } : {}),
    });
    let j: { data?: T; code?: string; title?: string; details?: unknown } | null = null;
    try {
      j = await r.json();
    } catch {
      /* resposta sem corpo */
    }
    if (r.ok) return { ok: true, data: j?.data as T };
    const codigo = j?.code || "";
    const detalhes = j?.details;
    const recusados = codigo === "VALIDATION_ERROR" && Array.isArray(detalhes) ? detalhes : [];
    const campos = (recusados as { mensagem?: string }[])
      .map((d) => d.mensagem)
      .filter(Boolean)
      .join(" ");
    return { ok: false, status: r.status, codigo, erro: MENSAGEM[codigo] || j?.title || FALHOU, campos, detalhes };
  } catch {
    return { ok: false, status: 0, codigo: "", erro: SEM_CONEXAO, campos: "" };
  }
}

export type Lido<T> = { dados: T; erro?: undefined } | { dados?: undefined; erro: string };

/** GET /api/dp/checklist?processo= : os itens manuais gravados e as contas que podem responder pela pendência. */
export async function lerChecklist(processo: Processo): Promise<Lido<ChecklistResposta>> {
  const r = await pedir<ChecklistResposta>("GET", "checklist?processo=" + encodeURIComponent(processo));
  if (r.ok && r.data) return { dados: r.data };
  return {
    erro: !r.ok && r.status === 403 ? "Só quem edita pessoas vê o checklist de admissão." : r.ok ? FALHOU : r.erro,
  };
}

/** GET /api/dp/setor-etapas/:localId (bloco 14a): as etapas do lugar e os produtos e bens dele e dos de baixo. Lugar que saiu da
 *  Estrutura (404) volta marcado, para quem chama pular; sem acesso (403) também. */
export async function lerEtapasDoLugar(
  localId: string,
): Promise<Lido<SetorEtapasResposta> & { semAcesso?: boolean; foraDaEstrutura?: boolean }> {
  const r = await pedir<SetorEtapasResposta>("GET", "setor-etapas/" + encodeURIComponent(localId));
  if (r.ok && r.data) return { dados: r.data };
  if (!r.ok && r.status === 403) return { erro: "Você não tem acesso às etapas do setor.", semAcesso: true };
  if (!r.ok && r.codigo === "DP_SETOR_NAO_ENCONTRADO") return { erro: r.erro, foraDaEstrutura: true };
  return { erro: r.ok ? FALHOU : r.erro };
}

/** GET /api/dp/rotina-setor/:cargoId (14.5): a rotina deste cargo em cada setor, na Agenda. */
export async function lerRotinaDoCargo(
  cargoId: string,
): Promise<Lido<RotinaDoCargoResposta> & { semAcesso?: boolean }> {
  const r = await pedir<RotinaDoCargoResposta>("GET", "rotina-setor/" + encodeURIComponent(cargoId));
  if (r.ok && r.data) return { dados: r.data };
  if (!r.ok && r.status === 403) return { erro: "Você não tem acesso à rotina do setor.", semAcesso: true };
  return { erro: r.ok ? FALHOU : r.erro };
}

/** GET /api/dp/postos (03b): os lugares e os postos (as vagas). A ficha da vaga escolhe entre os postos do cargo. */
export async function lerPostos(): Promise<Lido<PostosDpResposta> & { semAcesso?: boolean }> {
  const r = await pedir<PostosDpResposta>("GET", "postos");
  if (r.ok && r.data) return { dados: r.data };
  if (!r.ok && r.status === 403)
    return {
      erro: 'Você não tem acesso às vagas. Peça a permissão "Ver colaboradores" ao administrador.',
      semAcesso: true,
    };
  return { erro: r.ok ? "Não foi possível ler as vagas no servidor." : r.erro };
}

/** PUT /api/dp/rotina-setor/:cargoId (14.5): leva (ou tira, com setores vazio) a rotina e devolve como ficou. */
export async function levarRotinaDoCargo(cargoId: string, corpo: RotinaEnvio): Promise<Lido<RotinaDoCargoResposta>> {
  const r = await pedir<RotinaDoCargoResposta>("PUT", "rotina-setor/" + encodeURIComponent(cargoId), corpo);
  return r.ok && r.data ? { dados: r.data } : { erro: r.ok ? FALHOU : r.erro };
}

/** PUT /api/dp/colaboradores/:id/checklist/:processo/:item : devolve o checklist inteiro do processo, já gravado. */
export async function gravarItemChecklist(
  colaboradorId: string,
  processo: Processo,
  item: string,
  corpo: GravacaoItem,
): Promise<Lido<ChecklistResposta>> {
  const caminho = ["colaboradores", colaboradorId, "checklist", processo, item].map(encodeURIComponent).join("/");
  const r = await pedir<ChecklistResposta>("PUT", caminho, corpo);
  return r.ok ? { dados: r.data } : { erro: r.erro };
}

// ---------- Devolução no desligamento (0076, P-91): crachá, chave e EPI fora do Uniformes ----------

export type EnvioDevolucao = { tipo: TipoDevolucao; descricao: string; identificacao: string };
const caminhoDevolucao = (colaboradorId: string, ...resto: string[]) =>
  ["colaboradores", colaboradorId, "devolucoes", ...resto].map(encodeURIComponent).join("/");

/** POST: lança um item que a pessoa tem a devolver. Devolve o checklist da demissão inteiro. */
export async function lancarDevolucao(colaboradorId: string, corpo: EnvioDevolucao): Promise<Lido<ChecklistResposta>> {
  const r = await pedir<ChecklistResposta>("POST", caminhoDevolucao(colaboradorId), corpo);
  return r.ok ? { dados: r.data } : { erro: r.erro };
}

/** PUT: registra a devolução (ou corrige o lançamento), com a versão lida. */
export async function gravarDevolucao(
  colaboradorId: string,
  itemId: string,
  corpo: EnvioDevolucao & {
    situacao: SituacaoDevolucao;
    devolvidoEm: string | null;
    observacao: string;
    versao: number;
  },
): Promise<Lido<ChecklistResposta>> {
  const r = await pedir<ChecklistResposta>("PUT", caminhoDevolucao(colaboradorId, itemId), corpo);
  return r.ok ? { dados: r.data } : { erro: r.erro };
}

/** POST .../retirar: tira da lista um item lançado por engano (fica na auditoria). */
export async function retirarDevolucao(
  colaboradorId: string,
  itemId: string,
  versao: number,
): Promise<Lido<ChecklistResposta>> {
  const r = await pedir<ChecklistResposta>("POST", caminhoDevolucao(colaboradorId, itemId, "retirar"), { versao });
  return r.ok ? { dados: r.data } : { erro: r.erro };
}

// ---------- Capacitação (bloco 15.1) ----------

const lido = <T>(r: Awaited<ReturnType<typeof pedir<T>>>, semAcesso: string): Lido<T> =>
  r.ok && r.data ? { dados: r.data } : { erro: !r.ok && r.status === 403 ? semAcesso : r.ok ? FALHOU : r.erro };

/** GET /api/dp/treinamentos: o cadastro e quem fez. */
export async function lerTreinamentos(): Promise<Lido<TreinamentosResposta>> {
  return lido(await pedir<TreinamentosResposta>("GET", "treinamentos"), SEM_CAPACITACAO);
}

/** POST /api/dp/treinamentos (novo) ou PUT /api/dp/treinamentos/:id (com a versão lida). */
export async function gravarTreinamento(
  id: string | null,
  corpo: TreinamentoEnvio,
): Promise<Lido<TreinamentosResposta & { id: string }>> {
  const r = await pedir<TreinamentosResposta & { id: string }>(
    id ? "PUT" : "POST",
    "treinamentos" + (id ? "/" + encodeURIComponent(id) : ""),
    corpo,
  );
  return lido(r, SEM_CAPACITACAO);
}

/** POST /api/dp/treinamentos/registros: o servidor corrige o quiz e devolve a lista já com o registro. */
export async function lancarTreinamento(corpo: RegistroEnvio): Promise<Lido<TreinamentosResposta & { id: string }>> {
  return lido(
    await pedir<TreinamentosResposta & { id: string }>("POST", "treinamentos/registros", corpo),
    SEM_CAPACITACAO,
  );
}

/** GET /api/dp/colaboradores/:id/treinamentos: a seção Capacitação da pasta. */
export async function lerTreinamentosDoColaborador(colaboradorId: string): Promise<Lido<DoColaboradorResposta>> {
  const r = await pedir<DoColaboradorResposta>(
    "GET",
    "colaboradores/" + encodeURIComponent(colaboradorId) + "/treinamentos",
  );
  return lido(r, SEM_CAPACITACAO);
}

/** GET /api/dp/colaboradores: quem pode fazer o treinamento (a escolha do lançamento). */
export async function lerColaboradores(): Promise<Lido<ColaboradoresResposta>> {
  return lido(await pedir<ColaboradoresResposta>("GET", "colaboradores"), SEM_CAPACITACAO);
}
