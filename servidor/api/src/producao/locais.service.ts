import { randomUUID } from "node:crypto";
import {
  ACAO_GERAL,
  VINCULOS_EMPRESA,
  chaveDoCargo,
  chaveDoNomeLocal,
  conferirLocal,
  regrasComPadrao,
  type LocaisProducaoResposta,
  type LocalProducao,
  type LocalProducaoEntrada,
  type ModeloLocal,
  type PerfilSessao,
  type TratamentoVinculo,
  type VinculoEmpresa
} from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { banco } from "../banco/conexao.ts";
import { conflito, ErroDominio } from "../erros.ts";
import { documento } from "../fichas/producao-produto.repository.ts";
import { exigirEditarParametros, exigirVerParametros, podeEditarParametros } from "./parametros-custo.service.ts";
import {
  atualizarLocal,
  copiaFeita,
  excluirLocal,
  inserirLocal,
  listarEquipe,
  listarLocais,
  listarRegras,
  marcarCopia,
  obterLocal,
  trocarEquipe,
  trocarRegras,
  usosDosLocais,
  type LinhaLocal
} from "./locais.repository.ts";

// MER - Locais de Produção (migração para React, entrega 2, 08/12/2026; 0055). Quem vê e quem grava: os mesmos dos parâmetros de custo
// (vê quem vê produtos ou a produção; grava quem edita produtos). Toda rota confere sessão, permissão e empresa (a da sessão).
const TELA_NO_MENU = "#/saidas-mercadorias/cadastros-geral-producao/producao-locais";
const invalido = (mensagem: string, campo: string) => new ErroDominio(mensagem, 400, "LOCAL_INVALIDO", { campo });
const naoEncontrado = () => new ErroDominio("Local de produção não encontrado.", 404, "NAO_ENCONTRADO");
const VINCULOS = new Set<string>(VINCULOS_EMPRESA.map(([v]) => v));
const MODELOS = new Set<string>(["unificada", "individual"]);
const TRATAMENTOS = new Set<string>(["transferencia", "compra_venda"]);

/**
 * As unidades da empresa (Configurações › Empresa), pelo id: a lista do documento do Compras; sem lista mas com a empresa cadastrada,
 * a matriz ("emp-matriz"), como o site faz. Fonte única no servidor (a Produção do Produto também usa).
 */
export function idsDasUnidades(compras: unknown): string[] {
  const c = compras as { empresas?: unknown; empresa?: unknown } | null;
  if (Array.isArray(c?.empresas)) return (c.empresas as { id?: unknown }[]).map((e) => String(e.id)).filter(Boolean);
  return c?.empresa ? ["emp-matriz"] : [];
}
const unidades = async (empresaId: string) => idsDasUnidades(await documento(empresaId, "cicluz-compras-v1"));

/* ---------- Cópia única do documento antigo (cicluz-producao-v1) ---------- */
type LocalDoc = { id?: unknown; nome?: unknown; localId?: unknown; empresaId?: unknown; modelo?: unknown; atende?: unknown; ativo?: unknown };
const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

/**
 * Traz, uma vez por empresa e por parte, o que a tela antiga guardou: as cozinhas (com o mesmo id: a Produção do Produto aponta para
 * elas), a regra por vínculo e a equipe. Só o que é válido entra; o documento fica como estava (nada é apagado). A marca fica em
 * producao_copias_documento, na mesma transação: duas requisições juntas não copiam duas vezes.
 */
async function trazerDoDocumento(empresaId: string): Promise<void> {
  const faltam = { locais: !(await copiaFeita(empresaId, "locais")), regras: !(await copiaFeita(empresaId, "regras-vinculo")), equipe: !(await copiaFeita(empresaId, "equipe")) };
  if (!faltam.locais && !faltam.regras && !faltam.equipe) return;
  const doc = (await documento(empresaId, "cicluz-producao-v1")) as { locaisProducao?: unknown; parametros?: { regrasVinculo?: unknown; equipe?: unknown } } | null;
  const locais = (Array.isArray(doc?.locaisProducao) ? (doc.locaisProducao as LocalDoc[]) : [])
    .map((l) => ({ id: texto(l.id), nome: texto(l.nome), localId: texto(l.localId), unidadeId: texto(l.empresaId), modelo: texto(l.modelo), atende: Array.isArray(l.atende) ? l.atende.map(texto).filter((x): x is string => Boolean(x)) : [], ativo: l.ativo !== false }))
    // Cozinha sem "onde fica" (cadastro antigo incompleto) também vem, com o lugar vazio: a tela pede para completar ao editar.
    .filter((l): l is typeof l & { id: string; nome: string } => Boolean(l.id && l.nome && l.nome.length >= 2));
  const regrasDoc = (doc?.parametros?.regrasVinculo ?? {}) as Record<string, unknown>;
  const regras = Object.entries(regrasDoc)
    .filter(([v, t]) => VINCULOS.has(v) && (t === "" || (typeof t === "string" && TRATAMENTOS.has(t))))
    .map(([vinculo, t]) => ({ vinculo, tratamento: t ? String(t) : null }));
  const equipeDoc = (doc?.parametros?.equipe ?? {}) as Record<string, unknown>;
  const equipe = [...new Map(Object.entries(equipeDoc)
    .map(([k, n]) => [chaveDoCargo(k), Number(n)] as const)
    .filter(([k, n]) => k && Number.isInteger(n) && n >= 1 && n <= 200)).entries()].map(([cargoNome, pessoas]) => ({ cargoNome, pessoas }));

  await banco.transaction(async (tx) => {
    if (faltam.locais && (await marcarCopia(tx, empresaId, "locais", locais.length))) {
      for (const l of locais) {
        // Nome repetido no documento: o segundo não entra (o banco não deixa); fica no documento.
        await inserirLocal(tx, empresaId, l.id, {
          nome: l.nome, nomeChave: chaveDoNomeLocal(l.nome), localId: l.localId ?? "", unidadeId: l.unidadeId,
          modelo: l.modelo && MODELOS.has(l.modelo) ? l.modelo : "individual", atende: l.modelo === "unificada" ? l.atende : [], ativo: l.ativo, atualizadoPor: "copia-do-documento"
        });
      }
    }
    if (faltam.regras && (await marcarCopia(tx, empresaId, "regras-vinculo", regras.length)) && regras.length) await trocarRegras(tx, empresaId, regras, "copia-do-documento");
    if (faltam.equipe && (await marcarCopia(tx, empresaId, "equipe", equipe.length)) && equipe.length) await trocarEquipe(tx, empresaId, equipe, "copia-do-documento");
  });
}

/* ---------- Leitura ---------- */
function paraResposta(l: LinhaLocal, usos: Map<string, number>): LocalProducao {
  return { id: l.id, nome: l.nome, localId: l.localId, unidadeId: l.unidadeId, modelo: l.modelo as ModeloLocal, atende: l.atende, ativo: l.ativo, versao: l.versao, usos: usos.get(l.id) ?? 0 };
}

export async function obterLocaisProducao(perfil: PerfilSessao): Promise<LocaisProducaoResposta> {
  exigirVerParametros(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  const [locais, usos, regras, equipe] = await Promise.all([listarLocais(empresaId), usosDosLocais(empresaId), listarRegras(empresaId), listarEquipe(empresaId)]);
  return {
    locais: locais.map((l) => paraResposta(l, usos)),
    regras: regrasComPadrao(Object.fromEntries(regras.map((r) => [r.vinculo, (r.tratamento ?? "") as TratamentoVinculo | ""])) as Partial<Record<VinculoEmpresa, TratamentoVinculo | "">>),
    equipe: Object.fromEntries(equipe.map((e) => [e.cargoNome, e.pessoas])),
    podeEditar: podeEditarParametros(perfil)
  };
}

/** A cozinha existe nesta empresa? (para a Produção do Produto conferir a escolha). */
export async function localDaEmpresa(empresaId: string, id: string): Promise<LinhaLocal | null> {
  await trazerDoDocumento(empresaId);
  return obterLocal(empresaId, id);
}

/* ---------- Gravação ---------- */
async function conferir(empresaId: string, entrada: LocalProducaoEntrada, id?: string) {
  const [existentes, empresas] = await Promise.all([listarLocais(empresaId), unidades(empresaId)]);
  const msg = conferirLocal(entrada, { id, existentes, empresas });
  if (msg) throw invalido(msg, msg.includes("nome") ? "nome" : msg.includes("atende") || msg.includes("marcada") ? "atende" : "unidadeId");
  // Sem unidades cadastradas, o local fica sem unidade (como antes); na individual, a lista "atende" não vale.
  return {
    nome: entrada.nome.trim(), nomeChave: chaveDoNomeLocal(entrada.nome), localId: entrada.localId,
    unidadeId: empresas.length ? entrada.unidadeId : null, modelo: entrada.modelo,
    atende: empresas.length && entrada.modelo === "unificada" ? [...new Set(entrada.atende)] : [], ativo: entrada.ativo
  };
}
const nomeRepetido = (e: unknown) => (e as { code?: string; cause?: { code?: string } })?.code === "23505" || (e as { cause?: { code?: string } })?.cause?.code === "23505";
const contar = async (perfil: PerfilSessao, acao: string) => {
  await acaoFeita(perfil, acao, 1).catch(() => undefined);
  await acaoFeita(perfil, ACAO_GERAL, 1, new Date(), TELA_NO_MENU).catch(() => undefined);
};

export async function criarLocalProducao(perfil: PerfilSessao, entrada: LocalProducaoEntrada): Promise<LocalProducao> {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  const dados = await conferir(empresaId, entrada);
  const id = "lp-" + randomUUID();
  if (!(await inserirLocal(banco, empresaId, id, { ...dados, atualizadoPor: perfil.usuarioId }))) throw invalido(`Já existe um local de produção com o nome "${dados.nome}".`, "nome");
  await contar(perfil, "producao:salvar-local");
  return paraResposta((await obterLocal(empresaId, id))!, new Map());
}

export async function editarLocalProducao(perfil: PerfilSessao, id: string, entrada: LocalProducaoEntrada & { versao: number }): Promise<LocalProducao> {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  if (!(await obterLocal(empresaId, id))) throw naoEncontrado();
  const dados = await conferir(empresaId, entrada, id);
  let gravou = false;
  try {
    gravou = await atualizarLocal(empresaId, id, entrada.versao, { ...dados, atualizadoPor: perfil.usuarioId });
  } catch (e) {
    if (nomeRepetido(e)) throw invalido(`Já existe um local de produção com o nome "${dados.nome}".`, "nome");
    throw e;
  }
  if (!gravou) throw conflito("Outra pessoa salvou este local antes de você. A tela foi atualizada: confira e salve de novo.", "VERSAO_DESATUALIZADA");
  await contar(perfil, "producao:salvar-local");
  return paraResposta((await obterLocal(empresaId, id))!, await usosDosLocais(empresaId));
}

/** Excluir só o que nenhum produto usa; usado, a pessoa inativa (nada se perde). */
export async function excluirLocalProducao(perfil: PerfilSessao, id: string): Promise<void> {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  const local = await obterLocal(empresaId, id);
  if (!local) throw naoEncontrado();
  const usos = (await usosDosLocais(empresaId)).get(id) ?? 0;
  if (usos) throw invalido(`Este local é usado por ${usos === 1 ? "1 produto" : `${usos} produtos`} (MER - Produção do Produto). Inative em vez de excluir.`, "id");
  await excluirLocal(empresaId, id);
}

export async function salvarRegrasVinculo(perfil: PerfilSessao, regras: Partial<Record<VinculoEmpresa, TratamentoVinculo | "">>) {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  const linhas = Object.entries(regras).map(([vinculo, t]) => ({ vinculo, tratamento: t || null }));
  await banco.transaction((tx) => trocarRegras(tx, empresaId, linhas, perfil.usuarioId));
  await contar(perfil, "producao:regras-vinculo");
  return obterLocaisProducao(perfil);
}

export async function salvarEquipe(perfil: PerfilSessao, equipe: Record<string, number>) {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  // Vazio ou 0: o cargo não limita o cronograma (não é guardado). O mesmo nome em caixas diferentes vira um só (vale o último).
  const linhas = [...new Map(Object.entries(equipe).filter(([, n]) => n > 0).map(([k, n]) => [chaveDoCargo(k), n] as const)).entries()].map(([cargoNome, pessoas]) => ({ cargoNome, pessoas }));
  await banco.transaction((tx) => trocarEquipe(tx, empresaId, linhas, perfil.usuarioId));
  await contar(perfil, "producao:equipe");
  return obterLocaisProducao(perfil);
}
