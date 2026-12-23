// Tela de entrada: login, importação inicial (administrador) e preparo dos dados do aparelho antes de abrir o sistema. Era dist/entrar.js.
// A ordem da preparação é fixa e não pula etapa (pré-mortem R2):
//   1) envia as alterações pendentes deste aparelho;
//   2) guarda no servidor, como cópia, o que o aparelho tinha de diferente (primeira vez apenas);
//   3) só então troca os dados do aparelho pelos do servidor.
// Qualquer falha para tudo antes de mexer nos dados do aparelho.
import * as S from "../sessao/sincronizacao.ts";
import {
  basesGravaveis,
  chavesDaSessao,
  dadosDoAparelho,
  enviarFila,
  tamanhoLegivel,
  trocarDadosDoAparelho,
  type Chaves,
  type Item,
  type Sessao,
} from "./fila.ts";

type Botao = [rotulo: string, acao: () => void];
type Botoes = { principal?: Botao; secundaria?: Botao };

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function ligarEntrada() {
  const params = new URLSearchParams(location.search);
  const voltar = S.caminhoSeguro(params.get("voltar"));
  const form = el<HTMLFormElement>("form-entrar");
  const email = el<HTMLInputElement>("email");
  const senha = el<HTMLInputElement>("senha");
  const olho = el<HTMLButtonElement>("mostrar-senha");
  const titulo = el("entrada-titulo");
  const caminho = el("entrada-caminho");
  const painel = el("painel-estado");
  const estadoTexto = el("estado-texto");
  const estadoDetalhe = el("estado-detalhe");
  const mensagem = el("mensagem");
  const anuncio = el("anuncio");
  const erroEmail = el("erro-email");
  const erroSenha = el("erro-senha");
  const principal = el<HTMLButtonElement>("acao-principal");
  const secundaria = el<HTMLButtonElement>("acao-secundaria");
  const tituloPagina = document.title;

  let acaoPrincipal: (() => void) | null = null;
  let acaoSecundaria: (() => void) | null = null;
  let enviando = false;

  const avisar = (texto: string) => {
    mensagem.textContent = texto;
  };

  function marcarCampo(campo: HTMLInputElement, erro: HTMLElement, texto: string) {
    campo.setAttribute("aria-invalid", String(Boolean(texto)));
    erro.textContent = texto;
  }

  function liberarPrincipal(rotulo?: string) {
    enviando = false;
    principal.removeAttribute("aria-disabled");
    if (rotulo) principal.textContent = rotulo;
  }

  function mostrarFormulario() {
    document.title = tituloPagina;
    titulo.textContent = "Entrar";
    caminho.textContent = "CICLUZ · Gestão de Padaria";
    form.hidden = false;
    painel.hidden = true;
    principal.hidden = false;
    liberarPrincipal("Entrar");
    principal.setAttribute("form", "form-entrar");
    secundaria.hidden = true;
    acaoPrincipal = null;
    email.focus();
  }

  /** Estado no lugar do formulário. */
  function mostrarEstado(tituloTexto: string, texto: string, detalhe: string, botoes: Botoes = {}, carregando = false) {
    titulo.textContent = tituloTexto;
    form.hidden = true;
    painel.hidden = false;
    estadoTexto.textContent = texto;
    estadoDetalhe.textContent = detalhe;
    if (carregando) estadoTexto.setAttribute("data-carregando", "");
    else estadoTexto.removeAttribute("data-carregando");
    principal.removeAttribute("form");
    principal.hidden = !botoes.principal;
    liberarPrincipal();
    if (botoes.principal) [principal.textContent, acaoPrincipal] = botoes.principal;
    secundaria.hidden = !botoes.secundaria;
    if (botoes.secundaria) [secundaria.textContent, acaoSecundaria] = botoes.secundaria;
    // O painel troca o formulário: anuncia o estado novo e leva o foco ao título.
    avisar("");
    document.title = tituloTexto + " · CICLUZ";
    anuncio.textContent = tituloTexto + ". " + texto + (detalhe ? " " + detalhe : "");
    titulo.focus();
  }

  const carregando = (texto: string) => mostrarEstado("Preparando", texto, "", {}, true);

  principal.addEventListener("click", (evento) => {
    if (!acaoPrincipal) return;
    evento.preventDefault();
    acaoPrincipal();
  });
  secundaria.addEventListener("click", () => acaoSecundaria?.());
  olho.addEventListener("click", () => {
    const mostrar = senha.type === "password";
    senha.type = mostrar ? "text" : "password";
    olho.setAttribute("aria-pressed", String(mostrar));
  });

  form.addEventListener("submit", (evento) => {
    evento.preventDefault();
    void entrar();
  });

  async function entrar() {
    if (enviando) return;
    avisar("");
    marcarCampo(email, erroEmail, email.value.trim() ? "" : "Informe o e-mail.");
    marcarCampo(senha, erroSenha, senha.value ? "" : "Informe a senha.");
    const faltando = !email.value.trim() ? email : !senha.value ? senha : null;
    if (faltando) {
      faltando.focus();
      return;
    }
    enviando = true;
    principal.setAttribute("aria-disabled", "true");
    principal.textContent = "Entrando…";
    anuncio.textContent = "Entrando…";
    try {
      await S.api("/auth/sign-in/email", {
        metodo: "POST",
        corpo: {
          email: email.value.trim(),
          password: senha.value,
          rememberMe: true,
        },
      });
      senha.value = "";
      await prosseguir();
    } catch (e) {
      const erro = e as S.ErroApi;
      liberarPrincipal("Entrar");
      if (erro.status === 401) {
        email.setAttribute("aria-invalid", "true");
        senha.setAttribute("aria-invalid", "true");
        avisar("E-mail ou senha incorretos.");
      } else if (erro.status === 429) avisar("Muitas tentativas. Aguarde um minuto e tente de novo.");
      else avisar(erro.message);
      senha.focus();
    }
  }

  // Os botões "Sair" desta tela usam a mesma saída única do sistema.
  const sair = () => void sairCompleto();

  async function prosseguir(): Promise<void> {
    carregando("Conferindo o acesso…");
    let sessao: Sessao;
    try {
      sessao = await S.api<Sessao>("/sessao");
    } catch (e) {
      const erro = e as S.ErroApi;
      if (erro.status === 401) return mostrarFormulario();
      if (erro.status === 403)
        return mostrarEstado("Acesso desativado", erro.message, "", {
          principal: ["Voltar", sair],
        });
      return mostrarEstado("Sem conexão", erro.message, "Seus dados continuam neste aparelho.", {
        principal: ["Tentar de novo", () => void prosseguir()],
      });
    }
    const { perfil } = sessao;
    const chaves = chavesDaSessao(sessao);
    caminho.textContent = perfil.nome + " · " + perfil.empresa.nome;

    // Alterações não enviadas de OUTRA conta: não manda com o cookie desta (pré-mortem R8).
    const pend = S.pendentes();
    if (pend && pend.usuarioId !== perfil.usuarioId)
      return mostrarEstado(
        "Alterações de outra conta",
        "Este aparelho tem alterações de outra conta que ainda não foram enviadas.",
        "Entre com aquela conta para enviá-las antes de usar outra.",
        { principal: ["Entrar com outra conta", sair] },
      );
    if (!perfil.empresa.dadosImportados) return importacaoPendente(perfil, chaves);
    return sincronizar(perfil, chaves);
  }

  function importacaoPendente(perfil: S.Perfil, chaves: Chaves) {
    if (perfil.papel !== "administrador")
      return mostrarEstado(
        "Aguardando importação",
        "Os dados de " + perfil.empresa.nome + " ainda não foram enviados ao servidor.",
        "O administrador precisa entrar uma vez, no aparelho que tem os dados certos, e fazer a importação.",
        { principal: ["Sair", sair] },
      );
    const dono = S.ler<S.Dono>(localStorage, S.META.dono);
    if (dono && dono.empresaId !== perfil.empresa.id)
      return mostrarEstado(
        "Dados de outra empresa",
        "Os dados guardados neste aparelho são de outra empresa e não podem ser importados para " +
          perfil.empresa.nome +
          ".",
        "Faça a importação no aparelho que tem os dados desta empresa.",
        { principal: ["Sair", sair] },
      );
    const itens = dadosDoAparelho(chaves.sincronizadas);
    const bytes = itens.reduce((soma, item) => soma + new Blob([item.valor]).size, 0);
    const texto = itens.length
      ? `Este aparelho tem ${itens.length} conjuntos de dados (${tamanhoLegivel(bytes)}): cadastros financeiros, contas, cargos, áreas e setores e organograma.`
      : "Este aparelho não tem dados salvos. O sistema começará com os dados padrão.";
    mostrarEstado(
      "Importação inicial",
      texto,
      "Faça isto só no aparelho com os dados certos (o iPad em uso). Depois da importação, todos os aparelhos passam a usar o que estiver no servidor. Isto acontece uma vez só.",
      {
        principal: [itens.length ? "Enviar dados" : "Começar do zero", () => void importar(perfil, chaves, itens)],
        secundaria: ["Sair", sair],
      },
    );
  }

  async function importar(perfil: S.Perfil, chaves: Chaves, itens: Item[]): Promise<void> {
    carregando("Enviando os dados deste aparelho…");
    try {
      await S.api("/documentos/importacao", {
        metodo: "POST",
        corpo: { itens },
      });
    } catch (e) {
      const erro = e as S.ErroApi;
      if (erro.codigo === "IMPORT_ALREADY_DONE") return prosseguir();
      return mostrarEstado("Importação não concluída", erro.message, "Nada foi alterado neste aparelho.", {
        principal: ["Tentar de novo", () => void importar(perfil, chaves, itens)],
        secundaria: ["Sair", sair],
      });
    }
    perfil.empresa.dadosImportados = true;
    return sincronizar(perfil, chaves);
  }

  async function sincronizar(perfil: S.Perfil, chaves: Chaves): Promise<void> {
    const repetir = () => void sincronizar(perfil, chaves);
    const falha = (e: unknown) => {
      const erro = e as S.ErroApi;
      if (erro.status === 401) return mostrarFormulario();
      mostrarEstado("Não foi possível abrir", erro.message, "Nada foi alterado nos dados deste aparelho.", {
        principal: ["Tentar de novo", repetir],
        secundaria: ["Sair", sair],
      });
    };

    // 1) Pendentes desta conta.
    const pend = S.pendentes();
    if (pend) {
      carregando("Enviando alterações guardadas neste aparelho…");
      try {
        await enviarFila(basesGravaveis(pend, chaves));
      } catch (erro) {
        return falha(erro);
      }
      S.salvarPendentes(null);
    }

    carregando("Buscando os dados de " + perfil.empresa.nome + "…");
    let documentos: S.Documento[];
    try {
      ({ documentos } = await S.api<{ documentos: S.Documento[] }>("/documentos"));
    } catch (erro) {
      return falha(erro);
    }
    const doServidor = new Map(documentos.map((doc) => [doc.chave, doc]));

    // 2) Primeira vez neste aparelho: o que ele tinha de diferente vai para o histórico antes.
    const dono = S.ler<S.Dono>(localStorage, S.META.dono);
    if (!dono) {
      const copias = dadosDoAparelho(chaves.sincronizadas).filter(
        (item) => doServidor.get(item.chave)?.valor !== item.valor,
      );
      if (copias.length) {
        try {
          await S.api("/documentos/copias", {
            metodo: "POST",
            corpo: { itens: copias },
          });
        } catch (erro) {
          return falha(erro);
        }
      }
    }

    // 3) Troca os dados do aparelho pelos do servidor.
    const adotar = trocarDadosDoAparelho(chaves, doServidor, Boolean(dono && dono.empresaId === perfil.empresa.id));
    if (!adotar)
      return mostrarEstado(
        "Aparelho sem espaço",
        "O navegador deste aparelho não tem espaço para os dados da empresa.",
        "Nada foi alterado. Libere espaço no navegador e tente de novo.",
        { principal: ["Tentar de novo", repetir] },
      );

    S.gravar(localStorage, S.META.dono, {
      usuarioId: perfil.usuarioId,
      empresaId: perfil.empresa.id,
      nome: perfil.nome,
    });
    const abaId = Date.now().toString(36) + Math.random().toString(36).slice(2);
    S.gravar(sessionStorage, S.META.aba, {
      id: abaId,
      perfil,
      // O porteiro só envia o que a pessoa pode gravar; as que ela só lê ficam como vieram do servidor.
      chaves: chaves.sincronizadas.filter((chave) => !chaves.somenteLeitura.includes(chave)),
      versoes: Object.fromEntries(documentos.map((doc) => [doc.chave, doc.versao])),
    });
    // As chaves adotadas entram na fila desta aba com versão base 0 ("o servidor não tem"): o porteiro das telas envia ao abrir. Se outro
    // aparelho enviar antes, o servidor guarda esta no histórico.
    if (adotar.length) {
      const fila: S.Pendentes = S.pendentes() || {
        usuarioId: perfil.usuarioId,
        empresaId: perfil.empresa.id,
        itens: {},
      };
      for (const chave of adotar) fila.itens[chave] = { versaoBase: 0, aba: abaId };
      S.salvarPendentes(fila);
    }
    location.replace(voltar);
  }

  async function encerrarSessao() {
    try {
      await S.api("/auth/sign-out", { metodo: "POST", corpo: {} });
    } catch {
      /* já sem sessão */
    }
  }

  // Saída única do sistema (botão Sair do site e do app). Ordem: envia a fila do aparelho; só com ela vazia encerra a sessão e apaga deste
  // aparelho os dados de negócio da empresa.
  async function sairCompleto(): Promise<void> {
    carregando("Saindo…");
    let sessao: Sessao | null = null;
    try {
      sessao = await S.api<Sessao>("/sessao");
    } catch (e) {
      const erro = e as S.ErroApi;
      if (erro.status !== 401)
        return mostrarEstado("Não foi possível sair", erro.message, "Seus dados continuam neste aparelho.", {
          principal: ["Tentar de novo", sair],
        });
    }
    const chaves = sessao && chavesDaSessao(sessao);
    const pend = S.pendentes();
    // Fila de OUTRA conta neste aparelho: não manda com o cookie desta e não apaga nada dela.
    if (pend && sessao && pend.usuarioId !== sessao.perfil.usuarioId) {
      await encerrarSessao();
      history.replaceState(null, "", "entrar.html");
      mostrarFormulario();
      return avisar("Este aparelho tem alterações de outra conta. Entre com aquela conta para enviá-las.");
    }
    if (chaves && pend) {
      try {
        await enviarFila(basesGravaveis(pend, chaves));
      } catch (e) {
        return mostrarEstado(
          "Alterações ainda não enviadas",
          "Não foi possível enviar ao servidor as alterações deste aparelho (" + (e as S.ErroApi).message + ").",
          "Confira a conexão e tente sair de novo. Nada foi apagado.",
          { principal: ["Tentar de novo", sair] },
        );
      }
      S.salvarPendentes(null);
    } else if (pend) {
      // Sem sessão não há como enviar: não apaga nada e pede para entrar de novo.
      mostrarFormulario();
      return avisar("Há alterações deste aparelho ainda não enviadas. Entre para enviá-las.");
    }
    await encerrarSessao();
    for (const chave of [...(chaves?.sincronizadas ?? []), ...(chaves?.bloqueadas ?? [])])
      S.remover(localStorage, chave);
    // Cópia da Agenda para ver sem internet: é de uma pessoa só e o iPad pode ser compartilhado.
    S.remover(localStorage, "cicluz-agenda-cache-v1");
    S.remover(localStorage, S.META.dono);
    S.remover(sessionStorage, S.META.aba);
    history.replaceState(null, "", "entrar.html");
    mostrarFormulario();
    anuncio.textContent = "Você saiu do sistema.";
  }

  if (params.get("sair") === "1") void sairCompleto();
  else void prosseguir();
}
