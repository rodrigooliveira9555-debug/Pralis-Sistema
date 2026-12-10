import { randomUUID } from "node:crypto";
import { AvaliacaoSetor as A, diaNegocio, Lugares, type PatrimonioDominio, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco } from "../banco/conexao.ts";
import { conflito, ErroDominio, proibido } from "../erros.ts";
import { exigirGravar as exigirGravarPatrimonio } from "../patrimonio/patrimonio.service.ts";
import { podeEditar, podeVer } from "./colaboradores.service.ts";
import * as repo from "./avaliacao-setor.repository.ts";

// Avaliação do setor (DP bloco 14c, 14.6 e 14.7; 0064). Avalia quem vê ou edita pessoas; confirma ou descarta quem edita pessoas
// (o DP ou o gerente, decisão D2 do Marco em 10/12/2026: "nada sai sozinho"). Confirmar um bem parcial ou parado abre a manutenção
// corretiva "agendada" no próprio bem do Patrimônio, com o prazo escolhido como data (a lista do Patrimônio avisa a manutenção
// agendada próxima ou vencida: servidor/telas/src/paginas/Patrimonios.tsx, avisoManutencao); bem
// faltando vira aquisição com prazo; insumo só se confirma depois que o pedido urgente foi enviado em Compras (a tela manda a
// referência da rodada). A situação do bem (ativo, em manutenção) não muda sozinha: continua com quem cuida do Patrimônio.

const semAcesso = () => proibido("A avaliação do setor é de quem vê pessoas.", "AVALIACAO_SETOR_SEM_ACESSO");
const invalido = (erros: string[]) => new ErroDominio(erros.join(" "), 400, "AVALIACAO_SETOR_INVALIDA");
const naoEncontrada = () => new ErroDominio("Pendência não encontrada. Recarregue a lista.", 404, "AVALIACAO_SETOR_NAO_ENCONTRADA");
const jaDecidida = () => conflito("Outra pessoa já decidiu esta pendência. Recarregue a lista.", "AVALIACAO_SETOR_JA_DECIDIDA");
const hoje = () => diaNegocio(new Date());

function exigirVer(perfil: PerfilSessao) {
  if (!podeVer(perfil)) throw semAcesso();
}
function exigirDecidir(perfil: PerfilSessao) {
  exigirVer(perfil);
  if (!podeEditar(perfil)) throw proibido("Confirmar ou descartar pendências é do DP ou do gerente (quem edita pessoas).", "AVALIACAO_SETOR_SEM_ACESSO");
}

/** O lugar e todos os de baixo, pela projeção "locais" da Estrutura. */
function lugarEAbaixo(todos: A.Lugar[], localId: string) {
  const lugar = todos.find((l) => l.id === localId);
  const ids = Lugares.idsAbaixo(todos, localId);
  if (!lugar || !ids) throw new ErroDominio("Este setor não está na Estrutura.", 404, "AVALIACAO_SETOR_LUGAR");
  return { lugar, ids };
}

const lista = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);

export async function ler(perfil: PerfilSessao): Promise<A.AvaliacaoSetorResposta> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  const decide = podeEditar(perfil);
  const [lugares, insumos, linhas] = await Promise.all([repo.lugares(empresaId), repo.insumos(banco, empresaId), decide ? repo.pendencias(empresaId) : []]);
  const nomes = new Map(lugares.map((l) => [l.id, l.nome]));
  const comManutencao = [...new Set(linhas.filter((l) => l.i.manutencaoId && l.i.bemId).map((l) => l.i.bemId!))];
  const manutencoes = new Map<string, string>();
  for (const b of await repo.manutencoesDosBens(empresaId, comManutencao))
    for (const m of lista(b.manutencoes)) if (typeof m["id"] === "string") manutencoes.set(b.id + "|" + m["id"], String(m["situacao"] ?? ""));
  return {
    podeEditar: decide,
    hoje: hoje(),
    lugares,
    insumos,
    pendencias: linhas.map(({ i, localId, avaliadoEm, avaliadoPor, decididoPor }) => ({
      id: i.id,
      avaliacaoId: i.avaliacaoId,
      localId,
      setor: nomes.get(localId) ?? "Setor fora da Estrutura",
      avaliadoEm: avaliadoEm.toISOString(),
      avaliadoPor,
      tipo: i.tipo as "bem" | "insumo",
      bemId: i.bemId,
      produtoId: i.produtoId,
      nome: i.nome,
      estado: i.estado as A.Estado | null,
      motivo: i.motivo as A.Motivo | null,
      detalhe: i.detalhe,
      sugestao: i.sugestao,
      quantidade: i.quantidade == null ? null : Number(i.quantidade),
      situacao: i.situacao as A.Situacao,
      prazo: i.prazo,
      manutencaoId: i.manutencaoId,
      manutencaoSituacao: i.manutencaoId && i.bemId ? (manutencoes.get(i.bemId + "|" + i.manutencaoId) ?? "") : "",
      solicitacaoRef: i.solicitacaoRef,
      decididoPor,
      decididoEm: i.decididoEm?.toISOString() ?? null,
      motivoDescarte: i.motivoDescarte
    }))
  };
}

/** Os bens do setor (e dos lugares de baixo) para avaliar. */
export async function doSetor(perfil: PerfilSessao, localId: string): Promise<A.SetorParaAvaliar> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  const todos = await repo.lugares(empresaId);
  const { lugar, ids } = lugarEAbaixo(todos, localId);
  const nomes = new Map(todos.map((l) => [l.id, l.nome]));
  const bens = await repo.bensDosLugares(banco, empresaId, ids);
  return {
    localId,
    nome: lugar.nome,
    bens: bens.map((b) => ({ id: b.id, nome: b.nome, numero: b.numero, situacao: b.situacao, lugar: nomes.get(b.localId ?? "") ?? "" }))
  };
}

export async function avaliar(perfil: PerfilSessao, corpo: unknown): Promise<{ id: string; pendentes: number }> {
  exigirVer(perfil);
  const envio = A.avaliacaoEnvioSchema.parse(corpo);
  const erros = A.errosDaAvaliacao(envio);
  if (erros.length) throw invalido(erros);
  const empresaId = perfil.empresa.id;
  const { ids } = lugarEAbaixo(await repo.lugares(empresaId), envio.localId);
  const bemIds = envio.itens.flatMap((i) => (i.tipo === "bem" && i.bemId ? [i.bemId] : []));
  const produtoIds = envio.itens.flatMap((i) => (i.tipo === "insumo" ? [i.produtoId] : []));
  return banco.transaction(async (tx) => {
    // O nome gravado é o do cadastro (retrato), não o que a tela mandou.
    const bens = new Map((await repo.bensDosLugares(tx, empresaId, ids, bemIds)).map((b) => [b.id, b.nome]));
    const produtos = new Map((await repo.insumos(tx, empresaId, produtoIds)).map((p) => [p.id, p.nome]));
    if (bemIds.some((id) => !bens.has(id))) throw invalido(["Um dos bens saiu do setor ou do Patrimônio. Recarregue a lista."]);
    if (produtoIds.some((id) => !produtos.has(id))) throw invalido(["Um dos insumos não está mais liberado para compra. Recarregue a lista."]);
    const itens: repo.NovoItem[] = envio.itens.map((i) =>
      i.tipo === "bem"
        ? {
            tipo: "bem",
            bemId: i.bemId,
            nome: i.bemId ? bens.get(i.bemId)! : i.nome,
            estado: i.estado,
            motivo: i.motivo,
            detalhe: i.detalhe,
            sugestao: i.sugestao,
            situacao: A.situacaoInicial(i)
          }
        : { tipo: "insumo", produtoId: i.produtoId, nome: produtos.get(i.produtoId)!, quantidade: String(i.quantidade), detalhe: i.detalhe, situacao: "pendente" }
    );
    const id = await repo.inserir(tx, empresaId, { localId: envio.localId, observacao: envio.observacao, avaliadoPor: perfil.usuarioId }, itens);
    const pendentes = itens.filter((i) => i.situacao === "pendente").length;
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "dp_avaliacoes_setor",
      entidadeId: id,
      acao: "criou",
      depois: { localId: envio.localId, itens: itens.length, pendentes }
    });
    return { id, pendentes };
  });
}

export async function confirmar(perfil: PerfilSessao, itemId: string, corpo: unknown): Promise<A.AvaliacaoSetorResposta> {
  exigirDecidir(perfil);
  const envio = A.confirmacaoEnvioSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    const item = await repo.itemParaDecidir(tx, empresaId, itemId);
    if (!item) throw naoEncontrada();
    if (item.situacao !== "pendente") throw jaDecidida();
    const erro = A.erroDaConfirmacao(item, envio, hoje());
    if (erro) throw invalido([erro]);
    let manutencaoId: string | null = null;
    if (item.tipo === "bem" && A.abreManutencao(item.estado)) {
      exigirGravarPatrimonio(perfil);
      if (!envio.prazo) throw invalido(["Informe o prazo."]); // erroDaConfirmacao já exige; aqui só estreita o tipo
      const bem = item.bemId ? await repo.bemTravado(tx, empresaId, item.bemId) : null;
      // Baixado ou inativo depois da avaliação: não se agenda manutenção para um bem que já saiu.
      if (!bem || !["ativo", "manutencao"].includes(bem.situacao))
        throw new ErroDominio("O bem não está mais ativo no Patrimônio. Descarte a pendência.", 404, "AVALIACAO_SETOR_BEM");
      manutencaoId = "man-" + randomUUID();
      const dados = (bem.dados ?? {}) as Record<string, unknown>;
      const manutencao = {
        id: manutencaoId,
        data: envio.prazo,
        tipo: "corretiva",
        descricao: A.descricaoDaManutencao(item),
        responsavel: "",
        pecas: item.motivo === "falta_peca" ? item.detalhe : "",
        custo: null,
        documento: null,
        documentoId: "",
        proxima: "",
        situacao: "agendada"
      } satisfies PatrimonioDominio.Manutencao; // o mesmo formato que o Patrimônio grava (servidor/shared/src/patrimonio-dominio.ts)
      await repo.gravarDadosDoBem(tx, empresaId, bem.id, { ...dados, manutencoes: [...lista(dados["manutencoes"]), manutencao] }, perfil.usuarioId);
    }
    const prazo = item.tipo === "bem" ? envio.prazo : null;
    const solicitacaoRef = item.tipo === "insumo" ? envio.solicitacaoRef!.trim() : null;
    await repo.decidir(tx, empresaId, itemId, { situacao: "confirmada", prazo, manutencaoId, solicitacaoRef, decididoPor: perfil.usuarioId, motivoDescarte: "" });
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "dp_avaliacoes_setor_itens",
      entidadeId: itemId,
      acao: "alterou",
      antes: { situacao: "pendente" },
      depois: { situacao: "confirmada", prazo, manutencaoId, solicitacaoRef }
    });
  });
  return ler(perfil);
}

export async function descartar(perfil: PerfilSessao, itemId: string, corpo: unknown): Promise<A.AvaliacaoSetorResposta> {
  exigirDecidir(perfil);
  const envio = A.descarteEnvioSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    const item = await repo.itemParaDecidir(tx, empresaId, itemId);
    if (!item) throw naoEncontrada();
    if (item.situacao !== "pendente") throw jaDecidida();
    await repo.decidir(tx, empresaId, itemId, {
      situacao: "descartada",
      prazo: null,
      manutencaoId: null,
      solicitacaoRef: null,
      decididoPor: perfil.usuarioId,
      motivoDescarte: envio.motivo
    });
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "dp_avaliacoes_setor_itens",
      entidadeId: itemId,
      acao: "alterou",
      antes: { situacao: "pendente" },
      depois: { situacao: "descartada" },
      motivo: envio.motivo
    });
  });
  return ler(perfil);
}
