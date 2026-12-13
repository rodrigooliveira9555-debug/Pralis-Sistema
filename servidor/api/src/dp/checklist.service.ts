import { Checklist as C, type PerfilSessao } from "@cicluz/shared";
import { z } from "zod";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco } from "../banco/conexao.ts";
import { conflito, ErroDominio } from "../erros.ts";
import * as repo from "./checklist.repository.ts";
import * as pessoas from "./colaboradores.repository.ts";
import * as desligamentos from "./desligamento.repository.ts";
import * as devolucoes from "./devolucoes.repository.ts";
import { exigirEditar, naoEncontrado } from "./colaboradores.service.ts";

// DES - Admissão / Contratação (DP bloco 05b): a parte manual do checklist (responsável, prazo, observação e a situação dos itens que
// não têm fonte própria). A situação dos outros itens a tela tira da fonte; o servidor não a guarda, para nunca discordar dela.

const processoSchema = z.enum(C.PROCESSOS);
const mudouAntes = () => conflito("Outro aparelho mudou este item agora. Recarregue e confira antes de gravar.", "CHECKLIST_VERSAO");

function paraResposta(l: repo.LinhaChecklist): C.ItemChecklist {
  return {
    colaboradorId: l.colaboradorId,
    processo: l.processo as C.Processo,
    item: l.item,
    situacao: (l.situacao as C.SituacaoManual | null) ?? null,
    concluidoEm: l.concluidoEm,
    responsavelId: l.responsavelId,
    prazo: l.prazo,
    observacao: l.observacao ?? "",
    versao: l.versao,
    atualizadoEm: l.atualizadoEm.toISOString()
  };
}

export async function listar(perfil: PerfilSessao, processo: unknown): Promise<C.ChecklistResposta> {
  exigirEditar(perfil);
  const p = processoSchema.parse(processo);
  const [linhas, quem, lista] = await Promise.all([
    repo.itensDaEmpresa(perfil.empresa.id, p),
    repo.responsaveis(banco, perfil.empresa.id),
    p === "demissao" ? devolucoes.daEmpresa(perfil.empresa.id) : null
  ]);
  return { itens: linhas.map(paraResposta), responsaveis: quem, ...(lista ? { devolucoes: lista.map(devolucoes.daLinha) } : {}) };
}

export async function gravar(perfil: PerfilSessao, id: string, processo: unknown, item: string, corpo: unknown) {
  exigirEditar(perfil);
  const p = processoSchema.parse(processo);
  const def = C.itemDefinido(p, item);
  if (!def) throw new ErroDominio("Item de checklist desconhecido.", 400, "CHECKLIST_ITEM_INVALIDO");
  const envio = C.gravacaoItemSchema.parse(corpo);
  const erro = C.erroDoItem(def, envio.situacao);
  if (erro) throw new ErroDominio(erro, 400, "CHECKLIST_SITUACAO");
  const empresaId = perfil.empresa.id;
  const chave = { empresaId, colaboradorId: id, processo: p, item };
  await banco.transaction(async (tx) => {
    const pessoa = await pessoas.colaborador(tx, empresaId, id, true);
    if (!pessoa) throw naoEncontrado();
    if (p === "admissao" && pessoa.situacao !== "candidato" && pessoa.situacao !== "ativo") {
      throw new ErroDominio("O checklist de admissão é de candidato ou de colaborador ativo.", 400, "CHECKLIST_PESSOA_TRAVADA");
    }
    // Demissão (bloco 05c): só de quem tem desligamento em andamento ou concluído (a rescisão pode fechar depois).
    if (p === "demissao") {
      const d = await desligamentos.ultimo(tx, empresaId, id);
      if (!d || d.situacao === "cancelado") {
        throw new ErroDominio("Inicie o desligamento antes de mexer no checklist da demissão.", 400, "CHECKLIST_PESSOA_TRAVADA");
      }
    }
    if (envio.responsavelId && !(await repo.responsaveis(tx, empresaId)).some((r) => r.id === envio.responsavelId)) {
      throw new ErroDominio("Escolha um responsável com conta ativa na empresa.", 400, "CHECKLIST_RESPONSAVEL_INVALIDO");
    }
    const antes = await repo.item(tx, chave);
    if (antes ? envio.versao !== antes.versao : envio.versao !== null) throw mudouAntes();
    const campos = {
      situacao: envio.situacao,
      concluidoEm: envio.concluidoEm,
      responsavelId: envio.responsavelId,
      prazo: envio.prazo,
      observacao: envio.observacao || null
    };
    const gravou = antes
      ? await repo.atualizar(tx, chave, antes.versao, campos, perfil.usuarioId)
      : await repo.inserir(tx, chave, campos, perfil.usuarioId);
    if (!gravou) throw mudouAntes();
    const resumo = (x: Pick<repo.LinhaChecklist, "situacao" | "concluidoEm" | "responsavelId" | "prazo"> | null) =>
      x ? { situacao: x.situacao, concluidoEm: x.concluidoEm, responsavelId: x.responsavelId, prazo: x.prazo } : null;
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "colaborador_checklist",
      entidadeId: `${id}:${p}:${item}`,
      acao: antes ? "alterou" : "criou",
      antes: resumo(antes),
      depois: resumo(campos)
    });
  });
  return listar(perfil, p);
}
