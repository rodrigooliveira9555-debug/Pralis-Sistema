import type { PerfilSessao } from "@cicluz/shared";
import { Uniformes as U } from "@cicluz/shared";
import { conflito, proibido } from "../erros.ts";
import type * as repo from "./uniformes.repository.ts";

// Trava do máximo do cargo na entrega de uniforme (DP bloco 07b, 0042; Marco, 07/12/2026). As contas são as da tela
// (shared/src/dp/uniformes-cargo.ts): o que está com a pessoa, tamanhos juntos, contra o vínculo cargo × peça. Acima do máximo, a
// entrega só grava com o motivo, e só um administrador autoriza; o motivo e quem autorizou ficam no lançamento e na auditoria.
// Corrigir uma entrega só pede autorização de novo se aumentar alguma peça acima do máximo (regra no shared).

const ehAdministrador = (perfil: PerfilSessao) => perfil.papel === "administrador";

// Vínculo cargo × peça de todos os cargos, no formato das regras (o mesmo da tela).
export function referencias(t: repo.Tudo) {
  return Object.fromEntries(
    t.cargos.map((c) => [c.cargoChave, { jobName: c.cargoNome, items: c.itens.map((i) => ({ uniformId: i.pecaId, quantity: i.quantidade })) }])
  );
}

export type Excecao = { excecaoMotivo: string | null; excecaoPor: string | null };

export function conferirMaximo(
  perfil: PerfilSessao,
  t: repo.Tudo,
  cargo: { chave: string | null; nome: string | null },
  movimento: U.Saldo.Movimento,
  movimentos: U.Saldo.Movimento[],
  pecas: U.Saldo.Peca[],
  motivo: string | null,
  anterior: { tela: U.Saldo.Movimento; excecaoMotivo: string | null; excecaoPor: string | null } | null
): Excecao {
  const vinculo = U.Cargo.vinculoDoCargo(referencias(t), cargo.chave, cargo.nome);
  const lista = U.Cargo.excessos(movimento, movimentos, vinculo, pecas, anterior?.tela);
  if (!lista.length) {
    // Correção que não aumenta nenhuma peça: a exceção já autorizada continua valendo se o lançamento ainda passa do máximo.
    const aindaAcima = anterior?.excecaoMotivo && U.Cargo.excessos(movimento, movimentos, vinculo, pecas).length > 0;
    return aindaAcima ? { excecaoMotivo: anterior.excecaoMotivo, excecaoPor: anterior.excecaoPor } : { excecaoMotivo: null, excecaoPor: null };
  }
  const texto = lista.map((e) => e.message).join(" ");
  if (!motivo) throw conflito(`${texto} Acima do máximo, só com a autorização de um administrador.`, "UNIFORMES_LIMITE");
  if (!ehAdministrador(perfil)) throw proibido(`${texto} Só um administrador autoriza entrega acima do máximo do cargo.`, "UNIFORMES_EXCECAO");
  return { excecaoMotivo: motivo, excecaoPor: perfil.usuarioId };
}
