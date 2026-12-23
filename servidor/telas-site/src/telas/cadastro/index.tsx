import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { hoje } from "../../site/formato.ts";
import { site, type CicluzPeople, type Pessoa } from "../../site/globais.ts";
import { ICONE } from "../../site/icones.ts";
import { montarCompleto } from "../completo/index.tsx";
import { EtapasDaAdmissao, ResumoDoCompleto } from "../pessoas/Entrada.tsx";
import * as E from "./etapas.ts";
import { FormularioSimples } from "./FormularioSimples.tsx";
import type { Atalho, DefLista } from "./Lista.tsx";
import { cpfMascarado, criarPonte } from "./ponte.ts";
import * as R from "./registro.ts";
import { criarSimples } from "./simples.ts";
import { criarTelaDeEntrada, type TelaDeEntrada } from "./tela.ts";
import { podeSeguir } from "./vinculo.ts";

// O cadastro de pessoas do DP (23/12/2026): o registro que todas as telas leem (window.CicluzPeople) e as duas telas dele, DES - Simples
// Colaborador e DES - Completo Colaborador C/Dependente, cada uma com a lista de entrada e o formulário. No lugar de dist/people.js,
// gp-entrada.js, identity-reader.js e dp/admissao-api.js. Vem antes das outras telas do DP, que pedem o CicluzPeople ao montar.

const pessoasDoSite = () => site().CicluzPeople!;
const CALENDARIO = "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4";
const acompanhar = (p: Pessoa): Atalho => ({
  rotulo: "Ver acompanhamento",
  d: ICONE.ver,
  abrir: () => site().showCollaborators?.({ tab: "tracking", personId: p.id }),
});
/** O atalho para a tela da etapa em que a pessoa está. */
function daEtapa(p: Pessoa): Atalho[] {
  const { exams } = R.lidos();
  if (E.prontoParaExame(p) && !E.estaApto(p, exams))
    return [
      {
        rotulo: "Exame Admissional",
        d: CALENDARIO,
        abrir: () => site().showExams?.({ personId: p.id, type: "ADMISSIONAL" }),
      },
    ];
  if (E.prontoParaTeste(p, exams) && p.trial?.decision !== "aprovado")
    return [{ rotulo: "Período de Teste", d: CALENDARIO, abrir: () => site().showTrial?.({ personId: p.id }) }];
  return [];
}
const lerPessoas = (aceita: (p: Pessoa) => boolean) => {
  R.carregar();
  return R.lidos().people.filter(aceita);
};

function montarSimples() {
  let tela: TelaDeEntrada | null = null;
  const ctl = criarSimples(() => tela?.refazerLista());
  const def: DefLista = {
    grade: "grade-colab-s",
    preferencia: "cicluz-colab-simples-colunas",
    colunas: [
      { chave: "nome", rotulo: "Colaborador" },
      { chave: "cpf", rotulo: "CPF", ocultavel: true },
      { chave: "funcao", rotulo: "Função", ocultavel: true },
      { chave: "turno", rotulo: "Turno", ocultavel: true },
      { chave: "estado", rotulo: "Etapa atual" },
    ],
    rotuloDoIcone: "Candidato",
    nota: "Primeira etapa da admissão. Colaboradores ativados aparecem em Colaboradores Cadastrados. Use a seta da linha para abrir o cadastro ou seguir para a próxima etapa.",
    contagem: ["candidato em admissão", "candidatos em admissão"],
    vazio: {
      titulo: "Nenhum candidato em admissão.",
      texto: 'Use "Novo Colaborador" para iniciar o Cadastro Simples.',
    },
    aoNovo: () => tela?.abrirDaLista(ctl.novo),
    topo: () => <EtapasDaAdmissao P={pessoasDoSite()} />,
    itens: () =>
      lerPessoas(E.emAdmissao)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .map((p) => ({
          id: p.id,
          nome: p.name,
          celulas: { cpf: cpfMascarado(p.cpf), funcao: p.jobName || "—", turno: p.shift || "—" },
          estado: E.etapaAtual(E.etapasDe(p, R.lidos().exams, hoje())),
          abrir: () => tela?.abrirDaLista(() => ctl.abrirOutra(p.id)),
          atalhos: [...daEtapa(p), acompanhar(p)],
        })),
  };
  tela = criarTelaDeEntrada({
    viewId: "cadastro-simples",
    voltarId: "back-simple",
    titulo: "DES - Simples Colaborador",
    def,
    aoVoltarParaLista: ctl.sair,
    aoAbrir: () => {
      void ctl.aoAbrir();
      void R.sincronizar().then(() => {
        if (tela?.naLista()) tela.refazerLista();
      });
    },
  });
  flushSync(() => createRoot(tela.formulario).render(<FormularioSimples ctl={ctl} />));
  ctl.novo();
  return (id: string | null) => {
    tela.abrirNoFormulario();
    ctl.abrir(id);
  };
}

const LINK = /^#cadastro-completo\/([\w-]+)$/;
function montarTelaDoCompleto() {
  let tela: TelaDeEntrada | null = null;
  const vinculo = montarCompleto(() => tela?.refazerLista());
  const def: DefLista = {
    grade: "grade-colab-c",
    preferencia: "cicluz-colab-completo-colunas",
    colunas: [
      { chave: "nome", rotulo: "Colaborador" },
      { chave: "cpf", rotulo: "CPF", ocultavel: true },
      { chave: "funcao", rotulo: "Função", ocultavel: true },
      { chave: "estado", rotulo: "Cadastro completo" },
    ],
    rotuloDoIcone: "Colaborador",
    nota: "Terceira etapa da admissão: dados pessoais, endereço, documentos e dependentes. Use a seta da linha para abrir o cadastro do colaborador.",
    contagem: ["cadastro completo", "cadastros completos"],
    vazio: {
      titulo: "Nenhum colaborador no Cadastro Completo.",
      texto:
        'Aparecem aqui as pessoas com Exame Admissional APTO e Período de Teste aprovado. Use "Novo Colaborador" para preencher sem vínculo.',
    },
    aoNovo: () => tela?.abrirDaLista(vinculo.abrirNovo),
    topo: () => <ResumoDoCompleto P={pessoasDoSite()} />,
    itens: () =>
      lerPessoas((p) => !!p.complete || podeSeguir(p))
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
        .map((p) => ({
          id: p.id,
          nome: p.name,
          celulas: { cpf: cpfMascarado(p.cpf), funcao: p.jobName || "—" },
          estado: p.complete?.status === "concluido" ? "Concluído" : "Pendente",
          abrir: () => tela?.abrirDaLista(() => vinculo.abrirPessoa(p.id)),
          atalhos: [acompanhar(p)],
        })),
  };
  tela = criarTelaDeEntrada({
    viewId: "cadastro-completo",
    voltarId: "back-forms",
    titulo: "DES - Completo Colaborador C/Dependente",
    def,
    aoVoltarParaLista: (seguir) => seguir(),
  });
  // Pelo cartão do menu, o formulário começa sem ninguém.
  document.addEventListener(
    "click",
    (e) => {
      if ((e.target as Element).closest(".section-card[data-target=form]")) vinculo.desligar();
    },
    true,
  );
  /** O link demonstrativo (#cadastro-completo/<código>) abre direto no formulário, com o menu fechado. */
  function abrirPeloEndereco() {
    const codigo = LINK.exec(location.hash)?.[1];
    if (!codigo) return;
    R.carregar();
    tela!.abrirNoFormulario();
    document.dispatchEvent(new Event("cicluz-close-menu"));
    const p = R.lidos().people.find((x) => x.complete?.token === codigo);
    if (p) vinculo.abrirPessoa(p.id);
    else vinculo.linkPerdido();
  }
  window.addEventListener("hashchange", abrirPeloEndereco);
  setTimeout(abrirPeloEndereco, 0);
  return (codigo: string) => {
    if (location.hash === "#cadastro-completo/" + codigo) abrirPeloEndereco();
    else location.hash = "cadastro-completo/" + codigo;
  };
}

export function montarCadastro() {
  const editarSimples = montarSimples();
  const abrirCompleto = montarTelaDoCompleto();
  const w = window as unknown as {
    CicluzSimpleForm: { edit(id: string | null): void };
    CicluzPeople: CicluzPeople;
  };
  w.CicluzSimpleForm = { edit: editarSimples };
  w.CicluzPeople = criarPonte({ editarSimples: (id) => w.CicluzSimpleForm.edit(id), abrirCompleto });
  R.ligarLeitura();
}
