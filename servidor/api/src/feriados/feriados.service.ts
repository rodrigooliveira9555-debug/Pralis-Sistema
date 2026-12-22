import { Feriados as F, podeGravarDocumento, podeLerDocumento, type FeriadoEnvio, type PerfilSessao } from "@cicluz/shared";
import { banco } from "../banco/conexao.ts";
import { ErroDominio, proibido } from "../erros.ts";
import { lerDocumento } from "../compras/estoque.service.ts";
import { CHAVE_COMPRAS, gravarNoCompras, novoIdMovimento } from "../producao/compras-documento.ts";

// Configurações › Empresa › Feriados (migração para React, entrega 21, 21/12/2026; sem migration). A lista continua no documento do
// Compras (cicluz-compras-v1 › feriadosEmpresa), no formato de sempre: a Abertura de Caixa, a Vendas dos PDVs e os Cadastros (site antigo)
// leem dali. O servidor grava com a trava, a versão nova e o histórico (gravarNoCompras). Cancelar não apaga: marca cancelledAt.
// Quem lê e quem grava: os mesmos de antes, quando a tela gravava o documento pelo aparelho (podeLerDocumento / podeGravarDocumento).
type Doc = Record<string, unknown>;
const listaDe = (doc: Doc | null): F.Feriado[] => (Array.isArray(doc?.["feriadosEmpresa"]) ? (doc["feriadosEmpresa"] as F.Feriado[]) : []);
const invalido = (mensagem: string) => new ErroDominio(mensagem, 400, "FERIADO_INVALIDO");
const exigirGravar = (perfil: PerfilSessao) => {
  if (!podeGravarDocumento(perfil, CHAVE_COMPRAS)) throw proibido("Você não pode mudar os feriados da empresa.", "FERIADOS_SEM_ACESSO");
};

export async function listarFeriados(perfil: PerfilSessao): Promise<F.FeriadosResposta> {
  if (!podeLerDocumento(perfil, CHAVE_COMPRAS)) throw proibido("Você não pode ver os feriados da empresa.", "FERIADOS_SEM_ACESSO");
  const lista = listaDe(await lerDocumento(perfil.empresa.id));
  return { feriados: F.ordenados(lista).map((h) => ({ id: h.id, date: h.date, name: h.name })), podeEditar: podeGravarDocumento(perfil, CHAVE_COMPRAS) };
}

async function mudarLista(perfil: PerfilSessao, mudar: (lista: F.Feriado[], agora: string) => F.Feriado[]) {
  try {
    await banco.transaction((tx) =>
      gravarNoCompras(tx, perfil, (doc) => ({ doc: { ...doc, feriadosEmpresa: mudar(listaDe(doc).map((h) => ({ ...h })), new Date().toISOString()) }, entraram: 1 }))
    );
  } catch (e) {
    // Sem o documento do Compras (empresa nova que nunca abriu o site), a mensagem fala dos feriados, não do estoque.
    if (e instanceof ErroDominio && e.code === "COMPRAS_SEM_DOCUMENTO")
      throw new ErroDominio("Os cadastros da empresa ainda não existem no servidor: abra o site uma vez antes.", 409, "COMPRAS_SEM_DOCUMENTO");
    throw e;
  }
  return listarFeriados(perfil);
}

/** Cria (id vazio) ou edita um feriado ativo, com as conferências de antes. */
export async function salvarFeriado(perfil: PerfilSessao, id: string | null, envio: FeriadoEnvio) {
  exigirGravar(perfil);
  return mudarLista(perfil, (lista, agora) => {
    const msg = F.validar(envio, lista, id ?? undefined);
    if (msg) throw invalido(msg);
    const name = envio.name.trim();
    if (!id) return [...lista, { id: novoIdMovimento("fe"), date: envio.date, name, createdAt: agora }];
    const x = lista.find((h) => h.id === id && !h.cancelledAt);
    if (!x) throw new ErroDominio("Feriado não encontrado; atualize a tela.", 404, "FERIADO_NAO_ENCONTRADO");
    Object.assign(x, { date: envio.date, name, updatedAt: agora });
    return lista;
  });
}

/** Cancela (não apaga): o registro fica com cancelledAt e deixa de valer. */
export async function cancelarFeriado(perfil: PerfilSessao, id: string) {
  exigirGravar(perfil);
  return mudarLista(perfil, (lista, agora) => {
    const x = lista.find((h) => h.id === id && !h.cancelledAt);
    if (!x) throw new ErroDominio("Feriado não encontrado; atualize a tela.", 404, "FERIADO_NAO_ENCONTRADO");
    x.cancelledAt = agora;
    return lista;
  });
}