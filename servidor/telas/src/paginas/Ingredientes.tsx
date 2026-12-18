import {
  TACO_OFICIAL,
  Taco,
  chaveDoNomeIngrediente,
  ingredienteSchema,
  type Ingrediente,
  type IngredienteEntrada,
  type IngredientesResposta,
  type ProdutoResposta,
  type TabelaTaco,
} from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo, Interruptor } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { Secao, Select } from "./produto/Partes";
import { SecaoTbcaDoIngrediente, TbcaVista, useTbca } from "./IngredientesTbca";

// MER - Ingredientes Ficha Técnica / Tabela TACO (migração para React, entrega 5, 10/12/2026; tabelas da 0065). Duas coisas na mesma
// tela, como a de antes (pedido do Rodrigo, 18/11/2026):
//  1) o cadastro de INGREDIENTES, uma lista própria (separada do MER - Produtos): nome, o alimento da Tabela TACO (opcional, pelo código)
//     e os produtos do estoque que são o ingrediente (P-31), com a marca principal (P-71 3.1);
//  2) a TABELA TACO para consulta (a oficial do NEPA/UNICAMP vem no sistema) e a importação de uma tabela em CSV, para atualizar.
// Aqui não há cálculo: a tela só mostra o que está na tabela. As regras são as de servidor/shared/src/producao/taco.ts.

type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; d: IngredientesResposta; produtos: ProdutoResposta[] };
type Edicao = { id: string | null; versao: number; e: IngredienteEntrada };
type Vista = { tipo: "lista" } | { tipo: "form"; ed: Edicao } | { tipo: "taco" } | { tipo: "tbca" };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const plural = (n: number, um: string, varios: string) => (n === 1 ? `1 ${um}` : `${n} ${varios}`);
const rotuloTaco = (i: Taco.ItemTaco) => `TACO ${i.codigo} · ${i.descricao}`;

function tabelaEmUso(d: IngredientesResposta): TabelaTaco & { importada: boolean } {
  return d.tacoImportada
    ? { nome: d.tacoImportada.nome, colunas: d.tacoImportada.colunas, linhas: d.tacoImportada.linhas, importada: true }
    : { ...TACO_OFICIAL, importada: false };
}

/** Quadro com os valores de um alimento: [[nome, texto]]. */
function Valores({ pares, rotulo }: { pares: [string, string][]; rotulo: string }) {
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

export function Ingredientes() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [vista, setVista] = useState<Vista>({ tipo: "lista" });
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [busca, setBusca] = useState("");

  const recarregar = useCallback(async () => {
    try {
      const [d, r] = await Promise.all([
        chamarApi<IngredientesResposta>("/producao/ingredientes"),
        chamarApi<{ produtos: ProdutoResposta[] }>("/produtos/resumo"),
      ]);
      setCarga({ situacao: "pronta", d, produtos: r.produtos });
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, []);
  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  async function executar(acao: () => Promise<unknown>, ok: string, depois: Vista = { tipo: "lista" }) {
    setOcupado(true);
    setAviso(null);
    try {
      await acao();
      await recarregar(); // o aviso de sucesso só aparece com a lista já atualizada
      setVista(depois);
      setConfirmando(null);
      setAviso({ tipo: "ok", texto: ok });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
      if (e instanceof ErroApi && e.status === 409) void recarregar();
    } finally {
      setOcupado(false);
    }
  }

  const d = carga.situacao === "pronta" ? carga.d : null;
  const tabela = useMemo(() => (d ? tabelaEmUso(d) : null), [d]);
  const itens = useMemo(() => (tabela ? Taco.itensDe(tabela) : []), [tabela]);
  // P-97, entrega 2: a TBCA inteira só carrega quando a pessoa abre o formulário ou a consulta.
  const tbca = useTbca(d?.tbca, vista.tipo === "form" || vista.tipo === "tbca");
  const nomeProduto = useMemo(() => {
    const m = new Map((carga.situacao === "pronta" ? carga.produtos : []).map((p) => [p.id, p.descricao || p.nome]));
    return (id: string) => m.get(id) ?? "Produto removido";
  }, [carga]);

  function salvar(ed: Edicao) {
    const v = ingredienteSchema.safeParse(ed.e);
    if (!v.success) {
      setAviso({ tipo: "erro", texto: v.error.issues[0]?.message ?? "Confira os campos." });
      return;
    }
    // A mesma conferência do servidor, antes de enviar (nome repetido, código fora da tabela em uso).
    // P-97, entrega 1: com o alimento da TACO ligado, o nome comum é o dele.
    if (v.data.tbcaCodigo && tbca.carregando) {
      setAviso({ tipo: "erro", texto: "Espere a TBCA terminar de carregar." });
      return;
    }
    const falta = Taco.validarIngrediente(
      { id: ed.id ?? undefined, ...v.data, nome: Taco.nomeComum(v.data, itens, tbca.itens) },
      d?.ingredientes ?? [],
      itens,
      tbca.itens,
    );
    if (falta) {
      setAviso({ tipo: "erro", texto: falta });
      return;
    }
    void executar(
      () =>
        ed.id
          ? chamarApi(`/producao/ingredientes/${encodeURIComponent(ed.id)}`, {
              metodo: "PUT",
              corpo: { ...v.data, versao: ed.versao },
            })
          : chamarApi("/producao/ingredientes", { metodo: "POST", corpo: v.data }),
      "Ingrediente salvo.",
    );
  }

  function excluir(x: Ingrediente) {
    if (confirmando !== x.id) {
      setConfirmando(x.id);
      setAviso({
        tipo: "erro",
        texto: `"${x.nome}" será excluído. Não dá para desfazer. Toque em Excluir de novo para confirmar.`,
      });
      return;
    }
    void executar(
      () => chamarApi(`/producao/ingredientes/${encodeURIComponent(x.id)}`, { metodo: "DELETE" }),
      "Ingrediente excluído.",
    );
  }

  const lista = useMemo(() => {
    const k = chaveDoNomeIngrediente(busca);
    return [...(d?.ingredientes ?? [])]
      .filter((x) => !k || chaveDoNomeIngrediente(`${x.nome} ${x.tacoCodigo ?? ""} ${x.tbcaCodigo ?? ""}`).includes(k))
      .sort((a, b) => Number(b.ativo) - Number(a.ativo) || a.nome.localeCompare(b.nome, "pt-BR"));
  }, [d, busca]);
  const ativos = d ? d.ingredientes.filter((x) => x.ativo).length : 0;

  const novo = (): Edicao => ({
    id: null,
    versao: 1,
    e: { nome: "", tacoCodigo: null, tbcaCodigo: null, ativo: true, produtoIds: [], produtoPrincipalId: null },
  });
  const editar = (x: Ingrediente): Edicao => ({
    id: x.id,
    versao: x.versao,
    e: {
      nome: x.nome,
      tacoCodigo: x.tacoCodigo,
      tbcaCodigo: x.tbcaCodigo,
      ativo: x.ativo,
      produtoIds: [...x.produtoIds],
      produtoPrincipalId: x.produtoPrincipalId,
    },
  });
  const abrir = (v: Vista) => {
    setAviso(null);
    setConfirmando(null);
    setVista(v);
  };

  return (
    <Tela
      origem="mercadorias"
      titulo="MER - Ingredientes Ficha Técnica / Tabela TACO"
      subtitulo="Ingredientes ligados à tabela de nutrição pelo código"
      acoes={
        vista.tipo === "form" ? (
          <>
            <button type="button" className="botao" onClick={() => abrir({ tipo: "lista" })}>
              Cancelar
            </button>
            <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => salvar(vista.ed)}>
              {ocupado ? "Salvando…" : "Salvar"}
            </button>
          </>
        ) : vista.tipo === "taco" || vista.tipo === "tbca" ? (
          <button type="button" className="botao" onClick={() => abrir({ tipo: "lista" })}>
            Voltar aos ingredientes
          </button>
        ) : d ? (
          <>
            <button type="button" className="botao" onClick={() => abrir({ tipo: "taco" })}>
              Tabela TACO
            </button>
            <button type="button" className="botao" onClick={() => abrir({ tipo: "tbca" })}>
              Tabela TBCA
            </button>
            {d.podeEditar ? (
              <button type="button" className="botao botao-cheio" onClick={() => abrir({ tipo: "form", ed: novo() })}>
                Novo ingrediente
              </button>
            ) : null}
          </>
        ) : null
      }
    >
      {aviso ? (
        <p
          className={aviso.tipo === "erro" ? "aviso aviso-erro" : "aviso aviso-ok"}
          role={aviso.tipo === "erro" ? "alert" : "status"}
        >
          {aviso.texto}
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
      ) : vista.tipo === "form" ? (
        <FormIngrediente
          ed={vista.ed}
          itens={itens}
          produtos={carga.produtos}
          outros={carga.d.ingredientes}
          nomeProduto={nomeProduto}
          tbca={{ resumo: carga.d.tbca, itens: tbca.itens, carregando: tbca.carregando }}
          mudar={(e) => setVista({ tipo: "form", ed: { ...vista.ed, e: { ...vista.ed.e, ...e } } })}
        />
      ) : vista.tipo === "tbca" ? (
        <TbcaVista
          resumo={carga.d.tbca}
          tabela={tbca.tabela}
          itens={tbca.itens}
          carregando={tbca.carregando}
          podeEditar={carga.d.podeEditar}
          ocupado={ocupado}
          avisar={(tipo, texto) => setAviso({ tipo, texto })}
          importar={(t) =>
            void executar(() => chamarApi("/producao/tbca", { metodo: "PUT", corpo: t }), "TBCA importada.", {
              tipo: "tbca",
            })
          }
          remover={() =>
            void executar(
              () => chamarApi("/producao/tbca", { metodo: "DELETE" }),
              "A TBCA saiu: a nutrição volta a vir da TACO.",
              {
                tipo: "tbca",
              },
            )
          }
        />
      ) : vista.tipo === "taco" && tabela ? (
        <TabelaTacoVista
          tabela={tabela}
          itens={itens}
          podeEditar={carga.d.podeEditar}
          ocupado={ocupado}
          avisar={(tipo, texto) => setAviso({ tipo, texto })}
          importar={(t) =>
            void executar(() => chamarApi("/producao/taco", { metodo: "PUT", corpo: t }), "Tabela importada.", {
              tipo: "taco",
            })
          }
          voltarOficial={() =>
            void executar(() => chamarApi("/producao/taco", { metodo: "DELETE" }), "Tabela oficial em uso.", {
              tipo: "taco",
            })
          }
        />
      ) : (
        <Secao
          titulo="Ingredientes"
          sub={`Tabela em uso: ${tabela?.nome ?? ""} · ${itens.length} alimentos · valores por 100 g. ${plural(ativos, "ingrediente ativo.", "ingredientes ativos.")}`}
        >
          <div className="campo">
            <input
              type="search"
              aria-label="Buscar ingrediente"
              placeholder="Buscar ingrediente"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>
          {!lista.length ? (
            <p className="texto-suave">
              {busca
                ? "Nenhum ingrediente encontrado."
                : 'Nenhum ingrediente cadastrado. Use "Novo ingrediente" e ligue cada um ao alimento da Tabela TACO.'}
            </p>
          ) : (
            <ul className="lista" aria-label="Ingredientes">
              {lista.map((x) => {
                const a = x.tacoCodigo == null ? null : Taco.porCodigo(itens, x.tacoCodigo);
                const detalhe =
                  x.tacoCodigo == null
                    ? "Sem vínculo com a Tabela TACO"
                    : a
                      ? rotuloTaco(a) +
                        (typeof a.valores["kcal"] === "number"
                          ? ` · ${Taco.valorTexto(a.valores["kcal"], "kcal")} por 100 g`
                          : "")
                      : `Código TACO ${x.tacoCodigo} não existe na tabela em uso`;
                return (
                  <li key={x.id} className={x.ativo ? "item" : "item item-inativo"}>
                    <div className="item-principal">
                      <strong>{x.nome}</strong>
                      <small>
                        {[
                          x.tbcaCodigo ? `TBCA ${x.tbcaCodigo}` : "",
                          detalhe,
                          x.produtoIds.length ? plural(x.produtoIds.length, "produto ligado", "produtos ligados") : "",
                          x.ativo ? "" : "inativo",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </div>
                    {carga.d.podeEditar ? (
                      <div className="item-acoes">
                        <button
                          type="button"
                          className="botao"
                          aria-label={`Editar ${x.nome}`}
                          onClick={() => abrir({ tipo: "form", ed: editar(x) })}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className="botao botao-perigo"
                          aria-label={`Excluir ${x.nome}`}
                          disabled={ocupado}
                          onClick={() => excluir(x)}
                        >
                          Excluir
                        </button>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </Secao>
      )}
    </Tela>
  );
}

function FormIngrediente({
  ed,
  itens,
  produtos,
  outros,
  nomeProduto,
  tbca,
  mudar,
}: {
  ed: Edicao;
  itens: Taco.ItemTaco[];
  produtos: ProdutoResposta[];
  outros: Ingrediente[];
  nomeProduto: (id: string) => string;
  tbca: { resumo: IngredientesResposta["tbca"]; itens: Taco.ItemTaco[]; carregando: boolean };
  mudar: (e: Partial<IngredienteEntrada>) => void;
}) {
  const e = ed.e;
  const [buscaT, setBuscaT] = useState("");
  const achados = buscaT.trim() ? Taco.buscar(itens, buscaT, 20) : [];
  const alimento = e.tacoCodigo == null ? null : Taco.porCodigo(itens, e.tacoCodigo);
  const alimentoTbca = e.tbcaCodigo ? Taco.porCodigoTbca(tbca.itens, e.tbcaCodigo) : null;
  // Produtos ativos que ainda não estão em nenhum ingrediente (um produto fica em um ingrediente só).
  const emOutros = new Set(outros.filter((o) => o.id !== ed.id).flatMap((o) => o.produtoIds));
  const livres = produtos
    .filter((p) => p.status === "ativo" && !e.produtoIds.includes(p.id) && !emOutros.has(p.id))
    .sort((a, b) => (a.descricao || a.nome).localeCompare(b.descricao || b.nome, "pt-BR"));
  const tirar = (id: string) => {
    const ids = e.produtoIds.filter((x) => x !== id);
    mudar({
      produtoIds: ids,
      produtoPrincipalId: e.produtoPrincipalId === id ? (ids[0] ?? null) : e.produtoPrincipalId,
    });
  };
  return (
    <>
      <Secao titulo={ed.id ? "Editar ingrediente" : "Novo ingrediente"}>
        <Interruptor
          rotulo="Situação do ingrediente"
          textos={["Ativo", "Inativo"]}
          ligado={e.ativo}
          aoMudar={(v) => mudar({ ativo: v })}
        />
        <p className="texto-suave">Ingrediente inativo sai das listas de escolha. Nada é apagado.</p>
        <Campo
          rotulo="Nome comum *"
          dica="Com o alimento da TBCA ou da TACO ligado, o nome comum é o dele (a TBCA vale primeiro; é o que aparece na ficha técnica). Sem alimento, digite o nome."
        >
          {(p) =>
            alimento || alimentoTbca ? (
              <input {...p} readOnly value={Taco.nomeComum(e, itens, tbca.itens)} />
            ) : (
              <input {...p} maxLength={80} value={e.nome} onChange={(x) => mudar({ nome: x.target.value })} />
            )
          }
        </Campo>
      </Secao>
      <Secao
        titulo="Tabela TACO"
        sub="Ligar o ingrediente a um alimento da tabela traz a informação nutricional dele. O vínculo é opcional e pode ser trocado depois."
      >
        <Campo rotulo="Buscar na Tabela TACO (nome ou código)">
          {(p) => (
            <input
              {...p}
              type="search"
              maxLength={60}
              placeholder="Ex: farinha de trigo, ou o código…"
              value={buscaT}
              onChange={(x) => setBuscaT(x.target.value)}
              onKeyDown={(x) => {
                if (x.key === "Enter") x.preventDefault(); // Enter na busca não salva o cadastro
              }}
            />
          )}
        </Campo>
        {buscaT.trim() ? (
          achados.length ? (
            <ul className="lista" aria-label="Alimentos encontrados na TACO">
              {achados.map((a) => (
                <li key={a.codigo} className="item">
                  <div className="item-principal">
                    <strong>{a.descricao}</strong>
                    <small>
                      Código {a.codigo} · {a.grupo}
                      {typeof a.valores["kcal"] === "number" ? ` · ${Taco.valorTexto(a.valores["kcal"], "kcal")}` : ""}
                    </small>
                  </div>
                  <div className="item-acoes">
                    <button
                      type="button"
                      className="botao"
                      aria-label={`Ligar ${a.descricao}`}
                      onClick={() => {
                        mudar({ tacoCodigo: a.codigo, nome: a.descricao.trim().slice(0, 80) });
                        setBuscaT("");
                      }}
                    >
                      Ligar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="texto-suave">Nenhum alimento encontrado na tabela. Tente outra palavra ou o código.</p>
          )
        ) : null}
        {e.tacoCodigo == null ? (
          <p className="texto-suave">Nenhum alimento ligado. Busque acima e toque em Ligar.</p>
        ) : !alimento ? (
          <>
            <p className="aviso aviso-erro">
              O código {e.tacoCodigo} não existe na tabela em uso. Escolha outro alimento ou tire o vínculo.
            </p>
            <div className="botoes">
              <button type="button" className="botao" onClick={() => mudar({ tacoCodigo: null })}>
                Tirar o vínculo
              </button>
            </div>
          </>
        ) : (
          <>
            <span className="rotulo">Alimento ligado · informação nutricional por 100 g</span>
            <Valores
              rotulo="Alimento ligado"
              pares={[
                ["Código TACO", String(alimento.codigo)],
                ["Alimento", alimento.descricao],
                ["Grupo", alimento.grupo],
                ...Taco.resumo(alimento),
              ]}
            />
            <div className="botoes">
              <button type="button" className="botao" onClick={() => mudar({ tacoCodigo: null })}>
                Tirar o vínculo
              </button>
            </div>
          </>
        )}
      </Secao>
      <SecaoTbcaDoIngrediente
        e={e}
        resumo={tbca.resumo}
        itens={tbca.itens}
        carregando={tbca.carregando}
        mudar={mudar}
      />
      <Secao
        titulo="Produtos do estoque"
        sub="Os produtos (MER - Produtos) que são este ingrediente — uma ou mais marcas. A ficha técnica usa produtos: ligando aqui, ela mostra a estimativa nutricional do produto pronto."
      >
        {e.produtoIds.length ? (
          <div className="botoes" role="group" aria-label="Produtos ligados a este ingrediente">
            {e.produtoIds.map((id) => (
              <button
                key={id}
                type="button"
                className="botao"
                aria-label={`Tirar ${nomeProduto(id)} do ingrediente`}
                onClick={() => tirar(id)}
              >
                {nomeProduto(id)} ✕
              </button>
            ))}
          </div>
        ) : (
          <p className="texto-suave">Nenhum produto ligado.</p>
        )}
        <Campo rotulo="Ligar produto do estoque">
          {(p) => (
            <Select
              id={p.id}
              valor=""
              vazio={livres.length ? "Escolha um produto para ligar" : "Nenhum produto ativo livre"}
              opcoes={livres.map((x) => [x.id, x.descricao || x.nome] as const)}
              aoMudar={(v) =>
                v && mudar({ produtoIds: [...e.produtoIds, v], produtoPrincipalId: e.produtoPrincipalId ?? v })
              }
            />
          )}
        </Campo>
        {e.produtoIds.length > 1 ? (
          <Campo rotulo="Marca principal">
            {(p) => (
              <Select
                id={p.id}
                valor={
                  e.produtoPrincipalId && e.produtoIds.includes(e.produtoPrincipalId)
                    ? e.produtoPrincipalId
                    : (e.produtoIds[0] ?? "")
                }
                opcoes={e.produtoIds.map((id) => [id, nomeProduto(id)] as const)}
                aoMudar={(v) => mudar({ produtoPrincipalId: v })}
              />
            )}
          </Campo>
        ) : null}
      </Secao>
    </>
  );
}

function TabelaTacoVista({
  tabela,
  itens,
  podeEditar,
  ocupado,
  avisar,
  importar,
  voltarOficial,
}: {
  tabela: TabelaTaco & { importada: boolean };
  itens: Taco.ItemTaco[];
  podeEditar: boolean;
  ocupado: boolean;
  avisar: (tipo: "erro" | "ok", texto: string) => void;
  importar: (t: { nome: string; colunas: [string, string][]; linhas: TabelaTaco["linhas"] }) => void;
  voltarOficial: () => void;
}) {
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState<Taco.ItemTaco | null>(null);
  const [pendente, setPendente] = useState<{
    nome: string;
    colunas: [string, string][];
    linhas: TabelaTaco["linhas"];
  } | null>(null);
  const [confirmarOficial, setConfirmarOficial] = useState(false);
  const arquivo = useRef<HTMLInputElement>(null);
  const achados = Taco.buscar(itens, busca, 40);

  async function lerArquivo(f: File) {
    // Importação: um CSV com as colunas do modelo troca a tabela em uso; a oficial continua no sistema e pode voltar.
    const r = Taco.lerCsv(await f.text(), TACO_OFICIAL.colunas);
    if (r.erros.length || !r.tabela) {
      avisar("erro", "Nada foi importado. " + r.erros.join(" "));
      return;
    }
    setPendente({ nome: f.name, ...r.tabela });
  }
  function baixarModelo() {
    const blob = new Blob([String.fromCharCode(0xfeff) + Taco.modeloCsv(TACO_OFICIAL)], {
      type: "text/csv;charset=utf-8",
    });
    const u = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = u;
    a.download = "modelo-tabela-taco.csv";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 2000);
  }

  return (
    <>
      <Secao
        titulo="Consultar a Tabela TACO"
        sub={`Tabela em uso: ${tabela.nome} · ${itens.length} alimentos · valores por 100 g.${busca.trim() ? ` Mostrando ${achados.length} encontrado(s).` : " Mostrando os 40 primeiros: busque para achar os outros."}`}
      >
        <Campo rotulo="Buscar alimento (nome ou código)">
          {(p) => (
            <input
              {...p}
              type="search"
              maxLength={60}
              placeholder="Ex: arroz integral, ou o código…"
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
              TACO {aberto.codigo} · {aberto.descricao} — {aberto.grupo} · valores por 100 g de parte comestível
            </span>
            <Valores rotulo={`Ficha do alimento ${aberto.codigo}`} pares={Taco.completo(aberto, tabela.colunas)} />
            <div className="botoes">
              <button type="button" className="botao" onClick={() => setAberto(null)}>
                Voltar à lista
              </button>
            </div>
          </>
        ) : achados.length ? (
          <ul className="lista" aria-label="Alimentos da Tabela TACO">
            {achados.map((a) => (
              <li key={a.codigo} className="item">
                <div className="item-principal">
                  <strong>{a.descricao}</strong>
                  <small>
                    Código {a.codigo} · {a.grupo}
                    {typeof a.valores["kcal"] === "number" ? ` · ${Taco.valorTexto(a.valores["kcal"], "kcal")}` : ""}
                  </small>
                </div>
                <div className="item-acoes">
                  <button
                    type="button"
                    className="botao"
                    aria-label={`Ver ${a.descricao}`}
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
      </Secao>
      <Secao
        titulo="Atualizar a tabela"
        sub="A Tabela TACO oficial (4ª edição, NEPA/UNICAMP) já vem no sistema. Para usar outra versão, importe um arquivo CSV com as colunas do modelo."
      >
        {pendente ? (
          <>
            <p className="aviso aviso-alerta">
              O arquivo &quot;{pendente.nome}&quot; tem {pendente.linhas.length} alimentos. Ele passa a ser a tabela em
              uso; a tabela oficial continua guardada e pode voltar.
            </p>
            <div className="botoes">
              <button type="button" className="botao" onClick={() => setPendente(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="botao botao-cheio"
                disabled={ocupado}
                onClick={() => {
                  importar(pendente);
                  setPendente(null);
                }}
              >
                Trocar a tabela
              </button>
            </div>
          </>
        ) : confirmarOficial ? (
          <>
            <p className="aviso aviso-alerta">
              A tabela importada deixa de ser usada e a TACO oficial (NEPA/UNICAMP) volta a valer.
            </p>
            <div className="botoes">
              <button type="button" className="botao" onClick={() => setConfirmarOficial(false)}>
                Cancelar
              </button>
              <button
                type="button"
                className="botao botao-cheio"
                disabled={ocupado}
                onClick={() => {
                  voltarOficial();
                  setConfirmarOficial(false);
                }}
              >
                Voltar à oficial
              </button>
            </div>
          </>
        ) : (
          <div className="botoes">
            {podeEditar ? (
              <button type="button" className="botao" onClick={() => arquivo.current?.click()}>
                Importar tabela (CSV)
              </button>
            ) : null}
            <button type="button" className="botao" onClick={baixarModelo}>
              Baixar modelo do CSV
            </button>
            {podeEditar && tabela.importada ? (
              <button type="button" className="botao" onClick={() => setConfirmarOficial(true)}>
                Voltar à tabela oficial
              </button>
            ) : null}
          </div>
        )}
        <input
          ref={arquivo}
          type="file"
          hidden
          accept=".csv,text/csv"
          aria-label="Arquivo da Tabela TACO (CSV)"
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
