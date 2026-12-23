import { site } from "../../site/globais.ts";
import { converterV1, KEY, KEY_V1, type DadosV2, type Horario, type HorarioV1 } from "./regras.ts";

// Os horários deste aparelho (localStorage), com o mesmo comportamento da tela antiga (dist/compras/horario-funcionamento.js):
// - chave cicluz-horarios-funcionamento-v2, gravada por localStorage.setItem (o base/sessao/sincronizacao.ts percebe por aí; chave sincronizada desde
//   29/11/2026, P-64) com JSON.stringify do objeto lido: o que a tela não conhece fica, e a ordem dos campos não muda;
// - sem a v2 e com a v1, converte UMA vez (a v1 fica guardada como cópia de segurança);
// - leitura que falha (JSON quebrado, versão estranha) trava a gravação: nada é tocado até recarregar.

let dados: DadosV2 = { version: 2, itens: [] };
let erroLeitura = false;

/** A conta de 3 letras dos grupos (CicluzIdentity.compact, de dist/bakery-icons.js, carregado antes deste bundle). */
export const compactDoSite = () => {
  const I = site().CicluzIdentity;
  return I ? (v: unknown) => I.compact(v as string) : undefined;
};
export const novoId = (p = "hf") => p + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function ler() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null") as DadosV2 | null;
    if (s) {
      if (s.version !== 2 || !Array.isArray(s.itens)) throw new Error("formato");
      dados = s;
      return;
    }
    const v1 = JSON.parse(localStorage.getItem(KEY_V1) || "null") as { version: number; itens: HorarioV1[] } | null;
    if (!v1) return;
    if (v1.version !== 1 || !Array.isArray(v1.itens)) throw new Error("formato v1");
    const novo = converterV1(v1, { agora: new Date().toISOString(), novoId, compact: compactDoSite() });
    localStorage.setItem(KEY, JSON.stringify(novo));
    dados = novo as unknown as DadosV2;
  } catch {
    erroLeitura = true;
  }
}

/** Grava; se não der, volta ao que estava e devolve false (nada fica pela metade). */
export function gravar(mudar: (d: DadosV2) => void) {
  const antes = JSON.stringify(dados);
  try {
    if (erroLeitura) throw new Error("leitura");
    mudar(dados);
    localStorage.setItem(KEY, JSON.stringify(dados));
    return true;
  } catch {
    dados = JSON.parse(antes) as DadosV2;
    return false;
  }
}

/** Os horários em memória (a lista da tela desenha daqui, como a antiga). */
export const itensEmMemoria = (): Horario[] => dados.itens;
export const leituraFalhou = () => erroLeitura;
/** Relê o aparelho (o horário pode ter chegado do servidor ou ter sido criado em outra tela), a não ser que a leitura já tenha falhado. */
export function releitura() {
  if (!erroLeitura) ler();
}
