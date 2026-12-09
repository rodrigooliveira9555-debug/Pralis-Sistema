import type { ComponenteEntrada, PgrResposta, RiscoEnvio } from "@cicluz/shared/dp/pgr-esquemas.ts";
import { pedir, type Lido } from "../../api/dp.ts";

// Rotas do PGR no servidor (servidor/api/src/dp/pgr.controller.ts). Toda resposta é o PGR inteiro da empresa, já gravado.

const SEM_ACESSO = 'Você não tem acesso ao PGR. Peça a permissão "Ver colaboradores" ao administrador.';

// O último PGR lido ou gravado (a impressão da Ficha de Cargos usa os riscos que o bloco da ficha acabou de mostrar).
let ultimo: PgrResposta | null = null;
export const ultimoPgr = () => ultimo;

export async function lerPgr(): Promise<Lido<PgrResposta> & { semAcesso?: boolean }> {
  const r = await pedir<PgrResposta>("GET", "pgr");
  if (r.ok) {
    ultimo = r.data;
    return { dados: r.data };
  }
  return r.status === 403 ? { erro: SEM_ACESSO, semAcesso: true } : { erro: r.erro };
}

const gravado = async (r: Awaited<ReturnType<typeof pedir<PgrResposta>>>): Promise<Lido<PgrResposta>> =>
  r.ok ? { dados: (ultimo = r.data) } : { erro: r.erro };

export const gravarComponente = async (id: string | null, corpo: ComponenteEntrada) =>
  gravado(
    await pedir<PgrResposta>(id ? "PUT" : "POST", "pgr/componentes" + (id ? "/" + encodeURIComponent(id) : ""), corpo),
  );

export const gravarRisco = async (id: string | null, corpo: RiscoEnvio) =>
  gravado(
    await pedir<PgrResposta>(id ? "PUT" : "POST", "pgr/riscos" + (id ? "/" + encodeURIComponent(id) : ""), corpo),
  );

export const excluirRisco = async (id: string, versao: number) =>
  gravado(await pedir<PgrResposta>("DELETE", "pgr/riscos/" + encodeURIComponent(id) + "?versao=" + versao));
