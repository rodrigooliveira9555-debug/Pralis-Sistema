import { eq } from "drizzle-orm";
import { patrimonioBens } from "@cicluz/db/schema";
import {
  ACAO_GERAL,
  Clientes,
  Fornecedores as F,

  podeGravarDocumento,
  podeLerDocumento,
  type CadastroFornecedorPublico,
  type FornecedorEnvio,
  type FuncaoEnvio,
  type ModeloEnvio,
  type PerfilSessao
} from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { cadastrosDosProdutos, lerDocumento } from "../compras/estoque.service.ts";
import { chavesDadosPessoais } from "../cripto/chaves.ts";
import { conflito, ErroDominio, proibido } from "../erros.ts";
import { empresasParaContrato, podeVerDadosPessoais } from "../empresa/empresa.service.ts";
import { documento } from "../fichas/producao-produto.repository.ts";
import { CHAVE_COMPRAS, gravarNoCompras, lerComprasTravado } from "../producao/compras-documento.ts";
import { obterSalarioMinimo } from "../salario-minimo/salario-minimo.service.ts";
import { gravarPessoais, lerPessoais, listarPessoais, marcarRemovido, subirVersao, usosForaDoCompras } from "./fornecedores.repository.ts";
import { chavesOuNada, completo, copiarDoDocumento, ENTIDADE, linhaCifrada, podeVerPessoais, precisaCopiar, registros, type Doc } from "./pessoais.ts";

// MER e DES - Fornecedores (migração para React, 22/12/2026; migration 0102). A parte aberta continua no documento do Compras; a pessoal, na
// tabela cifrada (pessoais.ts). Regras: servidor/shared/src/fornecedores.ts.
// Quem lê e quem grava: os mesmos de antes (podeLerDocumento / podeGravarDocumento do Compras). Quem vê os dados pessoais gravados: o
// administrador e quem ele liberou (fornecedores_dados_pessoais), como nos Clientes (P-71): quem cadastra digita, mas depois não vê.
const exigirLer = (perfil: PerfilSessao) => {
  if (!podeLerDocumento(perfil, CHAVE_COMPRAS)) throw proibido("Você não pode ver os fornecedores.", "FORNECEDORES_SEM_ACESSO");
};
const exigirGravar = (perfil: PerfilSessao) => {
  if (!podeGravarDocumento(perfil, CHAVE_COMPRAS)) throw proibido("Você não pode mudar os fornecedores.", "FORNECEDORES_SEM_ACESSO");
};
const naoAchou = () => new ErroDominio("Fornecedor não encontrado; atualize a tela.", 404, "FORNECEDOR_NAO_ENCONTRADO");
const invalido = (mensagem: string, detalhes?: { passo: string }) => new ErroDominio(mensagem, 400, "FORNECEDOR_INVALIDO", detalhes);
const semDocumento = (e: unknown) =>
  e instanceof ErroDominio && e.code === "COMPRAS_SEM_DOCUMENTO"
    ? new ErroDominio("Os cadastros da empresa ainda não existem no servidor: abra o site uma vez antes.", 409, "COMPRAS_SEM_DOCUMENTO")
    : e;
/** Uma mudança no Compras e na tabela, numa transação só. */
export async function transacao<T>(fazer: (tx: TransacaoBanco) => Promise<T>): Promise<T> {
  try {
    return await banco.transaction(fazer);
  } catch (e) {
    throw semDocumento(e);
  }
}
const listaDe = (doc: Doc | null, chave: string): Doc[] => (Array.isArray(doc?.[chave]) ? (doc[chave] as Doc[]) : []);
const TELA = { produto: "#/saidas-mercadorias/cadastros-geral/compras-fornecedores", servico: "#/saidas-despesas/cadastros-geral/despesas-fornecedores" };
/** Agenda (P-53): salvar o fornecedor conta para a tarefa ligada à tela, como contava na tela antiga. */
const contar = (perfil: PerfilSessao, f: { categorias: readonly string[] }) =>
  acaoFeita(perfil, ACAO_GERAL, 1, new Date(), TELA[F.categoriaDe({ categorias: [...f.categorias] }) || "produto"]).catch(() => undefined);

/* ---------- Leitura ---------- */
/** O documento, já com a cópia feita quando dá (há a chave e quem lê pode gravar). */
async function documentoCopiado(perfil: PerfilSessao): Promise<Doc | null> {
  const doc = await lerDocumento(perfil.empresa.id);
  const chaves = chavesOuNada();
  if (!precisaCopiar(doc) || !chaves || !podeGravarDocumento(perfil, CHAVE_COMPRAS)) return doc;
  await transacao((tx) => copiarDoDocumento(tx, perfil, chaves));
  return lerDocumento(perfil.empresa.id);
}
export async function listarFornecedores(perfil: PerfilSessao): Promise<F.FornecedoresResposta> {
  exigirLer(perfil);
  const doc = await documentoCopiado(perfil);
  const chaves = chavesOuNada();
  const linhas = new Map((await listarPessoais(banco, perfil.empresa.id)).map((l) => [l.id, l]));
  const ver = podeVerPessoais(perfil);
  const semChave = !chaves;
  return {
    fornecedores: F.ordenar(
      registros(doc).map((f) => {
        const linha = F.linhaDaLista(F.fornecedorDe(completo(chaves, f, linhas.get(String(f["id"])))), ver);
        // Sem a chave não dá para saber o que falta: os avisos ficam só no que o documento diz.
        return semChave && linhas.has(linha.id) ? { ...linha, completar: false, avisoWhatsapp: f["whatsappValido"] === false && linha.situacao === "ativo" ? ("Sem WhatsApp" as const) : ("" as const) } : linha;
      })
    ),
    podeEditar: podeGravarDocumento(perfil, CHAVE_COMPRAS),
    podeVerDadosPessoais: ver,
    semChave,
    copiaPendente: precisaCopiar(doc)
  };
}

export async function obterFornecedor(perfil: PerfilSessao, id: string): Promise<F.FornecedorResposta> {
  exigirLer(perfil);
  const doc = await documentoCopiado(perfil);
  const aberto = registros(doc).find((f) => f["id"] === id);
  if (!aberto) throw naoAchou();
  const linha = await lerPessoais(banco, perfil.empresa.id, id);
  const ver = podeVerPessoais(perfil);
  // Com dados cifrados e sem a chave, a ficha abriria com o CPF em branco: melhor o aviso claro (503).
  const inteiro = completo(linha && ver ? chavesDadosPessoais() : chavesOuNada(), aberto, linha);
  const ocultos = !ver && (Boolean(linha) || F.temDadoPessoal(aberto));
  if (ver && linha) await registrarAuditoria(banco, { empresaId: perfil.empresa.id, atorId: perfil.usuarioId, entidade: ENTIDADE, entidadeId: id, acao: "visualizou" });
  const vinculos = (status: string) => listaDe(doc, "catalogo").filter((v) => v["fornecedorId"] === id && v["status"] === status).map((v) => String(v["produtoId"]));
  const documentos = ver && Array.isArray(inteiro["documentos"]) ? (inteiro["documentos"] as Doc[]) : [];
  return {
    fornecedor: ver ? F.fornecedorDe(inteiro) : F.semPessoais(inteiro),
    versao: linha?.versao ?? 0,
    ocultos,
    podeEditar: podeGravarDocumento(perfil, CHAVE_COMPRAS),
    produtosVinculados: vinculos("aprovado"),
    produtosSugeridos: vinculos("pendente"),
    documentos: documentos
      .filter((x) => x?.["nome"] && typeof x["dados"] === "string" && x["dados"].startsWith("data:"))
      .map((x) => ({ nome: String(x["nome"]), tipo: String(x["tipo"] ?? ""), dados: String(x["dados"]) }))
  };
}

/** Os fornecedores com contrato para as Pastas de contratos: o registro inteiro para quem vê os dados pessoais; para os outros, só o aberto. */
export async function fornecedoresParaContrato(perfil: PerfilSessao): Promise<{ f: Doc; ocultos: boolean }[]> {
  const doc = await lerDocumento(perfil.empresa.id);
  const linhas = new Map((await listarPessoais(banco, perfil.empresa.id)).map((l) => [l.id, l]));
  if (!podeVerPessoais(perfil)) return registros(doc).map((f) => ({ f: F.separar(f).aberto, ocultos: linhas.has(String(f["id"])) || F.temDadoPessoal(f) }));
  const chaves = linhas.size ? chavesDadosPessoais() : null;
  return registros(doc).map((f) => ({ f: completo(chaves, f, linhas.get(String(f["id"]))), ocultos: false }));
}

/** O que o cadastro precisa das outras telas (listas de escolha). */
export async function apoioDoCadastro(perfil: PerfilSessao): Promise<F.ApoioFornecedor> {
  exigirLer(perfil);
  const empresaId = perfil.empresa.id;
  const doc = await lerDocumento(empresaId);
  const [hierarquia, produtos, bens, empresas, salario] = await Promise.all([
    documento(empresaId, "cicluz-financial-hierarchy-v1"),
    cadastrosDosProdutos(empresaId, doc),
    banco.select({ id: patrimonioBens.id, nome: patrimonioBens.nome, situacao: patrimonioBens.situacao, dados: patrimonioBens.dados }).from(patrimonioBens).where(eq(patrimonioBens.empresaId, empresaId)),
    // Sem a chave, o cadastro abre do mesmo jeito (só não grava).
    empresasParaContrato(perfil).catch(() => []),
    obterSalarioMinimo(perfil)
  ]);
  const t = (v: unknown) => (v == null ? "" : String(v));
  const nome = (a: { nome: string }, b: { nome: string }) => a.nome.localeCompare(b.nome, "pt-BR");
  return {
    funcoes: F.funcoesDe(doc).sort(nome),
    modelos: F.modelosDe(doc),
    mercadorias: F.gruposDaHierarquia(hierarquia, "mercadorias"),
    despesas: F.gruposDaHierarquia(hierarquia, "despesas"),
    patrimonios: F.gruposDaHierarquia(hierarquia, "retiradas"),
    produtos: produtos
      .map(({ cadastro: p }) => ({ id: t(p["id"]), nome: t(p["descricao"]), ativo: t(p["status"] || "ativo") === "ativo", grupoId: t(p["grupoId"]), subgrupoId: t(p["subgrupoId"]) }))
      .sort(nome),
    bens: bens
      .map((b) => ({ id: b.id, nome: b.nome, baixado: b.situacao === "baixado", grupoId: t((b.dados as Doc)?.["grupoId"]), subgrupoId: t((b.dados as Doc)?.["subgrupoId"]) }))
      .sort(nome),
    empresas,
    assinantesOcultos: !podeVerDadosPessoais(perfil),
    hierarquia,
    salario: salario.vigente ? { valorCentavos: salario.vigente.valorCentavos, inicio: salario.vigente.inicio, alerta: salario.alerta } : null
  };
}

/* ---------- Gravação ---------- */
const CHAVES_CONTRATO = new Set(Object.keys(Clientes.contratoClienteSchema.shape));
/** O que o cadastro não mostra e estava gravado no contrato continua lá. */
const contratoGuardado = (antes: unknown) => Object.fromEntries(Object.entries((antes ?? {}) as Doc).filter(([k]) => !CHAVES_CONTRATO.has(k)));

/** Cria (id nulo) ou edita um fornecedor, com as conferências de antes. */
export async function salvarFornecedor(perfil: PerfilSessao, id: string | null, envio: FornecedorEnvio): Promise<{ id: string }> {
  exigirGravar(perfil);
  const chaves = chavesDadosPessoais(); // sem a chave, 503 com o aviso claro: nada de CPF aberto no banco
  const ver = podeVerPessoais(perfil);
  const empresaId = perfil.empresa.id;
  // Os produtos escolhidos têm de existir (o vínculo é por id).
  const existentes = envio.novosProdutos.length ? new Set((await cadastrosDosProdutos(empresaId, await lerDocumento(empresaId))).map((p) => String(p.cadastro["id"]))) : new Set<string>();
  const idFinal = id ?? F.novoId("f");
  await transacao(async (tx) => {
    await copiarDoDocumento(tx, perfil, chaves);
    const doc = await lerComprasTravado(tx, empresaId);
    const aberto = id ? registros(doc).find((f) => f["id"] === id) : null;
    if (id && !aberto) throw naoAchou();
    const linha = id ? await lerPessoais(tx, empresaId, id) : null;
    if (id && (linha?.versao ?? 0) !== envio.versao)
      throw conflito("Este fornecedor foi alterado noutro aparelho enquanto você editava. Abra de novo e refaça a mudança.", "FORNECEDOR_MUDOU");
    const guardado = aberto ? completo(chaves, aberto, linha) : {};
    const antes = aberto ? F.fornecedorDe(guardado) : null;
    const { versao: _v, novosProdutos, ...dados } = envio;
    void _v;
    const enviado = F.fornecedorDe({ ...dados, id: idFinal, ramo: antes?.ramo ?? "" });
    const novo = F.paraGravar(antes && !ver ? F.manterPessoais(enviado, antes) : enviado);
    const regras = { fornecedores: registros(doc).map((f) => ({ id: String(f["id"]), nome: String(f["nome"] ?? "") })), funcoes: F.funcoesDe(doc) };
    const faltas = F.validarFornecedorEtapas(novo, regras);
    // Quem não vê os dados pessoais não é barrado pelo que já faltava neles.
    const jaFaltava = antes && !ver ? F.validarFornecedorEtapas(antes, regras) : [];
    const passo = faltas.findIndex((x, i) => x && x !== jaFaltava[i]);
    if (passo >= 0) throw invalido(faltas[passo]!, { passo: F.PASSOS[passo]! });
    const antigo = antes ? F.documentoAntigo(antes) : "";
    const agora = new Date().toISOString();
    const { aberto: paraODocumento, pessoais } = F.separar({
      ...guardado,
      ...novo,
      ...(antigo && antigo !== novo.documento ? { documentoAnterior: antigo } : {}),
      contrato: { ...contratoGuardado(guardado["contrato"]), ...novo.contrato },
      ...(aberto ? {} : { criadoEm: agora }),
      atualizadoEm: agora
    });
    await gravarNoCompras(tx, perfil, (d) => {
      const catalogo = listaDe(d, "catalogo").slice();
      if (F.categoriaDe(novo) === "produto")
        for (const produtoId of new Set(novosProdutos)) {
          if (!existentes.has(produtoId) || catalogo.some((v) => v["fornecedorId"] === idFinal && v["produtoId"] === produtoId && v["status"] !== "rejeitado")) continue;
          catalogo.push({ id: F.novoId("v"), fornecedorId: idFinal, produtoId, origem: "compras", status: "aprovado", precoOfertado: null, criadoEm: agora });
        }
      const lista = registros(d);
      return { doc: { ...d, catalogo, fornecedores: aberto ? lista.map((f) => (f["id"] === id ? paraODocumento : f)) : [...lista, paraODocumento] }, entraram: 1 };
    });
    await gravarPessoais(tx, linhaCifrada(chaves, perfil, idFinal, pessoais));
    // Quem mudou e o quê; dos dados pessoais, só os nomes dos campos.
    const mudou = Object.keys(pessoais).filter((k) => JSON.stringify(pessoais[k] ?? "") !== JSON.stringify(guardado[k] ?? ""));
    await registrarAuditoria(tx, {
      empresaId, atorId: perfil.usuarioId, entidade: ENTIDADE, entidadeId: idFinal, acao: aberto ? "alterou" : "criou",
      antes: aberto ? { ...aberto, atualizadoEm: null } : null,
      depois: { ...paraODocumento, atualizadoEm: null, ...(aberto && mudou.length ? { camposPessoaisAlterados: mudou } : {}) }
    });
  });
  await contar(perfil, envio);
  return { id: idFinal };
}

export async function mudarSituacao(perfil: PerfilSessao, id: string, situacao: "ativo" | "inativo"): Promise<F.FornecedoresResposta> {
  exigirGravar(perfil);
  await transacao(async (tx) => {
    let antes = "";
    await gravarNoCompras(tx, perfil, (d) => {
      const lista = registros(d);
      const f = lista.find((x) => x["id"] === id);
      if (!f) throw naoAchou();
      antes = String(f["situacao"] ?? "ativo");
      return { doc: { ...d, fornecedores: lista.map((x) => (x === f ? { ...x, situacao, atualizadoEm: new Date().toISOString() } : x)) }, entraram: antes === situacao ? 0 : 1 };
    });
    if (antes === situacao) return;
    await subirVersao(tx, perfil.empresa.id, id, perfil.usuarioId);
    await registrarAuditoria(tx, { empresaId: perfil.empresa.id, atorId: perfil.usuarioId, entidade: ENTIDADE, entidadeId: id, acao: situacao === "ativo" ? "reativou" : "desativou" });
  });
  return listarFornecedores(perfil);
}

/** A lixeira: sem uso, sai da lista (a linha cifrada fica guardada); com uso, nada muda e a resposta diz onde é usado (a tela oferece inativar).
 *  Antes, os dados pessoais que ainda estiverem no documento vão cifrados para a tabela, na mesma transação. */
export async function excluirFornecedor(perfil: PerfilSessao, id: string): Promise<F.ExclusaoResposta> {
  exigirGravar(perfil);
  const chaves = chavesDadosPessoais(); // sem a chave, 503 com o aviso claro: não há como guardar o que sairia do documento
  return transacao(async (tx) => {
    await copiarDoDocumento(tx, perfil, chaves);
    const doc = await lerComprasTravado(tx, perfil.empresa.id);
    const f = registros(doc).find((x) => x["id"] === id);
    if (!f) throw naoAchou();
    const compras = F.vinculosNoCompras(doc, id);
    const usos = [compras ? compras + " registro(s) do Compras (catálogo, histórico, cotação ou pedido)" : "", ...(await usosForaDoCompras(tx, perfil.empresa.id, id))].filter(Boolean);
    if (usos.length) return { situacao: "em-uso", onde: "Usado em: " + usos.join("; ") + "." };
    await gravarNoCompras(tx, perfil, (d) => ({ doc: { ...d, fornecedores: registros(d).filter((x) => x["id"] !== id) }, entraram: 1 }));
    await marcarRemovido(tx, perfil.empresa.id, id, perfil.usuarioId);
    await registrarAuditoria(tx, { empresaId: perfil.empresa.id, atorId: perfil.usuarioId, entidade: ENTIDADE, entidadeId: id, acao: "desativou", antes: F.separar(f).aberto, motivo: "Fornecedor excluído (sem uso)" });
    return { situacao: "excluido", onde: "" };
  });
}

/* ---------- Funções do prestador ---------- */
async function mudarFuncoes(perfil: PerfilSessao, mudar: (funcoes: F.FuncaoPrestador[], doc: Doc) => F.FuncaoPrestador[]): Promise<F.FuncaoPrestador[]> {
  exigirGravar(perfil);
  let funcoes: F.FuncaoPrestador[] = [];
  await transacao((tx) =>
    gravarNoCompras(tx, perfil, (d) => {
      funcoes = mudar(F.funcoesDe(d), d);
      return { doc: { ...d, funcoesPrestador: funcoes }, entraram: 1 };
    })
  );
  return funcoes.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}
const nomeLimpo = (n: string) => n.replace(/\s+/g, " ").trim();
/** Nome que já existe não duplica: a função volta a ficar ativa. */
export const criarFuncao = (perfil: PerfilSessao, e: FuncaoEnvio) =>
  mudarFuncoes(perfil, (funcoes) => {
    const nome = nomeLimpo(e.nome);
    const igual = F.funcaoIgual(funcoes, nome);
    if (igual) return funcoes.map((x) => (x === igual ? { ...x, ativa: true } : x));
    const falta = F.validarFuncao(nome, []);
    if (falta) throw invalido(falta);
    return [...funcoes, { id: F.novoId("fp"), nome, ativa: true }];
  });
export const editarFuncao = (perfil: PerfilSessao, id: string, e: FuncaoEnvio) =>
  mudarFuncoes(perfil, (funcoes) => {
    if (!funcoes.some((x) => x.id === id)) throw new ErroDominio("Função não encontrada; atualize a tela.", 404, "FUNCAO_NAO_ENCONTRADA");
    const falta = F.validarFuncao(nomeLimpo(e.nome), funcoes.filter((x) => x.id !== id));
    if (falta) throw invalido(falta);
    return funcoes.map((x) => (x.id === id ? { id, nome: nomeLimpo(e.nome), ativa: e.ativa } : x));
  });
/** Função em uso não sai: fica inativa (o cadastro de quem a tem continua mostrando). */
export const excluirFuncao = (perfil: PerfilSessao, id: string) =>
  mudarFuncoes(perfil, (funcoes, doc) => (F.usoDaFuncao(doc, id) ? funcoes.map((x) => (x.id === id ? { ...x, ativa: false } : x)) : funcoes.filter((x) => x.id !== id)));

/* ---------- Tipos de contrato (modelos) ---------- */
/** Cria (id nulo) ou edita um tipo. A versão só sobe quando o conteúdo muda; os contratos já feitos guardam a cópia deles. */
export async function salvarModelo(perfil: PerfilSessao, id: string | null, envio: ModeloEnvio): Promise<{ id: string; modelos: F.ModeloContrato[] }> {
  exigirGravar(perfil);
  const idFinal = id ?? F.novoId("mc");
  let modelos: F.ModeloContrato[] = [];
  await transacao((tx) =>
    gravarNoCompras(tx, perfil, (d) => {
      const atuais = F.modelosDe(d);
      const antes = id ? (atuais.find((m) => m.id === id) ?? null) : null;
      if (id && !antes) throw new ErroDominio("Tipo de contrato não encontrado; atualize a tela.", 404, "MODELO_NAO_ENCONTRADO");
      if (antes && antes.versao !== envio.versao) throw conflito("Este tipo de contrato foi alterado noutro aparelho. Abra de novo e refaça a mudança.", "MODELO_MUDOU");
      const novo = F.modeloParaGravar({ ...envio, id: idFinal } as F.ModeloContrato, antes);
      const falta = F.validarModelo(novo, atuais);
      if (falta) throw invalido(falta);
      const agora = new Date().toISOString();
      const lista = listaDe(d, "modelosContrato");
      const modelosContrato = antes ? lista.map((m) => (m["id"] === id ? { ...m, ...novo, atualizadoEm: agora } : m)) : [...lista, { ...novo, criadoEm: agora, atualizadoEm: agora }];
      modelos = F.modelosDe({ modelosContrato });
      return { doc: { ...d, modelosContrato }, entraram: 1 };
    })
  );
  return { id: idFinal, modelos };
}

/* ---------- Do link de cadastro (convites) ---------- */
/** O fornecedor nasce do cadastro recebido, uma vez só (o conviteId fica no registro); quem aprovou abre e completa. */
export async function criarDoConvite(tx: TransacaoBanco, perfil: PerfilSessao, conviteId: string, v: CadastroFornecedorPublico): Promise<string> {
  const chaves = chavesDadosPessoais();
  await copiarDoDocumento(tx, perfil, chaves);
  let id = "";
  let pessoais: Doc | null = null;
  await gravarNoCompras(tx, perfil, (d) => {
    const existente = registros(d).find((f) => f["conviteId"] === conviteId);
    if (existente) {
      id = String(existente["id"]);
      return { doc: d, entraram: 0 };
    }
    id = F.novoId("f");
    const f = F.paraGravar(F.fornecedorDe({ ...v, id, situacao: "ativo" }));
    const partes = F.separar({ ...f, conviteId, contatoMesmo: v.tipoPessoa === "fisica", criadoEm: new Date().toISOString() });
    pessoais = partes.pessoais;
    return { doc: { ...d, fornecedores: [...registros(d), partes.aberto] }, entraram: 1 };
  });
  if (pessoais) {
    await gravarPessoais(tx, linhaCifrada(chaves, perfil, id, pessoais));
    await registrarAuditoria(tx, { empresaId: perfil.empresa.id, atorId: perfil.usuarioId, entidade: ENTIDADE, entidadeId: id, acao: "criou", motivo: "Cadastro recebido pelo link e aprovado" });
  }
  return id;
}
/** Quem já tem este CNPJ ou CPF (aviso na fila dos cadastros recebidos). */
export async function donosDosDocumentos(perfil: PerfilSessao, documentos: readonly string[]): Promise<Map<string, string>> {
  const digitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");
  const chaves = chavesOuNada();
  const doc = await lerDocumento(perfil.empresa.id);
  const linhas = new Map((await listarPessoais(banco, perfil.empresa.id)).map((l) => [l.id, l]));
  const donos = new Map(registros(doc).map((f) => [digitos(completo(chaves, f, linhas.get(String(f["id"])))["documento"]), String(f["nome"] ?? "")]));
  return new Map(documentos.map((d) => [d, digitos(d) ? (donos.get(digitos(d)) ?? "") : ""]));
}
