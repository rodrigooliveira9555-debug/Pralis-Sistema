import {
  centavosParaDecimalBanco,
  datasDaRecorrencia,
  diaNegocio,
  diferencaEmDias,
  liquidoCentavos,
  liquidoDeSomasCentavos,
  somarDias,
  type CategoriaLancamento,
  type DiscriminarEntrada,
  type LancamentoEntrada,
  type LancamentoResposta,
  type PerfilSessao,
  type TipoCredorGravado
} from "@cicluz/shared";
import { podeVer as podeVerColaboradores } from "../dp/colaboradores.service.ts";
import { ErroDominio } from "../erros.ts";
import {
  apagarFuturasDaSerie,
  atualizarLancamento,
  executarEmTransacao,
  inserirLancamento,
  inserirRecorrencia,
  listarLancamentos,
  obterColaboradorCredor,
  obterConta,
  obterGrupos,
  obterLancamento,
  serieExiste,
  travarLancamento,
  type LinhaLancamento,
  type NovoLancamento
} from "./lancamentos.repository.ts";
import { calcularAcrescimo, calcularItens, conferirDataPagamento, exigir, valorEmBanco } from "./lancamentos.regras.ts";

// Edição concorrente: a tela manda o "atualizadoEm" que tinha; se outra pessoa salvou depois, 409 em
// vez de sobrescrever calado (ex.: uma discriminação feita por outro usuário sumiria).
function exigirMesmaVersao(atual: LinhaLancamento, base: string | undefined) {
  if (base && new Date(base).getTime() !== atual.atualizadoEm.getTime()) {
    throw new ErroDominio(
      "Outra pessoa alterou este lançamento enquanto você editava. Feche e abra de novo para ver a versão atual.",
      409,
      "LANCAMENTO_ALTERADO"
    );
  }
}

function naoEncontrado() {
  return new ErroDominio("Lançamento não encontrado", 404, "NOT_FOUND");
}

// Conta e grupos existem AGORA nos cadastros da empresa? Devolve os nomes para guardar junto.
async function conferirCadastros(
  perfil: PerfilSessao,
  categoria: CategoriaLancamento,
  entrada: { contaNome?: string | null | undefined; grupoId?: string | null | undefined; itens: Array<{ grupoId?: string | null | undefined }> }
) {
  const empresaId = perfil.empresa.id;
  if (entrada.contaNome && !(await obterConta(empresaId, entrada.contaNome))) {
    throw new ErroDominio(`Conta "${entrada.contaNome}" não existe no cadastro de contas.`, 400, "CONTA_DESCONHECIDA");
  }
  const ids = [entrada.grupoId, ...entrada.itens.map((item) => item.grupoId)].filter((id): id is string => Boolean(id));
  const nomes = await obterGrupos(empresaId, categoria, [...new Set(ids)]);
  const faltando = ids.find((id) => !nomes.has(id));
  if (faltando) throw new ErroDominio("Grupo não encontrado no cadastro desta categoria.", 400, "GRUPO_DESCONHECIDO");
  return nomes;
}

// Credor (0087): só o Colaborador da Despesa, pelo id do DP; o nome vem do cadastro. undefined = não mexe (edição sem o campo); null = sem
// credor. Colaborador cancelado não vira credor novo; o que já estava gravado continua editável.
// Quem é o colaborador de cada despesa (vale, adiantamento, hora extra) só o DP vê e liga (Marco, 15/12/2026): sem a permissão do DP, o
// credor nem aparece na resposta nem muda (null na edição é ignorado; ligar a alguém volta 403).
function exigirDpParaCredor(perfil: PerfilSessao) {
  if (!podeVerColaboradores(perfil)) {
    throw new ErroDominio("Só quem tem acesso ao DP liga a despesa a um colaborador ou vê de quem ela é.", 403, "CREDOR_SO_DP");
  }
}
type CamposCredor = Pick<NovoLancamento, "credorTipo" | "credorId" | "credorNome">;
const SEM_CREDOR: CamposCredor = { credorTipo: null, credorId: null, credorNome: null };
async function conferirCredor(
  perfil: PerfilSessao,
  categoria: CategoriaLancamento,
  credor: LancamentoEntrada["credor"],
  atual?: { credorTipo: string | null; credorId: string | null }
): Promise<CamposCredor | undefined> {
  if (credor === undefined) return atual ? undefined : SEM_CREDOR;
  if (credor === null) return atual && !podeVerColaboradores(perfil) ? undefined : SEM_CREDOR;
  exigirDpParaCredor(perfil);
  if (categoria !== "despesas") throw new ErroDominio("Só a Despesa grava o credor Colaborador.", 400, "CREDOR_SO_NA_DESPESA");
  const colaborador = await obterColaboradorCredor(perfil.empresa.id, credor.id);
  const jaEra = atual?.credorTipo === credor.tipo && atual.credorId === credor.id;
  if (!colaborador || (colaborador.situacao === "cancelado" && !jaEra)) {
    throw new ErroDominio("Colaborador não encontrado no cadastro do DP.", 400, "CREDOR_DESCONHECIDO");
  }
  return { credorTipo: credor.tipo, credorId: credor.id, credorNome: colaborador.nome.slice(0, 200) };
}

function cabecalho(
  perfil: PerfilSessao,
  entrada: Omit<LancamentoEntrada, "recorrencia">,
  nomes: Map<string, string>,
  valorDescontoCentavos: number
): Omit<NovoLancamento, "empresaId" | "categoria" | "criadoPor"> {
  return {
    dataReferencia: entrada.dataReferencia,
    dataVencimento: entrada.dataVencimento,
    dataPagamento: entrada.dataPagamento ?? null,
    observacao: entrada.observacao,
    valorOriginal: valorEmBanco(entrada.valorOriginal),
    jurosTipo: entrada.jurosTipo ?? null,
    jurosValorInformado:
      entrada.jurosValorInformado === null || entrada.jurosValorInformado === undefined ? null : String(entrada.jurosValorInformado),
    valorAcrescimo: centavosParaDecimalBanco(calcularAcrescimo(entrada)),
    descontoGeralTipo: entrada.descontoGeralTipo ?? null,
    descontoGeralValor:
      entrada.descontoGeralValor === null || entrada.descontoGeralValor === undefined ? null : String(entrada.descontoGeralValor),
    valorDesconto: centavosParaDecimalBanco(valorDescontoCentavos),
    contaNome: entrada.contaNome ?? null,
    grupoId: entrada.grupoId ?? null,
    grupoNome: entrada.grupoId ? (nomes.get(entrada.grupoId) ?? null) : null,
    numeroDocumentoFiscal: entrada.numeroDocumentoFiscal ?? null,
    dataDocumentoFiscal: entrada.dataDocumentoFiscal ?? null,
    atualizadoPor: perfil.usuarioId
  };
}

// Cria o lançamento; com recorrência (D3) a série inteira nasce na mesma transação, tudo ou nada.
export async function criarLancamento(perfil: PerfilSessao, categoria: CategoriaLancamento, entrada: LancamentoEntrada) {
  exigir(perfil, "criar", "Sem permissão para lançar.");
  const recorrente = entrada.recorrencia && entrada.recorrencia.repeticoes > 1;
  if (recorrente) exigir(perfil, "recorrencia", "Sem permissão para criar recorrência.");
  conferirDataPagamento(categoria, perfil, entrada.dataPagamento);
  const nomes = await conferirCadastros(perfil, categoria, entrada);
  const credor = (await conferirCredor(perfil, categoria, entrada.credor)) ?? SEM_CREDOR;
  const { itens, valorDescontoCentavos } = calcularItens(categoria, entrada.valorOriginal, entrada, nomes);
  const base = {
    ...cabecalho(perfil, entrada, nomes, valorDescontoCentavos),
    ...credor,
    empresaId: perfil.empresa.id,
    categoria,
    criadoPor: perfil.usuarioId
  };

  if (!recorrente || !entrada.recorrencia) {
    const id = await executarEmTransacao((tx) => inserirLancamento(tx, base, itens));
    return { id };
  }

  const recorrencia = entrada.recorrencia;
  // As datas repetem o VENCIMENTO; cada ocorrência mantém o intervalo lançamento → vencimento.
  const serie = datasDaRecorrencia(entrada.dataVencimento, recorrencia);
  const intervalo = diferencaEmDias(entrada.dataReferencia, entrada.dataVencimento);
  const id = await executarEmTransacao(async (tx) => {
    const recorrenciaId = await inserirRecorrencia(tx, {
      empresaId: perfil.empresa.id,
      categoria,
      frequencia: recorrencia.frequencia,
      repeticoes: recorrencia.repeticoes,
      // Dias da semana só existem na frequência semanal (como no principal).
      diasSemana: recorrencia.frequencia === "semana" ? (recorrencia.diasSemana ?? null) : null,
      criadoPor: perfil.usuarioId
    });
    let primeiro = "";
    for (const [ordem, vencimento] of serie.datas.entries()) {
      // A 1ª ocorrência mantém o pagamento; as futuras nascem não pagas.
      const idOcorrencia = await inserirLancamento(
        tx,
        {
          ...base,
          dataVencimento: vencimento,
          dataReferencia: ordem === 0 ? entrada.dataReferencia : somarDias(vencimento, -intervalo),
          dataPagamento: ordem === 0 ? base.dataPagamento : null,
          recorrenciaId,
          recorrenciaOrdem: ordem + 1
        },
        itens
      );
      if (ordem === 0) primeiro = idOcorrencia;
    }
    return primeiro;
  });
  return { id, serie: serie.datas.length, serieLimitada: serie.limitadaPeloTeto };
}

function exigirEditavel(perfil: PerfilSessao, atual: LinhaLancamento) {
  exigir(perfil, "editar", "Sem permissão para editar lançamentos.");
  if (atual.dataPagamento) exigir(perfil, "editar_pago", "Sem permissão para editar lançamento pago.");
}

// Edição de UMA ocorrência (a série não muda). Itens substituídos por inteiro.
export async function editarLancamento(perfil: PerfilSessao, id: string, entrada: Omit<LancamentoEntrada, "recorrencia">) {
  const atualSemTrava = await obterLancamento(perfil.empresa.id, id);
  if (!atualSemTrava) throw naoEncontrado();
  const categoria = atualSemTrava.categoria as CategoriaLancamento;
  const nomes = await conferirCadastros(perfil, categoria, entrada);
  await executarEmTransacao(async (tx) => {
    const atual = await travarLancamento(tx, perfil.empresa.id, id);
    if (!atual) throw naoEncontrado();
    exigirEditavel(perfil, atual);
    exigirMesmaVersao(atual, entrada.atualizadoEmBase);
    if ((entrada.dataPagamento ?? null) !== atual.dataPagamento && atual.dataPagamento) {
      exigir(perfil, "pagar", "Sem permissão para alterar o pagamento.");
    }
    conferirDataPagamento(categoria, perfil, entrada.dataPagamento, atual.dataPagamento);
    const credor = await conferirCredor(perfil, categoria, entrada.credor, atual);
    const { itens, valorDescontoCentavos } = calcularItens(categoria, entrada.valorOriginal, entrada, nomes);
    await atualizarLancamento(tx, id, { ...cabecalho(perfil, entrada, nomes, valorDescontoCentavos), ...credor }, itens);
  });
  return { id };
}

// Discriminar depois (só DES/MER): confere a soma contra o Valor JÁ GRAVADO.
export async function discriminarLancamento(perfil: PerfilSessao, id: string, entrada: DiscriminarEntrada) {
  exigir(perfil, "discriminar", "Sem permissão para discriminar.");
  const atualSemTrava = await obterLancamento(perfil.empresa.id, id);
  if (!atualSemTrava) throw naoEncontrado();
  const categoria = atualSemTrava.categoria as CategoriaLancamento;
  const nomes = await conferirCadastros(perfil, categoria, { itens: entrada.itens });
  await executarEmTransacao(async (tx) => {
    const atual = await travarLancamento(tx, perfil.empresa.id, id);
    if (!atual) throw naoEncontrado();
    exigirEditavel(perfil, atual);
    exigirMesmaVersao(atual, entrada.atualizadoEmBase);
    const { itens, valorDescontoCentavos } = calcularItens(categoria, atual.valorOriginal, entrada, nomes);
    await atualizarLancamento(
      tx,
      id,
      {
        descontoGeralTipo: entrada.descontoGeralTipo ?? null,
        descontoGeralValor:
          entrada.descontoGeralValor === null || entrada.descontoGeralValor === undefined ? null : String(entrada.descontoGeralValor),
        valorDesconto: centavosParaDecimalBanco(valorDescontoCentavos),
        atualizadoPor: perfil.usuarioId
      },
      itens
    );
  });
  return { id };
}

// Cancelar série: apaga só as ocorrências futuras e não pagas (R-063 do principal).
export async function cancelarSerie(perfil: PerfilSessao, recorrenciaId: string) {
  exigir(perfil, "cancelar_serie", "Sem permissão para cancelar uma série.");
  if (!(await serieExiste(perfil.empresa.id, recorrenciaId))) throw new ErroDominio("Série não encontrada", 404, "NOT_FOUND");
  const removidas = await apagarFuturasDaSerie(perfil.empresa.id, recorrenciaId, diaNegocio(new Date()));
  return { removidas };
}

function paraResposta(linha: LinhaLancamento, temItens: boolean, verCredor: boolean): LancamentoResposta {
  const categoria = linha.categoria as CategoriaLancamento;
  return {
    id: linha.id,
    categoria,
    dataReferencia: linha.dataReferencia,
    dataVencimento: linha.dataVencimento,
    dataPagamento: linha.dataPagamento,
    observacao: linha.observacao,
    valorOriginal: linha.valorOriginal,
    jurosTipo: linha.jurosTipo,
    jurosValorInformado: linha.jurosValorInformado,
    valorAcrescimo: linha.valorAcrescimo,
    descontoGeralTipo: linha.descontoGeralTipo,
    descontoGeralValor: linha.descontoGeralValor,
    valorDesconto: linha.valorDesconto,
    valorTotal: centavosParaDecimalBanco(
      liquidoCentavos({ valorOriginal: linha.valorOriginal, valorDesconto: linha.valorDesconto, valorAcrescimo: linha.valorAcrescimo })
    ),
    contaNome: linha.contaNome,
    grupoId: linha.grupoId,
    grupoNome: linha.grupoNome,
    numeroDocumentoFiscal: linha.numeroDocumentoFiscal,
    dataDocumentoFiscal: linha.dataDocumentoFiscal,
    credorTipo: linha.credorTipo as TipoCredorGravado | null,
    // Sem o DP: só se sabe que a despesa é de um colaborador, não de quem.
    credorId: verCredor ? linha.credorId : null,
    credorNome: verCredor ? linha.credorNome : null,
    recorrenciaId: linha.recorrenciaId,
    recorrenciaOrdem: linha.recorrenciaOrdem,
    pendenteDiscriminacao: categoria !== "retiradas" && !temItens,
    atualizadoEm: linha.atualizadoEm.toISOString()
  };
}

export async function listar(
  perfil: PerfilSessao,
  categoria: CategoriaLancamento,
  filtro: {
    dataInicio?: string | undefined;
    dataFim?: string | undefined;
    situacao: "todos" | "pendentes" | "pagos";
    credorTipo?: TipoCredorGravado | undefined;
    credorId?: string | undefined;
    page: number;
    pageSize: number;
  }
) {
  exigir(perfil, "visualizar", "Sem permissão para ver lançamentos.");
  if (filtro.credorId) exigirDpParaCredor(perfil);
  const verCredor = podeVerColaboradores(perfil);
  const { linhas, totais, idsComItens } = await listarLancamentos(
    {
      empresaId: perfil.empresa.id,
      categoria,
      dataInicio: filtro.dataInicio,
      dataFim: filtro.dataFim,
      situacao: filtro.situacao,
      credorTipo: filtro.credorTipo,
      credorId: filtro.credorId
    },
    { page: filtro.page, pageSize: filtro.pageSize }
  );
  return {
    lancamentos: linhas.map((linha) => paraResposta(linha, idsComItens.has(linha.id), verCredor)),
    total: totais?.quantidade ?? 0,
    page: filtro.page,
    pageSize: filtro.pageSize,
    valorTotal: centavosParaDecimalBanco(
      liquidoDeSomasCentavos({
        somaOriginal: totais?.somaOriginal ?? 0,
        somaDesconto: totais?.somaDesconto ?? 0,
        somaAcrescimo: totais?.somaAcrescimo ?? 0
      })
    )
  };
}

export async function obter(perfil: PerfilSessao, id: string): Promise<LancamentoResposta> {
  exigir(perfil, "visualizar", "Sem permissão para ver lançamentos.");
  const linha = await obterLancamento(perfil.empresa.id, id);
  if (!linha) throw naoEncontrado();
  return {
    ...paraResposta(linha, linha.itens.length > 0, podeVerColaboradores(perfil)),
    itens: linha.itens.map((item) => ({
      posicao: item.posicao,
      descricao: item.descricao,
      quantidade: item.quantidade,
      valorUnitario: item.valorUnitario,
      descontoTipo: item.descontoTipo,
      descontoValor: item.descontoValor,
      descontoTotalTipo: item.descontoTotalTipo,
      descontoTotalValor: item.descontoTotalValor,
      valorTotal: item.valorTotal,
      valorTotalComDesconto: item.valorTotalComDesconto,
      valorUnitarioComDesconto: item.valorUnitarioComDesconto,
      grupoId: item.grupoId,
      grupoNome: item.grupoNome
    }))
  };
}
