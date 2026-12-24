import { useLayoutEffect, useRef, useState, type FormEvent, type ReactElement } from "react";
import { valorInicial } from "../../componentes/JanelaDoSite.tsx";
import { documento, novoId, persistir } from "./dados.ts";
import { Identificador, type LeituraDaIdentidade } from "./Identificador.tsx";
import { EtapasDaOperadora, type LeituraDaOperadora } from "./Operadora.tsx";
import {
  BlocoDeLinhas,
  BotaoDoRodape,
  Campo,
  CampoEmBarra,
  DESENHOS_OPCAO,
  DESENHOS_VALOR,
  Desenho,
  LinhaDoCadastro,
  QuadroDoCadastro,
  Situacao,
  type OpcaoDaBarra,
  type Peca,
} from "./pecas.tsx";
import * as R from "./regras.ts";
import type { Escolha, ItemDeEscolha } from "./site.ts";
import { TaxasDaBandeira, type LeituraDasTaxas } from "./Taxas.tsx";
import type { Controle } from "./tela.tsx";
import { VendasDoSubgrupo, type LeituraDeVendas } from "./VendasDoSubgrupo.tsx";

// O cadastro de um grupo, subgrupo ou item plano (antes o edit() de dist/groups.js): Dados, Identificador e, conforme a origem, o
// horário, o equipamento e o fechamento do subgrupo de vendas, as Taxas da bandeira ou as etapas da operadora. Salvar grava o
// documento inteiro (localStorage.setItem) com os campos na mesma ordem da antiga (regras.ts: valorDoCadastro e aplicarCadastro).

type Props = { ctl: Controle; item: R.No | null; pai: R.No | null; inicial?: string };

/** As opções da barra de escolha ("" é Nenhuma). */
const comNenhuma = (lista: string[]): OpcaoDaBarra[] => lista.map((v) => [v, v || "Nenhuma"]);
/** O valor que o select guarda (o que não é opção fica sem escolha, como no select da antiga). */
const doSelect = (opcoes: string[], v: string) => (opcoes.includes(v) ? v : "");

export function Cadastro({ ctl, item, pai, inicial = "" }: Props) {
  const { chave, cfg, p } = ctl;
  const subWord = chave === "computadores" ? "computador" : "subgrupo";
  const form = useRef<HTMLFormElement | null>(null);
  const nome = useRef<HTMLInputElement | null>(null);
  const docSel = useRef<HTMLSelectElement | null>(null);
  const finalidade = useRef<HTMLSelectElement | null>(null);
  const leitura = useRef<{
    identidade?: LeituraDaIdentidade;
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
    // Padrão de referência (Novo cliente, Rodrigo 13/12/2026): nome dentro do quadro e o cabeçalho da janela; as escolhas curtas são
    // barras (CampoEmBarra). Os ícones das linhas que o site monta (Tipo de Venda, Taxas…); o foco vai para o nome.
    const U = p.ux();
    if (U) {
      U.rotuloNoCampo(form.current!);
      U.topoDoCartao(form.current!);
      U.iconarLinhas(form.current!);
    }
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
  // Referência de Custo (Rodrigo, 24/12/2026): uma linha de escolha que, ao tocar, abre a tela de seleção com as 5 opções, cada uma com
  // o "cifrão / cadeado" (Nenhuma com o tracinho), no lugar da barra de pílulas (os nomes longos não cabiam numa barra).
  const mudarVkRef = useRef(mudarVk);
  mudarVkRef.current = mudarVk;
  const [refCusto] = useState(() => {
    if (!temValueKind) return null;
    const NENHUMA = "nenhuma"; // a escolha usa "" para "nada escolhido"; "Nenhuma" é uma opção de verdade
    const selo = (v: string) =>
      (v ? DESENHOS_VALOR.referencia(v) : [DESENHOS_VALOR.nenhuma])
        .map((d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + "</svg>")
        .join('<span class="barra-entre-icones" aria-hidden="true">/</span>');
    const e = p.ux()!.escolhaNaLinha({
      rotulo: "Referência de Custo",
      valor: vk || NENHUMA,
      textoVazio: "Selecione a referência",
      rotuloBusca: "Buscar referência",
      vazio: "Nenhuma referência.",
      itens: () => kinds.map(([v, texto]) => ({ id: v || NENHUMA, nome: texto, html: selo(v), cor: cfg.color })),
    }) as Escolha;
    e.addEventListener("change", () => mudarVkRef.current(e.value === NENHUMA ? "" : e.value));
    return e;
  });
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

  const dados: Peca[] = [
    <Campo key="nome" rotulo={rotuloDoNome + " *"} iconeDe={situacao}>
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
    </Campo>,
    chave !== "computadores" && (
      <CampoEmBarra
        key="doc"
        rotulo="Referência documental"
        iconeDe="Nome"
        opcoes={comNenhuma(R.DOCUMENTOS)}
        desenhos={{ "": DESENHOS_VALOR.nenhuma, ...DESENHOS_OPCAO.documento }}
        inicial={doSelect(R.DOCUMENTOS, item?.document || "")}
        selectRef={(n) => void (docSel.current = n)}
      />
    ),
    refCusto,
    temAplicar && (
      <LinhaDoCadastro key="aplicar" rotulo="Aplicar aos subgrupos" className="compras-linha-com-nota">
        <span className="compras-campo-valor" />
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
      </LinhaDoCadastro>
    ),
    tipoDeVenda,
    // RET › INVESTIMENTO › subgrupo (P-65, 29/11/2026): se o grupo é usado no cadastro de RET - Patrimônios.
    usaPat && (
      <Situacao
        key="usa"
        rotulo="Usa no patrimônio?"
        rotuloDaChave="Usa no patrimônio"
        ligado={usa}
        textos={["Sim", "Não"]}
        title="Sim: o subgrupo e os tipos dele aparecem no cadastro de RET - Patrimônios. Não: só classifica o gasto (ex.: material elétrico)."
        aoTocar={() => setUsa(!usa)}
      />
    ),
    chave === "mercadorias" && (
      <CampoEmBarra
        key="finalidade"
        rotulo="Finalidade da mercadoria"
        opcoes={comNenhuma(R.FINALIDADES)}
        desenhos={{ "": DESENHOS_VALOR.nenhuma, ...DESENHOS_OPCAO.finalidade }}
        inicial={doSelect(R.FINALIDADES, item?.purpose || "")}
        selectRef={(n) => void (finalidade.current = n)}
      />
    ),
    <Situacao
      key="situacao"
      rotulo={situacao}
      rotuloDaChave="Ativar ou inativar"
      ligado={ativo}
      textos={["Ativo", "Inativo"]}
      aoTocar={() => setAtivo(!ativo)}
    />,
  ];
  const secoes: ReactElement[] = [
    <QuadroDoCadastro
      key="dados"
      titulo={cfg.flat ? "Dados de " + cfg.singular : pai ? "Dados do " + subWord : "Dados do grupo"}
      pecas={dados}
    />,
    <Identificador
      key="identificador"
      ctl={ctl}
      item={item}
      pai={pai}
      nome={nomeAgora}
      registrar={(ler) => void (leitura.current.identidade = ler)}
    />,
  ];
  if (subVendas)
    secoes.push(
      // Horário, equipamento e fechamento seguem nas linhas da Transferência, num bloco próprio (BlocoDeLinhas).
      <BlocoDeLinhas key="vendas">
        <VendasDoSubgrupo ctl={ctl} item={item} registrar={(l) => void (leitura.current.vendas = l)} />
      </BlocoDeLinhas>,
    );
  if (pai)
    secoes.push(
      <p key="pai" className="financial-parent-context">
        {"Grupo: " + ctl.formatName(pai.name)}
      </p>,
    );
  if (chave === "bandeiras")
    secoes.push(
      <BlocoDeLinhas key="taxas">
        <TaxasDaBandeira
          ctl={ctl}
          item={item}
          itensDespesa={itensDespesa}
          registrar={(l) => void (leitura.current.taxas = l)}
        />
      </BlocoDeLinhas>,
    );

  const salvar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const L = leitura.current;
    if (tipoDeVenda && !tipoDeVenda.reportValidity()) return;
    if (L.identidade?.validar && !L.identidade.validar()) return; // os 3 caracteres no modo letras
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
      valueKind: temValueKind ? vk : null,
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
      className="account-editor compras-form"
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
          <div className="compras-etapa compras-largo">{secoes}</div>
          <div className="actions">
            <BotaoDoRodape tipo="cancelar" onClick={() => ctl.lista()} />
            <BotaoDoRodape tipo="salvar" />
          </div>
        </>
      )}
    </form>
  );
}
