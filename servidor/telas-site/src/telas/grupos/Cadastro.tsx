import { useLayoutEffect, useRef, useState, type FormEvent, type ReactElement } from "react";
import { valorInicial } from "../../componentes/JanelaDoSite.tsx";
import { documento, novoId, persistir } from "./dados.ts";
import { Identificador, type LeituraDaIdentidade } from "./Identificador.tsx";
import { EtapasDaOperadora, type LeituraDaOperadora } from "./Operadora.tsx";
import { Desenho, Interruptor, Linha, LinhaDe, Quadro, Secao, type Peca } from "./pecas.tsx";
import * as R from "./regras.ts";
import type { Escolha, ItemDeEscolha } from "./site.ts";
import { TaxasDaBandeira, type LeituraDasTaxas } from "./Taxas.tsx";
import type { Controle } from "./tela.tsx";
import { VendasDoSubgrupo, type LeituraDeVendas } from "./VendasDoSubgrupo.tsx";

// O cadastro de um grupo, subgrupo ou item plano (antes o edit() de dist/groups.js): Dados, Identificador e, conforme a origem, o
// horário, o equipamento e o fechamento do subgrupo de vendas, as Taxas da bandeira ou as etapas da operadora. Salvar grava o
// documento inteiro (localStorage.setItem) com os campos na mesma ordem da antiga (regras.ts: valorDoCadastro e aplicarCadastro).

type Props = { ctl: Controle; item: R.No | null; pai: R.No | null; inicial?: string };

/** O valor que o select guarda (o que não é opção fica sem escolha, como no select da antiga). */
const doSelect = (opcoes: string[], v: string) => (opcoes.includes(v) ? v : "");

export function Cadastro({ ctl, item, pai, inicial = "" }: Props) {
  const { chave, cfg, p } = ctl;
  const subWord = chave === "computadores" ? "computador" : "subgrupo";
  const form = useRef<HTMLFormElement | null>(null);
  const nome = useRef<HTMLInputElement | null>(null);
  const docSel = useRef<HTMLSelectElement | null>(null);
  const vkSel = useRef<HTMLSelectElement | null>(null);
  const finalidade = useRef<HTMLSelectElement | null>(null);
  const leitura = useRef<{
    identidade?: LeituraDaIdentidade;
    modo?: () => HTMLSelectElement | null;
    vendas?: LeituraDeVendas;
    taxas?: LeituraDasTaxas;
    operadora?: LeituraDaOperadora;
  }>({});
  const [nomeAgora, setNomeAgora] = useState(() => ctl.formatName(item?.name || inicial, pai));
  const [ativo, setAtivo] = useState(item?.active !== false);
  const [usa, setUsa] = useState(item ? item.usaPatrimonio !== false : true);
  const kinds = R.groupValueKinds(cfg.code);
  const temValueKind = ["despesas", "mercadorias", "retiradas"].includes(chave);
  const [vk, setVk] = useState(() => (kinds.some(([v]) => v === item?.valueKind) ? (item!.valueKind as string) : ""));
  // Referência de Custo aplicada aos subgrupos ao salvar (pedido do Washington, 19/11/2026).
  const [aplicar, setAplicar] = useState<Set<string>>(() => new Set());
  const temAplicar = temValueKind && !pai && !!p.ux();
  const usaPat = chave === "retiradas" && pai?.id === "ret-g0";
  const subVendas = chave === "vendas" && !!pai;

  const corDe = (it: R.No, tipo: R.Origem) => R.itemColor(it, R.GROUP_CONFIG[tipo].color);
  const seloDe = (it: R.No, tipo: R.Origem) =>
    it.identityMode === "text" ? { sigla: R.compactText(it.sigla || it.name) } : { html: ctl.pintor.html(it, tipo) };
  // Escolhas que abrem na linha, no padrão do Cargo (Rodrigo, 28/11/2026): despesas em níveis (grupo › subgrupos).
  const itensDespesa = (atual: string | undefined): ItemDeEscolha[] =>
    (R.lista(documento(), "despesas") || [])
      .filter((g) => g.active !== false || g.id === atual || (g.children || []).some((c) => c.id === atual))
      .map((g) => {
        const subs = (g.children || []).filter((c) => (g.active !== false && c.active !== false) || c.id === atual);
        return {
          id: g.id,
          nome: "DES - " + ctl.formatName(g.name),
          detalhe: g.active === false ? "Inativo" : subs.length === 1 ? "1 subgrupo" : subs.length + " subgrupos",
          ...seloDe(g, "despesas"),
          cor: corDe(g, "despesas"),
          filhos: subs.map((c) => ({
            id: c.id,
            nome: ctl.formatName(c.name),
            detalhe: "DES - " + ctl.formatName(g.name) + (c.active === false || g.active === false ? " · Inativo" : ""),
            ...seloDe(c, "despesas"),
            cor: corDe(c, "despesas"),
          })),
        };
      });

  // O Tipo de Venda da bandeira (obrigatório) e o atalho que abre o escolhido.
  const [tipoDeVenda] = useState(() => {
    if (chave !== "bandeiras") return null;
    const e = p.ux()!.escolhaNaLinha({
      rotulo: "Tipo de Venda *",
      modelo: "transferencia",
      obrigatorio: true,
      valor: item?.saleTypeId || "",
      textoVazio: "Selecione o tipo de venda",
      rotuloBusca: "Buscar tipo de venda",
      vazio: "Nenhum tipo de venda cadastrado.",
      itens: () =>
        R.lista(documento(), "tipos-venda")
          .filter((type) => type.active !== false || type.id === item?.saleTypeId)
          .map((type) => ({
            id: type.id,
            nome: p
              .formatFinancialName(type.name)
              .replace(/^([a-z])(?= -)/i, (m) => m.toUpperCase())
              .replace(/\([^)]*\)/g, (m) => m.toUpperCase()),
            detalhe: type.active === false ? "Inativo" : "",
            ...seloDe(type, "tipos-venda"),
            cor: corDe(type, "tipos-venda"),
          })),
    }) as Escolha;
    const atalho = document.createElement("button");
    atalho.type = "button";
    atalho.className = "shortcut-circle compras-redondo";
    atalho.title = "Atalho";
    atalho.setAttribute("aria-label", "Atalho: abrir o Tipo de Venda escolhido");
    atalho.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>';
    atalho.onclick = () => {
      if (!e.value) {
        e.reportValidity();
        return;
      }
      ctl.abrirOutro("tipos-venda", e.value);
    };
    e.append(atalho);
    return e;
  });

  const situacao = cfg.flat
    ? chave === "tipos-venda"
      ? "Situação do Tipo de Venda"
      : chave === "bandeiras"
        ? "Situação da Bandeira"
        : "Situação da Operadora"
    : pai
      ? "Situação do " + subWord
      : "Situação do grupo";
  const rotuloDoNome = cfg.flat
    ? chave === "tipos-venda"
      ? "Nome do Tipo de Venda"
      : chave === "bandeiras"
        ? "Nome da Bandeira"
        : "Nome da Operadora"
    : pai
      ? "Nome do " + subWord
      : "Nome do grupo";

  useLayoutEffect(() => {
    // Escolha curta em botões (Rodrigo, 28/11/2026) e os ícones das linhas; o foco vai para o nome.
    const U = p.ux();
    if (U?.chipsDoSelect)
      for (const sel of [
        chave !== "computadores" ? docSel.current : null,
        vkSel.current,
        leitura.current.modo?.(),
        finalidade.current,
      ])
        if (sel && sel.isConnected) U.chipsDoSelect(sel);
    U?.iconarLinhas(form.current!);
    nome.current!.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Aplicar a Referência de Custo aos subgrupos: o que falta e a nota (o syncSubs da antiga).
  const subs = item?.children || [];
  const kindLabel = (v: string | undefined) => (kinds.find(([k]) => k === v) || ["", ""])[1];
  const pendentes = () => subs.filter((s) => s.valueKind !== vk);
  const abertos = pendentes();
  const por = !subs.length
    ? "Este grupo ainda não tem subgrupos."
    : !vk
      ? "Escolha antes a Referência de Custo."
      : !abertos.length
        ? "Todos os subgrupos já têm esta Referência de Custo."
        : "";
  const dicaAplicar = por || "Aplicar esta Referência de Custo a subgrupos deste grupo";
  const notaAplicar =
    por ||
    (aplicar.size
      ? aplicar.size +
        (aplicar.size === 1 ? " subgrupo receberá" : " subgrupos receberão") +
        " esta Referência ao salvar."
      : abertos.length +
        (abertos.length === 1 ? " subgrupo pode receber" : " subgrupos podem receber") +
        " esta Referência.");
  const mudarVk = (v: string) => {
    const open = subs.filter((s) => s.valueKind !== v);
    setVk(v);
    setAplicar((a) => (v ? new Set([...a].filter((id) => open.some((s) => s.id === id))) : new Set()));
  };
  const escolherSubgrupos = () =>
    p.ux()!.seletorDeItens({
      titulo: "Aplicar a Referência de Custo aos subgrupos",
      rotuloBusca: "Buscar subgrupo",
      itens: subs.map((s) => ({
        id: s.id,
        rotulo: ctl.formatName(s.name) + (s.active === false ? " (inativo)" : ""),
        busca: s.name,
        travado: s.valueKind === vk,
        dica:
          s.valueKind === vk
            ? "Já tem esta Referência de Custo."
            : s.valueKind
              ? "Hoje: " + kindLabel(s.valueKind)
              : "Sem Referência de Custo hoje.",
      })),
      marcados: aplicar,
      limite: Infinity,
      cor: cfg.color,
      corTexto:
        document.querySelector<HTMLElement>("#sector-view .panel")?.style.getPropertyValue("--panel-text") || undefined,
      aoConfirmar: (escolha) => setAplicar(new Set([...escolha].filter((id) => pendentes().some((s) => s.id === id)))),
    });

  const opcoes = (lista: string[], vazio: string) =>
    lista.map((v) => (
      <option key={v} value={v}>
        {v || vazio}
      </option>
    ));
  const dados: Peca[] = [
    <LinhaDe key="nome" rotulo={rotuloDoNome + " *"} iconeDe={situacao}>
      <input
        required
        maxLength={120}
        ref={(n) => {
          nome.current = n;
          valorInicial(ctl.formatName(item?.name || inicial, pai))(n);
        }}
        onInput={(e) => {
          const n = e.currentTarget;
          if (chave === "computadores" && pai) {
            const at = n.selectionStart;
            n.value = n.value.toLocaleUpperCase("pt-BR");
            try {
              n.setSelectionRange(at, at);
            } catch {
              /* campo sem seleção */
            }
          }
          n.setCustomValidity("");
          setNomeAgora(n.value);
        }}
      />
    </LinhaDe>,
    chave !== "computadores" && (
      <LinhaDe key="doc" rotulo="Referência documental" iconeDe="Nome">
        <select
          ref={(n) => {
            docSel.current = n;
            valorInicial(item?.document || "")(n);
          }}
        >
          {opcoes(R.DOCUMENTOS, "Nenhuma")}
        </select>
      </LinhaDe>
    ),
    temValueKind && (
      <LinhaDe key="vk" rotulo="Referência de Custo">
        <select
          ref={(n) => {
            vkSel.current = n;
            valorInicial(kinds.some(([v]) => v === item?.valueKind) ? (item!.valueKind as string) : "")(n);
          }}
          onChange={(e) => mudarVk(e.currentTarget.value)}
        >
          {kinds.map(([v, rotulo]) => (
            <option key={v} value={v}>
              {rotulo}
            </option>
          ))}
        </select>
      </LinhaDe>
    ),
    temAplicar && (
      <Linha key="aplicar" rotulo="Aplicar aos subgrupos" className="compras-linha-com-nota">
        <span className="transferencia-linha-valor" />
        <button
          type="button"
          className="shortcut-circle compras-redondo"
          title={dicaAplicar}
          aria-label={por ? "Subgrupos: " + por : dicaAplicar}
          disabled={Boolean(por)}
          onClick={escolherSubgrupos}
        >
          <Desenho d="M12 5v14M5 12h14" />
        </button>
        <small className="profiles-note compras-nota-linha" role="status">
          {notaAplicar}
        </small>
      </Linha>
    ),
    tipoDeVenda,
    // RET › INVESTIMENTO › subgrupo (P-65, 29/11/2026): se o grupo é usado no cadastro de RET - Patrimônios.
    usaPat && (
      <Linha key="usa" rotulo="Usa no patrimônio?">
        <Interruptor
          rotulo="Usa no patrimônio"
          ligado={usa}
          textos={["Sim", "Não"]}
          title="Sim: o subgrupo e os tipos dele aparecem no cadastro de RET - Patrimônios. Não: só classifica o gasto (ex.: material elétrico)."
          aoTocar={() => setUsa(!usa)}
        />
      </Linha>
    ),
    chave === "mercadorias" && (
      <LinhaDe key="finalidade" rotulo="Finalidade da mercadoria">
        <select
          ref={(n) => {
            finalidade.current = n;
            valorInicial(item?.purpose || "")(n);
          }}
        >
          {opcoes(R.FINALIDADES, "Nenhuma")}
        </select>
      </LinhaDe>
    ),
    <Linha key="situacao" rotulo={situacao}>
      <Interruptor
        rotulo="Ativar ou inativar"
        ligado={ativo}
        textos={["Ativo", "Inativo"]}
        aoTocar={() => setAtivo(!ativo)}
      />
    </Linha>,
  ];
  const secoes: ReactElement[] = [
    <Secao
      key="dados"
      titulo={cfg.flat ? "Dados de " + cfg.singular : pai ? "Dados do " + subWord : "Dados do grupo"}
      pecas={[<Quadro key="q" pecas={dados} />]}
    />,
    <Secao
      key="identificador"
      titulo="Identificador"
      pecas={[
        <Identificador
          key="q"
          ctl={ctl}
          item={item}
          pai={pai}
          nome={nomeAgora}
          registrar={(ler, modo) => {
            leitura.current.identidade = ler;
            leitura.current.modo = modo;
          }}
        />,
      ]}
    />,
  ];
  if (subVendas)
    secoes.push(
      <VendasDoSubgrupo key="vendas" ctl={ctl} item={item} registrar={(l) => void (leitura.current.vendas = l)} />,
    );
  if (pai)
    secoes.push(
      <p key="pai" className="financial-parent-context">
        {"Grupo: " + ctl.formatName(pai.name)}
      </p>,
    );
  if (chave === "bandeiras")
    secoes.push(
      <TaxasDaBandeira
        key="taxas"
        ctl={ctl}
        item={item}
        itensDespesa={itensDespesa}
        registrar={(l) => void (leitura.current.taxas = l)}
      />,
    );

  const salvar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const L = leitura.current;
    if (tipoDeVenda && !tipoDeVenda.reportValidity()) return;
    const V = L.vendas;
    const SV = p.patrimonio();
    if (V && V.equip() && SV) {
      const maq = V.nomeMaq();
      const r = SV.definirNomeMaquina(V.equip(), maq.value);
      if (!r.ok) {
        maq.setCustomValidity(r.erro || "Não foi possível gravar o nome da máquina.");
        maq.reportValidity();
        return;
      }
    }
    const campo = nome.current!;
    const next = ctl.formatName(campo.value.trim(), pai);
    if (!next) return;
    const doc = documento();
    const pool = pai ? pai.children! : R.lista(doc, chave);
    if (R.nomeRepetido(pool, item, next)) {
      campo.setCustomValidity("Este nome já existe.");
      campo.reportValidity();
      return;
    }
    const O = L.operadora;
    const fees = O ? { ...(item?.fees || {}), overhead: O.textoCustos() } : null;
    const T = L.taxas;
    const taxas = T ? T.taxas() : null;
    if (T && typeof taxas === "string") return T.erro(taxas);
    const copias = T ? T.copias() : [];
    if (T && typeof copias === "string") return T.erro(copias);
    if (T) T.erro("");
    const machines = O ? O.lerMaquinas() : null;
    if (O && machines && !Array.isArray(machines)) return O.irParaEtapa(1, machines.erro);
    const costs = O ? O.lerCustos() : null;
    if (O && costs && !Array.isArray(costs)) return O.irParaEtapa(2, costs.erro);
    const snapshot = structuredClone(doc);
    const id = L.identidade!();
    const value = R.valorDoCadastro({
      identityMode: id.identityMode,
      sigla: id.sigla,
      color: id.color,
      fees,
      taxas: Array.isArray(taxas) ? taxas : null,
      maquinas: machines as R.Maquina[] | null,
      custosMaquina: costs as R.Custo[] | null,
      name: next,
      active: ativo,
      icon: id.icon,
      document: chave !== "computadores" ? docSel.current!.value : doSelect(R.DOCUMENTOS, item?.document || ""),
      valueKind: temValueKind ? vkSel.current!.value : null,
      vendas: V
        ? {
            computerId: item?.computerId || "",
            horarioId: V.horario(),
            patrimonioId: V.equip(),
            nomeHistorico: V.equip() && V.nomeHistorico() !== "--" ? V.nomeHistorico() : "",
            aCegas: V.aCegas(),
          }
        : null,
      saleTypeId: tipoDeVenda ? tipoDeVenda.value : null,
      usaPatrimonio: usaPat ? usa : null,
      purpose: finalidade.current ? finalidade.current.value : null,
    });
    R.aplicarCadastro(pool, item, pai, value, {
      applyIds: temAplicar ? aplicar : null,
      copias: copias as { alvo: R.No; taxa: R.Taxa }[],
      novoId,
    });
    if (!persistir()) {
      (window as unknown as { financialGroups: R.Hierarquia }).financialGroups = snapshot;
      return;
    }
    const cop = copias as { alvo: R.No }[];
    if (cop.length && p.ux()?.avisar)
      p.ux()!.avisar!(
        "Taxa copiada para: " + [...new Set(cop.map((c) => ctl.formatName(c.alvo.name)))].join(", ") + ".",
      );
    ctl.lista();
  };

  return (
    <form
      className="account-editor transferencia-tela transferencia-corpo"
      onSubmit={salvar}
      ref={(n) => {
        form.current = n;
        ctl.registrar(n);
      }}
    >
      {chave === "operadoras" ? (
        <EtapasDaOperadora
          ctl={ctl}
          item={item}
          nome={() => nome.current!}
          dados={secoes}
          itensDespesa={itensDespesa}
          aoCancelar={() => ctl.lista()}
          registrar={(l) => void (leitura.current.operadora = l)}
        />
      ) : (
        <>
          {secoes}
          <div className="actions">
            <button type="submit" className="btn">
              Salvar
            </button>
            <button type="button" className="btn secondary" onClick={() => ctl.lista()}>
              Cancelar
            </button>
          </div>
        </>
      )}
    </form>
  );
}
