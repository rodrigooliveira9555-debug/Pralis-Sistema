import { site, type Pessoa } from "../../site/globais.ts";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import type { Controle } from "../checklist/tipos.ts";
import type { Resumo } from "../checklist/regras.ts";
import { LinhaLista, Numero } from "../../componentes/LinhaLista.tsx";
import * as R from "../pessoas/regras.ts";
import { atual, exameDo } from "./regras.ts";

// Resumo em números do DES - Demissão / Desligamento (10/12/2026, pedido do Marco): quantos estão em andamento, o exame demissional
// que falta, quem ainda tem uniforme, crachá, chave ou EPI a devolver (0075, P-90) e os concluídos com o checklist aberto. Só lê (pessoas, exames e uniformes do site).

/** Peças de uniforme com a pessoa, por nome (catálogo e saldo do site). Sem a tela de uniformes, nenhuma. */
export function pecasDaPessoa(pessoaId: string) {
  const w = site();
  const pecas = w.CicluzUniformData?.uniforms;
  const S = w.CicluzUniformStock;
  if (!pecas || !S || !w.CicluzUniformStore) return [];
  try {
    w.CicluzUniformStore.load();
    const movimentos = w.CicluzUniformStore.get().movements;
    return R.pecasADevolver(pecas, (id) => S.held(movimentos, pessoaId, id));
  } catch {
    return [];
  }
}

export function ResumoDesligamento({
  pessoas,
  abertas,
  ctl,
}: {
  pessoas: Pessoa[];
  abertas: { p: Pessoa; r: Resumo }[];
  ctl: Controle;
}) {
  const { P } = ctl;
  const andamento = pessoas.filter((p) => atual(p)?.status === "andamento");
  const semExame = P.podeVerSaude() ? andamento.filter((p) => exameDo(P, p)?.result !== "APTO") : [];
  const comPecas = pessoas.filter((p) => atual(p) && (site().CicluzUniformStore?.pecasComColaborador(p.id) ?? 0) > 0);
  const comItens = pessoas.filter(
    (p) => atual(p) && ctl.extra.devolucoes.some((d) => d.colaboradorId === p.id && d.situacao === "pendente"),
  );
  const concluidosAbertos = abertas.filter((x) => atual(x.p)?.status === "concluido").map((x) => x.p);
  const c = R.resumoDoChecklist(abertas);
  const nomes = (l: Pessoa[]) => R.algunsNomes(l.map((p) => p.name));
  return (
    <SecaoLista titulo="Resumo">
      <LinhaLista
        icone="saida"
        titulo="Desligamentos em andamento"
        texto={andamento.length ? nomes(andamento) + "." : "Nenhum desligamento em andamento."}
        direita={<Numero valor={andamento.length} />}
      />
      <LinhaLista
        icone="exame"
        titulo="Exame demissional pendente"
        texto={
          !P.podeVerSaude()
            ? "Seu acesso não inclui dado de saúde (exames)."
            : semExame.length
              ? nomes(semExame) + ": sem exame APTO registrado."
              : "Todos os desligamentos em andamento têm exame APTO."
        }
        direita={<Numero valor={P.podeVerSaude() ? semExame.length : "—"} alerta={semExame.length > 0} />}
      />
      <LinhaLista
        icone="camisa"
        titulo="Uniforme a devolver"
        texto={comPecas.length ? nomes(comPecas) + " ainda têm peças." : "Ninguém em desligamento com peça a devolver."}
        direita={<Numero valor={comPecas.length} alerta={comPecas.length > 0} />}
      />
      <LinhaLista
        icone="chave"
        titulo="Crachá, chave e EPI a devolver"
        texto={
          comItens.length ? nomes(comItens) + " ainda têm item lançado a devolver." : "Nenhum item lançado a devolver."
        }
        direita={<Numero valor={comItens.length} alerta={comItens.length > 0} />}
      />
      <LinhaLista
        icone="lista"
        titulo="Concluídos com checklist em aberto"
        texto={
          concluidosAbertos.length
            ? nomes(concluidosAbertos) + ". A pessoa já está inativa; a rescisão pode fechar depois."
            : "Nenhum."
        }
        direita={<Numero valor={concluidosAbertos.length} alerta={concluidosAbertos.length > 0} />}
      />
      <LinhaLista
        icone="pessoa"
        titulo="Itens sem responsável"
        texto={c.semDono ? "De " + nomes(c.semDonoPessoas) + "." : "Toda pendência tem responsável."}
        direita={<Numero valor={c.semDono} alerta={c.semDono > 0} />}
      />
      <LinhaLista
        icone="alerta"
        titulo="Prazos vencidos"
        texto={c.vencidos ? "De " + nomes(c.comVencido) + "." : "Nenhum prazo vencido."}
        direita={<Numero valor={c.vencidos} alerta={c.vencidos > 0} />}
      />
    </SecaoLista>
  );
}
