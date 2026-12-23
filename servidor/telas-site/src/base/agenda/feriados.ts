import * as F from "@cicluz/shared/feriados.ts";
import * as H from "@cicluz/shared/horarios-empresa.ts";
import * as C from "./feriados-carga.ts";
import { publicar, site } from "./site.ts";

// Feriados da empresa no aparelho (01/12/2026, pedido do Washington; era dist/acessos/feriados-aparelho.js). A TELA é React (/novo/feriados;
// o servidor grava em cicluz-compras-v1.feriadosEmpresa). Aqui fica só o que o site ainda precisa, sem tela:
//  - feriadoEm(iso) e ativos(): a Abertura de Caixa, a Vendas dos PDVs e os Cadastros leem os feriados por aqui;
//  - as duas migrações que rodam uma vez em cada aparelho e não podem se perder (dados do aparelho são sagrados): a separação da lista do
//    DES - Escala Individual (cicluz-jornadas-v1.holidays) e a carga inicial de 2026 a 2030 (feriados-carga.ts).

const dados = () => site().CicluzComprasDados;
const lista = (): F.Feriado[] => {
  const l = dados()?.dados?.feriadosEmpresa;
  return Array.isArray(l) ? l : [];
};
const guardar = (novos: F.Feriado[]) =>
  Boolean(
    dados()?.transacao((d) => {
      if (!Array.isArray(d.feriadosEmpresa)) d.feriadosEmpresa = [];
      d.feriadosEmpresa.push(...novos);
    }),
  );

// Carga inicial: só ACRESCENTA o que falta. Uma vez por navegador (a marca guarda que já rodou: o feriado que alguém cancelar não volta).
const MARCA_CARGA = "cicluz-feriados-carga-2026-2030-v1";
function aplicarCargaInicial() {
  try {
    const S = dados();
    if (localStorage.getItem(MARCA_CARGA) || !S) return;
    const novos = C.faltantes(lista());
    const createdAt = S.agoraIso();
    const registros = novos.map((n) => ({
      id: S.novoId("fe"),
      date: n.date,
      name: n.name,
      createdAt,
      origem: "carga-2026-2030",
    }));
    if (!novos.length || guardar(registros)) localStorage.setItem(MARCA_CARGA, new Date().toISOString());
  } catch {
    /* sem armazenamento: a carga não roda e nada se perde */
  }
}

// Separação das duas listas: até 01/12/2026 os feriados da empresa moravam nas escalas (cicluz-jornadas-v1.holidays). Copia para os dados da
// empresa o que ainda não está lá e tira das escalas só os registros da carga. O que o DES já tinha continua no DES. Uma vez por aparelho; só
// marca como feito se tudo deu certo.
const MARCA_SEPARACAO = "cicluz-feriados-separados-v1";
function separarDoDes() {
  try {
    const J = site().CicluzJornada;
    if (localStorage.getItem(MARCA_SEPARACAO) || !J?.feriadosParaMigrar || !dados()) return;
    const plano = F.planoDeSeparacao(J.feriadosParaMigrar(), lista());
    if (plano.copiar.length && !guardar(plano.copiar.map((h) => ({ ...h }) as F.Feriado))) return;
    if (plano.retirarIds.length && !J.retirarFeriados(plano.retirarIds)) return;
    localStorage.setItem(MARCA_SEPARACAO, new Date().toISOString());
  } catch {
    /* tenta de novo na próxima abertura */
  }
}

/** Os feriados e o quadro dos Horários Empresa: as regras (servidor/shared) que o Caixa, a Vendas dos PDVs e o Organograma leem. */
export function ligarFeriadosEHorarios() {
  publicar("CicluzHorariosEmpresaDominio", H);
  publicar("CicluzFeriadosDominio", F);
  publicar("CicluzFeriados", { feriadoEm: (iso: string) => F.noDia(lista(), iso), ativos: () => F.ordenados(lista()) });
  // As escalas (src/telas/horarios) já carregaram antes; se não, espera a página montar. A separação vem antes da carga.
  const rodar = () => {
    separarDoDes();
    aplicarCargaInicial();
  };
  if (site().CicluzJornada?.feriadosParaMigrar) rodar();
  else window.addEventListener("DOMContentLoaded", rodar);
}
