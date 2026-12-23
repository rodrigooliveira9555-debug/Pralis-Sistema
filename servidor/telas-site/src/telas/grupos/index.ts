import { documento, carregar, gravarCalado, persistir } from "./dados.ts";
import { ETAPAS, GROUP_CONFIG, ponteGruposVendas } from "./regras.ts";
import { montarTelasDosGrupos as montarTelas } from "./tela.tsx";

// Motor dos cadastros (P-92 item 1, 12/12/2026) em React + TypeScript: a carga da hierarquia financeira, as pontes que as outras telas
// usam e as telas dos grupos (lista e cadastro de VND, DES, MER, RET, Tipos de Venda, Bandeiras, Operadoras e Computadores), antes em
// dist/groups.js + dist/financeiro/operadoras-etapas.js. O documento é publicado como window.financialGroups e a configuração como
// window.groupConfig.
// Ordem: este bundle carrega antes de quem lê o documento ao carregar (compras/horarios-dos-caixas.js usa CicluzGruposVendas no
// DOMContentLoaded) e antes de base/enderecos (que embrulha openSection depois).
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

/** As telas dos grupos: showTiGroup e openSection embrulhados, como fazia o dist/groups.js. Só com o documento carregado. */
export function montarTelasDosGrupos() {
  const w = window as unknown as Record<string, unknown>;
  if (!w["financialGroups"]) return;
  // As etapas do cadastro da operadora (antes window.CicluzOperadoraEtapas, de dist/financeiro/operadoras-etapas.js; ninguém
  // mais chamava o montar, que agora é a tela React).
  w["CicluzOperadoraEtapas"] = { ETAPAS };
  montarTelas();
}
