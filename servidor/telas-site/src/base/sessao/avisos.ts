// Avisos do porteiro: duas regiões fixas, criadas no carregamento (o leitor de tela só anuncia mudança em região que já existia): "status"
// para rede e dados novos, "alert" para conflito, sessão e erro. Prioridade: conflito > sessão > erro > rede > novos. Todo aviso pode ser fechado.
export type TipoDeAviso = "conflito" | "sessao" | "erro" | "rede" | "novos";

const PRIORIDADE: Record<TipoDeAviso, number> = {
  conflito: 5,
  sessao: 4,
  erro: 3,
  rede: 2,
  novos: 1,
};
const URGENTE = new Set<TipoDeAviso>(["conflito", "sessao", "erro"]);

let atual: TipoDeAviso | null = null;
let regioes: { status: HTMLElement; alert: HTMLElement } | null = null;

function criarRegiao(papel: "status" | "alert") {
  const caixa = document.createElement("div");
  caixa.className = "cicluz-aviso";
  caixa.setAttribute("role", papel);
  caixa.hidden = true;
  document.body.append(caixa);
  return caixa;
}

export function criarRegioes() {
  return (regioes ??= {
    status: criarRegiao("status"),
    alert: criarRegiao("alert"),
  });
}

export function mostrarAviso(tipo: TipoDeAviso, texto: string, rotulo?: string, acao?: () => void) {
  if (atual && PRIORIDADE[atual] > PRIORIDADE[tipo]) return;
  const caixas = criarRegioes();
  const caixa = URGENTE.has(tipo) ? caixas.alert : caixas.status;
  const outra = URGENTE.has(tipo) ? caixas.status : caixas.alert;
  outra.hidden = true;
  outra.replaceChildren();
  atual = tipo;
  caixa.dataset["tipo"] = tipo;
  const p = document.createElement("p");
  p.textContent = texto;
  const acoes = document.createElement("div");
  acoes.className = "cicluz-aviso-acoes";
  if (rotulo && acao) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = rotulo;
    botao.addEventListener("click", acao);
    acoes.append(botao);
  }
  const fechar = document.createElement("button");
  fechar.type = "button";
  fechar.className = "cicluz-aviso-fechar";
  fechar.setAttribute("aria-label", "Fechar aviso");
  fechar.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  fechar.addEventListener("click", () => esconderAviso(tipo));
  acoes.append(fechar);
  caixa.hidden = false;
  caixa.replaceChildren(p, acoes);
}

export function esconderAviso(tipo: TipoDeAviso) {
  if (!regioes || atual !== tipo) return;
  regioes.status.hidden = true;
  regioes.alert.hidden = true;
  atual = null;
}
