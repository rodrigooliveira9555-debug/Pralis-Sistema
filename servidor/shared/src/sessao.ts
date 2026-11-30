import { z } from "zod";
import type { ChavePermissao, Posto } from "./acessos.ts";

// Administrador: tudo que o usuário faz, mais a importação inicial dos dados do aparelho.
// Usuário: o que os cargos de acesso dele liberam (acessos.ts). Sem cargo, o acesso de antes.
export const PAPEIS = ["administrador", "usuario"] as const;
export type Papel = (typeof PAPEIS)[number];

export type PerfilSessao = {
  usuarioId: string;
  nome: string;
  email: string;
  papel: Papel;
  // Permissões efetivas (cargos de acesso + exceções da pessoa), resolvidas a cada requisição.
  permissoes: ChavePermissao[];
  // Conta de posto do caixa (PDV × turno): só lê os documentos da empresa, nunca grava (B1, Q14).
  posto?: Posto | null;
  // Colaborador (do organograma do aparelho) a que a conta está ligada, por id; null em administrador, em conta de posto e em conta ainda sem ligação. O Caixa usa para
  // achar o gerente responsável pelo fechamento (o líder direto do cargo do operador, P-66).
  colaboradorId?: string | null;
  // Conta de antes dos cargos de acesso, ainda não configurada: mantém o acesso de antes, menos os
  // documentos de salário e de compras, que pedem cargo (30/11/2026, Marco; regra do S1: negar por padrão).
  legado?: boolean;
  // Um usuário pertence a uma empresa nesta versão (sem troca de empresa na tela).
  empresa: { id: string; nome: string; dadosImportados: boolean };
};

export const criarUsuarioSchema = z.object({
  empresaNome: z.string().trim().min(2).max(120),
  nome: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  senha: z.string().min(8).max(128),
  papel: z.enum(PAPEIS)
});

export type CriarUsuario = z.infer<typeof criarUsuarioSchema>;
