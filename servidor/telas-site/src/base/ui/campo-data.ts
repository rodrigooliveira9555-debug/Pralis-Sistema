// Campo de data com calendário (24/11/2026, pedido do Marco na tela VND - Vendas dos PDVs). Era dist/compras/campo-data.js; migração para
// TypeScript, 23/12/2026, sem mudar nada. Mesmo desenho do campo de hora: o campo com a máscara DD/MM/AA e o botão redondo do calendário;
// tocar no campo ou no botão abre o painel com o mês à vista, a linha dos dias da semana e os meses um embaixo do outro, que rolam (19/12/2026); o escolhido fica cheio na cor do menu e o dia de
// hoje tem contorno. Escolher o dia fecha o painel e devolve o foco; Esc fecha. O valor é ISO (AAAA-MM-DD); o texto segue CicluzDateFields.
// Limpar esvazia o campo e, ao tocar no título, a escolha de Mês e Ano (os anos rolam, de 1920 a 30 anos à frente) para ir longe sem rolar mês a mês (25/11/2026).
// Uso: const d = U.campoData({ valor, rotulo }); a tela põe d.caixa no campo e d.painel ao lado; lê d.valor(); ouve 'change' em d.input.
import { el } from "./basico.ts";
import { entrada } from "./campos.ts";
import { DESENHO_LIMPAR, PAUSA_DO_CHECK, alturaDaFolha, botaoDaFolha, flutuante } from "./folha.ts";
import { botoesModoData, digitarNoPainel, modoData, roletaDeColunas } from "./roletas.ts";
import { site } from "../compras/site.ts";

type Datas = {
  valid(iso: string): boolean;
  display(iso: string): string;
  mask(texto: string): string;
  parse(texto: string, referencia: string): string;
  fullYear(texto: string): string;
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
    maxLength: 10,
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
  /* Calendário que ROLA para cima e para baixo (Rodrigo, 19/12/2026; saem as setas ‹ › de passar mês a mês): os meses vêm um embaixo do outro,
     um mês por vez, e a rolagem trava de mês em mês; o título mostra o mês à vista. Os meses entram aos poucos (12 de cada vez) ao chegar perto
     da ponta. Os dias da semana ficam fixos, numa linha só, acima da rolagem. */
  const topo = el("div", "compras-data-topo");
  topo.append(titulo);
  const semanas = el("div", "compras-grade-escolha em-7 compras-data-semanas");
  semanas.setAttribute("aria-hidden", "true");
  semanas.append(
    ...SEMANA.map(([l, nome]) => {
      const c = el("span", "compras-data-semana", l);
      c.title = nome;
      return c;
    }),
  );
  const grade = el("div", "compras-grade-escolha em-7 compras-data-grade compras-data-rolagem");
  grade.setAttribute("role", "grid");
  const gradeMes = el("div", "compras-grade-escolha em-4");
  const gradeAno = el("div", "compras-grade-escolha em-4 compras-data-anos");
  const vistaMesAno = el("div", "compras-data-vista");
  vistaMesAno.hidden = true;
  vistaMesAno.append(
    el("span", "compras-rotulo compras-data-vista-titulo", "Mês"),
    gradeMes,
    el("span", "compras-rotulo compras-data-vista-titulo", "Ano"),
    gradeAno,
  );
  // Barra de baixo (Rodrigo, 19/12/2026): Limpar (borracha) e Hoje (calendário com o 1) em botões redondos; na folha, o ✕ entra no começo e o ✓ no fim.
  const atalhoLimpar = botaoDaFolha("limpar", "Limpar", DESENHO_LIMPAR, () => escolher(""));
  const atalhoHoje = botaoDaFolha(
    "hoje",
    "Hoje",
    '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M11 14h1v4"/>',
    () => escolher(hojeIso()),
  );
  const pe = el("div", "compras-data-pe");
  pe.append(atalhoLimpar, atalhoHoje);
  // Tocar no mês e ano abre a escolha de Mês e Ano embaixo dos dias e a folha SOBE para mostrar (Rodrigo, 19/12/2026).
  titulo.onclick = () => {
    modoMesAno = !modoMesAno;
    pintar();
    const caixa = titulo.closest<HTMLElement>(".compras-folha-caixa"); // a folha monta a caixa em volta do conteúdo do painel
    // Mês e Ano (Rodrigo, 19/12/2026): a folha sobe o quanto for preciso para mostrar os dias, o Mês e o Ano inteiros, sem esconder nada.
    if (caixa) caixa.dataset["ateCaber"] = modoMesAno ? "1" : "";
    requestAnimationFrame(() => {
      if (caixa) alturaDaFolha(caixa);
      if (modoMesAno) {
        vistaMesAno.scrollIntoView({ block: "nearest" });
        posicionarAno();
      } // logo depois da nova altura (medir a folha volta a rolagem ao topo)
    });
  };
  // Digitar dentro da folha (Rodrigo, 13/12/2026): DD/MM/AA com as barras sozinhas; Enter aceita a data completa.
  const digitar = digitarNoPainel(input, {
    rotulo,
    placeholder: "DD/MM/AA",
    maxLength: 10,
    completo: () => Boolean(atual),
    aoEnter: () => escolher(atual),
  });
  painel.append(digitar.no, topo, semanas, grade, vistaMesAno, pe);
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
    digitar.sincronizar(true);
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
    semanas.hidden = naRoleta;
    grade.hidden = naRoleta;
    vistaRoleta.hidden = !naRoleta;
    if (naRoleta) {
      vistaMesAno.hidden = true;
      carregarRoleta();
      roleta.marcar();
      roleta.posicionar();
    } else {
      pintar();
      requestAnimationFrame(() => irParaMes());
    }
  };
  const abrir: (sim: boolean) => void = flutuante(caixa, painel, {
    rodape: pe,
    cabecalhoCentro: digitar.no,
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
  // Meses contados como número (ano × 12 + mês - 1) para somar e subtrair sem conta de data. Faixa desenhada: de ini a fim, inclusive.
  const numDe = (am: string) => {
    const [a, m] = am.split("-").map(Number) as [number, number];
    return a * 12 + m - 1;
  };
  const amDe = (n: number) => Math.floor(n / 12) + "-" + doisDigitos((n % 12) + 1);
  const LOTE = 12;
  const PERTO = 160; // meses por lote; distância (px) da ponta que puxa o próximo lote
  const FOLGA = 12; // a primeira e a última linha do mês ficam a 12 da borda que esconde o resto (Rodrigo, 19/12/2026)
  let ini = 0;
  let fim = -1;
  const nomeDoMes = (n: number) => MESES[n % 12] + " de " + Math.floor(n / 12);
  function pintarTitulo() {
    titulo.textContent = nomeDoMes(numDe(mes)) + (modoMesAno ? " ▴" : " ▾");
    titulo.title = modoMesAno ? "Voltar aos dias" : "Escolher o mês e o ano";
  }
  // Passar o mouse num dia mostra a data dele no campo de cima, em destaque; ao sair, volta o que estava (Rodrigo, 19/12/2026). Só mostra: não escolhe.
  const campoDeCima = digitar.no.querySelector("input");
  const mostrarNoCampo = (iso: string) => {
    if (!campoDeCima) return;
    campoDeCima.value = iso ? F.display(iso) : input.value;
  }; // no mesmo cinza do texto (Rodrigo, 19/12/2026)
  // Ouve a folha inteira (não só os dias): quando Mês e Ano abre ou fecha, os dias andam embaixo do mouse sem o navegador avisar a saída.
  const dentroDosDias = (e: Event) => {
    const alvo = e.target as Element | null;
    const b =
      alvo && alvo.closest ? alvo.closest<HTMLButtonElement>(".compras-data-grade .compras-grade-celula") : null;
    return b && !b.disabled && b.dataset["iso"] ? b.dataset["iso"] : "";
  };
  painel.addEventListener("pointerover", (e) => {
    if (e.pointerType === "mouse") mostrarNoCampo(dentroDosDias(e));
  }); // no espaço entre os dias e fora deles, volta o que estava
  painel.addEventListener("pointerleave", () => mostrarNoCampo(""));
  titulo.addEventListener("click", () => mostrarNoCampo(""));
  function desenharMeses() {
    const hoje = hojeIso();
    const nos: HTMLElement[] = [];
    for (let n = ini; n <= fim; n += 1) {
      const a = Math.floor(n / 12);
      const m = (n % 12) + 1;
      // Um mês por página (Rodrigo, 19/12/2026): a rolagem trava de mês em mês; o nome do mês fica só no título.
      const pagina = el("div", "compras-data-pagina");
      pagina.dataset["mes"] = amDe(n);
      pagina.setAttribute("role", "rowgroup");
      pagina.setAttribute("aria-label", nomeDoMes(n));
      nos.push(pagina);
      const primeiro = new Date(Date.UTC(a, m - 1, 1)).getUTCDay();
      const dias = new Date(Date.UTC(a, m, 0)).getUTCDate();
      for (let i = 0; i < primeiro; i += 1) pagina.append(el("span", "compras-data-vazio"));
      for (let i = 0; i < dias; i += 1) {
        const iso = a + "-" + doisDigitos(m) + "-" + doisDigitos(i + 1);
        const semana = (primeiro + i) % 7; // 0 = domingo, 6 = sábado: cinza um pouco mais escuro (Rodrigo, 13/12/2026)
        const b = el(
          "button",
          "compras-grade-celula" +
            (iso === hoje ? " hoje" : "") +
            (semana === 0 || semana === 6 ? " fim-de-semana" : ""),
          String(i + 1),
        );
        b.type = "button";
        b.dataset["iso"] = iso;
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
          grade
            .querySelectorAll('.compras-grade-celula[aria-pressed="true"]')
            .forEach((x) => x.setAttribute("aria-pressed", "false"));
          b.setAttribute("aria-pressed", "true");
          setTimeout(() => {
            delete grade.dataset["escolhendo"];
            escolher(iso);
          }, PAUSA_DO_CHECK);
        };
        pagina.append(b);
      }
    }
    grade.replaceChildren(...nos);
  }
  function pintar() {
    const [a, m] = anoEMes();
    const n = numDe(mes);
    if (n < ini || n > fim) {
      ini = n - LOTE;
      fim = n + 2 * LOTE;
    } // a faixa sempre contém o mês à vista
    pintarTitulo();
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
        ...MESES.map((nm, i) =>
          celula(nm.slice(0, 3), m === i + 1, nm, () => {
            mes = a + "-" + doisDigitos(i + 1);
            pintar();
            irParaMes();
          }),
        ),
      );
      // Os anos também rolam (de 1920 a 30 anos à frente), no lugar das setas que passavam 12 de cada vez.
      gradeAno.replaceChildren(
        ...ANOS.map((ano) =>
          celula(ano, a === Number(ano), "Ano " + ano, () => {
            mes = ano + "-" + doisDigitos(m);
            pintar();
            irParaMes();
            posicionarAno();
          }),
        ),
      );
    }
    desenharMeses();
    atalhoHoje.disabled = !pode(hojeIso());
  }
  // Leva a rolagem dos dias até a página do mês à vista.
  function irParaMes(tentativa = 0) {
    if (grade.hidden || !grade.isConnected) return;
    // A folha ainda pode estar subindo (sem altura): espera aparecer, por no máximo meio segundo.
    if (!grade.clientHeight) {
      if (tentativa < 30) requestAnimationFrame(() => irParaMes(tentativa + 1));
      return;
    }
    const pagina = grade.querySelector<HTMLElement>('.compras-data-pagina[data-mes="' + mes + '"]');
    if (pagina) grade.scrollTop = pagina.offsetTop - FOLGA; // 12 de folga acima da primeira linha
  }
  function posicionarAno() {
    const marcado = gradeAno.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (marcado) gradeAno.scrollTop = marcado.offsetTop - (gradeAno.clientHeight - marcado.offsetHeight) / 2;
  }
  // Ao rolar: o título acompanha a página à vista e, perto da ponta, entram mais 12 meses (em cima, sem a tela pular).
  let quadroPedido = 0;
  grade.addEventListener(
    "scroll",
    () => {
      if (quadroPedido) return;
      quadroPedido = requestAnimationFrame(() => {
        quadroPedido = 0;
        if (grade.scrollTop < PERTO) {
          const antes = grade.scrollHeight;
          ini -= LOTE;
          desenharMeses();
          grade.scrollTop += grade.scrollHeight - antes;
        } else if (grade.scrollTop + grade.clientHeight > grade.scrollHeight - PERTO) {
          fim += LOTE;
          desenharMeses();
        }
        const paginas = grade.querySelectorAll<HTMLElement>(".compras-data-pagina");
        let topoAgora = paginas[0];
        paginas.forEach((p) => {
          if (p.offsetTop - FOLGA <= grade.scrollTop + p.offsetHeight / 2) topoAgora = p;
        });
        if (topoAgora && topoAgora.dataset["mes"] !== mes) {
          mes = topoAgora.dataset["mes"]!;
          pintarTitulo();
        }
      });
    },
    { passive: true },
  );
  // Digitar continua valendo (máscara DD/MM/AA); data incompleta ou impossível deixa o campo inválido.
  input.addEventListener("input", () => {
    const comSeculo = F.fullYear(input.value);
    if (comSeculo) ultimo = comSeculo; // 12111984: o ano de 4 dígitos vale (fica 12/11/84 na tela)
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
      if (vistaRoleta.hidden) {
        pintar();
        irParaMes();
      } else {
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
