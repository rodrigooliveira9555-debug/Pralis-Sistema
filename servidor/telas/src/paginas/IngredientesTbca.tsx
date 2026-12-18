import {
  COLUNAS_TBCA,
  Taco,
  type IngredienteEntrada,
  type IngredientesResposta,
  type TbcaImportada,
} from "@cicluz/shared";
import { useEffect, useMemo, useRef, useState } from "react";
import { chamarApi } from "../api/cliente";
import { Campo } from "../componentes/Campos";
import { Secao } from "./produto/Partes";

// P-97, entrega 2 (0084): a TBCA (Tabela Brasileira de Composição de Alimentos, USP/FoRC) na tela de Ingredientes. Ela entra por arquivo
// (nenhuma vem no sistema: os termos da TBCA não permitem reproduzir os dados sem autorização da coordenação). Com o alimento da TBCA
// ligado, a nutrição e o nome comum vêm dela (a mais completa); sem ele, da TACO.

export const AVISO_AUTORIZACAO =
  "A TBCA (USP) não vem no sistema: os termos dela não permitem reproduzir os dados sem autorização da coordenação (tbca.contato@usp.br). Importe o arquivo que vocês receberem com a autorização.";

/** A TBCA inteira, só quando alguém precisa (busca no ingrediente ou consulta): são milhares de alimentos. */
export function useTbca(resumo: IngredientesResposta["tbca"] | undefined, precisa: boolean) {
  const [tbca, setTbca] = useState<{ chave: string; tabela: TbcaImportada | null } | null>(null);
  const chave = resumo ? resumo.importadaEm : "";
  useEffect(() => {
    if (!precisa || !resumo || tbca?.chave === chave) return;
    let vivo = true;
    chamarApi<TbcaImportada | null>("/producao/tbca")
      .then((t) => vivo && setTbca({ chave, tabela: t }))
      .catch(() => vivo && setTbca({ chave, tabela: null }));
    return () => {
      vivo = false;
    };
  }, [precisa, resumo, chave, tbca?.chave]);
  const tabela = resumo && tbca?.chave === chave ? tbca.tabela : null;
  const itens = useMemo(() => (tabela ? Taco.itensDe(tabela as never) : []), [tabela]);
  return { tabela, itens, carregando: Boolean(precisa && resumo && tbca?.chave !== chave) };
}

function ValoresTbca({ pares, rotulo }: { pares: [string, string][]; rotulo: string }) {
  return (
    <dl className="ficha-bem-linhas" aria-label={rotulo}>
      {pares.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** O bloco "Tabela TBCA" do formulário do ingrediente: busca, ligar e tirar. */
export function SecaoTbcaDoIngrediente(props: {
  e: IngredienteEntrada;
  resumo: IngredientesResposta["tbca"];
  itens: Taco.ItemTaco[];
  carregando: boolean;
  mudar: (e: Partial<IngredienteEntrada>) => void;
}) {
  const { e, resumo, itens } = props;
  const [busca, setBusca] = useState("");
  const codigo = e.tbcaCodigo ?? null;
  const alimento = codigo ? Taco.porCodigoTbca(itens, codigo) : null;
  const achados = busca.trim() ? Taco.buscar(itens, busca, 20) : [];
  return (
    <Secao
      titulo="Tabela TBCA (a mais completa)"
      sub="Com o alimento da TBCA ligado, a informação nutricional e o nome comum vêm dela; a TACO continua guardada."
    >
      {!resumo ? (
        <p className="texto-suave">{AVISO_AUTORIZACAO}</p>
      ) : props.carregando ? (
        <p className="texto-suave" role="status">
          Carregando a TBCA…
        </p>
      ) : (
        <>
          <Campo rotulo="Buscar na TBCA (nome ou código)">
            {(p) => (
              <input
                {...p}
                type="search"
                maxLength={60}
                placeholder="Ex: farinha de trigo, ou BRC0001C…"
                value={busca}
                onChange={(x) => setBusca(x.target.value)}
                onKeyDown={(x) => {
                  if (x.key === "Enter") x.preventDefault(); // Enter na busca não salva o cadastro
                }}
              />
            )}
          </Campo>
          {busca.trim() ? (
            achados.length ? (
              <ul className="lista" aria-label="Alimentos encontrados na TBCA">
                {achados.map((a) => (
                  <li key={String(a.codigo)} className="item">
                    <div className="item-principal">
                      <strong>{a.descricao}</strong>
                      <small>
                        {String(a.codigo)} · {a.grupo}
                        {typeof a.valores["kcal"] === "number"
                          ? ` · ${Taco.valorTexto(a.valores["kcal"], "kcal")}`
                          : ""}
                      </small>
                    </div>
                    <div className="item-acoes">
                      <button
                        type="button"
                        className="botao"
                        aria-label={`Ligar ${a.descricao} da TBCA`}
                        onClick={() => {
                          props.mudar({ tbcaCodigo: String(a.codigo), nome: a.descricao.trim().slice(0, 80) });
                          setBusca("");
                        }}
                      >
                        Ligar
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="texto-suave">Nenhum alimento encontrado na TBCA. Tente outra palavra ou o código.</p>
            )
          ) : null}
          {!codigo ? (
            <p className="texto-suave">Nenhum alimento da TBCA ligado. Busque acima e toque em Ligar.</p>
          ) : (
            <>
              {alimento ? (
                <>
                  <span className="rotulo">Alimento da TBCA ligado · informação nutricional por 100 g</span>
                  <ValoresTbca
                    rotulo="Alimento da TBCA ligado"
                    pares={[
                      ["Código TBCA", String(alimento.codigo)],
                      ["Alimento", alimento.descricao],
                      ["Grupo", alimento.grupo],
                      ...Taco.resumo(alimento),
                    ]}
                  />
                </>
              ) : (
                <p className="aviso aviso-erro">
                  O código {codigo} não existe na TBCA importada. Escolha outro alimento ou tire o vínculo.
                </p>
              )}
              <div className="botoes">
                <button type="button" className="botao" onClick={() => props.mudar({ tbcaCodigo: null })}>
                  Tirar o vínculo com a TBCA
                </button>
              </div>
            </>
          )}
        </>
      )}
    </Secao>
  );
}

type Pendente = { nome: string; colunas: [string, string][]; linhas: (string | number | null)[][] };

/** A aba "Tabela TBCA": importar o arquivo, consultar e tirar. */
export function TbcaVista(props: {
  resumo: IngredientesResposta["tbca"];
  tabela: TbcaImportada | null;
  itens: Taco.ItemTaco[];
  carregando: boolean;
  podeEditar: boolean;
  ocupado: boolean;
  avisar: (tipo: "erro" | "ok", texto: string) => void;
  importar: (t: Pendente) => void;
  remover: () => void;
}) {
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState<Taco.ItemTaco | null>(null);
  const [pendente, setPendente] = useState<Pendente | null>(null);
  const [confirmarTirar, setConfirmarTirar] = useState(false);
  const arquivo = useRef<HTMLInputElement>(null);
  const achados = Taco.buscar(props.itens, busca, 40);

  async function lerArquivo(f: File) {
    const r = Taco.lerCsv(await f.text(), COLUNAS_TBCA, { codigoTexto: true });
    if (r.erros.length || !r.tabela) {
      props.avisar("erro", "Nada foi importado. " + r.erros.join(" "));
      return;
    }
    setPendente({ nome: f.name, colunas: r.tabela.colunas, linhas: r.tabela.linhas as Pendente["linhas"] });
  }
  function baixarModelo() {
    const cab = ["codigo", "descricao", "grupo", ...COLUNAS_TBCA.map(([k]) => k)].join(";");
    const blob = new Blob([String.fromCharCode(0xfeff) + cab + "\r\n"], { type: "text/csv;charset=utf-8" });
    const u = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = u;
    a.download = "modelo-tbca.csv";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 2000);
  }

  return (
    <>
      {props.resumo ? (
        <Secao
          titulo="Consultar a TBCA"
          sub={`TBCA em uso: ${props.resumo.nome} · ${props.resumo.alimentos} alimentos · valores por 100 g.${busca.trim() ? ` Mostrando ${achados.length} encontrado(s).` : " Mostrando os 40 primeiros: busque para achar os outros."}`}
        >
          {props.carregando ? (
            <p className="texto-suave" role="status">
              Carregando a TBCA…
            </p>
          ) : (
            <>
              <Campo rotulo="Buscar alimento na TBCA (nome ou código)">
                {(p) => (
                  <input
                    {...p}
                    type="search"
                    maxLength={60}
                    placeholder="Ex: farinha de trigo, ou BRC0001C…"
                    value={busca}
                    onChange={(x) => {
                      setBusca(x.target.value);
                      setAberto(null);
                    }}
                  />
                )}
              </Campo>
              {aberto ? (
                <>
                  <span className="rotulo">
                    TBCA {String(aberto.codigo)} · {aberto.descricao} — {aberto.grupo} · valores por 100 g
                  </span>
                  <ValoresTbca
                    rotulo={`Ficha do alimento ${String(aberto.codigo)}`}
                    pares={Taco.completo(aberto, props.tabela?.colunas)}
                  />
                  <div className="botoes">
                    <button type="button" className="botao" onClick={() => setAberto(null)}>
                      Voltar à lista
                    </button>
                  </div>
                </>
              ) : achados.length ? (
                <ul className="lista" aria-label="Alimentos da TBCA">
                  {achados.map((a) => (
                    <li key={String(a.codigo)} className="item">
                      <div className="item-principal">
                        <strong>{a.descricao}</strong>
                        <small>
                          {String(a.codigo)} · {a.grupo}
                          {typeof a.valores["kcal"] === "number"
                            ? ` · ${Taco.valorTexto(a.valores["kcal"], "kcal")}`
                            : ""}
                        </small>
                      </div>
                      <div className="item-acoes">
                        <button
                          type="button"
                          className="botao"
                          aria-label={`Ver ${a.descricao} na TBCA`}
                          onClick={() => setAberto(a)}
                        >
                          Ver
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="texto-suave">Nenhum alimento encontrado. Tente outra palavra ou o código.</p>
              )}
            </>
          )}
        </Secao>
      ) : null}
      <Secao titulo={props.resumo ? "Trocar ou tirar a TBCA" : "Importar a TBCA"} sub={AVISO_AUTORIZACAO}>
        {pendente ? (
          <>
            <p className="aviso aviso-alerta">
              O arquivo &quot;{pendente.nome}&quot; tem {pendente.linhas.length} alimentos. Ele passa a ser a TBCA em
              uso; os ingredientes ligados a ela passam a ter a nutrição e o nome comum dela.
            </p>
            <div className="botoes">
              <button type="button" className="botao" onClick={() => setPendente(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="botao botao-cheio"
                disabled={props.ocupado}
                onClick={() => {
                  props.importar(pendente);
                  setPendente(null);
                }}
              >
                Importar a TBCA
              </button>
            </div>
          </>
        ) : confirmarTirar ? (
          <>
            <p className="aviso aviso-alerta">
              A TBCA deixa de ser usada: a nutrição volta a vir da TACO. Os códigos TBCA ficam guardados nos
              ingredientes.
            </p>
            <div className="botoes">
              <button type="button" className="botao" onClick={() => setConfirmarTirar(false)}>
                Cancelar
              </button>
              <button
                type="button"
                className="botao botao-perigo"
                disabled={props.ocupado}
                onClick={() => {
                  props.remover();
                  setConfirmarTirar(false);
                }}
              >
                Tirar a TBCA
              </button>
            </div>
          </>
        ) : (
          <div className="botoes">
            {props.podeEditar ? (
              <button type="button" className="botao" onClick={() => arquivo.current?.click()}>
                Importar a TBCA (CSV)
              </button>
            ) : null}
            <button type="button" className="botao" onClick={baixarModelo}>
              Baixar modelo do CSV da TBCA
            </button>
            {props.podeEditar && props.resumo ? (
              <button type="button" className="botao" onClick={() => setConfirmarTirar(true)}>
                Tirar a TBCA
              </button>
            ) : null}
          </div>
        )}
        <input
          ref={arquivo}
          type="file"
          hidden
          accept=".csv,text/csv"
          aria-label="Arquivo da TBCA (CSV)"
          onChange={(x) => {
            const f = x.target.files?.[0];
            x.target.value = "";
            if (f) void lerArquivo(f);
          }}
        />
      </Secao>
    </>
  );
}
