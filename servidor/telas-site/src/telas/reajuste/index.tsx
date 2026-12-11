import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { CHAVE_SALARIOS, lerHistorico } from "@cicluz/shared/dp/reajuste.ts";
import { hoje } from "../../site/formato.ts";
import { criarLoja } from "../../site/loja.ts";
import { Painel, type EstadoReajuste } from "./Painel.tsx";

// DES - Atualização Salários Dissídio Coletivo: a tela (campos, Salvar e histórico) continua no script do dist/index.html
// (showSalaryUpdate); daqui vêm o passo a passo, o Resumo, o percentual e a Prévia, em três lugares fixos da view
// (#salary-painel, #salary-percentual, #salary-previa). O site chama window.CicluzReajusteTela.desenhar() ao abrir e depois de salvar.

declare const jobsCurrent: () => { j: { nome: string; valor?: string }; key: string }[];

export function montarReajuste() {
  const topo = document.getElementById("salary-painel");
  const percentual = document.getElementById("salary-percentual");
  const previa = document.getElementById("salary-previa");
  const lista = document.getElementById("salary-list");
  const inicio = document.getElementById("salary-start") as HTMLInputElement | null;
  if (!topo || !percentual || !previa || !lista || !inicio || typeof jobsCurrent !== "function") return;
  const loja = criarLoja<EstadoReajuste>({
    geracao: 0,
    cargos: [],
    historico: [],
    hoje: hoje(),
    inicio: "",
    digitados: {},
  });
  const campos = () => [...lista.querySelectorAll<HTMLInputElement>("input[data-key]")];
  const digitados = () => Object.fromEntries(campos().map((c) => [c.dataset["key"]!, c.value]));
  const dataDigitada = () => (/^\d{4}-\d{2}-\d{2}$/.test(inicio.value) ? inicio.value : "");
  const reler = () => loja.mudar({ digitados: digitados(), inicio: dataDigitada() });
  lista.addEventListener("input", reler);
  inicio.addEventListener("input", reler);
  inicio.addEventListener("change", reler);
  const preencher = (valores: Record<string, string>) => {
    for (const c of campos()) {
      const v = valores[c.dataset["key"]!];
      if (v === undefined) continue;
      c.value = v;
      c.dispatchEvent(new Event("input", { bubbles: true }));
    }
    reler();
  };
  flushSync(() =>
    createRoot(topo).render(<Painel loja={loja} percentualEm={percentual} previaEm={previa} preencher={preencher} />),
  );
  (window as Window & { CicluzReajusteTela?: { desenhar(): void } }).CicluzReajusteTela = {
    desenhar() {
      let historico: EstadoReajuste["historico"] = [];
      try {
        historico = lerHistorico(localStorage.getItem(CHAVE_SALARIOS));
      } catch {
        /* sem armazenamento: o resumo fica vazio, como o histórico do site */
      }
      loja.mudar({
        geracao: loja.ler().geracao + 1,
        hoje: hoje(),
        historico,
        cargos: jobsCurrent().map(({ j, key }) => ({ chave: key, nome: j.nome, valorTexto: j.valor || "" })),
        digitados: digitados(),
        inicio: dataDigitada(),
      });
    },
  };
}
