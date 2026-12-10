import type { ExamesDaVagaResposta, Gravacao as GravacaoExames } from "@cicluz/shared/dp/exames-cargo.ts";
import type { EnvioVaga as RotinaVagaEnvio } from "@cicluz/shared/dp/rotina-setor.ts";
import type { RotinaDaVagaResposta } from "@cicluz/shared/dp/rotina-setor-regras.ts";
import type { UniformesResposta, VagaEnvio as UniformeVagaEnvio } from "@cicluz/shared/dp/uniformes.ts";
import { pedir, type Lido } from "./dp.ts";

// Chamadas da ficha da vaga (0071, P-81): exames, kit de uniforme e rotina na Agenda próprios de uma vaga (posto). O que vale para
// quem está no posto é decidido no servidor; aqui só se lê e grava.

const FALHOU = "Não foi possível falar com o servidor. Confira a internet e tente de novo.";
/** Site à frente da API (o site sobe na Vercel antes do Redeploy do servidor): a rota da vaga dá 404 sem código nosso, ou a
 *  resposta vem sem o campo novo. O bloco mostra este aviso e o resto da ficha segue. */
export const FORA_DO_SERVIDOR = "Esta parte ainda não está no servidor. Peça para atualizar o servidor (Redeploy).";
type ComAcesso<T> = Lido<T> & { semAcesso?: boolean; foraDoServidor?: boolean };
type Resposta = { ok: true } | { ok: false; status: number; codigo: string };

/** Rota que o servidor ainda não conhece: 404 sem código (Fastify) ou com o NOT_FOUND do app. O 404 de vaga que saiu da Estrutura
 *  tem código próprio e continua mostrando a mensagem dele. */
const rotaQueNaoExiste = (r: Resposta) => !r.ok && r.status === 404 && (!r.codigo || r.codigo === "NOT_FOUND");

async function ler<T>(
  caminho: string,
  semAcesso: string,
  completo: (d: T) => boolean = () => true,
): Promise<ComAcesso<T>> {
  const r = await pedir<T>("GET", caminho);
  if (r.ok && r.data) return completo(r.data) ? { dados: r.data } : { erro: FORA_DO_SERVIDOR, foraDoServidor: true };
  if (rotaQueNaoExiste(r)) return { erro: FORA_DO_SERVIDOR, foraDoServidor: true };
  if (!r.ok && r.status === 403) return { erro: semAcesso, semAcesso: true };
  return { erro: r.ok ? FALHOU : r.erro };
}
async function gravar<T>(metodo: string, caminho: string, corpo?: unknown): Promise<Lido<T>> {
  const r = await pedir<T>(metodo, caminho, corpo);
  if (r.ok && r.data) return { dados: r.data };
  return { erro: rotaQueNaoExiste(r) ? FORA_DO_SERVIDOR : r.ok ? FALHOU : r.erro };
}
const id = encodeURIComponent;

export const lerExamesDaVaga = (postoId: string) =>
  ler<ExamesDaVagaResposta>("exames-vaga/" + id(postoId), "Os exames da vaga são de quem edita pessoas.");
export const gravarExamesDaVaga = (postoId: string, corpo: GravacaoExames) =>
  gravar<ExamesDaVagaResposta>("PUT", "exames-vaga/" + id(postoId), corpo);
export const apagarExamesDaVaga = (postoId: string, versao: number) =>
  gravar<ExamesDaVagaResposta>("DELETE", "exames-vaga/" + id(postoId) + "?versao=" + versao);

/** O GET de uniformes de antes da 0071 não traz `postos` (os kits das vagas). */
export const lerUniformes = () =>
  ler<UniformesResposta>("uniformes", "Você não tem acesso aos uniformes.", (d) => Array.isArray(d.postos));
export const gravarUniformeDaVaga = (postoId: string, corpo: UniformeVagaEnvio) =>
  gravar<UniformesResposta>("PUT", "uniformes/vagas/" + id(postoId), corpo);
export const apagarUniformeDaVaga = (postoId: string, versao: number) =>
  gravar<UniformesResposta>("DELETE", "uniformes/vagas/" + id(postoId) + "?versao=" + versao);

export const lerRotinaDaVaga = (postoId: string) =>
  ler<RotinaDaVagaResposta>("rotina-vaga/" + id(postoId), "Você não tem acesso à rotina do setor.");
export const levarRotinaDaVaga = (postoId: string, corpo: RotinaVagaEnvio) =>
  gravar<RotinaDaVagaResposta>("PUT", "rotina-vaga/" + id(postoId), corpo);
