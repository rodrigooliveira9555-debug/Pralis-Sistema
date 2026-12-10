import { useEffect, useId, useMemo, useRef, useState } from "react";

// Escolha numa árvore (grupo › subgrupo; área › setor › subsetor), numa janela com busca: um campo-botão mostra o caminho
// escolhido e abre a janela. Uma escolha (rádio) ou várias (caixas). Fonte única das telas novas para esse tipo de campo.

export type NoArvore = {
  id: string;
  rotulo: string;
  caminho: string[];
  nivel: number;
  desabilitado?: boolean | undefined;
  detalhe?: string | undefined;
};

/** Árvore de áreas e setores (documento cicluz-location-tree-v1, já lido do JSON) achatada para as escolhas acima. */
export function nosDaArvoreDeLocais(valor: unknown): NoArvore[] {
  type No = { id?: unknown; name?: unknown; children?: unknown };
  const lista = (v: unknown): No[] => (Array.isArray(v) ? (v as No[]) : []);
  const nos: NoArvore[] = [];
  const andar = (itens: No[], caminho: string[]) => {
    for (const n of itens) {
      if (typeof n.id !== "string" || typeof n.name !== "string") continue;
      const c = [...caminho, n.name];
      nos.push({ id: n.id, rotulo: n.name, caminho: c, nivel: c.length });
      andar(lista(n.children), c);
    }
  };
  andar(Array.isArray(valor) ? (valor as No[]) : lista((valor as { tree?: unknown } | null)?.tree), []);
  return nos;
}

const dobrar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");

export function Janela(props: {
  titulo: string;
  aberta: boolean;
  aoFechar: () => void;
  children: React.ReactNode;
  rodape?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (props.aberta && !d.open) d.showModal();
    if (!props.aberta && d.open) d.close();
  }, [props.aberta]);
  return (
    // O "close" de uma janela aberta DENTRO desta (ex.: escolher o posto no cadastro) sobe pela árvore do React: só fecha esta
    // quando o evento é dela mesma.
    <dialog
      ref={ref}
      className="janela"
      onClose={(e) => {
        if (e.target === e.currentTarget) props.aoFechar();
      }}
      aria-label={props.titulo}
    >
      <div className="janela-topo">
        <h2>{props.titulo}</h2>
        <button type="button" className="botao-icone" aria-label="Fechar" onClick={props.aoFechar}>
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <div className="janela-conteudo">{props.children}</div>
      {props.rodape ? <div className="janela-rodape">{props.rodape}</div> : null}
    </dialog>
  );
}

function ListaDaArvore(props: {
  nos: NoArvore[];
  marcados: string[];
  varios: boolean;
  aoTocar: (id: string) => void;
  nome: string;
}) {
  const [busca, setBusca] = useState("");
  const visiveis = useMemo(() => {
    const t = dobrar(busca.trim());
    return t ? props.nos.filter((n) => dobrar(n.caminho.join(" ")).includes(t)) : props.nos;
  }, [busca, props.nos]);
  return (
    <>
      <input
        className="janela-busca"
        type="search"
        aria-label="Buscar"
        placeholder="Buscar"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
      />
      {visiveis.length ? (
        <ul className="arvore-lista">
          {visiveis.map((n) => (
            <li key={n.id} data-nivel={busca ? 1 : Math.min(n.nivel, 5)}>
              <label className={"arvore-item" + (n.desabilitado ? " arvore-item-desabilitado" : "")}>
                <input
                  type={props.varios ? "checkbox" : "radio"}
                  name={props.nome}
                  checked={props.marcados.includes(n.id)}
                  disabled={n.desabilitado}
                  onChange={() => props.aoTocar(n.id)}
                />
                <span>
                  {busca ? n.caminho.join(" › ") : n.rotulo}
                  {n.detalhe ? <small className="campo-dica"> {n.detalhe}</small> : null}
                </span>
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="texto-suave">Nada encontrado.</p>
      )}
    </>
  );
}

/** Campo-botão que abre a árvore e escolhe UM nó. `vazio` é o texto quando não há escolha. */
export function EscolhaNaArvore(props: {
  rotulo: string;
  titulo: string;
  nos: NoArvore[];
  valor: string;
  aoEscolher: (id: string) => void;
  vazio?: string;
  textoDoValor?: string | undefined;
  semNos?: string;
  desabilitado?: boolean;
  limpar?: boolean;
}) {
  const [aberta, setAberta] = useState(false);
  const nome = useId();
  const atual = props.nos.find((n) => n.id === props.valor);
  const texto = props.textoDoValor ?? (atual ? atual.caminho.join(" › ") : "");
  return (
    <>
      <button
        type="button"
        className="campo-escolha"
        aria-label={props.rotulo}
        disabled={props.desabilitado}
        onClick={() => setAberta(true)}
      >
        <span>{texto || props.vazio || "Selecione"}</span>
        <span aria-hidden="true">›</span>
      </button>
      <Janela
        titulo={props.titulo}
        aberta={aberta}
        aoFechar={() => setAberta(false)}
        rodape={
          props.limpar && props.valor ? (
            <button
              type="button"
              className="botao"
              onClick={() => {
                props.aoEscolher("");
                setAberta(false);
              }}
            >
              Tirar a escolha
            </button>
          ) : null
        }
      >
        {props.nos.length ? (
          <ListaDaArvore
            nos={props.nos}
            marcados={[props.valor]}
            varios={false}
            nome={nome}
            aoTocar={(id) => {
              props.aoEscolher(id);
              setAberta(false);
            }}
          />
        ) : (
          <p className="texto-suave">{props.semNos ?? "Nada cadastrado."}</p>
        )}
      </Janela>
    </>
  );
}

/** Campo-botão que abre a árvore e marca VÁRIOS nós. */
export function VariosNaArvore(props: {
  rotulo: string;
  titulo: string;
  nos: NoArvore[];
  valores: string[];
  aoMudar: (ids: string[]) => void;
  semNos?: string;
}) {
  const [aberta, setAberta] = useState(false);
  const nome = useId();
  const nomes = props.valores.map((id) => props.nos.find((n) => n.id === id)?.caminho.join(" › ")).filter(Boolean);
  return (
    <>
      <button type="button" className="campo-escolha" aria-label={props.rotulo} onClick={() => setAberta(true)}>
        <span>{nomes.length ? nomes.join(" · ") : "Nenhum"}</span>
        <span aria-hidden="true">›</span>
      </button>
      <Janela
        titulo={props.titulo}
        aberta={aberta}
        aoFechar={() => setAberta(false)}
        rodape={
          <button type="button" className="botao botao-cheio" onClick={() => setAberta(false)}>
            Pronto
          </button>
        }
      >
        {props.nos.length ? (
          <ListaDaArvore
            nos={props.nos}
            marcados={props.valores}
            varios
            nome={nome}
            aoTocar={(id) =>
              props.aoMudar(props.valores.includes(id) ? props.valores.filter((x) => x !== id) : [...props.valores, id])
            }
          />
        ) : (
          <p className="texto-suave">{props.semNos ?? "Nada cadastrado."}</p>
        )}
      </Janela>
    </>
  );
}
