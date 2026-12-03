import {
  Conplus,
  type PerfilSessao
} from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { tem } from "../auth/permissoes.ts";
import { banco } from "../banco/conexao.ts";
import { chavesDadosPessoais } from "../cripto/chaves.ts";
import { cifrar, decifrar, hashBusca } from "../cripto/dados-pessoais.ts";
import { ErroDominio, proibido } from "../erros.ts";
import * as repo from "./conplus.repository.ts";

// Área ConPlus (troca por arquivo com o DP da ConPlus). Tudo é do administrador ou de quem tem conplus_operar: a planilha
// de colaboradores tem nome e CPF e a ConPlus pediu acesso restrito (resposta de 03/12/2026).

const CTX_NOME = "conplus_contratos.nome";
const CTX_CPF = "conplus_contratos.cpf";

function exigirAcesso(perfil: PerfilSessao) {
  if (perfil.papel !== "administrador" && !tem(perfil, "conplus_operar")) {
    throw proibido("A área ConPlus é do administrador ou de quem tem essa permissão.", "CONPLUS_SEM_ACESSO");
  }
}

const paraIso = (br: string) => (br ? `${br.slice(6, 10)}-${br.slice(3, 5)}-${br.slice(0, 2)}` : null);
const paraBr = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");

// ============================== Tabelas de códigos ==============================

export async function resumoCodigos(perfil: PerfilSessao): Promise<Conplus.CodigosResposta> {
  exigirAcesso(perfil);
  const linhas = await repo.resumoCodigos(perfil.empresa.id);
  return {
    tabelas: linhas.map((l) => ({
      tabela: l.tabela as Conplus.TabelaCodigos,
      cnpj: l.cnpj,
      total: Number(l.total),
      importadoEm: l.importadoEm ? new Date(l.importadoEm).toISOString() : "",
      importadoPor: l.importadoPor ?? ""
    }))
  };
}

export async function itensDaTabela(perfil: PerfilSessao, tabela: string): Promise<Conplus.ItensCodigosResposta> {
  exigirAcesso(perfil);
  if (!(Conplus.NOMES_TABELAS as string[]).includes(tabela)) throw new ErroDominio("Tabela desconhecida.", 404, "CONPLUS_TABELA_DESCONHECIDA");
  return { tabela: tabela as Conplus.TabelaCodigos, itens: await repo.itensDaTabela(perfil.empresa.id, tabela) };
}

export async function importarCodigos(perfil: PerfilSessao, envio: Conplus.ImportacaoCodigos) {
  exigirAcesso(perfil);
  const def = Conplus.TABELAS_CODIGOS[envio.tabela];
  if (envio.itens.some((x) => (def.porEmpresa ? x.cnpj === "" : x.cnpj !== ""))) {
    throw new ErroDominio(
      def.porEmpresa ? `A tabela ${def.titulo} é por empresa: todo item precisa do CNPJ.` : `A tabela ${def.titulo} vale para todas as empresas: sem CNPJ.`,
      400,
      "CONPLUS_TABELA_CNPJ"
    );
  }
  const chaves = new Set<string>();
  for (const x of envio.itens) {
    const k = x.cnpj + "|" + x.codigo;
    if (chaves.has(k)) throw new ErroDominio(`Código ${x.codigo} repetido no arquivo.`, 400, "CONPLUS_CODIGO_REPETIDO");
    chaves.add(k);
  }
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    const r = await repo.trocarTabela(tx, empresaId, envio.tabela, envio.itens, perfil.usuarioId);
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "conplus_codigos",
      entidadeId: envio.tabela,
      acao: "alterou",
      antes: { itens: r.antes },
      depois: { itens: r.depois, empresas: r.cnpjs.join(", ") || "todas" },
      motivo: "Tabela de códigos importada da ConPlus"
    });
  });
  return resumoCodigos(perfil);
}

// ============================== Contratos ==============================

type LinhaContrato = Awaited<ReturnType<typeof repo.contratos>>[number];

function abrirContrato(l: LinhaContrato): Conplus.ContratoConplus {
  const chaves = chavesDadosPessoais();
  return {
    id: l.id,
    cnpj: l.cnpj,
    contrato: l.contrato,
    nome: decifrar(chaves, l.nomeCifrado, CTX_NOME),
    cpf: decifrar(chaves, l.cpfCifrado, CTX_CPF),
    dataAdmissao: paraBr(l.dataAdmissao),
    dataDemissao: paraBr(l.dataDemissao),
    codigoEstab: l.codigoEstab,
    codigoTipoContrato: l.codigoTipoContrato,
    descrTipoContrato: l.descrTipoContrato,
    origem: l.origem === "manual" ? "manual" : "conplus",
    atualizadoEm: l.atualizadoEm.toISOString()
  };
}

export async function listarContratos(perfil: PerfilSessao): Promise<Conplus.ContratoConplus[]> {
  exigirAcesso(perfil);
  chavesDadosPessoais();
  return (await repo.contratos(perfil.empresa.id)).map(abrirContrato);
}

/** Grava (novo ou atualizado) cada contrato pela chave empresa + contrato. Devolve quantos novos, mudados e iguais. */
async function gravarContratos(perfil: PerfilSessao, itens: readonly Conplus.ContratoNovo[], origem: "conplus" | "manual") {
  const chaves = chavesDadosPessoais();
  const empresaId = perfil.empresa.id;
  const resultado: Conplus.ResultadoImportacaoContratos = { novos: 0, atualizados: 0, iguais: 0 };
  await banco.transaction(async (tx) => {
    const atuais = new Map((await repo.contratosPorChave(tx, empresaId)).map((l) => [l.cnpj + "|" + l.contrato, l]));
    for (const item of itens) {
      const atual = atuais.get(item.cnpj + "|" + item.contrato);
      const cpfBusca = hashBusca(chaves, "cpf", item.cpf);
      const campos = {
        dataAdmissao: paraIso(item.dataAdmissao),
        dataDemissao: paraIso(item.dataDemissao),
        codigoEstab: item.codigoEstab,
        codigoTipoContrato: item.codigoTipoContrato,
        descrTipoContrato: item.descrTipoContrato
      };
      if (atual) {
        const nomeAtual = decifrar(chaves, atual.nomeCifrado, CTX_NOME);
        const igual =
          atual.origem === origem &&
          atual.cpfBusca === cpfBusca &&
          nomeAtual === item.nome &&
          (Object.keys(campos) as (keyof typeof campos)[]).every((k) => atual[k] === campos[k]);
        if (igual) {
          resultado.iguais++;
          continue;
        }
        await repo.atualizarContrato(
          tx,
          atual.id,
          {
            cnpj: item.cnpj,
            contrato: item.contrato,
            nomeCifrado: cifrar(chaves, item.nome, CTX_NOME),
            cpfCifrado: cifrar(chaves, Conplus.formatarCpf(item.cpf), CTX_CPF),
            cpfBusca,
            ...campos,
            origem
          },
          perfil.usuarioId
        );
        resultado.atualizados++;
      } else {
        await repo.inserirContrato(
          tx,
          empresaId,
          {
            cnpj: item.cnpj,
            contrato: item.contrato,
            nomeCifrado: cifrar(chaves, item.nome, CTX_NOME),
            cpfCifrado: cifrar(chaves, Conplus.formatarCpf(item.cpf), CTX_CPF),
            cpfBusca,
            ...campos,
            origem
          },
          perfil.usuarioId
        );
        resultado.novos++;
      }
    }
    // Sem nome nem CPF na trilha: só quantos e de onde.
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "conplus_contratos",
      entidadeId: origem === "manual" ? `${itens[0]?.cnpj ?? ""}/${itens[0]?.contrato ?? ""}` : "importacao",
      acao: "alterou",
      antes: null,
      depois: { ...resultado, origem },
      motivo: origem === "manual" ? "Vínculo de contrato feito à mão" : "Planilha de colaboradores ativos da ConPlus"
    });
  });
  return resultado;
}

export async function importarContratos(perfil: PerfilSessao, envio: { itens: Conplus.ContratoNovo[] }) {
  exigirAcesso(perfil);
  const vistos = new Set<string>();
  for (const x of envio.itens) {
    const k = x.cnpj + "|" + x.contrato;
    if (vistos.has(k)) throw new ErroDominio(`Contrato ${x.contrato} repetido no arquivo.`, 400, "CONPLUS_CONTRATO_REPETIDO");
    vistos.add(k);
  }
  return gravarContratos(perfil, envio.itens, "conplus");
}

export async function vincularContrato(perfil: PerfilSessao, envio: Pick<Conplus.ContratoNovo, "cnpj" | "contrato" | "nome" | "cpf">) {
  exigirAcesso(perfil);
  const existente = (await repo.contratos(perfil.empresa.id)).find((l) => l.cnpj === envio.cnpj && l.contrato === envio.contrato);
  // O que veio da planilha da ConPlus é a fonte: o vínculo à mão só cobre contrato que ainda não está nela.
  if (existente?.origem === "conplus") {
    throw new ErroDominio("Este contrato já veio da planilha da ConPlus. Corrija lá e importe de novo.", 409, "CONPLUS_CONTRATO_DA_PLANILHA");
  }
  const item: Conplus.ContratoNovo = { ...envio, dataAdmissao: "", dataDemissao: "", codigoEstab: "", codigoTipoContrato: "", descrTipoContrato: "" };
  return gravarContratos(perfil, [item], "manual");
}

// ============================== Eventos do mês ==============================

type LinhaEvento = Awaited<ReturnType<typeof repo.eventos>>[number];
const paraLancamento = (l: LinhaEvento): Conplus.LancamentoConplus => ({
  id: l.id,
  cnpj: l.cnpj,
  periodo: l.periodo,
  contrato: l.contrato,
  seq: l.seq,
  evento: l.evento,
  referencia: Conplus.deCentesimos(l.referenciaCentesimos),
  valor: Conplus.deCentesimos(l.valorCentavos),
  criadoEm: l.criadoEm.toISOString()
});

export async function listarEventos(perfil: PerfilSessao, cnpj: string, periodo: number) {
  exigirAcesso(perfil);
  return (await repo.eventos(perfil.empresa.id, cnpj, periodo)).map(paraLancamento);
}

export async function lancarEvento(perfil: PerfilSessao, envio: Conplus.LancamentoNovo) {
  exigirAcesso(perfil);
  const empresaId = perfil.empresa.id;
  return banco.transaction(async (tx) => {
    const seq = await repo.proximoSeq(tx, empresaId, envio.cnpj, envio.periodo, envio.contrato);
    const linha = await repo.inserirEvento(tx, {
      empresaId,
      cnpj: envio.cnpj,
      periodo: envio.periodo,
      contrato: envio.contrato,
      seq,
      evento: envio.evento,
      referenciaCentesimos: Conplus.centesimos(envio.referencia),
      valorCentavos: Conplus.centesimos(envio.valor),
      criadoPor: perfil.usuarioId
    });
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "conplus_eventos",
      entidadeId: linha.id,
      acao: "criou",
      depois: { cnpj: envio.cnpj, periodo: envio.periodo, contrato: envio.contrato, seq, evento: envio.evento, referencia: envio.referencia, valor: envio.valor }
    });
    return paraLancamento(linha);
  });
}

export async function apagarEvento(perfil: PerfilSessao, id: string) {
  exigirAcesso(perfil);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    const atual = await repo.evento(tx, empresaId, id);
    if (!atual) throw new ErroDominio("Lançamento não encontrado.", 404, "CONPLUS_EVENTO_NAO_ENCONTRADO");
    await repo.apagarEvento(tx, empresaId, id);
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "conplus_eventos",
      entidadeId: id,
      acao: "desativou",
      antes: paraLancamento(atual),
      motivo: "Lançamento apagado antes do envio (o SEQ não volta)"
    });
  });
  return { apagado: id };
}
