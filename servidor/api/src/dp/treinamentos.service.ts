import { randomUUID } from "node:crypto";
import { diaNegocio, Treinamentos as T, type PerfilSessao } from "@cicluz/shared";
import { violouUnico } from "../acessos/acessos.service.ts";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco } from "../banco/conexao.ts";
import { conflito, ErroDominio, proibido } from "../erros.ts";
import { podeEditar, podeVer } from "./colaboradores.service.ts";
import * as repo from "./treinamentos.repository.ts";

// Capacitação (DP bloco 15.1, 0061): o cadastro de treinamentos (link do vídeo + quiz) e quem fez, com data e nota. Ver: quem vê ou
// edita pessoas. Cadastrar e lançar: quem edita pessoas. O servidor corrige o quiz; a tela nunca manda a nota. Sem apagar: o
// treinamento se desativa e o registro fica (outra tentativa é outro registro). Nada aprova, reprova ou pune: a regra de aprovação
// (nota mínima, tentativas) ainda não foi definida (PROJECT_BRAIN 11).

const semAcesso = () => proibido("A capacitação é de quem vê pessoas.", "TREINAMENTOS_SEM_ACESSO");
const invalido = (erros: string[]) => new ErroDominio(erros.join(" "), 400, "TREINAMENTO_INVALIDO");
const mudouAntes = () => conflito("Outro aparelho mudou este treinamento agora. Feche e abra de novo.", "TREINAMENTO_VERSAO");
const repetido = () => conflito("Já existe um treinamento ativo com este título. Edite o existente.", "TREINAMENTO_REPETIDO");
const naoEncontrado = () => new ErroDominio("Treinamento não encontrado. Recarregue a lista.", 404, "TREINAMENTO_NAO_ENCONTRADO");

function exigirVer(perfil: PerfilSessao) {
  if (!podeVer(perfil)) throw semAcesso();
}
function exigirEditar(perfil: PerfilSessao) {
  exigirVer(perfil);
  if (!podeEditar(perfil)) throw proibido("Cadastrar e lançar treinamentos é de quem edita pessoas.", "TREINAMENTOS_SEM_ACESSO");
}

const linhaTreinamento = ({ t, pessoas }: Awaited<ReturnType<typeof repo.treinamentos>>[number]): T.TreinamentoLinha => ({
  id: t.id,
  titulo: t.titulo,
  descricao: t.descricao,
  videoUrl: t.videoUrl,
  cargos: t.cargos,
  perguntas: t.perguntas,
  ativo: t.ativo,
  versao: t.versao,
  atualizadoEm: t.atualizadoEm.toISOString(),
  pessoas: Number(pessoas)
});

const linhaRegistro = (l: Awaited<ReturnType<typeof repo.registros>>[number]): T.RegistroLinha => ({
  id: l.r.id,
  colaboradorId: l.r.colaboradorId,
  colaboradorNome: l.colaboradorNome,
  treinamentoId: l.r.treinamentoId,
  treinamentoTitulo: l.treinamentoTitulo,
  data: l.r.data,
  acertos: l.r.acertos,
  total: l.r.total,
  nota: l.r.nota,
  itens: l.r.respostas,
  registradoPorNome: l.registradoPorNome,
  registradoEm: l.r.registradoEm.toISOString()
});

export async function ler(perfil: PerfilSessao): Promise<T.TreinamentosResposta> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  const [lista, feitos, ultimas, totalRegistros] = await Promise.all([
    repo.treinamentos(banco, empresaId),
    repo.registros(empresaId, undefined, T.LIMITE_REGISTROS),
    repo.ultimasNotas(empresaId),
    repo.totalRegistros(empresaId)
  ]);
  const edita = podeEditar(perfil);
  return {
    // Quem só vê não recebe o gabarito do quiz (revisão de 10/12/2026): a alternativa certa vai como -1, "nenhuma", e o resto do
    // formato fica igual. Quem edita precisa dela para editar o quiz. O registro de quem fez guarda o que a pessoa marcou e a certa
    // (o histórico continua legível se o quiz mudar), como antes.
    treinamentos: lista.map(linhaTreinamento).map((t) => (edita ? t : T.semGabarito(t))),
    registros: feitos.map(linhaRegistro),
    // Quem fez, quem falta e a nota média contam todos os lançamentos, não só os da lista (11/12/2026).
    ultimas,
    totalRegistros,
    podeEditar: edita,
    hoje: diaNegocio(new Date())
  };
}

const auditado = (c: Omit<repo.CamposTreinamento, "atualizadoPor">) => ({
  titulo: c.titulo,
  descricao: c.descricao,
  videoUrl: c.videoUrl,
  cargos: c.cargos,
  perguntas: c.perguntas,
  ativo: c.ativo
});

export async function gravar(perfil: PerfilSessao, id: string | null, corpo: unknown): Promise<{ id: string } & T.TreinamentosResposta> {
  exigirEditar(perfil);
  const envio = T.treinamentoEnvioSchema.parse(corpo);
  const erros = T.errosDoTreinamento(envio);
  if (erros.length) throw invalido(erros);
  const empresaId = perfil.empresa.id;
  const novoId = id ?? randomUUID();
  const novos: repo.CamposTreinamento = {
    titulo: envio.titulo,
    descricao: envio.descricao,
    videoUrl: envio.videoUrl,
    cargos: envio.cargos,
    perguntas: envio.perguntas.map((p) => ({ ...p, alternativas: p.alternativas.map((a) => a.trim()) })),
    ativo: envio.ativo,
    atualizadoPor: perfil.usuarioId
  };
  try {
    await banco.transaction(async (tx) => {
      const antes = id ? await repo.treinamento(tx, empresaId, id, true) : null;
      if (id && !antes) throw naoEncontrado();
      if (!id && envio.versao !== null) throw invalido(["Treinamento novo vai sem versão."]);
      if (id && antes!.versao !== envio.versao) throw mudouAntes();
      if (antes) {
        if (!(await repo.atualizar(tx, empresaId, novoId, antes.versao, novos))) throw mudouAntes();
      } else {
        await repo.inserir(tx, empresaId, novoId, novos, perfil.usuarioId);
      }
      await registrarAuditoria(tx, {
        empresaId,
        atorId: perfil.usuarioId,
        entidade: "dp_treinamentos",
        entidadeId: novoId,
        acao: !antes ? "criou" : antes.ativo && !novos.ativo ? "desativou" : !antes.ativo && novos.ativo ? "reativou" : "alterou",
        antes: antes ? auditado(antes) : null,
        depois: auditado(novos)
      });
    });
  } catch (e) {
    if (violouUnico(e, "dp_treinamentos_titulo_uq")) throw repetido();
    throw e;
  }
  return { id: novoId, ...(await ler(perfil)) };
}

/** Dia que existe no calendário: "2026-02-30" não vira 02/03 (o banco recusaria e a API responderia 500). */
function diaDeVerdade(dia: string): boolean {
  const d = new Date(dia + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === dia;
}

/** Lança quem fez: confere a pessoa e o treinamento (ativo, mesma versão que a tela mostrou), corrige e grava. */
export async function registrar(perfil: PerfilSessao, corpo: unknown): Promise<{ id: string } & T.TreinamentosResposta> {
  exigirEditar(perfil);
  const envio = T.registroEnvioSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  const hoje = diaNegocio(new Date());
  if (!diaDeVerdade(envio.data) || envio.data > hoje) {
    throw invalido(["Informe a data em que a pessoa fez o treinamento (hoje ou antes)."]);
  }
  const id = await banco.transaction(async (tx) => {
    const pessoa = await repo.colaborador(tx, empresaId, envio.colaboradorId);
    if (!pessoa) throw new ErroDominio("Colaborador não encontrado. Recarregue a lista.", 404, "TREINAMENTO_COLABORADOR");
    if (!T.podeLancarPara(pessoa.situacao)) {
      throw new ErroDominio("Só colaborador ativo ou candidato faz treinamento. Recarregue a lista.", 404, "TREINAMENTO_COLABORADOR");
    }
    // Trava a linha (FOR UPDATE): o quiz não muda até o registro gravar.
    const t = await repo.treinamento(tx, empresaId, envio.treinamentoId, true);
    if (!t) throw naoEncontrado();
    if (!t.ativo) throw invalido(["Este treinamento está desativado."]);
    if (t.versao !== envio.versao) throw mudouAntes();
    const c = T.corrigir(t.perguntas, envio.respostas);
    if ("erros" in c) throw invalido(c.erros);
    const novo = await repo.registrar(tx, empresaId, {
      colaboradorId: envio.colaboradorId,
      treinamentoId: t.id,
      treinamentoVersao: t.versao,
      data: envio.data,
      acertos: c.acertos,
      total: c.total,
      nota: c.nota,
      respostas: c.itens,
      registradoPor: perfil.usuarioId
    });
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "dp_treinamento_registros",
      entidadeId: novo,
      acao: "criou",
      depois: { colaboradorId: envio.colaboradorId, treinamentoId: t.id, versao: t.versao, data: envio.data, nota: c.nota }
    });
    return novo;
  });
  return { id, ...(await ler(perfil)) };
}

/** A seção Capacitação da pasta do colaborador. */
export async function doColaborador(perfil: PerfilSessao, colaboradorId: string): Promise<T.DoColaboradorResposta> {
  exigirVer(perfil);
  return { registros: (await repo.registros(perfil.empresa.id, colaboradorId)).map(linhaRegistro) };
}
