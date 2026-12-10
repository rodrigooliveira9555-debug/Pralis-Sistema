import type { ExamesDaVagaResposta, Gravacao as GravacaoExames } from "@cicluz/shared/dp/exames-cargo.ts";
import type { EnvioVaga as RotinaVagaEnvio } from "@cicluz/shared/dp/rotina-setor.ts";
import type { RotinaDaVagaResposta } from "@cicluz/shared/dp/rotina-setor-regras.ts";
import type { UniformesResposta, VagaEnvio as UniformeVagaEnvio } from "@cicluz/shared/dp/uniformes.ts";
import { pedir, type Lido } from "./dp.ts";

// Chamadas da ficha da vaga (0071, P-81): exames, kit de uniforme e rotina na Agenda próprios de uma vaga (posto). O que vale para
// quem está no posto é decidido no servidor; aqui só se lê e grava.

const FALHOU = "Não foi possível falar com o servidor. Confira a internet e tente de novo.";
type ComAcesso<T> = Lido<T> & { semAcesso?: boolean };

async function ler<T>(caminho: string, semAcesso: string): Promise<ComAcesso<T>> {
  const r = await pedir<T>("GET", caminho);
  if (r.ok && r.data) return { dados: r.data };
  if (!r.ok && r.status === 403) return { erro: semAcesso, semAcesso: true };
  return { erro: r.ok ? FALHOU : r.erro };
}
async function gravar<T>(metodo: string, caminho: string, corpo?: unknown): Promise<Lido<T>> {
  const r = await pedir<T>(metodo, caminho, corpo);
  return r.ok && r.data ? { dados: r.data } : { erro: r.ok ? FALHOU : r.erro };
}
const id = encodeURIComponent;

export const lerExamesDaVaga = (postoId: string) =>
  ler<ExamesDaVagaResposta>("exames-vaga/" + id(postoId), "Os exames da vaga são de quem edita pessoas.");
export const gravarExamesDaVaga = (postoId: string, corpo: GravacaoExames) =>
  gravar<ExamesDaVagaResposta>("PUT", "exames-vaga/" + id(postoId), corpo);
export const apagarExamesDaVaga = (postoId: string, versao: number) =>
  gravar<ExamesDaVagaResposta>("DELETE", "exames-vaga/" + id(postoId) + "?versao=" + versao);

export const lerUniformes = () => ler<UniformesResposta>("uniformes", "Você não tem acesso aos uniformes.");
export const gravarUniformeDaVaga = (postoId: string, corpo: UniformeVagaEnvio) =>
  gravar<UniformesResposta>("PUT", "uniformes/vagas/" + id(postoId), corpo);
export const apagarUniformeDaVaga = (postoId: string, versao: number) =>
  gravar<UniformesResposta>("DELETE", "uniformes/vagas/" + id(postoId) + "?versao=" + versao);

export const lerRotinaDaVaga = (postoId: string) =>
  ler<RotinaDaVagaResposta>("rotina-vaga/" + id(postoId), "Você não tem acesso à rotina do setor.");
export const levarRotinaDaVaga = (postoId: string, corpo: RotinaVagaEnvio) =>
  gravar<RotinaDaVagaResposta>("PUT", "rotina-vaga/" + id(postoId), corpo);
