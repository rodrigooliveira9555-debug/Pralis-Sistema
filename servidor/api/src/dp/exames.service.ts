import { randomUUID } from "node:crypto";
import { Admissao as A, diaNegocio, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { chavesDadosPessoais } from "../cripto/chaves.ts";
import { cifrar, decifrar, type ChavesDadosPessoais } from "../cripto/dados-pessoais.ts";
import { conflito, ErroDominio } from "../erros.ts";
import * as repo from "./admissao.repository.ts";
import * as pessoas from "./colaboradores.repository.ts";
import { exigirSaude, naoEncontrado } from "./colaboradores.service.ts";
import { vencimentoDoExame } from "./exames-cargo.service.ts";

// DES - Exames Ocupacionais (DP bloco 05a). Os 5 tipos no servidor (decisão do Marco, 06/12/2026). Ler e gravar é de quem edita
// pessoas E vê dado de saúde (bloco 02; o administrador sempre): o encaminhamento tem CPF, RG e a aptidão. Cada leitura fica na auditoria. O documento vai cifrado (D-02); as colunas abertas são
// só o que a trava da admissão lê (tipo, agenda, data, hora, resultado).

const CTX_EXAME = "colaboradores.exame";
const hoje = () => diaNegocio(new Date());

const naoAchado = () => new ErroDominio("Exame não encontrado. Recarregue a lista.", 404, "EXAME_NAO_ENCONTRADO");
const mudouAntes = () => conflito("Outro aparelho mudou este exame agora. Recarregue e confira antes de gravar.", "EXAME_VERSAO");
const aptoTravado = (nome: string) =>
  new ErroDominio(
    `Este APTO já liberou as próximas etapas de ${nome}. Para preservar o histórico da admissão, ele não pode ser alterado nem excluído.`,
    400,
    "EXAME_APTO_TRAVADO"
  );

function gravado(chaves: ChavesDadosPessoais, l: repo.LinhaExame): A.ExameGravado {
  return {
    id: l.id,
    colaboradorId: l.colaboradorId,
    tipo: l.tipo as A.TipoExame,
    agenda: l.agenda as A.AgendaExame,
    data: l.data,
    hora: l.hora,
    resultado: l.resultado as A.ResultadoExame,
    resultadoEm: l.resultadoEm ? l.resultadoEm.toISOString() : null,
    venceEm: l.venceEm,
    versao: l.versao,
    criadoEm: l.criadoEm.toISOString(),
    atualizadoEm: l.atualizadoEm.toISOString(),
    dados: JSON.parse(decifrar(chaves, l.dadosCifrados, CTX_EXAME)) as A.DadosExame
  };
}

export async function listar(perfil: PerfilSessao): Promise<A.ExamesResposta> {
  exigirSaude(perfil);
  const chaves = chavesDadosPessoais();
  const linhas = await repo.examesDaEmpresa(perfil.empresa.id);
  const exames = linhas.map((l) => gravado(chaves, l));
  // Log de cada acesso a dado de saúde (plano GP §0.6): quem leu, quando e quantos exames e pessoas vieram.
  await registrarAuditoria(banco, {
    empresaId: perfil.empresa.id,
    atorId: perfil.usuarioId,
    entidade: "colaborador_exames",
    entidadeId: "lista",
    acao: "visualizou",
    depois: { exames: exames.length, colaboradores: new Set(exames.map((e) => e.colaboradorId)).size }
  });
  return { hoje: hoje(), exames };
}

// O APTO admissional deixa de poder mudar quando a pessoa já seguiu: período de teste registrado ou já ativada.
async function jaAvancou(tx: TransacaoBanco, empresaId: string, pessoa: { id: string; situacao: string }) {
  return pessoa.situacao !== "candidato" || !!(await repo.periodo(tx, empresaId, pessoa.id));
}
const ehAptoAdmissional = (e: { tipo: string; resultado: string }) => e.tipo === "admissional" && e.resultado === "apto";

// Regras de quem grava: a pessoa existe; o admissional é de candidato; o APTO que liberou etapas não muda; um APTO por pessoa.
async function conferir(tx: TransacaoBanco, empresaId: string, envio: A.GravacaoExame, antes: repo.LinhaExame | null) {
  const pessoa = await pessoas.colaborador(tx, empresaId, envio.colaboradorId, true);
  if (!pessoa) throw naoEncontrado();
  if (antes && antes.colaboradorId !== envio.colaboradorId && antes.resultado !== "aguardando") {
    throw new ErroDominio("Este exame já tem resultado: para outra pessoa, lance outro exame.", 400, "EXAME_PESSOA_TRAVADA");
  }
  const novoAdmissional = envio.tipo === "admissional" && (!antes || antes.tipo !== "admissional" || antes.colaboradorId !== envio.colaboradorId);
  if (novoAdmissional && pessoa.situacao !== "candidato") {
    throw new ErroDominio(
      "Exame ADMISSIONAL é para candidatos em admissão; use outro tipo para colaboradores já cadastrados.",
      400,
      "EXAME_ADMISSIONAL_SO_CANDIDATO"
    );
  }
  if (antes && ehAptoAdmissional(antes) && !ehAptoAdmissional(envio) && (await jaAvancou(tx, empresaId, pessoa))) throw aptoTravado(pessoa.nome);
  if (ehAptoAdmissional(envio) && !(antes && ehAptoAdmissional(antes))) {
    const ja = await repo.aptoAdmissional(tx, empresaId, envio.colaboradorId);
    if (ja && ja.id !== antes?.id) throw conflito(`${pessoa.nome} já possui exame admissional APTO.`, "EXAME_APTO_REPETIDO");
  }
  return pessoa;
}

const auditado = (e: { colaboradorId: string; tipo: string; agenda: string; data: string | null; hora: string | null; resultado: string }) => ({
  colaboradorId: e.colaboradorId,
  tipo: e.tipo,
  agenda: e.agenda,
  data: e.data,
  hora: e.hora,
  resultado: e.resultado
});

export async function gravar(perfil: PerfilSessao, id: string | null, corpo: unknown): Promise<{ id: string } & A.ExamesResposta> {
  exigirSaude(perfil);
  const envio = A.gravacaoExameSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  const chaves = chavesDadosPessoais();
  const exameId = await banco.transaction(async (tx) => {
    const antes = id ? await repo.exame(tx, empresaId, id, true) : null;
    if (id && !antes) throw naoAchado();
    if (id ? envio.versao === null || antes!.versao !== envio.versao : envio.versao !== null) throw mudouAntes();
    await conferir(tx, empresaId, envio, antes);
    const mudouResultado = !antes || antes.resultado !== envio.resultado;
    const campos = {
      colaboradorId: envio.colaboradorId,
      tipo: envio.tipo,
      agenda: envio.agenda,
      data: envio.data,
      hora: envio.hora,
      resultado: envio.resultado,
      resultadoEm: envio.resultado === "aguardando" ? null : mudouResultado ? new Date() : antes!.resultadoEm,
      // Bloco 06: próximo periódico (data do ASO ou APTO + periodicidade do cargo da pessoa hoje).
      venceEm: await vencimentoDoExame(tx, empresaId, envio),
      dadosCifrados: cifrar(chaves, JSON.stringify(envio.dados), CTX_EXAME)
    };
    const novoId = id ?? randomUUID();
    if (antes) {
      if (!(await repo.atualizarExame(tx, empresaId, novoId, antes.versao, campos))) throw mudouAntes();
    } else if (!(await repo.inserirExame(tx, { empresaId, id: novoId, criadoPor: perfil.usuarioId, ...campos }))) {
      throw conflito("Esta pessoa já possui exame admissional APTO.", "EXAME_APTO_REPETIDO");
    }
    // Sem CPF, RG nem dados da guia na auditoria: só o que a trava lê.
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "colaborador_exames",
      entidadeId: novoId,
      acao: antes ? "alterou" : "criou",
      antes: antes ? auditado(antes) : null,
      depois: auditado(envio)
    });
    return novoId;
  });
  return { id: exameId, ...(await listar(perfil)) };
}

// Excluir o exame lançado por engano. O APTO admissional que já liberou etapas fica (histórico da admissão).
export async function excluir(perfil: PerfilSessao, id: string, versao: number): Promise<A.ExamesResposta> {
  exigirSaude(perfil);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    const antes = await repo.exame(tx, empresaId, id, true);
    if (!antes) throw naoAchado();
    if (antes.versao !== versao) throw mudouAntes();
    const pessoa = await pessoas.colaborador(tx, empresaId, antes.colaboradorId, true);
    if (pessoa && ehAptoAdmissional(antes) && (await jaAvancou(tx, empresaId, pessoa))) throw aptoTravado(pessoa.nome);
    if (!(await repo.apagarExame(tx, empresaId, id, versao))) throw mudouAntes();
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "colaborador_exames",
      entidadeId: id,
      acao: "desativou",
      antes: auditado(antes),
      motivo: "Exame excluído do histórico"
    });
  });
  return listar(perfil);
}
