import { mascararCpf, Ponto as P, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco } from "../banco/conexao.ts";
import { ErroDominio, proibido } from "../erros.ts";
import { lugaresDaEmpresa } from "./postos.repository.ts";
import * as repo from "./ponto.repository.ts";
import { exigirImportar, exigirVer, invalido } from "./ponto.service.ts";

// Ponto (0068, revisão da #283): o cadastro de relógios. Cada relógio diz de qual empregador ele grava (CNPJ ou CPF do cabeçalho do AFD),
// o número do REP (no REP-P é o registro do programa no INPI, igual em toda instalação) e em que lugar está. É o relógio que separa as
// lojas: a importação confere o cabeçalho contra o relógio escolhido, a batida fica com a chave relógio + NSR e a cobertura do dia é
// por lugar (ponto-cobertura.ts). Cadastrar: quem importa o ponto. Desativar (nunca apagar): o administrador, com confirmação na tela.

/** CNPJ formatado; CPF (empregador pessoa física) sempre mascarado, inclusive em mensagem de erro. */
export function documentoParaTela(doc: string): string {
  if (doc.length === 14) return `CNPJ ${doc.slice(0, 2)}.${doc.slice(2, 5)}.${doc.slice(5, 8)}/${doc.slice(8, 12)}-${doc.slice(12)}`;
  return `CPF ${mascararCpf(doc)}`;
}

export const podeDesativarRelogio = (perfil: PerfilSessao) => perfil.papel === "administrador";

type Relogio = Awaited<ReturnType<typeof repo.relogios>>[number];

export function relogioParaTela(r: Relogio, nomeDoLugar: Map<string, string>): P.RelogioPonto {
  return {
    id: r.id,
    nome: r.nome,
    documento: documentoParaTela(r.empregadorDoc),
    repNumero: r.repNumero,
    localId: r.localId,
    localNome: nomeDoLugar.get(r.localId) ?? null,
    ativo: r.ativo
  };
}

/** Relógios e lugares para a tela de importações. */
export async function relogiosEDesativar(perfil: PerfilSessao) {
  const empresaId = perfil.empresa.id;
  const [lista, lugares] = await Promise.all([repo.relogios(banco, empresaId), lugaresDaEmpresa(empresaId)]);
  const nome = new Map(lugares.map((l) => [l.id, l.nome]));
  return {
    relogios: lista.map((r) => relogioParaTela(r, nome)),
    lugares: lugares.map((l) => ({ id: l.id, nome: l.nome, nivel: l.nivel })),
    podeDesativarRelogio: podeDesativarRelogio(perfil)
  };
}

export async function cadastrar(perfil: PerfilSessao, corpo: unknown): Promise<{ id: string }> {
  exigirImportar(perfil);
  const e = P.relogioEnvioSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  const lugares = await lugaresDaEmpresa(empresaId);
  if (!lugares.some((l) => l.id === e.localId)) throw invalido("Escolha o lugar onde o relógio fica.");
  return banco.transaction(async (tx) => {
    const id = await repo.inserirRelogio(tx, empresaId, { ...e, nome: e.nome.trim(), criadoPor: perfil.usuarioId });
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "dp_ponto_relogios",
      entidadeId: id,
      acao: "criou",
      depois: { nome: e.nome, documento: documentoParaTela(e.empregadorDoc), repNumero: e.repNumero, localId: e.localId }
    });
    return { id };
  });
}

export async function desativar(perfil: PerfilSessao, id: string): Promise<{ id: string }> {
  exigirVer(perfil);
  if (!podeDesativarRelogio(perfil)) throw proibido("Desativar relógio é do administrador.", "PONTO_SEM_ACESSO");
  const empresaId = perfil.empresa.id;
  return banco.transaction(async (tx) => {
    // Mesma trava da importação: o relógio não sai no meio de um arquivo dele sendo gravado.
    await repo.travarPonto(tx, empresaId);
    if (!(await repo.desativarRelogio(tx, empresaId, id))) {
      throw new ErroDominio("Relógio não encontrado ou já desativado.", 404, "PONTO_RELOGIO_NAO_ENCONTRADO");
    }
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "dp_ponto_relogios",
      entidadeId: id,
      acao: "desativou",
      motivo: "Desativou o relógio (as batidas dele continuam gravadas)."
    });
    return { id };
  });
}
