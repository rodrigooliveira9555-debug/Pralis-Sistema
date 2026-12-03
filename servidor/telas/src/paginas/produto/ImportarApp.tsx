import { ProdutoImportacao, type GrupoParaCasar } from "@cicluz/shared";
import { useEffect, useRef, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { doAppParaApi } from "./lista";

// MER - Produtos → "Importar do app de produtos" (pedido do Rodrigo, 09/11/2026), só para quem administra. O arquivo é o Backup XLSX do
// app (Manutenção → Backup XLSX), lido NO NAVEGADOR (não vai para o repositório): a tela monta os produtos (ProdutoImportacao, do
// shared), mostra a prévia e manda TODOS os da loja TNP (ativos e inativos) para a API em lotes de 500; o servidor casa grupo e local
// pelo nome e não duplica. A biblioteca de planilha (SheetJS, a mesma do site) só carrega aqui.

type Livro = { Sheets: Record<string, unknown> };
type SheetJS = {
  read: (d: ArrayBuffer, o: { type: "array" }) => Livro;
  utils: { sheet_to_json: (s: unknown, o: { defval: string; raw: boolean }) => Record<string, unknown>[] };
};
const COLUNAS_OBRIGATORIAS = ["id", "loja", "status", "codigo_interno", "base_product_id", "nome", "grupo"];
const LOTE = 500;

let carregando: Promise<SheetJS> | null = null;
function sheetjs(): Promise<SheetJS> {
  const w = window as unknown as { XLSX?: SheetJS };
  if (w.XLSX) return Promise.resolve(w.XLSX);
  carregando ??= new Promise<SheetJS>((ok, falha) => {
    const s = document.createElement("script");
    s.src = "/vendor/sheetjs/xlsx.full.min.js";
    s.onload = () => (w.XLSX ? ok(w.XLSX) : falha(new Error("biblioteca")));
    s.onerror = () => {
      carregando = null;
      falha(new Error("biblioteca"));
    };
    document.head.append(s);
  });
  return carregando;
}
async function lerBackup(arquivo: File) {
  const XLSX = await sheetjs();
  const livro = XLSX.read(await arquivo.arrayBuffer(), { type: "array" });
  if (!livro.Sheets["Produtos"])
    return { erro: 'Este arquivo não é o Backup XLSX do app de produtos (falta a aba "Produtos").' };
  const linhas = XLSX.utils.sheet_to_json(livro.Sheets["Produtos"], { defval: "", raw: false });
  const falta = COLUNAS_OBRIGATORIAS.filter((c) => !linhas.length || !(c in linhas[0]!));
  if (falta.length)
    return { erro: 'A aba "Produtos" não tem as colunas ' + falta.join(", ") + ". Baixe o backup de novo no app." };
  const promocoes = livro.Sheets["Promocoes"]
    ? XLSX.utils.sheet_to_json(livro.Sheets["Promocoes"], { defval: "", raw: false })
    : [];
  return { linhas, promocoes };
}

type Montado = ReturnType<typeof ProdutoImportacao.montarProdutos>;
type Linha = { rotulo: string; valor: string | number; tom?: "ok" | "alerta" | "erro" };

export function ImportarApp(props: {
  grupos: GrupoParaCasar[];
  arvore: unknown;
  aoFechar: () => void;
  aoTerminar: (texto: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [previa, setPrevia] = useState<{ linhas: Linha[]; notas: string[] } | null>(null);
  const [montado, setMontado] = useState<Montado | null>(null);
  const [aviso, setAviso] = useState("");
  const [enviando, setEnviando] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  async function escolher(arquivo: File | undefined) {
    setMontado(null);
    setPrevia(null);
    setAviso("");
    if (!arquivo) return;
    setAviso("Lendo o arquivo…");
    try {
      const lido = await lerBackup(arquivo);
      if ("erro" in lido) {
        setAviso(lido.erro ?? "");
        return;
      }
      const m = ProdutoImportacao.montarProdutos(lido.linhas, lido.promocoes, {
        grupos: props.grupos,
        arvore: props.arvore,
      });
      const todos = m.produtos.concat(m.inativos);
      const nos = ProdutoImportacao.nosDaArvore(props.arvore);
      const alertas = m.produtos.map((p) => ProdutoImportacao.alertasDeVinculo(p, props.grupos, nos));
      const cf = ProdutoImportacao.conflitosDeCodigo(todos);
      const semGrupo = alertas.filter((a) => a.semGrupo).length;
      const semLocal = alertas.filter((a) => a.semLocal).length;
      setMontado(m);
      setAviso("");
      setPrevia({
        linhas: [
          { rotulo: "Produtos da TNP no backup", valor: todos.length },
          { rotulo: "Ativos", valor: m.produtos.length },
          { rotulo: "Inativos", valor: m.inativos.length },
          { rotulo: "Sem grupo de mercadorias do S2 (ativos)", valor: semGrupo, tom: semGrupo ? "alerta" : "ok" },
          {
            rotulo: "Sem setor na árvore de áreas e setores (ativos)",
            valor: semLocal,
            tom: semLocal ? "alerta" : "ok",
          },
          {
            rotulo: "Código interno repetido",
            valor: cf.internoRepetido.length,
            tom: cf.internoRepetido.length ? "erro" : "ok",
          },
          {
            rotulo: "Código de barras repetido",
            valor: cf.barrasRepetido.length,
            tom: cf.barrasRepetido.length ? "erro" : "ok",
          },
          { rotulo: "Código interno a partir de 700000 (entra como está)", valor: cf.internoForaDaFaixa },
          {
            rotulo: "Ficam de fora: outras lojas (BASE, LI, HORA)",
            valor: m.contagem.total - (m.contagem.porLoja[ProdutoImportacao.LOJA] || 0),
          },
          { rotulo: "Próximo código de produto novo no S2", valor: "acima de " + m.maiorCodigoApp },
        ],
        notas: [
          ...(cf.internoRepetido.length || cf.barrasRepetido.length
            ? [
                "Repetidos — interno: " +
                  (cf.internoRepetido.join(", ") || "nenhum") +
                  " · barras: " +
                  (cf.barrasRepetido.join(", ") || "nenhum") +
                  ". Entram como estão no app; confira lá.",
              ]
            : []),
          "Vai para o servidor em lotes de 500. Quem já existe é atualizado (pelo id do app ou pelo código interno); nada se duplica, e o que é do S2 (liberado para compra, vínculo escolhido à mão) não volta atrás.",
        ],
      });
    } catch (e) {
      setAviso(
        "Não foi possível ler o arquivo (" +
          (e instanceof Error ? e.message : "erro") +
          "). Confira se é o .xlsx do backup.",
      );
    }
  }

  async function importar() {
    if (!montado) {
      setAviso("Escolha o arquivo do backup e espere a prévia.");
      return;
    }
    setEnviando(true);
    const todos = montado.produtos.concat(montado.inativos);
    const total = { novos: 0, atualizados: 0 };
    try {
      for (let i = 0; i < todos.length; i += LOTE) {
        const produtos = todos.slice(i, i + LOTE).map(doAppParaApi);
        const r = await chamarApi<{ novos: number; atualizados: number }>("/produtos/importacao", {
          metodo: "POST",
          corpo: { produtos, maiorCodigoApp: montado.maiorCodigoApp || 0 },
        });
        total.novos += r.novos;
        total.atualizados += r.atualizados;
        setAviso(`Enviando ao servidor: ${Math.min(i + LOTE, todos.length)} de ${todos.length}…`);
      }
      // Os produtos de exemplo do protótipo não vão para o servidor; os registros de teste ligados a eles saem do documento do Compras.
      let extra = "";
      try {
        const { documentos } = await chamarApi<{ documentos: { chave: string; valor: string; versao: number }[] }>(
          "/documentos?chaves=cicluz-compras-v1",
        );
        const doc = documentos[0];
        if (doc) {
          const d = JSON.parse(doc.valor) as Record<string, unknown>;
          if (ProdutoImportacao.tirarExemplos(d) > 0)
            await chamarApi("/documentos", {
              metodo: "PUT",
              corpo: { itens: [{ chave: doc.chave, valor: JSON.stringify(d), versaoBase: doc.versao }] },
            });
        }
      } catch {
        extra = " Os registros de exemplo do protótipo saem na próxima importação.";
      }
      props.aoTerminar(`${total.novos} produto(s) novos e ${total.atualizados} atualizado(s) no servidor.${extra}`);
    } catch (e) {
      setAviso(
        "Parou no servidor: " +
          (e instanceof ErroApi || e instanceof Error ? e.message : "erro") +
          ". Importe de novo: o que já foi não se repete.",
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <dialog ref={ref} className="janela" onClose={props.aoFechar} aria-label="Importar do app de produtos">
      <div className="janela-topo">
        <h2>Importar do app de produtos</h2>
        <button type="button" className="botao-icone" aria-label="Fechar" onClick={props.aoFechar}>
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <div className="janela-conteudo">
        <p className="texto-suave">
          Backup XLSX do app (Manutenção → Backup XLSX). Entram todos os produtos da loja TNP, ativos e inativos, direto
          no servidor.
        </p>
        <label className="campo">
          <span className="rotulo">Arquivo do backup (.xlsx)</span>
          <input type="file" accept=".xlsx" onChange={(e) => void escolher(e.target.files?.[0])} />
        </label>
        {!previa && !aviso ? (
          <p className="texto-suave">Escolha o arquivo para ver a prévia. Nada é gravado antes de você confirmar.</p>
        ) : null}
        {previa ? (
          <dl className="revisao">
            {previa.linhas.map((l) => (
              <div key={l.rotulo}>
                <dt>{l.rotulo}</dt>
                <dd className={l.tom === "erro" ? "texto-erro" : l.tom === "alerta" ? "texto-alerta" : undefined}>
                  {l.valor}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        {previa?.notas.map((n) => (
          <p key={n} className="texto-suave">
            {n}
          </p>
        ))}
        {aviso ? (
          <p className="aviso" role="status">
            {aviso}
          </p>
        ) : null}
      </div>
      <div className="janela-rodape">
        <button type="button" className="botao" onClick={props.aoFechar}>
          Cancelar
        </button>
        <button
          type="button"
          className="botao botao-cheio"
          disabled={enviando || !montado}
          onClick={() => void importar()}
        >
          {enviando ? "Enviando…" : "Importar"}
        </button>
      </div>
    </dialog>
  );
}
