// Atalhos entre as telas ligadas do DP (pedido do Marco, 10/12/2026: telas "fáceis de usar", que levam à tela do próximo passo).
// Cada atalho chama a mesma função que o cartão do menu chama (dist/index.html, openTarget); sem a função, o atalho some (null).

type Abrir = (() => void) | null;
type ComTelas = Window & {
  showJobs?: () => void;
  showSalaryUpdate?: () => void;
  showPlanoCargos?: () => void;
  showJobProfiles?: () => void;
  showMapaLoja?: () => void;
  showCollaborators?: () => void;
  showConfig?: (tipo: string, origem: string) => void;
  showJornada?: (tela: string, opcoes?: { personId?: string }) => void;
  CicluzCompras?: { abrir(tela: string): void };
};
const w = () => window as ComTelas;
const se = (f: unknown, chamar: () => void): Abrir => (typeof f === "function" ? chamar : null);

export const abrirCargos = (): Abrir => se(w().showJobs, () => w().showJobs!());
export const abrirAtualizacaoSalarios = (): Abrir => se(w().showSalaryUpdate, () => w().showSalaryUpdate!());
export const abrirPlanoCargos = (): Abrir => se(w().showPlanoCargos, () => w().showPlanoCargos!());
export const abrirFichaDeCargos = (): Abrir => se(w().showJobProfiles, () => w().showJobProfiles!());
export const abrirMapaLoja = (): Abrir => se(w().showMapaLoja, () => w().showMapaLoja!());
export const abrirColaboradores = (): Abrir => se(w().showCollaborators, () => w().showCollaborators!());
export const abrirHorarioEscala = (): Abrir => se(w().showJornada, () => w().showJornada!("shifts"));
export const abrirLancamentoHorario = (): Abrir => se(w().showJornada, () => w().showJornada!("links"));
export const abrirEscalaIndividual = (personId: string): Abrir =>
  se(w().showJornada, () => w().showJornada!("calendar", { personId }));
export const abrirOrganograma = (): Abrir =>
  se(w().CicluzCompras?.abrir, () => w().CicluzCompras!.abrir("organograma-multifuncional"));
/** DES - Área / Setor abre no #sector-view (o cartão do menu mostra a view antes de chamar showConfig). */
export const abrirAreaSetor = (): Abrir =>
  se(w().showConfig, () => {
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("show"));
    document.getElementById("sector-view")?.classList.add("show");
    w().showConfig!("area", "Cadastros Geral Colaboradores");
  });

/** A Visão Geral: para onde volta o que não tem seção no menu (Avaliações e Entrevistas). */
export const abrirVisaoGeral = () => document.querySelector<HTMLElement>(".overview-link")?.click();
