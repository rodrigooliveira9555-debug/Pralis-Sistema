import { lerDaApi } from "../vendas-pdv/api.ts";
import { filtroVazio, hojeIso, mensagemErro } from "./regras.ts";
import type { Dados, ErroApi, Estado, Fonte } from "./tipos.ts";

// VND - API Cartões (Stone) — os dados. O S2 não guarda venda: pergunta à própria API (/api/cartoes?fonte=…), que lê o painel Stone do
// negócio com o token no servidor. Um negócio por cartão do menu: Padaria TNP, HORA Restaurante e Padaria Lisboa (fonte). O estado é UM
// objeto para os três (como na tela antiga, dist/cartao-api/dados.js): trocar de negócio recomeça os filtros e os dados; o período continua.
// Os filtros (maquininha, forma, bandeira, situação, busca) não vão ao servidor: só refazem a tela sobre as vendas do período.

export const estado: Estado = {
  fonte: "tnp",
  desde: hojeIso(),
  ate: hojeIso(),
  filtro: filtroVazio(),
  pagina: 1,
  porPagina: 50,
  dados: null,
  carregando: false,
  erro: "",
  atualizadoEm: null,
  configurado: {},
};

/** Recomeça os filtros (a maquininha escolhida na aba continua). */
export function reiniciarFiltro() {
  estado.filtro = { ...filtroVazio(), serie: estado.filtro.serie };
  estado.pagina = 1;
}
export function trocarFonte(fonte: Fonte) {
  if (estado.fonte === fonte) return;
  Object.assign(estado, { fonte, filtro: filtroVazio(), pagina: 1, dados: null, erro: "", atualizadoEm: null });
}

export async function situacao() {
  const fonte = estado.fonte;
  const r = await lerDaApi<{ configurado: boolean }>("/api/cartoes/situacao?fonte=" + fonte);
  estado.configurado[fonte] = r.configurado;
  return r.configurado;
}

let vez = 0;
/** Lê as vendas do período. Marca "carregando" antes do primeiro await; só a leitura mais nova (do negócio aberto) entra no estado. */
export async function consultar() {
  const minha = ++vez;
  const fonte = estado.fonte;
  estado.carregando = true;
  estado.erro = "";
  try {
    const dados = await lerDaApi<Dados>(
      "/api/cartoes?" + new URLSearchParams({ fonte, desde: estado.desde, ate: estado.ate }).toString(),
    );
    if (minha !== vez || fonte !== estado.fonte) return;
    estado.dados = dados;
    estado.atualizadoEm = new Date();
  } catch (erro) {
    if (minha !== vez || fonte !== estado.fonte) return;
    estado.erro = mensagemErro(erro as ErroApi);
  } finally {
    if (minha === vez) estado.carregando = false;
  }
}
