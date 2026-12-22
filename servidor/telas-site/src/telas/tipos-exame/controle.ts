import { flushSync } from "react-dom";
import { chaveDoTipo, type TipoExame, type TiposExameResposta } from "@cicluz/shared/dp/tipos-exame.ts";
import type { TipoExameEntrada } from "@cicluz/shared/dp/tipos-exame-esquemas.ts";
import { pedir } from "../../api/dp.ts";
import { site } from "../../site/globais.ts";
import { criarLoja } from "../../site/loja.ts";

// Cadastro dos tipos de exame (servidor/api/src/dp/tipos-exame.controller.ts; toda resposta é o cadastro inteiro). Um só para o site
// todo: a tela DES - Tipos de Exame grava; a guia, os exames por cargo e os exames da vaga leem as opções daqui. Substitui a lista
// que ficava no documento cicluz-exames-complementares-v1.

export type Mostrar = "ativos" | "desativados";
export type EstadoTipos = {
  carga: "parado" | "lendo" | "pronto" | "falha";
  tipos: TipoExame[];
  erro: string;
  status: string;
  mostrar: Mostrar;
  /** O tipo aberto na janela; "novo" = cadastro; null = nenhuma. */
  janela: TipoExame | "novo" | null;
};

const SEM_ACESSO = "Os tipos de exame são de quem edita colaboradores. Peça a permissão ao administrador.";

function criarTipos() {
  const loja = criarLoja<EstadoTipos>({
    carga: "parado",
    tipos: [],
    erro: "",
    status: "",
    mostrar: "ativos",
    janela: null,
  });
  const mudar = (parcial: Partial<EstadoTipos>) => flushSync(() => loja.mudar(parcial));
  let lendo: Promise<void> | null = null;

  /** Relê o cadastro. Se a leitura falhar, o que já estava na tela continua. */
  function carregar(): Promise<void> {
    lendo ??= (async () => {
      loja.mudar({ carga: "lendo" });
      const r = await pedir<TiposExameResposta>("GET", "tipos-exame");
      if (r.ok) mudar({ carga: "pronto", tipos: r.data.tipos, erro: "" });
      else mudar({ carga: "falha", erro: r.status === 403 ? SEM_ACESSO : r.erro });
    })().finally(() => {
      lendo = null;
    });
    return lendo;
  }
  const garantir = () => (loja.ler().carga === "pronto" ? Promise.resolve() : carregar());
  const achar = (nome: string) => loja.ler().tipos.find((t) => chaveDoTipo(t.nome) === chaveDoTipo(nome));

  /** Grava; devolve a mensagem de erro (a janela continua aberta) ou null. */
  async function gravar(id: string | null, corpo: TipoExameEntrada): Promise<string | null> {
    const r = await pedir<TiposExameResposta>(
      id ? "PUT" : "POST",
      "tipos-exame" + (id ? "/" + encodeURIComponent(id) : ""),
      corpo,
    );
    if (!r.ok) return r.erro;
    mudar({ carga: "pronto", tipos: r.data.tipos, erro: "", status: corpo.nome.trim() + " salvo." });
    // O nome novo já foi para os exames por cargo e por vaga, no servidor.
    if (id) void site().CicluzExamesCargo?.carregar();
    return null;
  }

  return {
    loja,
    mudar,
    carregar,
    garantir,
    gravar,
    achar,
    /** Os complementares que a guia, o cargo e a vaga oferecem: os ativos, em ordem. */
    complementares: () =>
      loja
        .ler()
        .tipos.filter((t) => t.grupo === "complementar" && t.ativo)
        .map((t) => t.nome)
        .sort((a, b) => a.localeCompare(b, "pt-BR")),
    /** Só com o cadastro lido dá para dizer que um exame foi desativado. */
    desativado: (nome: string) => achar(nome)?.ativo === false,
    /** Cadastra pela guia, só com o nome; o DP completa depois. Devolve o nome cadastrado ou o erro. */
    async acrescentar(digitado: string): Promise<{ nome: string } | { erro: string }> {
      const ja = achar(digitado);
      if (ja?.ativo && ja.grupo === "complementar") return { nome: ja.nome };
      const erro = await gravar(null, {
        nome: digitado,
        codigoEsocial: "",
        preparatorio: "",
        prestadorId: null,
        ativo: true,
        versao: null,
      });
      return erro ? { erro } : { nome: achar(digitado)?.nome ?? digitado };
    },
  };
}
export type ControleTipos = ReturnType<typeof criarTipos>;
export const tiposDeExame = criarTipos();
