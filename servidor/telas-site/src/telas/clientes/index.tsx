import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { avisosCliente, nomeCliente } from "@cicluz/shared/clientes-regras.ts";
import { Cadastro, formatos, type Controle, type Opcoes } from "./Cadastro.tsx";
import { carregarDoServidor, clientes, clientesDoAparelho, doServidor, esquecer, noServidor } from "./dados.ts";
import { Lista, type AcoesDaLista } from "./Lista.tsx";
import { Blocos, Vazio } from "./pecas.tsx";
import { comOcultos, MODELOS_LINK, rotuloModalidade, secoesCliente, type Cliente, type Modelo } from "./regras.ts";
import { criar, editar as editarNoServidor, obter, type ErroClientes } from "./servidor.ts";
import { cores, nomeDeEntradas, voltarAosCadastros, w, type UI } from "./site.ts";

/*
 * VND - Clientes (Entradas › Vendas › Cadastros Geral; P-71). Antes: dist/compras/clientes.js, removido nesta migração (14/12/2026).
 * Publica window.CicluzComprasClientes ao carregar o bundle: compras/modulo.js chama abrir() e convite-link.js chama abrirExterno(modelo)
 * e lê MODELOS_LINK. A tela nasce na primeira abertura, na moldura de dist/compras/ui.js (criarTela), com o corpo em React.
 * Com login, os clientes moram no servidor (dados.ts, pela ponte servidor.ts): a regra dos dados pessoais está no servidor e em
 * @cicluz/shared; sem a permissão, eles vêm ocultos e a tela mostra "Oculto". Sem login (revisão local), no documento, como antes.
 */

type Janela = Window & {
  CicluzComprasClientes?: { abrir(): void; MODELOS_LINK: typeof MODELOS_LINK; abrirExterno(modelo: Modelo): void };
};
const ui = (): UI | undefined => w().CicluzComprasUI;
const mensagem = (e: unknown) =>
  (e as ErroClientes | null)?.mensagem || "O servidor não respondeu como esperado. Nada foi gravado.";

export function montarClientes() {
  let tela: ReturnType<UI["criarTela"]> | null = null;
  let raiz: Root | null = null;
  let caixa: HTMLElement | null = null;
  let busca = "";
  let geracao = 0;

  const acoes: AcoesDaLista = {
    novo: () => editarCliente(null),
    visualizar: (c) => visualizar(c),
    editar: (c) => editarCliente(c),
    alternar: (c) => alternarSituacao(c),
    previa: (modelo) => editarCliente(null, { modelo, previa: true }),
  };

  function abrir() {
    const U = ui();
    if (!U) return;
    if (!tela) {
      tela = U.criarTela({
        id: "vnd-clientes",
        titulo: "VND - Clientes",
        caminho: nomeDeEntradas() + " / Cadastros Geral / VND - Clientes",
        icone: "cadastro",
        voltar: voltarAosCadastros,
        ...cores(),
      });
      U.atalho(tela, "Novo cliente", "M12 5v14M5 12h14", () => editarCliente(null), { criar: true });
      // Mesmo cabeçalho do cadastro, só o principal (Rodrigo, 11/12/2026); liga também o padrão de referência.
      U.topoDoCartao(tela.view);
      raiz = createRoot(tela.body);
    }
    tela.ativar();
    // Com login, relê do servidor a cada abertura.
    esquecer();
    desenhar();
  }

  /** Desenha a lista de novo (como o render() da antiga: a seção inteira é refeita) com a caixa da busca na frente. */
  function desenhar() {
    const U = ui();
    if (!tela || !raiz || !U) return;
    const t = tela;
    if (noServidor() && !doServidor.lista) {
      if (!doServidor.carregando && !doServidor.erro) void carregarDoServidor(desenhar);
      // Sem a lista do servidor, nada de lista vazia (alguém cadastraria de novo): o aviso, sem a busca.
      caixa?.remove();
      caixa = null;
      geracao += 1;
      flushSync(() =>
        raiz!.render(
          <Vazio
            key={geracao}
            titulo={doServidor.erro || "Carregando os clientes…"}
            texto={doServidor.erro ? "Nada foi gravado. Confira a internet e abra a tela de novo." : ""}
          />,
        ),
      );
      return;
    }
    const nova = U.buscaRodape(t, "Buscar cliente", (valor) => {
      busca = valor;
      if (t.view.classList.contains("show")) desenhar();
    });
    const avisoAparelho =
      noServidor() && doServidor.soNoAparelho
        ? doServidor.soNoAparelho +
          " cliente(s) cadastrado(s) só neste aparelho ainda não foram para o servidor: peça ao administrador para abrir esta tela. "
        : "";
    geracao += 1;
    flushSync(() =>
      raiz!.render(
        <Lista key={geracao} todos={clientes()} busca={busca} avisoAparelho={avisoAparelho} acoes={acoes} />,
      ),
    );
    if (caixa && caixa !== nova) caixa.remove();
    caixa = nova;
    if (t.body.firstChild !== nova) t.body.prepend(nova);
  }

  /* ---------- Visualização e situação ---------- */
  function visualizar(c: Cliente) {
    const U = ui();
    if (!U) return;
    if (c.doServidor === true) {
      obter(c.id!).then(
        (r) => visualizar(comOcultos(r.cliente as Cliente, r.ocultos)),
        (e) => U.avisar(mensagem(e)),
      );
      return;
    }
    let raizDaJanela: Root | null = null;
    U.dialogo({
      titulo: "Cliente — " + nomeCliente(c),
      ...cores(),
      largo: true,
      montar: (form) => {
        raizDaJanela = createRoot(form);
        flushSync(() =>
          raizDaJanela!.render(
            <>
              <p className="profiles-note compras-largo">
                {rotuloModalidade(c) + (c.situacao === "inativo" ? " · Inativo" : "")}
              </p>
              <Blocos secoes={secoesCliente(c, formatos())} />
            </>,
          ),
        );
        return null;
      },
      aoFechar: () => raizDaJanela?.unmount(),
    });
  }

  function alternarSituacao(c: Cliente) {
    const U = ui();
    if (!U) return;
    const nova = c.situacao === "inativo" ? "ativo" : "inativo";
    // No servidor: relê o cadastro e grava só a situação (sem os dados pessoais: o servidor mantém os guardados).
    const run =
      c.doServidor === true
        ? () =>
            obter(c.id!)
              .then((r) => editarNoServidor(c.id!, r.versao, { ...r.cliente, situacao: nova }))
              .then(
                () => {
                  esquecer();
                  desenhar();
                  return undefined;
                },
                (e) => mensagem(e),
              )
        : () => {
            const S = w().CicluzComprasDados!;
            const ok = S.transacao((d) => {
              const x = (d.clientes as Cliente[]).find((y) => y.id === c.id)!;
              x.situacao = nova;
              x["atualizadoEm"] = S.agoraIso();
            });
            if (ok) desenhar();
            return ok ? undefined : "Não foi possível salvar neste navegador.";
          };
    if (c.situacao === "inativo") void run();
    else
      U.confirmar(
        "Desativar cliente",
        '"' + nomeCliente(c) + '" fica inativo, mas continua cadastrado: nada é apagado.',
        "Desativar",
        run,
        cores(),
      );
  }

  /* ---------- Cadastro ---------- */
  function editarCliente(c: Cliente | null, opcoes: Opcoes = {}) {
    const U = ui();
    if (!U) return;
    const sv = !opcoes.previa && !opcoes.externo && noServidor();
    if (sv) {
      if (!doServidor.podeCadastrar)
        return U.avisar("Você não pode cadastrar nem alterar clientes. Peça a permissão ao administrador.");
      // Da lista vem só o resumo: abre o cadastro inteiro do servidor. Sem a permissão dos dados pessoais, não edita (não os vê).
      if (c && c.doServidor === true) {
        if (!doServidor.podeVer)
          return U.avisar(
            "Para editar um cliente já gravado, peça ao administrador o acesso aos dados pessoais dos clientes. Ativar e desativar continuam liberados.",
          );
        obter(c.id!).then(
          (r) => editarCliente({ ...(r.cliente as Cliente), versao: r.versao }, opcoes),
          (e) => U.avisar(mensagem(e)),
        );
        return;
      }
    }
    // Cadastro enviado pelo link de teste (opcoes.externo): o modelo vem do link e a pessoa não escolhe nada acima do formulário.
    let enviado = false;
    const controle: { atual: Controle | null } = { atual: null };
    let raizDaJanela: Root | null = null;
    U.dialogo({
      titulo: opcoes.previa
        ? "Prévia — Novo cliente"
        : opcoes.externo
          ? "Cadastro de cliente"
          : c
            ? "Editar cliente"
            : "Novo cliente",
      ...cores(),
      largo: true,
      classe: "compras-form-padrao",
      rotuloSalvar: "Salvar Cliente",
      montar: (form, dlg) => {
        // Nome dentro do quadro (Rodrigo, 10/12/2026): vazio e sem foco, o nome fica à esquerda; com informação, encolhe para cima.
        const pintarRotulos = U.rotuloNoCampo(form);
        raizDaJanela = createRoot(form);
        flushSync(() =>
          raizDaJanela!.render(
            <Cadastro c={c} opcoes={opcoes} form={form} dlg={dlg} controle={controle} pintarRotulos={pintarRotulos} />,
          ),
        );
        return null;
      },
      salvar: () => {
        const ctx = controle.atual!;
        if (opcoes.previa) return "Isto é só uma prévia do formulário: nada é salvo.";
        if (ctx.datas().some((d) => !d.checkValidity())) return "Confira as datas: use DD/MM/AA.";
        const dados = ctx.ler();
        const faltas = ctx.conferir();
        const k = faltas.findIndex(Boolean);
        if (k >= 0) {
          ctx.ir(k);
          return faltas[k];
        }
        const S = w().CicluzComprasDados!;
        const agora = S.agoraIso();
        if (sv) {
          const pedido = c
            ? editarNoServidor(c.id!, c.versao!, { ...dados, id: c.id })
            : criar({ id: S.novoId("cl"), situacao: "ativo", ...dados, criadoEm: agora, atualizadoEm: agora });
          return pedido.then(
            (r) => {
              esquecer();
              desenhar();
              U.avisar("Cliente salvo." + (r.avisos && r.avisos.length ? " " + r.avisos.join(" ") : ""));
              return undefined;
            },
            (e) => mensagem(e),
          );
        }
        // Sem login: o documento, como sempre. Nome e WhatsApp repetidos só avisam (P-71, 9), a mesma regra do servidor.
        const id = c ? c.id : S.novoId("cl");
        const avisos = avisosCliente({ ...dados, id }, { clientes: clientesDoAparelho() });
        const ok = S.transacao((d) => {
          if (!Array.isArray(d.clientes)) d.clientes = [];
          const lista = d.clientes as Cliente[];
          if (c) {
            const x = lista.find((y) => y.id === c.id);
            if (!x) throw new Error("cliente");
            if (x.cadastro !== dados.cadastro || x.tipoPessoa !== dados.tipoPessoa)
              x["historico"] = [
                ...((x["historico"] as unknown[]) || []),
                {
                  em: agora,
                  de: (x.tipoPessoa || "") + "/" + (x.cadastro || ""),
                  para: dados.tipoPessoa + "/" + dados.cadastro,
                },
              ];
            Object.assign(x, dados, { atualizadoEm: agora });
          } else
            lista.push({
              id,
              situacao: "ativo",
              ...dados,
              ...(opcoes.externo ? { situacao: "inativo", statusCadastro: "recebido", origem: "link-teste" } : {}),
              criadoEm: agora,
              atualizadoEm: agora,
            });
        });
        if (!ok) return "Não foi possível salvar neste navegador.";
        desenhar();
        if (opcoes.externo) {
          enviado = true;
          w().CicluzConviteLink!.confirmarRecebimento(cores());
          return undefined;
        }
        U.avisar("Cliente salvo." + (avisos.length ? " " + avisos.join(" ") : ""));
        return undefined;
      },
      aoFechar: () => {
        raizDaJanela?.unmount();
        if (opcoes.externo && !enviado) w().CicluzConviteLink!.sairModoExterno();
      },
    });
  }

  (window as Janela).CicluzComprasClientes = {
    abrir,
    MODELOS_LINK,
    // Link de cadastro de teste: o modelo vem do link (convite-link.js).
    abrirExterno: (modelo) => editarCliente(null, { modelo, externo: true }),
  };
}

export { clientes };
