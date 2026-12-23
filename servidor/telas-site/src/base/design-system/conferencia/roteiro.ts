import { janela } from "../site.ts";
import { esperar, visivel } from "./medidas.ts";
import { conferir, type Achado } from "./regras.ts";

/** O achado de uma tela do roteiro. */
export type ItemDoRelatorio = { titulo: string; achados: Achado[] };
type PassoDoRoteiro = [titulo: string, abrir: () => void, janela: boolean | "ja-e-janela"];

/** A janela aberta por cima de tudo, ou a tela à vista. */
export function raizAtual() {
  const d = [...document.querySelectorAll<HTMLElement>("dialog[open]")].pop();
  return d || document.querySelector<HTMLElement>(".view.show");
}

const cartaoNovo = (v: HTMLElement) => [...v.querySelectorAll<HTMLElement>(".compras-secao-cab button")].find(visivel);
const chamar =
  (n: string, ...a: string[]) =>
  () => {
    const abrir = (window as unknown as Record<string, unknown>)[n];
    if (typeof abrir !== "function") throw new Error("tela indisponível: " + n);
    abrir(...a);
  };
/* Telas e janelas conferidas. abrir() mostra a tela; janela:true toca no botão do título para abrir a janela de cadastro. */
export const ROTEIRO: PassoDoRoteiro[] = [
  ["DES - Emissão da Guia", chamar("showExams"), true],
  ["DES - Resultado de Exames", chamar("showExamsResult"), false],
  ["DES - Tipos de Exame", chamar("showExamTypes"), false],
  ["DES - Vinculação Rápida", chamar("showQuickLink"), false],
  ["DES - Uniformes Entrega (-) Recebimento (+)", chamar("showUniforms"), true],
  ["DES - Ocorrências", chamar("showOccurrences"), true],
  ["DES - Período de Teste", chamar("showTrial"), true],
  ["DES - Admissão / Contratação", chamar("showAdmission"), false],
  ["DES - Demissão / Desligamento", chamar("showDismissal"), false],
  ["DES - Tipos de Uniforme", chamar("showUniformTypes"), true],
  ["DES - Horário / Escala", chamar("showJornada", "shifts"), true],
  ["DES - Tipos de Ocorrência", chamar("showOccurrenceCatalog"), false],
  ["DES - Documentos Colaboradores", chamar("showDocuments"), false],
  ["DES - Uniformes (estoque)", chamar("showUniforms", "stock"), false],
  ["DES - Folha de Pagamento", chamar("showFolhaCustos"), false],
  ["DES - Folha de Pagamento Importação Contabilidade", chamar("showFolhaImportacao"), false],
  ["DES - Ponto Eletrônico Importação", chamar("showPontoEletronico"), false],
  [
    "Janela de escolha (árvore do contrato)",
    () =>
      janela().CicluzComprasUI!.seletorArvore({
        titulo: "Conferência",
        sigla: "MER",
        nos: () => [{ id: "a", nome: "Grupo", ativo: true, filhos: [{ id: "a|b", nome: "Subgrupo", ativo: true }] }],
        marcados: new Set(),
        aoConfirmar: () => {},
      }),
    "ja-e-janela",
  ],
];
const fecharJanelas = async () => {
  for (let i = 0; i < 4 && document.querySelector("dialog[open]"); i++) {
    const d = [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")].pop()!;
    d.close();
    await esperar(150);
  }
};

export async function conferirTudo(aoAndar?: (titulo: string) => void) {
  const voltar = document.querySelector(".view.show");
  const relatorio: ItemDoRelatorio[] = [];
  for (const [titulo, abrir, janela] of ROTEIRO) {
    if (aoAndar) aoAndar(titulo);
    const item: ItemDoRelatorio = { titulo, achados: [] };
    try {
      await fecharJanelas();
      abrir();
      await esperar(450);
      if (janela === "ja-e-janela") {
        item.achados = conferir(raizAtual()!);
      } else {
        const tela = document.querySelector<HTMLElement>(".view.show")!;
        item.achados = conferir(tela);
        if (janela) {
          const b = cartaoNovo(tela);
          if (!b)
            item.achados.push({
              regra: "Lista com o botão de criar no título",
              problema: "não achei o botão do título que abre o cadastro",
            });
          else {
            b.click();
            await esperar(600);
            const d = document.querySelector("dialog[open]");
            if (!d)
              item.achados.push({ regra: "Cadastro em janela", problema: "o botão do título não abriu uma janela" });
            else
              for (const a of conferir(raizAtual()!))
                item.achados.push({ regra: a.regra, problema: "na janela de cadastro: " + a.problema });
          }
        }
      }
    } catch (e) {
      item.achados.push({ regra: "Abrir a tela", problema: (e as Error).message });
    }
    await fecharJanelas();
    relatorio.push(item);
  }
  document.querySelectorAll(".view").forEach((x) => x.classList.remove("show"));
  if (voltar) voltar.classList.add("show");
  return relatorio;
}
