import { Empresa as E, podeGravarDocumento, podeLerDocumento, type EmpresaEnvio, type PerfilSessao } from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { tem } from "../auth/permissoes.ts";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { chavesDadosPessoais } from "../cripto/chaves.ts";
import { conferirChaveDaEmpresa } from "../cripto/conferencia.ts";
import { cifrar, decifrar, hashBusca, type ChavesDadosPessoais } from "../cripto/dados-pessoais.ts";
import { conflito, ErroDominio, proibido } from "../erros.ts";
import { contarContratosDaEmpresa } from "../clientes/clientes.repository.ts";
import { lerDocumento } from "../compras/estoque.service.ts";
import { travarDocumentos } from "../documentos/documentos.repository.ts";
import { CHAVE_COMPRAS, gravarNoCompras } from "../producao/compras-documento.ts";
import { gravarAssinante, inserirSeNaoExiste, listarAssinantes, tirarOutros, type LinhaAssinante, type NovoAssinante } from "./empresa.repository.ts";

// Configurações › Empresa › Dados da Empresa (migração para React, 22/12/2026; migration 0100). As empresas continuam no documento do
// Compras (cicluz-compras-v1 › empresas), onde os contratos, a Produção e os locais leem; de cada assinante o documento guarda só id, cargo e
// nome. Os dados pessoais dos assinantes ficam cifrados em empresa_responsaveis (CLAUDE.md 7.5; P-107).
//
// A cópia (os dados do aparelho são sagrados): na primeira leitura de quem pode gravar, cada assinante que ainda tem dado pessoal no
// documento vai para a tabela (cifrado, com o original inteiro guardado em original_cifrado) e o documento fica só com { id, cargo, nome },
// tudo na mesma transação e com a trava de versão do documento. A ficha única de antes (dados.empresa) e o responsável único de antes
// (responsavel) passam para as listas, como a tela antiga fazia ao gravar. Marca: migracoes.empresaAssinantesServidor. Sem a chave
// (DADOS_PESSOAIS_CHAVE), nada é copiado nem mexido: a tela mostra os dados como estão e não deixa gravar.
//
// Quem vê os dados pessoais dos assinantes: o administrador e quem o administrador liberou para os dados pessoais de fornecedores ou de
// clientes (são essas pessoas que imprimem os contratos, onde os assinantes da empresa aparecem com CPF e RG). Quem grava no Compras e não
// tem essa liberação edita a empresa e o cargo e o nome dos assinantes; os dados pessoais guardados continuam como estavam.
const CTX = {
  cpf: "empresa_responsaveis.cpf",
  whatsapp: "empresa_responsaveis.whatsapp",
  email: "empresa_responsaveis.email",
  pessoais: "empresa_responsaveis.pessoais",
  original: "empresa_responsaveis.original"
} as const;
const ENTIDADE = "empresa";
type Doc = Record<string, unknown>;

export const podeVerDadosPessoais = (perfil: PerfilSessao) =>
  perfil.papel === "administrador" || tem(perfil, "fornecedores_dados_pessoais") || tem(perfil, "clientes_dados_pessoais");
const exigirLer = (perfil: PerfilSessao) => {
  if (!podeLerDocumento(perfil, CHAVE_COMPRAS)) throw proibido("Você não pode ver os dados da empresa.", "EMPRESA_SEM_ACESSO");
};
const exigirGravar = (perfil: PerfilSessao) => {
  if (!podeGravarDocumento(perfil, CHAVE_COMPRAS)) throw proibido("Você não pode mudar os dados da empresa.", "EMPRESA_SEM_ACESSO");
};
const semDocumento = (e: unknown) => {
  if (e instanceof ErroDominio && e.code === "COMPRAS_SEM_DOCUMENTO")
    return new ErroDominio("Os cadastros da empresa ainda não existem no servidor: abra o site uma vez antes.", 409, "COMPRAS_SEM_DOCUMENTO");
  return e;
};
const chavesOuNada = (): ChavesDadosPessoais | null => {
  try {
    return chavesDadosPessoais();
  } catch {
    return null;
  }
};

/* ---------- Cifra ---------- */
function linhaDoAssinante(chaves: ChavesDadosPessoais, perfil: PerfilSessao, unidadeId: string, ordem: number, r: E.Responsavel): NovoAssinante {
  const { aberto, pessoais } = E.separar(r);
  const { cpf, whatsapp, email, ...resto } = pessoais;
  const cpfDigitos = cpf.replace(/\D/g, "");
  return {
    empresaId: perfil.empresa.id,
    unidadeId,
    id: aberto.id,
    ordem,
    cargo: aberto.cargo,
    nome: aberto.nome.slice(0, 160), // o nome inteiro segue no documento
    cpfCifrado: cpf ? cifrar(chaves, cpf, CTX.cpf) : null,
    // O hash só sai de CPF com 11 dígitos; CPF guardado de outro jeito (dado antigo) fica cifrado, sem busca.
    cpfHash: cpf ? (cpfDigitos.length === 11 ? hashBusca(chaves, "cpf", cpfDigitos) : "sem-busca") : null,
    whatsappCifrado: whatsapp ? cifrar(chaves, whatsapp, CTX.whatsapp) : null,
    emailCifrado: email ? cifrar(chaves, email, CTX.email) : null,
    pessoaisCifrado: cifrar(chaves, JSON.stringify(resto), CTX.pessoais),
    criadoPor: perfil.usuarioId,
    atualizadoPor: perfil.usuarioId
  };
}
function pessoaisDaLinha(chaves: ChavesDadosPessoais, l: LinhaAssinante): E.DadosPessoaisAssinante {
  const abrir = (v: string | null, ctx: string) => (v ? decifrar(chaves, v, ctx) : "");
  const resto = l.pessoaisCifrado ? (JSON.parse(decifrar(chaves, l.pessoaisCifrado, CTX.pessoais)) as Record<string, unknown>) : {};
  const r = E.juntar({ id: l.id, cargo: l.cargo, nome: l.nome }, { ...resto, cpf: abrir(l.cpfCifrado, CTX.cpf), whatsapp: abrir(l.whatsappCifrado, CTX.whatsapp), email: abrir(l.emailCifrado, CTX.email) } as Partial<E.DadosPessoaisAssinante>);
  return E.separar(r).pessoais;
}

/* ---------- A cópia do documento para a tabela ---------- */
const idBom = (v: unknown) => typeof v === "string" && v.length >= 1 && v.length <= 80;
const precisaCopiar = (doc: Doc | null) =>
  Boolean(doc && (doc["empresa"] || E.empresasDoDocumento(doc).some((x) => (Array.isArray(x["responsaveis"]) ? x["responsaveis"] : x["responsavel"] ? [x["responsavel"]] : []).some(E.temDadoPessoal))));

/** Copia os dados pessoais que ainda estão no documento; devolve quantos assinantes entraram na tabela. */
async function copiarDoDocumento(tx: TransacaoBanco, perfil: PerfilSessao, chaves: ChavesDadosPessoais): Promise<number> {
  // Com a chave errada, tudo seria cifrado com ela: antes da cópia, a chave tem de abrir o que a empresa já tem cifrado.
  await conferirChaveDaEmpresa(tx, perfil.empresa.id, chaves);
  const paraGuardar: { unidadeId: string; ordem: number; r: E.Responsavel; original: unknown }[] = [];
  let fichaAntiga: unknown = null;
  await gravarNoCompras(tx, perfil, (doc) => {
    if (!precisaCopiar(doc)) return { doc, entraram: 0 };
    // A ficha única de antes sai do documento (pode ter CPF). Se não virar a Matriz da lista (já há lista, ou ela está sem CNPJ), fica
    // guardada inteira, cifrada, numa linha já marcada como removida.
    if (doc["empresa"] && (Array.isArray(doc["empresas"]) || !E.empresasDoDocumento(doc).length)) fichaAntiga = doc["empresa"];
    const empresas = E.empresasDoDocumento(doc).map((x) => {
      const { responsavel: _unico, ...resto } = x;
      void _unico;
      const brutos: unknown[] = Array.isArray(x["responsaveis"]) ? (x["responsaveis"] as unknown[]) : x["responsavel"] ? [x["responsavel"]] : [];
      // Dado antigo fora do limite não trava a cópia: empresa ou assinante sem id, com id longo ou repetido ganha um id novo.
      const unidadeId = idBom(x["id"]) ? String(x["id"]) : E.novoId("emp");
      const vistos = new Set<string>();
      const responsaveis = brutos.map((bruto, ordem) => {
        const r = E.normalizarResponsavel(bruto);
        if (!idBom(r.id) || vistos.has(r.id)) r.id = E.novoId("resp");
        vistos.add(r.id);
        if (E.temDadoPessoal(bruto)) paraGuardar.push({ unidadeId, ordem, r, original: bruto });
        return E.separar(r).aberto;
      });
      return { ...resto, id: unidadeId, responsaveis };
    });
    const { empresa: _antiga, ...semAntiga } = doc;
    void _antiga;
    const migracoes = (doc["migracoes"] && typeof doc["migracoes"] === "object" ? doc["migracoes"] : {}) as Doc;
    return { doc: { ...semAntiga, empresas, migracoes: { ...migracoes, empresaAssinantesServidor: new Date().toISOString() } }, entraram: 1 };
  });
  if (fichaAntiga) {
    const linha = linhaDoAssinante(chaves, perfil, "ficha-antiga", 0, E.responsavelVazio(E.novoId("ficha")));
    await inserirSeNaoExiste(tx, { ...linha, originalCifrado: cifrar(chaves, JSON.stringify(fichaAntiga), CTX.original), removidoEm: new Date() });
  }
  let entraram = 0;
  for (const g of paraGuardar) {
    const linha = { ...linhaDoAssinante(chaves, perfil, g.unidadeId, g.ordem, g.r), originalCifrado: cifrar(chaves, JSON.stringify(g.original), CTX.original) };
    // Já na tabela (outra cópia ou uma gravação da tela nova): o que está na tabela vale; o original deste documento não se perde,
    // porque continua nas versões antigas do documento.
    if (await inserirSeNaoExiste(tx, linha)) entraram++;
  }
  return entraram;
}

/* ---------- Leitura ---------- */
async function montar(perfil: PerfilSessao, doc: Doc | null, linhas: LinhaAssinante[], chaves: ChavesDadosPessoais | null, copiaPendente: boolean): Promise<E.EmpresasResposta> {
  const ver = podeVerDadosPessoais(perfil);
  const naTabela = new Map(linhas.map((l) => [l.unidadeId + "\u0000" + l.id, l]));
  const empresas = E.ordenadas(
    E.empresasDoDocumento(doc).map((bruta) => {
      const x = E.empresaDe(bruta);
      const responsaveis = x.responsaveis.map((r) => {
        const l = naTabela.get(x.id + "\u0000" + r.id);
        if (!ver) return E.semDadosPessoais(r);
        // Na tabela: os dados pessoais de lá, com o cargo e o nome do documento (o documento é quem a Produção e o contrato leem).
        if (l && chaves) return E.juntar({ id: r.id, cargo: r.cargo, nome: r.nome }, pessoaisDaLinha(chaves, l));
        return r; // ainda no documento (cópia pendente): como está
      });
      return { ...x, responsaveis };
    })
  );
  return { empresas, podeEditar: podeGravarDocumento(perfil, CHAVE_COMPRAS), podeVerDadosPessoais: ver, copiaPendente, semChave: linhas.length > 0 && !chaves };
}

export async function listarEmpresas(perfil: PerfilSessao): Promise<E.EmpresasResposta> {
  exigirLer(perfil);
  let doc = await lerDocumento(perfil.empresa.id);
  const chaves = chavesOuNada();
  let pendente = precisaCopiar(doc);
  if (pendente && chaves && podeGravarDocumento(perfil, CHAVE_COMPRAS)) {
    try {
      await banco.transaction(async (tx) => {
        const n = await copiarDoDocumento(tx, perfil, chaves);
        if (n) await registrarAuditoria(tx, { empresaId: perfil.empresa.id, atorId: perfil.usuarioId, entidade: ENTIDADE, entidadeId: "assinantes", acao: "criou", motivo: `Cópia dos dados pessoais de ${n} assinante(s) do documento para o servidor (cifrados)` });
      });
      doc = await lerDocumento(perfil.empresa.id);
      pendente = precisaCopiar(doc);
    } catch (e) {
      throw semDocumento(e);
    }
  }
  const linhas = await listarAssinantes(banco, perfil.empresa.id);
  return montar(perfil, doc, linhas, chaves, pendente);
}

/** As empresas para o documento do contrato (Pastas de contratos): só leitura, sem copiar nada. Os dados pessoais seguem a mesma liberação. */
export async function empresasParaContrato(perfil: PerfilSessao): Promise<E.EmpresaCadastro[]> {
  const doc = await lerDocumento(perfil.empresa.id);
  const linhas = await listarAssinantes(banco, perfil.empresa.id);
  // Com dados cifrados e sem a chave, o contrato sairia com o CPF em branco: melhor o aviso claro (503).
  const chaves = linhas.length && podeVerDadosPessoais(perfil) ? chavesDadosPessoais() : chavesOuNada();
  return (await montar(perfil, doc, linhas, chaves, false)).empresas;
}

/* ---------- Gravação ---------- */
/** O registro aberto que vai para o documento (os assinantes só com id, cargo e nome). */
const registroAberto = (x: E.EmpresaCadastro, assinantes: E.Responsavel[]) => ({
  vinculo: x.vinculo,
  situacao: x.situacao,
  cnpj: x.cnpj,
  razaoSocial: x.razaoSocial,
  nomeFantasia: x.nomeFantasia,
  regimeTributario: x.regimeTributario,
  endereco: x.endereco,
  responsaveisDaMatriz: x.vinculo !== "matriz" && x.responsaveisDaMatriz,
  responsaveis: assinantes.map((r) => E.separar(r).aberto)
});

/** Cria (id nulo) ou edita uma empresa, com as conferências de antes. */
export async function salvarEmpresa(perfil: PerfilSessao, id: string | null, envio: EmpresaEnvio): Promise<E.EmpresasResposta> {
  exigirGravar(perfil);
  const chaves = chavesDadosPessoais(); // sem a chave, 503 com o aviso claro: nada de CPF aberto no banco
  const ver = podeVerDadosPessoais(perfil);
  try {
    await banco.transaction(async (tx) => {
      await conferirChaveDaEmpresa(tx, perfil.empresa.id, chaves);
      await copiarDoDocumento(tx, perfil, chaves);
      const linhas = await listarAssinantes(tx, perfil.empresa.id);
      const doc = await lerDocumentoTx(tx, perfil);
      const gravadas = E.empresasDoDocumento(doc).map(E.empresaDe);
      const anterior = id ? gravadas.find((x) => x.id === id) : null;
      if (id && !anterior) throw new ErroDominio("Empresa não encontrada; atualize a tela.", 404, "EMPRESA_NAO_ENCONTRADA");
      if (anterior && envio.lidoEm !== undefined && (anterior.atualizadoEm ?? "") !== envio.lidoEm)
        throw conflito("Esta empresa foi alterada noutro aparelho enquanto você editava. Abra de novo e refaça a mudança.", "EMPRESA_MUDOU");
      // A primeira empresa é sempre a Matriz; as outras escolhem o vínculo (e não podem ser outra Matriz).
      const matriz = anterior ? anterior.vinculo === "matriz" : !gravadas.length;
      if (!matriz && envio.vinculo === "matriz") throw new ErroDominio("Selecione o tipo de vínculo.", 400, "EMPRESA_INVALIDA", { etapa: 0 });
      const novoId = anterior?.id ?? E.novoId("emp");
      const guardadas = new Map(linhas.filter((l) => l.unidadeId === novoId).map((l) => [l.id, l]));
      // Sem a liberação dos dados pessoais, o que foi digitado neles não vale: ficam os guardados (ou nada, no assinante novo).
      const responsaveis = envio.responsaveis.map((r) => {
        if (ver) return E.normalizarResponsavel(r);
        const l = guardadas.get(r.id);
        return E.juntar({ id: r.id, cargo: r.cargo, nome: r.nome }, l ? pessoaisDaLinha(chaves, l) : null);
      });
      // Trocar o nome (ou tirar) um assinante com dados guardados poria o CPF de um no nome de outro, ou sumiria com dados que a pessoa não vê.
      if (!ver) {
        const usaMatriz = !matriz && envio.responsaveisDaMatriz;
        const mexeu = [...guardadas.values()].some((l) => {
          const r = usaMatriz ? undefined : envio.responsaveis.find((y) => y.id === l.id);
          const antes = anterior?.responsaveis.find((y) => y.id === l.id)?.nome ?? l.nome;
          return !r || r.nome.trim() !== antes.trim();
        });
        if (mexeu) throw new ErroDominio("Só quem o administrador liberou para os dados pessoais troca o nome ou tira quem assina pela empresa.", 403, "EMPRESA_ASSINANTE_PROTEGIDO", { etapa: 1 });
      }
      const { lidoEm: _lido, ...dados } = envio;
      void _lido;
      const novo: E.EmpresaCadastro = { ...dados, id: novoId, vinculo: matriz ? "matriz" : envio.vinculo, responsaveis };
      const etapas = ver ? E.validarEmpresaEtapas(novo) : E.validarEmpresaSemPessoais(novo);
      const etapa = etapas.findIndex(Boolean);
      if (etapa >= 0) throw new ErroDominio(etapas[etapa]!, 400, "EMPRESA_INVALIDA", { etapa });
      if (E.cnpjRepetido(gravadas, novo)) throw new ErroDominio("Já existe uma empresa cadastrada com este CNPJ.", 400, "EMPRESA_INVALIDA", { etapa: 0 });
      const assinantes = E.assinantesParaGravar(novo);
      const agora = new Date().toISOString();
      await gravarNoCompras(tx, perfil, (d) => {
        const lista = E.empresasDoDocumento(d).map((x) => ({ ...x }));
        const i = lista.findIndex((x) => x["id"] === novoId);
        const { responsavel: _unico, ...antes } = i >= 0 ? lista[i]! : ({} as Doc);
        void _unico;
        const registro = { ...antes, ...registroAberto(novo, assinantes), id: novoId, atualizadoEm: agora };
        if (i >= 0) lista[i] = registro;
        else lista.push(registro);
        const { empresa: _antiga, ...resto } = d;
        void _antiga;
        return { doc: { ...resto, empresas: lista }, entraram: 1 };
      });
      for (const [ordem, r] of assinantes.entries()) await gravarAssinante(tx, linhaDoAssinante(chaves, perfil, novoId, ordem, r));
      await tirarOutros(tx, perfil.empresa.id, novoId, assinantes.map((r) => r.id), perfil.usuarioId);
      // Quem mudou e o quê, sem dado pessoal: a empresa e o cargo e o nome dos assinantes.
      await registrarAuditoria(tx, {
        empresaId: perfil.empresa.id,
        atorId: perfil.usuarioId,
        entidade: ENTIDADE,
        entidadeId: novoId,
        acao: anterior ? "alterou" : "criou",
        antes: anterior ? registroAberto(anterior, anterior.responsaveis) : null,
        depois: registroAberto(novo, assinantes)
      });
    });
  } catch (e) {
    throw semDocumento(e);
  }
  return listarEmpresas(perfil);
}

/** Exclui a empresa (como antes), com as proteções: a Matriz por último; empresa em contrato de fornecedor ou de cliente não sai. */
export async function excluirEmpresa(perfil: PerfilSessao, id: string): Promise<E.EmpresasResposta> {
  exigirGravar(perfil);
  try {
    await banco.transaction(async (tx) => {
      const doc = await lerDocumentoTx(tx, perfil);
      const gravadas = E.empresasDoDocumento(doc).map(E.empresaDe);
      const x = gravadas.find((y) => y.id === id);
      if (!x) throw new ErroDominio("Empresa não encontrada; atualize a tela.", 404, "EMPRESA_NAO_ENCONTRADA");
      const uso = { fornecedores: E.contratosDeFornecedor(doc, id), clientes: await contarContratosDaEmpresa(perfil.empresa.id, id) };
      const falta = E.impedimentoDeExcluir(x, gravadas, uso);
      if (falta) throw new ErroDominio(falta, 409, "EMPRESA_EM_USO");
      await gravarNoCompras(tx, perfil, (d) => {
        const { empresa: _antiga, ...resto } = d;
        void _antiga;
        return { doc: { ...resto, empresas: E.empresasDoDocumento(d).filter((y) => y["id"] !== id) }, entraram: 1 };
      });
      await tirarOutros(tx, perfil.empresa.id, id, [], perfil.usuarioId);
      await registrarAuditoria(tx, { empresaId: perfil.empresa.id, atorId: perfil.usuarioId, entidade: ENTIDADE, entidadeId: id, acao: "desativou", antes: registroAberto(x, x.responsaveis), motivo: "Empresa excluída em Dados da Empresa" });
    });
  } catch (e) {
    throw semDocumento(e);
  }
  return listarEmpresas(perfil);
}

/** O documento do Compras dentro da transação, travado (a mesma trava que gravarNoCompras usa: a gravação espera a outra terminar). */
async function lerDocumentoTx(tx: TransacaoBanco, perfil: PerfilSessao): Promise<Doc | null> {
  const [linha] = await travarDocumentos(tx, perfil.empresa.id, [CHAVE_COMPRAS]);
  if (!linha) return null;
  try {
    return JSON.parse(linha.valor) as Doc;
  } catch {
    return null;
  }
}
