import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import type { TelaDoSite } from "../../../site/globais.ts";
import { Botao, Nota, Vazio } from "../Pecas.tsx";
import { janela, type CicluzAcessos, type ContextoAcessos } from "../site.ts";
import { Janela, type Loja } from "./Janela.tsx";
import { Lista } from "./Lista.tsx";
import {
  dobrar,
  excecoesComLiberacoes,
  LIBERACOES,
  liberacaoMudou,
  montarPedido,
  type CargoAcesso,
  type Conta,
  type Filtro,
  type PostoConta,
} from "./regras.ts";

// Configurações → Usuários → Pessoas com Acesso (DP/Acessos, 22/12/2026; antes dist/acessos/usuarios.js, removido nesta migração). Um
// lugar só para criar e editar contas: pessoa ou posto do caixa (PDV × turno), papel, cargos de acesso e se a conta entra ou não. Senha
// de outra pessoa fica em Configurações → Senhas (um caminho só para cada ato). As contas moram no servidor (/api/usuarios); a tela só
// mostra e manda. Ilha React dentro do site: a moldura e a janela são as de dist/acessos/modulo.js (criarTela e dialogoApi), lidas na
// hora de abrir (o modulo.js carrega depois deste bundle e chama window.CicluzAcessosPessoas.abrir ao tocar no cartão).

const ICONE_NOVO = "M12 5v14M5 12h14";

export function montarPessoasComAcesso() {
  let tela: TelaDoSite | null = null;
  let raiz: Root | null = null;
  let botaoNovo: HTMLButtonElement | null = null;
  let ctx: ContextoAcessos | null = null;
  let contas: Conta[] = [];
  let cargos: CargoAcesso[] = [];
  let filtro: Filtro = "todas";
  let busca = "";
  let geracao = 0;

  const A = () => janela().CicluzAcessos!;

  async function abrir() {
    const AC = janela().CicluzAcessos;
    if (!AC) return;
    if (!tela) {
      tela = AC.criarTela({ id: "acessos-usuarios-view", titulo: "Pessoas com Acesso", tela: "usuarios" });
      botaoNovo =
        janela().CicluzComprasUI?.atalho(tela, "Novo usuário", ICONE_NOVO, () => editar(null), { criar: true }) ?? null;
      raiz = createRoot(tela.body);
    }
    tela.ativar();
    if (!tela.body.childElementCount) flushSync(() => raiz!.render(<Nota>Carregando…</Nota>));
    try {
      ctx = await AC.contexto();
      if (!ctx.perfil.tem("usuarios_visualizar") && !ctx.perfil.tem("usuarios_gerenciar")) {
        if (botaoNovo) botaoNovo.hidden = true;
        return aviso(
          "Sem acesso a esta tela",
          'Peça a quem cuida das permissões o acesso "Ver as pessoas com acesso".',
        );
      }
      const [u, c] = await Promise.all([
        AC.api<{ usuarios: Conta[] }>("/usuarios"),
        AC.api<{ cargos: CargoAcesso[] }>("/cargos-acesso"),
      ]);
      contas = u.usuarios;
      cargos = c.cargos;
      if (botaoNovo) botaoNovo.hidden = !ctx.perfil.tem("usuarios_gerenciar");
      desenhar(true);
    } catch (erro) {
      aviso("Não deu para carregar", AC.mensagemErro(erro), true);
    }
  }

  /** Bloco de "sem acesso" ou "sem conexão" no corpo da tela (CicluzAcessos.aviso). */
  function aviso(titulo: string, texto: string, tentar = false) {
    geracao += 1;
    flushSync(() =>
      raiz!.render(
        <Vazio key={geracao} titulo={titulo} texto={texto}>
          {tentar ? <Botao texto="Tentar de novo" aoTocar={() => void abrir()} /> : null}
        </Vazio>,
      ),
    );
  }

  /** A tela inteira de novo a cada abertura (nova = nós novos, como a antiga refazia a barra e a lista); filtro e busca só redesenham. */
  function desenhar(nova = false) {
    if (!ctx || !raiz) return;
    if (nova) geracao += 1;
    const pc = ctx.catalogo.postos;
    flushSync(() =>
      raiz!.render(
        <Lista
          key={geracao}
          dados={{
            contas,
            turnos: pc.turnos,
            pdvs: pc.pdvs,
            usuarioId: ctx!.perfil.usuarioId,
            podeEditar: ctx!.perfil.tem("usuarios_gerenciar"),
          }}
          filtro={filtro}
          busca={busca}
          aoFiltrar={(f) => {
            filtro = f;
            desenhar();
          }}
          aoBuscar={(t) => {
            busca = t;
            desenhar();
          }}
          editar={editar}
        />,
      ),
    );
  }

  /** Manda ao servidor os colaboradores (só nome, cargo, áreas e situação) e as configurações do Acesso por Tela. */
  function enviarAcessos(AC: CicluzAcessos) {
    const H = janela().CicluzHierarquia;
    if (!H || !H.paraServidor) return Promise.resolve();
    return AC.api("/acessos-por-tela/sincronizar", { metodo: "PUT", corpo: H.paraServidor() });
  }

  function editar(u: Conta | null, postoInicial?: PostoConta) {
    const AC = A();
    if (!ctx) return;
    const contexto = ctx;
    const perfil = contexto.perfil;
    const admin = perfil.papel === "administrador";
    if (u && u.papel === "administrador" && !admin)
      return janela().CicluzComprasUI?.avisar("Só o administrador altera um administrador.");
    const eu = !!u && u.id === perfil.usuarioId;
    const turnos = contexto.catalogo.postos.turnos;
    const pdvs = contexto.catalogo.postos.pdvs;
    const loja: Loja = {
      v: {
        tipo: (u ? u.posto : postoInicial) ? "posto" : "pessoa",
        posto:
          u && u.posto ? { ...u.posto } : postoInicial ? { ...postoInicial } : { pdv: pdvs[0]!, turno: turnos[0]!.id },
        papel: u ? u.papel : "usuario",
        ativo: u ? u.ativo : true,
        colaboradorId: u && u.colaboradorId ? u.colaboradorId : "",
        cargos: new Set(u ? u.cargos.map((c) => c.id) : []),
      },
      ajustes: { carregado: false, escolhas: {}, excecoes: {} },
      nome: null,
      email: null,
      senha: null,
    };
    if (!u && postoInicial) {
      const caixa = cargos.find((c) => c.ativo && dobrar(c.nome) === "caixa");
      if (caixa) loja.v.cargos.add(caixa.id);
    }
    // Liberações que este autor pode dar nesta conta (nunca na própria).
    const libs = u && !eu ? LIBERACOES.filter((lib) => lib.pode(perfil)) : [];
    const gente = (janela().CicluzHierarquia?.pessoas() ?? []).filter(
      (pessoa) => pessoa.active !== false || pessoa.id === loja.v.colaboradorId,
    );
    let raizDaJanela: Root | null = null;
    const senhaMinima = AC.senhaMinima(contexto);
    AC.dialogoApi<Loja>({
      titulo: u ? "Editar " + u.nome : "Cadastro usuário",
      subtitulo: u ? u.email : "A conta entra no sistema com o e-mail e a senha inicial.",
      rotuloSalvar: u ? "Salvar alterações" : "Criar conta",
      montar: (form) => {
        const grade = document.createElement("div");
        grade.className = "acessos-form";
        form.append(grade);
        raizDaJanela = createRoot(grade);
        flushSync(() =>
          raizDaJanela!.render(
            <Janela
              conta={u}
              eu={eu}
              admin={admin}
              loja={loja}
              contas={contas}
              cargos={cargos}
              turnos={turnos}
              pdvs={pdvs}
              gente={gente}
              libs={libs}
              senhaMinima={senhaMinima}
              lerAjustes={() => AC.api("/usuarios/" + encodeURIComponent(u!.id) + "/acessos")}
              mensagemErro={AC.mensagemErro}
            />,
          ),
        );
        return loja;
      },
      enviar: (l) => {
        const v = l.v;
        const r = montarPedido({
          conta: u,
          v,
          nome: l.nome?.value ?? "",
          email: l.email?.value ?? "",
          senha: l.senha?.value ?? "",
          senhaMinima,
          contas,
          turnos,
        });
        if ("erro" in r) {
          if (r.foco === "email") l.email?.focus();
          if (r.foco === "senha") l.senha?.focus();
          return r.erro;
        }
        const gravar = (chamada: () => Promise<unknown>) =>
          r.sincronizar ? enviarAcessos(AC).then(chamada) : chamada();
        if ("criar" in r) return gravar(() => AC.api("/usuarios", { metodo: "POST", corpo: r.criar }));
        const conta = u!;
        // As liberações gravam antes do resto: se o servidor recusar, nada da conta muda.
        const mudouLiberacao =
          v.papel !== "administrador" && v.tipo !== "posto" && liberacaoMudou(libs, l.ajustes, v.cargos, cargos);
        const gravarLiberacoes = () =>
          mudouLiberacao
            ? AC.api("/usuarios/" + encodeURIComponent(conta.id) + "/acessos", {
                metodo: "PUT",
                corpo: { excecoes: excecoesComLiberacoes(libs, l.ajustes, v.cargos, cargos) },
              })
            : Promise.resolve();
        if (!Object.keys(r.mudou).length)
          return mudouLiberacao ? gravarLiberacoes().then(() => ({ nome: conta.nome })) : Promise.resolve(null);
        return gravarLiberacoes().then(() =>
          gravar(() => AC.api("/usuarios/" + encodeURIComponent(conta.id), { metodo: "PATCH", corpo: r.mudou })),
        );
      },
      aoSalvar: (salvo) => {
        const s = salvo as { nome?: string } | null;
        if (s)
          janela().CicluzComprasUI?.avisar(
            u ? "Conta de " + s.nome + " atualizada." : s.nome + " já pode entrar no sistema.",
          );
        void abrir();
      },
      aoFechar: () => raizDaJanela?.unmount(),
    });
  }

  janela().CicluzAcessosPessoas = { abrir: () => void abrir() };
}
