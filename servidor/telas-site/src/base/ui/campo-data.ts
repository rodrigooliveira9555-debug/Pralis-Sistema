// Campo de data com calendário (24/11/2026, pedido do Marco na tela VND - Vendas dos PDVs). Era dist/compras/campo-data.js; migração para
// TypeScript, 23/12/2026, sem mudar nada. Mesmo desenho do campo de hora: o campo com a máscara DD/MM/AA e o botão redondo do calendário;
// tocar no campo ou no botão abre o painel com o mês, a linha dos dias da semana e os dias; o escolhido fica cheio na cor do menu e o dia de
// hoje tem contorno. Escolher o dia fecha o painel e devolve o foco; Esc fecha. O valor é ISO (AAAA-MM-DD); o texto segue CicluzDateFields.
// Limpar esvazia o campo e, ao tocar no título, a escolha de Mês e Ano (12 anos por vez) para ir longe sem passar mês a mês (25/11/2026).
// Uso: const d = U.campoData({ valor, rotulo }); a tela põe d.caixa no campo e d.painel ao lado; lê d.valor(); ouve 'change' em d.input.
import { botao as novoBotao, el } from "./basico.ts";
import { entrada } from "./campos.ts";
import { PAUSA_DO_CHECK, flutuante } from "./folha.ts";
import { botoesModoData, digitarNoPainel, modoData, roletaDeColunas } from "./roletas.ts";
import { site } from "../compras/site.ts";

type Datas = {
  valid(iso: string): boolean;
  display(iso: string): string;
  mask(texto: string): string;
  parse(texto: string, referencia: string): string;
};
const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
const SEMANA: [string, string][] = [
  ["D", "Domingo"],
  ["S", "Segunda"],
  ["T", "Terça"],
  ["Q", "Quarta"],
  ["Q", "Quinta"],
  ["S", "Sexta"],
  ["S", "Sábado"],
];
const hojeIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const doisDigitos = (n: number) => String(n).padStart(2, "0");

export function campoData({ valor = "", rotulo = "Data" }: { valor?: string; rotulo?: string } = {}) {
  const F = site()["CicluzDateFields"] as Datas;
  let atual = F.valid(valor) ? valor : "";
  let ultimo = atual; // última data válida: só serve de referência para o século de um ano digitado com dois números
  let mes = (atual || hojeIso()).slice(0, 7); // AAAA-MM à vista no painel
  const anoEMes = () => mes.split("-").map(Number) as [number, number];
  // Dias liberados (opcional; Rodrigo, 15/12/2026, vencimento em dinheiro só nas sextas): fora da regra o dia fica apagado na grade e, digitado ou
  // posto na roleta, deixa o campo inválido com o motivo. Sem regra (o normal), todos os dias valem.
  let liberado: ((iso: string) => boolean) | null = null;
  let motivo = "";
  const pode = (iso: string) => !iso || !liberado || liberado(iso);
  const input = entrada("text", F.display(atual), {
    inputMode: "numeric",
    placeholder: "DD/MM/AA",
    maxLength: 8,
    autocomplete: "off",
  });
  input.setAttribute("aria-label", rotulo);
  input.dataset["textoLivre"] = "1";
  const botao = el("button", "shortcut-circle compras-redondo");
  botao.type = "button";
  botao.title = "Abrir o calendário";
  botao.setAttribute("aria-label", rotulo + ": abrir o calendário");
  botao.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
  const caixa = el("div", "compras-aniv-campo compras-data-campo");
  caixa.append(input, botao);

  const painel = el("div", "compras-escolha-painel compras-aniv-painel compras-data-painel");
  painel.setAttribute("role", "dialog");
  painel.setAttribute("aria-label", rotulo + ": calendário");
  const titulo = el("button", "compras-data-titulo compras-data-titulo-botao");
  titulo.type = "button";
  titulo.setAttribute("aria-live", "polite");
  let modoMesAno = false;
  let anoBase = 0;
  const passo = (rot: string, desenho: string, delta: number) => {
    const b = el("button", "compras-data-passo");
    b.type = "button";
    b.setAttribute("aria-label", rot);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + desenho + '"/></svg>';
    b.onclick = () => {
      if (modoMesAno) {
        anoBase += 12 * delta;
        pintar();
        return;
      }
      const [a, m] = anoEMes();
      const d = new Date(Date.UTC(a, m - 1 + delta, 1));
      mes = d.toISOString().slice(0, 7);
      pintar();
    };
    return b;
  };
  const topo = el("div", "compras-data-topo");
  topo.append(passo("Mês anterior", "m15 5-7 7 7 7", -1), titulo, passo("Próximo mês", "m9 5 7 7-7 7", 1));
  const grade = el("div", "compras-grade-escolha em-7 compras-data-grade");
  grade.setAttribute("role", "grid");
  const gradeMes = el("div", "compras-grade-escolha em-4");
  const gradeAno = el("div", "compras-grade-escolha em-4");
  const vistaMesAno = el("div", "compras-data-vista");
  vistaMesAno.hidden = true;
  vistaMesAno.append(el("span", "compras-rotulo", "Mês"), gradeMes, el("span", "compras-rotulo", "Ano"), gradeAno);
  const atalhoHoje = novoBotao("Hoje", () => escolher(hojeIso()), "compras-chip");
  const atalhoLimpar = novoBotao("Limpar", () => escolher(""), "compras-chip");
  const pe = el("div", "compras-data-pe");
  pe.append(atalhoLimpar, atalhoHoje);
  titulo.onclick = () => {
    modoMesAno = !modoMesAno;
    anoBase = Number(mes.slice(0, 4)) - 5;
    pintar();
  };
  // Digitar dentro da folha (Rodrigo, 13/12/2026): DD/MM/AA com as barras sozinhas; Enter aceita a data completa.
  const digitar = digitarNoPainel(input, {
    rotulo,
    placeholder: "DD/MM/AA",
    maxLength: 8,
    completo: () => Boolean(atual),
    aoEnter: () => escolher(atual),
  });
  painel.append(digitar.no, topo, grade, vistaMesAno, pe);
  /* Segundo modelo (Rodrigo, 10/12/2026; só na folha do cadastro piloto): a roleta com TRÊS colunas, dia, mês e ano, que se arrastam (a mesma
     peça da hora e do aniversário). O modelo segue a última escolha guardada no aparelho (U.modoData). A roleta abre na data do campo ou, vazio,
     na de hoje; mexer em qualquer coluna já escreve a data inteira; tocar num ano escolhe e fecha. */
  const anoHoje = Number(hojeIso().slice(0, 4));
  const ANOS = Array.from({ length: anoHoje + 31 - 1920 }, (_, i) => String(1920 + i));
  let rd = "";
  let rm = "";
  let ra = "";
  const carregarRoleta = () => {
    const base = atual || hojeIso();
    ra = base.slice(0, 4);
    rm = base.slice(5, 7);
    rd = base.slice(8, 10);
  };
  const gravarRoleta = () => {
    const ultimoDia = new Date(Date.UTC(Number(ra), Number(rm), 0)).getUTCDate();
    if (Number(rd) > ultimoDia) rd = doisDigitos(ultimoDia);
    const iso = ra + "-" + rm + "-" + rd;
    atual = iso;
    ultimo = iso;
    mes = iso.slice(0, 7);
    input.value = F.display(iso);
    conferir();
    input.dispatchEvent(new Event("change", { bubbles: true }));
    roleta.marcar();
    digitar.sincronizar();
  };
  const roleta = roletaDeColunas(
    [
      {
        titulo: "Dia",
        valores: Array.from({ length: 31 }, (_, i) => doisDigitos(i + 1)),
        nome: (v) => "Dia " + Number(v),
        pegar: () => rd,
        por: (v) => {
          rd = v;
        },
      },
      {
        titulo: "Mês",
        valores: MESES.map((_, i) => doisDigitos(i + 1)),
        textos: MESES.map((n) => n.slice(0, 3)),
        nome: (v) => MESES[Number(v) - 1]!,
        pegar: () => rm,
        por: (v) => {
          rm = v;
        },
      },
      {
        titulo: "Ano",
        valores: ANOS,
        nome: (v) => "Ano " + v,
        pegar: () => ra,
        por: (v) => {
          ra = v;
        },
        aoTocar: () => {
          setTimeout(() => {
            abrir(false);
            input.focus();
          }, 280);
          return true;
        },
      },
    ],
    {
      aoMudar: gravarRoleta,
      aoEnter: () => {
        abrir(false);
        input.focus();
      },
    },
  );
  const vistaRoleta = el("div", "compras-aniv-roleta");
  vistaRoleta.append(roleta.cabecalho, roleta.rodas);
  vistaRoleta.hidden = true;
  painel.insertBefore(vistaRoleta, pe);
  const aplicarModo = () => {
    const naRoleta = painel.classList.contains("compras-folha") && modoData === "roleta";
    topo.hidden = naRoleta;
    grade.hidden = naRoleta;
    vistaRoleta.hidden = !naRoleta;
    if (naRoleta) {
      vistaMesAno.hidden = true;
      carregarRoleta();
      roleta.marcar();
      roleta.posicionar();
    } else pintar();
  };
  const abrir: (sim: boolean) => void = flutuante(caixa, painel, {
    cabecalhoExtra: botoesModoData(aplicarModo),
    aoAbrir: () => {
      aplicarModo();
      digitar.focar();
    },
  });

  function conferir() {
    const ok = pode(atual);
    input.setCustomValidity(ok ? "" : motivo);
    if (ok) input.removeAttribute("aria-invalid");
    else input.setAttribute("aria-invalid", "true");
    return ok;
  }
  function escolher(iso: string) {
    if (!pode(iso)) return;
    atual = iso;
    if (iso) ultimo = iso;
    mes = (iso || hojeIso()).slice(0, 7);
    input.value = iso ? F.display(iso) : "";
    input.setCustomValidity("");
    input.removeAttribute("aria-invalid");
    abrir(false);
    input.focus();
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function pintar() {
    const [a, m] = anoEMes();
    titulo.textContent = MESES[m - 1] + " de " + a + (modoMesAno ? " ▴" : " ▾");
    titulo.title = modoMesAno ? "Voltar aos dias" : "Escolher o mês e o ano";
    // Tocar no mês e ano abre os TRÊS quadros juntos (Rodrigo, 26/11/2026): os dias, o mês e o ano.
    vistaMesAno.hidden = !modoMesAno;
    if (modoMesAno) {
      const celula = (texto: string, marcado: boolean, nome: string, aoTocar: () => void) => {
        const b = el("button", "compras-grade-celula", texto);
        b.type = "button";
        b.setAttribute("aria-pressed", String(marcado));
        b.setAttribute("aria-label", nome);
        b.onclick = aoTocar;
        return b;
      };
      gradeMes.replaceChildren(
        ...MESES.map((n, i) =>
          celula(n.slice(0, 3), m === i + 1, n, () => {
            mes = a + "-" + doisDigitos(i + 1);
            pintar();
          }),
        ),
      );
      gradeAno.replaceChildren(
        ...Array.from({ length: 12 }, (_, i) =>
          celula(String(anoBase + i), a === anoBase + i, "Ano " + (anoBase + i), () => {
            mes = anoBase + i + "-" + doisDigitos(m);
            pintar();
          }),
        ),
      );
    }
    const primeiro = new Date(Date.UTC(a, m - 1, 1)).getUTCDay();
    const dias = new Date(Date.UTC(a, m, 0)).getUTCDate();
    const hoje = hojeIso();
    const cabecalho = SEMANA.map(([l, nome]) => {
      const c = el("span", "compras-data-semana", l);
      c.title = nome;
      c.setAttribute("aria-hidden", "true");
      return c;
    });
    const vazios = Array.from({ length: primeiro }, () => el("span"));
    const celulas = Array.from({ length: dias }, (_, i) => {
      const iso = a + "-" + doisDigitos(m) + "-" + doisDigitos(i + 1);
      const semana = (primeiro + i) % 7; // 0 = domingo, 6 = sábado: cinza um pouco mais escuro (Rodrigo, 13/12/2026)
      const b = el(
        "button",
        "compras-grade-celula" + (iso === hoje ? " hoje" : "") + (semana === 0 || semana === 6 ? " fim-de-semana" : ""),
        String(i + 1),
      );
      b.type = "button";
      if (!pode(iso)) {
        b.disabled = true;
        b.title = motivo;
      }
      b.setAttribute("aria-pressed", String(iso === atual));
      b.setAttribute("aria-label", i + 1 + " de " + MESES[m - 1] + " de " + a + (iso === hoje ? ", hoje" : ""));
      // Ao tocar, o dia fica marcado por um instante e só então a folha fecha, como a bolinha das folhas de escolha (Rodrigo, 13/12/2026).
      b.onclick = () => {
        if (grade.dataset["escolhendo"]) return;
        grade.dataset["escolhendo"] = "1";
        celulas.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        setTimeout(() => {
          delete grade.dataset["escolhendo"];
          escolher(iso);
        }, PAUSA_DO_CHECK);
      };
      return b;
    });
    grade.replaceChildren(...cabecalho, ...vazios, ...celulas);
    atalhoHoje.disabled = !pode(hoje);
  }
  // Digitar continua valendo (máscara DD/MM/AA); data incompleta ou impossível deixa o campo inválido.
  input.addEventListener("input", () => {
    input.value = F.mask(input.value);
    const iso = F.parse(input.value, ultimo);
    // Texto apagado ou incompleto não pode deixar a data antiga valendo (valor() devolve '' até a data ficar completa).
    atual = iso || "";
    if (iso) {
      ultimo = iso;
      mes = iso.slice(0, 7);
    }
    input.setCustomValidity(!input.value || iso ? "" : "Informe uma data válida no formato DD/MM/AA.");
    if (input.value && !iso) input.setAttribute("aria-invalid", "true");
    else if (!conferir()) atual = "";
    if (iso) input.dispatchEvent(new Event("change", { bubbles: true }));
    if (iso && !painel.hidden) {
      if (vistaRoleta.hidden) pintar();
      else {
        carregarRoleta();
        roleta.marcar();
        roleta.posicionar();
      }
    }
  });
  const abrirNoMes = (sim: boolean) => {
    if (sim) modoMesAno = false;
    pintar();
    abrir(sim);
  };
  input.addEventListener("click", () => abrirNoMes(true));
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      abrirNoMes(true);
    }
  });
  botao.addEventListener("click", () => abrirNoMes(painel.hidden));
  pintar();
  return {
    caixa,
    painel,
    input,
    valor: () => atual,
    // limitar(regra, motivo): só os dias em que regra(iso) é verdadeira valem; limitar(null) volta a liberar todos. Uma data já posta fora da regra sai.
    limitar: (regra: ((iso: string) => boolean) | null, porque = "") => {
      liberado = regra || null;
      motivo = porque || "Esta data não está liberada.";
      if (atual && !pode(atual)) {
        atual = "";
        input.value = "";
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
      conferir();
      pintar();
    },
    definir: (iso: string) => {
      atual = F.valid(iso) ? iso : "";
      if (atual) ultimo = atual;
      mes = (atual || hojeIso()).slice(0, 7);
      input.value = F.display(atual);
      pintar();
    },
  };
}
