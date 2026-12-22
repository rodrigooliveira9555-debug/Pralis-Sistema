import { useLayoutEffect, useRef, useState, type ReactElement } from "react";
import {
  aniversarioCliente,
  CARGOS_REPRESENTANTE,
  CLIENTE_MENSAL,
  conferirClienteEtapas,
  etapasCliente,
  FORMAS_PAGAMENTO_CONTRATO,
  REGIMES_TRIBUTARIOS,
} from "@cicluz/shared/clientes-regras.ts";
import { IconeDoCampo, type Peca } from "../grupos/pecas.tsx";
import { Blocos, Caixa, Campo, Chave, escondido, Quadro } from "./pecas.tsx";
import {
  etapaDoBloco,
  lerCliente,
  lerContrato,
  lerRepresentante,
  nomeDe,
  secoesCliente,
  type Campos,
  type Cliente,
  type Contrato,
  type Formatos,
  type Modelo,
} from "./regras.ts";
import { criarEtapaContrato } from "../contrato/etapa.tsx";
import { cores, w, type Barra, type EtapaContrato, type Responsavel } from "./site.ts";

/*
 * Novo cliente / Editar cliente (antes o editarCliente de dist/compras/clientes.js). Quatro modalidades no mesmo registro: Pessoa Física ou
 * Jurídica × Simples (uma página) ou Completo (etapas, com o cartão de etapas de anel). Os dados de cada tipo ficam guardados no registro:
 * trocar de tipo nunca apaga nada, e salvar só grava o que está em uso (lerCliente). Os campos de texto não são controlados (o site grava
 * data-exemplo-visto neles): o valor de cada um fica em `valores` e volta quando a linha muda de quadro com o tipo. Os nós prontos do site
 * (dia e mês do aniversário, a UF com a bandeira, o bloco completo de Dados da Empresa e a etapa Contrato) são criados uma vez e só mudam
 * de lugar, como na tela antiga. As regras (etapas, conferência) vêm de @cicluz/shared, as mesmas do servidor.
 */

export type Opcoes = { modelo?: Modelo | undefined; previa?: boolean | undefined; externo?: boolean | undefined };
/** O que a janela (index.tsx) lê ao salvar. */
export type Controle = {
  registro(): Cliente;
  ler(): Cliente;
  conferir(): string[];
  ir(i: number): void;
  datas(): HTMLInputElement[];
};

type Tipo = "fisica" | "juridica";
type Cad = "simples" | "completo";
type Chaves = keyof Campos | "repNome" | "repWhatsapp" | "repEmail" | "repCargo";
const ICONE_PF = '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0"/>';
const CERTO = "m5 12.5 4.5 4.5L19 7.5";
const VOLTAR = "m15 5-7 7 7 7";
const CHAVES_ENDERECO = ["cep", "logradouro", "numero", "complemento", "bairro", "cidade"] as const;
const falha = { "nao-encontrado": "não encontrado", indisponivel: "consulta indisponível agora" };

/** O que a revisão e a visualização pedem ao site para escrever (datas, dinheiro, aniversário, partes do contrato). */
export function formatos(): Formatos {
  const D = w().CicluzComprasDominio!;
  const E = w().CicluzEmpresa;
  const K = w().CicluzContratos;
  return {
    data: (iso) => w().CicluzDateFields!.display(iso),
    moeda: (v) => D.moeda(v),
    aniversario: (v) => D.aniversarioTexto(v),
    contratada: (c) => (K ? K.partesDoContrato(c, "cliente").contratado.nome || "" : ""),
    enderecoTexto: (e) => (K ? K.enderecoTexto(e) : ""),
    CARGOS_EMPRESA: E?.CARGOS_EMPRESA || [],
    ESTADOS_CIVIS: E?.ESTADOS_CIVIS || [],
  };
}

/** Os nós do site e o estado que não redesenha (criados uma vez por janela). */
function criarMotor(c: Cliente | null, opcoes: Opcoes) {
  const W = w();
  const U = W.CicluzComprasUI!;
  const CAD = W.CicluzComprasCadastros!;
  const C = W.CicluzConsultas!;
  const E = W.CicluzEmpresa;
  const v = (c || {}) as Cliente;
  const e = (v.endereco || {}) as Record<string, string>;
  const rv = (v["representante"] || {}) as Record<string, unknown>;
  const valores: Record<Chaves, string> = {
    nome: String(v.nome || ""),
    cpf: String(v.cpf || ""),
    whatsapp: String(v.whatsapp || ""),
    email: String(v.email || ""),
    cnpj: String(v.cnpj || ""),
    razaoSocial: String(v.razaoSocial || ""),
    nomeFantasia: String(v.nomeFantasia || ""),
    regimeTributario: String(v["regimeTributario"] || ""),
    cep: String(e["cep"] || ""),
    logradouro: String(e["logradouro"] || ""),
    numero: String(e["numero"] || ""),
    complemento: String(e["complemento"] || ""),
    bairro: String(e["bairro"] || ""),
    cidade: String(e["cidade"] || ""),
    uf: "",
    contatoNome: String(v["contatoNome"] || ""),
    repNome: String(rv["nome"] || ""),
    repWhatsapp: String(rv["whatsapp"] || ""),
    repEmail: String(rv["email"] || ""),
    repCargo: String(rv["cargo"] || ""),
  };
  // Pessoa física: data de aniversário (dia e mês), não mais a data de nascimento completa (Rodrigo, 17/11/2026).
  const anivPF = CAD.seletoresAniversario(aniversarioCliente(v), { rotulo: "Data de aniversário *" });
  const aniv = CAD.seletoresAniversario(String(v["contatoAniversario"] || ""), { rotulo: "Aniversário *" });
  // Aniversário de quem assina (18/11/2026): com "O mesmo da etapa anterior", mostra o da etapa anterior, travado.
  const repAniv = CAD.seletoresAniversario(String(rv["aniversario"] || ""), { rotulo: "Aniversário do assinante" });
  // A UF é o seletor do site: a bandeira do estado fica antes do nome (seloNaSelecao).
  const uf = U.seletor(C.UFS, e["uf"] || "", "UF");
  const ufCampo = U.campo("UF", uf);
  // Responsável legal completo (o mesmo bloco de Dados da Empresa), na PJ (quem assina) e na PF com contrato (o próprio cliente).
  const rc: Responsavel | null = E?.responsaveisDe
    ? E.responsaveisDe({ responsaveis: [{ ...rv, cargo: rv["cargoEmpresa"] || "" }] })[0]!
    : null;
  const rcPF: Responsavel | null = E?.responsaveisDe
    ? E.responsaveisDe({
        responsaveis: [
          {
            nome: v.nome,
            cpf: v.cpf,
            rg: v["rg"],
            rgOrgao: v["rgOrgao"],
            genero: v["genero"],
            nacionalidadePais: v["nacionalidadePais"],
            nacionalidade: v["nacionalidade"],
            estadoCivil: v["estadoCivil"],
            profissao: v["profissao"],
            whatsapp: v.whatsapp,
            email: v.email,
            endereco: v.endereco,
            nascimento: v.nascimento,
            representacao: v["representacao"],
          },
        ],
      })[0]!
    : null;
  const div = () => {
    const d = document.createElement("div");
    d.className = "compras-etapa compras-largo";
    return d;
  };
  const caixaCompleta = div();
  const caixaPF = div();
  const tituloCompleto = (cargo: string) =>
    "Assinante no contrato" + (nomeDe(E?.CARGOS_EMPRESA || [], cargo) ? " — " + nomeDe(E!.CARGOS_EMPRESA, cargo) : "");
  const refazerCompleto = () => {
    if (rc && E) caixaCompleta.replaceChildren(E.blocoResponsavel(rc, { titulo: tituloCompleto }));
  };
  const refazerPF = () => {
    if (rcPF && E)
      caixaPF.replaceChildren(
        E.blocoResponsavel(rcPF, {
          semCargo: true,
          quem: "cliente",
          quemLegal: "cliente",
          titulo: () => "Dados do cliente para o contrato",
        }),
      );
  };
  refazerCompleto();
  refazerPF();
  return {
    valores,
    anivPF,
    aniv,
    repAniv,
    uf,
    ufCampo,
    rc,
    rcPF,
    caixaCompleta,
    caixaPF,
    refazerCompleto,
    refazerPF,
    opcoes,
    original: c,
  };
}
type Motor = ReturnType<typeof criarMotor> & { etapaCt?: EtapaContrato };

/** Campo de texto não controlado: o valor vem de `valores` ao nascer e volta para lá a cada tecla (com a máscara do campo). */
function Entrada({
  m,
  chave,
  rotulo,
  tipo = "text",
  mascara,
  readOnly,
  props,
  refExterno,
  aoDigitar,
  aoTeclar,
}: {
  m: Motor;
  chave: Chaves;
  rotulo: string;
  tipo?: "text" | "tel" | "email";
  mascara?: ((v: string) => string) | undefined;
  readOnly?: boolean | undefined;
  props?: Record<string, string | number> | undefined;
  refExterno?: ((n: HTMLInputElement | null) => void) | undefined;
  aoDigitar?: (() => void) | undefined;
  aoTeclar?: ((e: React.KeyboardEvent<HTMLInputElement>) => void) | undefined;
}) {
  return (
    <input
      type={tipo}
      {...props}
      readOnly={readOnly || undefined}
      aria-label={rotulo}
      ref={(n) => {
        // Cada nó novo (a linha remonta quando as etapas são redesenhadas) nasce com o valor guardado; depois, só a pessoa digita.
        const no = n as (HTMLInputElement & { _iniciado?: boolean }) | null;
        if (no && !no._iniciado) {
          no.value = m.valores[chave];
          no._iniciado = true;
        }
        refExterno?.(n);
      }}
      onInput={(ev) => {
        const n = ev.currentTarget;
        if (mascara) n.value = mascara(n.value);
        m.valores[chave] = n.value;
        aoDigitar?.();
      }}
      onKeyDown={aoTeclar}
    />
  );
}

export function Cadastro({
  c,
  opcoes,
  form,
  dlg,
  controle,
  pintarRotulos,
}: {
  c: Cliente | null;
  opcoes: Opcoes;
  form: HTMLFormElement;
  dlg: HTMLDialogElement;
  controle: { atual: Controle | null };
  pintarRotulos: () => void;
}) {
  const W = w();
  const U = W.CicluzComprasUI!;
  const CAD = W.CicluzComprasCadastros!;
  const C = W.CicluzConsultas!;
  const R = W.CicluzFieldRules!;
  const D = W.CicluzComprasDominio!;
  const E = W.CicluzEmpresa;
  const [m] = useState<Motor>(() => criarMotor(c, opcoes));
  const v = (c || {}) as Cliente;
  const ct = (v.contrato || {}) as Contrato;
  const porDentro = !opcoes.externo && !opcoes.previa;
  const novoPorDentro = !c && porDentro;
  const m0 = c ? v : opcoes.modelo || v;
  const tipo0: Tipo = m0.tipoPessoa === "juridica" ? "juridica" : "fisica";
  // Cliente novo cadastrado aqui dentro: PJ abre em etapas, PF numa página só. Cadastro antigo de PJ aberto para editar abre sempre no
  // formato atual, em etapas (18/11/2026); nada muda no que está gravado enquanto não salvar.
  const [tipo, setTipo] = useState<Tipo>(tipo0);
  const [cadastro, setCadastro] = useState<Cad>(
    m0.cadastro === "completo" || (porDentro && tipo0 === "juridica") ? "completo" : "simples",
  );
  const [geracao, setGeracao] = useState(0);
  const [passo, setPasso] = useState(0);
  const [situacao, setSituacao] = useState(v.situacao ? v.situacao === "ativo" : true);
  const e0 = Object.values((v.endereco || {}) as object).some((x) => String(x || "").trim());
  const [endereco, setEndereco] = useState(e0);
  const [temCt, setTemCt] = useState(Boolean(m.rc && ct.temDocumento));
  const [mensal, setMensal] = useState(Boolean(ct.clienteMensal));
  const rv = (v["representante"] || {}) as Record<string, unknown>;
  const [repMesmo, setRepMesmo] = useState(Boolean(rv["mesmo"]));
  // "O mesmo da etapa anterior" só trava os campos depois de pintado (ao tocar na chave ou ao salvar), como na tela antiga.
  const [repTravado, setRepTravado] = useState(false);
  const [erroEtapa, setErroEtapa] = useState("");
  const [avisoCep, setAvisoCep] = useState("");
  const [avisoCnpj, setAvisoCnpj] = useState("");
  const [revisaoDe, setRevisaoDe] = useState<Cliente | null>(null);
  const nos = useRef<Partial<Record<Chaves, HTMLInputElement | null>>>({});
  const passos = useRef<(HTMLElement | null)[]>([]);
  const barraBox = useRef<HTMLDivElement>(null);
  const barra = useRef<Barra | null>(null);
  const alvoAposDesenho = useRef<number | null>(null);

  const comContrato = () => Boolean(m.rc) && agora.current.temCt;
  const contratoPF = () => agora.current.tipo === "fisica" && !opcoes.externo && Boolean(m.rcPF) && agora.current.temCt;
  // O estado de agora para quem o site chama depois (a etapa Contrato, o anel, a janela ao salvar).
  const agora = useRef({ tipo, cadastro, passo, situacao, endereco, temCt, mensal, repMesmo });
  agora.current = { tipo, cadastro, passo, situacao, endereco, temCt, mensal, repMesmo };

  const por = (k: Chaves, valor: string) => {
    m.valores[k] = valor;
    const n = nos.current[k];
    if (n) n.value = valor;
  };
  const contatoAtual = () => ({
    nome: m.valores.contatoNome.trim(),
    whatsapp: m.valores.whatsapp.trim(),
    email: m.valores.email.trim(),
  });

  /* ---------- Leitura do formulário ---------- */
  const finAntigo = (() => {
    const f = v["financeiro"] as Record<string, unknown> | undefined;
    return f && f["mesmo"] === false && (f["nome"] || f["whatsapp"] || f["email"]) ? f : null;
  })();
  /** "O mesmo da etapa anterior": copia o contato da etapa 2 e trava (também o aniversário de quem assina). */
  const repAnivProprio = useRef(m.repAniv.input.value);
  function pintarRep(copia: boolean) {
    if (copia) {
      const a = contatoAtual();
      por("repNome", a.nome);
      por("repWhatsapp", a.whatsapp);
      por("repEmail", a.email);
    }
    const ri = m.repAniv.input;
    if (copia && !ri.readOnly) repAnivProprio.current = ri.value;
    ri.value = copia ? m.aniv.input.value : repAnivProprio.current;
    ri.readOnly = copia;
    m.repAniv.no.querySelectorAll("button").forEach((b) => (b.disabled = copia));
    // Com contrato, o nome, o WhatsApp e o e-mail do bloco completo acompanham os da etapa anterior.
    if (comContrato() && copia && m.rc) {
      const a = contatoAtual();
      if (!(m.rc.nome === a.nome && m.rc.whatsapp === a.whatsapp && m.rc.email === a.email)) {
        Object.assign(m.rc, a);
        m.refazerCompleto();
      }
    }
    setRepTravado(copia);
  }
  function ler(): Cliente {
    const a = agora.current;
    const campos = { ...m.valores, uf: m.uf.value } as Campos;
    const pjEtapas = a.tipo === "juridica" && a.cadastro === "completo";
    if (pjEtapas) pintarRep(a.repMesmo);
    const comp = comContrato() && E ? E.lerResponsavel(m.rc!) : null;
    return lerCliente({
      tipo: a.tipo,
      cadastro: a.cadastro,
      externo: Boolean(opcoes.externo),
      situacaoAtiva: a.situacao,
      preencherEndereco: a.endereco,
      original: c,
      campos,
      aniversarioPF: m.anivPF.valor(),
      contatoAniversario: m.aniv.valor(),
      contratoPF: contratoPF() && E ? { lido: E.lerResponsavel(m.rcPF!), contrato: m.etapaCt!.ler() } : null,
      pj: pjEtapas
        ? {
            financeiro: finAntigo || { mesmo: true, ...contatoAtual() },
            representante: lerRepresentante({
              guardado: rv,
              basico: {
                mesmo: a.repMesmo,
                nome: m.valores.repNome.trim(),
                whatsapp: m.valores.repWhatsapp.trim(),
                email: m.valores.repEmail.trim(),
              },
              completo: comp,
              cargo: m.valores.repCargo,
              aniversario: a.repMesmo ? m.aniv.valor() : m.repAniv.valor(),
            }),
            contrato: lerContrato(ct, m.etapaCt!.ler(), a.mensal),
          }
        : null,
    });
  }
  const registro = (): Cliente => ({ ...(c || {}), ...ler(), id: c ? c.id : undefined });
  // A mesma conferência do servidor (shared): as etapas e, com contrato, o bloco completo de quem assina ou do cliente PF.
  const conferir = () => conferirClienteEtapas(registro());

  // Etapa Contrato (18/11/2026): o mesmo contrato em blocos do cadastro de fornecedor; aqui o cliente é o contratante.
  if (!m.etapaCt)
    m.etapaCt = criarEtapaContrato({
      contrato: ct,
      lerRegistro: () => registro(),
      mensal: () => agora.current.tipo === "juridica" && agora.current.mensal,
      temContrato: () => (agora.current.tipo === "fisica" ? contratoPF() : comContrato()),
      bloqueio: () => "",
    });
  const etapaCt = m.etapaCt;

  const nomesDasEtapas = () =>
    etapasCliente(agora.current.tipo, agora.current.cadastro, {
      semContrato: !comContrato(),
      contratoPF: contratoPF(),
      semRevisao: Boolean(opcoes.externo || opcoes.previa),
    });

  /* ---------- Etapas ---------- */
  function ir(i: number) {
    const total = passos.current.filter(Boolean).length;
    const p = Math.max(0, Math.min(total - 1, i));
    agora.current.passo = p;
    setPasso(p);
    setErroEtapa("");
    const ultima = p === total - 1;
    if (total > 1 && ultima) setRevisaoDe(registro());
  }
  /** Redesenha as etapas (tipo, modalidade ou contrato mudaram): passos novos, anel novo, e volta à etapa `alvo`. */
  function desenhar(alvo: number) {
    alvoAposDesenho.current = alvo;
    setGeracao((g) => g + 1);
  }
  // Depois de cada desenho: o anel novo (ou nenhum) e a etapa de destino.
  useLayoutEffect(() => {
    const nomes = nomesDasEtapas();
    const box = barraBox.current!;
    if (nomes.length) {
      barra.current = W.CicluzStepper!.create({
        layout: "anel",
        steps: nomes.map((label) => ({ label })),
        current: 0,
        label: "Etapas do cadastro do cliente",
        // Etapa liberada quando as anteriores estão completas (29/11/2026); editando ou na prévia, todas.
        podeIr: (i) =>
          Boolean(c) ||
          Boolean(opcoes.previa) ||
          i <= agora.current.passo ||
          conferir()
            .slice(0, i)
            .every((f) => !f),
        vigiar: form,
        onSelect: (i) => ir(i),
      });
      box.replaceChildren(barra.current.el);
      U.topoDoCartao(form);
    } else {
      barra.current = null;
      box.replaceChildren();
    }
    const alvo = alvoAposDesenho.current ?? 0;
    alvoAposDesenho.current = null;
    // Cliente já cadastrado, em etapas, abre na Revisão (18/11/2026); novo começa na 1ª etapa.
    ir(geracao === 0 && c && passos.current.filter(Boolean).length > 1 ? passos.current.length - 1 : alvo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geracao]);
  // Depois de cada troca de etapa: o anel, o contrato (as partes e o cliente mensal vêm das outras etapas), o nome dentro do quadro e o topo.
  useLayoutEffect(() => {
    if (barra.current)
      barra.current.update(
        nomesDasEtapas().map((label) => ({ label })),
        passo,
      );
    if ((tipo === "juridica" && cadastro === "completo") || contratoPF()) etapaCt.pintar();
    U.subirAoTopo(barra.current ? barra.current.el : barraBox.current!, form);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passo, geracao]);
  useLayoutEffect(() => pintarRotulos());

  /* ---------- Troca de tipo e "Terá contrato?" ---------- */
  const temDadosPF = () => [m.valores.nome, m.valores.cpf].some((x) => x.trim()) || Boolean(m.anivPF.valor());
  const temDadosPJ = () =>
    [m.valores.cnpj, m.valores.razaoSocial, m.valores.nomeFantasia, m.valores.contatoNome].some((x) => x.trim()) ||
    Boolean(m.valores.repNome.trim());
  function aplicar(novo: Tipo) {
    agora.current.tipo = novo;
    setTipo(novo);
    setCadastro(porDentro && novo === "juridica" ? "completo" : novoPorDentro ? "simples" : cadastro);
    desenhar(0);
  }
  /** Trocar de tipo nunca apaga: pede confirmação quando há risco de a pessoa achar que perdeu o que digitou. */
  function pedirTroca(novo: Tipo) {
    if (!(tipo === "fisica" ? temDadosPF() : temDadosPJ())) return aplicar(novo);
    U.dialogo({
      titulo: "Trocar o tipo de pessoa?",
      ...cores(),
      rotuloSalvar: "Trocar",
      montar: (f2) => {
        const p = document.createElement("p");
        p.textContent =
          "Os dados de " +
          (tipo === "fisica" ? "Pessoa Física" : "Pessoa Jurídica") +
          " ficam guardados no cadastro, mas não aparecem enquanto ele for " +
          (novo === "fisica" ? "Pessoa Física" : "Pessoa Jurídica") +
          ". Nada é apagado.";
        f2.append(p);
      },
      salvar: () => {
        aplicar(novo);
      },
    });
  }
  // Os mesmos dados nos dois formatos da PF (curto e completo): ao trocar, o que está vazio de um lado recebe o que foi digitado no outro.
  function sincronizarPF(comContratoAgora: boolean) {
    const rcPF = m.rcPF!;
    const end = (rcPF.endereco || (rcPF.endereco = {})) as Record<string, string>;
    const pares: [Record<string, unknown>, string, Chaves | "uf"][] = [
      [rcPF, "nome", "nome"],
      [rcPF, "cpf", "cpf"],
      [rcPF, "whatsapp", "whatsapp"],
      [rcPF, "email", "email"],
      ...CHAVES_ENDERECO.map((k) => [end, k, k] as [Record<string, unknown>, string, Chaves]),
      [end, "uf", "uf"],
    ];
    const valor = (k: Chaves | "uf") => (k === "uf" ? m.uf.value : m.valores[k]);
    if (comContratoAgora) {
      pares.forEach(([alvo, k, i]) => {
        if (!String(alvo[k] || "").trim()) alvo[k] = valor(i).trim();
      });
      m.refazerPF();
    } else
      pares.forEach(([alvo, k, i]) => {
        if (String(valor(i) || "").trim()) return;
        if (i === "uf") m.uf.value = String(alvo[k] || "");
        else por(i, String(alvo[k] || ""));
      });
  }
  function aoMudarContrato() {
    const sim = !temCt;
    agora.current.temCt = sim;
    setTemCt(sim);
    if (tipo === "fisica") {
      if (m.rcPF) sincronizarPF(Boolean(m.rcPF) && !opcoes.externo && sim);
      desenhar(0);
      return;
    }
    const trio: [string, Chaves][] = [
      ["nome", "repNome"],
      ["whatsapp", "repWhatsapp"],
      ["email", "repEmail"],
    ];
    if (m.rc && sim) {
      trio.forEach(([k, i]) => {
        if (!String(m.rc![k] || "").trim()) m.rc![k] = m.valores[i].trim();
      });
      m.refazerCompleto();
    } else if (m.rc && !repMesmo)
      trio.forEach(([k, i]) => {
        if (!m.valores[i].trim()) por(i, String(m.rc![k] || ""));
      });
    desenhar(passo);
  }

  /* ---------- CEP e CNPJ (consultas-publicas.js): só preenchem o que está vazio, e nunca trocam o que a pessoa digitou ---------- */
  const feito = useRef({ cep: D.digitos(m.valores.cep), cnpj: D.digitos(m.valores.cnpj) });
  const completar = (pares: [Chaves | "uf", string | undefined][], trocar: boolean) => {
    pares.forEach(([k, valor]) => {
      if (k === "uf") {
        if (trocar) m.uf.value = valor || "";
        else if (valor && !m.uf.value.trim()) m.uf.value = valor;
      } else if (trocar) por(k, valor || "");
      else if (valor && !m.valores[k].trim()) por(k, valor);
    });
    pintarRotulos();
  };
  async function buscarCep(forcar: boolean) {
    const n = D.digitos(m.valores.cep);
    if (n.length !== 8 || (n === feito.current.cep && !forcar)) return;
    // CEP diferente do que estava: o endereço novo substitui o antigo.
    const trocou = Boolean(feito.current.cep) || forcar;
    feito.current.cep = n;
    setAvisoCep("Buscando o endereço do CEP…");
    const r = await C.cep(n);
    if (D.digitos(m.valores.cep) !== n) return;
    if (r.erro)
      return setAvisoCep(
        "CEP " + falha[r.erro] + (r.motivo ? " (" + r.motivo + ")" : "") + ": preencha o endereço à mão.",
      );
    const x = r.dados || {};
    completar(
      [
        ["logradouro", x["logradouro"]],
        ["bairro", x["bairro"]],
        ["cidade", x["cidade"]],
        ["uf", x["uf"]],
      ],
      trocou,
    );
    setAvisoCep(
      trocou
        ? "CEP novo: rua, bairro, cidade e UF foram trocados. Confira o número e o complemento."
        : "Endereço do CEP conferido. Confira e informe o número.",
    );
  }
  async function buscarCnpj(forcar: boolean) {
    const n = D.digitos(m.valores.cnpj);
    if (n.length !== 14 || (n === feito.current.cnpj && !forcar) || !R.cnpjValid(n)) return;
    // CNPJ diferente do que estava é outra empresa: os dados dela substituem os antigos.
    const trocou = Boolean(feito.current.cnpj) || forcar;
    feito.current.cnpj = n;
    setAvisoCnpj("Buscando os dados da empresa pelo CNPJ…");
    const r = await C.cnpj(n);
    if (D.digitos(m.valores.cnpj) !== n) return;
    if (r.erro)
      return setAvisoCnpj(
        "CNPJ " + falha[r.erro] + (r.motivo ? " (" + r.motivo + ")" : "") + ": preencha os dados à mão.",
      );
    const x = r.dados || {};
    const en = x.endereco || {};
    completar(
      [
        ["razaoSocial", x["razaoSocial"]],
        ["nomeFantasia", x["nomeFantasia"]],
        ["cep", en["cep"]],
        ["logradouro", en["logradouro"]],
        ["numero", en["numero"]],
        ["complemento", en["complemento"]],
        ["bairro", en["bairro"]],
        ["cidade", en["cidade"]],
        ["uf", en["uf"]],
      ],
      trocou,
    );
    feito.current.cep = D.digitos(m.valores.cep);
    setAvisoCnpj(
      trocou
        ? "CNPJ novo: razão social, nome fantasia e endereço foram trocados pelos dados dele. Confira antes de salvar."
        : "Dados do CNPJ conferidos; só os campos vazios foram preenchidos. Confira antes de salvar.",
    );
  }
  // Enter no campo busca na hora e troca os dados (Rodrigo, 17/11/2026), sem salvar o formulário.
  const aoEnter = (buscar: (forcar: boolean) => void) => (ev: React.KeyboardEvent) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      ev.stopPropagation();
      buscar(true);
    }
  };

  controle.atual = {
    registro,
    ler,
    conferir,
    ir,
    datas: () =>
      (tipo === "juridica" && cadastro === "completo" && comContrato()) || contratoPF() ? etapaCt.datas() : [],
  };

  /* ---------- Linhas ---------- */
  const guardar = (k: Chaves) => (n: HTMLInputElement | null) => {
    nos.current[k] = n;
  };
  const pjEtapas = tipo === "juridica" && cadastro === "completo";
  const tel = (k: Chaves, rotulo: string, readOnly?: boolean) => (
    <Entrada
      m={m}
      chave={k}
      rotulo={rotulo}
      tipo="tel"
      mascara={CAD.mascaraTelefone}
      readOnly={readOnly}
      props={{ inputMode: "numeric", placeholder: "(00) 00000-0000" }}
      refExterno={guardar(k)}
    />
  );
  const texto = (k: Chaves, rotulo: string, max = 120, readOnly?: boolean) => (
    <Entrada m={m} chave={k} rotulo={rotulo} props={{ maxLength: max }} readOnly={readOnly} refExterno={guardar(k)} />
  );
  const email = (k: Chaves, rotulo: string, readOnly?: boolean) => (
    <Entrada
      m={m}
      chave={k}
      rotulo={rotulo}
      tipo="email"
      readOnly={readOnly}
      props={{ maxLength: 160, inputMode: "email", autoCapitalize: "off", "data-texto-livre": "1" }}
      refExterno={guardar(k)}
    />
  );
  const seletor = (k: Chaves, rotulo: string, opcoes: readonly (readonly [string, string])[]) => (
    <select
      aria-label={rotulo}
      ref={(n) => {
        if (n && !(n as HTMLSelectElement & { _iniciado?: boolean })._iniciado) {
          n.value = m.valores[k];
          (n as HTMLSelectElement & { _iniciado?: boolean })._iniciado = true;
        }
      }}
      onChange={(ev) => (m.valores[k] = ev.currentTarget.value)}
    >
      <option value="">Selecione</option>
      {opcoes.map(([id, nome]) => (
        <option key={id} value={id}>
          {nome}
        </option>
      ))}
    </select>
  );
  const fixo = (rotulo: string, valor: string, style?: React.CSSProperties) => (
    <Campo key={rotulo + valor} rotulo={rotulo} icone={rotulo} style={style}>
      <input
        type="text"
        readOnly
        aria-label={rotulo}
        ref={(n) => {
          if (n) n.value = valor;
        }}
      />
    </Campo>
  );
  // Rótulos que ganham o " *" conforme a modalidade: nome fantasia e regime na PJ em etapas; o endereço, quando informado, vai sempre completo.
  const estrela = (base: string, sim: boolean) => (sim ? base + " *" : base);
  const rotE = pjEtapas ? "E-mail (financeiro e/ou fiscal) *" : tipo === "fisica" ? "E-mail *" : "E-mail";

  const F = {
    nome: (
      <Campo key="nome" rotulo="Nome completo *" icone="Nome completo *">
        {texto("nome", "Nome completo *")}
      </Campo>
    ),
    cpf: (
      <Campo key="cpf" rotulo="CPF *" icone="CPF *">
        <Entrada
          m={m}
          chave="cpf"
          rotulo="CPF *"
          mascara={R.cpfMask}
          props={{ inputMode: "numeric", placeholder: "000.000.000-00", maxLength: 14 }}
          refExterno={guardar("cpf")}
        />
      </Campo>
    ),
    nasc: m.anivPF.no,
    whats: (
      <Campo key="whats" rotulo="WhatsApp *" icone="WhatsApp *">
        {tel("whatsapp", "WhatsApp *")}
      </Campo>
    ),
    mail: (
      <Campo
        key="mail"
        rotulo={rotE}
        icone="E-mail"
        depois={
          <small className="profiles-note" style={escondido(pjEtapas)}>
            Usamos este e-mail para enviar notas e cobranças.
          </small>
        }
      >
        {email("email", rotE)}
      </Campo>
    ),
    cnpj: (
      <Campo key="cnpj" rotulo="CNPJ *" icone="CNPJ *">
        <Entrada
          m={m}
          chave="cnpj"
          rotulo="CNPJ *"
          mascara={R.cnpjMask}
          props={{ inputMode: "numeric", placeholder: "00.000.000/0000-00", maxLength: 18 }}
          refExterno={guardar("cnpj")}
          aoDigitar={() => buscarCnpj(false)}
          aoTeclar={aoEnter(buscarCnpj)}
        />
      </Campo>
    ),
    razao: (
      <Campo key="razao" rotulo="Razão Social *" icone="Razão Social *">
        {texto("razaoSocial", "Razão Social *", 160)}
      </Campo>
    ),
    fantasia: (
      <Campo key="fantasia" rotulo={estrela("Nome Fantasia", pjEtapas)} icone="Nome Fantasia">
        {texto("nomeFantasia", "Nome Fantasia")}
      </Campo>
    ),
    regime: (
      <Campo key="regime" rotulo={estrela("Regime tributário", pjEtapas)} icone="Regime tributário">
        {seletor("regimeTributario", "Regime tributário", REGIMES_TRIBUTARIOS)}
      </Campo>
    ),
    contatoNome: (
      <Campo key="contatoNome" rotulo="Nome do responsável *" icone="Nome do responsável *">
        {texto("contatoNome", "Nome do responsável *")}
      </Campo>
    ),
  };
  const avisoCnpjNo = (
    <p key="avisoCnpj" className="profiles-note compras-largo" role="status">
      {avisoCnpj}
    </p>
  );

  // Linhas com chave.
  const tipoBox = (
    <div key="tipo" className="account-status compras-situacao-quadro compras-tipo-pessoa compras-largo">
      <span>
        <IconeDoCampo de="Tipo de cliente" />
        Tipo de cliente
      </span>
      <div className="compras-tipo-cartoes" role="radiogroup" aria-label="Tipo de cliente">
        {(["fisica", "juridica"] as const).map((id) => (
          <div key={id} className="compras-tipo-cartao" data-marcado={String(id === tipo)}>
            <button
              className="compras-tipo-cab"
              type="button"
              role="radio"
              aria-checked={id === tipo}
              onClick={() => {
                if (id !== tipo) pedirTroca(id);
              }}
            >
              <span
                className="compras-linha-icone"
                aria-hidden="true"
                dangerouslySetInnerHTML={{ __html: U.svg(id === "fisica" ? ICONE_PF : U.ICONES["predio"]!) }}
              />
              <span className="compras-cartao-texto">
                <strong>{id === "fisica" ? "PF - Pessoa Física" : "PJ - Pessoa Jurídica"}</strong>
              </span>
              <span
                className="compras-cartao-marca"
                aria-hidden="true"
                dangerouslySetInnerHTML={{ __html: '<svg viewBox="0 0 24 24"><path d="' + CERTO + '"/></svg>' }}
              />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
  const situacaoNo = (
    <Chave
      key="situacao"
      titulo="Situação do cliente"
      ligado={situacao}
      aoTocar={() => setSituacao(!situacao)}
      dica="Cliente inativo continua cadastrado."
    />
  );
  const temCtNo = (
    <Chave
      key="temCt"
      titulo="Terá contrato?"
      ligado={temCt}
      textos={["Sim", "Não"]}
      largo
      dica="Com Sim, os dados completos de quem assina são pedidos aqui e entram no contrato, e o cadastro ganha a etapa Contrato."
      aoTocar={aoMudarContrato}
    />
  );
  // "Preencher endereço" (só nos cadastros simples): desligado, o quadro mostra só a pergunta (compras-so-pergunta) e o endereço não é exigido.
  const simples = cadastro === "simples";
  const sEnd = (
    <Quadro
      key="endereco"
      titulo="Endereço"
      className={simples && !endereco ? "compras-so-pergunta" : undefined}
      pecas={[
        <Chave
          key="sw"
          titulo="Preencher endereço"
          ligado={endereco}
          textos={["Sim", "Não"]}
          largo
          dica="Endereço é opcional neste cadastro."
          style={escondido(simples)}
          aoTocar={() => setEndereco(!endereco)}
        />,
        <Campo key="cep" rotulo="CEP *" icone="CEP">
          <Entrada
            m={m}
            chave="cep"
            rotulo="CEP"
            mascara={C.cepMask}
            props={{ inputMode: "numeric", placeholder: "00000-000", maxLength: 9 }}
            refExterno={guardar("cep")}
            aoDigitar={() => buscarCep(false)}
            aoTeclar={aoEnter(buscarCep)}
          />
        </Campo>,
        <Campo key="rua" rotulo="Rua / logradouro *" icone="Rua / logradouro">
          {texto("logradouro", "Rua / logradouro", 160)}
        </Campo>,
        <Campo key="numero" rotulo="Número *" icone="Número">
          {texto("numero", "Número", 20)}
        </Campo>,
        <Campo key="complemento" rotulo="Complemento *" icone="Complemento">
          {texto("complemento", "Complemento", 80)}
        </Campo>,
        <Campo key="bairro" rotulo="Bairro *" icone="Bairro">
          {texto("bairro", "Bairro", 80)}
        </Campo>,
        <Campo key="cidade" rotulo="Cidade *" icone="Cidade">
          {texto("cidade", "Cidade", 80)}
        </Campo>,
        m.ufCampo,
        <p key="avisoCep" className="profiles-note compras-largo" role="status">
          {avisoCep}
        </p>,
      ]}
    />
  );
  // O " *" da UF (o rótulo é do site): o endereço, quando informado, vai sempre completo (29/11/2026).
  const rotuloUf = m.ufCampo.querySelector(".compras-rotulo");
  if (rotuloUf && rotuloUf.textContent !== "UF *") rotuloUf.textContent = "UF *";

  // Quem assina pela empresa (PJ em etapas): "Terá contrato?" abre o quadro. Sem contrato, o cadastro curto; com, o bloco completo.
  const curto = escondido(!comContrato());
  const repNo = (
    <Quadro
      key="rep"
      titulo="Quem assina pela empresa"
      pecas={[
        temCtNo,
        <Chave
          key="mesmo"
          titulo="O mesmo da etapa anterior"
          ligado={repMesmo}
          textos={["Sim", "Não"]}
          largo
          rotuloDaChave="O mesmo da etapa anterior (assinante)"
          dica="Preenche o nome, o WhatsApp e o e-mail com os da etapa anterior."
          aoTocar={() => {
            const sim = !repMesmo;
            agora.current.repMesmo = sim;
            setRepMesmo(sim);
            pintarRep(sim);
          }}
        />,
        <Campo key="repNome" rotulo="Nome do assinante" icone="Nome do assinante" style={curto}>
          {texto("repNome", "Nome do assinante", 120, repTravado)}
        </Campo>,
        <Campo key="repWhats" rotulo="WhatsApp do assinante" icone="WhatsApp do assinante" style={curto}>
          {tel("repWhatsapp", "WhatsApp do assinante", repTravado)}
        </Campo>,
        <Campo key="repMail" rotulo="E-mail do assinante" icone="E-mail do assinante" style={curto}>
          {email("repEmail", "E-mail do assinante", repTravado)}
        </Campo>,
        m.repAniv.no,
        <Campo key="repCargo" rotulo="Cargo na empresa" icone="Cargo na empresa" style={curto}>
          {seletor("repCargo", "Cargo na empresa", CARGOS_REPRESENTANTE)}
        </Campo>,
      ]}
    />
  );
  m.caixaCompleta.style.display = comContrato() ? "" : "none";

  // Informações de cobrança (17 e 18/11/2026): só "É cliente mensal?"; com Sim, fechamento, forma de pagamento e vencimento já preenchidos.
  const mostraMensal = escondido(mensal);
  const cDados = (
    <Quadro
      key="cobranca"
      titulo="Informações de cobrança"
      pecas={[
        <Chave
          key="mensal"
          titulo="É cliente mensal?"
          ligado={mensal}
          textos={["Sim", "Não"]}
          largo
          dica="Ao marcar Sim, o fechamento, a forma de pagamento e o vencimento já vêm preenchidos."
          aoTocar={() => {
            agora.current.mensal = !mensal;
            setMensal(!mensal);
            etapaCt.pintar();
          }}
        />,
        fixo("Fechamento", "Do dia 1º ao último dia do mês", mostraMensal),
        fixo("Forma de pagamento", nomeDe(FORMAS_PAGAMENTO_CONTRATO, CLIENTE_MENSAL.formaPagamento), mostraMensal),
        fixo("Vencimento", "Todo dia " + CLIENTE_MENSAL.vencimentoDia, mostraMensal),
      ]}
    />
  );

  /* ---------- Páginas de cada modalidade (os mesmos campos mudam de lugar) ---------- */
  // Nada fica solto fora de moldura (18/11/2026): o tipo e a situação abrem o primeiro quadro; no link de cadastro eles não aparecem.
  const sit: Peca[] = opcoes.externo ? [] : [tipoBox, situacaoNo, ...(tipo === "fisica" && m.rcPF ? [temCtNo] : [])];
  const comRevisao = !opcoes.externo && !opcoes.previa;
  const revisao = (
    <div key="revisao" className="compras-largo">
      {revisaoDe ? (
        <>
          <p className="profiles-note">Confira os dados antes de salvar. Para corrigir, toque em Editar no bloco.</p>
          <Blocos
            secoes={secoesCliente(revisaoDe, formatos())}
            aoEditar={(t) => {
              const mapa = etapaDoBloco(tipo, cadastro, contratoPF());
              return t in mapa ? () => ir(mapa[t]!) : null;
            }}
          />
        </>
      ) : null}
    </div>
  );
  let paginas: Peca[][];
  if (contratoPF())
    paginas = [
      [<Quadro key="q" titulo="Dados do cliente" pecas={[...sit, F.nasc]} />, m.caixaPF],
      etapaCt.nos,
      [revisao],
    ];
  else if (tipo === "fisica" && simples)
    paginas = [
      [<Quadro key="q" titulo="Dados pessoais" pecas={[...sit, F.nome, F.whats, F.mail, F.nasc]} />, sEnd],
      ...(comRevisao ? [[revisao]] : []),
    ];
  else if (tipo === "fisica")
    paginas = [
      [<Quadro key="q" titulo="Dados pessoais" pecas={[...sit, F.nome, F.cpf, F.whats, F.mail, F.nasc]} />],
      [sEnd],
      [
        <Quadro
          key="sorteio"
          titulo="Sorteio"
          pecas={[
            <p key="p" className="profiles-note">
              Sorteio — Em definição
            </p>,
            <small key="s" className="profiles-note">
              Funcionalidade futura: por enquanto não há número, participação, prêmio nem regra de sorteio.
            </small>,
          ]}
        />,
      ],
      [revisao],
    ];
  else if (simples)
    paginas = [
      [
        <Quadro
          key="q"
          titulo="Dados da empresa"
          pecas={[...sit, F.cnpj, avisoCnpjNo, F.razao, F.fantasia, F.whats, F.mail]}
        />,
        sEnd,
      ],
      ...(comRevisao ? [[revisao]] : []),
    ];
  else
    paginas = [
      [
        <Quadro
          key="q"
          titulo="Dados da empresa"
          pecas={[...sit, F.cnpj, avisoCnpjNo, F.razao, F.fantasia, F.regime]}
        />,
        sEnd,
      ],
      [
        <Quadro
          key="contato"
          titulo="Dados do responsável financeiro"
          pecas={[F.contatoNome, F.whats, F.mail, m.aniv.no, fixo("Cargo na empresa", "Financeiro")]}
        />,
        cDados,
      ],
      [repNo, m.caixaCompleta],
      ...(comContrato() ? [etapaCt.nos] : []),
      [revisao],
    ];
  passos.current.length = paginas.length;

  /* ---------- Rodapé das etapas ---------- */
  const total = paginas.length;
  const ultima = passo === total - 1;
  const etapas = total > 1;
  const avancar = () => {
    const falta = opcoes.previa ? "" : conferir()[passo];
    if (falta) {
      setErroEtapa(falta);
      U.sinalizarObrigatorios(passos.current[passo]!);
      return;
    }
    ir(passo + 1);
  };
  const voltar = (
    <button
      key="Voltar"
      className="btn secondary footer-cancel-accent form-back-action"
      type="button"
      onClick={() => ir(passo - 1)}
    >
      Voltar
      <svg className="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d={VOLTAR} />
      </svg>
    </button>
  );
  const cancelar = (
    <button key="Cancelar" className="btn secondary footer-cancel-accent" type="button" onClick={() => dlg.close()}>
      Cancelar
    </button>
  );
  const salvarFim = (
    <button key="Salvar" className="btn" type="submit">
      Salvar
    </button>
  );
  const proxima = (
    <button key="Avançar" className="btn form-next-action" type="button" onClick={avancar}>
      Avançar
    </button>
  );
  const nav: (ReactElement | false)[] = etapas
    ? [passo > 0 && voltar, cancelar, (Boolean(c) || ultima) && salvarFim, !ultima && proxima]
    : [cancelar, salvarFim];

  return (
    <>
      <div className="compras-largo stepper-caixa" ref={barraBox} style={escondido(nomesDasEtapas().length > 0)} />
      <div className="compras-largo">
        {paginas.map((nosDaPagina, k) => (
          <Caixa
            key={geracao + "-" + k}
            className="compras-etapa"
            style={escondido(k === passo)}
            caixaRef={(n) => {
              passos.current[k] = n;
            }}
            pecas={nosDaPagina}
          />
        ))}
      </div>
      <p className="profiles-error compras-largo" role="alert">
        {erroEtapa}
      </p>
      <div className="compras-form-rodape compras-etapas-nav compras-largo">{nav.filter(Boolean)}</div>
    </>
  );
}
