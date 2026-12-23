import type { ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { hoje } from "../../site/formato.ts";
import { pecasDoSite, site } from "../../site/globais.ts";
import { criarLoja } from "../../site/loja.ts";
import { doc } from "./dados.ts";
import { Importacao, type EstadoDaImportacao } from "./Importacao.tsx";
import { Relatorio, type EstadoDoRelatorio } from "./Relatorio.tsx";
import type { Cores } from "./valor.tsx";

// Monta o custo da folha (23/12/2026, antes dist/folha-custos.js): DES - Folha de Pagamento (Relatórios) e DES - Folha de Pagamento
// Importação Contabilidade (Lançamentos Colaboradores), na moldura do Compras, cada uma criada na primeira abertura. Publica
// window.showFolhaCustos e window.showFolhaImportacao.

export function montarFolha() {
  const pecas = pecasDoSite();
  if (!pecas) return;
  const relatorio = criarLoja<EstadoDoRelatorio>({ mes: hoje().slice(0, 7), vez: 0 });
  const importacao = criarLoja<EstadoDaImportacao>({ mes: hoje().slice(0, 7), lido: null, vez: 0 });

  /** Cria a tela na primeira abertura; a cada abertura relê o aparelho e redesenha. */
  function tela(id: string, titulo: string, grupo: string, corpo: (cores: Cores) => ReactNode, reler: () => void) {
    let pronta: { ativar(): void } | null = null;
    return () => {
      const U = site().CicluzComprasUI;
      if (!U) return;
      doc.ler();
      if (!pronta) {
        const cores = { cor: U.corOrigem("despesas", "#ef4444"), corTexto: "#a11c1c" };
        const t = U.criarTela({
          id,
          titulo,
          caminho: "Saídas · Despesas / " + grupo + " / " + titulo,
          icone: "cadastro",
          voltar: () => pecas!.menuBack(2, grupo)(),
          ...cores,
        });
        flushSync(() => createRoot(t.body).render(corpo(cores)));
        pronta = t;
      }
      pronta.ativar();
      flushSync(reler);
    };
  }
  const abrirRelatorio = tela(
    "folha-custos",
    "DES - Folha de Pagamento",
    "Relatórios",
    (cores) => <Relatorio loja={relatorio} cores={cores} />,
    () => relatorio.mudar({ vez: relatorio.ler().vez + 1 }),
  );
  const verMes = (mes: string) => {
    relatorio.mudar({ mes });
    abrirRelatorio();
  };
  site().showFolhaCustos = abrirRelatorio;
  site().showFolhaImportacao = tela(
    "folha-importacao",
    "DES - Folha de Pagamento Importação Contabilidade",
    "Lançamentos Colaboradores",
    (cores) => <Importacao loja={importacao} cores={cores} verMes={verMes} />,
    () => importacao.mudar({ lido: null, vez: importacao.ler().vez + 1 }),
  );
}
