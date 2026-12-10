import {
  cnpjValido,
  formatarNomeSistema,
  PatrimonioDominio as PD,
  type BemResposta,
  type FichaQueUsaBem,
  type ResumoPatrimonio,
  type TiposPatrimonioResposta,
} from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { nosDaArvoreDeLocais, type NoArvore } from "../../componentes/Arvore";
import { Tela } from "../../moldura/Tela";
import { useSessao } from "../../sessao/sessao";
import { BlocoAquisicao, BlocoCaracteristicas, BlocoDepreciacao, BlocoTecnico } from "./BlocosMeio";
import { BlocoDados } from "./BlocoDados";
import { BlocoLocal } from "./BlocoLocal";
import { BlocoManutencao } from "./BlocoManutencao";
import { bemDoRascunho, rascunhoDe, type Rascunho } from "./estado";

// RET - Patrimônios: o formulário do bem em React (migração entrega 4, partes 3 e 4 juntas, decisão do Zé, 09/12/2026). Os 7 blocos do
// Formulário de Cadastro de Patrimônio (P-65): o bloco 1 sempre aberto e obrigatório; os blocos 2 a 7 com a chave Sim/Não. Fotos, documentos,
// ficha técnica e áudio (parte 5, patrimonio/Arquivos.tsx) ficam neste aparelho e o bem guarda a referência. Salva pelo servidor, que
// confere as mesmas regras (servidor/shared/src/patrimonio-dominio.ts).

type Bem = PD.Bem;
export type Fornecedor = { id: string; nome: string; ativo: boolean };
export type GrupoDespesa = {
  id: string;
  nome: string;
  ativo: boolean;
  subgrupos: { id: string; nome: string; ativo: boolean }[];
};
export type Colaborador = { id: string; nome: string; cargo: string; localId: string; ativo: boolean };
export type Dados = {
  bens: Bem[];
  porId: Map<string, Bem>;
  apis: Map<string, BemResposta>;
  tiposProcesso: ResumoPatrimonio["tiposProcesso"];
  tipos: TiposPatrimonioResposta;
  nos: NoArvore[];
  fornecedores: Fornecedor[];
  unidades: string[];
  gruposDespesa: GrupoDespesa[];
  colaboradores: Colaborador[] | null; // null: sem acesso à lista de colaboradores
};
export type Ctx = {
  r: Rascunho;
  mudar: (m: Partial<Rascunho>) => void;
  d: Dados;
  bem: Bem;
  novo: boolean;
  hoje: string;
};

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const txt = (v: unknown) => (v == null ? "" : String(v));
const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const hojeIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const novoId = (prefixo: string) => `${prefixo}-${crypto.randomUUID()}`;

/** Textos que o site formata sozinho ao sair do campo (formatSystemName); os de código e número (série, plaqueta, nota...) ficam como digitados. */
const FORMATADOS = ["nomeTecnico", "marca", "modelo"] as const;
const FORMATADOS_LOC = ["empresa", "unidade", "estabelecimento", "departamento", "ambiente", "sala", "andar"];
const FORMATADOS_RESP = ["nome", "cargo", "departamento"];
function formatarComoOSite(b: Bem): Bem {
  const f = (v: unknown) => (typeof v === "string" && v.trim() ? formatarNomeSistema(v) : v);
  const loc = obj(b.localizacao),
    resp = obj(b.responsavel),
    gar = obj(b.garantia),
    seg = obj(b.seguro),
    man = obj(b.manutencao),
    insp = obj(b.inspecao),
    tec = obj(b.tecnicas);
  const cont = obj(b.contabil);
  return {
    ...b,
    ...Object.fromEntries(FORMATADOS.map((k) => [k, f(b[k])])),
    localizacao: { ...loc, ...Object.fromEntries(FORMATADOS_LOC.map((k) => [k, f(loc[k])])) },
    responsavel: { ...resp, ...Object.fromEntries(FORMATADOS_RESP.map((k) => [k, f(resp[k])])) },
    garantia: { ...gar, empresa: f(gar["empresa"]), contato: f(gar["contato"]) },
    seguro: { ...seg, seguradora: f(seg["seguradora"]) },
    manutencao: { ...man, responsavel: f(man["responsavel"]) },
    inspecao: { ...insp, tipo: f(insp["tipo"]), responsavel: f(insp["responsavel"]) },
    contabil: { ...cont, grupo: f(cont["grupo"]) },
    tecnicas: Object.fromEntries(
      Object.entries(tec).map(([k, x]) => [k, ["especificacoes", "observacoes", "voltagem"].includes(k) ? x : f(x)]),
    ),
  };
}

async function carregar(): Promise<Dados> {
  const chaves = ["cicluz-location-tree-v1", "cicluz-compras-v1", "cicluz-financial-hierarchy-v1"].join(",");
  const [resumo, tipos, { documentos }, colab] = await Promise.all([
    chamarApi<ResumoPatrimonio>("/patrimonio/resumo"),
    chamarApi<TiposPatrimonioResposta>("/patrimonio/tipos"),
    chamarApi<{ documentos: { chave: string; valor: string }[] }>(`/documentos?chaves=${encodeURIComponent(chaves)}`),
    chamarApi<{ colaboradores: Obj[] }>("/dp/colaboradores").catch(() => null),
  ]);
  const ler = (k: string): unknown => {
    const doc = documentos.find((x) => x.chave === k);
    try {
      return doc ? (JSON.parse(doc.valor) as unknown) : null;
    } catch {
      return null;
    }
  };
  const compras = obj(ler("cicluz-compras-v1"));
  const fornecedores = (Array.isArray(compras["fornecedores"]) ? (compras["fornecedores"] as unknown[]) : [])
    .map(obj)
    .map((f) => ({ id: txt(f["id"]), nome: txt(f["nome"]), ativo: f["situacao"] == null || f["situacao"] === "ativo" }))
    .filter((f) => f.id)
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  // As unidades de medida do Compras (as mesmas que o site oferece na peça).
  const cadastradas = (Array.isArray(compras["unidades"]) ? (compras["unidades"] as unknown[]) : [])
    .filter((u) => typeof u === "string" || obj(u)["ativa"] !== false)
    .map((u) => (typeof u === "string" ? u : txt(obj(u)["sigla"])))
    .filter(Boolean);
  // Sem lista no documento, as iniciais do Compras (dist/compras/dados.js › UNIDADES_INICIAIS).
  const unidades = cadastradas.length ? cadastradas : ["UN", "KG", "CX", "FD", "PC", "SC", "MI", "LT", "DZ", "G", "ML"];
  const despesas = obj(ler("cicluz-financial-hierarchy-v1"))["despesas"];
  const gruposDespesa = (Array.isArray(despesas) ? (despesas as unknown[]) : []).map(obj).map((g) => ({
    id: txt(g["id"]),
    nome: txt(g["name"]),
    ativo: g["active"] !== false,
    subgrupos: (Array.isArray(g["children"]) ? (g["children"] as unknown[]) : [])
      .map(obj)
      .map((s) => ({ id: txt(s["id"]), nome: txt(s["name"]), ativo: s["active"] !== false })),
  }));
  const colaboradores = colab
    ? colab.colaboradores.map((c) => {
        const posto = obj(obj(c["posto"])["posto"]);
        return {
          id: txt(c["id"]),
          nome: txt(c["nome"]),
          cargo: txt(posto["cargoNome"]),
          localId: txt(posto["localId"]),
          ativo: txt(c["situacao"]).toLowerCase() === "ativo",
        };
      })
    : null;
  const bens = resumo.bens.map((api) => PD.bemDaApi(api));
  return {
    bens,
    porId: new Map(bens.map((b) => [txt(b.id), b])),
    apis: new Map(resumo.bens.map((b) => [b.id, b])),
    tiposProcesso: resumo.tiposProcesso,
    tipos,
    nos: nosDaArvoreDeLocais(ler("cicluz-location-tree-v1")),
    fornecedores,
    unidades,
    gruposDespesa,
    colaboradores,
  };
}

type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; d: Dados; bem: Bem; r: Rascunho };

/**
 * Jeito de abrir (parte 6, 09/12/2026, no lugar do formulário do site): "normal"; "previa" (Visualizar formulário do link: nada é
 * salvo); "link" (Link de cadastro, SIMULAÇÃO: o cadastro fica "Recebido", inativo, à espera de conferência); "janela" (aba aberta
 * pelo "Novo bem" do VND - Grupos de Vendas: ao salvar, avisa quem abriu e fecha).
 */
export type ModoForm = "normal" | "previa" | "link" | "janela";
/** O aviso que a lista mostra ao voltar: texto (salvo, em verde) ou com o tom ("alerta": salvo, mas há o que conferir). */
export type AvisoDoForm = string | { tipo: "alerta"; texto: string };

/**
 * A6 (Ficha do Produto — Estrutura e Processos, 10/12/2026): o ciclo ou a capacidade mudou e estas fichas usam o bem. Nada nelas muda
 * sozinho; quem salvou fica sabendo quais conferir.
 */
function avisoDasFichas(fichas: readonly FichaQueUsaBem[]): string {
  const nomes = (tipo: FichaQueUsaBem["tipo"]) => fichas.filter((f) => f.tipo === tipo).map((f) => f.nome);
  const lista = (l: string[]) => (l.length > 5 ? `${l.slice(0, 5).join(", ")} e mais ${l.length - 5}` : l.join(", "));
  const partes = [
    nomes("produto").length ? `Ficha do Produto: ${lista(nomes("produto"))}` : "",
    nomes("tecnica").length ? `Ficha Técnica: ${lista(nomes("tecnica"))}` : "",
  ].filter(Boolean);
  return `Patrimônio salvo. O ciclo ou a capacidade mudou: confira as fichas que usam este bem (${partes.join(" · ")}).`;
}

/** Formulário de um bem: id = "novo" (cadastro novo) ou o id do bem. `aoSair` volta (com o id do bem salvo, se salvou). */
export function FormBem({
  id,
  modo = "normal",
  aoSair,
}: {
  id: string;
  modo?: ModoForm;
  aoSair: (aviso?: AvisoDoForm, bemId?: string) => void;
}) {
  const perfil = useSessao();
  const novo = id === "novo" || modo === "previa" || modo === "link";
  const [recebido, setRecebido] = useState(false);
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const montar = useCallback(async () => {
    try {
      const d = await carregar();
      const bem = novo ? {} : d.porId.get(id);
      if (!bem) {
        setCarga({ situacao: "erro", mensagem: "Este patrimônio não existe mais." });
        return;
      }
      const grupoDoTipo = (tipoId: string) => d.tipos.tipos.find((t) => t.id === tipoId)?.grupoId ?? "";
      const r = rascunhoDe(bem, { hoje: hojeIso(), empresa: perfil.empresa.nome, novo, grupoDoTipo });
      // Em quais equipamentos o utensílio entra: os equipamentos que já o têm na lista deles.
      r.equipamentos = novo
        ? []
        : d.bens
            .filter((x) => (Array.isArray(x.utensiliosIds) ? (x.utensiliosIds as string[]) : []).includes(id))
            .map((x) => txt(x.id));
      setCarga({ situacao: "pronta", d, bem, r });
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, [id, novo, perfil]);
  useEffect(() => {
    void montar();
  }, [montar]);

  const mudar = useCallback(
    (m: Partial<Rascunho>) => setCarga((c) => (c.situacao === "pronta" ? { ...c, r: { ...c.r, ...m } } : c)),
    [],
  );
  const ctx = useMemo<Ctx | null>(
    () =>
      carga.situacao === "pronta" ? { r: carga.r, mudar, d: carga.d, bem: carga.bem, novo, hoje: hojeIso() } : null,
    [carga, mudar, novo],
  );

  async function salvar() {
    if (!ctx) return;
    setErro("");
    if (modo === "previa") {
      setErro("Isto é só uma prévia do formulário: nada é salvo.");
      return;
    }
    const { d, bem, r } = ctx;
    if (r.gravandoAudio) {
      setErro("Pare a gravação do áudio antes de salvar.");
      return;
    }
    const bemId = novo ? novoId("bem") : txt(bem.id);
    const montado0 = formatarComoOSite(bemDoRascunho(r, { ...bem, id: bemId }, novoId));
    // Pelo link de cadastro: chega "Recebido", inativo, à espera de conferência (o mesmo do site).
    const montado: Bem =
      modo === "link"
        ? { ...montado0, statusCadastro: "recebido", origem: "link-teste", situacaoPatrimonial: "inativo" }
        : montado0;
    const preparado = PD.prepararBem(montado, novoId);
    const outros = d.bens.filter((x) => x.id !== bemId);
    const falta = PD.validarBem(preparado, {
      bens: outros,
      hoje: hojeIso(),
      cnpjValid: cnpjValido,
      categoriaObrigatoria: false,
      dadosObrigatorios: true,
    });
    if (falta) {
      setErro(falta);
      return;
    }
    // Histórico de alterações do próprio cadastro (o que mudou e quando), como o site grava.
    const agora = new Date().toISOString();
    const historico = Array.isArray(bem["historico"]) ? (bem["historico"] as unknown[]) : [];
    const campos = novo ? [] : PD.mudancas(bem as Record<string, unknown>, preparado as Record<string, unknown>);
    const final: Bem = novo
      ? { ativo: true, ...preparado, id: bemId, criadoEm: agora }
      : {
          ...preparado,
          historico: [...historico, ...(campos.length ? [{ em: agora, campos }] : [])].slice(-100),
          atualizadoEm: agora,
        };
    const corpo = PD.bemParaApi(final);
    setOcupado(true);
    try {
      let afetadas: FichaQueUsaBem[] = [];
      if (novo) await chamarApi("/patrimonio/bens", { metodo: "POST", corpo: { id: bemId, ...corpo } });
      else {
        const salvo = await chamarApi<BemResposta>(`/patrimonio/bens/${encodeURIComponent(bemId)}`, {
          metodo: "PUT",
          corpo: { ...corpo, versao: d.apis.get(bemId)?.versao ?? 1 },
        });
        afetadas = salvo.fichasAfetadas ?? [];
      }
      // UT.03: em quais equipamentos o utensílio entra (gravado nos equipamentos, um pedido só).
      if (PD.CATEGORIAS_UTENSILIO.includes(r.categoria) && r.equipamentos) {
        await chamarApi(`/patrimonio/bens/${encodeURIComponent(bemId)}/equipamentos`, {
          metodo: "PUT",
          corpo: { equipamentoIds: r.equipamentos },
        });
      }
      if (modo === "link") setRecebido(true);
      else if (afetadas.length) aoSair({ tipo: "alerta", texto: avisoDasFichas(afetadas) }, bemId);
      else aoSair("Patrimônio salvo.", bemId);
    } catch (e) {
      setErro(mensagemDe(e));
      if (e instanceof ErroApi && e.status === 409) void montar();
    } finally {
      setOcupado(false);
    }
  }

  const titulo =
    modo === "previa"
      ? "Prévia — Novo patrimônio"
      : modo === "link"
        ? "Cadastro de patrimônio"
        : novo
          ? "Novo patrimônio"
          : "Editar patrimônio";
  if (recebido)
    return (
      <Tela origem="retiradas" titulo="RET - Patrimônios" subtitulo={titulo}>
        <p className="aviso aviso-ok" role="status">
          Recebemos o seu cadastro. Ele será conferido antes de ser ativado.
        </p>
        <p className="texto-suave">Simulação: o cadastro ficou salvo como &quot;Recebido&quot;, inativo.</p>
      </Tela>
    );
  return (
    <Tela
      origem="retiradas"
      titulo="RET - Patrimônios"
      subtitulo={titulo}
      acoes={
        <>
          <button type="button" className="botao" onClick={() => aoSair()}>
            Cancelar
          </button>
          <button type="button" className="botao botao-cheio" disabled={ocupado || !ctx} onClick={() => void salvar()}>
            {ocupado ? "Salvando…" : "Salvar patrimônio"}
          </button>
        </>
      }
    >
      {erro ? (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      ) : null}
      {carga.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : carga.situacao === "erro" ? (
        <p className="aviso aviso-erro" role="alert">
          {carga.mensagem}
        </p>
      ) : ctx ? (
        <>
          <BlocoDados {...ctx} />
          <BlocoTecnico {...ctx} />
          <BlocoCaracteristicas {...ctx} />
          <BlocoAquisicao {...ctx} />
          <BlocoDepreciacao {...ctx} />
          <BlocoLocal {...ctx} />
          <BlocoManutencao {...ctx} />
          {erro ? (
            <p className="aviso aviso-erro" role="alert">
              {erro}
            </p>
          ) : null}
          <div className="botoes">
            <button type="button" className="botao" onClick={() => aoSair()}>
              Cancelar
            </button>
            <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => void salvar()}>
              {ocupado ? "Salvando…" : "Salvar patrimônio"}
            </button>
          </div>
        </>
      ) : null}
    </Tela>
  );
}
