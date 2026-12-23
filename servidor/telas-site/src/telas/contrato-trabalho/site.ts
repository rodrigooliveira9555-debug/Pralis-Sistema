import { dataBR, hoje } from "../../site/formato.ts";
import { site, type Exame, type Pessoa } from "../../site/globais.ts";
import { ler, versaoPorId, versoesDe, type Versao } from "./dados.ts";
import { cnpjComPontos, horasEMinutos, resumoDaExperiencia, situacaoDaVersao, type Linha } from "./regras.ts";

// De onde vem cada informação do contrato: Cadastro, exames, Ficha de Cargos, estrutura organizacional, Horários / Escalas, Documentos.

const P = () => site().CicluzPeople!;
const documentos = () => site().CicluzDocuments;

/** Quem pode ter contrato: ativo, ou candidato com o Cadastro Completo concluído. */
export function elegiveis(): Pessoa[] {
  P().load();
  return P()
    .get()
    .people.filter((p) => p.status === "ATIVO" || (p.status === "CANDIDATO" && p.complete?.status === "concluido"))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
type ExameComEmpresa = Exame & { company?: { name?: string; cnpj?: string } };
const examesDe = (p: Pessoa) =>
  P()
    .get()
    .exams.filter((e): e is ExameComEmpresa => e.personId === p.id);
/** A empresa, só dos exames da própria pessoa (nunca o CNPJ de outra). */
const empresaDe = (p: Pessoa) =>
  examesDe(p)
    .filter((e) => e.company?.name)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0]?.company;
function exameApto(p: Pessoa, tipo: string) {
  const dia = (e: Exame) => String(e.date || e.createdAt);
  const e = examesDe(p)
    .filter((x) => x.type === tipo && x.result === "APTO")
    .sort((a, b) => dia(b).localeCompare(dia(a)))[0];
  return e ? "APTO" + (e.date ? " · exame em " + dataBR(e.date) : "") : "";
}
export const experienciaDe = (p: Pessoa) => resumoDaExperiencia(p.experience, hoje(), P().avisoExperiencia());

/** Tudo o que o contrato precisa, cada item com o cadastro de origem. */
export function reunir(p: Pessoa, inicio: string): Linha[] {
  const s = site();
  const J = s.CicluzJornada;
  const cargo = p.jobName ? s.CicluzJobCards?.forJobName(p.jobName) : null;
  const ficha = cargo?.card;
  const empresa = empresaDe(p);
  const efetivo = J && inicio ? J.effective(p.id, inicio) : null;
  const turno = efetivo?.shift;
  const escala = efetivo?.scale;
  const diaria =
    J && efetivo && turno ? J.calc(turno.start, turno.end, efetivo.breakStart, efetivo.breakEnd).net : null;
  const lugares = (nivel: number) => (s.CicluzOrg?.namesOf(p.orgUnitIds ?? [], nivel) ?? []).join(", ");
  const intervalo =
    !efetivo || !turno
      ? ""
      : (efetivo.breakStart ? efetivo.breakStart + " às " + efetivo.breakEnd : "Sem intervalo") +
        (efetivo.ownBreak ? " (individual)" : " (do modelo)");
  const x = experienciaDe(p);
  const etapa = (dias: number | undefined, fim: string | null | undefined) =>
    dias ? dias + " dia(s)" + (fim ? " · até " + dataBR(fim) : "") : "";
  const doCadastro = "Cadastro do colaborador",
    doExame = "Exame ocupacional do colaborador",
    daEstrutura = "Estrutura organizacional",
    doHorario = "Lançamento de Horário / Escala",
    noInicio = doHorario + " (vínculo na data de início)",
    dosDias = "Contrato de Trabalho (dias informados pelo DP)",
    dosDocumentos = "Documentos Colaboradores",
    daFicha = "Ficha de Cargo";
  return [
    ["Nome completo", p.name, doCadastro, true],
    ["CPF", (p.cpf && s.CicluzFieldRules?.cpfMask(p.cpf)) || "", "Cadastro Simples", true],
    ["Data de nascimento", p.birthDate ? dataBR(p.birthDate) : "", doCadastro, true],
    ["Empresa", empresa?.name || "", doExame, true],
    ["CNPJ", cnpjComPontos(empresa?.cnpj), doExame, true],
    ["Cargo", p.jobName || "", "Cadastro Simples (Função)", true],
    ["CBO", cargo?.cbo || "", "Cadastro de Cargos", false],
    ["Área(s)", lugares(1), daEstrutura, false],
    ["Setor(es)", lugares(2) || p.sector || "", daEstrutura + " / cadastro", false],
    ["Subsetores", lugares(3), daEstrutura, false],
    ["Horário", turno ? turno.name + " · " + turno.start + " às " + turno.end : "", noInicio, true],
    ["Intervalo", intervalo, doHorario, true],
    ["Jornada diária", horasEMinutos(diaria), "Calculada pelo horário", false],
    ["Jornada semanal", horasEMinutos(efetivo?.weekNet), "Soma da jornada de cada dia de trabalho", false],
    [
      "Escala",
      J && escala ? escala.name + " · " + J.daysText(escala.days) + " · folga " + J.offText(escala.days) : "",
      noInicio,
      true,
    ],
    [
      "Data de admissão",
      p.experience?.start ? dataBR(p.experience.start) : "",
      "Contrato de experiência (início)",
      false,
    ],
    [
      "Regimento interno (Documentos Colaboradores)",
      documentos()?.catLabel(p.id, "regimento") || "",
      dosDocumentos,
      false,
    ],
    ["Uso de imagem (Documentos Colaboradores)", documentos()?.catLabel(p.id, "imagem") || "", dosDocumentos, false],
    ["Exame admissional", exameApto(p, "ADMISSIONAL"), "Exames Ocupacionais", false],
    ["Exame de mudança de riscos ocupacionais", exameApto(p, "MUDANÇA DE FUNÇÃO"), "Exames Ocupacionais", false],
    ["Experiência — 1ª etapa", etapa(x.d1, x.end1), dosDias, false],
    ["Experiência — prorrogação", etapa(x.d2, x.end2), dosDias, false],
    ["Situação da experiência", x.status, "Calculada como na planilha de contratos", false],
    ["Data de início do contrato", inicio ? dataBR(inicio) : "", "Informada nesta tela", true],
    ["Tipo de contratação", ficha?.contractType || "", daFicha, false],
    ["Regime de trabalho", String(ficha?.["regime"] || ""), daFicha, false],
    ["Remuneração de referência", ficha?.salaryRef || "", daFicha + " (somente se autorizada)", false],
    ["Benefícios", ((ficha?.["benefits"] as string[] | undefined) ?? []).join(", "), daFicha, false],
  ];
}
export const situacaoDe = (v: Versao) =>
  situacaoDaVersao(documentos()?.recordById(v.personId, v.docRecordId)?.state, !!v.printedAt);

export const verModelo = (nome: string, arquivo: unknown) =>
  documentos()?.files.view("Modelo — " + nome, arquivo, false);
/** Fecha as janelas do site abertas (a versão pode ter sido aberta de cima de outra). */
export const fecharJanelas = () =>
  document.querySelectorAll<HTMLDialogElement>("dialog[open]").forEach((d) => d.close());

/** window.CicluzContracts: lida por Documentos (showVersion) e pela Ficha do colaborador (versionsOf); experienceOf serve às provas. */
export const criarPonte = (abrirVersao: (id: string) => void) => ({
  showVersion(id: string) {
    ler();
    if (versaoPorId(id)) abrirVersao(id);
  },
  versionsOf: versoesDe,
  experienceOf(pessoaId: string) {
    const p = P().byId(pessoaId);
    return p ? experienciaDe(p) : null;
  },
});
