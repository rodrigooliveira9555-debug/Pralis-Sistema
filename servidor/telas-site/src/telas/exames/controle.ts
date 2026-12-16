import { createRef } from "react";
import { flushSync } from "react-dom";
import { criarLoja } from "../../site/loja.ts";
import { dataBR, dobrar, hoje, lerData } from "../../site/formato.ts";
import { site, type CicluzPeople, type CicluzUniformUI, type Pessoa } from "../../site/globais.ts";
import * as R from "./regras.ts";
import type { ExameGravado, GuiaDeExame } from "./tipos.ts";

// Controle de DES - Exames Ocupacionais: o estado das duas raízes React da tela (o corpo e o <form> da guia, que o site leva para a
// janela de edição) e os passos que o antigo dist/exams.js fazia. Os campos de texto não são controlados (regra da ilha: o site mexe
// neles); o controle guarda as refs e escreve/lê o valor por elas.

export type JanelaExame =
  | null
  | { tipo: "detalhes" | "resultado" | "excluir" | "proibido"; x: ExameGravado }
  | { tipo: "link"; p: Pessoa; link: string }
  | { tipo: "cargo"; chave: string; nome: string };

export type EstadoExames = {
  /** Sobe a cada leitura das pessoas do site (P.load): o histórico se refaz. */
  versao: number;
  /** Sobe a cada mudança na guia (input/change do formulário): a pré-visualização e a mensagem se refazem. */
  guia: number;
  titulo: string;
  editando: string | null;
  pessoa: string;
  tipo: string;
  complementar: string;
  marcados: string[];
  /** Sobe a cada vez que o antigo refazia a lista de complementares (os quadradinhos são novos). */
  pintura: number;
  empresa: string;
  notaEmpresa: string;
  prestador: string;
  unidade: string;
  /** Chave do exame sendo editado: o prestador e o endereço dele aparecem mesmo inativos. */
  chaveOriginal: string;
  novoCargo: string;
  agenda: string;
  /** O bloco "Se trocar de função e setor" (refeito nos mesmos momentos do antigo, paintType). */
  mudanca: boolean;
  erro: string;
  aviso: string;
  salvando: boolean;
  menuEnvio: boolean;
  janela: JanelaExame;
  /** A etapa da guia à vista (R.ETAPAS). */
  passo: number;
};

export type ControleExames = ReturnType<typeof criarControle>;
type Canal = "email" | "whatsapp" | "sms";

/** A assinatura desenhada é só demonstração: fica na memória, nunca no aparelho. */
const assinaturas = new Map<string, string>();

export function criarControle(P: CicluzPeople, U: CicluzUniformUI, form: HTMLFormElement) {
  const w = site();
  const PH = w.CicluzPhoneBR!,
    F = w.CicluzFieldRules!;
  const loja = criarLoja<EstadoExames>({
    versao: 0,
    guia: 0,
    titulo: "Novo encaminhamento",
    editando: null,
    pessoa: "",
    tipo: "",
    complementar: "",
    marcados: [],
    pintura: 0,
    empresa: "",
    notaEmpresa: "",
    prestador: "",
    unidade: "",
    chaveOriginal: "",
    novoCargo: "",
    agenda: "Pendente",
    mudanca: false,
    erro: "",
    aviso: "",
    salvando: false,
    menuEnvio: false,
    janela: null,
    passo: 0,
  });
  const entrada = () => createRef<HTMLInputElement>();
  const campos = {
    cnpj: entrada(),
    autorizador: entrada(),
    telefoneAutorizador: entrada(),
    whatsapp: entrada(),
    cpf: entrada(),
    rg: entrada(),
    cargo: entrada(),
    setor: entrada(),
    novoSetor: entrada(),
    cbo: entrada(),
    hora: entrada(),
    encaminhador: entrada(),
    novaOpcao: entrada(),
    nascimento: entrada(),
    admissao: entrada(),
    dia: entrada(),
    encaminhamento: entrada(),
    assinatura: createRef<HTMLCanvasElement>(),
  };
  type Texto = Exclude<keyof typeof campos, "assinatura">;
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
  const mensagem = (e: GuiaDeExame) =>
    R.mensagem(e, unidade(e.unit), e.personName || P.byId(e.personId)?.name || "", whatsappOficial());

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
  const cnpjDaEmpresa = (nome: string) =>
    R.EMPRESAS.find((c) => c.name === nome)?.cnpj || P.get().companies.find((x) => x.name === nome)?.cnpj || "";
  function escolherEmpresa(nome: string) {
    mudar({ empresa: nome });
    const d = cnpjDaEmpresa(nome);
    escrever("cnpj", d ? R.mascaraCnpj(d) : "");
    repintarGuia();
  }
  /** Quem autorizou: um nome já usado na empresa traz o telefone. */
  function digitouAutorizador() {
    const c = P.get().companies.find((x) => dobrar(x.name) === dobrar(loja.ler().empresa));
    const a = c?.authorizers?.find((x) => dobrar(x.name) === dobrar(ler("autorizador")));
    if (a?.phone) escrever("telefoneAutorizador", PH.mask(a.phone));
  }
  /** Empresa pela sessão: o login informa o nome (sem CNPJ); se bater com uma empresa da lista, já vem escolhida. */
  function empresaDaSessao() {
    let n = "";
    try {
      n = JSON.parse(sessionStorage.getItem("cicluz-sync-aba") || "null")?.perfil?.empresa?.nome || "";
    } catch {
      /* sem sessão */
    }
    const achada = n ? R.EMPRESAS.find((c) => dobrar(c.name) === dobrar(n)) : undefined;
    if (achada) {
      escolherEmpresa(achada.name);
      mudar({
        notaEmpresa:
          "Empresa preenchida pela sessão (" +
          achada.name +
          "). Altere somente se o colaborador for de outra empresa do grupo.",
      });
    } else
      mudar({
        notaEmpresa: n
          ? 'A empresa da sessão ("' +
            n +
            '") não está cadastrada nesta tela: selecione a empresa e o CNPJ será preenchido.'
          : "A sessão não informa a empresa: selecione a empresa e o CNPJ será preenchido.",
      });
  }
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
    const sug = !e.editando && !e.marcados.length ? w.CicluzExamesCargo?.sugestao(p.jobKey, p.postoId) : null;
    if (sug && sug.length) mudar({ complementar: "SIM", marcados: sug, pintura: e.pintura + 1 });
    pintarTipo();
    repintarGuia();
  }
  const marcar = (opcao: string, ligado: boolean) => {
    const m = loja.ler().marcados.filter((o) => o !== opcao);
    mudar({ marcados: ligado ? [...m, opcao] : m });
  };
  function acrescentarOpcao() {
    const v = ler("novaOpcao").trim();
    if (!v) return;
    R.acrescentarComplementar(v);
    const e = loja.ler();
    mudar({ marcados: [...e.marcados.filter((o) => o !== v), v], pintura: e.pintura + 1 });
    escrever("novaOpcao", "");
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
    empresaDaSessao();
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
      aviso: "Editando o encaminhamento. O resultado é registrado em Registrar resultado, ao tocar no exame da lista.",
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
        const d = cnpjDaEmpresa(ultimo.company.name) || ultimo.company.cnpj;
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
  function guardarEmpresa(c: GuiaDeExame["company"]) {
    if (!c.name) return;
    P.transact((d) => {
      let x = d.companies.find((y) => dobrar(y.name) === dobrar(c.name));
      if (!x) {
        x = { name: c.name, cnpj: "", authorizers: [] };
        d.companies.push(x);
      }
      if (c.cnpj) x.cnpj = c.cnpj;
      x.authorizers ??= [];
      if (c.authorizer && !x.authorizers.some((a) => dobrar(a.name) === dobrar(c.authorizer)))
        x.authorizers.push({ name: c.authorizer, phone: c.authorizerPhone });
    });
  }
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
    if (e.id && w.CicluzExamFlow?.markPrepared(e.id)) repintar();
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
  const irPara = (i: number) => mudar({ passo: Math.max(0, Math.min(R.ETAPAS.length - 1, i)), erro: "" });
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
    const exame = { ...(proprio || {}), ...e, result: proprio?.result || "Aguardando resultado" };
    mudar({ salvando: true, aviso: "Gravando no servidor…" });
    void P.salvarExame(exame).then((r) => {
      mudar({ salvando: false, aviso: "" });
      if (r.erro || !r.id) return mudar({ erro: r.erro || "" });
      guardarEmpresa(e.company);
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
        ". Quando o resultado chegar, toque no exame da lista e use Registrar resultado.";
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

  // ---------- Janelas do histórico ----------
  /** Registrar Resultado: devolve o erro, ou null depois de gravar. */
  function gravarResultado(x: ExameGravado, agenda: string, resultado: string) {
    if (resultado !== "Aguardando resultado" && agenda !== "Realizado")
      return "Para registrar APTO ou NÃO APTO, o status do agendamento deve ser Realizado.";
    const p = P.byId(x.personId);
    if (
      x.type === "ADMISSIONAL" &&
      x.result === "APTO" &&
      resultado !== "APTO" &&
      (p?.trial || p?.complete?.token || p?.status === "ATIVO")
    )
      return (
        "Este APTO já liberou as próximas etapas de " + x.personName + "; não é possível alterá-lo nesta demonstração."
      );
    const atual = exames().find((y) => y.id === x.id) || x;
    const mudou = atual.result !== resultado || atual.scheduleStatus !== agenda;
    return P.salvarExame({ ...atual, scheduleStatus: agenda, result: resultado }).then((r) => {
      if (r.erro) return r.erro;
      const pp = P.byId(x.personId);
      const admApto = x.type === "ADMISSIONAL" && resultado === "APTO";
      if (mudou)
        P.anotar(
          x.personId,
          "Resultado do exame " +
            R.tipoBonito(x.type).toLowerCase() +
            ": " +
            resultado +
            " (" +
            agenda +
            ")." +
            (admApto
              ? pp && P.isFlow2(pp)
                ? " Período de Teste liberado."
                : " Cadastro Completo liberado."
              : x.type === "ADMISSIONAL" && resultado === "NÃO APTO"
                ? " Fluxo de admissão não avança automaticamente."
                : ""),
        );
      mudar({
        aviso:
          "Resultado registrado: " +
          x.personName +
          " · " +
          resultado +
          "." +
          (admApto
            ? pp && P.isFlow2(pp)
              ? " Use Dar Continuidade para seguir ao Período de Teste."
              : " Use Gerar Link para liberar o Cadastro Completo."
            : x.type === "DEMISSIONAL" && P.inDismissal(pp)
              ? " O desligamento não é concluído automaticamente: conclua em DES - Demissão / Desligamento quando o DP decidir."
              : ""),
      });
      return null;
    });
  }
  /** Excluir: o APTO que já liberou as próximas etapas fica (janela de aviso); os outros pedem confirmação. */
  function pedirExclusao(x: ExameGravado) {
    const p = P.byId(x.personId);
    const preso =
      x.type === "ADMISSIONAL" && x.result === "APTO" && (p?.trial || p?.complete?.token || p?.status === "ATIVO");
    mudar({ janela: { tipo: preso ? "proibido" : "excluir", x } });
  }
  const excluir = (x: ExameGravado) =>
    P.excluirExame(exames().find((y) => y.id === x.id) || x).then((e) => {
      if (e) return e;
      P.anotar(x.personId, "Exame " + R.tipoBonito(x.type).toLowerCase() + " excluído do histórico.");
      assinaturas.delete(x.id);
      mudar({ aviso: "Exame excluído." });
      return null;
    });
  function depoisDeExcluir(x: ExameGravado) {
    if (loja.ler().editando === x.id) resetar();
    repintar();
  }
  /** Link do Cadastro Completo (CicluzExams.linkDialog, também usado pelo Período de Teste e pelo Cadastro Colaborador). */
  function janelaDoLink(pessoaId: string) {
    const link = P.generateLink(pessoaId);
    if (!link) return;
    repintar();
    const p = P.byId(pessoaId);
    if (p) mudar({ janela: { tipo: "link", p, link } });
  }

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
    unidade,
    exames,
    pintarTipo,
    limparAssinatura,
    escolherEmpresa,
    digitouAutorizador,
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
    gravarResultado,
    pedirExclusao,
    excluir,
    depoisDeExcluir,
    janelaDoLink,
    assinaturaDe: (id: string) => assinaturas.get(id) || null,
    abrirJanela: (janela: JanelaExame) => mudar({ janela }),
    fecharJanela: () => mudar({ janela: null }),
  };
}
