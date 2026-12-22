import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Janela as JanelaDaTela } from "../../../componentes/Arvore";
import { Campo } from "../../../componentes/Campos";
import { CampoTexto as CampoDeTexto } from "../../patrimonio/campos";
import { dataBR, reais } from "../campos";
import type { NoDaArvore } from "./arvores";

// As peças de tela da etapa Contrato no /novo (tema novo). A etapa é UMA só (EtapaDoContrato.tsx) e aparece em dois lugares com desenhos
// diferentes: aqui e no cadastro de cliente, dentro do site antigo. Por isso ela importa "@cicluz/pecas-contrato", que é este arquivo no
// /novo e servidor/telas-site/src/telas/contrato/pecas.tsx no site (tsconfig.json › paths e vite.config.ts › alias de cada um). Os dois
// arquivos exportam os mesmos nomes: faltou um, a checagem de tipos acusa.
export { Interruptor } from "../../../componentes/Campos";
export { CampoData, CampoLista, CampoNumero } from "../../patrimonio/campos";
export { Secao } from "../../produto/Partes";
export { CampoDinheiro } from "../campos";
export { Revisao } from "../Revisao";
export { dataBR, reais };

export const CampoTexto = ({
  aoEnter,
  ...p
}: Parameters<typeof CampoDeTexto>[0] & { aoEnter?: (() => void) | undefined }) => (
  <div onKeyDown={(e) => (e.key === "Enter" && aoEnter ? aoEnter() : undefined)}>
    <CampoDeTexto {...p} />
  </div>
);
export const CampoArea = (p: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  linhas?: number;
  max?: number;
  /** No site, o texto segue as regras de escrita dele (iniciais em maiúscula); no /novo fica como foi digitado. */
  padraoDoSite?: boolean;
}) => (
  <Campo rotulo={p.rotulo}>
    {(a) => (
      <textarea
        {...a}
        rows={p.linhas ?? 2}
        maxLength={p.max ?? 2000}
        value={p.valor}
        onChange={(e) => p.aoMudar(e.target.value)}
      />
    )}
  </Campo>
);

const TOM = { normal: "botao", cheio: "botao botao-cheio", perigo: "botao botao-perigo" } as const;
export function Botao(p: {
  children: string;
  aoTocar: () => void;
  tom?: keyof typeof TOM;
  rotulo?: string | undefined;
  desabilitado?: boolean;
  /** Botão que liga e desliga (os dias da semana). */
  ligado?: boolean;
  /** O desenho do botão no site antigo; aqui o botão é só texto. */
  icone?: "imprimir" | "enviar" | "ver" | "tipos" | "adicionar" | "editar" | "escolher" | undefined;
}) {
  return (
    <button
      type="button"
      className={TOM[p.ligado ? "cheio" : (p.tom ?? "normal")]}
      aria-pressed={p.ligado}
      aria-label={p.rotulo}
      disabled={p.desabilitado}
      onClick={p.aoTocar}
    >
      {p.children}
    </button>
  );
}
export const Acoes = ({ children }: { children: ReactNode }) => <div className="item-acoes">{children}</div>;
export const Nota = ({ aviso, children }: { aviso?: boolean; children: ReactNode }) => (
  <p className="texto-suave" {...(aviso ? { role: "status" } : {})}>
    {children}
  </p>
);
export const Erro = ({ children }: { children: string }) =>
  children ? (
    <p className="aviso aviso-erro" role="alert">
      {children}
    </p>
  ) : null;
export const Subtitulo = ({ children }: { children: ReactNode }) => <h3 className="rotulo-forte">{children}</h3>;
export const Texto = ({ children }: { children: string }) => <p className="compras-contrato-texto">{children}</p>;
export const Numerada = ({ itens }: { itens: readonly ReactNode[] }) => (
  <ol className="compras-contrato-itens">
    {itens.map((x, i) => (
      <li key={i} className="compras-contrato-texto">
        {x}
      </li>
    ))}
  </ol>
);
/** Título e textos que andam juntos, numa linha só do quadro. */
export const Bloco = ({ children }: { children: ReactNode }) => <>{children}</>;
/** Um conjunto de campos que anda junto (uma cláusula, um campo adicional). */
export const Conjunto = (p: { rotulo: string; comNome?: boolean; children: ReactNode }) => (
  <div className={p.comNome ? "campo" : "compras-clausula"} role="group" aria-label={p.rotulo}>
    {p.comNome ? <span className="rotulo">{p.rotulo}</span> : null}
    {p.children}
  </div>
);

/* ---------- Listas ---------- */
export const Lista = ({ rotulo, children }: { rotulo?: string; children: ReactNode }) => (
  <ul className="lista" aria-label={rotulo}>
    {children}
  </ul>
);
export const Item = (p: { titulo: string; detalhe?: string; inativo?: boolean; children?: ReactNode }) => (
  <li className={p.inativo ? "item item-inativo" : "item"}>
    <div className="item-principal">
      {p.detalhe ? <strong>{p.titulo}</strong> : p.titulo}
      {p.detalhe ? <small>{p.detalhe}</small> : null}
    </div>
    {p.children ? <div className="item-acoes">{p.children}</div> : null}
  </li>
);
/** A caixa das atividades incluídas ou não incluídas (o site tem a mão para cima ou para baixo). */
export const CaixaDeAtividades = (p: { incluidas: boolean; rotulo: string; children: ReactNode }) => (
  <div className="compras-atividades" role="group" aria-label={p.rotulo}>
    {p.children}
  </div>
);

/* ---------- Escolha de vários itens ---------- */
/** Uma linha do objeto do contrato: a origem, quantos estão vinculados e os nomes; tocar abre a escolha. */
export function LinhaDeVinculo(p: {
  tipo: "produto" | "despesa" | "patrimonio";
  rotulo: string;
  dica: string;
  resumo: string;
  nomes: readonly string[];
  aoTocar: () => void;
}) {
  const classe = { produto: "mer", despesa: "des", patrimonio: "ret" }[p.tipo];
  return (
    <div className={"compras-objeto compras-objeto-" + classe} role="group" aria-label={p.rotulo}>
      <span className="rotulo-forte">{p.rotulo}</span>
      <button type="button" className="botao" aria-label={p.rotulo + ": " + p.dica} onClick={p.aoTocar}>
        {p.resumo}
      </button>
      {p.nomes.length ? <small className="texto-suave">{p.nomes.join("; ")}</small> : null}
    </div>
  );
}

const LIMITE = 200;
const dobrar = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
/**
 * A escolha de vários itens, com busca. Os grupos abrem e fecham, então a lista de produtos não vai inteira para a tela; a busca procura em
 * todos. Nada muda no cadastro até tocar em Confirmar.
 */
export function JanelaDeEscolha(p: {
  titulo: string;
  nos: () => NoDaArvore[];
  marcados: readonly string[];
  vazio: string;
  aoConfirmar: (ids: string[]) => void;
  aoFechar: () => void;
  /** Só o site antigo usa: a busca com o nome do que se procura e a origem (cor e sigla). */
  busca?: string;
  tipo?: "produto" | "despesa" | "patrimonio";
}) {
  const nos = useMemo(() => p.nos(), []); // eslint-disable-line react-hooks/exhaustive-deps -- a lista é a de quando a janela abriu
  const [marcados, setMarcados] = useState(() => new Set(p.marcados));
  const [busca, setBusca] = useState("");
  const porId = useMemo(() => new Map(nos.map((n) => [n.id, n])), [nos]);
  const comFilhos = useMemo(() => new Set(nos.map((n) => n.pai).filter(Boolean)), [nos]);
  const acima = (n: NoDaArvore): string[] => {
    const pai = n.pai ? porId.get(n.pai) : undefined;
    return pai ? [pai.id, ...acima(pai)] : [];
  };
  // Abre já mostrando o que está escolhido.
  const [abertos, setAbertos] = useState(
    () => new Set(nos.filter((n) => p.marcados.includes(n.id) || n.travado).flatMap(acima)),
  );
  const alternar = (s: Set<string>, id: string) => {
    const novo = new Set(s);
    if (!novo.delete(id)) novo.add(id);
    return novo;
  };
  const filhos = useMemo(() => {
    const m = new Map<string, NoDaArvore[]>();
    for (const n of nos) m.set(n.pai ?? "", [...(m.get(n.pai ?? "") ?? []), n]);
    return m;
  }, [nos]);
  const t = dobrar(busca.trim());
  const descer = (pai: string): NoDaArvore[] =>
    (filhos.get(pai) ?? []).flatMap((n) => [n, ...(abertos.has(n.id) ? descer(n.id) : [])]);
  const visiveis = t ? nos.filter((n) => !n.soTitulo && dobrar(n.caminho).includes(t)) : descer("");
  return (
    <JanelaDaTela
      titulo={p.titulo}
      aberta
      aoFechar={p.aoFechar}
      rodape={
        <>
          <Botao aoTocar={p.aoFechar}>Cancelar</Botao>
          <Botao
            tom="cheio"
            aoTocar={() => {
              p.aoConfirmar([...marcados]);
              p.aoFechar();
            }}
          >
            {`Confirmar (${marcados.size})`}
          </Botao>
        </>
      }
    >
      <input
        className="janela-busca"
        type="search"
        aria-label="Buscar"
        placeholder="Buscar"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
      />
      {!nos.length ? <p className="texto-suave">{p.vazio}</p> : null}
      {nos.length && !visiveis.length ? <p className="texto-suave">Nada encontrado.</p> : null}
      <ul className="arvore-lista">
        {visiveis.slice(0, LIMITE).map((n) => (
          <li key={n.id} data-nivel={t ? 1 : acima(n).length + 1} className="compras-no">
            {n.soTitulo ? (
              <span className="arvore-item">{n.nome}</span>
            ) : (
              <label className={"arvore-item" + (n.travado ? " arvore-item-desabilitado" : "")}>
                <input
                  type="checkbox"
                  checked={marcados.has(n.id) || n.travado === "Já vinculado."}
                  disabled={Boolean(n.travado)}
                  onChange={() => setMarcados((m) => alternar(m, n.id))}
                />
                <span>
                  {t ? n.caminho : n.nome}
                  {n.travado || n.conta ? <small className="campo-dica"> {n.travado || n.conta}</small> : null}
                </span>
              </label>
            )}
            {!t && comFilhos.has(n.id) ? (
              <button
                type="button"
                className="botao"
                aria-expanded={abertos.has(n.id)}
                aria-label={(abertos.has(n.id) ? "Fechar " : "Abrir ") + n.nome}
                onClick={() => setAbertos((a) => alternar(a, n.id))}
              >
                {abertos.has(n.id) ? "Fechar" : "Abrir"}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {visiveis.length > LIMITE ? (
        <p className="texto-suave">
          Mostrando {LIMITE} de {visiveis.length}: use a busca para achar os outros.
        </p>
      ) : null}
    </JanelaDaTela>
  );
}

/* ---------- Janela ---------- */
/** Janela com, se houver, o botão que confirma: aoConfirmar devolve o que falta ('' = deu certo, e a janela fecha). */
export function Janela(p: {
  titulo: string;
  aoFechar: () => void;
  confirmar?: { rotulo: string; aoConfirmar: () => string | Promise<string> };
  /** O nome do quadro que junta os campos soltos da janela, no desenho do site; aqui os campos já vão direto na janela. */
  quadro?: string;
  children: ReactNode;
}) {
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const { confirmar } = p;
  const viva = useMemo(() => ({ atual: true }), []);
  useEffect(() => {
    viva.atual = true;
    return () => {
      viva.atual = false;
    };
  }, [viva]);
  async function aoTocar() {
    if (!confirmar) return;
    setOcupado(true);
    setErro("");
    const falta = await confirmar.aoConfirmar();
    if (!viva.atual) return;
    setOcupado(false);
    if (falta) setErro(falta);
    else p.aoFechar();
  }
  return (
    <JanelaDaTela
      titulo={p.titulo}
      aberta
      aoFechar={p.aoFechar}
      rodape={
        <>
          <Botao aoTocar={p.aoFechar}>{confirmar ? "Cancelar" : "Fechar"}</Botao>
          {confirmar ? (
            <Botao tom="cheio" desabilitado={ocupado} aoTocar={() => void aoTocar()}>
              {ocupado ? "Salvando…" : confirmar.rotulo}
            </Botao>
          ) : null}
        </>
      }
    >
      {p.children}
      <Erro>{erro}</Erro>
    </JanelaDaTela>
  );
}
