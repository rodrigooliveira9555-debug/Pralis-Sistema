import { diaNegocio, Ponto as P, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { chavesDadosPessoais } from "../cripto/chaves.ts";
import { cifrar, decifrar, hashBusca } from "../cripto/dados-pessoais.ts";
import { CTX } from "./colaboradores.service.ts";
import {
  cpfDeExemplo,
  CTX_REP_HASH,
  DOC_EXEMPLO,
  gerarAfdDeExemplo,
  hmacDoPonto,
  loteDoArquivo,
  loteDoExemplo,
  REP_EXEMPLO,
  sha256,
  type LoteDaFonte
} from "./ponto-fontes.ts";
import { documentoParaTela, relogiosEDesativar } from "./ponto-relogios.service.ts";
import * as repo from "./ponto.repository.ts";
import { CTX_CPF_BATIDA, diasEntre, exigirImportar, exigirVer, invalido, podeImportar, previstos } from "./ponto.service.ts";

// Ponto (DP bloco 10): importar o AFD (10.1 e 10.2), gerar e apagar o exemplo simulado (D1) e a lista de importações.
// Gravação: uma batida por (relógio cadastrado, NSR); no exemplo, por (CNPJ, REP, NSR). O mesmo arquivo de novo não duplica
// ("repetidas"); o mesmo NSR com conteúdo diferente não sobrescreve ("divergentes", sinal de arquivo mexido). CRC e hash do REP-P só
// avisam. Hash da linha e do arquivo com chave (HMAC) e hash do REP-P cifrado (0065): sem a chave, não dá para achar o CPF.

/** O exemplo não tem relógio cadastrado: a chave é o CNPJ e o REP de exemplo. */
const FONTE_EXEMPLO: repo.ChaveDaFonte = { relogioId: null, empregadorDoc: DOC_EXEMPLO, repNumero: REP_EXEMPLO };

const MAX_ERROS_DEVOLVIDOS = 50;

const linhaImportacao = ({ i, importadoPorNome, relogioNome }: NonNullable<Awaited<ReturnType<typeof repo.importacao>>>): P.ImportacaoPonto => ({
  id: i.id,
  origem: i.origem as P.OrigemPonto,
  fonte: i.fonte as P.FontePonto,
  relogioNome,
  geradoEm: i.geradoEm?.toISOString() ?? null,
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
  const [lista, temExemplo, relogios] = await Promise.all([repo.importacoes(empresaId), repo.temExemplo(empresaId), relogiosEDesativar(perfil)]);
  return { importacoes: lista.map(linhaImportacao), temExemplo, podeImportar: podeImportar(perfil), hoje: diaNegocio(new Date()), ...relogios };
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

/** Lê o AFD da fonte e grava, numa transação com a trava do ponto da empresa. Erro que impede usar o arquivo: 400, nada gravado. */
export async function importar(perfil: PerfilSessao, arquivo: LoteDaFonte): Promise<P.ImportacaoResultado> {
  const r = await banco.transaction(async (tx) => {
    await repo.travarPonto(tx, perfil.empresa.id);
    return gravar(tx, perfil, arquivo);
  });
  return resultado(perfil.empresa.id, r);
}

type Gravacao = { id: string; erros: P.ErroLinhaAfd[]; avisoTrailer: string | null };

async function resultado(empresaId: string, r: Gravacao): Promise<P.ImportacaoResultado> {
  const gravada = await repo.importacao(banco, empresaId, r.id);
  return { importacao: linhaImportacao(gravada!), erros: r.erros.slice(0, MAX_ERROS_DEVOLVIDOS), avisoTrailer: r.avisoTrailer };
}

/** Grava o lote de qualquer fonte, dentro de uma transação que já tem a trava do ponto (travarPonto). */
async function gravar(tx: TransacaoBanco, perfil: PerfilSessao, arquivo: LoteDaFonte): Promise<Gravacao> {
  const leitura = arquivo.leitura;
  if (leitura.problema) throw invalido(leitura.problema);
  // O cabeçalho completa o número do REP com zeros à esquerda (17 posições).
  const repNumero = leitura.repNumero!.padStart(17, "0");
  const empregadorDoc = leitura.empregadorDoc!;
  if (arquivo.origem === "relogio" && repNumero === REP_EXEMPLO) {
    throw invalido("Este é um arquivo de exemplo: use \"Gerar exemplo\" em vez de importar.");
  }
  const empresaId = perfil.empresa.id;
  const chaves = chavesDadosPessoais();
  // Arquivo do relógio: o relógio escolhido tem de ser o do cabeçalho (mesmo empregador e mesmo REP). Com REP-P o número do REP é o
  // mesmo em toda instalação: é o cadastro que diz de qual loja é o arquivo.
  let fonte = FONTE_EXEMPLO;
  if (arquivo.origem === "relogio") {
    const r = arquivo.relogioId ? await repo.relogio(tx, empresaId, arquivo.relogioId) : null;
    if (!r || !r.ativo) throw invalido("Escolha um relógio cadastrado e ativo.");
    if (r.empregadorDoc !== empregadorDoc) {
      throw invalido(
        `Este arquivo é do ${documentoParaTela(empregadorDoc)}, e o relógio "${r.nome}" é do ${documentoParaTela(r.empregadorDoc)}. Confira o relógio escolhido.`
      );
    }
    if (r.repNumero !== repNumero) {
      throw invalido(`Este arquivo é do REP ${repNumero}, e o relógio "${r.nome}" é do REP ${r.repNumero}. Confira o relógio escolhido.`);
    }
    fonte = { relogioId: r.id };
  }
  // Batida com data depois de hoje (relógio com data errada) não entra: vira linha com erro. O período do cabeçalho não passa de hoje
  // nem do dia em que o arquivo foi gerado, senão marcaria dias que ainda não aconteceram como "cobertos" (e todo mundo sem marcação).
  const hojeNoServidor = diaNegocio(new Date());
  const hoje = leitura.geradoEm && leitura.geradoEm.data < hojeNoServidor ? leitura.geradoEm.data : hojeNoServidor;
  const futuras = leitura.batidas.filter((b) => b.data > hojeNoServidor);
  const validas = leitura.batidas.filter((b) => b.data <= hojeNoServidor);
  const erros = [...leitura.erros, ...futuras.map((b) => ({ linha: b.linha, motivo: "Data depois de hoje: confira o relógio." }))].sort(
    (a, b) => a.linha - b.linha
  );
  const datas = validas.map((b) => b.data).sort();
  const limitar = (d: string | null) => (d && d > hoje ? hoje : d);
  const periodoAte = limitar(leitura.periodoAte ?? datas.at(-1) ?? null);
  const de = limitar(leitura.periodoDe ?? datas[0] ?? null);
  const periodoDe = de && periodoAte && de > periodoAte ? periodoAte : de;
  const comHash = validas.map((b) => ({ b, registroHash: hmacDoPonto(chaves, b.bruta) }));

  {
    // Com o mesmo CNPJ e REP em duas lojas (REP-P), a conferência do cabeçalho não pega o relógio trocado: a linha igual já gravada
    // por outro relógio pega (a batida duplicada não sairia mais, porque nada se apaga).
    if (fonte.relogioId !== null && (await repo.linhasDeOutroRelogio(tx, empresaId, fonte.relogioId, comHash.map((x) => x.registroHash)))) {
      throw invalido("Batidas deste arquivo já entraram por outro relógio. Confira se o relógio escolhido é o desta loja.");
    }
    const gravadas = await repo.jaGravadas(tx, empresaId, fonte, comHash.map((x) => x.b.nsr));
    const novas = comHash.filter((x) => !gravadas.has(x.b.nsr));
    // Relógio e exemplo não se misturam no mesmo dia: nem nos dias das batidas novas, nem nos dias que o período do cabeçalho
    // declara cobertos (um dia de exemplo sem batida real dentro do período passaria a contar como "do relógio").
    if (arquivo.origem === "relogio") {
      const dias = [periodoDe, periodoAte, ...novas.map((x) => x.b.data)].filter((d): d is string => !!d).sort();
      const comExemplo = dias.length ? await repo.diasComExemplo(tx, empresaId, dias[0]!, dias.at(-1)!) : new Set<string>();
      const choca = [...comExemplo].sort()[0];
      if (choca) {
        throw invalido(
          `O dia ${choca.split("-").reverse().join("/")} tem dados de exemplo. Apague o exemplo antes de importar o arquivo do relógio.`
        );
      }
    }
    const repetidas = comHash.filter((x) => gravadas.get(x.b.nsr) === x.registroHash).length;
    const divergentes = comHash.length - novas.length - repetidas;
    const imp = await repo.inserirImportacao(tx, empresaId, {
      origem: arquivo.origem,
      fonte: arquivo.fonte,
      relogioId: fonte.relogioId,
      empregadorDoc,
      geradoEm: leitura.geradoEm ? new Date(leitura.geradoEm.instante) : null,
      arquivoNome: arquivo.nome.slice(0, 200),
      arquivoHash: hmacDoPonto(chaves, arquivo.conteudo),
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
      linhasComErro: erros.length,
      avisosCrc: leitura.avisosCrc,
      avisosHash: avisosDeHash(validas),
      importadoPor: perfil.usuarioId
    });
    await repo.inserirBatidas(
      tx,
      empresaId,
      imp.id,
      novas.map(({ b, registroHash }) => ({
        origem: arquivo.origem,
        relogioId: fonte.relogioId,
        empregadorDoc,
        repNumero,
        nsr: b.nsr,
        tipoRegistro: b.tipo,
        data: b.data,
        hora: b.hora,
        fuso: b.fuso,
        cpfCifrado: cifrar(chaves, b.cpf, CTX_CPF_BATIDA),
        cpfHash: hashBusca(chaves, "cpf", b.cpf),
        registroHash,
        repHashCifrado: b.repHash && cifrar(chaves, b.repHash, CTX_REP_HASH)
      }))
    );
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "dp_ponto_importacoes",
      entidadeId: imp.id,
      acao: "criou",
      depois: { origem: arquivo.origem, relogioId: fonte.relogioId, arquivo: arquivo.nome, repNumero, novas: novas.length, repetidas, divergentes }
    });
    return { id: imp.id, erros, avisoTrailer: leitura.avisoTrailer };
  }
}

export async function importarArquivo(perfil: PerfilSessao, corpo: unknown) {
  exigirImportar(perfil);
  const e = P.importacaoEnvioSchema.parse(corpo);
  return importar(perfil, loteDoArquivo(e.relogioId, e.nome, e.conteudo));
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
  // Tudo dentro da trava do ponto e na mesma transação da gravação: o NSR e o hash seguintes, os dias livres e a gravação não correm
  // com outra geração nem com uma importação do relógio.
  const r = await banco.transaction(async (tx) => {
    await repo.travarPonto(tx, empresaId);
    const nsr = await repo.maiorNsr(tx, empresaId, FONTE_EXEMPLO);
    const cifrado = await repo.ultimoHashCifrado(tx, empresaId, FONTE_EXEMPLO);
    const anterior = cifrado && decifrar(chaves, cifrado, CTX_REP_HASH);
    const exemplo = await repo.diasComExemplo(tx, empresaId, e.de, e.ate);
    const relogio = await repo.diasComRelogio(tx, empresaId, e.de, e.ate);
    // Exemplo só em dia sem nada do relógio: o simulado nunca se mistura com o real na conta do dia.
    const livres = dias.filter((d) => !exemplo.has(d) && !relogio.tem(d));
    if (!livres.length) throw invalido("Esses dias já têm exemplo ou ponto do relógio. Escolha dias sem ponto (ou apague o exemplo).");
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
    const nome = `AFD de exemplo ${livres[0]} a ${livres.at(-1)}`;
    return gravar(tx, perfil, loteDoExemplo(nome, conteudo));
  });
  return resultado(empresaId, r);
}

export async function apagarExemplo(perfil: PerfilSessao) {
  exigirImportar(perfil);
  const empresaId = perfil.empresa.id;
  return banco.transaction(async (tx) => {
    await repo.travarPonto(tx, empresaId);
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
    return { ajustes: apagados.ajustes, batidas: apagados.batidas, importacoes: apagados.importacoes };
  });
}
