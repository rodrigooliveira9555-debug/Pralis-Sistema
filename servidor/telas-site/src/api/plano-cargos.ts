import type { CarreiraEnvio, PlanoResposta } from "@cicluz/shared/dp/plano-cargos-regras.ts";
import { pedir, type Lido } from "./dp.ts";

// DES - Plano de Cargos (DP 3.8): chamadas a /api/dp/plano-cargos. Nada fica guardado no aparelho e nada aqui grava salário.

const SEM_ACESSO =
  'O plano de cargos mostra salário. Peça a permissão "Editar cargos e salários do DP" ao administrador.';
const FALHOU = "Não foi possível falar com o servidor. Confira a internet e tente de novo.";
const lido = <T>(r: Awaited<ReturnType<typeof pedir<T>>>): Lido<T> =>
  r.ok && r.data
    ? { dados: r.data }
    : { erro: !r.ok && r.status === 403 ? r.erro || SEM_ACESSO : r.ok ? FALHOU : r.erro };

export const lerPlanoCargos = async () => lido(await pedir<PlanoResposta>("GET", "plano-cargos"));

export const gravarCarreira = async (id: string | null, corpo: CarreiraEnvio) =>
  lido(
    await pedir<PlanoResposta & { id: string }>(
      id ? "PUT" : "POST",
      id ? "plano-cargos/" + encodeURIComponent(id) : "plano-cargos",
      corpo,
    ),
  );
