import { Fornecedores as F, type Fornecedores } from "@cicluz/shared";
import { useEffect, useReducer } from "react";
import { createRoot } from "react-dom/client";
import {
  EtapaDoContrato,
  type ApoioDoContrato,
} from "../../../../telas/src/paginas/compras-empresa/fornecedor/EtapaDoContrato.tsx";
import type { EtapaContrato } from "../clientes/site.ts";
import { site } from "./site.ts";

// A etapa Contrato do cadastro de cliente: a peça comum (a mesma do fornecedor no /novo), com os dados que o site já tem no aparelho. Entrega ao
// cadastro o mesmo que a etapa antiga entregava ({ nos, ler, pintar, datas }).
type Contrato = Fornecedores.Contrato;
const txt = (v: unknown) => String(v ?? "");

/** Tudo o que a etapa usa dos outros cadastros, lido na hora (o vínculo é por id). */
function lerApoio(): ApoioDoContrato {
  const W = site();
  const dados = W.CicluzComprasDados?.dados ?? {};
  let hierarquia: unknown = null;
  try {
    hierarquia = JSON.parse(localStorage.getItem("cicluz-financial-hierarchy-v1") || "null");
  } catch {
    hierarquia = null;
  }
  const vigente = W.CicluzSalarioMinimo?.vigente() ?? null;
  const lista = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);
  return {
    modelos: F.modelosDe(dados),
    mercadorias: F.gruposDaHierarquia(hierarquia, "mercadorias"),
    despesas: F.gruposDaHierarquia(hierarquia, "despesas"),
    // Só o grupo Investimento guarda patrimônio (como gruposPatrimonio do Compras).
    patrimonios: F.gruposDaHierarquia(hierarquia, "retiradas").filter((g) => g.id === "ret-g0"),
    produtos: lista(dados["produtos"]).map((p) => ({
      id: txt(p["id"]),
      nome: txt(p["descricao"]),
      ativo: p["status"] === "ativo",
      grupoId: txt(p["grupoId"]),
      subgrupoId: txt(p["subgrupoId"]),
    })),
    bens: lista(W.CicluzProducaoDados?.patrimonio?.dados.bens).map((b) => ({
      id: txt(b["id"]),
      nome: txt(b["nome"]),
      baixado: Boolean(b["baixa"]),
      grupoId: txt(b["grupoRetId"]),
      subgrupoId: txt(b["subgrupoRetId"]),
    })),
    empresas: (W.CicluzEmpresa?.todas?.() ?? []) as ApoioDoContrato["empresas"],
    hierarquia,
    salario: vigente
      ? { valorCentavos: vigente.valorCentavos, inicio: vigente.inicio, alerta: W.CicluzSalarioMinimo!.alerta() }
      : null,
  };
}

/** Grava o tipo de contrato no documento do Compras, como o site sempre fez (a sincronização o leva ao servidor). */
async function gravarModelo(m: Fornecedores.ModeloContrato, novo: boolean): Promise<Fornecedores.ModeloContrato[]> {
  const S = site().CicluzComprasDados!;
  const agora = S.agoraIso();
  const ok = S.transacao((d) => {
    if (!Array.isArray(d["modelosContrato"])) d["modelosContrato"] = [];
    const lista = d["modelosContrato"] as Record<string, unknown>[];
    const antes = novo ? null : F.modelosDe(d).find((x) => x.id === m.id);
    if (!novo && !antes) throw new Error("modelo");
    const final = F.modeloParaGravar(m, antes ?? null);
    if (novo) lista.push({ ...final, criadoEm: agora, atualizadoEm: agora });
    else
      Object.assign(
        lista.find((x) => x["id"] === m.id)!,
        final,
        { atualizadoEm: agora },
      );
  });
  if (!ok) throw new Error("Não foi possível salvar neste navegador.");
  return F.modelosDe(S.dados);
}

/** As chaves que a etapa antiga gravava sempre, mesmo sem preencher (o que já está gravado não muda de formato). */
const vazio = (): Contrato => ({
  modeloId: "",
  modeloNome: "",
  modeloVersao: null,
  clausulas: [],
  atividadesIncluidas: [],
  atividadesExcluidas: [],
  camposAdicionaisDef: [],
  camposAdicionais: {},
  renovacao: "",
  contratadaEmpresaId: "",
  rescisao: "",
  objeto: { produtoGrupoIds: [], produtoIds: [], despesaIds: [], patrimonioGrupoIds: [], patrimonioIds: [] },
  formaPagamento: "",
  vencimentoData: "",
  vencimentoDia: null,
  diaPagamento: "",
  recorrencia: "",
  recorrenciaPersonalizada: null,
  valorCentavos: null,
  salarioMinimo: { ativo: false, percentual: null },
  inicio: "",
  fim: "",
  reajuste: "",
  reajustePercentual: null,
  observacoes: "",
});

export function criarEtapaContrato(o: {
  contrato: Record<string, unknown>;
  lerRegistro: () => Record<string, unknown>;
  mensal: () => boolean;
  temContrato: () => boolean;
  /** Diz por que o documento não pode sair (dado pessoal oculto ou que não abriu); vazio = pode. */
  bloqueio: () => string;
}): EtapaContrato {
  const caixa = document.createElement("div");
  caixa.className = "compras-etapa-contrato";
  caixa.style.display = "contents";
  const inicial = vazio();
  const guardado = Object.fromEntries(Object.entries(o.contrato).filter(([, v]) => v != null));
  const atual = {
    contrato: Object.fromEntries(
      Object.keys(inicial).map((k) => [k, guardado[k] ?? inicial[k as keyof Contrato]]),
    ) as Contrato,
  };
  let redesenhar = () => {};

  function Etapa() {
    const [, pintar] = useReducer((n: number) => n + 1, 0);
    useEffect(() => {
      redesenhar = pintar;
      // O salário mínimo vem do servidor: lido ao abrir e quando a pessoa volta da aba do cadastro.
      const SM = site().CicluzSalarioMinimo;
      const parar = SM?.ouvir(pintar);
      void SM?.atualizar();
      return () => parar?.();
    }, []);
    // O nome dentro do quadro (U.rotuloNoCampo do formulário) acompanha os campos que aparecem e somem.
    useEffect(() => {
      caixa.dispatchEvent(new Event("change", { bubbles: true }));
    });
    if (!o.temContrato()) return null;
    return (
      <EtapaDoContrato
        papel="cliente"
        registro={o.lerRegistro()}
        contrato={{ ...atual.contrato, temDocumento: true }}
        apoio={lerApoio()}
        mensal={o.mensal()}
        podeEditar
        bloqueio={o.bloqueio()}
        aoMudar={(c) => {
          atual.contrato = c;
          pintar();
        }}
        gravarModelo={gravarModelo}
        aoMudarModelos={pintar}
      />
    );
  }
  createRoot(caixa).render(<Etapa />);

  return {
    nos: [caixa],
    ler: () => {
      const c = atual.contrato;
      const empresas = (site().CicluzEmpresa?.todas?.() ?? []) as { id?: string }[];
      const escolhida = empresas.some((e) => e.id === c.contratadaEmpresaId) ? c.contratadaEmpresaId : empresas[0]?.id;
      return {
        ...c,
        temDocumento: o.temContrato(),
        contratadaEmpresaId: escolhida || "",
        rescisao: (c.rescisao ?? "").trim(),
        observacoes: (c.observacoes ?? "").trim(),
        reajuste: c.salarioMinimo?.ativo ? "salario-minimo" : c.reajuste,
        reajustePercentual: c.reajuste === "percentual" && !c.salarioMinimo?.ativo ? c.reajustePercentual : null,
      };
    },
    datas: () => [...caixa.querySelectorAll<HTMLInputElement>(".compras-data-campo input")],
    pintar: () => redesenhar(),
  };
}
