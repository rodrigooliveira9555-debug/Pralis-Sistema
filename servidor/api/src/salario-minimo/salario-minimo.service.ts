import { SalarioMinimo as SM, podeGravarDocumento, podeLerDocumento, type PerfilSessao, type SalarioMinimoEnvio } from "@cicluz/shared";
import { banco } from "../banco/conexao.ts";
import { ErroDominio, proibido } from "../erros.ts";
import { lerDocumento } from "../compras/estoque.service.ts";
import { CHAVE_COMPRAS, gravarNoCompras, novoIdMovimento } from "../producao/compras-documento.ts";

// Configurações › Diversos › Salário Mínimo Vigente (migração para React, 22/12/2026; sem migration). A lista continua no documento do
// Compras (cicluz-compras-v1 › salariosMinimos), no formato de sempre: o contrato do site antigo (etapa Contrato do cliente, em React) lê dali. O servidor
// grava com a trava, a versão nova e o histórico (gravarNoCompras). Regras: shared/src/salario-minimo.ts. "Hoje" é o dia em São Paulo.
// Quem lê e quem grava: os mesmos de antes, quando a tela gravava o documento pelo aparelho (podeLerDocumento / podeGravarDocumento).
type Doc = Record<string, unknown>;
const listaDe = (doc: Doc | null) => SM.daLista(doc?.["salariosMinimos"]);
const naoAchou = () => new ErroDominio("Valor não encontrado; atualize a tela.", 404, "SALARIO_MINIMO_NAO_ENCONTRADO");
const exigirGravar = (perfil: PerfilSessao) => {
  if (!podeGravarDocumento(perfil, CHAVE_COMPRAS)) throw proibido("Você não pode mudar o salário mínimo.", "SALARIO_MINIMO_SEM_ACESSO");
};

export async function obterSalarioMinimo(perfil: PerfilSessao, agora = new Date()): Promise<SM.SalarioMinimoResposta> {
  if (!podeLerDocumento(perfil, CHAVE_COMPRAS)) throw proibido("Você não pode ver o salário mínimo.", "SALARIO_MINIMO_SEM_ACESSO");
  const doc = await lerDocumento(perfil.empresa.id);
  return SM.resposta(doc?.["salariosMinimos"], SM.hojeNoNegocio(agora), podeGravarDocumento(perfil, CHAVE_COMPRAS));
}

async function mudarLista(perfil: PerfilSessao, mudar: (lista: SM.SalarioMinimo[], agora: string) => SM.SalarioMinimo[]) {
  try {
    await banco.transaction((tx) =>
      gravarNoCompras(tx, perfil, (doc) => {
        // Só a coleção do salário mínimo muda; o que não tem forma de valor (se houver) continua guardado no fim da lista.
        const bruto: unknown[] = Array.isArray(doc["salariosMinimos"]) ? (doc["salariosMinimos"] as unknown[]) : [];
        const validos = listaDe(doc).map((x) => ({ ...x }));
        const outros = bruto.filter((x) => !validos.some((v) => v.id === (x as { id?: unknown } | null)?.id));
        return { doc: { ...doc, salariosMinimos: [...mudar(validos, new Date().toISOString()), ...outros] }, entraram: 1 };
      })
    );
  } catch (e) {
    // Sem o documento do Compras (empresa nova que nunca abriu o site), a mensagem fala do salário mínimo, não do estoque.
    if (e instanceof ErroDominio && e.code === "COMPRAS_SEM_DOCUMENTO")
      throw new ErroDominio("Os cadastros da empresa ainda não existem no servidor: abra o site uma vez antes.", 409, "COMPRAS_SEM_DOCUMENTO");
    throw e;
  }
  return obterSalarioMinimo(perfil);
}

/** Cria (id nulo) ou edita um valor, com as conferências de antes. */
export async function salvarSalarioMinimo(perfil: PerfilSessao, id: string | null, envio: SalarioMinimoEnvio) {
  exigirGravar(perfil);
  return mudarLista(perfil, (lista, agora) => {
    const novo = { id: id ?? novoIdMovimento("sm"), valorCentavos: envio.valorCentavos, inicio: envio.inicio, fim: envio.fim, ano: envio.ano };
    // O ano é obrigatório no cadastro (como na tela de antes); a regra do shared aceita sem ano só para o valor antigo continuar abrindo.
    if (novo.ano == null) throw new ErroDominio("Informe o ano de referência com quatro números.", 400, "SALARIO_MINIMO_INVALIDO");
    const msg = SM.validar(novo, lista);
    if (msg) throw new ErroDominio(msg, 400, "SALARIO_MINIMO_INVALIDO");
    if (!id) return [...lista, { ...novo, criadoEm: agora }];
    const i = lista.findIndex((x) => x.id === id);
    if (i < 0) throw naoAchou();
    lista[i] = { ...lista[i]!, ...novo, atualizadoEm: agora };
    return lista;
  });
}

/** Excluir apaga o valor (como antes): contratos já gravados não mudam. */
export async function excluirSalarioMinimo(perfil: PerfilSessao, id: string) {
  exigirGravar(perfil);
  return mudarLista(perfil, (lista) => {
    if (!lista.some((x) => x.id === id)) throw naoAchou();
    return lista.filter((x) => x.id !== id);
  });
}
