import { PERMISSAO_EDITAR_PRODUTOS, PERMISSAO_VER_PRODUTOS, Pgr as P, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { exigirPermissao } from "../auth/permissoes.ts";
import { banco } from "../banco/conexao.ts";
import { componenteDaLinha } from "../dp/pgr.service.ts";
import { componentesPorId } from "../dp/pgr.repository.ts";
import { conflito, ErroDominio } from "../erros.ts";
import * as repo from "./saneante.repository.ts";

// Produto de limpeza (saneante) no MER - Produtos (DP bloco 13, 0060; CONV L187–193, PLT §4.9.5; D3 do Marco em 09/12/2026: a chave
// "É produto de limpeza (saneante)" no produto). Mesma permissão do cadastro de produtos (Compras). Os componentes vêm do cadastro do
// PGR, pelo id. Faltar Anvisa, FDS ou componentes só gera aviso; a compra de produto com componente restrito só AVISA (CONV L1141).

const exigirVer = (perfil: PerfilSessao) => exigirPermissao(perfil, PERMISSAO_VER_PRODUTOS, "Você não tem acesso aos produtos (permissão de Compras).");
const exigirEditar = (perfil: PerfilSessao) =>
  exigirPermissao(perfil, PERMISSAO_EDITAR_PRODUTOS, "Você não pode cadastrar nem alterar produtos (permissão de Compras).");
const mudouAntes = () => conflito("Outro aparelho mudou o saneante deste produto agora. Feche e abra de novo antes de gravar.", "PRODUTO_SANEANTE_VERSAO");

export async function obter(perfil: PerfilSessao, produtoId: string): Promise<P.SaneanteResposta> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  if (!(await repo.produtoExiste(banco, empresaId, produtoId))) throw new ErroDominio("Produto não encontrado.", 404, "PRODUTO_NAO_ENCONTRADO");
  const [linha, usados] = await Promise.all([repo.saneante(banco, empresaId, produtoId), repo.composicao(banco, empresaId, produtoId)]);
  const componentes = await repo.componentesParaEscolher(banco, empresaId, usados);
  return {
    produtoId,
    saneante: linha
      ? { registroAnvisa: linha.registroAnvisa ?? "", fdsReferencia: linha.fdsReferencia ?? "", componentes: usados, versao: linha.versao }
      : null,
    componentes: componentes.map(componenteDaLinha)
  };
}

export async function gravar(perfil: PerfilSessao, produtoId: string, corpo: unknown): Promise<P.SaneanteResposta> {
  exigirEditar(perfil);
  const envio = P.saneanteSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    if (!(await repo.produtoExiste(tx, empresaId, produtoId))) throw new ErroDominio("Produto não encontrado.", 404, "PRODUTO_NAO_ENCONTRADO");
    const antes = await repo.saneante(tx, empresaId, produtoId, true);
    if ((antes?.versao ?? null) !== envio.versao) throw mudouAntes();
    const compAntes = antes ? await repo.composicao(tx, empresaId, produtoId) : [];
    const retrato = (s: { registroAnvisa: string | null; fdsReferencia: string | null } | null, c: string[]) =>
      s ? { saneante: true, registroAnvisa: s.registroAnvisa, fdsReferencia: s.fdsReferencia, componentes: [...c].sort().join(",") } : { saneante: false };

    if (!envio.saneante) {
      if (!antes) return;
      if (!(await repo.apagar(tx, empresaId, produtoId, antes.versao))) throw mudouAntes();
      await registrarAuditoria(tx, { empresaId, atorId: perfil.usuarioId, entidade: "produtos_saneante", entidadeId: produtoId, acao: "desativou", antes: retrato(antes, compAntes), depois: retrato(null, []) });
      return;
    }
    // Componente novo na composição: do cadastro do PGR e ativo (o que já estava pode ficar, mesmo desativado depois).
    const novos = envio.componentes.filter((c) => !compAntes.includes(c));
    const achados = await componentesPorId(tx, empresaId, novos);
    if (achados.length !== novos.length || achados.some((c) => !c.ativo)) {
      throw new ErroDominio("Componente inativo ou não encontrado no PGR. Recarregue a tela.", 422, "PRODUTO_SANEANTE_COMPONENTE_INVALIDO");
    }
    const campos = { registroAnvisa: envio.registroAnvisa || null, fdsReferencia: envio.fdsReferencia || null, atualizadoPor: perfil.usuarioId };
    if (antes) {
      if (!(await repo.atualizar(tx, empresaId, produtoId, antes.versao, campos))) throw mudouAntes();
    } else if (!(await repo.inserir(tx, empresaId, produtoId, campos))) throw mudouAntes();
    await repo.trocarComposicao(tx, empresaId, produtoId, compAntes, envio.componentes);
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "produtos_saneante",
      entidadeId: produtoId,
      acao: antes ? "alterou" : "criou",
      antes: antes ? retrato(antes, compAntes) : null,
      depois: retrato(campos, envio.componentes)
    });
  });
  return obter(perfil, produtoId);
}

// Alerta da compra: os produtos com componente restrito ativo. Quem vê produtos vê o alerta (MER - Pedido de Compra).
export async function alertasRestritos(perfil: PerfilSessao): Promise<P.AlertasRestritosResposta> {
  exigirVer(perfil);
  const por = new Map<string, P.AlertaRestrito>();
  for (const l of await repo.restritosPorProduto(perfil.empresa.id)) {
    const a = por.get(l.produtoId) ?? { produtoId: l.produtoId, componentes: [] };
    a.componentes.push({ nome: l.nome, motivo: l.motivo ?? "" });
    por.set(l.produtoId, a);
  }
  return { produtos: [...por.values()] };
}
