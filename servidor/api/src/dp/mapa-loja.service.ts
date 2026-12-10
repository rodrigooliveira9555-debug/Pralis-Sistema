import { diaNegocio, FUSO_NEGOCIO, MapaLoja as M, Ponto as P, type PerfilSessao } from "@cicluz/shared";
import { proibido } from "../erros.ts";
import { canalDaEmpresa } from "../whatsapp/whatsapp.config.ts";
import { horaLocal } from "../whatsapp/whatsapp.service.ts";
import * as colaboradores from "./colaboradores.service.ts";
import { horariosDaEmpresa } from "./horarios.repository.ts";
import { AVISOU_NO_EXEMPLO, padariaDeExemplo } from "./mapa-loja.exemplo.ts";
import { fonteDaPresenca, presencaSimulada } from "./mapa-loja.presenca.ts";
import { coberturasDoDia } from "./mapa-loja-convites.repository.ts";
import { ausenciasDoDia } from "./mapa-loja.repository.ts";
import { valorDoParametro } from "./parametros.service.ts";
import { postosComNomes } from "./postos.service.ts";

// DES - Mapa da Loja (DP bloco 11, PROVISÓRIO): por posto, quem deveria estar, quem está, quem falta e quem atrasou, e o banco de
// reservas para o posto vago. O convite pelo WhatsApp sai pelo servidor com a Evolution ligada (TESTE, 10/12/2026; mapa-loja-convites)
// e quem aceitou cobre a vaga; desligada, é o link wa.me que o gerente envia. Mostra nomes e WhatsApp:
// vê quem vê pessoas (a regra do cadastro de colaboradores). Real: estrutura, vagas, horários, pessoas, tolerância e ausências das
// Ocorrências. Presença: as batidas do relógio de hoje (bloco 10) ou, sem elas, a simulada (mapa-loja.presenca.ts).

const agoraNaLoja = (instante: Date) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO_NEGOCIO, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(instante);

type Pessoa = { id: string; nome: string; postoId: string; cobertura?: { aceitouEm: string } };
const hhmm = (instante: Date) => horaLocal(instante).slice(11, 16);

export async function ler(perfil: PerfilSessao, instante = new Date()): Promise<M.MapaLojaResposta> {
  if (!colaboradores.podeVer(perfil)) throw proibido("Você não tem acesso ao mapa da loja.", "DP_MAPA_SEM_ACESSO");
  const empresaId = perfil.empresa.id;
  const hoje = diaNegocio(instante);
  const agora = agoraNaLoja(instante);
  const semana = M.diaDaSemana(hoje);
  const [estrutura, horarios, cadastro, ausencias, toleranciaMin, chamados] = await Promise.all([
    postosComNomes(empresaId),
    horariosDaEmpresa(empresaId),
    colaboradores.listar(perfil),
    ausenciasDoDia(empresaId, hoje),
    valorDoParametro(empresaId, "tolerancia_marcacao_min", hoje),
    coberturasDoDia(empresaId, hoje)
  ]);

  const exemplo = estrutura.postos.length === 0;
  let lugares = estrutura.lugares;
  let postos = estrutura.postos;
  let pessoas: Pessoa[];
  let reservas: M.ReservaDoMapa[];
  let porHorario: Map<string, Parameters<typeof M.horarioDoDia>[0]>;
  // Ausência real (Ocorrências): falta comunicada = avisou; o resto (férias, afastamento, falta sem aviso…) = ausente.
  const ausente = new Map<string, M.MarcaPresenca>();
  if (exemplo) {
    const ex = padariaDeExemplo();
    ({ lugares, postos, pessoas, reservas } = ex);
    porHorario = ex.horarios;
    ausente.set(AVISOU_NO_EXEMPLO, "avisou");
  } else {
    porHorario = new Map(horarios.map((h) => [h.id, { ...h, porDia: (h.porDia ?? {}) as Record<string, unknown> }]));
    const existe = new Set(postos.map((p) => p.id));
    // Escalados: ativos com o posto aberto num posto que ainda existe. Reservas: candidatos e ativos sem posto.
    pessoas = cadastro.colaboradores
      .filter((c) => c.situacao === "ativo" && c.posto && existe.has(c.posto.postoId))
      .map((c) => ({ id: c.id, nome: c.nome, postoId: c.posto!.postoId }));
    reservas = cadastro.colaboradores
      .filter((c) => (c.situacao === "ativo" || c.situacao === "candidato") && !c.posto)
      .map((c) => ({ id: c.id, nome: c.nome, situacao: c.situacao, turno: c.turno, whatsapp: c.contato?.whatsapp ?? null }));
    const porPessoa = new Map<string, M.AusenciaDoDia[]>();
    for (const a of ausencias) porPessoa.set(a.colaboradorId, [...(porPessoa.get(a.colaboradorId) ?? []), a]);
    for (const [id, lista] of porPessoa) ausente.set(id, M.marcaDaAusencia(lista)!);
  }
  // Reserva que aceitou o convite cobre a vaga do posto hoje (decisão do Marco, 10/12/2026). Só quem ainda é reserva: quem ganhou posto
  // no cadastro já está entre os escalados.
  const coberturas: M.CoberturaDoMapa[] = exemplo
    ? []
    : chamados.map(({ chamado, convites }) => ({
        postoId: chamado.postoId,
        vagas: chamado.vagas,
        situacao: chamado.situacao as "aberto" | "preenchido",
        convites: convites.map((c) => ({
          colaboradorId: c.colaboradorId,
          situacao: c.situacao as M.SituacaoConvite,
          enviadoEm: hhmm(c.enviadoEm),
          respondidoEm: c.respondidoEm ? hhmm(c.respondidoEm) : null
        }))
      }));
  const nomeDaReserva = new Map(reservas.map((r) => [r.id, r.nome]));
  const postoExiste = new Set(postos.map((p) => p.id));
  const cobrindo: Pessoa[] = coberturas.flatMap((c) =>
    !postoExiste.has(c.postoId)
      ? []
      : c.convites
          .filter((x) => x.situacao === "aceito" && nomeDaReserva.has(x.colaboradorId))
          .map((x) => ({ id: x.colaboradorId, nome: nomeDaReserva.get(x.colaboradorId)!, postoId: c.postoId, cobertura: { aceitouEm: x.respondidoEm! } }))
  );

  // Posto sem horário (ou com um horário que saiu do cadastro) trabalha todo dia, sem hora. "hh:mm:ss" do banco sai em "hh:mm".
  const doPosto = new Map(postos.map((p) => [p.id, { ...p, hoje: M.horarioDoDia(porHorario.get(p.horarioId ?? ""), semana) }]));
  // A padaria de exemplo é fictícia: sempre simulada, mesmo quando a fonte real existir.
  const fonte = exemplo ? presencaSimulada : await fonteDaPresenca(empresaId, hoje);
  // A cobertura só passa pela fonte quando ela é o ponto (a batida real); na simulada, quem aceitou fica "ainda não é a hora".
  const consultadas = fonte.nome === "ponto" ? [...pessoas, ...cobrindo] : pessoas;
  const presenca = await fonte.presencaDoDia({
    empresaId,
    dia: hoje,
    agora,
    toleranciaMin,
    pessoas: consultadas.map((p) => ({ id: p.id, hoje: doPosto.get(p.postoId)!.hoje })),
    lugaresDe: (id) => {
      const p = consultadas.find((x) => x.id === id);
      return p ? P.lugarEAcima(doPosto.get(p.postoId)?.localId, lugares) : null;
    }
  });
  const marcaDe = new Map(presenca.map((p) => [p.id, p]));
  return {
    hoje,
    agora,
    fonte: fonte.nome,
    exemplo,
    toleranciaMin,
    lugares,
    postos: [...doPosto.values()],
    pessoas: [
    ...pessoas.map((p) => {
      // Quem a fonte não devolveu (o ponto só devolve quem bateu) fica sem batida: folga, ainda não é a hora ou sem entrada.
      const hojeDoPosto = doPosto.get(p.postoId)!.hoje;
      const lida = marcaDe.get(p.id) ?? { marca: M.marcaSemBatida(hojeDoPosto, agora, toleranciaMin), batida: null };
      const real = lida.marca === "folga" ? undefined : ausente.get(p.id);
      return { ...p, marca: real ?? lida.marca, batida: real ? null : lida.batida };
    }),
    ...cobrindo.map((p): M.PessoaDoMapa => {
      const lida = marcaDe.get(p.id);
      return { ...p, marca: lida?.batida ? lida.marca : "aguardando", batida: lida?.batida ?? null };
    })
    ],
    reservas,
    coberturas,
    whatsapp: { ativo: !exemplo && !!canalDaEmpresa(empresaId), podeConvidar: colaboradores.podeEditar(perfil) }
  };
}
