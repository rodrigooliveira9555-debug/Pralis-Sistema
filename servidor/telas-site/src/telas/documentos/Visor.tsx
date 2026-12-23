import { useEffect, useRef, useState } from "react";
import { Botao, BotaoIcone } from "../../componentes/Basicos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { abrirJanela } from "../../componentes/Janelas.tsx";
import type { ArquivoGuardado } from "../exames/tipos.ts";
import { pegarArquivo, baixarComNome } from "./arquivos.ts";
import { enderecoDoModelo, MODELOS, type Categoria } from "./categorias.ts";
import { desenharPdf, type Visor } from "./pdf.ts";
import { tamanho } from "./regras.ts";

/** Link que baixa com o nome do documento. */
export const Baixar = ({ rotulo, endereco, nome }: { rotulo: string; endereco: string; nome: string }) => (
  <a
    className="btn secondary"
    href={endereco}
    download={nome}
    onClick={(e) => {
      e.preventDefault();
      void baixarComNome(endereco, nome);
    }}
  >
    {rotulo}
  </a>
);

/* ---------- Os arquivos guardados: todas as páginas de todos os arquivos ---------- */

/** Abre os arquivos do IndexedDB; dado de saúde pede confirmação antes. */
export function verArquivos(titulo: string, arquivos: ArquivoGuardado[], sensivel: boolean) {
  if (!arquivos.length) return;
  const abrir = async () => {
    const lidos = await Promise.all(
      arquivos.map(async (f) => ({ f, blob: await pegarArquivo(f.id).catch(() => null) })),
    );
    const itens = lidos.flatMap(({ f, blob }) => (blob ? [{ f, url: URL.createObjectURL(blob) }] : []));
    abrirJanela((fechar) => (
      <Arquivos
        titulo={titulo}
        itens={itens}
        faltam={arquivos.length - itens.length}
        sensivel={sensivel}
        aoFechar={() => {
          itens.forEach((i) => URL.revokeObjectURL(i.url));
          fechar();
        }}
      />
    ));
  };
  if (!sensivel) return void abrir();
  abrirJanela((fechar) => (
    <Janela
      titulo="Abrir documento de saúde?"
      rotuloSalvar="Abrir documento"
      salvar={() => {
        setTimeout(() => void abrir(), 0);
        return null;
      }}
      aoFechar={fechar}
    >
      <p className="uniforms-confirm-text">
        Este arquivo contém informações de saúde do colaborador. Abra somente na área do DP e longe de outras pessoas. A
        plataforma não restringe o acesso por perfil nesta versão.
      </p>
    </Janela>
  ));
}
type Aberto = { f: ArquivoGuardado; url: string };
const Arquivos = (p: { titulo: string; itens: Aberto[]; faltam: number; sensivel: boolean; aoFechar: () => void }) => (
  <Janela titulo={p.titulo} classe="docs-pdf-dialog" aoFechar={p.aoFechar}>
    {p.faltam ? (
      <p className="people-alert">
        {p.faltam + " arquivo(s) não estão mais neste navegador (dados do navegador limpos ou outro aparelho)."}
      </p>
    ) : null}
    {p.itens.map(({ f, url }) => (
      <figure key={f.id} className="occurrences-viewer docs-viewer">
        {f.type === "application/pdf" ? <PdfNaPagina url={url} /> : <img src={url} alt={f.name} />}
        <figcaption>{(p.sensivel ? "Arquivo de saúde" : f.name) + " · " + tamanho(f.size)}</figcaption>
      </figure>
    ))}
  </Janela>
);
function PdfNaPagina({ url }: { url: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const { falhou } = usePdf(caixa, url);
  // As páginas entram na caixa por fora do React: a mensagem de erro vai em outra caixa.
  return falhou ? (
    <div key="erro" className="docs-pdf-box docs-pdf-inline">
      <p className="profiles-error">Não foi possível abrir este PDF.</p>
    </div>
  ) : (
    <div key="paginas" ref={caixa} className="docs-pdf-box docs-pdf-inline" />
  );
}
/** Desenha o PDF na caixa depois que a janela tem largura, e solta tudo ao sair. */
function usePdf(caixa: { current: HTMLDivElement | null }, url: string) {
  const [estado, setEstado] = useState<{ visor: Visor | null; falhou: boolean }>({ visor: null, falhou: false });
  useEffect(() => {
    let vivo = true,
      visor: Visor | null = null;
    const quadro = requestAnimationFrame(() => {
      if (!caixa.current) return;
      desenharPdf(caixa.current, url).then(
        (v) => {
          if (!vivo) return v.fechar();
          visor = v;
          setEstado({ visor: v, falhou: false });
        },
        () => vivo && setEstado({ visor: null, falhou: true }),
      );
    });
    return () => {
      vivo = false;
      cancelAnimationFrame(quadro);
      visor?.fechar();
    };
  }, [caixa, url]);
  return estado;
}

/* ---------- O modelo oficial: página a página, com zoom e baixar ---------- */

export function verModelo(cat: Categoria) {
  if (MODELOS[cat.id]) abrirJanela((fechar) => <ModeloAberto cat={cat} aoFechar={fechar} />);
}
function ModeloAberto({ cat, aoFechar }: { cat: Categoria; aoFechar: () => void }) {
  const m = MODELOS[cat.id]!;
  const caixa = useRef<HTMLDivElement>(null);
  const { visor, falhou } = usePdf(caixa, enderecoDoModelo(m.pdf));
  const [pagina, setPagina] = useState(0);
  const [zoom, setZoom] = useState(1);
  // Cliques seguidos contam a partir da página para onde a rolagem está indo, não de onde ela está no meio do caminho.
  const alvo = useRef<number | null>(null);
  const espera = useRef(0);
  useEffect(() => () => clearTimeout(espera.current), []);
  const topoDe = (i: number) => visor!.paginas[i]!.offsetTop - caixa.current!.offsetTop;
  const naTela = () => visor!.paginas.reduce((ate, _, i) => (topoDe(i) <= caixa.current!.scrollTop + 40 ? i : ate), 0);
  const ir = (n: number) => {
    if (!visor) return;
    const i = Math.min(visor.paginas.length - 1, Math.max(0, (alvo.current ?? naTela()) + n));
    alvo.current = i;
    setPagina(i);
    caixa.current!.scrollTo({ top: topoDe(i), behavior: "smooth" });
    clearTimeout(espera.current);
    espera.current = window.setTimeout(() => {
      alvo.current = null;
      setPagina(naTela());
    }, 700);
  };
  const ampliar = (z: number) =>
    visor?.mudarZoom(z).then(() => {
      if (!caixa.current) return; // a janela fechou durante o desenho
      setZoom(z);
      if (alvo.current === null) setPagina(naTela());
    });
  const zoomMais = (d: number) => visor && ampliar(Math.min(3, Math.max(0.5, visor.zoom() + d)));
  return (
    <Janela titulo={"Modelo — " + cat.name} classe="docs-pdf-dialog" aoFechar={aoFechar}>
      <div className="docs-pdf-bar">
        <BotaoIcone rotulo="Página anterior" icone="anterior" onClick={() => ir(-1)} />
        <span className="docs-pdf-info">
          {falhou
            ? "Não foi possível abrir o PDF neste navegador."
            : visor
              ? "Página " + (pagina + 1) + " de " + visor.paginas.length
              : "Carregando…"}
        </span>
        <BotaoIcone rotulo="Próxima página" icone="proxima" onClick={() => ir(1)} />
        <BotaoIcone rotulo="Diminuir zoom" icone="traco" onClick={() => zoomMais(-0.25)} />
        <span className="docs-pdf-info">{Math.round(zoom * 100) + "%"}</span>
        <BotaoIcone rotulo="Ampliar" icone="mais" onClick={() => zoomMais(0.25)} />
        <Botao secundario onClick={() => void ampliar(1)}>
          Ajustar
        </Botao>
      </div>
      <div
        ref={caixa}
        className="docs-pdf-box"
        onScroll={() => visor && alvo.current === null && setPagina(naTela())}
      />
      <div className="docs-pdf-downloads">
        <Baixar rotulo="Baixar Modelo (PDF)" endereco={enderecoDoModelo(m.pdf)} nome={m.file + ".pdf"} />
        {m.original ? (
          <Baixar rotulo="Baixar original (DOCX)" endereco={enderecoDoModelo(m.original)} nome={m.file + ".docx"} />
        ) : null}
      </div>
    </Janela>
  );
}
