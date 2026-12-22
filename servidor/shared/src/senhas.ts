// Configurações › Senhas (migração para React, entrega 18, 21/12/2026): Minha Senha e Senha de Outra Pessoa. Quem grava continua sendo o
// servidor (a troca da própria senha pela rota do better-auth, que pede a senha atual; a de outra pessoa por /api/usuarios/:id/senha, só do
// administrador). Aqui, as conferências que a tela faz antes de enviar, com os mesmos textos de dist/acessos/senhas.js.

/** Senha mínima de fora de produção; a tela usa a que o servidor diz em /api/acessos/catalogo (senhaMinima). */
export const SENHA_MINIMA_PADRAO = 8;

export type ErroDoCampo<C extends string> = { campo: C; mensagem: string } | null;

/** Minha Senha: a atual, a nova com o mínimo e a repetição igual. */
export function conferirTroca(d: { atual: string; nova: string; repetir: string }, minimo: number): ErroDoCampo<"atual" | "nova" | "repetir"> {
  if (!d.atual) return { campo: "atual", mensagem: "Informe a senha atual." };
  if (d.nova.length < minimo) return { campo: "nova", mensagem: "A nova senha precisa ter pelo menos " + minimo + " caracteres." };
  if (d.nova !== d.repetir) return { campo: "repetir", mensagem: "As duas senhas novas não são iguais." };
  return null;
}

/** Senha de Outra Pessoa: a pessoa escolhida e a senha com o mínimo. */
export function conferirDefinir(d: { pessoaId: string; nova: string }, minimo: number): ErroDoCampo<"pessoa" | "nova"> {
  if (!d.pessoaId) return { campo: "pessoa", mensagem: "Escolha a pessoa." };
  if (d.nova.length < minimo) return { campo: "nova", mensagem: "A senha precisa ter pelo menos " + minimo + " caracteres." };
  return null;
}

/** A recusa da troca: senha atual errada ou nova fraca vêm como 400/401 do better-auth. */
export function mensagemDaTroca(status: number, mensagem: string): string {
  return status === 400 || status === 401 ? "Senha atual incorreta ou senha nova fraca demais." : mensagem;
}

/** Quem aparece para escolher em Senha de Outra Pessoa: todas as contas da empresa menos a própria, como antes. */
export function pessoasParaEscolher(usuarios: readonly { id: string; nome: string; email: string; ativo: boolean }[], eu: string): [string, string][] {
  return usuarios.filter((u) => u.id !== eu).map((u) => [u.id, u.nome + " · " + u.email + (u.ativo ? "" : " (sem acesso)")]);
}