/*
 * CONFERÊNCIA AUTOMÁTICA DO DESIGN SYSTEM (19/11/2026, pedido do Rodrigo). Era dist/acessos/ds-conferencia.js; TypeScript em 23/12/2026.
 * Abre, uma a uma, as telas e janelas da lista ROTEIRO (roteiro.ts), mede o que está na tela e acusa o que foge das regras do DESIGN_SYSTEM.md.
 * Nada é salvo: a rotina só abre telas, toca no botão que abre a janela de cadastro e fecha em seguida (Cancelar).
 * Cada regra tem um nome curto, para o relatório dizer QUAL regra falhou e ONDE. Tela nova entra no ROTEIRO; regra nova entra em REGRAS (regras.ts).
 */
import { janela } from "../site.ts";
import { REGRAS, conferir } from "./regras.ts";
import { ROTEIRO, conferirTudo, raizAtual } from "./roteiro.ts";

// Criador próprio: a conferência funciona mesmo sem as peças do Compras.
const el = <K extends keyof HTMLElementTagNameMap>(t: K, c?: string | null, x?: string) => {
  const n = document.createElement(t);
  if (c) n.className = c;
  if (x != null) n.textContent = x;
  return n;
};

/** Quadro para a tela Configurações → Design System → Conferência Final. */
export function painel() {
  const caixa = el("div", "ds-conferencia compras-largo");
  const estado = el("p", "profiles-note");
  estado.setAttribute("role", "status");
  const saida = el("div", "ds-conferencia-saida");
  const U = janela().CicluzComprasUI;
  let rodando = false;
  const rodar = async () => {
    if (rodando) return;
    rodando = true;
    saida.replaceChildren();
    estado.textContent = "Conferindo…";
    const rel = await conferirTudo((t) => {
      estado.textContent = "Conferindo: " + t + "…";
    });
    const comProblema = rel.filter((r) => r.achados.length);
    const total = rel.reduce((n, r) => n + r.achados.length, 0);
    estado.textContent =
      rel.length +
      " telas conferidas com " +
      REGRAS.length +
      " regras: " +
      (total
        ? total + " ponto(s) fora do padrão em " + comProblema.length + " tela(s)."
        : "nenhum ponto fora do padrão.");
    for (const r of rel) {
      const fs = el("fieldset", "quadro-interno");
      fs.append(
        el("legend", null, r.titulo + (r.achados.length ? " — " + r.achados.length + " ponto(s)" : " — no padrão")),
      );
      if (!r.achados.length) fs.append(el("small", "profiles-note", "Nenhuma das regras medidas falhou."));
      else {
        const ul = el("ul", "ds-conferencia-lista");
        for (const a of r.achados) {
          const li = el("li");
          li.append(el("b", null, a.regra + ": "), document.createTextNode(a.problema));
          ul.append(li);
        }
        fs.append(ul);
      }
      saida.append(fs);
    }
    rodando = false;
  };
  const botao = U
    ? U.botaoTitulo("Conferir as telas agora", "Abrir cada tela e medir contra o Design System", rodar)
    : Object.assign(el("button", "btn", "Conferir as telas agora"), { type: "button", onclick: rodar });
  caixa.append(botao, estado, saida);
  return caixa;
}

export function ligarConferencia() {
  janela().CicluzDesignCheck = {
    conferir,
    conferirTudo,
    raizAtual,
    painel,
    REGRAS: REGRAS.map((r) => r[0]),
    ROTEIRO: ROTEIRO.map((r) => r[0]),
  };
}
