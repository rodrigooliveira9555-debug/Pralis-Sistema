import { site, type Pessoa } from "../../site/globais.ts";
import type { Loja } from "../../site/loja.ts";
import type { Destino } from "./dados.ts";
import type { Categoria } from "./categorias.ts";
import type { Registro } from "./regras.ts";

/** cat: "" é a lista; o id de uma categoria, os pessoais ou os comprovantes. vez: quantas vezes a tela abriu. */
export type Estado = { cat: string; pessoaId: string; aviso: string; vez: number };
export type Controle = {
  loja: Loja<Estado>;
  abrir(cat: string, pessoaId?: string): void;
  /** Escolher o arquivo (ou tirar a foto) do registro; sem registro, cria um. */
  escolherArquivo(p: Pessoa, cat: Categoria, r: Registro | null, modo: Destino["mode"], camera: boolean): void;
};

const P = () => site().CicluzPeople!;
export const pessoaPorId = (id: string) => P().byId(id);
/** Todas as pessoas do cadastro, relidas do aparelho. */
export function pessoas(): Pessoa[] {
  P().load();
  return P().get().people;
}
/** Os ativos de Colaboradores Cadastrados, em ordem: nunca uma lista paralela. */
export const ativos = () =>
  pessoas()
    .filter((p) => p.status === "ATIVO")
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
export const cpfDe = (p: Pessoa) => (p.cpf && site().CicluzFieldRules?.cpfMask(p.cpf)) || p.cpf || "";
