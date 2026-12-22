import { lerDaApi } from "../vendas-pdv/api.ts";
import { filtroVazio, hojeIso, mensagemErro, somarDias } from "./regras.ts";
import type { Dados, ErroApi, Estado, Fonte } from "./tipos.ts";

// Open Finance — os dados. O S2 não guarda extrato: pergunta à própria API (/api/extrato-tnp?fonte=…), que repassa ao coletor do Meu Pluggy
// da empresa com o token no servidor. O estado é UM objeto para as três empresas (como na tela antiga, dist/extrato-tnp/dados.js): trocar
// de empresa recomeça a conta, os filtros e os dados; o período continua. Os filtros não vão ao servidor: só refazem a tela.

export const estado: Estado = {
  fonte: "tnp",
  desde: somarDias(hojeIso(), -6),
  ate: hojeIso(),
  conta: "",
  filtro: filtroVazio(),
  dados: null,
  carregando: false,
  erro: "",
  configurado: {},
  atualizadoEm: null,
};

export function reiniciarFiltro() {
  estado.filtro = filtroVazio();
}
/** Outra empresa: conta, filtros e dados são dela; o período escolhido continua. */
export function trocarFonte(fonte: Fonte) {
  Object.assign(estado, { fonte, conta: "", dados: null, carregando: false, erro: "", atualizadoEm: null });
  reiniciarFiltro();
}

export async function situacao(fonte: Fonte) {
  const r = await lerDaApi<{ configurado: boolean }>("/api/extrato-tnp/situacao?fonte=" + fonte);
  estado.configurado[fonte] = r.configurado;
  return r.configurado;
}

let vez = 0;
/** Lê o extrato do período (e da conta escolhida). Marca "carregando" antes do primeiro await; só a leitura mais nova da empresa aberta
 *  entra no estado (trocou de empresa no meio: a resposta é da outra, descarta). */
export async function consultar() {
  const minha = ++vez;
  const fonte = estado.fonte;
  estado.carregando = true;
  estado.erro = "";
  try {
    const p = new URLSearchParams({ fonte, desde: estado.desde, ate: estado.ate });
    if (estado.conta) p.set("conta", estado.conta);
    const dados = await lerDaApi<Dados>("/api/extrato-tnp?" + p.toString());
    if (minha !== vez || estado.fonte !== fonte) return;
    estado.dados = dados;
    estado.atualizadoEm = new Date();
  } catch (erro) {
    if (minha !== vez || estado.fonte !== fonte) return;
    estado.erro = mensagemErro(erro as ErroApi);
  } finally {
    if (minha === vez && estado.fonte === fonte) estado.carregando = false;
  }
}
