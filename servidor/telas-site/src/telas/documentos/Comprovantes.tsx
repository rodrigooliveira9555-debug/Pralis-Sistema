import { useEffect, useState } from "react";
import { BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { dataBR } from "../../site/formato.ts";
import { site, type MovimentoUniforme } from "../../site/globais.ts";
import { pessoaPorId, pessoas, type Controle } from "./controle.ts";
import { FiltroDePessoa } from "./Pessoais.tsx";

// Comprovantes de uniformes: lidos dos lançamentos no servidor (CicluzUniformStore), pela pessoa. Nenhuma cópia fica aqui.

type DoSite = {
  CicluzUniformReceipt?: { types: Set<string>; open(id: string): void };
  CicluzUniformStore?: { load(): void; get(): { movements: MovimentoUniforme[] } };
};
const doSite = () => window as unknown as DoSite;
const SITUACAO: Record<string, [texto: string, cor: string]> = {
  ATIVO: ["Registrado", "p-green"],
  CORRIGIDO: ["Corrigido", "p-yellow"],
  CANCELADO: ["Cancelado", "p-red"],
};
const TIPO: Record<string, string> = { ENTREGUE: "Entrega", VENDIDO: "Venda", DEVOLVIDO: "Devolução" };

type Recibo = { m: MovimentoUniforme; nome: string };
export function recibos(pessoaId?: string): Recibo[] {
  const { CicluzUniformReceipt: R, CicluzUniformStore: S } = doSite();
  if (!R || !S) return [];
  S.load(); // só busca no servidor se ainda não leu; ao chegar, avisa com cicluz-uniformes-atualizados
  pessoas();
  return S.get()
    .movements.filter((m) => R.types.has(m.type) && (!pessoaId || m.collaboratorId === pessoaId))
    .sort((a, b) => b.date.localeCompare(a.date) || String(b.createdAt).localeCompare(String(a.createdAt)))
    .map((m) => ({ m, nome: pessoaPorId(m.collaboratorId)?.name || m.collaboratorName || "" }));
}
/** Redesenha quando os lançamentos chegam do servidor. */
export function useLancamentos() {
  const [, chegou] = useState(0);
  useEffect(() => {
    const f = () => chegou((n) => n + 1);
    window.addEventListener("cicluz-uniformes-atualizados", f);
    return () => window.removeEventListener("cicluz-uniformes-atualizados", f);
  }, []);
}

export function TabelaDeRecibos({ linhas, comPessoa }: { linhas: Recibo[]; comPessoa: boolean }) {
  const peca = (id: string) => site().CicluzUniformUI?.uniformName(id) ?? id;
  return (
    <div className="uniforms-table-wrap">
      {linhas.length ? (
        <Tabela
          cabecalho={[...(comPessoa ? ["Colaborador"] : []), "Data", "Movimentação", "Peças", "Status", ""]}
          classe="uniforms-table docs-receipt-table"
        >
          {linhas.map(({ m, nome }) => {
            const [texto, cor] = SITUACAO[m.status] ?? [m.status, ""];
            return (
              <tr key={m.id} className={m.status === "CANCELADO" ? "is-cancelled" : undefined}>
                {comPessoa ? <td>{nome}</td> : null}
                <td>{dataBR(m.date)}</td>
                <td>{TIPO[m.type] || m.type}</td>
                <td>{m.items.map((i) => peca(i.uniformId) + " ×" + i.quantity).join(", ")}</td>
                <td>
                  <span className={"pill " + cor}>{texto}</span>
                </td>
                <td className="uniforms-row-actions">
                  <BotaoIcone
                    rotulo={"Ver comprovante de " + nome + " em " + dataBR(m.date)}
                    icone="ver"
                    onClick={() => doSite().CicluzUniformReceipt?.open(m.id)}
                  />
                </td>
              </tr>
            );
          })}
        </Tabela>
      ) : (
        <p className="profiles-note">Nenhum comprovante de uniforme.</p>
      )}
    </div>
  );
}

export function Comprovantes({ ctl, pessoaId }: { ctl: Controle; pessoaId: string }) {
  const todos = recibos();
  const opcoes = [...new Map(todos.map(({ m, nome }) => [m.collaboratorId, nome])).entries()];
  const linhas = todos.filter((x) => !pessoaId || x.m.collaboratorId === pessoaId);
  return (
    <>
      <div className="form-note">
        Comprovantes gerados a partir dos lançamentos de DES - Uniformes Entrega (-) Recebimento (+) (entregas, vendas e
        devoluções). São demonstrativos: para valer como recibo, imprima e colha a assinatura.
      </div>
      <FiltroDePessoa opcoes={opcoes} valor={pessoaId} ctl={ctl} />
      <p className="profiles-note">{linhas.length + " comprovante(s)."}</p>
      <TabelaDeRecibos key={ctl.loja.ler().vez + pessoaId} linhas={linhas} comPessoa />
    </>
  );
}
