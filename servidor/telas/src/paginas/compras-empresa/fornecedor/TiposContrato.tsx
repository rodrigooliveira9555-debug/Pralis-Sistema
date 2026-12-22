import { chamarApi } from "../../../api/cliente";
import { JanelaDeTipos, type GravarModelo } from "./JanelaDeTipos";

// Os tipos de contrato no /novo: a janela comum, gravando pela API.
export const gravarModelo: GravarModelo = async ({ id, ...corpo }, novo) =>
  (
    await chamarApi<{ modelos: Awaited<ReturnType<GravarModelo>> }>(
      novo ? "/modelos-contrato" : "/modelos-contrato/" + encodeURIComponent(id),
      { metodo: novo ? "POST" : "PUT", corpo },
    )
  ).modelos;
export const JanelaTiposContrato = (p: Omit<Parameters<typeof JanelaDeTipos>[0], "gravar">) => (
  <JanelaDeTipos {...p} gravar={gravarModelo} />
);
