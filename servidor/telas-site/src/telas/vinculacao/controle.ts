import { flushSync } from "react-dom";
import type { PgrResposta } from "@cicluz/shared/dp/pgr.ts";
import type { ExamesCargoResposta } from "@cicluz/shared/dp/exames-cargo.ts";
import { pedir } from "../../api/dp.ts";
import { cargosVigentes, site, type PecaUniforme } from "../../site/globais.ts";
import { criarLoja } from "../../site/loja.ts";
import type { ExamesDoCargo } from "../exames/tipos.ts";
import { gravarRiscos, lerPgr } from "../pgr/api.ts";
import { tiposDeExame } from "../tipos-exame/controle.ts";
import * as R from "./regras.ts";

// Estado de DES - Vinculação Rápida: lê os três lugares onde os vínculos já moram (uniforme por cargo, PGR e exames por cargo), guarda
// o que a pessoa mudou nas quatro abas e grava tudo num Salvar só. Cada lugar grava os seus cargos de uma vez, tudo ou nada; se um
// falhar, os outros ficam gravados e a mudança que faltou continua na tela.

type Fonte = "pecas" | "pgr" | "exames";
const FONTE: Record<R.Aba, Fonte> = { uniforme: "pecas", epi: "pecas", risco: "pgr", exame: "exames" };
const NOME: Record<Fonte, string> = { pecas: "Uniforme e EPI", pgr: "Riscos", exames: "Exames" };
const SEM_LEITURA = "Não foi possível ler os uniformes do servidor.";
const MAXIMO_DE_RISCOS = 500;
const EM_BRANCO =
  "As medidas ou o EPI deste perigo mudam de um cargo para outro: neste cargo vão em branco. Complete em DES - PGR / Riscos.";
const SEM_EXAMES = "Os exames por cargo são de quem edita colaboradores. Peça a permissão ao administrador.";

type Base = {
  linhasDasPecas: R.Linha[];
  linhas: R.Linha[];
  /** Chave do cargo no uniforme → chave do cargo no PGR e nos exames. */
  cargoDaLinha: Map<string, string>;
  vinculos: R.Vinculos;
  pecas: PecaUniforme[];
  editaPecas: boolean;
  pgr: PgrResposta | null;
  exames: ExamesDoCargo[];
  ativos: string[];
  erros: Partial<Record<Fonte, string>>;
};
export type JanelaAberta =
  { tipo: "coluna"; coluna: R.Coluna } | { tipo: "tirar"; riscos: string[] } | { tipo: "cancelar" };
type PorAba<T> = Record<R.Aba, T>;
export type EstadoVinculacao = {
  carga: "lendo" | "pronto";
  aba: R.Aba;
  busca: string;
  area: string;
  grupos: PorAba<string>;
  base: Base | null;
  grades: PorAba<R.Grade>;
  mudancas: PorAba<R.Valores>;
  salvando: boolean;
  erro: string;
  status: string;
  janela: JanelaAberta | null;
  /** Muda quando a tela é aberta com uma busca pronta: o campo é refeito com ela. */
  abertura: number;
};
export type ControleVinculacao = ReturnType<typeof criarControle>;

const porAba = <T>(v: T): PorAba<T> => ({ uniforme: v, epi: v, risco: v, exame: v });

/** A chave do cargo no uniforme (dist/uniforms.js, jobCatalog): a de referência é a mesma; a do cadastrado leva o nome e o CBO. */
const chaveNoUniforme = (e: ReturnType<typeof cargosVigentes>[number]) =>
  e.key.startsWith("ref:") ? e.key : "custom:" + JSON.stringify([e.j.nome, e.j.cbo || ""]);
const areasDe = (nome: string) => {
  const ids = site().CicluzJobCards?.forJobName(nome)?.card?.unitIds;
  return (ids?.length && site().CicluzOrg?.namesOf(ids, 1)) || [];
};
const emOrdem = (l: R.Linha[]) => l.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

function montarGrades(b: Base): PorAba<R.Grade> {
  const pedidos = b.pgr ? R.epiPedidoPeloPgr(b.pgr.riscos, b.linhasDasPecas, b.cargoDaLinha) : R.VAZIO;
  return {
    uniforme: b.erros.pecas ? R.GRADE_VAZIA : R.gradeDasPecas("uniforme", b.linhasDasPecas, b.vinculos, b.pecas),
    epi: b.erros.pecas ? R.GRADE_VAZIA : R.gradeDasPecas("epi", b.linhasDasPecas, b.vinculos, b.pecas, pedidos),
    risco: b.pgr ? R.gradeDosRiscos(b.linhas, b.pgr) : R.GRADE_VAZIA,
    exame: b.erros.exames ? R.GRADE_VAZIA : R.gradeDosExames(b.linhas, b.ativos, b.exames),
  };
}

export function criarControle() {
  const loja = criarLoja<EstadoVinculacao>({
    carga: "lendo",
    aba: "uniforme",
    busca: "",
    area: "",
    grupos: porAba(""),
    base: null,
    grades: porAba(R.GRADE_VAZIA),
    mudancas: porAba(R.VAZIO),
    salvando: false,
    erro: "",
    status: "",
    janela: null,
    abertura: 0,
  });
  const mudar = (parcial: Partial<EstadoVinculacao>) => flushSync(() => loja.mudar(parcial));
  const total = () => R.ABAS.reduce((n, [a]) => n + R.quantas(loja.ler().mudancas[a]), 0);

  /** Põe os dados novos na tela e mantém as mudanças que ainda valem. */
  function aplicar(base: Base, extra: Partial<EstadoVinculacao> = {}) {
    const grades = montarGrades(base);
    const m = { ...loja.ler().mudancas, ...extra.mudancas };
    const mudancas = Object.fromEntries(
      R.ABAS.map(([a]) => [a, base.erros[FONTE[a]] ? m[a] : R.manterMudancas(grades[a], m[a])]),
    ) as PorAba<R.Valores>;
    mudar({ ...extra, base, grades, mudancas, carga: "pronto" });
  }

  function dasPecas(): Pick<Base, "vinculos" | "pecas" | "linhasDasPecas" | "editaPecas"> {
    const st = site().CicluzUniformStore;
    const jobs = st?.jobs() ?? [];
    return {
      vinculos: st?.get().references ?? {},
      pecas: site().CicluzUniformData?.uniforms ?? [],
      linhasDasPecas: emOrdem(
        jobs.map((j) => ({
          chave: j.key,
          nome: j.full && !j.name.includes(j.full) ? j.full : j.name,
          curto: j.name,
          areas: areasDe(j.full || j.name),
        })),
      ),
      editaPecas: !!st?.get().podeEditar,
    };
  }

  async function ler(): Promise<Base> {
    const st = site().CicluzUniformStore;
    const [, pgr, exames] = await Promise.all([
      st?.carregar(),
      lerPgr(),
      pedir<ExamesCargoResposta>("GET", "exames-cargo"),
      tiposDeExame.carregar(),
    ]);
    const erros: Base["erros"] = {};
    if (!st?.carregado() || st.failed?.()) erros.pecas = SEM_LEITURA;
    if (!pgr.dados) erros.pgr = pgr.erro;
    const tipos = tiposDeExame.loja.ler();
    if (!exames.ok) erros.exames = exames.status === 403 ? SEM_EXAMES : exames.erro;
    else if (tipos.carga !== "pronto") erros.exames = tipos.erro;
    const vigentes = cargosVigentes();
    return {
      ...dasPecas(),
      linhas: emOrdem(vigentes.map((e) => ({ chave: e.id, nome: e.j.nome, areas: areasDe(e.j.nome) }))),
      cargoDaLinha: new Map(vigentes.map((e) => [chaveNoUniforme(e), e.id])),
      pgr: pgr.dados ?? null,
      exames: exames.ok ? exames.data.cargos : [],
      ativos: tiposDeExame.complementares(),
      erros,
    };
  }

  let leitura = 0;
  async function carregar() {
    const esta = ++leitura;
    mudar({ carga: "lendo", erro: "" });
    const base = await ler();
    if (esta === leitura) aplicar(base);
  }

  type Feito = { base?: Partial<Base>; erro?: string; mudou?: boolean };
  async function gravarFonte(f: Fonte, e: EstadoVinculacao, b: Base): Promise<Feito> {
    if (f === "pecas") {
      const envio = R.envioDasPecas(b.linhasDasPecas, b.vinculos, [e.mudancas.uniforme, e.mudancas.epi]);
      if ("erro" in envio) return envio;
      const r = await site().CicluzUniformesApi!.gravarCargos(envio.cargos);
      if (!r.estado) return { erro: r.erro ?? SEM_LEITURA, mudou: r.status === 409 };
      site().CicluzUniformStore!.aplicar(r.estado);
      return { base: dasPecas() };
    }
    if (f === "pgr") {
      const envio = R.envioDosRiscos(b.pgr!, e.mudancas.risco);
      const muitos = Math.max(envio.gravar.length, envio.excluir.length);
      if (muitos > MAXIMO_DE_RISCOS)
        return {
          erro:
            "são " + muitos + " de uma vez e o limite é " + MAXIMO_DE_RISCOS + ". Desfaça uma parte e salve de novo.",
        };
      const r = await gravarRiscos(envio);
      return r.dados ? { base: { pgr: r.dados } } : { erro: r.erro, mudou: !!r.mudou };
    }
    const envio = R.envioDosExames(e.grades.exame, b.exames, e.mudancas.exame);
    if ("erro" in envio) return envio;
    const r = await pedir<ExamesCargoResposta>("PUT", "exames-cargo", envio);
    if (!r.ok) return { erro: r.erro, mudou: r.status === 409 || r.status === 404 };
    // A guia, os alertas e "sugerido em N cargos" leem destes dois.
    void site().CicluzExamesCargo?.carregar();
    void tiposDeExame.carregar();
    return { base: { exames: r.data.cargos } };
  }

  /** Um Salvar para as quatro abas. confirmado: a pessoa já viu a lista dos riscos que saem do cargo. */
  async function salvar(confirmado = false) {
    const e = loja.ler();
    if (e.salvando || e.carga === "lendo" || !e.base) return;
    const fontes = (["pecas", "pgr", "exames"] as const).filter((f) =>
      R.ABAS.some(([a]) => FONTE[a] === f && R.quantas(e.mudancas[a])),
    );
    if (!fontes.length) return mudar({ status: "Nada mudou.", erro: "" });
    const saem = R.riscosQueSaem(e.grades.risco, e.mudancas.risco);
    if (saem.length && !confirmado) return mudar({ janela: { tipo: "tirar", riscos: saem } });
    mudar({ salvando: true, erro: "", status: "Salvando…", janela: null });
    let base = e.base;
    const mudancas = { ...e.mudancas };
    const salvos: string[] = [];
    const erros: string[] = [];
    let reler = false;
    for (const f of fontes) {
      // Dado que não foi lido não é gravado: a mudança espera a próxima leitura.
      const semLer = base.erros[f];
      const r: Feito = semLer
        ? { erro: semLer }
        : await gravarFonte(f, e, base).catch(() => ({ erro: "não foi possível gravar. Tente de novo." }));
      if (r.base) {
        base = { ...base, ...r.base };
        for (const [a] of R.ABAS) if (FONTE[a] === f) mudancas[a] = R.VAZIO;
        salvos.push(NOME[f]);
      } else {
        erros.push(NOME[f] + ": " + r.erro);
        reler ||= !!r.mudou;
      }
    }
    // Outro aparelho gravou antes: relê e mantém o que foi marcado, para conferir e salvar de novo.
    if (reler) {
      const nova = await ler().catch(() => null);
      const leu = !!nova && !Object.keys(nova.erros).length;
      if (leu) base = nova;
      erros.push(
        leu
          ? "Os dados foram relidos: confira as células marcadas e, se ainda faltar alguma, salve de novo."
          : "Não foi possível reler os dados: saia da tela e abra de novo antes de salvar.",
      );
    }
    aplicar(base, {
      mudancas,
      salvando: false,
      erro: erros.join(" "),
      status: salvos.length ? "Salvo: " + salvos.join(", ") + "." : "",
    });
  }

  return {
    loja,
    mudar,
    carregar,
    salvar,
    total,
    /** Abre na aba e no cargo pedidos. Com mudança por salvar, a tela volta como estava. */
    abrir(o: { aba?: string; busca?: string }) {
      const e = loja.ler();
      const pendente = total();
      mudar({
        aba: R.ehAba(o.aba) ? o.aba : e.aba,
        ...(o.busca === undefined ? {} : { busca: o.busca, area: "" }),
        abertura: e.abertura + 1,
        janela: null,
        erro: "",
        status: pendente ? "As mudanças que você deixou por salvar continuam aqui." : "",
      });
      if (!pendente) return carregar();
      return Promise.resolve();
    },
    celula(linha: string, coluna: string, valor: string) {
      const e = loja.ler();
      const nova = R.mudarCelula(e.grades[e.aba], e.mudancas[e.aba], linha, coluna, valor);
      const criaRisco = e.aba === "risco" && valor && !R.valorDe(e.grades.risco.valores, linha, coluna);
      const emBranco = criaRisco && e.base?.pgr && R.modeloDoRisco(e.base.pgr, coluna)?.igual === false;
      mudar({ mudancas: { ...e.mudancas, [e.aba]: nova }, status: emBranco ? EM_BRANCO : "", erro: "" });
    },
    /** Aplica nos cargos que estão à mostra; só marca na tela, falta salvar. */
    coluna(c: R.Coluna, valor: string) {
      const e = loja.ler();
      const g = e.grades[e.aba];
      const linhas = R.filtrarLinhas(g.linhas, e.busca, e.area);
      const nova = R.aplicarNaColuna(g, e.mudancas[e.aba], linhas, c.id, valor);
      mudar({ mudancas: { ...e.mudancas, [e.aba]: nova }, status: c.nome + " aplicado. Falta salvar.", erro: "" });
    },
    cancelar: () => mudar({ mudancas: porAba(R.VAZIO), janela: null, erro: "", status: "Mudanças descartadas." }),
    /** Pode mexer nesta aba: o servidor decide de novo ao gravar. */
    podeEditar(aba: R.Aba) {
      const b = loja.ler().base;
      if (!b || b.erros[FONTE[aba]]) return false;
      return aba === "risco" ? !!b.pgr?.podeEditar : aba === "exame" ? true : b.editaPecas;
    },
    erroDaAba: (aba: R.Aba) => loja.ler().base?.erros[FONTE[aba]] ?? "",
  };
}
