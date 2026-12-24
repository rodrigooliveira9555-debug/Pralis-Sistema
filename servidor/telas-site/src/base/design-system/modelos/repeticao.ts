/* Repetição (Rodrigo, 19/12/2026): o bloco só tem a linha "Repetições" com o + Adicionar (a peça quadroDeLista); o + abre a FOLHA "Repetir" (a mesma que sobe
   de baixo da data e da hora, até 2/3 da tela). Em cima da folha, a barra de pílula (24) com as unidades Hora · Dia · Semana · Mês · Ano numa roleta para os
   lados (a do meio é a escolhida); embaixo dela, colunas pequenas lado a lado, uma roleta para cima e para baixo em cada (movimento em cruz), e tocar numa
   coluna a expande. As colunas de cada unidade: Hora e Dia "A cada"; Semana "A cada" e o dia da semana; Mês "A cada" e o dia do mês; Ano "A cada", o mês e o dia.
   Depois o Fim da repetição (Nunca, Em uma data, Vezes). Rodapé: ✕, + (salvar e criar outra) e ✓. */
import { U, el, type ColunaDaRoleta, type OpcaoDaBarra, type PadraoDoFormulario } from "../site.ts";
import { quadroDeLista } from "./lista.ts";
import { COR, COR_TEXTO, T } from "./pecas.ts";

const DESENHO_REPETIR =
  '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>';
const NOMES_DIA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const NOMES_MES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];
const nomeDoDia = (k: number) => NOMES_DIA[k] ?? "";
const nomeDoMes = (m: string) => (NOMES_MES[Number(m) - 1] ?? "").toLowerCase();

type Unidade = "hora" | "dia" | "semana" | "mes" | "ano";
type Chave = "cada" | "dia" | "mes" | "hh" | "mm" | "modo" | "ordem" | "dsem" | "dmes" | "dmodo";
/** Os valores escolhidos de uma unidade (cada coluna, o jeito e os dias da semana marcados). */
type Valores = Record<Chave, string> & { diasSemana: string[] };
/** Coluna da roleta: [chave, título, valores, textos mostrados]. O primeiro valor é o que vale ao abrir. */
type Coluna = [chave: Chave, titulo: string, valores: string[], textos?: string[]];

const sequencia = (de: number, ate: number) => Array.from({ length: ate - de + 1 }, (_, i) => String(de + i));
// Hora do dia (Rodrigo, 19/12/2026): nas unidades Dia, Semana, Mês e Ano a repartição Hora é dividida em Hora (— = sem hora marcada, depois 00 a 23) e Min. (de 15 em 15), um bloco só repartido por uma linha, como a Semana do mês e o Dia da semana; a unidade Hora tem a pílula A cada | Hora/Dia com as mesmas duas colunas.
const H24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const M60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));
const COLUNAS_HORA: Coluna[] = [
  ["hh", "Hora", H24],
  ["mm", "Min.", M60],
];
const RELOGIO = '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>';
const RELOGIO_SEM = RELOGIO + '<path d="M4 4l16 16"/>';
const COLUNAS_REPETIR: Record<Unidade, Coluna[]> = {
  hora: [["cada", "A cada", sequencia(1, 24)]],
  // Dia (Rodrigo, 19/12/2026): uma pílula A cada | Dia/Sem. | Dia/Mês escolhe o jeito. Dia/Sem.: a semana do mês (vazio, 1ª a 5ª) e o dia (Dom a Sáb); Dia/Mês: o dia, de 1 a 31.
  dia: [["cada", "A cada", sequencia(1, 365)], ...COLUNAS_HORA],
  semana: [["cada", "A cada", sequencia(1, 52)], ["dia", "Dia", ["t"], [""]], ...COLUNAS_HORA],
  mes: [["cada", "A cada", sequencia(1, 12)], ["dia", "Dia", sequencia(1, 31)], ...COLUNAS_HORA],
  ano: [
    ["cada", "A cada", sequencia(1, 10)],
    ["mes", "Mês", sequencia(1, 12), NOMES_MES.map((n) => n.slice(0, 3))],
    ["dia", "Dia", sequencia(1, 31)],
    ...COLUNAS_HORA,
  ],
};
const COLUNAS_DIA_SEMANA: Coluna[] = [
  ["ordem", "Semana", ["0", ...sequencia(1, 5)], ["—", "1ª", "2ª", "3ª", "4ª", "5ª"]],
  ["dsem", "Dia", sequencia(0, 6), NOMES_DIA.map((n) => n.slice(0, 3))],
];
const diaDaSemanaTxt = (v: Valores, comMes: boolean) => {
  const k = Number(v.dsem);
  const m = k === 0 || k === 6;
  const nome = nomeDoDia(k).toLowerCase();
  return v.ordem === "0"
    ? (m ? "todo " : "toda ") + nome
    : (m ? "no " : "na ") + v.ordem + (m ? "º " : "ª ") + nome + (comMes ? " do mês" : "");
};
const MODOS_HORA: OpcaoDaBarra[] = [
  ["cada", "A cada"],
  ["hd", "Hora/Dia"],
];
const COLUNAS_DA_HORA: Record<string, Coluna[]> = {
  cada: [["cada", "A cada", sequencia(1, 24)]],
  hd: [
    ["hh", "Hora", H24],
    ["mm", "Min.", M60],
  ],
};
const COLUNAS_DO_DIA: Record<string, Coluna[]> = {
  cada: [["cada", "A cada", sequencia(1, 365)], ...COLUNAS_HORA],
  sem: [...COLUNAS_DIA_SEMANA, ...COLUNAS_HORA],
  mes: [["dmes", "Dia", sequencia(1, 31)], ...COLUNAS_HORA],
};
const UNIDADE: Record<Unidade, [string, string]> = {
  hora: ["hora", "horas"],
  mes: ["mês", "meses"],
  ano: ["ano", "anos"],
  semana: ["semana", "semanas"],
  dia: ["dia", "dias"],
};
const aCada = (n: string, u: Unidade) => "A cada " + n + " " + UNIDADE[u][n === "1" ? 0 : 1];
const DIAS_DO_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; // fevereiro com 29: a repetição de 29/02 existe nos anos bissextos
const ATE: Record<"hora" | "dia" | "mes" | "ano", number> = { hora: 24, dia: 365, mes: 12, ano: 10 }; // os mesmos limites do "A cada" da folha

/** O que a folha Repetir guarda em cada repetição salva (para o Editar). */
type Repeticao = {
  resumo: string;
  estado: {
    unidade: Unidade;
    valor: Record<Unidade, Valores>;
    fim: string;
    data: string;
    fimHora: { com: boolean; hh: string; mm: string };
    vezes: string;
  };
};

const valoresVazios = (): Valores => ({
  cada: "",
  dia: "",
  mes: "",
  hh: "",
  mm: "",
  modo: "",
  ordem: "",
  dsem: "",
  dmes: "",
  dmodo: "",
  diasSemana: [],
});
const filhoDe = (no: HTMLElement, i: number) => no.children[i] as HTMLElement | undefined;

export function repeticao(P: PadraoDoFormulario, repintar: (() => void) | null) {
  const D = U.DESENHOS_OPCAO; // ícones das opções (Rodrigo, 23/12/2026)
  const TIPOS_REPETIR: OpcaoDaBarra[] = [
    ["hora", "Hora"],
    ["dia", "Dia"],
    ["semana", "Semana"],
    ["mes", "Mês", D["mesGrade"]],
    ["ano", "Ano"],
  ];
  // A coluna Dia (Mês e Ano) tem a própria pílula Dia/Sem. | Dia/Mês (Rodrigo, 19/12/2026): Dia/Sem. vira duas colunas (semana do mês e dia da semana).
  const MODOS_COLUNA_DIA: OpcaoDaBarra[] = [
    ["sem", "Dia/Sem.", D["semana"]],
    ["mes", "Dia/Mês", D["calendario"]],
  ];
  const MODOS_DIA: OpcaoDaBarra[] = [
    ["cada", "A cada"],
    ["sem", "Dia/Sem.", D["semana"]],
    ["mes", "Dia/Mês", D["calendario"]],
  ];
  const barraDeslizante = U.barraDeslizante; // a roleta lateral mora em compras/ui.js (peça única; também a usa a barra de escolha quando os nomes não cabem)

  // Repetição (Rodrigo, 20/12/2026): a primeira linha é a chave Sim / Não (começa em Não). Com Sim, abre embaixo dela duas barras deslizantes lado a lado,
  // a do número e a da unidade (Hora, Dia, Mês, Ano): o escolhido fica fixo no meio e os nomes rolam para um lado e para o outro ("a cada 2 dias"). Abaixo das
  // barras, a linha "Personalização" com o Adicionar, que abre a folha Repetir; o que ela salva entra na lista, embaixo. Com Não, tudo isso recolhe sem
  // apagar nada (voltar ao Sim mostra o que estava).
  const rapida: { repete: boolean; unidade: keyof typeof ATE; cada: string } = {
    repete: false,
    unidade: "dia",
    cada: "1",
  };
  const barras = el("div", "compras-repetir-rapida");
  barras.hidden = true;
  let bNum: ReturnType<typeof barraDeslizante> | null = null;
  const pintarNumero = () => {
    const max = ATE[rapida.unidade];
    if (Number(rapida.cada) > max) rapida.cada = String(max);
    const novo = barraDeslizante(
      sequencia(1, max).map((v): OpcaoDaBarra => [v, v]),
      "A cada",
      rapida.cada,
      (v) => {
        rapida.cada = v;
      },
      44,
    );
    if (bNum) bNum.barra.replaceWith(novo.barra);
    else barras.append(novo.barra); // a quantidade embaixo da unidade (Rodrigo, 21/12/2026)
    novo.definir(rapida.cada);
    bNum = novo;
    if (!barras.hidden) requestAnimationFrame(() => novo.levar(false));
  };
  const bUnRapida = barraDeslizante(
    [
      ["hora", "Hora"],
      ["dia", "Dia"],
      ["mes", "Mês", D["mesGrade"]],
      ["ano", "Ano"],
    ],
    "Repetir por",
    rapida.unidade,
    (u) => {
      rapida.unidade = u as keyof typeof ATE;
      pintarNumero();
    },
    88,
  );
  bUnRapida.definir(rapida.unidade);
  barras.append(bUnRapida.barra);
  pintarNumero();
  const lista = quadroDeLista<Repeticao>(P, repintar, {
    titulo: "Repetição",
    rotulo: "Personalização",
    ariaAdicionar: "Adicionar personalização da repetição",
    classeItem: "repetir-item",
    singular: "Personalização",
    plural: "Personalizações",
    desenho: DESENHO_REPETIR,
    nomeDoItem: (k) => "Repetição " + (k + 1),
    textoDoItem: (r) => r.resumo,
    aoAdicionar: () => abrirFolha(),
  });
  const chave = P.chave("Repetição", false, ["Sim", "Não"], (v) => {
    rapida.repete = v;
    barras.hidden = !v;
    lista.linha.hidden = !v;
    lista.quadro.classList.toggle("repetir-nao", !v);
    if (v)
      requestAnimationFrame(() => {
        bNum?.levar(false);
        bUnRapida.levar(false);
      });
    if (repintar) repintar();
  });
  chave.classList.add("repetir-chave");
  U.iconarLinhas(chave);
  const icChave = chave.querySelector(".compras-campo-icone");
  if (icChave) icChave.innerHTML = U.svg(DESENHO_REPETIR);
  lista.linha.before(chave, barras);
  lista.linha.hidden = true;
  lista.quadro.classList.add("repetir-nao");
  let ultimoTipo: Unidade = "mes";

  function abrirFolha() {
    // Os valores escolhidos de cada unidade ficam guardados enquanto a folha está aberta: trocar de unidade e voltar não perde nada.
    const valor = {} as Record<Unidade, Valores>;
    (Object.entries(COLUNAS_REPETIR) as [Unidade, Coluna[]][]).forEach(([u, cols]) => {
      const v = valoresVazios();
      v.diasSemana = u === "semana" ? ["1"] : [];
      cols.forEach(([ch, , valores]) => {
        v[ch] = valores[0] ?? "";
      });
      valor[u] = v;
    });
    Object.assign(valor.dia, { modo: "cada", ordem: "0", dsem: "0", dmes: "1" });
    Object.assign(valor.hora, { modo: "cada", hh: "00", mm: "00" });
    (["dia", "semana", "mes", "ano"] as const).forEach((u) => {
      valor[u].hh = "";
      valor[u].mm = "00";
    }); // começam sem horário
    (["mes", "ano"] as const).forEach((u) => Object.assign(valor[u], { dmodo: "mes", ordem: "0", dsem: "0" }));
    let unidade: Unidade = ultimoTipo;
    const folha = el("div", "compras-folha compras-repetir-folha");
    folha.hidden = true;
    folha.style.setProperty("--menu-accent", COR);
    folha.style.setProperty("--dialog-accent", COR);
    folha.style.setProperty("--panel-text", COR_TEXTO);
    const caixa = el("div", "compras-folha-caixa");
    caixa.dataset["maisAlta"] = "1"; // com o Fim aberto a folha pode subir a 4/5 da tela
    const fechar = (depois?: () => void) =>
      U.mostrarFolha(folha, false, () => {
        folha.remove();
        if (depois) depois();
      });

    // A barra das unidades: pílula de 24, de ponta a ponta (12 da lateral), numa roleta para os lados; a do meio é a escolhida.
    const bUn = barraDeslizante(
      TIPOS_REPETIR,
      "Repetir por",
      unidade,
      (u) => {
        unidade = u as Unidade;
        ultimoTipo = unidade;
        pintarColunas();
      },
      88,
    );
    const barra = bUn.barra;
    const marcarUnidade = () => bUn.definir(unidade);
    const levarUnidadeAoMeio = (suave: boolean) => bUn.levar(suave);

    // As colunas da unidade escolhida: roletas para cima e para baixo, pequenas, lado a lado; tocar numa a expande.
    const colunas = el("div", "compras-aniv-painel compras-repetir-colunas");
    // Lançar horário: C/horário | S/horário, no mesmo desenho do botão Fixo / Solto (círculo com o ícone + escrito), lá em cima, na ponta direita. Só nas unidades Dia, Semana, Mês e Ano.
    const criarChave = (aoTocar: () => void) => {
      const botao = el("button", "compras-repetir-chave");
      botao.type = "button";
      const texto = el("span");
      const linha = el("div", "compras-repetir-linha-chave");
      linha.append(botao);
      botao.onclick = aoTocar;
      const pintar = (com: boolean) => {
        botao.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (com ? RELOGIO : RELOGIO_SEM) + "</svg>";
        texto.textContent = com ? "C/horário" : "S/horário";
        botao.append(texto);
        botao.setAttribute("aria-pressed", String(com));
        botao.title = com ? "Com horário. Tocar para lançar sem horário" : "Sem horário. Tocar para lançar com horário";
      };
      return { linha, pintar };
    };
    const cUn = criarChave(() => {
      valor[unidade].hh = valor[unidade].hh === "" ? "00" : "";
      valor[unidade].mm = "00";
      pintarColunas();
    });
    const linhaChave = cUn.linha;
    const pintarChave = () => {
      cUn.pintar(valor[unidade].hh !== "");
      linhaChave.hidden = unidade === "hora";
    };
    const definicoes = (cols: Coluna[], v: Partial<Record<Chave, string>>): ColunaDaRoleta[] =>
      cols.map(([ch, titulo, valores, textos]) => ({
        titulo,
        valores,
        textos,
        nome: (x) => titulo + " " + (textos ? textos[valores.indexOf(x)] : x),
        pegar: () => v[ch] ?? "",
        por: (x) => {
          v[ch] = x;
        },
      }));
    function pintarColunas() {
      const v = valor[unidade];
      const temDia = unidade === "mes" || unidade === "ano";
      const porSemana = temDia && v.dmodo === "sem";
      let colunasDaUnidade: Coluna[] =
        unidade === "hora"
          ? (COLUNAS_DA_HORA[v.modo] ?? [])
          : unidade === "dia"
            ? (COLUNAS_DO_DIA[v.modo] ?? [])
            : temDia
              ? COLUNAS_REPETIR[unidade].flatMap((c) => (c[0] === "dia" && porSemana ? COLUNAS_DIA_SEMANA : [c]))
              : COLUNAS_REPETIR[unidade];
      const semHorario = unidade !== "hora" && v.hh === "";
      if (semHorario) colunasDaUnidade = colunasDaUnidade.filter(([c]) => c !== "hh" && c !== "mm");
      const r = U.roletaDeColunas(definicoes(colunasDaUnidade, v), {
        aoMudar: () => {
          r.marcar();
          atualizarFrase();
        },
        aoEnter: () => salvarEFechar(),
      });
      r.marcar();
      // Na unidade Dia, a pílula A cada | Dia/Sem. | Dia/Mês fica acima das colunas.
      const bDia =
        unidade !== "dia" && unidade !== "hora"
          ? null
          : barraDeslizante(
              unidade === "dia" ? MODOS_DIA : MODOS_HORA,
              unidade === "dia" ? "Jeito de repetir por dia" : "Jeito de repetir por hora",
              v.modo,
              (k) => {
                v.modo = k;
                pintarColunas();
              },
              88,
            );
      const pilulaDoDia = bDia && bDia.barra;
      if (bDia) requestAnimationFrame(() => bDia.levar(false));
      // Mês e Ano: a tarja da coluna Dia leva a pílula Dia/Sem. | Dia/Mês (em Dia/Sem. ela cobre as duas colunas).
      if (temDia) {
        const i = colunasDaUnidade.findIndex(([c]) => c === (porSemana ? "ordem" : "dia"));
        const bCol = barraDeslizante(
          MODOS_COLUNA_DIA,
          "Dia da semana ou dia do mês",
          v.dmodo,
          (k) => {
            v.dmodo = k;
            pintarColunas();
          },
          76,
        );
        requestAnimationFrame(() => bCol.levar(false));
        const tarja = filhoDe(r.cabecalho, i);
        tarja?.replaceChildren(bCol.barra);
        if (porSemana && tarja) {
          tarja.style.gridColumn = "span 2";
          const ao = filhoDe(r.cabecalho, i + 1);
          if (ao) ao.style.display = "none";
        }
      }
      // Só Semana do mês + Dia da semana formam um bloco só, repartido por uma linha (Rodrigo, 19/12/2026).
      r.rodas.querySelectorAll(".compras-hora-lista").forEach((l, k) => {
        const ch = colunasDaUnidade[k]?.[0];
        l.classList.toggle("junta-ini", ch === "ordem" || ch === "hh");
        l.classList.toggle("junta-fim", ch === "dsem" || ch === "mm");
      });
      // Hora e Min. dividem uma repartição: um título só (Hora) por cima das duas, e os dois pontinhos dentro da faixa roxa, entre a hora e o minuto.
      {
        const ih = colunasDaUnidade.findIndex(([c]) => c === "hh");
        if (ih >= 0) juntarHora(r.cabecalho, r.rodas, ih);
      }
      colunas.replaceChildren(...(pilulaDoDia ? [pilulaDoDia] : []), r.cabecalho, r.rodas);
      pintarChave();
      // Dia da semana: bolinhas D S T Q Q S S, de marcar vários dias (Rodrigo, 19/12/2026); no lugar da roleta daquela coluna.
      colunasDaUnidade.forEach(([ch], i) => {
        if (ch !== "dia" || unidade !== "semana") return;
        const caixaDias = el("div", "compras-repetir-dias");
        caixaDias.setAttribute("role", "group");
        caixaDias.setAttribute("aria-label", "Dias da semana");
        caixaDias.style.gridArea = "1 / " + (i + 1);
        const pintarDias = () =>
          caixaDias.replaceChildren(
            ...NOMES_DIA.map((n, k) => {
              const marcado = v.diasSemana.includes(String(k));
              const b = el("button", "compras-repetir-dia", n.slice(0, 1));
              b.type = "button";
              b.title = n;
              b.setAttribute("aria-label", n);
              b.setAttribute("aria-pressed", String(marcado));
              b.onclick = () => {
                const d = v.diasSemana;
                const p = d.indexOf(String(k));
                if (p >= 0) d.splice(p, 1);
                else d.push(String(k));
                pintarDias();
                atualizarFrase();
              };
              return b;
            }),
          );
        const roda = r.rodas.querySelectorAll<HTMLElement>(":scope > .compras-hora-lista")[i];
        if (roda) roda.style.display = "none";
        pintarDias();
        r.rodas.append(caixaDias);
      });
      const listas = [...r.rodas.querySelectorAll<HTMLElement>(":scope > .compras-hora-lista")];
      const faixa = r.rodas.querySelector<HTMLElement>(":scope > .compras-hora-faixa");
      // As repartições têm sempre o mesmo tamanho: Semana do mês + Dia da semana dividem entre si UMA repartição (meio a meio); tocar numa coluna expande a repartição dela.
      const PARES: [Chave, Chave][] = [
        ["ordem", "dsem"],
        ["hh", "mm"],
      ];
      const parDe = (k: number) => {
        const ch = colunasDaUnidade[k]?.[0];
        return PARES.find((p) => ch !== undefined && p.includes(ch));
      };
      const doPar = (k: number) => !!parDe(k);
      const repartDe = (k: number) => {
        const par = parDe(k);
        return par ? colunasDaUnidade.findIndex(([c]) => c === par[0]) : k;
      };
      const expandir = (i: number) => {
        const modelo =
          listas.length > 1
            ? listas
                .map((_, k) => (doPar(k) ? 0.5 : 1) * (i >= 0 && repartDe(k) === repartDe(i) ? 1.8 : 1) + "fr")
                .join(" ")
            : "";
        [r.cabecalho, r.rodas, faixa].forEach((no) => {
          if (no) no.style.gridTemplateColumns = modelo;
        });
      };
      if (listas.some((_, k) => doPar(k))) expandir(-1);
      listas.forEach((l, i) => {
        l.addEventListener("pointerdown", () => expandir(i));
        l.addEventListener("focus", () => expandir(i));
      });
      requestAnimationFrame(() => r.posicionar());
      marcarUnidade();
      atualizarFrase();
    }

    // O fim da repetição, como era (Nunca, Em uma data, Vezes).
    const fim = P.barra(
      "Fim da repetição",
      [
        ["nunca", "Nunca"],
        ["data", "Em uma data", D["calendarioCheck"]],
        ["vezes", "Vezes"],
      ],
      "nunca",
      () => pintarFim(),
    );
    const fimData = P.data("Termina em");
    // O fim em uma data também aceita horário (C/horário | S/horário) com Hora e Min. num bloco só (Rodrigo, 19/12/2026).
    const fimHora = { com: false, hh: "00", mm: "00" };
    // Tocar em "Termina em" expande a data na roleta (Dia, Mês, Ano) aqui mesmo, no lugar do calendário em folha; a roleta da hora encolhe para dar lugar (Rodrigo, 19/12/2026).
    let fimDataAberta = false;
    const hojeISO = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
    const alternarData = (e: Event) => {
      e.stopPropagation();
      e.preventDefault();
      fimDataAberta = !fimDataAberta;
      pintarFim();
    };
    fimData.no.addEventListener("click", alternarData, true);
    fimData.no.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "ArrowDown") alternarData(e);
      },
      true,
    );
    const cFim = criarChave(() => {
      fimHora.com = !fimHora.com;
      pintarFim();
    });
    const roletaDaData = () => {
      const [a = "", m = "", d = ""] = (fimData.valor() || hojeISO()).split("-");
      const est: Record<string, string> = { a, m: String(Number(m)), d: String(Number(d)) };
      const ano0 = Number(hojeISO().slice(0, 4));
      const anos = Array.from({ length: 31 }, (_, i) => String(ano0 + i));
      if (!anos.includes(a)) anos.push(a);
      const grava = () => {
        const diasNoMes = new Date(Number(est["a"]), Number(est["m"]), 0).getDate();
        if (Number(est["d"]) > diasNoMes) est["d"] = String(diasNoMes);
        fimData.definir(est["a"] + "-" + (est["m"] ?? "").padStart(2, "0") + "-" + (est["d"] ?? "").padStart(2, "0"));
      };
      const cols: [string, string, string[], string[] | null][] = [
        ["d", "Dia", sequencia(1, 31), null],
        ["m", "Mês", sequencia(1, 12), NOMES_MES.map((n) => n.slice(0, 3))],
        ["a", "Ano", anos, null],
      ];
      const defs: ColunaDaRoleta[] = cols.map(([ch, titulo, valores, textos]) => ({
        titulo,
        valores,
        textos,
        nome: (v) => titulo + " " + (textos ? textos[valores.indexOf(v)] : v),
        pegar: () => est[ch] ?? "",
        por: (v) => {
          est[ch] = v;
        },
      }));
      const r = U.roletaDeColunas(defs, {
        aoMudar: () => {
          grava();
          r.marcar();
          atualizarFrase();
        },
      });
      r.marcar();
      if (!fimData.valor()) grava();
      const no = el("div", "compras-aniv-painel compras-repetir-colunas");
      no.append(r.cabecalho, r.rodas);
      requestAnimationFrame(() => r.posicionar());
      return no;
    };
    const roletaDoFim = (compacta: boolean) => {
      const r = U.roletaDeColunas(definicoes(COLUNAS_HORA, fimHora), {
        aoMudar: () => {
          r.marcar();
          atualizarFrase();
        },
      });
      r.marcar();
      juntarHora(r.cabecalho, r.rodas, 0);
      const no = el("div", "compras-aniv-painel compras-repetir-colunas");
      no.classList.toggle("compacta", compacta);
      no.append(r.cabecalho, r.rodas);
      requestAnimationFrame(() => r.posicionar());
      return no;
    };
    const vezes = U.roletaNumero({ rotulo: "Quantas vezes", titulo: "Quantas vezes", min: 1, max: 365, valor: "12" });
    const linhaVezes = P.linha("Quantas vezes", vezes.input, vezes.painel);
    linhaVezes.classList.add("compras-aniv");
    // O fim da repetição é um segundo bloco, embaixo, no mesmo padrão do de cima: cabeçalho roxo de 60 (título e frase) e o conteúdo; com data ou vezes ele cresce para cima.
    const corpoFim = el("div", "compras-repetir-fim-corpo");
    const fraseDoFim = el("div", "compras-repetir-frase");
    const iconeDoFim = el("span", "compras-campo-icone");
    iconeDoFim.setAttribute("aria-hidden", "true");
    iconeDoFim.innerHTML = U.svg(DESENHO_REPETIR);
    const tituloDoFim = el("strong", "compras-folha-titulo");
    tituloDoFim.append(iconeDoFim, el("span", "compras-folha-titulo-texto", "Fim:"));
    const cabDoFim = el("div", "compras-folha-cab compras-folha-cab-sem-botoes");
    cabDoFim.append(tituloDoFim, fraseDoFim);
    const blocoFim = el("div", "compras-repetir-fim-bloco");
    blocoFim.append(cabDoFim, corpoFim);
    function pintarFim() {
      cFim.pintar(fimHora.com);
      corpoFim.replaceChildren(
        fim.no,
        ...(fim.value === "data"
          ? [
              fimData.no,
              ...(fimDataAberta ? [roletaDaData()] : []),
              cFim.linha,
              ...(fimHora.com ? [roletaDoFim(fimDataAberta)] : []),
            ]
          : []),
        ...(fim.value === "vezes" ? [linhaVezes] : []),
      );
      U.iconarLinhas(corpoFim);
      atualizarFrase();
      requestAnimationFrame(() => U.alturaDaFolha(caixa));
    }
    corpoFim.addEventListener("change", () => atualizarFrase());
    corpoFim.addEventListener("input", () => atualizarFrase());

    const frase = el("div", "compras-repetir-frase");
    frase.setAttribute("aria-live", "polite");
    const feitas = el("div", "compras-repetir-feitas");
    const erro = el("p", "profiles-error compras-repetir-erro");
    erro.setAttribute("role", "alert");
    const resumir = () => {
      const v = valor[unidade];
      let txt = aCada(v.cada, unidade);
      const dias = v.diasSemana
        .map(Number)
        .sort((x, y) => x - y)
        .map((k) => nomeDoDia(k).toLowerCase());
      const dito = dias.length > 1 ? dias.slice(0, -1).join(", ") + " e " + dias[dias.length - 1] : dias.join("");
      if (unidade === "dia") {
        if (v.modo === "mes") txt = "No dia " + v.dmes + " de cada mês";
        else if (v.modo === "sem") {
          const t = diaDaSemanaTxt(v, true);
          txt = t.charAt(0).toUpperCase() + t.slice(1);
        }
      } else if (unidade === "hora") {
        if (v.modo === "hd") txt = "Todo dia, às " + v.hh + ":" + v.mm;
      } else if (unidade === "semana") txt += dito ? ", " + dito : "";
      else if (unidade === "mes") txt += v.dmodo === "sem" ? ", " + diaDaSemanaTxt(v, false) : ", no dia " + v.dia;
      else if (unidade === "ano")
        txt +=
          v.dmodo === "sem"
            ? ", em " + nomeDoMes(v.mes) + ", " + diaDaSemanaTxt(v, false)
            : ", em " + v.dia + " de " + nomeDoMes(v.mes);
      if (v.hh && unidade !== "hora") txt += ", às " + v.hh + ":" + (v.mm || "00");
      return txt;
    };
    const textoDoFim = () => {
      const f = fim.value;
      return f === "data"
        ? "até " +
            (fimData.valor() ? fimData.input.value : "—") +
            (fimHora.com ? ", às " + fimHora.hh + ":" + fimHora.mm : "")
        : f === "vezes"
          ? (vezes.input.value || "12") + " vezes"
          : "";
    };
    const resumoCompleto = () => resumir() + (textoDoFim() ? ", " + textoDoFim() : "");
    const validar = () => {
      const v = valor[unidade];
      if (unidade === "semana" && !v.diasSemana.length) return "Escolha ao menos um dia da semana.";
      if (unidade === "ano" && v.dmodo === "mes" && Number(v.dia) > (DIAS_DO_MES[Number(v.mes) - 1] ?? 31))
        return (NOMES_MES[Number(v.mes) - 1] ?? "") + " não tem dia " + v.dia + ".";
      if (fim.value === "data" && !fimData.valor()) return "Diga em que data a repetição termina.";
      return "";
    };
    const atualizarFrase = () => {
      frase.textContent = resumir() + ".";
      const t = textoDoFim();
      fraseDoFim.textContent = t ? t.charAt(0).toUpperCase() + t.slice(1) + "." : "Nunca termina.";
    };
    const salvar = () => {
      const msg = validar();
      erro.textContent = msg;
      if (msg) return null;
      return (
        lista.adicionar({
          resumo: resumoCompleto(),
          estado: {
            unidade,
            valor: JSON.parse(JSON.stringify(valor)) as Record<Unidade, Valores>,
            fim: fim.value,
            data: fimData.valor(),
            fimHora: { ...fimHora },
            vezes: vezes.input.value,
          },
        }) ?? null
      );
    };
    function salvarEFechar() {
      if (salvar()) fechar();
    }
    function salvarECriar() {
      const item = salvar();
      if (!item) return;
      const pilula = el("div", "compras-repetir-pilula");
      pilula.append(el("span", "compras-repetir-pilula-texto", item.resumo));
      const editar = U.botaoDaFolha(
        "editar",
        "Editar esta repetição",
        '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
        () => carregar(item, pilula),
      );
      const excluir = U.botaoDaFolha("excluir", "Excluir esta repetição", T()?.pecas.ICONE.lixeira ?? "", () => {
        lista.remover(item);
        pilula.remove();
      });
      // A setinha abre e fecha o editar e o excluir (Rodrigo, 19/12/2026).
      const seta = U.botaoDaFolha("seta", "Mostrar editar e excluir", '<path d="m15 6-6 6 6 6"/>', () => {
        const abrir = editar.hidden;
        editar.hidden = !abrir;
        excluir.hidden = !abrir;
        seta.setAttribute("aria-expanded", String(abrir));
        pilula.classList.toggle("aberta", abrir);
      });
      seta.setAttribute("aria-expanded", "false");
      editar.hidden = true;
      excluir.hidden = true;
      pilula.append(seta, editar, excluir);
      feitas.append(pilula);
      feitas.scrollTop = feitas.scrollHeight;
      requestAnimationFrame(() => U.alturaDaFolha(caixa));
    }
    // Editar: a repetição volta para as roletas (sai da lista, e ao salvar entra de novo com o que foi mudado).
    function carregar(item: Repeticao, pilula: HTMLElement) {
      const e = item.estado;
      (Object.keys(e.valor) as Unidade[]).forEach((u) => {
        valor[u] = e.valor[u];
      });
      unidade = e.unidade;
      ultimoTipo = unidade;
      lista.remover(item);
      pilula.remove();
      marcarUnidade();
      levarUnidadeAoMeio(false);
      pintarColunas();
      fim.value = e.fim;
      if (e.fimHora) Object.assign(fimHora, e.fimHora);
      if (e.data) fimData.definir(e.data);
      if (e.vezes) vezes.definir(e.vezes);
      pintarFim();
      atualizarFrase();
    }
    const pe = el("div", "compras-data-pe");
    const iconeTitulo = el("span", "compras-campo-icone");
    iconeTitulo.setAttribute("aria-hidden", "true");
    iconeTitulo.innerHTML = U.svg(DESENHO_REPETIR);
    const cab = U.cabecalhoFolha("Repetir:", {
      aoFechar: () => fechar(),
      aoConfirmar: salvarEFechar,
      rodape: pe,
      icone: iconeTitulo,
      centro: frase,
    });
    const criar = el("button", "compras-folha-botao-texto acao-do-quadro");
    criar.type = "button";
    criar.setAttribute("aria-label", "Salvar e criar outra repetição");
    criar.innerHTML =
      '<span class="bola">' +
      U.svg('<path d="M12 5v14M5 12h14"/>') +
      '</span><span class="texto">Salvar e criar</span>';
    criar.onclick = salvarECriar;
    pe.insertBefore(criar, pe.querySelector(".confirmar"));
    const corpo = el("div", "compras-repetir-corpo");
    const selecao = el("div", "compras-repetir-selecao");
    selecao.append(linhaChave, barra, colunas, erro);
    corpo.append(selecao, feitas);
    caixa.append(cab, corpo, blocoFim, pe);
    pintarFim();
    folha.append(caixa);
    folha.addEventListener("pointerdown", (e) => {
      if (e.target === folha) {
        e.preventDefault();
        fechar();
      }
    });
    folha.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        fechar();
      }
    });
    (lista.quadro.closest("dialog") || document.body).append(folha);
    pintarColunas();
    marcarUnidade();
    U.mostrarFolha(folha, true);
    requestAnimationFrame(() => requestAnimationFrame(() => levarUnidadeAoMeio(false)));
  }
  return lista.quadro;
}

/** Hora e Min. num bloco só: um título (Hora) por cima das duas colunas e os dois pontinhos na faixa, entre a hora e o minuto. */
function juntarHora(cabecalho: HTMLElement, rodas: HTMLElement, ih: number) {
  const titulo = filhoDe(cabecalho, ih);
  if (titulo) {
    titulo.textContent = "Hora";
    titulo.style.gridColumn = "span 2";
  }
  const min = filhoDe(cabecalho, ih + 1);
  if (min) min.style.display = "none";
  const ls = rodas.querySelectorAll(":scope > .compras-hora-lista");
  ls[ih]?.classList.add("junta-ini");
  ls[ih + 1]?.classList.add("junta-fim");
  const faixa = rodas.querySelector(":scope > .compras-hora-faixa");
  faixa?.children[ih]?.classList.add("dois-pontos");
}
