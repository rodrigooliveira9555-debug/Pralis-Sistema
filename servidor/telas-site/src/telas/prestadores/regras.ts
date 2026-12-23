import { dobrar } from "../../site/formato.ts";
import { site } from "../../site/globais.ts";
import type { Endereco, Prestador } from "../exames/tipos.ts";

export const SERVICOS = ["Medicina do Trabalho", "Segurança do Trabalho", "Contabilidade", "Outro"];

/** Endereço no formulário: sem id enquanto não foi salvo (só esse pode ser removido). */
export type EnderecoNovo = Omit<Endereco, "id"> & { id?: string };
export const enderecoVazio = (): EnderecoNovo => ({ label: "", street: "", city: "", active: true });

/** O que o formulário grava, já aparado. */
export type Rascunho = Required<
  Pick<Prestador, "name" | "service" | "phone" | "mobile" | "site" | "hours" | "notes" | "active">
>;

/** Os endereços em que algo foi escrito: o que ficou todo em branco não conta. */
export const enderecosUsados = (l: EnderecoNovo[]) =>
  l.filter((a) => a.label.trim() || a.street.trim() || a.city.trim());

const telefoneRuim = (telefone: string) => {
  const P = site().CicluzPhoneBR;
  return !!telefone && !!P && !P.valid(telefone);
};

/** Tudo o que impede salvar, numa frase só; "" quando está certo. */
export function errosDoPrestador(
  r: Rascunho,
  enderecos: EnderecoNovo[],
  existentes: Prestador[],
  editando: string | null,
): string {
  const usados = enderecosUsados(enderecos);
  const repetido = existentes.some(
    (p) => p.id !== editando && dobrar(p.name) === dobrar(r.name) && p.service === r.service,
  );
  return [
    !r.name && "Informe o nome do prestador.",
    !usados.length && "Cadastre ao menos um endereço.",
    usados.some((a) => !a.label.trim() || !a.street.trim() || !a.city.trim()) &&
      "Cada endereço precisa de unidade, endereço completo e cidade.",
    repetido && "Já existe um prestador com este nome e tipo de serviço.",
    telefoneRuim(r.phone) && "Telefone inválido. Use DDD + número.",
    telefoneRuim(r.mobile) && "Celular inválido. Use DDD + número.",
  ]
    .filter(Boolean)
    .join(" ");
}

export const porNome = (a: Prestador, b: Prestador) => a.name.localeCompare(b.name, "pt-BR");

/** A lista da tela: os ativos primeiro, cada parte em ordem alfabética. */
export const paraLista = (l: Prestador[]) =>
  [...l].sort((a, b) => Number(b.active) - Number(a.active) || porNome(a, b));

/** Coluna Endereços: só os ativos. */
export const textoDosEnderecos = (p: Prestador) =>
  p.addresses
    .filter((a) => a.active !== false)
    .map((a) => a.label + " — " + a.street + ", " + a.city)
    .join(" | ") || "—";
