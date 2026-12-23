// Patrimônio no site: o nome da máquina (P-64 E2, 29/11/2026, Rodrigo) e a lista de equipamentos para escolher. Era a parte ainda usada de
// dist/producao/servico.js; migração para TypeScript, 23/12/2026. O cadastro do bem é a tela nova (/novo/patrimonios).
// O nome da máquina (ex.: TNP-PC-CXPDV-1) é o mesmo que o histórico de vendas traz em cada venda. Mora SÓ no bem; o subgrupo de VND - Grupos
// de Vendas guarda o id do bem e edita este mesmo campo. Dois bens não podem ter o mesmo nome de máquina.
import { maquinaRepetida, SUBGRUPO_INFORMATICA } from "@cicluz/shared/patrimonio-dominio.ts";
import type { ArmazemDoPatrimonio } from "./armazem.ts";
import type { BemDoSite } from "./bens-servidor.ts";

const texto = (v: unknown) => String(v == null ? "" : v).trim();
const emUso = (b: BemDoSite) => b.ativo !== false && !["baixado", "inativo"].includes(b.situacaoPatrimonial as string);

export function criarServicoDoPatrimonio(armazem: ArmazemDoPatrimonio, nomeDoTipo: (id: string) => string) {
  const bem = (id: string | undefined) => (id ? armazem.dados.bens.find((x) => x.id === id) : undefined);
  const nomeDaMaquina = (id: string) => texto(bem(id)?.nomeMaquina);
  /** Bens para escolher como equipamento: os que não foram baixados nem inativados, mais o já escolhido. */
  const bensParaEquipamento = (atualId?: string) =>
    armazem.dados.bens
      .filter((b) => b.id === atualId || emUso(b))
      .map((b) => ({
        id: b.id,
        nome: texto(b.nome),
        nomeMaquina: texto(b.nomeMaquina),
        tipo: b.tipoId ? nomeDoTipo(String(b.tipoId)) : "",
        ativo: emUso(b),
      }));
  /** Grava só o nome da máquina do bem; entra no histórico dele. */
  function definirNomeMaquina(id: string, nome: string): { ok: true } | { ok: false; erro: string } {
    const erro = (m: string) => ({ ok: false as const, erro: m });
    const b = bem(id);
    if (!b) return erro("Bem não encontrado no Patrimônio.");
    const novo = texto(nome).replace(/\s+/g, " ");
    if (!novo && b.subgrupoRetId === SUBGRUPO_INFORMATICA)
      return erro("O nome da máquina é obrigatório para bem de Informática.");
    if (novo === texto(b.nomeMaquina)) return { ok: true };
    const repetida = maquinaRepetida(armazem.dados.bens, id, novo);
    if (repetida) return erro(repetida);
    const ok = armazem.transacao((d) => {
      const x = d.bens.find((y) => y.id === id)!;
      const agora = new Date().toISOString();
      const historico = Array.isArray(x["historico"]) ? (x["historico"] as unknown[]) : [];
      x.nomeMaquina = novo;
      x["historico"] = [...historico, { em: agora, campos: ["nomeMaquina"] }].slice(-100);
      x["atualizadoEm"] = agora;
    });
    return ok ? { ok: true } : erro(armazem.motivoFalha || "Não foi possível salvar neste navegador.");
  }
  return { nomeDaMaquina, bensParaEquipamento, definirNomeMaquina };
}
