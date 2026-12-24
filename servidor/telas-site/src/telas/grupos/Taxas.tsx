import { memo, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { BotaoAdicionarItem, BotaoExcluirItem } from "../../componentes/AcoesDaLista.tsx";
import { valorInicial } from "../../componentes/JanelaDoSite.tsx";
import { Caixa, Interruptor, Linha, LinhaDe } from "./pecas.tsx";
import * as R from "./regras.ts";
import type { ItemDeEscolha } from "./site.ts";
import type { Controle } from "./tela.tsx";

/* TAXAS DENTRO DA BANDEIRA (Rodrigo, 28/11/2026, antes no edit() de dist/groups.js): o cadastro da bandeira tem Dados, Identificador e
   Taxas. Cada taxa (vigência/condição) tem os seus campos e, no bloco Associações, UMA OU MAIS operadoras, o Grupo de Despesa e o Grupo
   de Contas; a chave Ativa / Inativa só liga com tudo preenchido (regras.ts: faltaNaTaxa). Com "Vincular a outras bandeiras" = Sim, a
   taxa é COPIADA, ao salvar, para as bandeiras escolhidas (cópia independente). Gravado em bandeira.taxas. Nenhuma regra mudou: o que
   se grava é lerTaxa, validarTaxas e copiasDasTaxas, as mesmas da antiga. */

/** O que o salvar lê das taxas: a lista pronta (ou o problema), as cópias (ou o problema) e onde mostrar o erro. */
export type LeituraDasTaxas = {
  taxas: () => R.Taxa[] | string;
  copias: () => { alvo: R.No; taxa: R.Taxa }[] | string;
  erro: (msg: string) => void;
};
type Registro = { copiarPara: () => string[] | null; ler: () => R.Taxa };

type PropsDaTaxa = {
  ctl: Controle;
  item: R.No | null;
  dados: R.Taxa;
  itensDespesa: (atual: string | undefined) => ItemDeEscolha[];
  registrar: (r: Registro | null) => void;
  rodape: React.ReactNode;
  /** O número da taxa no título do quadro ("Taxa 1"), como "Custo 1" e "Máquina 1" da operadora. */
  numero: number;
};

const ESCOLHAS: Record<string, string[]> = {
  mode: R.MODALIDADES,
  advanceMode: R.ANTECIPACOES,
  period: R.PERIODICIDADES,
  dayKind: R.CONTAGENS,
};
const ICONE_DA_LINHA: Record<string, string> = {
  mode: "Cartão",
  from: "Quantidade",
  to: "Quantidade",
  advanceMode: "Tipo",
  period: "Frequência",
  dayKind: "Dias",
};

/** Um campo numérico da taxa. Não redesenha: o site troca o de dinheiro para texto com máscara (validacao-de-campos.ts), e um novo desenho
 *  do React o voltaria a "number" e apagaria o valor. */
const CampoNumerico = memo(function CampoNumerico({
  rotulo,
  chave,
  inicial,
  campos,
}: {
  rotulo: string;
  chave: string;
  inicial: string;
  campos: { current: Record<string, HTMLInputElement | null> };
}) {
  return (
    <LinhaDe rotulo={rotulo} iconeDe={ICONE_DA_LINHA[chave]}>
      <input
        {...(chave === "fixed" ? {} : { type: "number" })}
        min="0"
        step={["from", "to", "days"].includes(chave) ? "1" : "0.0001"}
        max={["mdr", "advance"].includes(chave) ? "100" : undefined}
        {...(chave === "fixed" ? { "data-money": "true", placeholder: "R$ 0,00" } : {})}
        ref={(n) => {
          // A tarifa nasce "number" como na antiga, mas o tipo não é do React: o site a troca para texto com máscara, e o React,
          // depois de cada tecla, devolveria o tipo que recebeu.
          if (n && chave === "fixed" && !campos.current[chave]) n.type = "number";
          campos.current[chave] = n;
          valorInicial(inicial)(n);
        }}
      />
    </LinhaDe>
  );
});

function Taxa({ ctl, item, dados, itensDespesa, registrar, rodape, numero: ordem }: PropsDaTaxa) {
  const { p } = ctl;
  const G = R.GROUP_CONFIG;
  const linha = useRef<HTMLElement | null>(null);
  const campos = useRef<Record<string, HTMLInputElement | null>>({});
  const [ativa, setAtiva] = useState(dados.ativa === true);
  const ativaAgora = useRef(ativa);
  ativaAgora.current = ativa;
  const [aviso, setAviso] = useState("");
  const [vincular, setVincular] = useState(false);
  const vincularAgora = useRef(vincular);
  vincularAgora.current = vincular;
  // As peças do site: as datas, as escolhas que abrem na linha e o bloco Associações (operadoras, despesa, contas, outras bandeiras).
  const [site] = useState(() => {
    const UX = p.ux()!;
    const T = p.transferencias()!;
    const data = (rotulo: string, chave: "start" | "end") => {
      const d = UX.campoData({ valor: dados[chave] || "", rotulo });
      return {
        no: T.abreAoTocarNaLinha(T.linha(rotulo, d.caixa, d.painel), d.input, d.painel),
        valor: () => d.valor(),
      };
    };
    const escolha = (rotulo: string, chave: string) => {
      const opcoes = ESCOLHAS[chave]!;
      const v0 = dados[chave] === "Selecione" ? "" : ((dados[chave] as string | undefined) ?? "");
      const op = opcoes.filter((v) => v !== "Selecione");
      const c = UX.escolhaNaLinha({
        rotulo,
        valor: v0,
        textoVazio: "Selecione",
        rotuloBusca: "Buscar " + rotulo.toLowerCase(),
        itens: () => [...op, ...(v0 && !op.includes(v0) ? [v0] : [])].map((v) => ({ id: v, nome: v })),
      });
      c.dataset["iconeDe"] = ICONE_DA_LINHA[chave];
      return c;
    };
    const corDe = (it: R.No, tipo: R.Origem) => R.itemColor(it, G[tipo].color);
    const seloDe = (it: R.No, tipo: R.Origem) =>
      it.identityMode === "text" ? { sigla: R.compactText(it.sigla || it.name) } : { html: ctl.pintor.html(it, tipo) };
    const s = {
      start: data("Início da vigência *", "start"),
      end: data("Fim da vigência", "end"),
      mode: escolha("Modalidade", "mode"),
      advanceMode: escolha("Antecipação", "advanceMode"),
      period: escolha("Periodicidade da antecipação", "period"),
      dayKind: escolha("Contagem do prazo", "dayKind"),
      expense: UX.escolhaNaLinha({
        rotulo: "Grupo de Despesa *",
        obrigatorio: true,
        valor: dados.expenseId || "",
        itens: () => itensDespesa(dados.expenseId),
        textoVazio: "Selecione o grupo ou subgrupo de despesa",
        rotuloBusca: "Buscar grupo ou subgrupo",
        vazio: "Nenhum grupo de despesa cadastrado.",
      }),
      account: UX.escolhaNaLinha({
        rotulo: "Grupo de Contas",
        valor: dados.accountGroup || "",
        rotuloBusca: "Buscar grupo de contas",
        itens: () => [
          { id: "", nome: "Nenhum", sigla: "—", cor: G.contas.color },
          ...p.contasAtivas(dados.accountGroup).map((n) => ({
            id: n,
            nome: p.formatFinancialName(n),
            detalhe: p.statusDaConta(n) === "INATIVA" ? "Inativa" : "",
            sigla: "CNT",
            cor: G.contas.color,
          })),
        ],
      }),
    };
    UX.notaNaLinha(
      s.account,
      Object.assign(document.createElement("small"), { textContent: "Transferências Automáticas" }),
    );
    // A maquininha do menu para a operadora sem ícone próprio (a mesma da lista de operadoras).
    const maqIcone = p.maquininha();
    const ops = UX.escolhaNaLinha({
      rotulo: G.operadoras.title,
      varios: true,
      valor: dados.operadoraIds || [],
      textoVazio: "Selecione uma ou mais operadoras",
      rotuloBusca: "Buscar operadora",
      vazio: "Nenhuma operadora cadastrada.",
      itens: () =>
        (R.lista(ctl.doc(), "operadoras") || [])
          .filter((o) => o.active !== false || (dados.operadoraIds || []).includes(o.id))
          .map((o) => ({
            id: o.id,
            nome: ctl.formatName(o.name),
            detalhe: o.active === false ? "Inativa" : "",
            ...(o.identityMode === "text"
              ? { sigla: R.compactText(o.sigla || o.name) }
              : { html: ctl.pintor.html(o, "operadoras", maqIcone) }),
            cor: corDe(o, "operadoras"),
          })),
    });
    const outras = UX.escolhaNaLinha({
      rotulo: G.bandeiras.title,
      varios: true,
      valor: [],
      textoVazio: "Selecione uma ou mais bandeiras",
      rotuloBusca: "Buscar bandeira",
      vazio: "Nenhuma outra bandeira cadastrada.",
      itens: () =>
        (R.lista(ctl.doc(), "bandeiras") || [])
          .filter((b) => b !== item)
          .map((b) => ({
            id: b.id,
            nome: ctl.formatName(b.name),
            detalhe: b.active === false ? "Inativa" : "",
            ...seloDe(b, "bandeiras"),
            cor: corDe(b, "bandeiras"),
          })),
    });
    const assocDe = (k: R.Origem, no: HTMLElement, obrigatorio: boolean, sigla?: string) => ({
      no,
      cor: G[k].color,
      sigla: sigla || G[k].code,
      nome: G[k].title,
      obrigatorio,
    });
    // Com Vincular = Sim, as bandeiras vêm primeiro (Rodrigo, 29/11/2026).
    const assoc = UX.blocoAssociacoes(
      assocDe("bandeiras", outras, false, "VND"),
      assocDe("operadoras", ops, false, "VND"),
      assocDe("despesas", s.expense, true),
      assocDe("contas", s.account, false),
    );
    return { ...s, ops, outras, assoc };
  });
  const ler = () =>
    R.lerTaxa(
      {
        start: site.start.valor(),
        end: site.end.valor(),
        mode: site.mode.value,
        from: campos.current["from"]!.value,
        to: campos.current["to"]!.value,
        mdr: campos.current["mdr"]!.value,
        fixed: campos.current["fixed"]!.value,
        advanceMode: site.advanceMode.value,
        advance: campos.current["advance"]!.value,
        period: site.period.value,
        days: campos.current["days"]!.value,
        dayKind: site.dayKind.value,
        notes: campos.current["notes"]!.value,
        expenseId: site.expense.value,
        accountGroup: site.account.value,
        operadoraIds: site.ops.value,
      },
      ativaAgora.current,
      p.moneyNumber,
    );
  // Com a chave ligada, um campo que se esvazie desliga a taxa na hora e diz o que falta.
  const conferir = () => {
    if (!ativaAgora.current) {
      setAviso("");
      return;
    }
    const f = R.faltaNaTaxa(ler());
    if (f.length) {
      ativaAgora.current = false;
      setAtiva(false);
      setAviso("Para ficar Ativa, falta: " + f.join(", ") + ".");
    } else setAviso("");
  };
  const conferirAgora = useRef(conferir);
  conferirAgora.current = conferir;
  registrar({ copiarPara: () => (vincularAgora.current ? (site.outras.value as unknown as string[]) : null), ler });

  useLayoutEffect(() => {
    // Excluir · Adicionar taxa dentro do quadro das Associações, na última linha (29/11/2026, Rodrigo): o bloco vem logo depois do quadro.
    linha.current!.after(site.assoc.quadro);
    const ouvir = () => flushSync(() => conferirAgora.current());
    for (const q of [linha.current!, site.assoc.quadro]) {
      q.addEventListener("change", ouvir);
      q.addEventListener("input", ouvir);
    }
    p.ux()?.iconarLinhas(linha.current!);
    return () => {
      site.assoc.quadro.remove();
      registrar(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(() => {
    site.outras.style.display = vincular ? "" : "none";
  }, [vincular, site]);

  const numero = (rotulo: string, chave: string) => (
    <CampoNumerico key={chave} rotulo={rotulo} chave={chave} inicial={String(dados[chave] ?? "")} campos={campos} />
  );
  return (
    <>
      <Caixa
        tag="fieldset"
        className="compras-fieldset compras-largo fee-rule-quadro"
        caixaRef={linha}
        pecas={[
          <legend key="titulo">{"Taxa " + ordem}</legend>,
          <Linha
            key="situacao"
            rotulo="Situação da taxa"
            iconeDe="Situação"
            className={aviso ? "compras-linha-com-nota" : undefined}
          >
            <Interruptor
              rotulo="Situação da taxa"
              ligado={ativa}
              textos={["Ativa", "Inativa"]}
              aoTocar={() => {
                ativaAgora.current = !ativa;
                setAtiva(!ativa);
                conferir();
              }}
            />
            {aviso ? <small className="profiles-error fee-taxa-aviso compras-nota-linha">{aviso}</small> : null}
          </Linha>,
          site.start.no,
          site.end.no,
          site.mode,
          numero("Parcelas de", "from"),
          numero("Parcelas até", "to"),
          numero("Taxa administrativa / MDR (%)", "mdr"),
          numero("Tarifa por transação (R$)", "fixed"),
          site.advanceMode,
          numero("Taxa de antecipação (%)", "advance"),
          site.period,
          numero("Prazo de recebimento (dias)", "days"),
          site.dayKind,
          <LinhaDe key="notes" rotulo="Observações / condições do contrato">
            <input
              type="text"
              ref={(n) => {
                campos.current["notes"] = n;
                valorInicial(String(dados.notes ?? ""))(n);
              }}
            />
          </LinhaDe>,
          <Linha key="vincular" rotulo="Vincular a outras bandeiras" className="compras-linha-com-nota">
            <Interruptor
              rotulo="Vincular a outras bandeiras"
              ligado={vincular}
              textos={["Sim", "Não"]}
              aoTocar={() => setVincular(!vincular)}
            />
            <small className="compras-nota-linha">
              Com Sim, ao salvar, esta taxa é copiada para as bandeiras escolhidas em Associações. Cada cópia é editada
              depois na própria bandeira.
            </small>
          </Linha>,
        ]}
      />
      {createPortal(rodape, site.assoc.quadro)}
    </>
  );
}

/** O bloco Taxas do cadastro da bandeira e o parágrafo de erro logo depois dele. */
export function TaxasDaBandeira({
  ctl,
  item,
  itensDespesa,
  registrar,
}: {
  ctl: Controle;
  item: R.No | null;
  itensDespesa: (atual: string | undefined) => ItemDeEscolha[];
  registrar: (l: LeituraDasTaxas) => void;
}) {
  const [lista, setLista] = useState(() => (item?.taxas || []).map((dados, i) => ({ chave: i, dados })));
  const proxima = useRef(lista.length);
  const registros = useRef(new Map<number, Registro>());
  const erro = useRef<HTMLParagraphElement>(null);
  const atual = useRef(lista);
  atual.current = lista;
  const em = () => atual.current.map((t) => registros.current.get(t.chave)!).filter(Boolean);
  registrar({
    taxas: () => R.validarTaxas(em().map((r) => r.ler())),
    copias: () =>
      R.copiasDasTaxas(
        em().map((r) => ({ alvos: r.copiarPara(), taxa: r.ler() })),
        R.lista(ctl.doc(), "bandeiras") || [],
        (b) => ctl.formatName(b.name),
      ),
    erro: (msg) => {
      erro.current!.textContent = msg;
      if (msg) erro.current!.scrollIntoView({ block: "center" });
    },
  });
  const adicionar = () => setLista((l) => [...l, { chave: proxima.current++, dados: {} }]);
  const adicionarTaxa = <BotaoAdicionarItem key="adicionar" rotulo="Adicionar taxa" aoAdicionar={adicionar} />;
  return (
    <>
      <Caixa
        className="compras-largo fee-brand-bloco"
        pecas={[
          <p key="ajuda" className="profiles-note fee-brand-ajuda">
            Cada taxa vale para as operadoras escolhidas em Associações. Campos vazios significam não informado; zero
            significa isento. Adicione outra taxa para preservar o histórico.
          </p>,
          <div key="regras" className="fee-brand-regras">
            {lista.map((t, k) => (
              <Taxa
                key={t.chave}
                numero={k + 1}
                ctl={ctl}
                item={item}
                dados={t.dados}
                itensDespesa={itensDespesa}
                registrar={(r) => {
                  if (r) registros.current.set(t.chave, r);
                  else registros.current.delete(t.chave);
                }}
                rodape={
                  <div className="compras-form-rodape compras-item-acoes">
                    <span className="compras-item-acao">
                      <BotaoExcluirItem
                        rotulo="Excluir taxa"
                        aoExcluir={() => setLista((l) => l.filter((x) => x.chave !== t.chave))}
                      />
                    </span>
                    {k === lista.length - 1 ? <span className="compras-item-acao">{adicionarTaxa}</span> : null}
                  </div>
                }
              />
            ))}
          </div>,
          <div key="vazio" className="compras-form-rodape compras-item-acoes so-adicionar" hidden={lista.length > 0}>
            {lista.length ? null : <span className="compras-item-acao">{adicionarTaxa}</span>}
          </div>,
        ]}
      />
      <p className="profiles-error" role="alert" ref={erro} />
    </>
  );
}
