import { createHmac } from "node:crypto";
import { Clientes, type PerfilSessao } from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { exigirPermissao, tem } from "../auth/permissoes.ts";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { chavesDadosPessoais } from "../cripto/chaves.ts";
import {
  cifrar,
  decifrar,
  hashBusca,
  type ChavesDadosPessoais,
} from "../cripto/dados-pessoais.ts";
import { conflito, ErroDominio, proibido } from "../erros.ts";
import {
  atualizarComVersao,
  contarContratosDaEmpresa,
  contarOriginais,
  estadoTransferencia,
  existeMesmoNomeEWhatsapp,
  gravarTransferencia,
  guardarOriginal,
  inserirCliente,
  listarClientes,
  listarComContrato,
  obterCliente,
  obterParaEditar,
  type LinhaCliente,
  type NovoCliente,
} from "./clientes.repository.ts";

// VND - Clientes no servidor (P-71; ajuste do Rodrigo de 13/12/2026 sobre os dados pessoais). Regras e contrato em
// shared/src/clientes.ts; aqui só a cifra, a permissão e o banco.
type Registro = Clientes.ClienteRegistro;
const {
  PERMISSAO_VER_CLIENTES,
  PERMISSAO_CADASTRAR_CLIENTES,
  PERMISSAO_DADOS_PESSOAIS_CLIENTES,
  clienteRegistroSchema,
  camposPessoaisEnviados,
  devolverDadosPessoais,
  mesclarCliente,
  nomeDeExibicao,
  ocultarDadosPessoais,
  validarCliente,
} = Clientes;

const SEM_VER = "Você não tem acesso aos clientes (permissão de Vendas).";
const SEM_CADASTRAR =
  "Você não pode cadastrar nem alterar clientes (permissão de Vendas).";
const SEM_DADOS =
  "Só quem o administrador liberou altera os dados pessoais do cliente (CPF, WhatsApp, e-mail, responsável). Grave sem mexer neles.";
const ENTIDADE = "cliente";

/* ---------- Cifra campo a campo (P-71, 5 e 14) ---------- */
const CTX = {
  cpf: "clientes.cpf",
  whatsapp: "clientes.whatsapp",
  email: "clientes.email",
  razaoSocial: "clientes.razao_social",
  pessoais: "clientes.pessoais",
  responsavel: "clientes.responsavel",
  original: "clientes_origem.original",
} as const;

// No bloco cifrado "pessoais": o que qualifica a pessoa física (e o endereço dela); em "responsavel", quem responde pela PJ.
const CHAVES_PESSOAIS = [
  "aniversario",
  "rg",
  "rgOrgao",
  "genero",
  "nacionalidadePais",
  "nacionalidade",
  "estadoCivil",
  "profissao",
  "nascimento",
  "representacao",
  "financeiro",
] as const;
const CHAVES_RESPONSAVEL = [
  "contatoNome",
  "contatoAniversario",
  "representante",
] as const;

const vazio = (v: unknown) => v === undefined || v === null || v === "";
const cifrarSe = (chaves: ChavesDadosPessoais, valor: unknown, ctx: string) =>
  vazio(valor) ? null : cifrar(chaves, String(valor), ctx);
function blocoCifrado(
  chaves: ChavesDadosPessoais,
  r: Record<string, unknown>,
  lista: readonly string[],
  ctx: string,
) {
  const bloco = Object.fromEntries(
    lista.filter((k) => r[k] !== undefined).map((k) => [k, r[k]]),
  );
  return Object.keys(bloco).length
    ? cifrar(chaves, JSON.stringify(bloco), ctx)
    : null;
}
// CPF sempre com hash (o banco exige o par). CPF digitado fora do padrão (dado antigo) ganha um hash próprio, que nunca casa com
// um CPF válido: a busca exata continua honesta e nada se perde.
function hashCpf(chaves: ChavesDadosPessoais, cpf: string) {
  try {
    return hashBusca(chaves, "cpf", cpf);
  } catch {
    return createHmac("sha256", chaves.busca)
      .update(`cpf-fora-do-padrao\u0000${cpf.trim()}`)
      .digest("hex");
  }
}
function hashWhatsapp(chaves: ChavesDadosPessoais, whatsapp: unknown) {
  if (vazio(whatsapp)) return null;
  try {
    return hashBusca(chaves, "telefone", String(whatsapp));
  } catch {
    return null;
  }
}
const dataOuAgora = (v: unknown) => {
  const d = typeof v === "string" && v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d : new Date();
};

export function linhaDoRegistro(
  chaves: ChavesDadosPessoais,
  r: Registro,
  empresaId: string,
  atorId: string,
): NovoCliente {
  const pj = r.tipoPessoa === "juridica";
  const solto = r as unknown as Record<string, unknown>;
  return {
    empresaId,
    id: r.id,
    tipoPessoa: r.tipoPessoa,
    cadastro: r.cadastro,
    situacao: r.situacao,
    statusCadastro: r.statusCadastro ?? null,
    origem: r.origem ?? null,
    nomeExibicao: nomeDeExibicao(r),
    nome: vazio(r.nome) ? null : r.nome!,
    cpfCifrado: cifrarSe(chaves, r.cpf, CTX.cpf),
    cpfHash: vazio(r.cpf) ? null : hashCpf(chaves, r.cpf!),
    whatsappCifrado: cifrarSe(chaves, r.whatsapp, CTX.whatsapp),
    whatsappHash: hashWhatsapp(chaves, r.whatsapp),
    emailCifrado: cifrarSe(chaves, r.email, CTX.email),
    cnpj: vazio(r.cnpj) ? null : r.cnpj!,
    razaoSocialCifrada: cifrarSe(chaves, r.razaoSocial, CTX.razaoSocial),
    nomeFantasia: vazio(r.nomeFantasia) ? null : r.nomeFantasia!,
    regimeTributario: vazio(r.regimeTributario) ? null : r.regimeTributario!,
    enderecoPj: pj && r.endereco ? r.endereco : null,
    pessoaisCifrado: blocoCifrado(
      chaves,
      pj ? solto : { ...solto, enderecoPf: r.endereco },
      [...CHAVES_PESSOAIS, ...(pj ? [] : ["enderecoPf"])],
      CTX.pessoais,
    ),
    responsavelCifrado: blocoCifrado(
      chaves,
      solto,
      CHAVES_RESPONSAVEL,
      CTX.responsavel,
    ),
    contrato: r.contrato ?? null,
    historico: r.historico ?? [],
    criadoEm: dataOuAgora(r.criadoEm),
    criadoPor: atorId,
    atualizadoEm: dataOuAgora(r.atualizadoEm),
    atualizadoPor: atorId,
  };
}

export function registroDaLinha(
  chaves: ChavesDadosPessoais,
  l: LinhaCliente,
): Registro {
  const abrir = (v: string | null, ctx: string) =>
    v === null ? undefined : decifrar(chaves, v, ctx);
  const bloco = (v: string | null, ctx: string) =>
    v === null
      ? {}
      : (JSON.parse(decifrar(chaves, v, ctx)) as Record<string, unknown>);
  const { enderecoPf, ...pessoais } = bloco(l.pessoaisCifrado, CTX.pessoais);
  const solto: Record<string, unknown> = {
    id: l.id,
    tipoPessoa: l.tipoPessoa,
    cadastro: l.cadastro,
    situacao: l.situacao,
    statusCadastro: l.statusCadastro ?? undefined,
    origem: l.origem ?? undefined,
    nome: l.nome ?? undefined,
    cpf: abrir(l.cpfCifrado, CTX.cpf),
    whatsapp: abrir(l.whatsappCifrado, CTX.whatsapp),
    email: abrir(l.emailCifrado, CTX.email),
    cnpj: l.cnpj ?? undefined,
    razaoSocial: abrir(l.razaoSocialCifrada, CTX.razaoSocial),
    nomeFantasia: l.nomeFantasia ?? undefined,
    regimeTributario: l.regimeTributario ?? undefined,
    endereco:
      l.tipoPessoa === "juridica" ? (l.enderecoPj ?? undefined) : enderecoPf,
    ...pessoais,
    ...bloco(l.responsavelCifrado, CTX.responsavel),
    contrato: l.contrato ?? undefined,
    historico: l.historico,
    criadoEm: l.criadoEm.toISOString(),
    atualizadoEm: l.atualizadoEm.toISOString(),
  };
  return Object.fromEntries(
    Object.entries(solto).filter(([, v]) => v !== undefined),
  ) as Registro;
}

/* ---------- Permissão ---------- */
const podeVerDados = (perfil: PerfilSessao) =>
  tem(perfil, PERMISSAO_DADOS_PESSOAIS_CLIENTES);
const podeCadastrar = (perfil: PerfilSessao) =>
  tem(perfil, PERMISSAO_CADASTRAR_CLIENTES);
const exigirVer = (perfil: PerfilSessao) =>
  exigirPermissao(perfil, [...PERMISSAO_VER_CLIENTES], SEM_VER);

function resposta(
  perfil: PerfilSessao,
  registro: Registro,
  versao: number,
  avisos: string[] = [],
): Clientes.ClienteResposta {
  const base = {
    versao,
    podeCadastrar: podeCadastrar(perfil),
    podeVerDadosPessoais: podeVerDados(perfil),
    avisos,
  };
  if (base.podeVerDadosPessoais)
    return { ...base, cliente: registro, ocultos: [] };
  const { cliente, ocultos } = ocultarDadosPessoais(registro);
  return { ...base, cliente, ocultos };
}

/* ---------- Leitura ---------- */
export async function listar(
  perfil: PerfilSessao,
): Promise<Clientes.ClientesLista> {
  exigirVer(perfil);
  const verDados = podeVerDados(perfil);
  const chaves = verDados ? chavesDadosPessoais() : null;
  const linhas = await listarClientes(perfil.empresa.id);
  return {
    podeCadastrar: podeCadastrar(perfil),
    podeVerDadosPessoais: verDados,
    clientes: linhas.map((l) => ({
      id: l.id,
      tipoPessoa: l.tipoPessoa as "fisica" | "juridica",
      cadastro: l.cadastro as "simples" | "completo",
      situacao: l.situacao as "ativo" | "inativo",
      nome: l.nomeExibicao,
      email:
        chaves && l.emailCifrado
          ? decifrar(chaves, l.emailCifrado, CTX.email)
          : null,
      emailOculto: !chaves && l.emailCifrado !== null,
      whatsapp:
        chaves && l.whatsappCifrado
          ? decifrar(chaves, l.whatsappCifrado, CTX.whatsapp)
          : null,
      whatsappOculto: !chaves && l.whatsappCifrado !== null,
      temContrato: Boolean((l.contrato as { tem?: boolean } | null)?.tem),
      recebido: l.statusCadastro === "recebido",
      versao: l.versao,
    })),
  };
}

export async function obter(perfil: PerfilSessao, id: string) {
  exigirVer(perfil);
  const linha = await obterCliente(banco, perfil.empresa.id, id);
  if (!linha)
    throw new ErroDominio("Cliente não encontrado.", 404, "CLIENTE_NOT_FOUND");
  const registro = registroDaLinha(chavesDadosPessoais(), linha);
  const r = resposta(perfil, registro, linha.versao);
  // Quem tem a permissão abriu dados pessoais: fica registrado quem, qual cliente e quando (nunca os valores).
  if (
    r.podeVerDadosPessoais &&
    Clientes.camposPessoaisEnviados(registro).length
  ) {
    await registrarAuditoria(banco, {
      empresaId: perfil.empresa.id,
      atorId: perfil.usuarioId,
      entidade: ENTIDADE,
      entidadeId: id,
      acao: "visualizou",
    });
  }
  return r;
}

/* ---------- Gravação ---------- */
const protegidos = (r: Registro) =>
  Clientes.camposPessoaisDe(r) as readonly string[];

function conferir(registro: Registro) {
  const erro = validarCliente(registro);
  if (erro) throw new ErroDominio(erro, 400, "CLIENTE_INVALIDO");
}

// P-71 (9): nome + WhatsApp repetidos na PF só avisam. Pelo hash: o servidor nunca abre o WhatsApp dos outros para comparar.
async function avisosDe(
  tx: TransacaoBanco,
  perfil: PerfilSessao,
  linha: NovoCliente,
) {
  if (linha.tipoPessoa !== "fisica" || !linha.whatsappHash) return [];
  return (await existeMesmoNomeEWhatsapp(
    tx,
    perfil.empresa.id,
    linha.id,
    linha.nomeExibicao,
    linha.whatsappHash,
  ))
    ? [Clientes.AVISO_NOME_WHATSAPP]
    : [];
}

export async function criar(perfil: PerfilSessao, registro: Registro) {
  exigirPermissao(perfil, PERMISSAO_CADASTRAR_CLIENTES, SEM_CADASTRAR);
  conferir(registro);
  const chaves = chavesDadosPessoais();
  const linha = linhaDoRegistro(
    chaves,
    registro,
    perfil.empresa.id,
    perfil.usuarioId,
  );
  let avisos: string[] = [];
  await banco.transaction(async (tx) => {
    if (!(await inserirCliente(tx, linha)))
      throw conflito(
        "Já existe um cliente com este código. Abra a lista de novo.",
        "CLIENTE_ID_EM_USO",
      );
    avisos = await avisosDe(tx, perfil, linha);
    await registrarAuditoria(tx, {
      empresaId: perfil.empresa.id,
      atorId: perfil.usuarioId,
      entidade: ENTIDADE,
      entidadeId: registro.id,
      acao: "criou",
      depois: registro as Record<string, unknown>,
      protegidos: protegidos(registro),
    });
  });
  return resposta(
    perfil,
    registroDaLinha(
      chaves,
      (await obterCliente(banco, perfil.empresa.id, registro.id))!,
    ),
    1,
    avisos,
  );
}

export async function editar(
  perfil: PerfilSessao,
  id: string,
  dados: Clientes.ClienteEdicao,
) {
  exigirPermissao(perfil, PERMISSAO_CADASTRAR_CLIENTES, SEM_CADASTRAR);
  if (dados.cliente.id !== id)
    throw new ErroDominio(
      "O código do cliente não confere com o endereço.",
      400,
      "CLIENTE_ID_DIFERENTE",
    );
  // Sem a permissão, quem cadastra nem vê nem mexe: campo pessoal enviado (mesmo vazio) é recusado; o guardado volta ao registro.
  const verDados = podeVerDados(perfil);
  if (!verDados && camposPessoaisEnviados(dados.cliente).length)
    throw proibido(SEM_DADOS, "CLIENTE_DADOS_PESSOAIS");
  const chaves = chavesDadosPessoais();
  let avisos: string[] = [];
  let versao = dados.versao;
  await banco.transaction(async (tx) => {
    const atual = await obterParaEditar(tx, perfil.empresa.id, id);
    if (!atual)
      throw new ErroDominio(
        "Cliente não encontrado.",
        404,
        "CLIENTE_NOT_FOUND",
      );
    if (atual.versao !== dados.versao)
      throw conflito(
        "Outra pessoa alterou este cliente. Abra de novo para ver o que mudou.",
        "CLIENTE_VERSAO",
      );
    const anterior = registroDaLinha(chaves, atual);
    const enviado = verDados
      ? dados.cliente
      : devolverDadosPessoais(
          dados.cliente,
          anterior as Record<string, unknown>,
        );
    const novo = clienteRegistroSchema.parse(
      mesclarCliente(anterior, enviado, new Date().toISOString()),
    );
    conferir(novo);
    const campos: Partial<NovoCliente> = linhaDoRegistro(
      chaves,
      novo,
      perfil.empresa.id,
      perfil.usuarioId,
    );
    // Chave, criação e autoria original não mudam na edição.
    for (const k of ["empresaId", "id", "criadoEm", "criadoPor"] as const)
      delete campos[k];
    if (
      !(await atualizarComVersao(
        tx,
        perfil.empresa.id,
        id,
        dados.versao,
        campos,
      ))
    ) {
      throw conflito(
        "Outra pessoa alterou este cliente. Abra de novo para ver o que mudou.",
        "CLIENTE_VERSAO",
      );
    }
    versao = dados.versao + 1;
    avisos = await avisosDe(tx, perfil, {
      ...(campos as NovoCliente),
      empresaId: perfil.empresa.id,
      id,
      criadoPor: perfil.usuarioId,
    });
    await registrarAuditoria(tx, {
      empresaId: perfil.empresa.id,
      atorId: perfil.usuarioId,
      entidade: ENTIDADE,
      entidadeId: id,
      acao: "alterou",
      antes: anterior as Record<string, unknown>,
      depois: novo as Record<string, unknown>,
      protegidos: [...new Set([...protegidos(anterior), ...protegidos(novo)])],
    });
  });
  return resposta(
    perfil,
    registroDaLinha(
      chaves,
      (await obterCliente(banco, perfil.empresa.id, id))!,
    ),
    versao,
    avisos,
  );
}

/* ---------- Cópia do aparelho para a tabela (P-71, 6 e 11) ---------- */
// Só o administrador copia (os clientes existentes vão para a empresa em que ele está logado). Idempotente: o mesmo cliente
// mandado duas vezes não duplica (chave da tabela e HMAC do original). Cada original fica guardado cifrado; o que não passa
// no contrato fica de QUARENTENA (guardado, nunca descartado) e a cópia só conclui com a contagem igual e quarentena zero.
const textoEstavel = (valor: unknown): string =>
  JSON.stringify(valor, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v).sort(([a], [b]) => a.localeCompare(b)),
        )
      : v,
  );

export async function lerTransferencia(
  perfil: PerfilSessao,
): Promise<Clientes.EstadoTransferenciaClientes> {
  exigirVer(perfil);
  const e = await estadoTransferencia(banco, perfil.empresa.id);
  if (!e)
    return {
      situacao: "nao_iniciada",
      esperados: 0,
      recebidos: 0,
      quarentena: 0,
    };
  return {
    situacao: e.situacao as "em_andamento" | "concluida",
    esperados: e.esperados,
    recebidos: e.recebidos,
    quarentena: e.quarentena,
  };
}

const DIVERGENTE = "divergente: o servidor já tem este cliente com outro conteúdo; confira antes de juntar";
// Igual ao que está no servidor, sem o que muda sozinho (datas da gravação, histórico) e sem campo vazio (a tabela não guarda "").
function mesmoConteudo(a: Registro, b: Registro) {
  const limpo = (r: Registro) =>
    textoEstavel(
      Object.fromEntries(
        Object.entries(r).filter(([k, v]) => !["criadoEm", "atualizadoEm", "historico"].includes(k) && v !== "" && v !== null && v !== undefined),
      ),
    );
  return limpo(a) === limpo(b);
}

export async function transferir(
  perfil: PerfilSessao,
  dados: Clientes.TransferenciaClientes,
) {
  if (perfil.papel !== "administrador")
    throw proibido(
      "Só o administrador copia os clientes do aparelho para o servidor.",
      "SO_ADMINISTRADOR",
    );
  const chaves = chavesDadosPessoais();
  const empresaId = perfil.empresa.id;
  // Depois de concluída, a cópia continua aceitando lotes (aparelho que ficou sem internet e cadastrou no documento): os ids
  // novos entram; o que diverge do que já está no servidor fica de quarentena e reabre a cópia, nunca se perde nem sobrescreve.
  await banco.transaction(async (tx) => {
    for (const bruto of dados.clientes) {
      const texto = textoEstavel(bruto);
      const hmac = createHmac("sha256", chaves.busca)
        .update(`clientes_origem\u0000${texto}`)
        .digest("hex");
      const idBruto =
        String((bruto as { id?: unknown } | null)?.id ?? "").slice(0, 200) ||
        "sem-id";
      const lido = clienteRegistroSchema.safeParse(bruto);
      if (!lido.success) {
        // Nunca o valor: só onde está o problema.
        const detalhe = lido.error.issues
          .slice(0, 5)
          .map((i) => i.path.join(".") + ": " + i.code)
          .join("; ")
          .slice(0, 500);
        await guardarOriginal(tx, {
          empresaId,
          clienteId: idBruto,
          motivo: "quarentena",
          originalCifrado: cifrar(chaves, texto, CTX.original),
          originalHmac: hmac,
          detalhe,
          recebidoPor: perfil.usuarioId,
        });
        continue;
      }
      const entrou = await inserirCliente(
        tx,
        linhaDoRegistro(chaves, lido.data, empresaId, perfil.usuarioId),
      );
      // Já existia (outro lote, outro aparelho ou criado pela API): só conta como recebido se for igual ao que está lá.
      const existente = entrou ? null : await obterCliente(tx, empresaId, lido.data.id);
      const divergente = !entrou && (!existente || !mesmoConteudo(registroDaLinha(chaves, existente), lido.data));
      await guardarOriginal(tx, {
        empresaId,
        clienteId: lido.data.id,
        motivo: divergente ? "quarentena" : "transferencia",
        originalCifrado: cifrar(chaves, texto, CTX.original),
        originalHmac: hmac,
        detalhe: divergente ? DIVERGENTE : null,
        recebidoPor: perfil.usuarioId,
      });
    }
    const { recebidos, quarentena } = await contarOriginais(tx, empresaId);
    await gravarTransferencia(tx, {
      empresaId,
      esperados: dados.esperados,
      recebidos,
      quarentena,
      atorId: perfil.usuarioId,
      // Conclui com todos os ids do aparelho recebidos e nada de quarentena; grava esperados = recebidos (o banco exige o par).
      concluir: recebidos >= dados.esperados && quarentena === 0,
    });
  });
  return lerTransferencia(perfil);
}

/* ---------- Leituras de outras telas ---------- */
/** Pasta VND - Contratos Clientes: os clientes com contrato gerado, com os dados pessoais só para quem foi liberado. */
export async function listarContratos(perfil: PerfilSessao) {
  exigirVer(perfil);
  const chaves = chavesDadosPessoais();
  return (await listarComContrato(perfil.empresa.id)).map((l) => resposta(perfil, registroDaLinha(chaves, l), l.versao));
}

/** Dados da Empresa: a empresa (id do documento) é a contratada em quantos contratos de cliente (impede excluir). Só a contagem. */
export async function contratosDaEmpresa(perfil: PerfilSessao, empresaDocId: string) {
  // Só a contagem (nenhum dado de cliente); ainda assim, só para quem vê clientes ou cuida das configurações. Sem a permissão, a tela
  // não consegue conferir e não deixa excluir (falha fechada).
  exigirPermissao(
    perfil,
    [...PERMISSAO_VER_CLIENTES, "usuarios_gerenciar", "permissoes_gerenciar"],
    "Sem permissão para conferir os contratos de clientes desta empresa.",
  );
  return { contratos: await contarContratosDaEmpresa(perfil.empresa.id, empresaDocId) };
}
