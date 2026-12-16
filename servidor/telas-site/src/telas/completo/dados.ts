import { dataBR, lerData } from "../../site/formato.ts";
import { DEPENDENTE, ENDERECO, IDENTIFICACAO, MARCAS, ORIGEM, type DefCampo } from "./campos.ts";

// A tela ⇄ os dados do contrato (servidor/shared/src/dp/completo.ts), pelo nome de cada campo. Antes era dist/dp/cadastro-completo.js,
// que achava o campo pelo rótulo. Nada do Completo fica guardado no aparelho: só a tela tem os dados até gravar.

export type Valores = Record<string, string>;
/** Os campos do dependente (texto) e as marcas de "Informado para" (sim ou não). */
export type Dependente = Record<string, string | boolean | undefined>;
export type DadosDoCompleto = {
  pessoais: Valores;
  endereco: Valores;
  temDependentes: string;
  dependentes: Dependente[];
};
export type DadosParciais = {
  pessoais?: Valores;
  endereco?: Valores;
  temDependentes?: string;
  dependentes?: Dependente[];
};

export const PESSOAIS: DefCampo[] = [...IDENTIFICACAO, ...ORIGEM];
const soDigitos = (v: string) => v.replace(/\D/g, "");
/** CPF com a máscara da tela (000.000.000-00): o field-validation.js do site exige esse formato para salvar. */
export const cpfBR = (v: string) =>
  /^\d{11}$/.test(v || "") ? v.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4") : v;
const fone = (v: string) =>
  /^\d{10,11}$/.test(v || "") ? "(" + v.slice(0, 2) + ") " + v.slice(2, -4) + "-" + v.slice(-4) : v;
const cep = (v: string) => (/^\d{8}$/.test(v || "") ? v.slice(0, 5) + "-" + v.slice(5) : v);

/** O valor gravado → o que o campo mostra (data em DD/MM/AAAA, CPF com máscara). */
export function paraOCampo(c: DefCampo, v: unknown) {
  const s = typeof v === "string" ? v : "";
  if (c.tipo === "data") return /^\d{4}-\d{2}-\d{2}$/.test(s) ? dataBR(s) : s;
  if (c.chave === "cpf") return cpfBR(soDigitos(s)) || s;
  return s;
}
/** O que o campo mostra → o valor gravado (data em AAAA-MM-DD; inválida ou incompleta vai vazia). */
export function doCampo(c: DefCampo, v: string) {
  const s = v.trim();
  if (c.tipo === "data") return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : lerData(s);
  return s;
}

type Campo = HTMLInputElement | HTMLSelectElement;
const campoDe = (raiz: ParentNode, nome: string) => raiz.querySelector<Campo>('[name="' + nome + '"]');
/** Os cartões de dependente na ordem da tela. */
export const cartoes = (form: ParentNode) => [...form.querySelectorAll<HTMLElement>(".dep-card")];

function lerGrupo(raiz: ParentNode, prefixo: string, defs: DefCampo[]) {
  const out: Valores = {};
  for (const c of defs) {
    const x = campoDe(raiz, prefixo + c.chave);
    if (x) out[c.chave] = doCampo(c, x.value);
  }
  return out;
}
function escreverGrupo(raiz: ParentNode, prefixo: string, defs: DefCampo[], origem: Record<string, unknown>) {
  for (const c of defs) {
    const x = campoDe(raiz, prefixo + c.chave);
    if (x && c.chave in origem) x.value = paraOCampo(c, origem[c.chave]);
  }
}

/** Tela → dados do contrato. */
export function coletar(form: ParentNode): DadosDoCompleto {
  const dependentes = cartoes(form).map((card) => {
    const d: Dependente = lerGrupo(card, "dep.", DEPENDENTE);
    for (const [k] of MARCAS) d[k] = !!campoDe(card, "dep." + k)?.matches(":checked");
    return d;
  });
  return {
    pessoais: lerGrupo(form, "pessoais.", PESSOAIS),
    endereco: lerGrupo(form, "endereco.", ENDERECO),
    temDependentes: campoDe(form, "temDependentes")?.value || "",
    dependentes,
  };
}

/**
 * Dados gravados → tela. Limpa tudo antes; os cartões de dependente são os da tela, quantos os dados tiverem (quem desenha os
 * cartões é a tela: definirDependentes desenha na hora, antes de escrever).
 */
export function preencher(form: HTMLElement, dados: DadosParciais | null, definirDependentes: (n: number) => void) {
  definirDependentes(dados?.dependentes?.length || 0);
  for (const x of form.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input,select,textarea")) {
    if (x instanceof HTMLInputElement && ["checkbox", "radio"].includes(x.type)) x.checked = false;
    else if (x.type !== "file" && x.name) x.value = "";
    x.setCustomValidity("");
  }
  if (!dados) return;
  escreverGrupo(form, "pessoais.", PESSOAIS, dados.pessoais || {});
  escreverGrupo(form, "endereco.", ENDERECO, dados.endereco || {});
  const tem = campoDe(form, "temDependentes");
  if (tem) tem.value = dados.temDependentes || "";
  cartoes(form).forEach((card, i) => {
    const d = dados.dependentes?.[i] || {};
    escreverGrupo(card, "dep.", DEPENDENTE, d);
    for (const [k] of MARCAS) {
      const x = campoDe(card, "dep." + k);
      if (x instanceof HTMLInputElement) x.checked = !!d[k];
    }
  });
}

/** O campo preenchido como aparece na revisão e na ficha (data, CPF, telefone e CEP formatados). */
function mostrar(c: DefCampo, v: unknown) {
  const s = typeof v === "string" ? v : "";
  if (c.tipo === "data") return /^\d{4}-\d{2}-\d{2}$/.test(s) ? dataBR(s) : s;
  if (c.chave === "cpf") return cpfBR(s);
  if (c.chave === "telefone") return fone(s);
  if (c.chave === "cep") return cep(s);
  return s;
}
/** [rótulo, valor] na ordem da tela, só o que foi preenchido. */
export function linhasDe(defs: DefCampo[], origem: Record<string, unknown> | undefined): [string, string][] {
  const out: [string, string][] = [];
  for (const c of defs) {
    const v = origem?.[c.chave];
    if (v) out.push([c.rotulo, mostrar(c, v)]);
  }
  return out;
}
/** Para a ficha do colaborador: o resumo e cada dependente. */
export function linhas(dados: DadosParciais | null | undefined) {
  if (!dados) return { resumo: [] as [string, string][], dependentes: [] as [string, string][][] };
  const resumo = [...linhasDe(PESSOAIS, dados.pessoais), ...linhasDe(ENDERECO, dados.endereco)];
  if (dados.temDependentes) resumo.push(["Você tem dependentes?", dados.temDependentes]);
  return {
    resumo,
    dependentes: (dados.dependentes || []).map((d) => [
      ...linhasDe(DEPENDENTE, d),
      ...MARCAS.filter(([k]) => d[k]).map(([, r]) => [r, "Informado"] as [string, string]),
    ]),
  };
}
