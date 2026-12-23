// As contas dos endereços das telas (#/setor/item/tela/…), sem tocar na página.
import { TELAS_MUDADAS } from "@cicluz/shared/telas-mudadas.ts";

export const slug = (texto: unknown) =>
  String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** "Saídas · Despesas / Custos" → "saidas-despesas"; "Agenda/Atividades" → "agenda"; "Visão geral" → "visao-geral". */
export function slugMenu(nome: unknown) {
  const [antes = "", depois] = String(nome || "").split(" · ");
  return slug(antes.split("/")[0]) + (depois ? "-" + slug(depois.trim().split(/[\s/]/)[0]) : "");
}

export function lerEndereco(hash: string | null | undefined): string[] | null {
  const m = /^#\/(.*)$/.exec(hash || "");
  if (!m) return null;
  return m[1]!
    .split("/")
    .filter(Boolean)
    .map((parte) => {
      try {
        return decodeURIComponent(parte);
      } catch {
        return parte;
      }
    });
}

export const montarEndereco = (rota: string[]) => "#/" + rota.map(encodeURIComponent).join("/");

/**
 * Telas que mudaram de lugar no menu (servidor/shared/src/telas-mudadas.ts, a mesma lista do servidor). O endereço antigo continua valendo para
 * link mandado, favorito e tarefa da Agenda: é trocado pelo novo na hora de abrir. A rota que não mudou volta a MESMA (o mesmo array).
 */
export function rotaAtual(rota: string[]): string[] {
  if (rota[0] === "avaliacoes") return ["gestao-de-pessoas", ...rota];
  const novo = TELAS_MUDADAS[rota.slice(0, 2).join("/")]?.[rota[2] || ""];
  return novo ? [...novo.split("/"), ...rota.slice(2)] : rota;
}

export function enderecoAtual(endereco: string) {
  const rota = lerEndereco(endereco);
  return rota ? montarEndereco(rotaAtual(rota)) : endereco;
}
