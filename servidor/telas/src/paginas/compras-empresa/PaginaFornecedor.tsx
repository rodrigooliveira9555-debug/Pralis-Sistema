import { Cotacao as C } from "@cicluz/shared";
import { useCallback, useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Campo, lerNumero } from "../../componentes/Campos";
import { CampoArea, CampoData, CampoLista, CampoTexto } from "../patrimonio/campos";
import { Secao } from "../produto/Partes";
import { comVirgula } from "./PedidoUrgente";
import "../../tema/compras.css";

// A resposta do fornecedor (migração para React, 22/12/2026; P-104), com dois jeitos de chegar e as mesmas regras no servidor:
// - PaginaFornecedor: aberta pelo link, SEM login, só com COTACAO_LINK_EXTERNO=ligado no servidor. O token vem depois do "#" do endereço e vai
//   no cabeçalho, para não ficar em registro nenhum.
// - RespostaRegistrada: dentro da Cotação, COM login: quem compra registra o que o fornecedor disse.
// O fornecedor diz se tem cada item, o valor e a quantidade, e envia uma vez;
// aceita contraproposta; depois de comprado, ajusta a quantidade ao estoque dele; e marca outros produtos que vende. Era
// dist/rodada.html + dist/compras/fornecedor.js, que só funcionava no navegador de quem enviou.
type Linha = { disponivel: string; valor: string; quantidade: string };
type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string; link: boolean }
  | { situacao: "pronta"; p: C.PaginaDoFornecedor };

const LINK_RUIM = "Este link de cotação está incompleto. Peça um novo link ao comprador.";
const FECHADA = "A resposta pelo link não está disponível. Fale com o comprador para passar a sua cotação.";
const tokenDoEndereco = () => decodeURIComponent(window.location.hash.slice(1));
type Chamar = <T>(caminho: string, corpo?: unknown) => Promise<T>;
const pelaPagina: Chamar = async <T,>(caminho: string, corpo?: unknown): Promise<T> => {
  if (!C.TOKEN_FORTE.test(tokenDoEndereco())) throw new ErroApi(LINK_RUIM, 400);
  let r: Response;
  try {
    r = await fetch("/api/publico/cotacao" + caminho, {
      method: corpo === undefined ? "GET" : "POST",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      headers: {
        "x-cotacao-token": tokenDoEndereco(),
        ...(corpo === undefined ? {} : { "content-type": "application/json" }),
      },
      body: corpo === undefined ? null : JSON.stringify(corpo),
    });
  } catch {
    throw new ErroApi("Sem conexão. Confira a internet e tente de novo.", 0, "NETWORK");
  }
  const j = (await r.json().catch(() => null)) as { data?: T; title?: string; code?: string } | null;
  if (r.status === 429) throw new ErroApi("Muitas tentativas. Espere um minuto e tente de novo.", 429);
  // Com o acesso externo desligado, o servidor não tem esta página: pede login (401) ou não acha (404 sem o código do link).
  if (r.status === 401 || (r.status === 404 && j?.code !== "COTACAO_LINK_INVALIDO")) throw new ErroApi(FECHADA, 404);
  if (!r.ok || !j) throw new ErroApi(j?.title ?? "O servidor não respondeu como esperado.", r.status, j?.code);
  return j.data as T;
};
const numero = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const dataHora = (iso: string) => {
  const d = new Date(iso);
  const dd = (n: number) => String(n).padStart(2, "0");
  return `${dd(d.getDate())}/${dd(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)} ${dd(d.getHours())}:${dd(d.getMinutes())}`;
};
const dobrar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const TOM = { positivo: "etiqueta etiqueta-ok", atencao: "etiqueta etiqueta-alerta", neutro: "etiqueta" };
const linhasDe = (p: C.PaginaDoFornecedor): Record<string, Linha> =>
  Object.fromEntries(
    p.itens.map((i) => [
      i.produtoId,
      {
        disponivel: i.resposta?.indisponivel ? i.resposta.motivo || "sem_estoque" : "tem",
        valor: i.resposta?.valor != null ? comVirgula(i.resposta.valor) : "",
        quantidade: comVirgula(i.resposta?.quantidade ?? i.quantidade),
      },
    ]),
  );

/** Pelo link, sem login. */
export function PaginaFornecedor() {
  useEffect(() => {
    const trocou = () => window.location.reload();
    window.addEventListener("hashchange", trocou);
    return () => window.removeEventListener("hashchange", trocou);
  }, []);
  return <Resposta chamar={pelaPagina} />;
}

/** Com login, dentro da Cotação: quem compra registra por ele. */
export function RespostaRegistrada({ conviteId, aoGravar }: { conviteId: string; aoGravar: () => void }) {
  const chamar = useCallback<Chamar>(
    (caminho, corpo) =>
      chamarApi(
        `/compras/convites/${encodeURIComponent(conviteId)}/resposta${caminho}`,
        corpo === undefined ? undefined : { metodo: "POST", corpo },
      ),
    [conviteId],
  );
  return <Resposta chamar={chamar} aoGravar={aoGravar} comprador />;
}

function Resposta({
  chamar,
  aoGravar,
  comprador = false,
}: {
  chamar: Chamar;
  aoGravar?: () => void;
  comprador?: boolean;
}) {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [linhas, setLinhas] = useState<Record<string, Linha>>({});
  const [cond, setCond] = useState({ frete: "", entrega: "", pagamento: "", observacao: "" });
  const [quantidades, setQuantidades] = useState<Record<string, string>>({});
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const mostrar = useCallback((p: C.PaginaDoFornecedor) => {
    setCarga({ situacao: "pronta", p });
    setLinhas(linhasDe(p));
    setCond(p.condicoes);
    setQuantidades(Object.fromEntries((p.pedido?.itens ?? []).map((i) => [i.id, comVirgula(i.quantidade)])));
  }, []);
  const ler = useCallback(async () => {
    try {
      mostrar(await chamar<C.PaginaDoFornecedor>(""));
    } catch (e) {
      setCarga({
        situacao: "erro",
        mensagem: e instanceof Error ? e.message : LINK_RUIM,
        link: e instanceof ErroApi && (e.status === 404 || e.status === 400),
      });
    }
  }, [chamar, mostrar]);
  useEffect(() => {
    void ler();
  }, [ler]);

  const p = carga.situacao === "pronta" ? carga.p : null;
  async function enviar(caminho: string, corpo: unknown, texto: (valor: unknown) => string) {
    setOcupado(true);
    setAviso(null);
    try {
      const r = await chamar<{ valor: unknown; pagina: C.PaginaDoFornecedor }>(caminho, corpo);
      mostrar(r.pagina);
      setAviso({ tipo: "ok", texto: texto(r.valor) });
      aoGravar?.();
    } catch (e) {
      setAviso({ tipo: "erro", texto: e instanceof Error ? e.message : "Não foi possível enviar." });
    } finally {
      setOcupado(false);
      window.scrollTo({ top: 0 });
    }
  }
  const responder = (mandar: boolean) => {
    const itens = Object.fromEntries(
      Object.entries(linhas).map(([id, l]) => [
        id,
        {
          indisponivel: l.disponivel !== "tem",
          motivo: l.disponivel === "tem" ? "" : l.disponivel,
          valor: l.disponivel === "tem" ? lerNumero(l.valor) : null,
          quantidade: l.disponivel === "tem" ? lerNumero(l.quantidade) : null,
        },
      ]),
    );
    void enviar("", { enviar: mandar, itens, ...cond }, () =>
      comprador
        ? mandar
          ? "Resposta registrada."
          : "Rascunho salvo. Volte aqui para concluir."
        : mandar
          ? "Resposta enviada. Obrigado!"
          : "Rascunho salvo. Volte a este link para enviar.",
    );
  };
  const muda = (id: string, x: Partial<Linha>) => setLinhas({ ...linhas, [id]: { ...linhas[id]!, ...x } });
  const respondendo = Boolean(p?.aberta && !p.enviadaEm);
  const total = p
    ? p.itens.reduce((t, i) => {
        const l = linhas[i.produtoId];
        return (
          t + (l?.disponivel === "tem" ? (lerNumero(l.valor) ?? 0) * (lerNumero(l.quantidade) ?? i.quantidade) : 0)
        );
      }, 0)
    : 0;

  const prazo = p ? (p.aberta ? "Responda até " + dataHora(p.expiraEm) : "Cotação encerrada") : "";
  const conteudo = (
    <>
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
        <>
          <p className="aviso aviso-erro" role="alert">
            {carga.mensagem}
          </p>
          {carga.link ? null : (
            <button type="button" className="botao" onClick={() => void ler()}>
              Tentar de novo
            </button>
          )}
        </>
      ) : p ? (
        <>
          {p.contrapropostas.map((c) => (
            <Secao key={c.produtoId} titulo="Contraproposta do comprador">
              <p>{`${c.descricao}: ${C.moeda(c.valor)} por unidade.`}</p>
              {p.aberta ? (
                <button
                  type="button"
                  className="botao botao-cheio"
                  disabled={ocupado}
                  aria-label={"Aceitar a contraproposta de " + c.descricao}
                  onClick={() =>
                    void enviar("/contraproposta", { produtoId: c.produtoId, valor: c.valor }, (v) =>
                      (v as { comprado: boolean }).comprado
                        ? "Contraproposta aceita. Produto comprado: pode entregar."
                        : "Contraproposta aceita. O comprador vai confirmar.",
                    )
                  }
                >
                  Aceitar contraproposta
                </button>
              ) : null}
            </Secao>
          ))}
          {p.pedido ? (
            <Pedido
              p={p}
              quantidades={quantidades}
              mudar={setQuantidades}
              ocupado={ocupado}
              salvar={(q) =>
                void enviar("/separacao", { quantidades: q }, (v) =>
                  (v as { mudou: boolean }).mudou
                    ? "Ajuste salvo. O comprador vê a quantidade nova no pedido."
                    : "Nenhuma quantidade mudou.",
                )
              }
            />
          ) : null}
          {p.itens.map((i) => {
            const l = linhas[i.produtoId]!;
            return (
              <Secao
                key={i.produtoId}
                titulo={i.descricao}
                sub={`Pedimos ${i.pedimos} · aceitamos variação de ${p.margemPct}%`}
              >
                <p className="texto-suave">
                  {i.referencia != null
                    ? `Referência ${C.moeda(i.referencia)}. Quem oferecer até este valor primeiro leva este produto.`
                    : "Referência: sem histórico."}
                </p>
                {respondendo ? (
                  <div className="pagina-fornecedor-campos">
                    <CampoLista
                      rotulo="Disponibilidade"
                      valor={l.disponivel}
                      opcoes={[
                        ["tem", "Tenho"],
                        ["sem_estoque", "Não tenho"],
                        ["nao_trabalha", "Não trabalho mais"],
                      ]}
                      aoMudar={(disponivel) => muda(i.produtoId, { disponivel })}
                    />
                    {l.disponivel === "tem" ? (
                      <>
                        <Campo rotulo="Valor unitário (R$) *">
                          {(a) => (
                            <input
                              {...a}
                              inputMode="decimal"
                              placeholder="0,00"
                              value={l.valor}
                              onChange={(e) => muda(i.produtoId, { valor: e.target.value })}
                            />
                          )}
                        </Campo>
                        <Campo
                          rotulo="Quantidade que entrego"
                          dica={`Aceitamos de ${numero(i.minimo)} a ${numero(i.maximo)}`}
                        >
                          {(a) => (
                            <input
                              {...a}
                              inputMode="decimal"
                              value={l.quantidade}
                              onChange={(e) => muda(i.produtoId, { quantidade: e.target.value })}
                            />
                          )}
                        </Campo>
                      </>
                    ) : null}
                  </div>
                ) : p.enviadaEm ? (
                  <p>
                    <span className={TOM[i.tom]}>{i.situacao}</span>{" "}
                    {i.resposta?.indisponivel
                      ? i.resposta.motivo === "nao_trabalha"
                        ? "Não trabalho mais"
                        : "Não tenho"
                      : `${C.moeda(i.resposta?.valor)}/un · ${numero(i.resposta?.quantidade ?? i.quantidade)}`}
                  </p>
                ) : null}
              </Secao>
            );
          })}
          {respondendo ? (
            <>
              <Secao titulo="Condições (opcional)">
                <div className="pagina-fornecedor-campos">
                  <Campo rotulo="Frete (R$)">
                    {(a) => (
                      <input
                        {...a}
                        inputMode="decimal"
                        maxLength={40}
                        value={cond.frete}
                        onChange={(e) => setCond({ ...cond, frete: e.target.value })}
                      />
                    )}
                  </Campo>
                  <CampoData
                    rotulo="Data de entrega"
                    valor={cond.entrega}
                    aoMudar={(entrega) => setCond({ ...cond, entrega })}
                  />
                  <CampoTexto
                    rotulo="Pagamento"
                    placeholder="Ex.: boleto 28 dias"
                    max={120}
                    valor={cond.pagamento}
                    aoMudar={(pagamento) => setCond({ ...cond, pagamento })}
                  />
                </div>
                <CampoArea
                  rotulo="Observação"
                  valor={cond.observacao}
                  aoMudar={(v) => setCond({ ...cond, observacao: v.slice(0, 500) })}
                />
              </Secao>
              <p>
                <strong>{"Total estimado (sem frete): " + C.moeda(total)}</strong>
              </p>
              <div className="item-acoes">
                <button type="button" className="botao" disabled={ocupado} onClick={() => responder(false)}>
                  Salvar sem enviar
                </button>
                <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => responder(true)}>
                  {ocupado ? "Enviando…" : comprador ? "Registrar resposta" : "Enviar resposta"}
                </button>
              </div>
            </>
          ) : p.enviadaEm ? (
            <p className="texto-suave">{`Resposta ${comprador ? "registrada" : "enviada"} em ${dataHora(p.enviadaEm)}.${comprador ? "" : " Obrigado!"}`}</p>
          ) : (
            <p className="texto-suave">Esta cotação foi encerrada sem resposta.</p>
          )}
          <TambemVendo
            key={p.vende.filter((v) => v.jaVende).length}
            p={p}
            ocupado={ocupado}
            salvar={(produtoIds) =>
              void enviar(
                "/produtos",
                { produtoIds },
                (v) =>
                  (v as { vinculados: number }).vinculados +
                  " produto(s) a mais. Você recebe a cotação deles a partir da próxima.",
              )
            }
          />
        </>
      ) : null}
    </>
  );
  if (comprador)
    return (
      <>
        {p ? (
          <p className="texto-suave">
            <strong>{p.fornecedor}</strong>
            {` · Cotação nº ${p.numero} · ${prazo}. Preencha com o que o fornecedor informou: a resposta vale como se fosse dele.`}
          </p>
        ) : null}
        {conteudo}
      </>
    );
  return (
    <div className="pagina-fornecedor" data-origem="mercadorias">
      <header className="pagina-fornecedor-topo">
        <h1>
          {p
            ? `${p.empresa} · Cotação nº ${p.numero}`
            : carga.situacao === "erro" && carga.link
              ? "Link inválido"
              : "Cotação"}
        </h1>
        {p ? <p>{`Para ${p.fornecedor} · ${prazo}${p.recebimento ? " · Recebemos " + p.recebimento : ""}`}</p> : null}
      </header>
      <main>{conteudo}</main>
    </div>
  );
}

const MENSAGEM_PEDIDO = {
  confirmado:
    "Compramos estes produtos de você. Pode entregar. Se a quantidade que você tem for diferente, ajuste aqui, dentro da faixa.",
  recebido_parcial: "Recebemos parte da entrega.",
  recebido: "Entrega recebida. Obrigado!",
};
function Pedido(p: {
  p: C.PaginaDoFornecedor;
  quantidades: Record<string, string>;
  mudar: (q: Record<string, string>) => void;
  ocupado: boolean;
  salvar: (q: Record<string, number>) => void;
}) {
  const pedido = p.p.pedido!;
  const separando = pedido.situacao === "confirmado";
  const q = (id: string) => lerNumero(p.quantidades[id] ?? "");
  const fora = (i: (typeof pedido.itens)[number]) => !C.quantidadeDentroDaMargem(i.base, q(i.id), p.p.margemPct);
  const total = pedido.itens.reduce((t, i) => t + (separando ? (q(i.id) ?? 0) : i.quantidade) * i.custo, 0);
  return (
    <Secao titulo="Seu pedido" sub={MENSAGEM_PEDIDO[pedido.situacao]}>
      {pedido.itens.map((i) => (
        <div key={i.id} className="pagina-fornecedor-campos">
          <p>
            <strong>{i.descricao}</strong>
            <br />
            <small className="texto-suave">{`Pedimos ${numero(i.base)} · ${C.moeda(i.custo)} cada`}</small>
          </p>
          {separando ? (
            <Campo
              rotulo="Quantidade que vou entregar"
              dica={`Entre ${numero(i.minimo)} e ${numero(i.maximo)}`}
              aviso={fora(i) ? `Fora da faixa: entre ${numero(i.minimo)} e ${numero(i.maximo)}.` : undefined}
            >
              {(a) => (
                <input
                  {...a}
                  inputMode="decimal"
                  value={p.quantidades[i.id] ?? ""}
                  onChange={(e) => p.mudar({ ...p.quantidades, [i.id]: e.target.value })}
                />
              )}
            </Campo>
          ) : (
            <p>{numero(i.quantidade)}</p>
          )}
        </div>
      ))}
      <p>
        <strong>{"Total: " + C.moeda(total)}</strong>
      </p>
      {separando ? (
        <button
          type="button"
          className="botao botao-cheio"
          disabled={p.ocupado || pedido.itens.some(fora)}
          onClick={() => p.salvar(Object.fromEntries(pedido.itens.map((i) => [i.id, q(i.id)!])))}
        >
          Salvar ajuste
        </button>
      ) : null}
    </Secao>
  );
}

function TambemVendo({
  p,
  ocupado,
  salvar,
}: {
  p: C.PaginaDoFornecedor;
  ocupado: boolean;
  salvar: (ids: string[]) => void;
}) {
  const [aberta, setAberta] = useState(false);
  const [busca, setBusca] = useState("");
  const [marcados, setMarcados] = useState<string[]>([]);
  const lista = p.vende.filter((v) => dobrar(v.descricao).includes(dobrar(busca))).slice(0, 200);
  return (
    <Secao
      titulo="Você vende outros produtos que compramos?"
      sub="Marque na lista e passe a receber a cotação deles também."
    >
      <button type="button" className="botao" aria-expanded={aberta} onClick={() => setAberta(!aberta)}>
        {aberta ? "Fechar lista" : "Ver lista"}
      </button>
      {aberta ? (
        <>
          <Campo rotulo="Buscar produto">
            {(a) => <input {...a} type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />}
          </Campo>
          <p className="texto-suave">{`${p.vende.filter((v) => v.jaVende).length} produto(s) já são seus. Mostrando ${lista.length} de ${p.vende.length}.`}</p>
          <div className="pagina-fornecedor-vende" role="group" aria-label="Produtos que compramos">
            {lista.map((v) => (
              <label key={v.produtoId}>
                <input
                  type="checkbox"
                  checked={v.jaVende || marcados.includes(v.produtoId)}
                  disabled={v.jaVende || v.recusado}
                  onChange={(e) =>
                    setMarcados(
                      e.target.checked ? [...marcados, v.produtoId] : marcados.filter((x) => x !== v.produtoId),
                    )
                  }
                />
                <span>{v.descricao}</span>
                {v.jaVende ? <span className="etiqueta etiqueta-ok">Já é seu</span> : null}
              </label>
            ))}
          </div>
          <button
            type="button"
            className="botao botao-cheio"
            disabled={ocupado || !marcados.length}
            onClick={() => salvar(marcados)}
          >
            {`Salvar ${marcados.length || ""} produto(s)`.replace("  ", " ")}
          </button>
        </>
      ) : null}
    </Secao>
  );
}
