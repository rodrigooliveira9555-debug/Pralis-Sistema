import { Ocorrencias as O, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco } from "../banco/conexao.ts";
import { proibido } from "../erros.ts";
import * as repo from "./ocorrencias.repository.ts";
import { listar } from "./ocorrencias.service.ts";

// Transferência do aparelho (DP bloco 08a): o que estava só no navegador (cicluz-ocorrencias-v1) vai uma vez ao servidor, pelo
// administrador. O servidor só grava o que ainda não existe (mesmo id). A ocorrência fica com a situação e o histórico que tinha;
// confere só o que o banco também recusa (dias, suspensão até 30, fundamento da justa causa, medida repetida). Pessoa que não existe
// no servidor não entra (a ocorrência é sempre de um colaborador cadastrado) e é contada para o aviso.
export async function importar(perfil: PerfilSessao, corpo: unknown): Promise<O.ImportacaoResposta> {
  if (perfil.papel !== "administrador") throw proibido("Só o administrador transfere as ocorrências do aparelho.", "OCORRENCIAS_SEM_ACESSO");
  const envio = O.importacaoSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  let recebidos = 0;
  let jaExistiam = 0;
  let semColaborador = 0;
  let recusados = 0;
  const gravados: string[] = [];
  // Data vinda do aparelho não fica no futuro (o relógio do navegador pode estar errado; a ordem do histórico depende dela).
  const agora = new Date();
  const ate = (iso: string) => {
    const d = new Date(iso);
    return d > agora ? agora : d;
  };
  await banco.transaction(async (tx) => {
    await repo.travar(tx, empresaId);
    const existentes = await repo.idsExistentes(tx, empresaId, envio.ocorrencias.map((o) => o.id));
    const pessoas = await repo.colaboradoresExistentes(tx, empresaId, [...new Set(envio.ocorrencias.map((o) => o.colaboradorId))]);
    for (const o of envio.ocorrencias) {
      if (existentes.has(o.id)) {
        jaExistiam++;
        continue;
      }
      if (!pessoas.has(o.colaboradorId)) {
        semColaborador++;
        continue;
      }
      if (O.Regras.errosDoRegistro({ tipo: o.tipo, dias: o.dias, situacao: o.situacao, motivo: o.motivo }).length) {
        recusados++;
        continue;
      }
      const { id, historico, criadoEm, ...campos } = o;
      const criado = criadoEm ? ate(criadoEm) : undefined;
      // O aparelho nunca guardou dado médico nem a hora do aviso (09a): chegam vazios.
      const semAviso = {
        avisoEm: null,
        avisoCanal: null,
        entradaPrevista: null,
        excecaoGrave: false,
        excecaoJustificativa: null,
        avisoMensagemId: null,
        atestadoCienciaEm: null,
        atestadoCienciaCanal: null,
        atestadoPrazoEm: null,
        atestadoEntregueEm: null
      };
      const gravar = { ...campos, ...semAviso, dadosMedicosCifrados: null, atualizadoPor: perfil.usuarioId };
      if (!(await repo.inserir(tx, empresaId, id, gravar, perfil.usuarioId, criado))) {
        recusados++;
        continue;
      }
      existentes.add(id);
      // Sem histórico no aparelho: a situação atual vira a primeira passagem, com a data do registro.
      // Passagem do aparelho: só o nome (porId vazio). Sem histórico, a primeira passagem é de quem transferiu.
      const passagens = historico.length
        ? historico.map((p) => ({ ...p, por: p.por || "Aparelho", porId: null as string | null }))
        : [{ de: null, para: o.situacao, por: perfil.nome, porId: perfil.usuarioId, em: criadoEm ?? agora.toISOString() }];
      for (const [i, p] of passagens.entries()) {
        await repo.registrarSituacao(tx, empresaId, id, i + 1, { de: p.de, para: p.para, por: p.por, porId: p.porId, em: ate(p.em) });
      }
      gravados.push(id);
      recebidos++;
    }
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "ocorrencias",
      entidadeId: "transferencia-do-aparelho",
      acao: "criou",
      // Os ids gravados ligam cada ocorrência transferida a quem transferiu (o "por" do histórico veio do aparelho).
      depois: { recebidos, jaExistiam, semColaborador, recusados, ids: gravados }
    });
  });
  return { ...(await listar(perfil)), recebidos, jaExistiam, semColaborador, recusados };
}
