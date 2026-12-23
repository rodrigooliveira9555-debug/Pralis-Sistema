import { createRef } from "react";
import type { Pessoa } from "../../site/globais.ts";
import type { ExameGravado } from "./tipos.ts";

// O estado que as duas telas de exame dividem (DES - Emissão da Guia e DES - Resultado de Exames) e os campos da guia. Os campos de
// texto não são controlados (regra da ilha: o site mexe neles): o controle guarda as refs e escreve/lê o valor por elas.

/** De onde o exame foi aberto: as ações da janela são as da tela. */
export type TelaDeExame = "guia" | "resultado";
export type JanelaExame =
  | null
  | { tipo: "detalhes"; x: ExameGravado; tela: TelaDeExame }
  | { tipo: "resultado" | "excluir" | "proibido" | "receber-aso" | "conferir-aso"; x: ExameGravado }
  | { tipo: "link"; p: Pessoa; link: string };

export type EstadoExames = {
  /** Sobe a cada leitura das pessoas do site (P.load): as listas se refazem. */
  versao: number;
  /** Sobe a cada mudança na guia (input/change do formulário): a pré-visualização e a mensagem se refazem. */
  guia: number;
  titulo: string;
  editando: string | null;
  pessoa: string;
  tipo: string;
  complementar: string;
  marcados: string[];
  /** Sobe a cada vez que o antigo refazia a lista de complementares (os quadradinhos são novos). */
  pintura: number;
  empresa: string;
  notaEmpresa: string;
  prestador: string;
  unidade: string;
  /** Chave do exame sendo editado: o prestador e o endereço dele aparecem mesmo inativos. */
  chaveOriginal: string;
  novoCargo: string;
  agenda: string;
  /** O bloco "Se trocar de função e setor" (refeito nos mesmos momentos do antigo, paintType). */
  mudanca: boolean;
  erro: string;
  aviso: string;
  salvando: boolean;
  menuEnvio: boolean;
  janela: JanelaExame;
  /** A etapa da guia à vista (R.ETAPAS). */
  passo: number;
};

export const INICIAL: EstadoExames = {
  versao: 0,
  guia: 0,
  titulo: "Novo encaminhamento",
  editando: null,
  pessoa: "",
  tipo: "",
  complementar: "",
  marcados: [],
  pintura: 0,
  empresa: "",
  notaEmpresa: "",
  prestador: "",
  unidade: "",
  chaveOriginal: "",
  novoCargo: "",
  agenda: "Pendente",
  mudanca: false,
  erro: "",
  aviso: "",
  salvando: false,
  menuEnvio: false,
  janela: null,
  passo: 0,
};

const entrada = () => createRef<HTMLInputElement>();
export const criarCampos = () => ({
  cnpj: entrada(),
  autorizador: entrada(),
  telefoneAutorizador: entrada(),
  whatsapp: entrada(),
  cpf: entrada(),
  rg: entrada(),
  cargo: entrada(),
  setor: entrada(),
  novoSetor: entrada(),
  cbo: entrada(),
  hora: entrada(),
  encaminhador: entrada(),
  novaOpcao: entrada(),
  nascimento: entrada(),
  admissao: entrada(),
  dia: entrada(),
  encaminhamento: entrada(),
  assinatura: createRef<HTMLCanvasElement>(),
});
export type CampoDeTexto = Exclude<keyof ReturnType<typeof criarCampos>, "assinatura">;
