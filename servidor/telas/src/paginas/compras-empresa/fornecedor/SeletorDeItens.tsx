import { useMemo, useState } from "react";
import { Janela } from "../../../componentes/Arvore";
import type { NoDaArvore } from "./arvores";

// A escolha de vários itens, numa janela com busca (era U.seletorDeItens e U.seletorArvore do Compras). Os grupos abrem e fecham, então a
// lista de produtos não vai inteira para a tela; a busca procura em todos. Nada muda no cadastro até tocar em Confirmar.
const LIMITE = 200;
const dobrar = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");

export function SeletorDeItens(p: {
  botao: string;
  rotulo: string;
  titulo: string;
  nos: () => NoDaArvore[];
  marcados: readonly string[];
  aoConfirmar: (ids: string[]) => void;
  vazio: string;
  classe?: string;
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button type="button" className={p.classe ?? "botao"} aria-label={p.rotulo} onClick={() => setAberto(true)}>
        {p.botao}
      </button>
      {aberto ? <Escolha {...p} aoFechar={() => setAberto(false)} /> : null}
    </>
  );
}

function Escolha(p: Parameters<typeof SeletorDeItens>[0] & { aoFechar: () => void }) {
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
    <Janela
      titulo={p.titulo}
      aberta
      aoFechar={p.aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={p.aoFechar}>
            Cancelar
          </button>
          <button
            type="button"
            className="botao botao-cheio"
            onClick={() => {
              p.aoConfirmar([...marcados]);
              p.aoFechar();
            }}
          >
            Confirmar ({marcados.size})
          </button>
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
    </Janela>
  );
}
