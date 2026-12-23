// Base do site, área Produção: o menu, o Patrimônio que as outras telas (DP inclusive) leem por window e a leitura que faz nascer os pedidos
// agendados. Vira dist/react/base-producao.js (servidor/scripts/gerar-telas-dp.mjs), no lugar dos 15 arquivos de dist/producao (23/12/2026).
import { criarArmazemDoPatrimonio } from "./producao/armazem.ts";
import { ligarBensDoServidor } from "./producao/bens-servidor.ts";
import { gruposDespesa } from "./producao/grupos-despesa.ts";
import { criarMenuDaProducao } from "./producao/menu.ts";
import { criarServicoDoPatrimonio } from "./producao/patrimonio.ts";
import { ligarPedidosAgendados } from "./producao/pedidos-agendados.ts";
import { ligarTiposDePatrimonio, tiposGuardados } from "./producao/tipos-patrimonio.ts";

const bens = ligarBensDoServidor();
const patrimonio = criarArmazemDoPatrimonio(bens);
// Sem cópia dos tipos no aparelho, vale a lista antiga do documento, que o servidor copiou.
const nomeDoTipo = (id: string) => (tiposGuardados() ?? patrimonio.dados.tipos).find((t) => t.id === id)?.nome ?? "";

Object.assign(window, {
  CicluzPatrimonioApi: { atualizar: bens.atualizar },
  CicluzProducaoDados: { patrimonio, gruposDespesa },
  CicluzProducaoServico: criarServicoDoPatrimonio(patrimonio, nomeDoTipo),
  CicluzProducao: criarMenuDaProducao(),
});
ligarTiposDePatrimonio();
ligarPedidosAgendados();
