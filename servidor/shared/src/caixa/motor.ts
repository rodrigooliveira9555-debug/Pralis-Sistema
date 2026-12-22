/*
 * Caixa — o MOTOR da casca: o estado único e todas as ações e contas de dinheiro (abertura, sangria, saídas do turno, recebimentos,
 * transferências, conferência, ajuste de saldo, fechamento, quebra, comandas). Portado IGUAL de dist/caixa/modulo.js e da parte de regra
 * de dist/caixa/inicio-vendas.js (migração para TypeScript, 22/12/2026); a equivalência com o JavaScript antigo é provada em
 * servidor/tests/unidade/caixa-motor.test.ts (o mesmo roteiro, o mesmo estado depois de cada passo).
 *
 * ESTADO ÚNICO (motor.estado): tudo em memória e em centavos; recarregar zera. As telas leem e gravam SÓ aqui, por isso uma ação numa
 * tela aparece nas outras. O estado é SEMPRE o mesmo objeto (reiniciar troca o conteúdo, não o objeto), porque as telas guardam a
 * referência. Os valores derivados (saldo, resumo) nunca são gravados. Nada é gravado no aparelho nem no servidor: é demonstração
 * ("dados fictícios, nada é gravado") até existir a regra de gravação do Caixa (P-66).
 *
 * O que vem de fora (o site, a sessão, o relógio) chega pelas dependências, para o teste fixar.
 */
import * as Comandas from "./comandas-regras.ts";
import * as Rp from "./primeira-venda-regras.ts";
import * as S from "./sementes.ts";
import type {
  Abertura,
  Conta,
  DadosDaAbertura,
  EstadoDoCaixa,
  Fechado,
  FormaPaga,
  ItemVendido,
  Transferencia,
  Turno,
  Venda,
  VendaSemente,
} from "./tipos.ts";

export type DependenciasDoCaixa = {
  /** Os nomes reais dos PDVs (VND - Computadores, terminados em CXPDV-n), em ordem. */
  pdvs(): string[];
  /** A hora de agora em HH:MM:SS (como o relatório da API de vendas). */
  hora(): string;
  /** A data de hoje em DD/MM/AAAA. */
  hoje(): string;
  /** O instante de agora em milissegundos (validade das mensagens). */
  agoraMs(): number;
  /** A conta que entrou no sistema, por id. */
  usuarioSessao(): { id: string; colaboradorId: string; nome: string };
  /** O nome de quem entrou. */
  usuarioLogado(): string;
  /** A conta que entrou é de administrador? */
  ehAdministrador(): boolean;
};

export const COR = "#eab308";
export const COR_TEXTO = "#785600";
export const PERFIS: [string, string][] = [
  ["operador", "Operador"],
  ["gerente", "Gerente"],
  ["tesoureiro", "Tesoureiro"],
  ["financeiro", "Financeiro"],
];
// Padrão de referência do principal (Caixa-Brain/07). Quem confere o fechamento (tesoureiro × financeiro) é pergunta em aberto.
export const PODE: Record<string, string[]> = {
  operar: ["operador", "gerente"],
  verSaldo: ["gerente"],
  historico: ["gerente"],
  conferir: ["tesoureiro"],
  fechamentos: ["tesoureiro", "financeiro", "gerente"], // ver a tela; só a Tesouraria decide
  tesouraria: ["tesoureiro", "financeiro", "gerente"], // ver e criar transferências, conferir recebimentos (transferencias_conferir)
  ajustarSaldo: ["tesoureiro"], // doc 72: só Tesouraria (e administrador)
  envioSemLacre: ["gerente"],
  mensagens: ["gerente"],
};
/** Os três tipos de saída lançados no turno: [chave, nome]. */
export const TIPOS_SAIDA: [string, string][] = [
  ["despesa", "Despesa"],
  ["mercadoria", "Mercadoria"],
  ["retirada", "Retirada"],
];
export const TOLERANCIA_FOLHA_MIN = 2;
export const ROTULO_SITUACAO: Record<string, string> = {
  aguardando_tesouraria: "Aguardando Tesouraria",
  fechado_sem_pendencias: "Fechado sem pendências",
  com_quebra: "Com quebra",
  conferido_tesouraria: "Conferido pela Tesouraria",
  divergencia_confirmada_tesouraria: "Divergência confirmada pela Tesouraria",
};
export const TOM_SITUACAO: Record<string, string> = {
  aguardando_tesouraria: "atencao",
  fechado_sem_pendencias: "info",
  com_quebra: "negativo",
  conferido_tesouraria: "positivo",
  divergencia_confirmada_tesouraria: "atencao",
};

/* ---------- Formatação (dinheiro sempre em centavos) ---------- */

export const moeda = (c: number) =>
  (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
/** "1.234,56" → 123456; vazio ou inválido → null. (Diferente do lerValor do Open Finance e do centavos dos totais: cada um fica como era.) */
export function centavos(texto: unknown) {
  const limpo = String(texto || "")
    .replace(/[R$\s.]/g, "")
    .replace(",", ".");
  if (!limpo || !/^\d+(\.\d{1,2})?$/.test(limpo)) return null;
  return Math.round(Number(limpo) * 100);
}
/** As vendas fictícias do turno ficam depois da abertura (minutos negativos: vendas antes da abertura); volta no dia. */
export function somarMin(hhmm: string, minutos: number) {
  const [h, m] = hhmm.split(":").map(Number);
  const t = (((h! * 60 + m! + minutos) % 1440) + 1440) % 1440;
  return (
    String(Math.floor(t / 60)).padStart(2, "0") +
    ":" +
    String(t % 60).padStart(2, "0")
  );
}
export const totalItens = (itens: ItemVendido[]) =>
  itens.reduce((s, [, q, u]) => s + q * u, 0);
export const diferencaDe = (contado: number, esperado: number) =>
  contado - esperado;
export const reais = (c: number) => (c / 100).toFixed(2).replace(".", ",");

/** Situação do caixa fechado para a Tesouraria (derivada, como no principal; a conferência não muda o status). */
export function situacaoDe(h: Pick<Fechado, "conferencias" | "diferenca">) {
  const ultima = h.conferencias[h.conferencias.length - 1];
  if (ultima)
    return ultima.resultado === "conferido"
      ? "conferido_tesouraria"
      : "divergencia_confirmada_tesouraria";
  if (h.diferenca < 0) return "com_quebra";
  return h.diferenca === 0 ? "fechado_sem_pendencias" : "aguardando_tesouraria";
}

/** Soma, em centavos, dos relatórios de todas as maquininhas do fechamento: { credito, debito, pix, voucher }. Sem relatório conta zero. */
export function somaMaquininhas(maq: {
  itens?: { valores: Record<string, string> | null }[];
}) {
  const s: Record<"credito" | "debito" | "pix" | "voucher", number> = {
    credito: 0,
    debito: 0,
    pix: 0,
    voucher: 0,
  };
  (maq.itens || []).forEach((i) => {
    if (i.valores)
      (Object.keys(s) as (keyof typeof s)[]).forEach((k) => {
        s[k] += centavos(i.valores![k]) || 0;
      });
  });
  return s;
}

export function criarMotor(dep: DependenciasDoCaixa) {
  const reinicios: (() => void)[] = [];
  const hora = () => dep.hora();
  const nomePdv = (n: number) => dep.pdvs()[n - 1] || "TNP-PC-CXPDV-" + n;

  const base = (): EstadoDoCaixa => ({
    perfil: "operador",
    status: "fechado",
    abertura: null,
    turno: null,
    fechamento: null,
    contas: S.contas(nomePdv),
    transferencias: S.transferencias(dep.hoje()),
    lacres: S.lacres(),
    lancamentos: S.lancamentos(),
    fechamentos: S.fechamentos(nomePdv),
    caixasFicticios: S.caixasFicticios(nomePdv),
    mensagens: [],
    notificacoes: [],
    quebras: [],
    despesasColaborador: [],
    alertasComandas: [],
  });
  const estado = base();

  const pode = (acao: string) => (PODE[acao] || []).includes(estado.perfil);
  const conta = (id: string) => estado.contas.find((c) => c.id === id) as Conta;
  const transferencia = (id: string) =>
    estado.transferencias.find((t) => t.id === id) || null;
  const contaDoPosto = (pdv: string, turno: string) =>
    estado.contas.find(
      (c) => c.tipo === "caixa" && c.pdv === pdv && c.turno === turno,
    );
  const vivo = () =>
    estado.status === "aberto" || estado.status === "em_fechamento";
  const proximoId = (prefixo: string, lista: unknown[]) =>
    prefixo + "-" + String(lista.length + 1).padStart(3, "0");

  /** Vendas em dinheiro do caixa vivo: entram no saldo da conta do posto enquanto o caixa está aberto. */
  const vendasDinheiro = () =>
    !estado.turno
      ? 0
      : estado.turno.vendas.reduce(
          (s, v) =>
            s +
            v.formas
              .filter((f) => f[0] === "Dinheiro")
              .reduce((x, f) => x + f[1], 0),
          0,
        );
  /** Despesas, mercadorias e retiradas pagas com o DINHEIRO DO CAIXA neste turno (P-66): saem do saldo na hora; cancelada não conta. */
  const saidasDinheiro = () =>
    !estado.turno
      ? 0
      : estado.turno.saidas
          .filter((s) => s.forma === "dinheiro" && !s.cancelada)
          .reduce((x, s) => x + s.valor, 0);

  /** Saldo da conta/local = inicial + entradas recebidas − saídas (pendente, recebida, divergente) + lançamentos. Nunca é gravado. */
  function saldoConta(id: string) {
    let s = conta(id).inicial;
    estado.transferencias.forEach((t) => {
      if (
        t.destino === id &&
        (t.situacao === "recebida" || t.situacao === "divergente")
      )
        s += t.valorRecebido == null ? t.valor : t.valorRecebido;
      if (
        t.origem === id &&
        ["pendente", "recebida", "divergente"].includes(t.situacao)
      )
        s -= t.valor;
    });
    estado.lancamentos.forEach((l) => {
      if (l.contaId === id) s += l.valor;
    });
    if (vivo() && estado.abertura && estado.abertura.contaId === id)
      s += vendasDinheiro() - saidasDinheiro();
    return s;
  }

  /** Malotes como a Tesouraria e a Abertura os veem (derivado das transferências do tipo malote). */
  function malotes() {
    return estado.transferencias
      .filter((t) => t.tipo === "malote")
      .map((t) => {
        const c = conta(t.destino);
        return {
          id: t.id,
          lacre: t.lacre,
          pdv: c.pdv,
          turno: c.turno,
          destino: c.nome,
          origem: conta(t.origem).nome,
          especie: t.especie,
          moedas: t.moedas,
          valor: t.valor,
          lacresRetorno: (t.bolsas || []).slice(),
          lacreFechamento: t.lacreFechamento,
          criadoPor: t.criadoPor,
          criadoEm: t.criadoEm,
          situacao:
            t.situacao === "pendente"
              ? "disponivel"
              : t.situacao === "recebida"
                ? "usado"
                : "cancelado",
          caixa: t.caixaRotulo || "",
        };
      });
  }
  const malotePorLacre = (n: unknown) =>
    malotes().find(
      (m) => m.lacre.toLowerCase() === String(n).trim().toLowerCase(),
    ) || null;
  const lacreExiste = (n: unknown) =>
    estado.lacres.some(
      (l) => l.numero.toLowerCase() === String(n).trim().toLowerCase(),
    );
  const lacre = (n: string) =>
    estado.lacres.find((l) => l.numero === n) || null;

  /* ---------- Tesouraria: malote com lacre e envio sem lacre ---------- */

  function criarMalote({
    destino,
    especie,
    moedas,
    lacre: abertura,
    lacreFechamento,
    bolsas,
    criadoPor,
  }: {
    destino: string;
    especie: number;
    moedas: number;
    lacre: string;
    lacreFechamento: string;
    bolsas: string[];
    criadoPor: string;
  }) {
    const id = proximoId("tr", estado.transferencias);
    estado.transferencias.push({
      id,
      tipo: "malote",
      origem: "cofre",
      destino,
      valor: especie + moedas,
      especie,
      moedas,
      valorRecebido: null,
      lacre: abertura,
      lacreFechamento,
      bolsas: bolsas.slice(),
      situacao: "pendente",
      caixaId: null,
      criadoPor,
      criadoEm: hora(),
      observacao: "",
    });
    estado.lacres.push(
      {
        numero: abertura,
        tipo: "abertura",
        transferenciaId: id,
        situacao: "disponivel",
      },
      {
        numero: lacreFechamento,
        tipo: "fechamento",
        transferenciaId: id,
        situacao: "reservado",
      },
      ...bolsas.map((b) => ({
        numero: b,
        tipo: "sangria",
        transferenciaId: id,
        situacao: "disponivel",
      })),
    );
    return id;
  }
  /** Envio sem lacre (R-231): só com caixa aberto naquela conta; o operador confirma. Devolve erro (string) ou null. */
  function criarSemLacre({
    origem = "cofre",
    destino,
    especie,
    moedas,
    observacao,
    criadoPor,
  }: {
    origem?: string;
    destino: string;
    especie: number;
    moedas: number;
    observacao?: string;
    criadoPor: string;
  }) {
    if (
      estado.status !== "aberto" ||
      !estado.abertura ||
      estado.abertura.contaId !== destino
    )
      return (
        "O " +
        conta(destino).nome +
        " não tem caixa aberto. Sem caixa aberto o dinheiro vai pelo malote com lacre."
      );
    estado.transferencias.push({
      id: proximoId("tr", estado.transferencias),
      tipo: "sem_lacre",
      origem,
      destino,
      valor: especie + moedas,
      especie,
      moedas,
      valorRecebido: null,
      lacre: "",
      situacao: "pendente",
      caixaId: estado.abertura.caixaId,
      criadoPor,
      criadoEm: hora(),
      observacao: observacao || "",
    });
    return null;
  }

  /* ---------- Caixa vivo: abertura, sangria, recebimentos, fechamento ---------- */

  const pendentesSemLacre = () =>
    !vivo() || !estado.abertura
      ? []
      : estado.transferencias.filter(
          (t) =>
            t.tipo === "sem_lacre" &&
            t.situacao === "pendente" &&
            t.destino === estado.abertura!.contaId,
        );
  const sangriasDoCaixa = () =>
    !estado.abertura
      ? []
      : estado.transferencias.filter(
          (t) =>
            t.tipo === "sangria" &&
            t.caixaId === estado.abertura!.caixaId &&
            t.situacao !== "cancelada",
        );
  /** Bolsas de sangria ainda livres do malote com que este caixa abriu. */
  const bolsasLivres = () =>
    !estado.abertura
      ? []
      : estado.lacres
          .filter(
            (l) =>
              l.tipo === "sangria" &&
              l.transferenciaId === estado.abertura!.maloteId &&
              l.situacao === "disponivel",
          )
          .map((l) => l.numero);

  const novaVenda = (
    id: string,
    h: string,
    forma: VendaSemente[1],
    itens: ItemVendido[],
  ): Venda => {
    const valor = totalItens(itens);
    return {
      id,
      hora: h,
      valor,
      itens,
      formas: Array.isArray(forma) ? forma : ([[forma, valor]] as FormaPaga[]),
      descricao: itens.map(([p, q]) => q + "× " + p).join(", "),
    };
  };
  /**
   * Vendas do turno (P-66 item 1): as do caixa e, desde o INÍCIO DAS VENDAS (a primeira venda do PDV, lida na Abertura), as do PDV que
   * estavam sem caixa (entram sozinhas); o que ficou antes do início segue sem caixa. Na demonstração a primeira venda sem caixa cai
   * exatamente no início lido.
   */
  const vendasDoTurno = (abertura: Abertura) => {
    const inicio = Rp.min(abertura.abertoEm);
    const ancora = Rp.hhmm(inicio - S.vendasSemCaixa[0]![0]);
    const doCaixa = S.vendas.map(([m, forma, itens], i) =>
      novaVenda("V-" + (101 + i), somarMin(abertura.abertoEm, m), forma, itens),
    );
    const sem = S.vendasSemCaixa.map(([m, forma, itens], i) =>
      novaVenda("P-" + (901 + i), somarMin(ancora, m), forma, itens),
    );
    const porHora = (x: Venda, y: Venda) => Rp.min(x.hora) - Rp.min(y.hora);
    return {
      vendas: [...doCaixa, ...sem.filter((v) => Rp.min(v.hora) >= inicio)].sort(
        porHora,
      ),
      semCaixa: sem.filter((v) => Rp.min(v.hora) < inicio),
    };
  };
  const novoTurno = (abertura: Abertura): Turno => ({
    pdvLigado: true,
    parada: null,
    paradas: [],
    ...vendasDoTurno(abertura),
    saidas: [],
    comandas: S.comandas(abertura.pdv, dep.pdvs(), nomePdv),
    canceladas: S.canceladas.map((c) => ({
      ...c,
      hora: somarMin(abertura.abertoEm, c.min),
      valor: totalItens(c.itens),
      descricao: c.itens.map(([p, q]) => q + "× " + p).join(", "),
    })),
  });

  /** A Abertura confirma: o malote vira "recebida" (pelo CONTADO), o lacre é rompido e o turno nasce. */
  function abrirCaixa(abertura: DadosDaAbertura) {
    const m = transferencia(abertura.maloteId) as Transferencia;
    const caixaId = proximoId("cx", estado.fechamentos) + "-v";
    estado.abertura = { ...abertura, caixaId } as Abertura;
    m.situacao = "recebida";
    m.valorRecebido = abertura.valorInicial;
    m.caixaId = caixaId;
    m.caixaRotulo = abertura.pdv + " · " + abertura.turno;
    lacre(m.lacre)!.situacao = "usado";
    if (abertura.divergencia)
      estado.notificacoes.push({
        tipo: "quebra_caixa",
        titulo: "Divergência na abertura do caixa - " + abertura.responsavel,
        valor: abertura.divergencia,
        para: "Tesouraria",
      });
    estado.turno = novoTurno(estado.abertura);
    estado.status = "aberto";
    // A Gerência já mandou um reforço sem lacre: chega ao Turno para o operador confirmar ou recusar.
    estado.transferencias.push({
      id: proximoId("tr", estado.transferencias),
      tipo: "sem_lacre",
      origem: "cofre",
      destino: abertura.contaId,
      valor: 15000,
      especie: 10000,
      moedas: 5000,
      valorRecebido: null,
      lacre: "",
      situacao: "pendente",
      caixaId,
      criadoPor: "Patrícia Souza (Gerente)",
      criadoEm: abertura.abertoEm,
      observacao: "Reforço de troco para o movimento.",
    });
    // Mensagens vigentes da Gerência para a empresa ou para este PDV chegam a quem abre (nunca bloqueiam a abertura).
    estado.mensagens.forEach((m2) => {
      const vigente =
        !m2.encerrada &&
        (!m2.validade || new Date(m2.validade).getTime() > dep.agoraMs());
      const alcanca =
        m2.alvoTipo === "empresa" ||
        (m2.alvoTipo === "pdvs" && m2.pdvs.includes(abertura.pdv));
      if (
        vigente &&
        alcanca &&
        !m2.entregas.some((x) => x.pdv === abertura.pdv)
      )
        m2.entregas.push({
          operador: abertura.responsavel,
          pdv: abertura.pdv,
          situacao: "entregue",
        });
    });
  }

  /** Sangria = transferência do caixa ao Cofre: sai do caixa na hora, entra no Cofre quando a Tesouraria confirmar. */
  function registrarSangria({
    valor,
    especie,
    moedas,
    lacre: bolsa,
    obs,
    responsavel,
  }: {
    valor: number;
    especie: number;
    moedas: number;
    lacre: string;
    obs?: string;
    responsavel: string;
  }) {
    const a = estado.abertura as Abertura;
    estado.transferencias.push({
      id: proximoId("tr", estado.transferencias),
      tipo: "sangria",
      origem: a.contaId,
      destino: "cofre",
      valor,
      especie,
      moedas,
      valorRecebido: null,
      lacre: bolsa,
      situacao: "pendente",
      caixaId: a.caixaId,
      criadoPor: responsavel,
      criadoEm: hora(),
      observacao: obs || "",
    });
    lacre(bolsa)!.situacao = "usada_aguardando_conferencia";
  }

  type DadosDaSaida = {
    tipo: string;
    valor: number;
    descricao: string;
    forma: string;
  };
  /** O erro das regras comuns do lançamento (tipo, valor, descrição e forma), ou "". */
  const erroDaSaida = ({ tipo, valor, descricao, forma }: DadosDaSaida) => {
    if (!TIPOS_SAIDA.some(([k]) => k === tipo))
      return "Escolha o tipo do lançamento.";
    if (!valor || valor <= 0) return "Informe o valor, maior que zero.";
    const d = String(descricao || "").trim();
    if (d.length < 3 || d.length > 120)
      return "Descreva o lançamento (de 3 a 120 letras).";
    if (forma !== "dinheiro" && forma !== "outra")
      return "Escolha com o que foi pago.";
    return "";
  };
  /**
   * Despesa, mercadoria ou retirada do turno (P-66, só as telas). Só vale com o caixa aberto. Paga com dinheiro do caixa, desconta do
   * saldo e não passa do disponível (o operador recebe a recusa sem o número, contagem cega). Devolve a mensagem de erro ou null.
   */
  function registrarSaida(o: DadosDaSaida) {
    if (estado.status !== "aberto" || !estado.turno)
      return "O caixa não está aberto: não dá para lançar agora.";
    const erro = erroDaSaida(o);
    if (erro) return erro;
    if (o.forma === "dinheiro" && o.valor > resumo()!.saldoLivre)
      return "Valor acima do disponível no caixa.";
    estado.turno.saidas.push({
      id: proximoId("sd", estado.turno.saidas),
      tipo: o.tipo,
      valor: o.valor,
      descricao: String(o.descricao || "").trim(),
      forma: o.forma,
      hora: hora(),
      por: (estado.abertura as Abertura).responsavel,
    });
    return null;
  }
  const quemMexeu = () => dep.usuarioLogado() || "Administrador";
  function saidaCorrigivel(id: string, ciente: unknown) {
    if (!dep.ehAdministrador())
      return {
        erro: "Só o administrador corrige ou cancela lançamento do turno.",
      };
    if (estado.status !== "aberto" || !estado.turno)
      return {
        erro: "O caixa não está aberto: não dá para mexer no lançamento agora.",
      };
    const s = estado.turno.saidas.find((x) => x.id === id);
    if (!s) return { erro: "Lançamento não encontrado." };
    if (s.cancelada) return { erro: "Este lançamento já foi cancelado." };
    if (ciente !== true)
      return { erro: "Confirme que o lançamento foi lançado errado." };
    return { s };
  }
  /**
   * Corrige um lançamento do turno (P-66, Washington, 30/11/2026): só o administrador, ciente de que o lançamento foi errado. Guarda o que
   * era antes, quem corrigiu e a hora; mesmas regras do lançamento novo, contando o valor antigo de volta no teto. Devolve o erro ou null.
   */
  function corrigirSaida(id: string, o: DadosDaSaida & { ciente?: unknown }) {
    const r = saidaCorrigivel(id, o.ciente);
    if (r.erro || !r.s) return r.erro as string;
    const s = r.s;
    const erro = erroDaSaida(o);
    if (erro) return erro;
    const devolvido = s.forma === "dinheiro" ? s.valor : 0;
    if (o.forma === "dinheiro" && o.valor > resumo()!.saldoLivre + devolvido)
      return "Valor acima do disponível no caixa.";
    (s.correcoes = s.correcoes || []).push({
      de: {
        tipo: s.tipo,
        valor: s.valor,
        descricao: s.descricao,
        forma: s.forma,
      },
      por: quemMexeu(),
      em: hora(),
    });
    Object.assign(s, {
      tipo: o.tipo,
      valor: o.valor,
      descricao: String(o.descricao || "").trim(),
      forma: o.forma,
    });
    return null;
  }
  /** Cancela um lançamento do turno (administrador, ciente do erro). Fica na lista, marcado, e deixa de contar no saldo. */
  function cancelarSaida(id: string, ciente: unknown) {
    const r = saidaCorrigivel(id, ciente);
    if (r.erro || !r.s) return r.erro as string;
    r.s.cancelada = { por: quemMexeu(), em: hora() };
    return null;
  }
  /** Recebimento sem lacre: o operador confirma (entra no saldo) ou diz "Não recebi" (cancela; o dinheiro volta à origem). */
  function resolverRecebimento(id: string, recebi: unknown) {
    const t = transferencia(id) as Transferencia;
    t.situacao = recebi ? "recebida" : "cancelada";
    if (recebi) t.valorRecebido = t.valor;
  }
  /** Tesouraria confere uma transferência pendente: entra no destino e o lacre dela é dado como conferido/usado. */
  function confirmarTransferencia(id: string) {
    const t = transferencia(id) as Transferencia;
    t.situacao = "recebida";
    t.valorRecebido = t.valor;
    const l = t.lacre && lacre(t.lacre);
    if (l) l.situacao = t.tipo === "sangria" ? "conferida" : "usado";
  }
  const quemOpera = () =>
    ({
      tesoureiro: "Carla (Tesoureiro)",
      financeiro: "Financeiro",
      gerente: "Patrícia Souza (Gerente)",
    })[estado.perfil as "gerente"] || "Usuário";

  /** Transferência comum entre contas/locais. Nasce pendente; o dinheiro já sai da origem. Devolve erro ou null. */
  function criarTransferencia({
    origem,
    destino,
    especie,
    moedas,
    observacao,
  }: {
    origem: string;
    destino: string;
    especie: number;
    moedas: number;
    observacao?: string;
  }) {
    if (origem === destino)
      return "Conta de destino deve ser diferente da origem.";
    if (especie + moedas <= 0) return "Informe o dinheiro físico ou as moedas.";
    if (saldoConta(origem) < especie + moedas)
      return (
        "Saldo insuficiente em " +
        conta(origem).nome +
        ": não existe transferência sem fundo na origem."
      );
    estado.transferencias.push({
      id: proximoId("tr", estado.transferencias),
      tipo: "comum",
      origem,
      destino,
      valor: especie + moedas,
      especie,
      moedas,
      valorRecebido: null,
      lacre: "",
      situacao: "pendente",
      caixaId: null,
      criadoPor: quemOpera(),
      criadoEm: hora(),
      observacao: observacao || "",
      recusas: [],
    });
    return null;
  }

  /**
   * Conferência ESTRITA do retorno do caixa (sangria e retorno final): valor, dinheiro, moedas e lacre precisam bater com o declarado.
   * Qualquer diferença NÃO confirma: devolve { divergente } e o caminho é recusarConferencia.
   */
  function conferirTransferencia(
    id: string,
    {
      especie,
      moedas,
      lacre: informado,
    }: { especie: number; moedas: number; lacre: unknown },
  ) {
    const t = transferencia(id);
    if (!t || t.situacao !== "pendente")
      return { erro: "Transferência não está pendente de confirmação." };
    if (t.tipo === "sem_lacre")
      return {
        erro: "Dinheiro sem lacre é confirmado pelo operador, em Recebimentos pendentes na tela do Caixa.",
      };
    if (t.tipo === "malote")
      return {
        erro: "O malote para o PDV só é recebido pela abertura do caixa, usando o lacre do malote.",
      };
    if (t.tipo === "comum") {
      confirmarTransferencia(id);
      return {};
    }
    if (
      especie + moedas !== t.valor ||
      especie !== t.especie ||
      moedas !== t.moedas ||
      String(informado || "").trim() !== t.lacre
    ) {
      return {
        divergente: true,
        erro: "Conferência divergente: registre a recusa com o motivo.",
      };
    }
    confirmarTransferencia(id);
    return {};
  }
  /**
   * Recusa da conferência. Sem "encerrar" a transferência continua pendente e a tentativa fica registrada; com "encerrar" ela vira
   * divergente (estado final): o CONTADO entra no destino e a falta vira quebra (R-183). Contado acima do declarado exige confirmar a sobra.
   */
  function recusarConferencia(
    id: string,
    {
      motivo,
      especie,
      moedas,
      lacre: informado,
      encerrar,
      sobraConfirmada,
    }: {
      motivo: string;
      especie: number;
      moedas: number;
      lacre: unknown;
      encerrar?: unknown;
      sobraConfirmada?: unknown;
    },
  ) {
    const t = transferencia(id);
    if (
      !t ||
      t.situacao !== "pendente" ||
      !["sangria", "retorno_final"].includes(t.tipo)
    )
      return { erro: "Registro não encontrado." };
    if (!String(motivo || "").trim())
      return { erro: "Informe o motivo da recusa." };
    const contado = especie + moedas;
    if (encerrar && contado > t.valor && !sobraConfirmada)
      return {
        erro: "Contagem acima do declarado: confirme a sobra para encerrar a divergência.",
      };
    t.recusas = t.recusas || [];
    t.recusas.push({
      motivo: motivo.trim(),
      contado,
      especie,
      moedas,
      lacre: String(informado || "").trim(),
      por: quemOpera(),
      em: hora(),
      encerrou: Boolean(encerrar),
    });
    estado.notificacoes.push({
      tipo: "transferencia_divergencia",
      titulo:
        "Conferência recusada - " +
        (t.tipo === "sangria" ? "sangria " : "retorno final ") +
        t.lacre,
      valor: contado - t.valor,
      para: "Tesouraria",
    });
    if (!encerrar) return {};
    t.situacao = "divergente";
    t.valorRecebido = contado;
    const l = lacre(t.lacre);
    if (l) l.situacao = t.tipo === "sangria" ? "conferida" : "usado";
    if (contado < t.valor) {
      estado.quebras.push({
        transferenciaId: t.id,
        valor: contado - t.valor,
        motivo: motivo.trim(),
        por: quemOpera(),
        em: hora(),
      });
      estado.notificacoes.push({
        tipo: "quebra_caixa",
        titulo: "Quebra na conferência - " + t.lacre,
        valor: contado - t.valor,
        para: "Tesouraria",
      });
    }
    return {};
  }
  /** Ajuste de saldo da conta (doc 72): imutável (saldo anterior, desejado, diferença, motivo, autor). Devolve erro ou null. */
  function ajustarSaldo(
    contaId: string,
    desejado: number | null,
    motivo: unknown,
  ) {
    if (!pode("ajustarSaldo"))
      return "Somente o Tesoureiro (ou o administrador) pode ajustar saldo de conta.";
    if (desejado === null) return "Informe o saldo desejado.";
    if (String(motivo || "").trim().length < 5)
      return "Informe uma justificativa com pelo menos 5 caracteres.";
    const atual = saldoConta(contaId);
    if (desejado === atual) return "A conta já está com o saldo informado.";
    estado.lancamentos.push({
      contaId,
      tipo: "ajuste",
      valor: desejado - atual,
      ref: "ajuste-" + (estado.lancamentos.length + 1),
      motivo: String(motivo).trim(),
      por: quemOpera(),
      em: hora(),
      saldoAnterior: atual,
      saldoPosterior: desejado,
    });
    return null;
  }

  /** Valores derivados do caixa vivo (a casca calcula aqui; no servidor virá pronto). */
  function resumo() {
    const t = estado.turno;
    const a = estado.abertura;
    if (!t || !a) return null;
    const porForma = new Map<string, { valor: number; qtd: number }>();
    let entradas = 0;
    t.vendas.forEach((v) => {
      entradas += v.valor;
      v.formas.forEach(([forma, valor]) => {
        const x = porForma.get(forma) || { valor: 0, qtd: 0 };
        x.valor += valor;
        x.qtd += 1;
        porForma.set(forma, x);
      });
    });
    const recebido = estado.transferencias
      .filter(
        (x) =>
          x.tipo === "sem_lacre" &&
          x.situacao === "recebida" &&
          x.destino === a.contaId &&
          x.caixaId === a.caixaId,
      )
      .reduce((s, x) => s + x.valor, 0);
    const sangrias = sangriasDoCaixa().reduce((s, x) => s + x.valor, 0);
    const saldo = saldoConta(a.contaId);
    return {
      entradas,
      porForma: [...porForma].map(([f, x]): [string, number, number] => [
        f,
        x.valor,
        x.qtd,
      ]),
      recebido,
      sangrias,
      saidasDinheiro: saidasDinheiro(),
      saldo,
      saldoLivre: Math.max(0, saldo),
      pendentes: pendentesSemLacre(),
    };
  }

  const novoFechamento = () => {
    const a = estado.abertura as Abertura;
    return {
      etapa: 1,
      gerente: "",
      gerenteOk: false,
      corte: hora(),
      contagem: { especie: "", moedas: "", registrada: null }, // registrada = { total, esperado, diferenca, correcoes[] }
      folha: {
        anexo: null,
        campos: null,
        travados: true,
        correcao: "",
        periodoDe: "",
      },
      relatorioGerado: false,
      // Maquininhas do caixa (P-66): a da abertura e quantas mais forem usadas; a SOMA dos relatórios tem de bater com o cartão vendido.
      maq: {
        itens: [
          {
            id: a.maquininhaId,
            rotulo: a.maquininha,
            comprovante: null,
            valores: null,
          },
        ],
      },
      folhaFechamento: null,
      lacre: "",
      observacao: "",
      resultado: null,
    };
  };
  /** "Encerrar vendas": grava o corte e abre o fechamento (sem volta). */
  function iniciarFechamento() {
    estado.status = "em_fechamento";
    estado.fechamento = novoFechamento();
  }

  /** Conclui o fechamento (regras do `fecharCaixa` do principal, na ordem do servidor). Devolve erro (string) ou null. */
  function fecharCaixa({
    lacre: lacreInformado,
    observacao,
  }: {
    lacre: string;
    observacao?: string;
  }) {
    const f = estado.fechamento;
    const a = estado.abertura as Abertura;
    if (estado.status !== "em_fechamento" || !f)
      return "Inicie o fechamento e conclua os relatórios antes de fechar o caixa.";
    const t = estado.turno as Turno;
    if (t.pdvLigado === false)
      return "Registre o retorno do computador do PDV antes de fechar o caixa.";
    if (lacreInformado !== a.lacreFechamento)
      return "O lacre informado não corresponde ao lacre de fechamento reservado no malote.";
    if (!f.folhaFechamento)
      return "Anexe ao menos uma foto da folha de fechamento antes de fechar o caixa.";
    if (!f.relatorioGerado)
      return "Gere o relatório completo de vendas antes de fechar o caixa.";
    if (!f.contagem.registrada)
      return "Informe a contagem física (cédulas e moedas) em Vendas e gere o relatório antes de fechar o caixa.";
    if (f.maq.itens.some((i) => !i.comprovante))
      return "Anexe o relatório de cada maquininha antes de fechar o caixa.";
    if (pendentesSemLacre().length)
      return "Há dinheiro sem lacre aguardando confirmação neste caixa. Confirme o recebimento ou marque “Não recebi” antes de fechar.";
    const r = resumo()!;
    const esperado = r.saldo; // recalculado no fechamento, como no servidor
    if (esperado < 0)
      return "O saldo físico calculado está negativo. Revise as saídas físicas antes de fechar o caixa.";
    const reg = f.contagem.registrada;
    const contado = reg.total;
    const diferenca = diferencaDe(contado, esperado);
    if (diferenca !== 0 && !String(observacao || "").trim())
      return "Observação obrigatória quando a contagem física do fechamento divergir.";
    // A quebra é aceita na etapa 4, logo abaixo do alerta da falta: sem o aceite do valor atual, não fecha.
    if (
      diferenca < 0 &&
      !(f.quebraAceita && f.quebraAceita.valor === -diferenca)
    )
      return "Aceite a quebra na etapa Fechamento antes de fechar o caixa.";
    const id = a.caixaId;
    const retornoId =
      contado > 0 ? proximoId("tr", estado.transferencias) : null;
    // As vendas em dinheiro e a quebra/sobra passam a lançamentos da conta; o contado sai como retorno final ao Cofre (pendente).
    estado.lancamentos.push(
      { contaId: a.contaId, tipo: "vendas", valor: vendasDinheiro(), ref: id },
      { contaId: a.contaId, tipo: "saidas", valor: -saidasDinheiro(), ref: id },
      { contaId: a.contaId, tipo: "fechamento", valor: diferenca, ref: id },
    );
    if (retornoId)
      estado.transferencias.push({
        id: retornoId,
        tipo: "retorno_final",
        origem: a.contaId,
        destino: "cofre",
        valor: contado,
        especie: reg.especie,
        moedas: reg.moedas,
        valorRecebido: null,
        lacre: lacreInformado,
        situacao: "pendente",
        caixaId: id,
        criadoPor: a.responsavel,
        criadoEm: hora(),
        observacao: "",
      });
    lacre(lacreInformado)!.situacao = "usado";
    const registro: Fechado = {
      id,
      codigo: a.codigo || "",
      grupo: a.grupoNome || "",
      subgrupo: a.subgrupoNome || "",
      data: dep.hoje(),
      pdv: a.pdv,
      turno: a.turno,
      contaId: a.contaId,
      operador: a.responsavel,
      operadorId: a.usuarioId || "",
      operadorColaboradorId: a.colaboradorId || "",
      supervisor: f.gerente || a.supervisor,
      supervisorId: f.gerenteId || "",
      abertura: a.abertoEm,
      fechamento: hora(),
      fechadoPor: a.responsavel,
      entradas: r.entradas,
      transfEntrada: a.valorInicial + r.recebido,
      transfSaida: r.sangrias,
      esperado,
      contado,
      diferenca,
      lacreFechamento: lacreInformado,
      lacreReservado: a.lacreFechamento,
      observacao: String(observacao || "").trim(),
      retornoId,
      conferencias: [],
      anexos: { folha: 1, creare: 1, comprovantes: 1 },
      desta_sessao: true,
      // Retrato do que o dossiê mostra (a tela de Fechamentos não lê o turno vivo, que some ao recomeçar).
      contagem: {
        especie: reg.especie,
        moedas: reg.moedas,
        total: contado,
        correcoes: reg.correcoes.slice(),
      },
      folha: {
        campos: { ...f.folha.campos },
        correcao: f.folha.correcao.trim(),
      },
      maquininha: Object.fromEntries(
        Object.entries(somaMaquininhas(f.maq)).map(([k, v]) => [k, reais(v)]),
      ),
      maquininhas: f.maq.itens.map((i) => ({
        rotulo: i.rotulo,
        desde: i.desde || "",
        motivo: i.motivo || "",
        valores: { ...i.valores },
      })),
      pdvForma: Object.fromEntries(
        ["Crédito", "Débito", "Dinheiro", "Pix", "Voucher"].map((n) => [
          n,
          (r.porForma.find((x) => x[0] === n) || [n, 0])[1],
        ]),
      ),
      paradas: t.paradas.map((p) => ({ ...p })),
      canceladas: t.canceladas.length,
      pelaPrimeiraVenda: Boolean(a.pelaPrimeiraVenda),
      saidas: t.saidas.map((s) => ({ ...s })),
      periodoFolha: f.folha.periodoDe,
    };
    estado.fechamentos.unshift(registro);
    // O aceite dado na etapa 4 já lança a quebra como despesa de colaborador (DES - Quebra de caixa), com a hora em que foi dado.
    if (diferenca < 0) aceitarQuebra(id, f.quebraAceita!.em);
    // Notificações como no principal: falta = quebra + aviso; sobra = só aviso.
    if (diferenca < 0)
      estado.notificacoes.push({
        tipo: "quebra_caixa",
        titulo: "Quebra de caixa - " + a.responsavel,
        valor: diferenca,
        para: "Tesouraria",
      });
    if (diferenca > 0)
      estado.notificacoes.push({
        tipo: "transferencia_divergencia",
        titulo: "Sobra na conferência de fechamento - " + a.responsavel,
        valor: diferenca,
        para: "Tesouraria",
      });
    f.resultado = registro;
    estado.status = "fechado";
    return null;
  }

  /**
   * Monitor de comandas (P-66, item 4.5): a média é de todas as comandas pagas; as acima dela geram alerta. O histórico do Caixa 1 guarda
   * cada comanda excedida uma vez só (chave PDV + número), com a hora em que o alerta foi visto.
   */
  function alertasDeComandas() {
    const t = estado.turno;
    const a = estado.abertura;
    if (!t || !a || !t.comandas) return null;
    const media = Comandas.tempoMedio(t.comandas);
    const todas = Comandas.excedidas(t.comandas, S.COMANDAS_AGORA, media);
    todas.forEach((c) => {
      const chave = c.pdv + "#" + c.numero;
      if (!estado.alertasComandas.some((x) => x["chave"] === chave))
        estado.alertasComandas.push({
          chave,
          numero: c.numero,
          pdv: c.pdv,
          minutos: Comandas.minutosDe(c, S.COMANDAS_AGORA),
          media,
          texto: Comandas.textoAlerta(c, media as number),
          em: hora(),
        });
    });
    return {
      media,
      desteCaixa: todas.filter((c) => c.pdv === a.pdv),
      todas,
      historico: estado.alertasComandas,
    };
  }
  /** O Caixa 1 (caixa principal) é o do PDV 1: ele recebe os alertas de comanda de todos os caixas. */
  const caixaPrincipal = () =>
    Boolean(estado.abertura) && estado.abertura!.pdv === nomePdv(1);
  /** Fechamento às cegas (padrão) ou normal: escolhido no cadastro do subgrupo e guardado na abertura. */
  const aCegas = () => !estado.abertura || estado.abertura.aCegas !== false;

  /** Quem pode aceitar a quebra: só a conta de quem abriu o caixa. Devolve o erro em texto ou null. */
  function podeAceitarQuebra() {
    const a = estado.abertura;
    const eu = dep.usuarioSessao();
    if (a && a.usuarioId && eu.id && a.usuarioId !== eu.id)
      return "Só quem abriu o caixa pode aceitar a quebra.";
    return null;
  }
  /**
   * O operador aceita a quebra do fechamento (P-66, item 4.7): a falta é lançada como despesa de colaborador do tipo "Quebra de caixa",
   * com o nome de quem operou e a data, para desconto no fim do mês (só em memória). Só a conta que abriu o caixa aceita; aceitar duas vezes
   * não lança duas vezes; sobra não gera despesa.
   */
  function aceitarQuebra(caixaId: string, quando?: string) {
    const r = estado.fechamentos.find((x) => x.id === caixaId);
    if (!r) return "Fechamento não encontrado.";
    if (!(r.diferenca < 0)) return "Este fechamento não teve quebra.";
    if (r.quebraAceita) return null;
    const eu = dep.usuarioSessao();
    if (r.operadorId && eu.id && r.operadorId !== eu.id)
      return "Só quem abriu o caixa pode aceitar a quebra.";
    const despesa = {
      id: proximoId("dc", estado.despesasColaborador),
      caixaId,
      tipo: "Quebra de caixa",
      colaborador: r.operador,
      usuarioId: r.operadorId || "",
      colaboradorId: r.operadorColaboradorId || "",
      valor: -r.diferenca,
      data: r.data,
      desconto: "fim do mês",
    };
    estado.despesasColaborador.push(despesa);
    r.quebraAceita = {
      por: r.operador,
      em: quando || hora(),
      despesaId: despesa.id,
    };
    return null;
  }

  /** Todos os caixas, vivos e fechados, para os monitores (Gerente/Financeiro). */
  function caixas() {
    const l: Record<string, unknown>[] = estado.fechamentos.map((h) => ({
      ...h,
      situacao: "fechado",
      saldo: 0,
    }));
    if (vivo() && estado.abertura) {
      const r = resumo()!;
      const a = estado.abertura;
      l.unshift({
        id: a.caixaId,
        codigo: a.codigo || "",
        data: dep.hoje(),
        pdv: a.pdv,
        turno: a.turno,
        contaId: a.contaId,
        operador: a.responsavel,
        abertura: a.abertoEm,
        fechamento: "",
        entradas: r.entradas,
        transfEntrada: a.valorInicial + r.recebido,
        transfSaida: r.sangrias,
        saldo: r.saldo,
        situacao: estado.status,
        sessao: true,
      });
    }
    estado.caixasFicticios.forEach((c) =>
      l.unshift({ ...c, data: dep.hoje(), fechamento: "" }),
    );
    return l;
  }
  /** Caixas ABERTOS agora (o monitor da Gerência não mostra os em fechamento). */
  const caixasAbertos = () =>
    caixas().filter((c) => c["situacao"] === "aberto");

  /** Recomeça a demonstração inteira; cada tela limpa o que guardou ao se registrar em aoReiniciar. O objeto do estado é o mesmo. */
  function reiniciar() {
    Object.assign(estado, base());
    reinicios.forEach((f) => f());
  }
  const aoReiniciar = (f: () => void) => {
    reinicios.push(f);
  };

  /* ---------- Início das vendas = a primeira venda do PDV (antes em dist/caixa/inicio-vendas.js) ---------- */

  const semCaixa = () => (estado.turno ? estado.turno.semCaixa : []);
  /** Fechamento do caixa anterior do mesmo PDV no mesmo dia, em minutos (o piso do início); null se não houve. */
  function pisoCaixaAnterior(pdv: string) {
    const hoje = dep.hoje();
    const horas = estado.fechamentos
      .filter((h) => h.pdv === pdv && h.data === hoje && h.fechamento)
      .map((h) => Rp.min(h.fechamento));
    return horas.length ? Math.max(...horas) : null;
  }
  /** Primeira venda do PDV (com ou sem caixa) no turno: é o "Período de" que a folha do CREARE imprime. */
  function primeiraVendaPdv() {
    const t = estado.turno;
    if (!t) return "";
    const horas = [...t.vendas, ...t.semCaixa].map((v) => Rp.min(v.hora));
    return horas.length ? Rp.hhmm(Math.min(...horas)) : "";
  }
  /** Compara o início da folha com o início das vendas (só aviso; tolerância de 2 min). */
  function compararFolha(periodo: string) {
    if (!Rp.horaValida(periodo) || !estado.abertura) return null;
    const inicio = estado.abertura.abertoEm;
    const diff = Rp.min(periodo) - Rp.min(inicio);
    return {
      periodo,
      inicio,
      diff,
      confere: Math.abs(diff) <= TOLERANCIA_FOLHA_MIN,
      antes: diff < -TOLERANCIA_FOLHA_MIN,
      depois: diff > TOLERANCIA_FOLHA_MIN,
    };
  }
  /** Total das vendas ainda sem caixa numa forma de pagamento ("Dinheiro", "Pix"…); sem nome, soma tudo. */
  function totalSemCaixa(forma?: string) {
    return semCaixa().reduce(
      (s, v) =>
        s +
        v.formas
          .filter((f) => !forma || f[0] === forma)
          .reduce((x, f) => x + f[1], 0),
      0,
    );
  }

  return {
    COR,
    COR_TEXTO,
    PERFIS,
    estado,
    pode,
    moeda,
    centavos,
    hora,
    somarMin,
    totalItens,
    nomePdv,
    conta,
    saldoConta,
    contaDoPosto,
    transferencia,
    malotes,
    malotePorLacre,
    lacreExiste,
    lacre,
    bolsasLivres,
    pendentesSemLacre,
    sangriasDoCaixa,
    criarMalote,
    criarSemLacre,
    abrirCaixa,
    registrarSangria,
    resolverRecebimento,
    confirmarTransferencia,
    quemOpera,
    criarTransferencia,
    conferirTransferencia,
    recusarConferencia,
    ajustarSaldo,
    resumo,
    iniciarFechamento,
    fecharCaixa,
    diferencaDe,
    caixas,
    caixasAbertos,
    somaMaquininhas,
    registrarSaida,
    corrigirSaida,
    cancelarSaida,
    ehAdministrador: () => dep.ehAdministrador(),
    podeAceitarQuebra,
    TIPOS_SAIDA,
    alertasDeComandas,
    caixaPrincipal,
    comandasAgora: S.COMANDAS_AGORA,
    aCegas,
    aceitarQuebra,
    vendasDinheiro,
    reiniciar,
    aoReiniciar,
    situacaoDe,
    ROTULO_SITUACAO,
    TOM_SITUACAO,
    TOLERANCIA_FOLHA_MIN,
    pisoCaixaAnterior,
    horaDeAbertura: Rp.horaDeAbertura,
    primeiraVendaPdv,
    compararFolha,
    totalSemCaixa,
  };
}

export type MotorDoCaixa = ReturnType<typeof criarMotor>;
