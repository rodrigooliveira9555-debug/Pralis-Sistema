import { diaNegocio, Ponto as P, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco } from "../banco/conexao.ts";
import { chavesDadosPessoais } from "../cripto/chaves.ts";
import { cifrar, decifrar, hashBusca } from "../cripto/dados-pessoais.ts";
import { CTX } from "./colaboradores.service.ts";
import { cpfDeExemplo, fonteArquivo, gerarAfdDeExemplo, REP_EXEMPLO, sha256, type ArquivoDaFonte } from "./ponto-fontes.ts";
import * as repo from "./ponto.repository.ts";
import { CTX_CPF_BATIDA, diasEntre, exigirImportar, exigirVer, invalido, podeImportar, previstos } from "./ponto.service.ts";

// Ponto (DP bloco 10): importar o AFD (10.1 e 10.2), gerar e apagar o exemplo simulado (D1) e a lista de importações.
// Gravação: uma batida por (relógio, NSR). O mesmo arquivo de novo não duplica ("repetidas"); o mesmo NSR com conteúdo diferente não
// sobrescreve ("divergentes", sinal de arquivo mexido). CRC e hash do REP-P só avisam.

const MAX_ERROS_DEVOLVIDOS = 50;

const linhaImportacao = ({ i, importadoPorNome }: NonNullable<Awaited<ReturnType<typeof repo.importacao>>>): P.ImportacaoPonto => ({
  id: i.id,
  origem: i.origem as P.OrigemPonto,
  fonte: i.fonte as P.FontePonto,
  arquivoNome: i.arquivoNome,
  leiaute: i.leiaute,
  repNumero: i.repNumero,
  periodoDe: i.periodoDe,
  periodoAte: i.periodoAte,
  linhas: i.linhas,
  batidasLidas: i.batidasLidas,
  batidasNovas: i.batidasNovas,
  batidasRepetidas: i.batidasRepetidas,
  batidasDivergentes: i.batidasDivergentes,
  linhasIgnoradas: i.linhasIgnoradas,
  linhasComErro: i.linhasComErro,
  avisosCrc: i.avisosCrc,
  avisosHash: i.avisosHash,
  importadoPorNome,
  importadoEm: i.importadoEm.toISOString()
});

export async function listar(perfil: PerfilSessao): Promise<P.ImportacoesResposta> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  const [lista, temExemplo] = await Promise.all([repo.importacoes(empresaId), repo.temExemplo(empresaId)]);
  return { importacoes: lista.map(linhaImportacao), temExemplo, podeImportar: podeImportar(perfil), hoje: diaNegocio(new Date()) };
}

/** Confere o encadeamento do hash do REP-P dentro do arquivo: cada tipo 7 com o anterior. O primeiro do arquivo não tem com quem. */
function avisosDeHash(batidas: P.BatidaAfd[]): number {
  let anterior: string | null = null;
  let avisos = 0;
  for (const b of batidas) {
    if (b.tipo !== 7) continue;
    if (anterior !== null && sha256(P.textoDoHashRepP(b.bruta, anterior)) !== b.repHash) avisos++;
    anterior = b.repHash;
  }
  return avisos;
}

/** Lê o AFD da fonte e grava. Erro de leitura que impede usar o arquivo: 400, nada gravado. */
export async function importar(perfil: PerfilSessao, arquivo: ArquivoDaFonte): Promise<P.ImportacaoResultado> {
  const leitura = P.lerAfd(arquivo.conteudo);
  if (leitura.problema) throw invalido(leitura.problema);
  if (arquivo.fonte === "arquivo" && leitura.repNumero === REP_EXEMPLO) {
    throw invalido("Este é um arquivo de exemplo: use \"Gerar exemplo\" em vez de importar.");
  }
  const empresaId = perfil.empresa.id;
  const chaves = chavesDadosPessoais();
  const repNumero = leitura.repNumero!;
  const datas = leitura.batidas.map((b) => b.data).sort();
  const periodoDe = leitura.periodoDe ?? datas[0] ?? null;
  const periodoAte = leitura.periodoAte ?? datas.at(-1) ?? null;
  const comHash = leitura.batidas.map((b) => ({ b, registroHash: sha256(b.bruta) }));

  const id = await banco.transaction(async (tx) => {
    await repo.travarRelogio(tx, empresaId, repNumero);
    const gravadas = await repo.jaGravadas(tx, empresaId, repNumero, comHash.map((x) => x.b.nsr));
    const novas = comHash.filter((x) => !gravadas.has(x.b.nsr));
    const repetidas = comHash.filter((x) => gravadas.get(x.b.nsr) === x.registroHash).length;
    const divergentes = comHash.length - novas.length - repetidas;
    const imp = await repo.inserirImportacao(tx, empresaId, {
      origem: arquivo.origem,
      fonte: arquivo.fonte,
      arquivoNome: arquivo.nome.slice(0, 200),
      arquivoHash: sha256(arquivo.conteudo),
      leiaute: leitura.leiaute!,
      repNumero,
      periodoDe,
      periodoAte,
      linhas: leitura.linhas,
      batidasLidas: leitura.batidas.length,
      batidasNovas: novas.length,
      batidasRepetidas: repetidas,
      batidasDivergentes: divergentes,
      linhasIgnoradas: leitura.ignoradas,
      linhasComErro: leitura.erros.length,
      avisosCrc: leitura.avisosCrc,
      avisosHash: avisosDeHash(leitura.batidas),
      importadoPor: perfil.usuarioId
    });
    await repo.inserirBatidas(
      tx,
      empresaId,
      imp.id,
      novas.map(({ b, registroHash }) => ({
        origem: arquivo.origem,
        repNumero,
        nsr: b.nsr,
        tipoRegistro: b.tipo,
        data: b.data,
        hora: b.hora,
        fuso: b.fuso,
        cpfCifrado: cifrar(chaves, b.cpf, CTX_CPF_BATIDA),
        cpfHash: hashBusca(chaves, "cpf", b.cpf),
        registroHash,
        repHash: b.repHash
      }))
    );
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "dp_ponto_importacoes",
      entidadeId: imp.id,
      acao: "criou",
      depois: { origem: arquivo.origem, arquivo: arquivo.nome, repNumero, novas: novas.length, repetidas, divergentes }
    });
    return imp.id;
  });
  const gravada = await repo.importacao(banco, empresaId, id);
  return {
    importacao: linhaImportacao(gravada!),
    erros: leitura.erros.slice(0, MAX_ERROS_DEVOLVIDOS),
    avisoTrailer: leitura.avisoTrailer
  };
}

export async function importarArquivo(perfil: PerfilSessao, corpo: unknown) {
  exigirImportar(perfil);
  const e = P.importacaoEnvioSchema.parse(corpo);
  return importar(perfil, fonteArquivo(e.nome, e.conteudo));
}

/** Gera um AFD simulado para os ativos com posto e horário e importa com origem "exemplo" (dias que já têm exemplo ficam de fora). */
export async function gerarExemplo(perfil: PerfilSessao, corpo: unknown) {
  exigirImportar(perfil);
  const e = P.exemploEnvioSchema.parse(corpo);
  const hoje = diaNegocio(new Date());
  if (!P.diaExiste(e.de) || !P.diaExiste(e.ate) || e.de > e.ate || e.ate > hoje) throw invalido("Escolha um período que já passou (ou hoje).");
  const dias = diasEntre(e.de, e.ate);
  if (dias.length > P.EXEMPLO_MAX_DIAS) throw invalido(`O exemplo vai até ${P.EXEMPLO_MAX_DIAS} dias de uma vez.`);
  const empresaId = perfil.empresa.id;
  const chaves = chavesDadosPessoais();
  const [todos, prev] = await Promise.all([repo.pessoas(banco, empresaId), previstos(empresaId, e.de, e.ate)]);
  const ativos = todos.filter((p) => p.situacao === "ativo");
  const pessoas = ativos
    .filter((p) => dias.some((d) => prev(p.id, d).previsto.tipo === "trabalho"))
    .map((p) => ({ chave: p.id, cpf: decifrar(chaves, p.cpfCifrado, CTX.cpf), previstoNoDia: (d: string) => prev(p.id, d).previsto }));
  if (!pessoas.length) throw invalido("Nenhum colaborador ativo com posto e horário nesse período: o exemplo não teria quem bater ponto.");
  const hashes = new Set(todos.map((p) => p.cpfHash));
  const { nsr, anterior, livres } = await banco.transaction(async (tx) => ({
    nsr: await repo.maiorNsr(tx, empresaId, REP_EXEMPLO),
    anterior: await repo.ultimoHash(tx, empresaId, REP_EXEMPLO),
    livres: await repo.diasComExemplo(tx, empresaId, e.de, e.ate).then((ja) => dias.filter((d) => !ja.has(d)))
  }));
  if (!livres.length) throw invalido("Esses dias já têm exemplo. Apague o exemplo antes de gerar de novo.");
  const conteudo = gerarAfdDeExemplo({
    de: livres[0]!,
    ate: livres.at(-1)!,
    dias: livres,
    pessoas,
    cpfDesconhecido: cpfDeExemplo((cpf) => hashes.has(hashBusca(chaves, "cpf", cpf))),
    nsrInicial: nsr,
    hashAnterior: anterior,
    agora: `${hoje}T00:00:00-0300`
  });
  return importar(perfil, { origem: "exemplo", fonte: "exemplo", nome: `AFD de exemplo ${livres[0]} a ${livres.at(-1)}`, conteudo });
}

export async function apagarExemplo(perfil: PerfilSessao) {
  exigirImportar(perfil);
  const empresaId = perfil.empresa.id;
  return banco.transaction(async (tx) => {
    const apagados = await repo.apagarExemplo(tx, empresaId);
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "dp_ponto_importacoes",
      entidadeId: "exemplo",
      acao: "desativou",
      antes: apagados,
      motivo: "Apagou os dados de exemplo do ponto (D1)."
    });
    return apagados;
  });
}
