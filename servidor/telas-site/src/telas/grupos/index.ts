import { documento, carregar, gravarCalado, persistir } from "./dados.ts";
import { GROUP_CONFIG, ponteGruposVendas } from "./regras.ts";

// Motor dos cadastros (P-92 item 1, 12/12/2026), primeira parte em React + TypeScript: a carga da hierarquia financeira e as pontes que
// as outras telas usam. As telas dos grupos (lista e cadastro de VND, DES, MER, RET, Tipos de Venda, Bandeiras, Operadoras e
// Computadores) continuam em dist/groups.js + dist/financeiro/operadoras-etapas.js até serem migradas; elas leem o documento por
// window.financialGroups e a configuração por window.groupConfig, publicados aqui.
// Ordem: este bundle carrega logo depois de dist/groups.js e antes de quem lê o documento ao carregar (compras/horarios-dos-caixas.js
// usa CicluzGruposVendas no DOMContentLoaded); a tela dos grupos só o lê quando abre.
export function montarMotorDosCadastros() {
  const w = window as unknown as Record<string, unknown>;
  // Configuração única de títulos, cores e hierarquia (lida por dist/index.html, dist/compras/ui.js e pela tela dos grupos).
  w["groupConfig"] = GROUP_CONFIG;
  try {
    carregar();
  } catch (e) {
    console.error("[grupos] a hierarquia financeira não carregou", e);
    return;
  }
  // Horário dos caixas PDV (01/12/2026): a rotina de compras/horarios-dos-caixas.js lê os subgrupos de CAIXA PDV e liga o horário.
  w["CicluzGruposVendas"] = ponteGruposVendas(documento, persistir, gravarCalado);
}
