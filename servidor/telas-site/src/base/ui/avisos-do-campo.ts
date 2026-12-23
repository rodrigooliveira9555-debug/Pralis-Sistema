// Aviso no campo e os obrigatórios que faltam. Era parte de dist/compras/ui.js; migração para TypeScript, 23/12/2026, mesmo código.
import { type Controle, el } from "./basico.ts";

/**
 * Sinaliza os campos obrigatórios vazios (pedido do Rodrigo, 17/11/2026): quando Avançar ou Salvar não passa, cada
 * campo obrigatório vazio que está à vista dentro de "raiz" ganha o contorno na cor do menu e, embaixo, uma linha com
 * o ícone de exclamação ("Preencha este campo." / "Selecione uma opção."). Todos de uma vez; a tela rola até o
 * primeiro; o aviso de cada campo some quando ele é preenchido. O nome do campo não muda de cor: só a moldura. Obrigatório é o campo cujo
 * rótulo termina em " *". Devolve quantos campos foram sinalizados.
 */
const ICONE_AVISO =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/></svg>';
function limparSinal(campo: Element) {
  campo.classList.remove("campo-pendente");
  campo.querySelectorAll(":scope > .campo-aviso").forEach((a) => a.remove());
}
/** Aviso de um campo (peça única: o mesmo do "Preencha este campo."): texto vazio tira o aviso. Ex.: aniversário só com o dia. */
export function avisoNoCampo(campo: Element, texto: string) {
  limparSinal(campo);
  if (!texto) return null;
  const aviso = el("small", "campo-aviso");
  aviso.setAttribute("role", "alert");
  aviso.innerHTML = ICONE_AVISO;
  aviso.append(el("span", null, texto));
  campo.classList.add("campo-pendente");
  campo.append(aviso);
  return aviso;
}
export function sinalizarObrigatorios(
  raiz: (HTMLElement & { vigiaObrigatorios?: ReturnType<typeof setInterval> }) | null,
) {
  if (!raiz) return 0;
  raiz.querySelectorAll(".campo-pendente").forEach((x) => limparSinal(x));
  const pendentes: Controle[] = [];
  raiz.querySelectorAll<HTMLElement>(".compras-campo").forEach((campo) => {
    const rotulo = campo.querySelector(":scope > .compras-rotulo");
    if (!rotulo || !rotulo.textContent.trim().endsWith("*") || campo.offsetParent === null) return;
    const entradas = [
      ...campo.querySelectorAll<Controle>(
        "input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea",
      ),
    ];
    if (!entradas.length || entradas.some((i) => String(i.value || "").trim())) return;
    const alvo = entradas.find((i) => i.offsetParent !== null) || entradas[0]!;
    avisoNoCampo(campo, alvo.tagName === "SELECT" ? "Selecione uma opção." : "Preencha este campo.");
    const aoMexer = () => {
      if (entradas.some((i) => String(i.value || "").trim())) {
        limparSinal(campo);
        entradas.forEach((i) => {
          i.removeEventListener("input", aoMexer);
          i.removeEventListener("change", aoMexer);
        });
      }
    };
    entradas.forEach((i) => {
      i.addEventListener("input", aoMexer);
      i.addEventListener("change", aoMexer);
    });
    pendentes.push(alvo);
  });
  // Só rola até o primeiro: com o cursor dentro, o campo mostraria a moldura de foco (cinza) em vez da cor do aviso.
  if (pendentes[0]) pendentes[0].scrollIntoView({ block: "center" });
  // Campo preenchido sem digitação (busca do CNPJ ou do CEP) não dispara evento: enquanto houver aviso à vista, confere
  // a cada meio segundo e tira o aviso do que já foi preenchido; para sozinho quando não sobra nenhum.
  clearInterval(raiz.vigiaObrigatorios);
  raiz.vigiaObrigatorios = setInterval(() => {
    const comAviso = [...raiz.querySelectorAll(".campo-pendente")];
    if (!raiz.isConnected || !comAviso.length) {
      clearInterval(raiz.vigiaObrigatorios);
      return;
    }
    comAviso.forEach((campo) => {
      if (
        [...campo.querySelectorAll<Controle>("input:not([type=hidden]), select, textarea")].some((i) =>
          String(i.value || "").trim(),
        )
      )
        limparSinal(campo);
    });
  }, 500);
  return pendentes.length;
}
/**
 * Troca de etapa sempre recomeça do alto (pedido do Rodrigo, 17/11/2026): leva a barra de etapas para o topo da área
 * que rola, para a etapa seguinte começar logo abaixo do cabeçalho. Não faz nada enquanto o formulário está sendo montado.
 */
export function subirAoTopo(no: Element, form: HTMLElement) {
  if (no && (!form || form.isConnected) && no.isConnected) no.scrollIntoView({ block: "start" });
}
