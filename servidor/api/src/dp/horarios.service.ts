import type { HorarioDp, HorariosDpResposta, PerfilSessao } from "@cicluz/shared";
import { tem } from "../auth/permissoes.ts";
import { proibido } from "../erros.ts";
import { listarSituacoes } from "../projecoes/projecoes.repository.ts";
import * as repo from "./horarios.repository.ts";

// DES - Horários e Escalas de trabalho (DP bloco 03a): os modelos que valem em todos os aparelhos, lidos da tabela que a projeção
// monta do documento cicluz-horarios-v1. Vê quem cuida de pessoas (mesma regra de DES - Parâmetros do DP).
const podeVer = (perfil: PerfilSessao) =>
  perfil.papel === "administrador" || tem(perfil, "pessoas_visualizar") || tem(perfil, "dp_parametros_editar");

// Ordem do português ("Sáb" antes de "Seg"): o banco ordena pela collation dele, que na CI é byte a byte.
const porNome = (a: { nome: string; id: string }, b: { nome: string; id: string }) =>
  a.nome.localeCompare(b.nome, "pt-BR") || a.id.localeCompare(b.id);

// O banco devolve "HH:MM:SS"; a tela usa "HH:MM".
const hhmm = (valor: string | null) => (valor === null ? null : valor.slice(0, 5));

export async function listar(perfil: PerfilSessao): Promise<HorariosDpResposta> {
  if (!podeVer(perfil)) throw proibido("Você não tem acesso aos horários do DP.", "DP_HORARIOS_SEM_ACESSO");
  const empresaId = perfil.empresa.id;
  const [linhas, situacoes] = await Promise.all([repo.horariosDaEmpresa(empresaId), listarSituacoes(empresaId)]);
  const registro = situacoes.find((s) => s.assunto === "horarios");
  const horarios: HorarioDp[] = [...linhas].sort(porNome).map((linha) => ({
    ...linha,
    entrada: hhmm(linha.entrada),
    saida: hhmm(linha.saida),
    intervaloInicio: hhmm(linha.intervaloInicio),
    porDia: (linha.porDia ?? {}) as Record<string, unknown>
  }));
  return {
    horarios,
    situacao: { assunto: "horarios", situacao: registro?.situacao ?? "sem_dados", mensagem: registro?.mensagem ?? null }
  };
}
