import type {
  AvaliacaoEnvio,
  AvaliacaoSetorResposta,
  ConfirmacaoEnvio,
  SetorParaAvaliar,
} from "@cicluz/shared/dp/avaliacao-setor-regras.ts";
import { pedir, type Lido } from "./dp.ts";

// Avaliação do setor (DP bloco 14c): chamadas a /api/dp/avaliacao-setor. Nada fica guardado no aparelho.

const SEM_ACESSO = "Você não tem acesso à avaliação do setor. Peça a permissão de ver colaboradores ao administrador.";
const FALHOU = "Não foi possível falar com o servidor. Confira a internet e tente de novo.";
const lido = <T>(r: Awaited<ReturnType<typeof pedir<T>>>): Lido<T> =>
  r.ok && r.data
    ? { dados: r.data }
    : { erro: !r.ok && r.status === 403 ? r.erro || SEM_ACESSO : r.ok ? FALHOU : r.erro };

export const lerAvaliacaoSetor = async () => lido(await pedir<AvaliacaoSetorResposta>("GET", "avaliacao-setor"));

export const lerSetorParaAvaliar = async (localId: string) =>
  lido(await pedir<SetorParaAvaliar>("GET", "avaliacao-setor/setores/" + encodeURIComponent(localId)));

export const registrarAvaliacao = async (corpo: AvaliacaoEnvio) =>
  lido(await pedir<{ id: string; pendentes: number }>("POST", "avaliacao-setor", corpo));

export const confirmarPendencia = async (id: string, corpo: ConfirmacaoEnvio) =>
  lido(
    await pedir<AvaliacaoSetorResposta>(
      "POST",
      "avaliacao-setor/itens/" + encodeURIComponent(id) + "/confirmar",
      corpo,
    ),
  );

export const descartarPendencia = async (id: string, motivo: string) =>
  lido(
    await pedir<AvaliacaoSetorResposta>("POST", "avaliacao-setor/itens/" + encodeURIComponent(id) + "/descartar", {
      motivo,
    }),
  );
