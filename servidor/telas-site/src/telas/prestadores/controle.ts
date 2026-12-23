import { createRef } from "react";
import { flushSync } from "react-dom";
import { site, type CicluzUniformUI } from "../../site/globais.ts";
import { criarLoja } from "../../site/loja.ts";
import type { Prestador } from "../exames/tipos.ts";
import * as D from "./dados.ts";
import { enderecoVazio, SERVICOS, type EnderecoNovo } from "./regras.ts";

// O estado das duas raízes React da tela (o corpo, com a lista, e o <form>, que o site leva para a janela de edição). Os campos não são
// controlados (o site mexe neles): o controle escreve e lê o valor pelas refs; os endereços guardam o que se digita na própria linha.

export type LinhaDeEndereco = EnderecoNovo & { chave: number };
export type Estado = {
  /** Sobe a cada leitura do documento, para a lista se refazer. */
  versao: number;
  titulo: string;
  rotuloSalvar: string;
  enderecos: LinhaDeEndereco[];
  erro: string;
  aviso: string;
};
export type Controle = ReturnType<typeof criarControle>;

const NOVO = { titulo: "Cadastro prestador", rotuloSalvar: "Salvar prestador" };
let chaves = 0;
const linha = (a: EnderecoNovo): LinhaDeEndereco => ({ ...a, chave: ++chaves });

export function criarControle(U: CicluzUniformUI, form: HTMLFormElement) {
  let editando: string | null = null;
  const loja = criarLoja<Estado>({ versao: 0, ...NOVO, enderecos: [], erro: "", aviso: "" });
  const mudar = (parcial: Partial<Estado>) => flushSync(() => loja.mudar(parcial));
  const campos = {
    name: createRef<HTMLInputElement>(),
    service: createRef<HTMLSelectElement>(),
    active: createRef<HTMLSelectElement>(),
    phone: createRef<HTMLInputElement>(),
    mobile: createRef<HTMLInputElement>(),
    site: createRef<HTMLInputElement>(),
    hours: createRef<HTMLInputElement>(),
    notes: createRef<HTMLTextAreaElement>(),
  };
  const valor = (c: keyof typeof campos) => campos[c].current?.value ?? "";
  function preencher(p?: Prestador) {
    const valores: Record<keyof typeof campos, string> = {
      name: p?.name ?? "",
      // Serviço que saiu da lista aparece como Outro.
      service: !p ? SERVICOS[0]! : SERVICOS.includes(p.service ?? "") ? p.service! : "Outro",
      active: !p || p.active ? "1" : "0",
      phone: p?.phone ?? "",
      mobile: p?.mobile ?? "",
      site: p?.site ?? "",
      hours: p?.hours ?? "",
      notes: p?.notes ?? "",
    };
    for (const c of Object.keys(campos) as (keyof typeof campos)[]) {
      const no = campos[c].current;
      if (no) no.value = valores[c];
    }
  }

  const repintar = () => {
    D.ler();
    mudar({ versao: loja.ler().versao + 1 });
  };
  function resetar() {
    U.closeEditor(form);
    editando = null;
    preencher();
    mudar({ ...NOVO, enderecos: [linha(enderecoVazio())], erro: "" });
  }
  function editar(p: Prestador) {
    editando = p.id;
    preencher(p);
    const titulo = "Editar prestador: " + p.name;
    mudar({ titulo, rotuloSalvar: "Salvar alterações", enderecos: p.addresses.map(linha), erro: "", aviso: "" });
    U.openEditor(form, titulo, resetar);
  }
  function salvar(e: Event) {
    e.preventDefault();
    const eraEdicao = !!editando,
      name = valor("name").trim();
    const erro = D.salvar(
      {
        name,
        service: valor("service"),
        phone: valor("phone"),
        mobile: valor("mobile"),
        site: valor("site").trim(),
        hours: valor("hours").trim(),
        notes: valor("notes").trim(),
        active: valor("active") === "1",
      },
      loja.ler().enderecos,
      editando,
    );
    if (erro) return mudar({ erro, aviso: "" });
    resetar();
    repintar();
    mudar({ aviso: (eraEdicao ? "Prestador atualizado: " : "Prestador cadastrado: ") + name + "." });
  }

  return {
    loja,
    campos,
    salvar,
    editar,
    repintar,
    abrir() {
      D.ler();
      resetar();
      repintar();
    },
    cancelar() {
      resetar();
      mudar({ aviso: "Edição descartada." });
    },
    acrescentar: () => mudar({ enderecos: [...loja.ler().enderecos, linha(enderecoVazio())] }),
    remover: (chave: number) => mudar({ enderecos: loja.ler().enderecos.filter((a) => a.chave !== chave) }),
    /** O que se digita fica na linha, sem redesenhar: o campo já mostra. */
    anotar(chave: number, parcial: Partial<EnderecoNovo>) {
      const a = loja.ler().enderecos.find((x) => x.chave === chave);
      if (a) Object.assign(a, parcial);
    },
    /** Máscara de telefone enquanto digita. */
    mascarar(campo: HTMLInputElement) {
      const P = site().CicluzPhoneBR;
      if (P) campo.value = P.mask(campo.value);
    },
  };
}
