import { flushSync } from "react-dom";
import { clinicasDaGuia, preparosDaGuia } from "@cicluz/shared/dp/tipos-exame.ts";
import { criarLoja } from "../../site/loja.ts";
import { dataBR, hoje, lerData } from "../../site/formato.ts";
import { site, type CicluzPeople, type CicluzUniformUI, type Pessoa } from "../../site/globais.ts";
import { tiposDeExame } from "../tipos-exame/controle.ts";
import { criarAso } from "./aso.ts";
import { criarEmpresa } from "./empresa.ts";
import { criarCampos, INICIAL, type CampoDeTexto, type EstadoExames, type JanelaExame } from "./estado.ts";
import * as R from "./regras.ts";
import { criarResultado } from "./resultado.ts";
import type { ExameGravado, GuiaDeExame } from "./tipos.ts";

// Controle de DES - Emissão da Guia e DES - Resultado de Exames: o estado das raízes React (as duas telas e o <form> da guia, que o
// site leva para a janela de edição) e os passos que o antigo dist/exams.js fazia. O estado e os campos estão em estado.ts, a empresa
// da guia em empresa.ts e o que vem depois da guia em resultado.ts. O preparo e a clínica de cada exame vêm de DES - Tipos de Exame.

export type ControleExames = ReturnType<typeof criarControle>;
type Canal = "email" | "whatsapp" | "sms";

/** A assinatura desenhada é só demonstração: fica na memória, nunca no aparelho. */
const assinaturas = new Map<string, string>();

export function criarControle(P: CicluzPeople, U: CicluzUniformUI, form: HTMLFormElement) {
  const w = site();
  const PH = w.CicluzPhoneBR!,
    F = w.CicluzFieldRules!;
  const loja = criarLoja<EstadoExames>(INICIAL);
  const campos = criarCampos();
  type Texto = CampoDeTexto;
  const ler = (c: Texto) => campos[c].current?.value ?? "";
  const escrever = (c: Texto, v: string) => {
    if (campos[c].current) campos[c].current.value = v;
  };
  const iso = (c: Texto) => lerData(ler(c));
  const porData = (c: Texto, d: string | null | undefined) => {
    const t = dataBR(d);
    escrever(c, t === "—" ? "" : t);
  };
  const assinatura = { suja: false };
  let enviarDepois: Canal | "" = "";

  // Síncrono, como o JavaScript antigo: quem chama (o site, a janela de edição) já encontra o formulário desenhado.
  const mudar = (parcial: Partial<EstadoExames>) => flushSync(() => loja.mudar(parcial));
  const repintarGuia = () => mudar({ guia: loja.ler().guia + 1 });
  /** Relê as pessoas do site e refaz o histórico (renderHistory do antigo). */
  function repintar() {
    P.load();
    mudar({ versao: loja.ler().versao + 1 });
  }
  const exames = () => P.get().exams as unknown as ExameGravado[];
  const unidade = (chave: string | null | undefined) => R.unidadeDe(w.CicluzProviders, chave);
  const whatsappOficial = () => w.CicluzGP?.officialWhatsapp?.() || "";
  /** O que fazer antes de cada exame da guia (DES - Tipos de Exame). */
  const preparos = (e: GuiaDeExame) =>
    preparosDaGuia(tiposDeExame.loja.ler().tipos, R.tipoBonito(e.type), e.complementaryList || []);
  const mensagem = (e: GuiaDeExame) =>
    R.mensagem(e, unidade(e.unit), e.personName || P.byId(e.personId)?.name || "", whatsappOficial(), preparos(e));

  /** A guia como está no formulário (currentDraft do antigo). */
  function rascunho(): GuiaDeExame {
    const e = loja.ler();
    const p = P.byId(e.pessoa);
    return {
      personId: e.pessoa,
      personName: p?.name || "",
      company: {
        name: e.empresa.trim(),
        cnpj: R.soCnpj(ler("cnpj")),
        authorizer: ler("autorizador").trim(),
        authorizerPhone: PH.digits(ler("telefoneAutorizador")),
      },
      snapshot: {
        birthDate: iso("nascimento"),
        cpf: ler("cpf").replace(/\D/g, ""),
        rg: ler("rg").trim(),
        sector: ler("setor").trim(),
        jobName: ler("cargo").trim(),
        admissionDate: iso("admissao"),
      },
      change: { sector: ler("novoSetor").trim(), jobName: e.novoCargo, cbo: ler("cbo").trim() },
      whatsapp: PH.digits(ler("whatsapp")),
      type: e.tipo,
      complementary: e.complementar,
      complementaryList: e.complementar === "SIM" ? e.marcados : [],
      unit: e.unidade,
      date: iso("dia"),
      time: ler("hora"),
      scheduleStatus: e.agenda,
      referrer: { name: ler("encaminhador").trim(), date: iso("encaminhamento") },
    };
  }
  /** A assinatura para a guia: o desenho, se houver. */
  const imagemDaAssinatura = () => (assinatura.suja ? campos.assinatura.current?.toDataURL() || null : null);

  // ---------- Partes da guia ----------
  /** O bloco da troca de função aparece para MUDANÇA DE FUNÇÃO ou quando já tem valores (paintType do antigo). */
  const pintarTipo = () =>
    mudar({
      mudanca: loja.ler().tipo === "MUDANÇA DE FUNÇÃO" || !!(loja.ler().novoCargo || ler("novoSetor") || ler("cbo")),
    });
  function limparAssinatura() {
    const c = campos.assinatura.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
    assinatura.suja = false;
  }
  const empresa = criarEmpresa({ P, loja, mudar, ler, escrever, repintarGuia });
  /** Prestador e endereço do exame (fillProviders do antigo): o prestador da chave, ou o que já estava escolhido. */
  function preencherPrestador(chave: string) {
    const PR = w.CicluzProviders;
    const r = chave && PR ? PR.resolve(chave) : null;
    const manter = r ? r.provider.id : loja.ler().prestador;
    const prestador = R.opcoesDePrestador(PR, chave).some((o) => o.valor === manter) ? manter : "";
    const opcoes = R.opcoesDeEndereco(PR, prestador, chave);
    mudar({ prestador, chaveOriginal: chave, unidade: R.enderecoEscolhido(PR, opcoes, chave) });
  }
  const escolherPrestador = (id: string) => {
    mudar({ prestador: id, chaveOriginal: "", unidade: "" });
    repintarGuia();
  };
  /** As clínicas cadastradas para os exames desta guia. */
  const clinicas = () => {
    const e = rascunho();
    return clinicasDaGuia(tiposDeExame.loja.ler().tipos, R.tipoBonito(e.type), e.complementaryList);
  };
  /** Ao chegar na etapa da clínica: sem prestador escolhido e com uma clínica só no cadastro dos exames, ela já vem. */
  function sugerirClinica() {
    const [unica, outra] = clinicas();
    if (loja.ler().prestador || !unica || outra) return;
    if (R.opcoesDePrestador(w.CicluzProviders, "").some((o) => o.valor === unica.prestadorId))
      escolherPrestador(unica.prestadorId);
  }

  function escolherPessoa(id: string) {
    mudar({ pessoa: id });
    const p = P.byId(id);
    if (!p) return;
    porData("nascimento", p.birthDate || "");
    escrever("cpf", p.cpf ? F.cpfMask(p.cpf) : "");
    escrever("rg", p.rg || "");
    escrever("setor", p.sector || "");
    escrever("cargo", p.jobName || "");
    porData("admissao", p.admissionDate || "");
    escrever("whatsapp", p.whatsapp ? PH.mask(p.whatsapp) : "");
    if (!loja.ler().tipo && p.status === "CANDIDATO") mudar({ tipo: "ADMISSIONAL" });
    // Guia nova sem complementares escolhidos: vem a sugestão da vaga da pessoa ou do cargo dela (exames por cargo e da vaga).
    const e = loja.ler();
    const daVez = !e.editando && !e.marcados.length ? w.CicluzExamesCargo?.sugestao(p.jobKey, p.postoId) : null;
    // Exame desativado em DES - Tipos de Exame não entra em guia nova.
    const sug = daVez?.filter((n) => !tiposDeExame.desativado(n));
    if (sug?.length) mudar({ complementar: "SIM", marcados: sug, pintura: e.pintura + 1 });
    pintarTipo();
    repintarGuia();
  }
  const marcar = (opcao: string, ligado: boolean) => {
    const m = loja.ler().marcados.filter((o) => o !== opcao);
    mudar({ marcados: ligado ? [...m, opcao] : m });
  };
  /** "Adicionar opção": o exame novo entra no cadastro de DES - Tipos de Exame, só com o nome, e já fica marcado na guia. */
  async function acrescentarOpcao() {
    const v = ler("novaOpcao").trim();
    if (!v) return;
    const r = await tiposDeExame.acrescentar(v);
    if ("erro" in r) return mudar({ erro: r.erro });
    const e = loja.ler();
    mudar({ erro: "", marcados: [...e.marcados.filter((o) => o !== r.nome), r.nome], pintura: e.pintura + 1 });
    escrever("novaOpcao", "");
    repintarGuia();
  }

  // ---------- Abrir, limpar, editar ----------
  function resetar() {
    U.closeEditor(form);
    for (const c of [
      "cnpj",
      "autorizador",
      "telefoneAutorizador",
      "cpf",
      "rg",
      "setor",
      "cargo",
      "whatsapp",
      "novoSetor",
      "cbo",
      "encaminhador",
      "hora",
      "nascimento",
      "admissao",
      "dia",
    ] as const)
      escrever(c, "");
    porData("encaminhamento", hoje());
    limparAssinatura();
    const e = loja.ler();
    mudar({
      editando: null,
      titulo: "Novo encaminhamento",
      empresa: "",
      pessoa: "",
      tipo: "",
      complementar: "",
      marcados: [],
      pintura: e.pintura + 1,
      prestador: "",
      agenda: "Pendente",
      novoCargo: "",
      erro: "",
      menuEnvio: false,
      passo: R.ETAPA.pessoa,
    });
    preencherPrestador("");
    empresa.empresaDaSessao();
    pintarTipo();
    repintarGuia();
  }
  /** A janela da guia (a do site) no padrão de referência: o cabeçalho na cor da tela e o cartão de etapas por cima dele. */
  function abrirNaJanela(titulo: string) {
    U.openEditor(form, titulo, resetar);
    // A janela é criada a cada abertura (e some ao fechar): ganha as classes da janela do padrão (compras.css só vale dentro delas).
    form.closest("dialog")?.classList.add("compras-dialog", "largo", "compras-form-padrao");
    (w as { CicluzComprasUI?: { topoDoCartao?(no: HTMLElement): void } }).CicluzComprasUI?.topoDoCartao?.(form);
  }
  function novo() {
    resetar();
    mudar({ aviso: "" });
    abrirNaJanela("Novo encaminhamento de exame");
  }
  function editar(x: ExameGravado) {
    mudar({
      editando: x.id,
      titulo: "Editar encaminhamento de " + x.personName,
      empresa: x.company.name,
      pessoa: x.personId,
      tipo: x.type,
      complementar: x.complementary,
      marcados: x.complementaryList || [],
      pintura: loja.ler().pintura + 1,
      novoCargo: x.change.jobName,
      agenda: x.scheduleStatus,
    });
    escrever("cnpj", x.company.cnpj ? R.mascaraCnpj(x.company.cnpj) : "");
    escrever("autorizador", x.company.authorizer);
    escrever("telefoneAutorizador", x.company.authorizerPhone ? PH.mask(x.company.authorizerPhone) : "");
    porData("nascimento", x.snapshot.birthDate);
    escrever("cpf", x.snapshot.cpf ? F.cpfMask(x.snapshot.cpf) : "");
    escrever("rg", x.snapshot.rg);
    escrever("setor", x.snapshot.sector);
    escrever("cargo", x.snapshot.jobName);
    porData("admissao", x.snapshot.admissionDate);
    escrever("whatsapp", x.whatsapp ? PH.mask(x.whatsapp) : "");
    escrever("novoSetor", x.change.sector);
    escrever("cbo", x.change.cbo);
    preencherPrestador(x.unit);
    porData("dia", x.date);
    escrever("hora", x.time);
    escrever("encaminhador", x.referrer.name);
    porData("encaminhamento", x.referrer.date);
    limparAssinatura();
    const s = assinaturas.get(x.id);
    if (s) {
      const img = new Image();
      img.onload = () => {
        campos.assinatura.current?.getContext("2d")?.drawImage(img, 0, 0);
        assinatura.suja = true;
        repintarGuia();
      };
      img.src = s;
    }
    pintarTipo();
    // Editando, a guia abre na revisão (como o Novo cliente): tudo à vista, e o anel leva a qualquer etapa.
    mudar({
      erro: "",
      aviso: "Editando o encaminhamento. O resultado é registrado em DES - Resultado de Exames.",
      passo: R.ETAPA.revisao,
    });
    repintarGuia();
    abrirNaJanela(loja.ler().titulo);
  }

  /** window.showExams: prepara a tela; devolve se a guia deve abrir já preenchida (com a pessoa ou o tipo). */
  function abrir(o: { personId?: string; type?: string } = {}) {
    P.load();
    resetar();
    mudar({ aviso: "" });
    if (o.personId) {
      mudar({ pessoa: "" });
      escolherPessoa(o.personId);
    }
    if (o.type) mudar({ tipo: o.type });
    // Demissional aberto pelo desligamento: a empresa e o CNPJ vêm do último exame da pessoa, quando existe.
    if (o.type === "DEMISSIONAL" && o.personId) {
      const ultimo = exames()
        .filter((x) => x.personId === o.personId && x.company?.name)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0];
      if (ultimo) {
        mudar({ empresa: ultimo.company.name });
        const d = empresa.cnpjDaEmpresa(ultimo.company.name) || ultimo.company.cnpj;
        escrever("cnpj", d ? R.mascaraCnpj(d) : "");
        escrever("autorizador", ultimo.company.authorizer || "");
        escrever("telefoneAutorizador", ultimo.company.authorizerPhone ? PH.mask(ultimo.company.authorizerPhone) : "");
      }
      const p = P.byId(o.personId);
      if (p && P.inDismissal(p))
        mudar({
          aviso:
            "Desligamento em andamento de " +
            p.name +
            ": dados do colaborador preenchidos" +
            (ultimo ? ", empresa do último exame" : "") +
            ". Informe unidade, dia e hora e salve o agendamento.",
        });
    }
    pintarTipo();
    repintarGuia();
    repintar();
    // Com a pessoa ou o tipo, a guia abre já preenchida (quem chama abre depois de acertar o cabeçalho, como o antigo).
    return !!(o.personId || o.type);
  }

  // ---------- Gravar e enviar ----------
  /** Abre o aplicativo com a mensagem pronta (nada é enviado sozinho) e marca a guia como preparada. */
  function enviarPor(e: ExameGravado, canal: Canal, p?: Pessoa) {
    const m = mensagem(e);
    if (!m) return;
    const n = e.whatsapp,
      G = w.CicluzGP!;
    const para = n && PH.valid(n) ? "55" + n : "";
    if (canal === "email") U.openExternal(G.mailLink((p || P.byId(e.personId))?.email || "", "Exame ocupacional", m));
    else if (canal === "sms") U.openExternal(G.smsLink(para, m));
    else U.openExternal("https://wa.me/" + para + "?text=" + encodeURIComponent(m));
    if (e.id) aso.marcarPreparada(e.id);
  }
  function enviar(canal: Canal) {
    mudar({ menuEnvio: false });
    enviarDepois = canal;
    form.requestSubmit();
  }
  /** As conferências da guia como ela está agora, cada uma com a etapa do campo. */
  function conferir() {
    const e = rascunho(),
      p = P.byId(e.personId);
    const st = loja.ler();
    const proprio = st.editando ? exames().find((x) => x.id === st.editando) : undefined;
    const erros = R.errosPorEtapa(e, p, {
      cnpj: ler("cnpj"),
      telefoneAutorizador: ler("telefoneAutorizador"),
      whatsapp: ler("whatsapp"),
      cpf: ler("cpf"),
      datas: [
        [!!ler("nascimento"), !!iso("nascimento"), "Data de nascimento", R.ETAPA.pessoa],
        [!!ler("admissao"), !!iso("admissao"), "Data de admissão", R.ETAPA.pessoa],
        [!!ler("dia"), !!iso("dia"), "Dia do agendamento", R.ETAPA.clinica],
        [!!ler("encaminhamento"), !!iso("encaminhamento"), "Data de encaminhamento", R.ETAPA.responsavel],
      ],
      hora: ler("hora"),
      cnpjOk: R.cnpjValido,
      telefoneOk: PH.valid,
      cpfOk: F.cpfValid,
      simplesOk: !!p && P.examReady(p),
      apto: !!p && P.isApto(p),
      proprioApto: proprio?.result === "APTO",
    });
    return { e, p, proprio, erros };
  }
  /** Etapa liberada no anel: editando, todas; na guia nova, quando as anteriores não têm erro. */
  const podeIr = (i: number) =>
    !!loja.ler().editando || i <= loja.ler().passo || conferir().erros.every((x) => x.etapa >= i);
  const irPara = (i: number) => {
    if (i === R.ETAPA.clinica) sugerirClinica();
    mudar({ passo: Math.max(0, Math.min(R.ETAPAS.length - 1, i)), erro: "" });
  };
  /** Avançar: confere só a etapa de agora; com erro, fica nela e diz o que falta. Devolve se avançou. */
  function avancar() {
    const st = loja.ler();
    const falta = R.errosDaEtapa(conferir().erros, st.passo);
    if (falta) {
      mudar({ erro: falta });
      return false;
    }
    irPara(st.passo + 1);
    return true;
  }
  function salvar(ev: Event) {
    ev.preventDefault();
    mudar({ erro: "", aviso: "" });
    const canal = enviarDepois;
    enviarDepois = "";
    const { e, p, proprio, erros } = conferir();
    // Com erro, a guia volta à primeira etapa que tem erro e mostra o que falta nela.
    const etapa = R.primeiraEtapaComErro(erros);
    if (etapa >= 0 || !p) return mudar({ erro: R.errosDaEtapa(erros, Math.max(etapa, 0)), passo: Math.max(etapa, 0) });
    if (!proprio && e.scheduleStatus === "Pendente" && e.date && R.horaValida(e.time)) e.scheduleStatus = "Agendado";
    // O exame grava no servidor (o id e a versão vêm de lá); a lista de empresas e autorizadores continua neste aparelho.
    const exame = { ...(proprio || {}), ...e, result: proprio?.result || R.AGUARDANDO };
    mudar({ salvando: true, aviso: "Gravando no servidor…" });
    void P.salvarExame(exame).then((r) => {
      mudar({ salvando: false, aviso: "" });
      if (r.erro || !r.id) return mudar({ erro: r.erro || "" });
      empresa.guardarEmpresa(e.company);
      const u = unidade(e.unit);
      const tipo = R.tipoBonito(e.type).toLowerCase();
      P.anotar(
        e.personId,
        (proprio ? "Exame " + tipo + " atualizado" : "Exame " + tipo + " encaminhado") +
          " · " +
          (u?.label || "") +
          (e.date ? " · " + dataBR(e.date) + (e.time ? " " + e.time : "") : "") +
          " · " +
          e.scheduleStatus +
          ".",
      );
      if (assinatura.suja) assinaturas.set(r.id, campos.assinatura.current!.toDataURL());
      const salvo = exames().find((x) => x.id === r.id) || ({ ...exame, id: r.id } as ExameGravado);
      let msg =
        (proprio ? "Exame atualizado" : "Exame registrado") +
        ": " +
        R.rotuloDoTipo(e.type) +
        " · " +
        p.name +
        " · " +
        e.scheduleStatus +
        (exame.result === R.AGUARDANDO
          ? ". Quando o resultado chegar, registre em DES - Resultado de Exames."
          : ". O resultado já registrado continua em DES - Resultado de Exames.");
      if (canal) {
        if (mensagem(salvo)) {
          enviarPor(salvo, canal, p);
          msg +=
            " " +
            { email: "E-mail", whatsapp: "WhatsApp", sms: "SMS" }[canal] +
            " aberto com a mensagem: confirme o envio no aplicativo (abrir o aplicativo não garante que foi entregue).";
        } else msg += " A mensagem não foi preparada: informe unidade, dia e hora para enviar.";
      }
      resetar();
      repintar();
      mudar({ aviso: msg });
    });
  }

  const aso = criarAso(P, exames);
  const resultado = criarResultado({
    P,
    mudar,
    repintar,
    exames,
    aoExcluir(x) {
      assinaturas.delete(x.id);
      if (loja.ler().editando === x.id) resetar();
    },
  });

  return {
    P,
    U,
    form,
    loja,
    campos,
    assinatura,
    mudar,
    repintar,
    repintarGuia,
    rascunho,
    imagemDaAssinatura,
    mensagem,
    preparos,
    clinicas,
    unidade,
    exames,
    pintarTipo,
    limparAssinatura,
    escolherEmpresa: empresa.escolherEmpresa,
    digitouAutorizador: empresa.digitouAutorizador,
    escolherPrestador,
    escolherPessoa,
    marcar,
    acrescentarOpcao,
    resetar,
    novo,
    editar,
    abrir,
    abrirGuia: () => abrirNaJanela("Novo encaminhamento de exame"),
    podeIr,
    irPara,
    avancar,
    enviar,
    enviarPor,
    salvar,
    ...resultado,
    ...aso,
    assinaturaDe: (id: string) => assinaturas.get(id) || null,
    abrirJanela: (janela: JanelaExame) => mudar({ janela }),
    fecharJanela: () => mudar({ janela: null }),
  };
}
