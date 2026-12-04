import { Conplus } from "@cicluz/shared";
import { useEffect, useMemo, useRef, useState } from "react";
import { Conferencia } from "./Conferencia";
import { useConplus } from "./contexto";
import { agenciaCom, conferirCom, lerArquivo } from "./dados";

// Aba Ler arquivo: abre um .txt de importação (o modelo da ConPlus, um gerado aqui ou outro) e mostra linha a linha e
// coluna a coluna o que ele tem, com a mesma conferência da geração. O arquivo é lido só neste navegador.

type Lido = { texto: string; codificacao: string; nome: string; bytes: number };

export function AbaLeitor({ aoLevarParaAdmissao }: { aoLevarParaAdmissao: (linhas: Conplus.LinhaLida[]) => void }) {
  const { tabelas, carregarTabelas, contratos } = useConplus();
  const [lido, setLido] = useState<Lido | null>(null);
  const [colado, setColado] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    void carregarTabelas(["bancos", "agencias", "periodos_calculo", "cargos", "escalas", "filiais", "municipios"]);
  }, [carregarTabelas]);

  const r = useMemo(() => {
    if (!lido) return null;
    const primeira = lido.texto.split(/\r?\n/).find((l) => l.trim()) ?? "";
    const cnpj = primeira.split(";")[primeira.startsWith("A") ? 3 : 1] ?? "";
    const cpfs = new Set(contratos.filter((x) => !x.dataDemissao).map((x) => x.cpf.replace(/\D/g, "")));
    return Conplus.validar(lido.texto, {
      bytes: lido.bytes,
      conferir: conferirCom(tabelas, cnpj),
      agenciaDoBanco: agenciaCom(tabelas),
      cpfComContrato: (cpf) => cpfs.has(cpf),
    });
  }, [lido, tabelas, contratos]);

  async function escolher(arquivo: File | undefined) {
    if (!arquivo) return;
    try {
      setLido(await lerArquivo(arquivo));
      setColado("");
      setErro("");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível ler o arquivo.");
    }
  }

  const raiz = useRef<HTMLDivElement>(null);
  function abrirLinha(numero: number, coluna: number) {
    // Procura dentro da própria aba: a área mora numa sombra (Shadow DOM) dentro da moldura do S2.
    const det = raiz.current?.querySelector<HTMLDetailsElement>(`#conplus-lida-${numero}`);
    if (!det) return;
    det.open = true;
    const alvo = det.querySelector<HTMLElement>(`tr[data-coluna="${coluna}"]`) ?? det;
    alvo.scrollIntoView({
      block: "center",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    alvo.tabIndex = -1;
    alvo.focus({ preventScroll: true });
  }

  const ehAdmissao = r?.grupo === "Admissao" && r.linhas.filter((l) => l.registro === "A").length === 1;

  return (
    <div className="bloco" ref={raiz}>
      <p className="texto-suave">
        Confira o modelo da ConPlus e qualquer arquivo antes de mandar. Nada sai deste navegador.
      </p>
      <div className="botoes conplus-acoes">
        <label className="botao botao-cheio">
          Escolher arquivo .txt
          <input
            type="file"
            accept=".txt,.csv,text/plain"
            className="escondido"
            onChange={(e) => void escolher(e.target.files?.[0])}
          />
        </label>
        <button
          type="button"
          className="botao"
          onClick={() => {
            const texto = Conplus.juntar([Conplus.MODELO.A, Conplus.MODELO.B, Conplus.MODELO.C, Conplus.MODELO.D]);
            setLido({
              texto,
              codificacao: "modelo da ConPlus",
              nome: "Modelo de admissão da ConPlus",
              bytes: Conplus.paraWindows1252(texto).length,
            });
          }}
        >
          Ler o modelo da ConPlus
        </button>
      </div>
      <div className="campo">
        <label className="rotulo" htmlFor="conplus-colar">
          Ou cole o conteúdo do arquivo
        </label>
        <textarea
          id="conplus-colar"
          className="conplus-colar"
          rows={4}
          spellCheck={false}
          value={colado}
          onChange={(e) => setColado(e.target.value)}
        />
        <div className="botoes">
          <button
            type="button"
            className="botao"
            disabled={!colado.trim()}
            onClick={() => setLido({ texto: colado, codificacao: "texto colado", nome: "Texto colado", bytes: 0 })}
          >
            Ler o texto colado
          </button>
        </div>
      </div>
      {erro ? (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      ) : null}

      {lido && r ? (
        <section aria-labelledby="conplus-lido">
          <h2 id="conplus-lido" className="secao-titulo">
            {lido.nome}
          </h2>
          <p className="texto-suave">
            {lido.codificacao}
            {lido.bytes ? ` · ${lido.bytes} bytes` : ""} · {r.linhas.length}{" "}
            {r.linhas.length === 1 ? "linha" : "linhas"}
            {r.grupo ? ` · grupo ${r.grupo}` : ""}
          </p>
          {lido.codificacao === "UTF-8" ? (
            <p className="aviso aviso-alerta">
              O arquivo está em UTF-8. O Questor espera Windows-1252: os acentos chegariam trocados. Gere de novo por
              aqui antes de mandar.
            </p>
          ) : null}
          <Conferencia
            conferencia={r}
            igualAoModelo={ehAdmissao && Conplus.igualAoModelo(r.linhas.map((l) => l.bruta))}
            aoEscolher={(a) => abrirLinha(a.linha, a.coluna)}
            abertaDeInicio
          />
          {ehAdmissao ? (
            <div className="botoes">
              <button type="button" className="botao" onClick={() => aoLevarParaAdmissao(r.linhas)}>
                Levar para o formulário de admissão
              </button>
            </div>
          ) : null}
          {r.linhas.map((l) => (
            <LinhaDoArquivo key={l.numero} linha={l} />
          ))}
        </section>
      ) : (
        <p className="texto-suave">Nenhum arquivo lido.</p>
      )}
    </div>
  );
}

function LinhaDoArquivo({ linha: l }: { linha: Conplus.LinhaLida }) {
  const def = Conplus.ehRegistro(l.registro) ? Conplus.REGISTROS[l.registro] : null;
  return (
    <details className="conplus-registro" id={`conplus-lida-${l.numero}`}>
      <summary>
        <span className="conplus-registro-sigla" aria-hidden="true">
          {l.registro || "?"}
        </span>
        <span className="conplus-registro-nome">
          Linha {l.numero}
          {def ? ` · ${def.nome}` : ""}
        </span>
        <span className="conplus-registro-meta">
          {l.contagem} de {l.esperado || "?"} colunas{l.sobraFinal ? ' (com ";" a mais no fim)' : ""}
        </span>
        <span className={"etiqueta " + (l.erros.length ? "etiqueta-alerta" : "etiqueta-ok")}>
          {l.erros.length ? `${l.erros.length} ${l.erros.length === 1 ? "problema" : "problemas"}` : "ok"}
        </span>
      </summary>
      <div className="conplus-tabela-rolagem">
        <table className="conplus-tabela">
          <thead>
            <tr>
              <th scope="col">Nº</th>
              <th scope="col">Campo</th>
              <th scope="col">Valor</th>
              <th scope="col">Conferência</th>
            </tr>
          </thead>
          <tbody>
            {l.colunas.map((c) => (
              <tr key={c.n} data-coluna={c.n} className={c.problema ? "conplus-tabela-erro" : undefined}>
                <td>{c.n}</td>
                <td>
                  {c.rotulo}
                  {c.campo ? ` · ${c.campo}` : ""}
                </td>
                <td>
                  <code>{c.valor === "" ? "(vazio)" : c.valor}</code>
                </td>
                <td>{c.problema}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
