// Porteiro das telas do CICLUZ. Carregado no <head> do index.html, ANTES de qualquer script das telas. Era dist/cicluz-sessao.js.
// - Aba sem dados preparados: para a página e vai para a tela de entrada.
// - Aba preparada: cada gravação de dado de negócio no localStorage entra na fila e sobe ao servidor num lote só (tudo ou nada), com a versão
//   base DESTA aba.
// - 409: outro aparelho gravou antes. O servidor guardou o que foi mandado; a aba para de enviar e pede para atualizar.
//   401: sessão vencida; as alterações ficam no aparelho até entrar de novo.
import { criarRegioes, esconderAviso, mostrarAviso } from "./avisos.ts";
import * as S from "./sincronizacao.ts";

const ESPERA_SEM_REDE = [5000, 15000, 60000];

/** A conta de POSTO da sessão, num lugar só (menu e Caixa leem daqui). Administrador nunca é tratado como posto: se a conta dele tiver posto
 *  gravado, o menu inteiro some e ele fica sem acesso às Configurações para desfazer (30/11/2026: um administrador viu só "Entradas"). */
export function postoDaConta(perfil: S.Perfil) {
  if (perfil.papel === "administrador") return null;
  return perfil.posto && perfil.posto.pdv && perfil.posto.turno ? perfil.posto : null;
}

/** Liga o porteiro. Devolve false quando a aba não está preparada (e já mandou para a entrada). */
export function ligarPorteiro(): boolean {
  const lida = S.ler<S.Aba>(sessionStorage, S.META.aba);
  if (!lida || !lida.perfil || !Array.isArray(lida.chaves)) {
    // Parar ANTES de navegar: depois do replace, o stop cancelaria a própria navegação.
    window.stop();
    S.irParaEntrada();
    return false;
  }
  const aba = lida;
  const chaves = new Set(aba.chaves);
  const versoes = aba.versoes || {};
  const edicoes: Record<string, number> = {};
  let envio: Promise<void> | null = null;
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  let tentativa = 0;
  let suspensa = false;

  function salvarAba() {
    aba.versoes = versoes;
    S.gravar(sessionStorage, S.META.aba, aba);
  }

  // Anota a chave na fila (com a versão base desta aba) sem guardar o valor. Se a chave já está na fila, mantém a base antiga: é a partir
  // dela que esta aba começou a editar.
  function registrarEdicao(chave: string) {
    edicoes[chave] = (edicoes[chave] || 0) + 1;
    S.avisarSalvo();
    const pend: S.Pendentes = S.pendentes() || {
      usuarioId: aba.perfil.usuarioId,
      empresaId: aba.perfil.empresa.id,
      itens: {},
    };
    if (!pend.itens[chave]) pend.itens[chave] = { versaoBase: versoes[chave] || 0, aba: aba.id };
    try {
      S.salvarPendentes(pend);
    } catch {
      mostrarAviso("erro", "O aparelho está sem espaço: esta alteração ficou só na tela. Libere espaço no navegador.");
      return;
    }
    agendarEnvio(800);
  }

  const setItem = Storage.prototype.setItem;
  const removeItem = Storage.prototype.removeItem;
  // O original roda primeiro e o erro dele (cota cheia) sobe intacto para a tela, como antes.
  Storage.prototype.setItem = function (this: Storage, chave: string, valor: string) {
    setItem.call(this, chave, valor);
    if (this === localStorage && chaves.has(chave)) registrarEdicao(chave);
  };
  Storage.prototype.removeItem = function (this: Storage, chave: string) {
    removeItem.call(this, chave);
    if (this === localStorage && chaves.has(chave)) registrarEdicao(chave);
  };

  function agendarEnvio(espera: number) {
    if (suspensa) return;
    clearTimeout(temporizador);
    temporizador = setTimeout(() => void enviar(), espera);
  }

  async function enviar(): Promise<void> {
    if (envio || suspensa) return envio ?? undefined;
    const pend = S.pendentes();
    if (!pend) return;
    const bases: Record<string, number> = {};
    const feitas: Record<string, number> = {};
    for (const [chave, item] of Object.entries(pend.itens)) {
      if (item.aba !== aba.id || !chaves.has(chave)) continue;
      bases[chave] = item.versaoBase;
      feitas[chave] = edicoes[chave] || 0;
    }
    if (!Object.keys(bases).length) return;
    envio = enviarLoteDaAba(bases, feitas);
    return envio;
  }

  async function enviarLoteDaAba(bases: Record<string, number>, feitas: Record<string, number>) {
    try {
      const novas = await S.enviarLote(bases);
      tentativa = 0;
      const atual: S.Pendentes = S.pendentes() || { itens: {} };
      for (const [chave, versao] of Object.entries(novas)) {
        versoes[chave] = versao;
        const naFila = atual.itens[chave];
        // Editada de novo enquanto o lote viajava: continua na fila, agora a partir da versão nova.
        if ((edicoes[chave] || 0) !== feitas[chave] && naFila) naFila.versaoBase = versao;
        else delete atual.itens[chave];
      }
      S.salvarPendentes(atual);
      salvarAba();
      esconderAviso("rede");
      if (Object.values(atual.itens).some((item) => item.aba === aba.id)) agendarEnvio(300);
    } catch (erro) {
      tratarFalha(erro as S.ErroApi, Object.keys(bases));
    } finally {
      envio = null;
    }
  }

  function tirarDaFila(quais: string[]) {
    const fila = S.pendentes();
    if (!fila) return;
    for (const chave of quais) delete fila.itens[chave];
    S.salvarPendentes(fila);
  }

  function tratarFalha(erro: S.ErroApi, enviadas: string[]) {
    if (erro.codigo === "DOCUMENT_VERSION_CONFLICT") {
      // O servidor guardou o lote no histórico: tira da fila e para de enviar nesta aba.
      tirarDaFila(enviadas);
      suspensa = true;
      mostrarAviso(
        "conflito",
        "Outro aparelho salvou antes de você. Suas alterações foram guardadas no histórico do servidor. Atualize para continuar com a versão atual.",
        "Atualizar",
        S.irParaEntrada,
      );
      return;
    }
    if (erro.codigo === "NO_PERMISSIONS") {
      // Conta sem permissões liberadas (Acesso por Tela): nada é enviado, e nada se perde neste aparelho.
      suspensa = true;
      mostrarAviso(
        "erro",
        erro.message || "Você ainda não tem permissões liberadas para usar o sistema. Fale com o administrador.",
      );
      return;
    }
    if (erro.codigo === "DOCUMENT_FORBIDDEN") {
      // Sem permissão para estes dados (B1): não é sessão vencida. Sai da fila (senão travaria a próxima entrada e a saída); a edição fica só
      // nesta tela até a próxima entrada trazer a versão do servidor. Só as chaves recusadas saem; as permitidas do mesmo lote são reenviadas.
      const recusadas = Array.isArray(erro.detalhes?.chaves) ? (erro.detalhes.chaves as string[]) : enviadas;
      tirarDaFila(recusadas);
      for (const chave of recusadas) chaves.delete(chave);
      if (recusadas.length < enviadas.length) agendarEnvio(300);
      else suspensa = true;
      mostrarAviso(
        "erro",
        erro.message || "Você não tem permissão para alterar estes dados. Fale com o administrador.",
      );
      return;
    }
    if (erro.status === 401 || erro.status === 403) {
      suspensa = true;
      mostrarAviso(
        "sessao",
        "Sua sessão terminou. As alterações estão guardadas neste aparelho e serão enviadas quando você entrar de novo.",
        "Entrar",
        S.irParaEntrada,
      );
      return;
    }
    if (erro.status === 400 || erro.status === 413) {
      suspensa = true;
      mostrarAviso(
        "erro",
        "O servidor recusou esta alteração (" + erro.message + "). Ela continua neste aparelho; avise o administrador.",
      );
      return;
    }
    if (erro.status === 429) {
      mostrarAviso(
        "rede",
        "Muitas gravações seguidas. Suas alterações estão salvas neste aparelho e serão enviadas em instantes.",
      );
      agendarEnvio(60000);
      return;
    }
    // Sem rede ou servidor fora do ar: tenta de novo com espera crescente.
    mostrarAviso(
      "rede",
      "Sem conexão com o servidor. Suas alterações estão salvas neste aparelho e serão enviadas quando a conexão voltar.",
    );
    agendarEnvio(ESPERA_SEM_REDE[Math.min(tentativa++, ESPERA_SEM_REDE.length - 1)]!);
  }

  // Outro aparelho gravou algo novo? Confere só as versões (rota leve).
  async function conferirVersoes() {
    if (suspensa || document.hidden) return;
    try {
      const dados = await S.api<{
        versoes: { chave: string; versao: number }[];
      }>("/documentos/versoes", {
        automatico: true,
      });
      const itens = S.pendentes()?.itens ?? {};
      if (dados.versoes.some((v) => v.versao > (versoes[v.chave] || 0) && !itens[v.chave]))
        mostrarAviso("novos", "Há dados novos salvos em outro aparelho.", "Atualizar", S.irParaEntrada);
    } catch (erro) {
      if ((erro as S.ErroApi).status === 401) tratarFalha(erro as S.ErroApi, []);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", criarRegioes);
  else criarRegioes();

  // Sair: envia o que esta aba ainda tem na fila e passa para a saída única do sistema (entrar.html?sair=1, a mesma do app), que confere a
  // fila do aparelho antes de encerrar.
  async function sair() {
    await enviar();
    location.replace("entrar.html?sair=1");
    return true;
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    void conferirVersoes();
    agendarEnvio(0);
  });
  window.addEventListener("online", () => agendarEnvio(0));
  setInterval(() => void conferirVersoes(), 60000);
  // Restos de uma visita anterior desta aba (ex.: recarregou antes de o lote sair).
  agendarEnvio(1500);

  Object.assign(window, {
    CicluzSessao: { perfil: aba.perfil, posto: postoDaConta(aba.perfil), sair },
  });
  return true;
}
