import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { NoDaArvore } from "../../../../telas/src/paginas/compras-empresa/fornecedor/arvores.ts";
import { Chave } from "../clientes/pecas.tsx";
import { IconeDoCampo } from "../grupos/pecas.tsx";
import { cores } from "../clientes/site.ts";
import { arvoreDoSite, site } from "./site.ts";

// As peças de tela da etapa Contrato com o desenho do site (as classes de dist/compras/compras.css), como a etapa antiga de
// dist/compras/contratos.js. A etapa é a do /novo (telas/src/paginas/compras-empresa/fornecedor/EtapaDoContrato.tsx), que importa
// "@cicluz/pecas-contrato": aqui é este arquivo (tsconfig.json › paths e vite.config.ts › alias). Mesmos nomes dos dois lados.

/** Centavos → "R$ 1.234,56" (com espaço comum depois do R$). */
export const reais = (centavos: number) =>
  (centavos / 100)
    .toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 })
    .replace(/\s/g, " ");
/** Data ISO → DD/MM/AA. */
export const dataBR = (iso: string | undefined | null) =>
  iso && iso.length === 10 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : "";

/** A caixa de atividades em volta (o joinha de cada linha); vazio fora dela. */
const DasAtividades = createContext<"" | "cima" | "baixo">("");

/* ---------- Campos ---------- */
type Base = { rotulo: string; dica?: string | undefined; aviso?: string | undefined };
type Controle = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
/**
 * Liga um campo ao valor por fora do React: as máscaras do site (dinheiro, data) trocam o valor do campo direto, e o React não perceberia. O
 * campo avisa pelos eventos do próprio navegador e só é reescrito quando o valor muda por outro caminho (um cálculo, um tipo de contrato).
 */
function useValor<T extends Controle>(valor: string, aoMudar: (v: string) => void, filtro: (v: string) => string) {
  const ref = useRef<T>(null);
  const mudar = useRef(aoMudar);
  mudar.current = aoMudar;
  const limpar = useRef(filtro);
  limpar.current = filtro;
  useLayoutEffect(() => {
    const x = ref.current!;
    const avisar = () => {
      const limpo = limpar.current(x.value);
      if (limpo !== x.value) x.value = limpo;
      mudar.current(limpo);
    };
    const eventos = x instanceof HTMLSelectElement ? ["change"] : ["input", "change"];
    eventos.forEach((e) => x.addEventListener(e, avisar));
    return () => eventos.forEach((e) => x.removeEventListener(e, avisar));
  }, []);
  useLayoutEffect(() => {
    if (ref.current && ref.current.value !== valor) ref.current.value = valor;
  });
  return ref;
}
const igual = (v: string) => v;
const Dica = ({ children }: { children?: string | undefined }) =>
  children ? (
    <small className="profiles-note" role="status">
      {children}
    </small>
  ) : null;
const Linha = (p: Base & { children: ReactNode; larga?: boolean }) => (
  <label className={"compras-campo" + (p.larga ? " compras-largo" : "")}>
    <IconeDoCampo de={p.rotulo} />
    <span className="compras-rotulo">{p.rotulo}</span>
    {p.children}
    <Dica>{p.aviso || p.dica}</Dica>
  </label>
);
function Entrada(p: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  filtro?: (v: string) => string;
  /** O "%" aparece enquanto se digita (U.mascaraPercentual). */
  percentual?: boolean;
  aoEnter?: (() => void) | undefined;
  props?: React.InputHTMLAttributes<HTMLInputElement>;
}) {
  const ref = useValor<HTMLInputElement>(p.valor, p.aoMudar, p.filtro ?? igual);
  const { percentual } = p;
  useLayoutEffect(() => {
    if (percentual && ref.current) site().CicluzComprasUI?.mascaraPercentual(ref.current);
  }, [percentual, ref]);
  return (
    <input
      {...p.props}
      ref={ref}
      type="text"
      autoComplete="off"
      aria-label={p.rotulo}
      data-texto-livre="1"
      onKeyDown={(e) => {
        if (e.key !== "Enter") return;
        e.preventDefault(); // Enter não salva o cadastro que está em volta
        p.aoEnter?.();
      }}
    />
  );
}
export const CampoTexto = (
  p: Base & {
    valor: string;
    aoMudar: (v: string) => void;
    max?: number;
    placeholder?: string;
    aoEnter?: (() => void) | undefined;
  },
) => {
  const campo = <Entrada {...p} props={{ maxLength: p.max ?? 160, placeholder: p.placeholder }} />;
  // Dentro da caixa de atividades o campo é só a caixa de texto com o exemplo, sem ícone nem nome.
  return useContext(DasAtividades) ? campo : <Linha {...p}>{campo}</Linha>;
};
export function CampoArea(p: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  linhas?: number;
  max?: number;
  /** O texto segue as regras de escrita do site (validacao-de-campos.ts: iniciais em maiúscula), como as Observações sempre seguiram. */
  padraoDoSite?: boolean;
}) {
  const ref = useValor<HTMLTextAreaElement>(p.valor, p.aoMudar, igual);
  return (
    <Linha rotulo={p.rotulo} larga>
      <textarea
        ref={ref}
        rows={p.linhas ?? 2}
        maxLength={p.max ?? 2000}
        aria-label={p.rotulo}
        {...(p.padraoDoSite ? {} : { "data-texto-livre": "1" })}
      />
    </Linha>
  );
}
/** Número com vírgula ou inteiro. No percentual, o "%" aparece enquanto se digita, como em todo o site. */
export function CampoNumero(
  p: Base & { valor: string; aoMudar: (v: string) => void; inteiro?: boolean; placeholder?: string },
) {
  const pct = /%/.test(p.rotulo);
  // O nome com "salário" faria o validacao-de-campos.ts tratar o campo como dinheiro.
  const nome = p.rotulo.replace("Percentual do salário mínimo", "Percentual sobre o mínimo");
  const filtro = p.inteiro
    ? (v: string) => v.replace(/\D/g, "").slice(0, 6)
    : (v: string) => v.replace(pct ? /[^\d,%]/g : /[^\d.,-]/g, "").slice(0, 20);
  return (
    <Linha {...p}>
      <Entrada
        rotulo={nome}
        valor={pct && p.valor ? p.valor.replace("%", "") + "%" : p.valor}
        aoMudar={(v) => p.aoMudar(v.replace("%", ""))}
        filtro={filtro}
        props={{ inputMode: p.inteiro ? "numeric" : "decimal", placeholder: p.placeholder, maxLength: 20 }}
        percentual={pct}
      />
    </Linha>
  );
}
const centavosDe = (t: string) => {
  const d = t
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "")
    .slice(0, 11);
  return d ? parseInt(d, 10) : 0;
};
const emReais = (v: string) => (centavosDe(v) ? reais(centavosDe(v)) : "");
export const CampoDinheiro = (p: {
  rotulo: string;
  centavos: number;
  aoMudar: (centavos: number) => void;
  dica?: string;
}) => (
  <Linha rotulo={p.rotulo} dica={p.dica}>
    <Entrada
      rotulo={p.rotulo}
      valor={p.centavos ? reais(p.centavos) : ""}
      filtro={emReais}
      aoMudar={(v) => p.aoMudar(centavosDe(v))}
      props={{ inputMode: "numeric", placeholder: "R$ 0,00", maxLength: 24 }}
    />
  </Linha>
);
export function CampoLista(
  p: Base & {
    valor: string;
    aoMudar: (v: string) => void;
    opcoes: readonly (readonly [string, string])[];
    vazio?: string;
    desabilitado?: boolean;
  },
) {
  const ref = useValor<HTMLSelectElement>(p.valor, p.aoMudar, igual);
  return (
    <Linha {...p}>
      <select ref={ref} aria-label={p.rotulo} disabled={p.desabilitado}>
        {p.vazio === undefined ? null : <option value="">{p.vazio}</option>}
        {p.opcoes.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </Linha>
  );
}
/** O campo de data do site (DD/MM/AA e o calendário), que cuida do próprio desenho. */
export function CampoData(p: Base & { valor: string; aoMudar: (v: string) => void }) {
  const linha = useRef<HTMLDivElement>(null);
  const campo = useRef<ReturnType<NonNullable<ReturnType<typeof site>["CicluzComprasUI"]>["campoData"]> | null>(null);
  const mudar = useRef(p.aoMudar);
  mudar.current = p.aoMudar;
  useLayoutEffect(() => {
    const d = site().CicluzComprasUI!.campoData({ rotulo: p.rotulo, valor: p.valor });
    campo.current = d;
    linha.current!.append(d.caixa, d.painel);
    const avisar = () => mudar.current(d.valor());
    d.input.addEventListener("input", avisar);
    d.input.addEventListener("change", avisar);
    return () => {
      d.caixa.remove();
      d.painel.remove();
    };
    // O calendário nasce uma vez; o nome novo vai no rótulo da linha.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(() => {
    const d = campo.current;
    if (d && d.valor() !== p.valor) d.definir(p.valor);
    d?.input.setAttribute("aria-label", p.rotulo);
  }, [p.valor, p.rotulo]);
  return (
    <div className="compras-campo compras-aniv" ref={linha}>
      <IconeDoCampo de={p.rotulo} />
      <span className="compras-rotulo">{p.rotulo}</span>
    </div>
  );
}
export const Interruptor = (p: { rotulo: string; ligado: boolean; aoMudar: (v: boolean) => void }) => (
  <Chave
    titulo={p.rotulo}
    ligado={p.ligado}
    textos={p.rotulo === "Obrigatório" ? ["Sim", "Não"] : undefined}
    largo
    aoTocar={() => p.aoMudar(!p.ligado)}
  />
);

/* ---------- Blocos e textos ---------- */
/** Bloco do cadastro. "3 · Nome": o número vai numa bolinha na cor do cabeçalho, como nos passos da regra disciplinar. */
export function Secao({ titulo, sub, children }: { titulo: string; sub?: string; children: ReactNode }) {
  const m = /^(\d+) · (.+)$/.exec(titulo);
  return (
    <fieldset className="compras-fieldset">
      <legend>
        {m ? <span className="regra-numero">{m[1]}</span> : null}
        {m ? " " + m[2] : titulo}
      </legend>
      {sub ? <p className="profiles-note compras-largo">{sub}</p> : null}
      {children}
    </fieldset>
  );
}
export function Revisao({ linhas }: { linhas: [string, string][] }) {
  const cheias = linhas.filter(([, v]) => v);
  return (
    <dl className="profiles-info compras-revisao-lista compras-largo">
      {(cheias.length ? cheias : [["Sem dados", "—"] as [string, string]]).map(([r, v]) => (
        <div key={r} className="compras-revisao-item">
          <IconeDoCampo de={r} />
          <dt>{r}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
export const Nota = ({ aviso, children }: { aviso?: boolean; children: ReactNode }) => (
  <p className="profiles-note compras-largo" {...(aviso ? { role: "status" } : {})}>
    {children}
  </p>
);
export const Erro = ({ children }: { children: string }) => (
  <p className="profiles-error compras-largo" role="alert">
    {children}
  </p>
);
export const Subtitulo = ({ children }: { children: ReactNode }) => (
  <span className="compras-rotulo compras-largo">{children}</span>
);
export const Texto = ({ children }: { children: string }) => <p className="compras-contrato-texto">{children}</p>;
export const Numerada = ({ itens }: { itens: readonly ReactNode[] }) => (
  <>
    {itens.map((x, i) => (
      <p key={i} className="profiles-note compras-clausula">
        <b>{i + 1}. </b>
        {x}
      </p>
    ))}
  </>
);
export const Bloco = ({ children }: { children: ReactNode }) => <div className="compras-largo">{children}</div>;
export const Conjunto = (p: { rotulo: string; comNome?: boolean; children: ReactNode }) => (
  <div className="compras-modelo-clausula compras-largo" role="group" aria-label={p.rotulo}>
    {p.comNome ? <span className="compras-rotulo">{p.rotulo}</span> : null}
    {p.children}
  </div>
);

/* ---------- Botões ---------- */
const LIXO = '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>';
const DESENHO: Record<string, string> = {
  adicionar: '<path d="M12 5v14M5 12h14"/>',
  imprimir:
    '<path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M7 14h10v7H7z"/>',
  ver: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>',
  escolher: '<path d="m9 5 7 7-7 7"/>',
  editar: '<path d="m4 20 4-.8L19 8l-3-3L5 16zM14.5 6.5l3 3"/>',
};
const desenhoDe = (icone: string) => {
  const I = site().CicluzComprasUI?.ICONES ?? {};
  return DESENHO[icone] ?? (icone === "enviar" ? I["send"] : I["contrato"]) ?? DESENHO["adicionar"]!;
};
export function Botao(p: {
  children: string;
  aoTocar: () => void;
  tom?: "normal" | "cheio" | "perigo";
  rotulo?: string | undefined;
  desabilitado?: boolean;
  ligado?: boolean;
  icone?: "imprimir" | "enviar" | "ver" | "tipos" | "adicionar" | "editar" | "escolher" | undefined;
}) {
  const nome = p.rotulo ?? p.children;
  // Editar e excluir de uma linha são as bolinhas do site: editar na cor do cabeçalho, excluir em vermelho.
  if (p.icone === "editar" || p.tom === "perigo")
    return (
      <button
        type="button"
        className={"shortcut-circle compras-redondo" + (p.tom === "perigo" ? " perigo" : "")}
        title={nome}
        aria-label={nome}
        disabled={p.desabilitado}
        onClick={p.aoTocar}
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: p.tom === "perigo" ? LIXO : DESENHO["editar"]! }}
        />
      </button>
    );
  const classe =
    p.ligado !== undefined
      ? "compras-chip" + (p.ligado ? " ativo" : "")
      : p.icone === "adicionar"
        ? "btn acao-com-circulo acao-do-quadro compras-adicionar-item"
        : p.icone === "escolher"
          ? "btn acao-com-circulo acao-do-quadro compras-escolher-grupos"
          : p.icone
            ? "btn compras-titulo-botao acao-do-quadro"
            : "btn secondary acao-do-quadro";
  return (
    <button
      type="button"
      className={classe}
      aria-label={nome}
      aria-pressed={p.ligado}
      title={nome}
      disabled={p.desabilitado}
      style={p.icone === "escolher" ? ({ "--botao-cor": corDe("despesa") } as React.CSSProperties) : undefined}
      onClick={p.aoTocar}
    >
      <span>{p.children}</span>
      {p.icone ? (
        <svg
          className="footer-action-icon"
          viewBox="0 0 24 24"
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: desenhoDe(p.icone) }}
        />
      ) : null}
    </button>
  );
}
export const Acoes = ({ children }: { children: ReactNode }) => (
  <div className="compras-form-rodape compras-largo compras-doc-acoes compras-acoes-do-bloco">{children}</div>
);

/* ---------- Listas ---------- */
export const Lista = ({ rotulo, children }: { rotulo?: string; children: ReactNode }) => (
  <ul className="compras-atividades-lista compras-largo" aria-label={rotulo}>
    {children}
  </ul>
);
export function Item(p: { titulo: string; detalhe?: string; inativo?: boolean; children?: ReactNode }) {
  const mao = useContext(DasAtividades);
  return (
    <li className="compras-atividade-item">
      {mao ? <Mao qual={mao} classe="compras-atividade-marca" /> : null}
      <span className="compras-atividade-texto">
        {p.detalhe ? <b>{p.titulo}</b> : p.titulo}
        {p.detalhe ? <small className="profiles-note"> {p.detalhe}</small> : null}
      </span>
      {p.children ? <span className="compras-atividade-acoes">{p.children}</span> : null}
    </li>
  );
}
const MAO = {
  cima: '<path d="M7 10v12M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>',
  baixo:
    '<path d="M17 14V2M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/>',
};
const Mao = ({ qual, classe }: { qual: "cima" | "baixo"; classe: string }) => (
  <span className={classe} aria-hidden="true">
    <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: MAO[qual] }} />
  </span>
);
export const CaixaDeAtividades = (p: { incluidas: boolean; rotulo: string; children: ReactNode }) => (
  <section
    className={"compras-atividades compras-largo " + (p.incluidas ? "incluidas" : "excluidas")}
    aria-label={p.rotulo}
  >
    <div className="compras-atividades-cab">
      <Mao qual={p.incluidas ? "cima" : "baixo"} classe="compras-atividades-icone" />
      <h4>Atividades e responsabilidades {p.incluidas ? "incluídas" : "não incluídas"} no contrato</h4>
    </div>
    <DasAtividades value={p.incluidas ? "cima" : "baixo"}>{p.children}</DasAtividades>
  </section>
);

/* ---------- Escolha de vários itens ---------- */
type Tipo = "produto" | "despesa" | "patrimonio";
const ORIGEM = {
  produto: ["mercadorias", "#22c55e", "MER"],
  despesa: ["despesas", "#ef4444", "DES"],
  patrimonio: ["retiradas", "#2563eb", "RET"],
} as const;
const corDe = (tipo: Tipo) => site().CicluzComprasUI!.corOrigem(ORIGEM[tipo][0], ORIGEM[tipo][1]);
/** Uma linha do objeto do contrato no estilo das Associações: o selo da origem, quantos estão vinculados e, embaixo, os nomes. */
export function LinhaDeVinculo(p: {
  tipo: Tipo;
  rotulo: string;
  dica: string;
  resumo: string;
  nomes: readonly string[];
  aoTocar: () => void;
}) {
  const selo = useRef<HTMLSpanElement>(null);
  useLayoutEffect(
    () => site().CicluzComprasUI!.seloDoCadastro(selo.current!, p.rotulo, ORIGEM[p.tipo][2]),
    [p.rotulo, p.tipo],
  );
  return (
    <div
      className="compras-campo compras-largo compras-escolha-linha compras-associacao"
      style={{ "--assoc-cor": corDe(p.tipo) } as React.CSSProperties}
      onClick={p.aoTocar}
    >
      <span className="compras-campo-icone" aria-hidden="true" ref={selo} />
      <span className="compras-rotulo">{p.rotulo}</span>
      <button type="button" className="compras-escolha-abre" title={p.dica} aria-label={p.rotulo + ": " + p.dica}>
        <span className={"compras-escolha-resumo" + (p.nomes.length ? "" : " vazio")}>{p.resumo}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m9 6 6 6-6 6" />
        </svg>
      </button>
      {p.nomes.length ? (
        <small className="profiles-note" role="status">
          {p.nomes.join("; ")}
        </small>
      ) : null}
    </div>
  );
}
/** A janela em árvore do site (U.seletorArvore), que abre, confirma e se fecha sozinha. */
export function JanelaDeEscolha(p: {
  titulo: string;
  nos: () => NoDaArvore[];
  marcados: readonly string[];
  vazio: string;
  aoConfirmar: (ids: string[]) => void;
  aoFechar: () => void;
  busca?: string;
  tipo?: Tipo;
}) {
  useEffect(() => {
    const nos = p.nos();
    const tipo = p.tipo ?? "despesa";
    const arvore = arvoreDoSite(nos);
    site().CicluzComprasUI!.seletorArvore({
      titulo: p.titulo,
      cores: { cor: corDe(tipo), corTexto: cores().corTexto },
      sigla: ORIGEM[tipo][2],
      rotuloBusca: p.busca ?? "Buscar",
      vazio: p.vazio,
      iconeFolha: tipo === "produto" ? site().CicluzComprasUI!.ICONES["produto"] : undefined,
      nos: () => arvore,
      marcados: new Set(p.marcados),
      bloqueados: new Map(nos.flatMap((n) => (n.travado ? [[n.id, n.travado] as const] : []))),
      aoConfirmar: (ids) => p.aoConfirmar([...ids]),
    });
    // A janela é do site e cuida de si: daqui em diante a etapa só espera o Confirmar.
    p.aoFechar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

/* ---------- Janela ---------- */
export function Janela(p: {
  titulo: string;
  aoFechar: () => void;
  confirmar?: { rotulo: string; aoConfirmar: () => string | Promise<string> };
  /** O nome do quadro que junta os campos soltos (o site põe todo campo de janela num quadro com nome). */
  quadro?: string;
  children: ReactNode;
}) {
  const [alvo, setAlvo] = useState<HTMLElement | null>(null);
  const agora = useRef(p);
  agora.current = p;
  useLayoutEffect(() => {
    let fechada = false;
    const d = site().CicluzComprasUI!.dialogo({
      titulo: p.titulo,
      ...cores(),
      largo: true,
      padrao: true,
      montar: (form) => {
        const caixa = document.createElement("div");
        caixa.style.display = "contents";
        form.append(caixa);
        setAlvo(caixa);
      },
      ...(p.confirmar
        ? { rotuloSalvar: p.confirmar.rotulo, salvar: () => agora.current.confirmar!.aoConfirmar() }
        : {}),
      aoFechar: () => {
        if (fechada) return;
        fechada = true;
        agora.current.aoFechar();
      },
    });
    return () => {
      if (fechada) return;
      fechada = true;
      d.close();
    };
    // A janela abre uma vez; o que muda dentro dela é o React que desenha.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // O nome dentro do quadro (U.rotuloNoCampo) é pintado de novo a cada mudança do conteúdo.
  useEffect(() => {
    alvo?.dispatchEvent(new Event("change", { bubbles: true }));
  });
  // O cursor começa no primeiro campo, como nas outras janelas do site.
  useEffect(
    () => alvo?.querySelector<HTMLElement>("input:not([readonly]), select, textarea")?.focus({ preventScroll: true }),
    [alvo],
  );
  if (!alvo) return null;
  return createPortal(p.quadro ? <Secao titulo={p.quadro}>{p.children}</Secao> : p.children, alvo);
}
