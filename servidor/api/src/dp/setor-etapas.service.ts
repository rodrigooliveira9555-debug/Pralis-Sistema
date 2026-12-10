import { SetorEtapas as S, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { tem } from "../auth/permissoes.ts";
import { banco } from "../banco/conexao.ts";
import { ErroDominio, proibido } from "../erros.ts";
import * as repo from "./setor-etapas.repository.ts";

// Etapas do setor (DP bloco 14a, 0059): a matriz setor × 11 etapas do ciclo do produto, aberta pelo DES - Área / Setor / Local. Vê quem vê ou edita pessoas;
// marca quem edita pessoas (como na Ficha de Cargos). As atividades são só sugestão, calculadas na hora com os produtos e bens do setor
// e dos lugares abaixo dele; nada é gravado em ficha.

// Quem edita pessoas também vê (como em Colaboradores e Uniformes): as permissões são chaves independentes.
// As mesmas regras valem para a rotina do setor (rotina-setor.service.ts), que nasce da ficha do cargo.
export const podeVer = (perfil: PerfilSessao) =>
  perfil.papel === "administrador" || tem(perfil, "pessoas_visualizar") || tem(perfil, "pessoas_editar");
export const podeEditar = (perfil: PerfilSessao) => perfil.papel === "administrador" || tem(perfil, "pessoas_editar");

function exigirVer(perfil: PerfilSessao) {
  if (!podeVer(perfil)) throw proibido("Você não tem acesso às etapas do setor.", "DP_SETOR_ETAPAS_SEM_ACESSO");
}

export async function listar(perfil: PerfilSessao): Promise<S.MatrizEtapasResposta> {
  exigirVer(perfil);
  // Só lugares que ainda estão na Estrutura (a tabela não tem FK para a projeção refeita): a marcação de um lugar que saiu fica guardada.
  const [lugares, marcadas] = await Promise.all([repo.locaisDaEmpresa(perfil.empresa.id), repo.etapasDaEmpresa(perfil.empresa.id)]);
  const existe = new Set(lugares.map((l) => l.id));
  const por = new Map<string, number[]>();
  for (const l of marcadas) if (existe.has(l.localId)) por.set(l.localId, [...(por.get(l.localId) ?? []), l.etapa]);
  return { podeEditar: podeEditar(perfil), setores: [...por].map(([localId, etapas]) => ({ localId, etapas })) };
}

// O lugar e tudo abaixo dele (a projeção "locais" da Estrutura).
async function lugarEAbaixo(empresaId: string, localId: string) {
  const todos = await repo.locaisDaEmpresa(empresaId);
  const lugar = todos.find((l) => l.id === localId);
  if (!lugar) throw new ErroDominio("Este lugar não está na Estrutura.", 404, "DP_SETOR_NAO_ENCONTRADO");
  const ids = new Set([localId]);
  for (let cresceu = true; cresceu; ) {
    cresceu = false;
    for (const l of todos) {
      if (l.paiId && ids.has(l.paiId) && !ids.has(l.id)) {
        ids.add(l.id);
        cresceu = true;
      }
    }
  }
  return { nome: lugar.nome, ids: [...ids] };
}

export async function doSetor(perfil: PerfilSessao, localId: string): Promise<S.SetorEtapasResposta> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  const { nome, ids } = await lugarEAbaixo(empresaId, localId);
  const [etapas, transformar, bens] = await Promise.all([
    repo.etapasDoSetor(banco, empresaId, localId),
    repo.produtosParaTransformar(empresaId, ids),
    repo.produtosDosBens(empresaId, ids)
  ]);
  // Pelo id do bem: dois "Balcão" em lugares diferentes são duas linhas.
  const venda = new Map<string, { bem: string; produtos: string[] }>();
  for (const b of bens) {
    const v = venda.get(b.bemId) ?? { bem: b.bem, produtos: [] };
    v.produtos.push(b.produto);
    venda.set(b.bemId, v);
  }
  return {
    localId,
    nome,
    etapas,
    podeEditar: podeEditar(perfil),
    produtos: { transformar, venda: [...venda.values()] }
  };
}

export async function gravar(perfil: PerfilSessao, localId: string, envio: readonly number[]) {
  exigirVer(perfil);
  if (!podeEditar(perfil)) throw proibido("Marcar as etapas do setor é de quem edita pessoas.", "DP_SETOR_ETAPAS_SEM_ACESSO");
  const empresaId = perfil.empresa.id;
  await lugarEAbaixo(empresaId, localId);
  const novas = S.normalizarEtapas(envio);
  await banco.transaction(async (tx) => {
    await repo.travarSetor(tx, empresaId, localId); // dois PUT ao mesmo tempo: o segundo espera e lê o "antes" já gravado
    const antes = await repo.etapasDoSetor(tx, empresaId, localId);
    await repo.desmarcar(tx, empresaId, localId, antes.filter((e) => !novas.includes(e)));
    await repo.marcar(tx, empresaId, localId, novas.filter((e) => !antes.includes(e)), perfil.usuarioId);
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "dp_setor_etapas",
      entidadeId: localId,
      acao: "alterou",
      antes: { etapas: antes.join(",") },
      depois: { etapas: novas.join(",") }
    });
  });
  return doSetor(perfil, localId);
}
