// As peças de tela que o site inteiro usa por window.CicluzComprasUI (Compras, Agenda, Transferências, Produção, DP e as telas em React).
// Era dist/compras/ui.js; migração para TypeScript, 23/12/2026: o mesmo código, dividido por assunto. Reaproveitam o shell do site
// (view > panel > head + content), os atalhos do cabeçalho (addShortcuts), a cor de origem (setViewOriginColor) e os estilos de
// Ficha de Cargos (profiles-*). Cor do módulo: verde Mercadorias. Saiu o que ninguém usava: campoArvore, campoLocal,
// arvoreGruposMercadoria e lerPercentual.
import { site } from "../compras/site.ts";
import "./selecao-na-linha.ts";
import { campoData } from "./campo-data.ts";
import { acoesDaLista, botaoAdicionarItem, botaoRemover } from "./acoes-da-lista.ts";
import { seletorArvore } from "./arvore.ts";
import { avisoNoCampo, sinalizarObrigatorios, subirAoTopo } from "./avisos-do-campo.ts";
import { COR, COR_TEXTO, ICONES, botao, dobrar, el, nota, situacao, svg, vazio } from "./basico.ts";
import {
  barraDeEscolha,
  busca,
  campo,
  campoEmBarra,
  chips,
  chipsDoSelect,
  entrada,
  interruptor,
  mascaraPercentual,
  seletor,
} from "./campos.ts";
import { cartoesEscolha, quadroSituacao } from "./cartoes.ts";
import { campoCor, faixaComSetas } from "./cor.ts";
import { DESENHOS_OPCAO, barraDeslizante, campoEmBarraDeVarios } from "./barras.ts";
import { avisar, confirmar, dialogo, seletorDeItens } from "./dialogo.ts";
import { botaoEnviar, compartilharComAudio, mensagemEnvio, prazoResposta } from "./enviar.ts";
import { escolhaNaLinha } from "./escolha.ts";
import {
  DESENHO_LIMPAR,
  PAUSA_DO_CHECK,
  alturaDaFolha,
  botaoDaFolha,
  cabecalhoFolha,
  flutuante,
  focarNaFolha,
  mostrarFolha,
} from "./folha.ts";
import { iconarLinhas, iconeDoCampo, notaNaLinha } from "./icones-do-campo.ts";
import {
  arrastarParaRolar,
  botaoTitulo,
  cabecalhoColunas,
  corOrigem,
  infoDaLista,
  linhaLista,
  pontaDaLista,
  secao,
  secaoComFaixa,
  tabela,
  umOuDoisToques,
} from "./listas.ts";
import { botaoSalvarECriar, desfazerTopoDoCartao, rotuloNoCampo, topoDoCartao } from "./padrao-cadastro.ts";
import { blocoAssociacoes, botaoEditarBloco, listaDaRevisao, quadroComEditar, seloDoCadastro } from "./revisao.ts";
import { botoesModoData, campoHora, digitarNoPainel, modoData, roletaDeColunas, roletaNumero } from "./roletas.ts";
import { abrirFora, abrirTelaNova, atalho, buscaRodape, criarTela } from "./telas.ts";

// base/financeiro/pecas/identificador.ts pendura aqui U.identificador (a peça do Identificador; liga com as peças do formulário).
export const UI = {
  DESENHOS_OPCAO,
  DESENHO_LIMPAR,
  campoEmBarraDeVarios,
  barraDeslizante,
  faixaComSetas,
  botaoDaFolha,
  alturaDaFolha,
  cabecalhoFolha,
  mostrarFolha,
  focarNaFolha,
  botaoSalvarECriar,
  topoDoCartao,
  desfazerTopoDoCartao,
  avisoNoCampo,
  listaDaRevisao,
  rotuloNoCampo,
  seletorArvore,
  botaoRemover,
  COR,
  COR_TEXTO,
  ICONES,
  svg,
  el,
  botao,
  dobrar,
  buscaRodape,
  cabecalhoColunas,
  arrastarParaRolar,
  botaoTitulo,
  pontaDaLista,
  PAUSA_DO_CHECK,
  compartilharComAudio,
  criarTela,
  atalho,
  secao,
  vazio,
  situacao,
  nota,
  campo,
  campoEmBarra,
  barraDeEscolha,
  entrada,
  seletor,
  chips,
  busca,
  tabela,
  linhaLista,
  infoDaLista,
  secaoComFaixa,
  umOuDoisToques,
  chipsDoSelect,
  interruptor,
  seletorDeItens,
  corOrigem,
  botaoAdicionarItem,
  mascaraPercentual,
  campoHora,
  roletaNumero,
  roletaDeColunas,
  botoesModoData,
  digitarNoPainel,
  iconarLinhas,
  notaNaLinha,
  iconeDoCampo,
  campoCor,
  escolhaNaLinha,
  dialogo,
  confirmar,
  avisar,
  sinalizarObrigatorios,
  subirAoTopo,
  botaoEditarBloco,
  quadroComEditar,
  blocoAssociacoes,
  seloDoCadastro,
  acoesDaLista,
  quadroSituacao,
  cartoesEscolha,
  flutuante,
  botaoEnviar,
  prazoResposta,
  mensagemEnvio,
  abrirFora,
  abrirTelaNova,
  campoData,
  modoData: () => modoData,
};

export function ligarUi() {
  site()["CicluzComprasUI"] = UI;
}
