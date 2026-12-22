import { HorariosEmpresa as H, podeGravarDocumento, podeLerDocumento, type HorariosEmpresaSemanaEnvio, type PerfilSessao } from "@cicluz/shared";
import { banco } from "../banco/conexao.ts";
import { ErroDominio, proibido } from "../erros.ts";
import { lerDocumento } from "../compras/estoque.service.ts";
import { CHAVE_COMPRAS, gravarNoCompras } from "../producao/compras-documento.ts";

// Configurações › Empresa › Horários Empresa (migração para React, entrega 20, 21/12/2026; sem migration). O quadro continua no documento
// do Compras (cicluz-compras-v1 › horariosEmpresa), no formato de sempre: o Caixa, os Horários dos Caixas, o Organograma e os Feriados (site
// antigo) e o PDV leem dali. O servidor grava com a trava, a versão nova e o histórico (gravarNoCompras). Regras: shared/src/horarios-empresa.ts.
// Quem lê e quem grava: os mesmos de antes, quando a tela gravava o documento pelo aparelho (podeLerDocumento / podeGravarDocumento).
export async function obterHorarios(perfil: PerfilSessao): Promise<H.HorariosEmpresaResposta> {
  if (!podeLerDocumento(perfil, CHAVE_COMPRAS)) throw proibido("Você não pode ver os horários da empresa.", "HORARIOS_SEM_ACESSO");
  const doc = await lerDocumento(perfil.empresa.id);
  return { quadro: H.normalizar(doc?.["horariosEmpresa"]), podeEditar: podeGravarDocumento(perfil, CHAVE_COMPRAS) };
}

export async function salvarHorarios(perfil: PerfilSessao, semana: HorariosEmpresaSemanaEnvio): Promise<H.HorariosEmpresaResposta> {
  if (!podeGravarDocumento(perfil, CHAVE_COMPRAS)) throw proibido("Você não pode mudar os horários da empresa.", "HORARIOS_SEM_ACESSO");
  const msg = H.validar(semana);
  if (msg) throw new ErroDominio(msg, 400, "HORARIOS_INVALIDOS");
  const novo = H.paraSalvar(semana, new Date().toISOString());
  try {
    await banco.transaction((tx) => gravarNoCompras(tx, perfil, (doc) => ({ doc: { ...doc, horariosEmpresa: novo }, entraram: 1 })));
  } catch (e) {
    // Sem o documento do Compras (empresa nova que nunca abriu o site), a mensagem fala dos horários, não do estoque.
    if (e instanceof ErroDominio && e.code === "COMPRAS_SEM_DOCUMENTO")
      throw new ErroDominio("Os cadastros da empresa ainda não existem no servidor: abra o site uma vez antes.", 409, "COMPRAS_SEM_DOCUMENTO");
    throw e;
  }
  return obterHorarios(perfil);
}