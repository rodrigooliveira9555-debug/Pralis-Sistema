import { randomUUID } from "node:crypto";
import { diaNegocio, type PerfilSessao, Uniformes as U } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { tem } from "../auth/permissoes.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { conflito, ErroDominio, proibido } from "../erros.ts";
import { exigirEditar } from "./colaboradores.service.ts";
import { postoDaPessoa } from "./vaga.repository.ts";
import { conferirMaximo, conferirQuemRecebe } from "./uniformes-cargo.service.ts";
import { itensDaDevolucao } from "./uniformes-devolucao.service.ts";
import { cargosCadastrados, nomesDosCargos } from "./postos.service.ts";
import * as repo from "./uniformes.repository.ts";

// Uniformes no servidor (DP bloco 07a, 0041). Ler é de quem vê pessoas (os checklists e a ficha mostram o que a pessoa tem); gravar é
// de quem edita pessoas; a transferência do aparelho é só do administrador. Cada gravação confere o saldo com as regras da tela
// (shared/src/dp/uniformes-saldo.ts) dentro da trava da empresa e fica na auditoria.

const S = U.Saldo;
const podeVer = (perfil: PerfilSessao) =>
  perfil.papel === "administrador" || tem(perfil, "pessoas_visualizar") || tem(perfil, "pessoas_editar");
const podeEditar = (perfil: PerfilSessao) => perfil.papel === "administrador" || tem(perfil, "pessoas_editar");
function exigirVer(perfil: PerfilSessao) {
  if (!podeVer(perfil)) throw proibido("Uniformes são de quem vê pessoas.", "UNIFORMES_SEM_ACESSO");
}
const mudouAntes = (oQue: string) => conflito(`Outro aparelho mudou ${oQue} agora. Feche e abra de novo antes de gravar.`, "UNIFORMES_VERSAO");
const naoEncontrado = (oQue: string) => new ErroDominio(`${oQue} não encontrado. Recarregue a tela.`, 404, "UNIFORMES_NAO_ENCONTRADO");
const saldo = (erros: U.Saldo.Erro[]) => conflito(erros.map((e) => e.message).join(" "), "UNIFORMES_SALDO");

// ---------- Resposta ----------
function resposta(t: repo.Tudo, perfil: PerfilSessao): U.UniformesResposta {
  return {
    hoje: diaNegocio(new Date()),
    podeEditar: podeEditar(perfil),
    podeAutorizarExcecao: perfil.papel === "administrador",
    pecas: t.pecas.map((p) => ({
      pecaId: p.pecaId,
      estoqueInicial: p.estoqueInicial,
      custoCentavos: p.custoCentavos,
      vendaCentavos: p.vendaCentavos,
      caNumero: p.caNumero,
      caValidade: p.caValidade,
      estoqueMinimo: p.estoqueMinimo,
      versao: p.versao
    })),
    cargos: t.cargos.map((c) => ({ cargoChave: c.cargoChave, cargoNome: c.cargoNome, itens: c.itens, versao: c.versao })),
    postos: t.postos.map((v) => ({ postoId: v.postoId, cargoChave: v.cargoChave, itens: v.itens, versao: v.versao })),
    movimentos: t.movimentos.map((m) => ({
      id: m.id,
      tipo: m.tipo as U.Tipo,
      data: m.data,
      colaboradorId: m.colaboradorId,
      colaboradorNome: m.colaboradorNome,
      cargoNome: m.cargoNome,
      devolucaoDe: m.devolucaoDe,
      situacao: m.situacao as U.Situacao,
      excecaoMotivo: m.excecaoMotivo,
      termoAssinadoEm: m.termoAssinadoEm,
      versao: m.versao,
      criadoEm: m.criadoEm.toISOString(),
      atualizadoEm: m.atualizadoEm.toISOString(),
      itens: m.itens.map((i) => ({
        pecaId: i.pecaId,
        quantidade: i.quantidade,
        valorUnitarioCentavos: i.valorUnitarioCentavos,
        estado: i.estado ?? null,
        destino: i.destino ?? null,
        motivo: i.motivo ?? null,
        percentualSugerido: i.percentualSugerido ?? null,
        valorSugeridoCentavos: i.valorSugeridoCentavos ?? null,
        contestacao: i.contestacao ?? null
      }))
    })),
    compras: t.compras.map((c) => ({
      id: c.id,
      data: c.data,
      fornecedorId: c.fornecedorId,
      fornecedorNome: c.fornecedorNome,
      whatsapp: c.whatsapp,
      situacao: c.situacao as U.Situacao,
      versao: c.versao,
      criadoEm: c.criadoEm.toISOString(),
      atualizadoEm: c.atualizadoEm.toISOString(),
      itens: c.itens
    }))
  };
}

export async function listar(perfil: PerfilSessao) {
  exigirVer(perfil);
  return resposta(await repo.tudo(banco, perfil.empresa.id), perfil);
}

// ---------- Conversão para o formato das regras (o mesmo da tela) ----------
const maiusculo = (v: string) => v.toUpperCase();
const movimentoTela = (m: { id: string; data: string; colaboradorId: string | null; tipo: string; situacao: string; devolucaoDe: string | null; itens: repo.ItemMovimento[] }): U.Saldo.Movimento => ({
  id: m.id,
  date: m.data,
  // Lançamento antigo sem pessoa no servidor: cada um conta como uma pessoa à parte (nunca se mistura com outro).
  collaboratorId: m.colaboradorId ?? "sem-pessoa:" + m.id,
  type: maiusculo(m.tipo),
  status: maiusculo(m.situacao),
  returnOf: m.devolucaoDe,
  items: m.itens.map((i) => ({
    uniformId: i.pecaId,
    quantity: i.quantidade,
    unitPrice: i.valorUnitarioCentavos,
    returnOf: m.devolucaoDe,
    estado: i.estado ?? null,
    destino: i.destino ?? null,
    motivo: i.motivo ?? null,
    contestacao: i.contestacao ?? null
  }))
});
function estadoTela(t: repo.Tudo): Pick<U.Saldo.Estado, "movements" | "purchases" | "stock"> {
  return {
    movements: t.movimentos.map(movimentoTela),
    purchases: t.compras.map((c) => ({
      id: c.id,
      status: maiusculo(c.situacao),
      items: c.itens.map((i) => ({ uniformId: i.pecaId, quantity: i.quantidade, unitPrice: i.valorUnitarioCentavos }))
    })),
    stock: Object.fromEntries(t.pecas.map((p) => [p.pecaId, { initial: p.estoqueInicial }]))
  };
}
function lerTipos(bruto: string | null): { id?: unknown; name?: unknown }[] | null {
  try {
    const doc = JSON.parse(bruto ?? "null") as { tipos?: unknown } | null;
    return Array.isArray(doc?.tipos) ? (doc.tipos as { id?: unknown; name?: unknown }[]) : null;
  } catch {
    return null; // cadastro ilegível: vale o catálogo base
  }
}
// Todas as peças do cadastro (DES - Tipos de Uniforme; antes do primeiro salvamento, o catálogo base) e as que aparecem em algum
// lugar (mais as do envio), com o nome do cadastro. O nome junta os tamanhos da mesma peça na trava do máximo do cargo (07b).
async function pecasConhecidas(tx: TransacaoBanco, empresaId: string, t: repo.Tudo, extras: string[] = []): Promise<U.Saldo.Peca[]> {
  const nomes = new Map<string, string>();
  const tipos = lerTipos(await repo.documentoDeTipos(tx, empresaId));
  if (tipos) {
    for (const x of tipos) if (typeof x.id === "string" && typeof x.name === "string") nomes.set(x.id, x.name);
  } else for (const p of U.Cargo.pecasDoCatalogoBase()) nomes.set(p.id, p.name);
  const ids = new Set([
    ...nomes.keys(),
    ...extras,
    ...t.pecas.map((p) => p.pecaId),
    ...t.movimentos.flatMap((m) => m.itens.map((i) => i.pecaId)),
    ...t.compras.flatMap((c) => c.itens.map((i) => i.pecaId))
  ]);
  return [...ids].map((id) => ({ id, name: nomes.get(id) ?? "a peça " + id }));
}

// ---------- Lançamentos ----------
async function dadosDaPessoa(tx: TransacaoBanco, empresaId: string, colaboradorId: string) {
  const nome = await repo.nomeDoColaborador(tx, empresaId, colaboradorId);
  if (!nome) throw new ErroDominio("Colaborador não encontrado. Recarregue a tela.", 404, "COLABORADOR_NAO_ENCONTRADO");
  const posto = await postoDaPessoa(tx, empresaId, colaboradorId);
  const chave = posto?.cargoId ?? null;
  const cargoNome = chave ? ((await nomesDosCargos(empresaId)).get(chave) ?? null) : null;
  return { colaboradorNome: nome, cargoNome, cargoChave: chave, postoId: posto?.postoId ?? null };
}
// Só peça, quantidade e valor: os campos da devolução (07c) chegam do banco como null e não contam para o termo da entrega.
const chaveDosItens = (itens: repo.ItemMovimento[]) =>
  JSON.stringify(itens.map((i) => [i.pecaId, i.quantidade, i.valorUnitarioCentavos ?? null]).sort((x, y) => String(x[0]).localeCompare(String(y[0]))));
const mesmosItens = (a: repo.ItemMovimento[], b: repo.ItemMovimento[]) => chaveDosItens(a) === chaveDosItens(b);
const resumoMovimento = (m: { tipo: string; data: string; colaboradorNome: string; devolucaoDe: string | null; excecaoMotivo?: string | null; itens: repo.ItemMovimento[] }) => ({
  tipo: m.tipo,
  data: m.data,
  colaboradorNome: m.colaboradorNome,
  devolucaoDe: m.devolucaoDe,
  ...(m.excecaoMotivo ? { excecaoMotivo: m.excecaoMotivo } : {}),
  itens: m.itens
});

export async function gravarMovimento(perfil: PerfilSessao, id: string | null, corpo: unknown): Promise<U.GravacaoResposta> {
  exigirEditar(perfil);
  const envio = U.movimentoSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  const gravadoId = id ?? randomUUID();
  await banco.transaction(async (tx) => {
    await repo.travar(tx, empresaId);
    const t = await repo.tudo(tx, empresaId);
    const antes = id ? t.movimentos.find((m) => m.id === id) : null;
    if (id && !antes) throw naoEncontrado("Lançamento");
    if (antes?.situacao === "cancelado") throw conflito("Lançamento cancelado não se corrige. Faça um novo lançamento.", "UNIFORMES_CANCELADO");
    if ((antes?.versao ?? null) !== envio.versao) throw mudouAntes("este lançamento");
    const { cargoChave, postoId, ...pessoa } = await dadosDaPessoa(tx, empresaId, envio.colaboradorId);
    if (!id) await conferirQuemRecebe(tx, empresaId, envio.colaboradorId);
    const itens: repo.ItemMovimento[] =
      envio.tipo === "devolvido"
        ? await itensDaDevolucao(empresaId, envio.data, envio.itens, t, antes ?? null)
        : envio.itens.map((i) => ({ pecaId: i.pecaId, quantidade: i.quantidade, valorUnitarioCentavos: i.valorUnitarioCentavos }));
    const novo = { id: gravadoId, data: envio.data, colaboradorId: envio.colaboradorId, tipo: envio.tipo, situacao: antes ? "corrigido" : "ativo", devolucaoDe: envio.devolucaoDe, itens };
    const estado = estadoTela(t);
    const pecas = await pecasConhecidas(tx, empresaId, t, itens.map((i) => i.pecaId));
    const erros = S.validateMovement(movimentoTela(novo), estado, pecas);
    if (erros.length) throw saldo(erros);
    const excecao = conferirMaximo(perfil, t, { chave: cargoChave, nome: pessoa.cargoNome, postoId }, movimentoTela(novo), estado.movements, pecas, envio.excecaoMotivo,
      antes ? { tela: movimentoTela(antes), excecaoMotivo: antes.excecaoMotivo, excecaoPor: antes.excecaoPor } : null);
    // O termo assinado vale para as peças que estavam no lançamento: corrigir as peças pede termo novo.
    const termoAssinadoEm = antes && antes.tipo === envio.tipo && mesmosItens(antes.itens, itens) ? antes.termoAssinadoEm : null;
    const campos = { tipo: envio.tipo, data: envio.data, colaboradorId: envio.colaboradorId, devolucaoDe: envio.devolucaoDe, ...pessoa, ...excecao, termoAssinadoEm };
    if (antes) {
      if (!(await repo.corrigirMovimento(tx, empresaId, gravadoId, antes.versao, campos, itens))) throw mudouAntes("este lançamento");
    } else await repo.inserirMovimento(tx, empresaId, gravadoId, campos, perfil.usuarioId, itens);
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "uniforme_movimento",
      entidadeId: gravadoId,
      acao: antes ? "alterou" : "criou",
      antes: antes ? resumoMovimento(antes) : null,
      depois: resumoMovimento({ ...campos, itens })
    });
  });
  return { ...(await listar(perfil)), id: gravadoId };
}

// Termo de responsabilidade da entrega assinado (bloco 07b): a data vai de o dia da entrega até hoje; null desfaz.
export async function marcarTermo(perfil: PerfilSessao, id: string, corpo: unknown): Promise<U.GravacaoResposta> {
  exigirEditar(perfil);
  const { data, versao } = U.termoSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    await repo.travar(tx, empresaId);
    const t = await repo.tudo(tx, empresaId);
    const antes = t.movimentos.find((m) => m.id === id);
    if (!antes) throw naoEncontrado("Lançamento");
    if (antes.tipo !== "entregue") throw conflito("Termo de responsabilidade é só da entrega.", "UNIFORMES_TERMO");
    if (antes.situacao === "cancelado") throw conflito("Lançamento cancelado não tem termo.", "UNIFORMES_CANCELADO");
    if (antes.versao !== versao) throw mudouAntes("este lançamento");
    if (data && (data < antes.data || data > diaNegocio(new Date())))
      throw conflito("A data do termo vai do dia da entrega até hoje.", "UNIFORMES_TERMO");
    if (!(await repo.marcarTermo(tx, empresaId, id, versao, data))) throw mudouAntes("este lançamento");
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "uniforme_movimento",
      entidadeId: id,
      acao: "alterou",
      motivo: data ? "Termo de responsabilidade assinado" : "Marcação do termo desfeita",
      antes: { termoAssinadoEm: antes.termoAssinadoEm },
      depois: { termoAssinadoEm: data }
    });
  });
  return { ...(await listar(perfil)), id };
}

export async function cancelarMovimento(perfil: PerfilSessao, id: string, corpo: unknown): Promise<U.GravacaoResposta> {
  exigirEditar(perfil);
  const { versao } = U.cancelarSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    await repo.travar(tx, empresaId);
    const t = await repo.tudo(tx, empresaId);
    const antes = t.movimentos.find((m) => m.id === id);
    if (!antes) throw naoEncontrado("Lançamento");
    if (antes.situacao === "cancelado") return;
    if (antes.versao !== versao) throw mudouAntes("este lançamento");
    const estado = estadoTela(t);
    estado.movements = estado.movements.map((m) => (m.id === id ? { ...m, status: "CANCELADO" } : m));
    const erros = S.integrity(estado, await pecasConhecidas(tx, empresaId, t));
    if (erros.length) throw saldo(erros);
    if (!(await repo.cancelarMovimento(tx, empresaId, id, versao))) throw mudouAntes("este lançamento");
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "uniforme_movimento",
      entidadeId: id,
      acao: "desativou",
      motivo: "Lançamento cancelado",
      antes: { situacao: antes.situacao },
      depois: { situacao: "cancelado" }
    });
  });
  return { ...(await listar(perfil)), id };
}

// ---------- Compras ----------
const resumoCompra = (c: { data: string; fornecedorNome: string | null; itens: repo.ItemCompra[] }) => ({
  data: c.data,
  fornecedorNome: c.fornecedorNome,
  itens: c.itens
});

export async function gravarCompra(perfil: PerfilSessao, id: string | null, corpo: unknown): Promise<U.GravacaoResposta> {
  exigirEditar(perfil);
  const envio = U.compraSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  const gravadoId = id ?? randomUUID();
  await banco.transaction(async (tx) => {
    await repo.travar(tx, empresaId);
    const t = await repo.tudo(tx, empresaId);
    const antes = id ? t.compras.find((c) => c.id === id) : null;
    if (id && !antes) throw naoEncontrado("Compra");
    if (antes?.situacao === "cancelado") throw conflito("Compra cancelada não se corrige. Registre uma nova compra.", "UNIFORMES_CANCELADO");
    if ((antes?.versao ?? null) !== envio.versao) throw mudouAntes("esta compra");
    const itens = envio.itens.map((i) => ({ pecaId: i.pecaId, quantidade: i.quantidade, valorUnitarioCentavos: i.valorUnitarioCentavos }));
    const estado = estadoTela(t);
    const nova = { id: gravadoId, status: "ATIVO", items: itens.map((i) => ({ uniformId: i.pecaId, quantity: i.quantidade, unitPrice: i.valorUnitarioCentavos })) };
    estado.purchases = [...estado.purchases.filter((c) => c.id !== gravadoId), nova];
    // Diminuir uma compra não pode deixar negativo o que já saiu usando aquele estoque.
    const erros = S.integrity(estado, await pecasConhecidas(tx, empresaId, t, itens.map((i) => i.pecaId)));
    if (erros.length) throw conflito("Não é possível salvar: " + erros.map((e) => e.message).join(" ") + " Já houve saídas usando este estoque.", "UNIFORMES_SALDO");
    const campos = { data: envio.data, fornecedorId: envio.fornecedorId, fornecedorNome: envio.fornecedorNome || null, whatsapp: envio.whatsapp };
    if (antes) {
      if (!(await repo.corrigirCompra(tx, empresaId, gravadoId, antes.versao, campos, itens))) throw mudouAntes("esta compra");
    } else await repo.inserirCompra(tx, empresaId, gravadoId, campos, perfil.usuarioId, itens);
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "uniforme_compra",
      entidadeId: gravadoId,
      acao: antes ? "alterou" : "criou",
      antes: antes ? resumoCompra(antes) : null,
      depois: resumoCompra({ ...campos, itens })
    });
  });
  return { ...(await listar(perfil)), id: gravadoId };
}

export async function cancelarCompra(perfil: PerfilSessao, id: string, corpo: unknown): Promise<U.GravacaoResposta> {
  exigirEditar(perfil);
  const { versao } = U.cancelarSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    await repo.travar(tx, empresaId);
    const t = await repo.tudo(tx, empresaId);
    const antes = t.compras.find((c) => c.id === id);
    if (!antes) throw naoEncontrado("Compra");
    if (antes.situacao === "cancelado") return;
    if (antes.versao !== versao) throw mudouAntes("esta compra");
    const estado = estadoTela(t);
    estado.purchases = estado.purchases.map((c) => (c.id === id ? { ...c, status: "CANCELADO" } : c));
    const erros = S.integrity(estado, await pecasConhecidas(tx, empresaId, t));
    if (erros.length) throw conflito("Não é possível cancelar: " + erros.map((e) => e.message).join(" ") + " Já houve saídas usando este estoque.", "UNIFORMES_SALDO");
    if (!(await repo.cancelarCompra(tx, empresaId, id, versao))) throw mudouAntes("esta compra");
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "uniforme_compra",
      entidadeId: id,
      acao: "desativou",
      motivo: "Compra cancelada",
      antes: { situacao: antes.situacao },
      depois: { situacao: "cancelado" }
    });
  });
  return { ...(await listar(perfil)), id };
}

// ---------- Peça: estoque inicial, custo e valor de venda ----------
export async function gravarPeca(perfil: PerfilSessao, pecaId: string, corpo: unknown): Promise<U.GravacaoResposta> {
  exigirEditar(perfil);
  if (!/^uni-\d{2,}$/.test(pecaId)) throw naoEncontrado("Uniforme");
  const envio = U.pecaSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    await repo.travar(tx, empresaId);
    const t = await repo.tudo(tx, empresaId);
    const antes = t.pecas.find((p) => p.pecaId === pecaId) ?? null;
    if ((antes?.versao ?? null) !== envio.versao) throw mudouAntes("esta peça");
    const estado = estadoTela(t);
    estado.stock = { ...estado.stock, [pecaId]: { initial: envio.estoqueInicial } };
    const erros = S.integrity(estado, await pecasConhecidas(tx, empresaId, t, [pecaId]));
    if (erros.length) throw saldo(erros);
    // CA (07d): ausente no envio (tela antiga em cache) mantém o gravado; null apaga.
    const campos = {
      estoqueInicial: envio.estoqueInicial,
      custoCentavos: envio.custoCentavos,
      vendaCentavos: envio.vendaCentavos,
      caNumero: envio.caNumero === undefined ? (antes?.caNumero ?? null) : envio.caNumero,
      caValidade: envio.caValidade === undefined ? (antes?.caValidade ?? null) : envio.caValidade,
      // Estoque mínimo (11/12/2026): ausente (tela antiga em cache) mantém o gravado; null apaga.
      estoqueMinimo: envio.estoqueMinimo === undefined ? (antes?.estoqueMinimo ?? null) : envio.estoqueMinimo,
      atualizadoPor: perfil.usuarioId
    };
    const ok = antes ? !!(await repo.atualizarPeca(tx, empresaId, pecaId, antes.versao, campos)) : await repo.inserirPeca(tx, empresaId, pecaId, campos);
    if (!ok) throw mudouAntes("esta peça");
    type Resumo = Pick<typeof campos, "estoqueInicial" | "custoCentavos" | "vendaCentavos" | "caNumero" | "caValidade" | "estoqueMinimo">;
    const resumo = (p: Resumo) => ({
      estoqueInicial: p.estoqueInicial,
      custoCentavos: p.custoCentavos,
      vendaCentavos: p.vendaCentavos,
      caNumero: p.caNumero,
      caValidade: p.caValidade,
      estoqueMinimo: p.estoqueMinimo
    });
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "uniforme_peca",
      entidadeId: pecaId,
      acao: antes ? "alterou" : "criou",
      antes: antes ? resumo(antes) : null,
      depois: resumo(campos)
    });
  });
  return listar(perfil);
}

// ---------- Vínculo cargo × peça ("batalha naval"): a tela manda os cargos que mudaram, cada um com a sua versão ----------
export async function gravarCargos(perfil: PerfilSessao, corpo: unknown): Promise<U.GravacaoResposta> {
  exigirEditar(perfil);
  const envio = U.cargosSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  const [cadastrados, proprios] = await Promise.all([nomesDosCargos(empresaId), cargosCadastrados(empresaId)]);
  const nomeDoCargo = (chave: string) => cadastrados.get(chave) ?? U.nomeDaChaveDeUniforme(chave, proprios);
  await banco.transaction(async (tx) => {
    await repo.travar(tx, empresaId);
    const t = await repo.tudo(tx, empresaId);
    for (const c of envio.cargos) {
      const antes = t.cargos.find((x) => x.cargoChave === c.cargoChave) ?? null;
      // Cargo que saiu do cadastro mas já tinha vínculo continua editável ("cargo preservado").
      if (!antes && !nomeDoCargo(c.cargoChave)) throw naoEncontrado("Cargo " + c.cargoNome);
      if ((antes?.versao ?? null) !== c.versao) throw mudouAntes("o vínculo de uniformes do cargo " + c.cargoNome);
      const nome = nomeDoCargo(c.cargoChave) ?? antes?.cargoNome ?? c.cargoNome;
      const ok = antes
        ? await repo.atualizarCargo(tx, empresaId, c.cargoChave, antes.versao, nome, perfil.usuarioId, c.itens)
        : await repo.inserirCargo(tx, empresaId, c.cargoChave, nome, perfil.usuarioId, c.itens);
      if (!ok) throw mudouAntes("o vínculo de uniformes do cargo " + c.cargoNome);
      await registrarAuditoria(tx, {
        empresaId,
        atorId: perfil.usuarioId,
        entidade: "uniforme_cargo",
        entidadeId: c.cargoChave,
        acao: antes ? "alterou" : "criou",
        antes: antes ? { itens: antes.itens } : null,
        depois: { itens: c.itens }
      });
    }
  });
  return listar(perfil);
}
