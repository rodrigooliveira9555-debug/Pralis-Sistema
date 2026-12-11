import { cargosVigentes } from "../../site/globais.ts";
import { useLoja } from "../../site/loja.ts";
import { ComoFunciona, Resumo } from "./ComoFunciona.tsx";
import { Componentes } from "./Componentes.tsx";
import type { ControlePgr } from "./controle.ts";
import { JanelaComponente } from "./JanelaComponente.tsx";
import { JanelaExcluir, JanelaRisco } from "./JanelaRisco.tsx";
import * as R from "./regras.ts";
import { Riscos } from "./Riscos.tsx";

// DES - PGR / Riscos (DP bloco 13; CONV L110: "aba dedicada" ao PGR/PCMSO): riscos por cargo e componentes químicos. Desde 10/12/2026
// (pedido do Marco: "mais profissional, fácil de usar, de entender, mostra como funciona tudo") abre com o passo a passo e o resumo
// em números (só depois do primeiro cadastro); os componentes vêm antes dos riscos, na ordem dos passos, e os riscos agrupados por
// cargo e tipo, com busca e filtros. Só a estrutura: anexar o PGR em arquivo (com versão)
// espera o R2; as APIs da Anvisa e das NRs e a insalubridade (contador) ficam para depois.

const SEM_ACESSO = 'Você não tem acesso ao PGR. Peça a permissão "Ver colaboradores" ao administrador.';

/** Cargos ativos como a tela de cargos mostra (a chave é a mesma do posto, dos exames por cargo e do servidor). */
const cargosDaTela = () =>
  cargosVigentes()
    .map((e) => ({ chave: e.id, nome: e.j.nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

export function PgrTela({ ctl }: { ctl: ControlePgr }) {
  const e = useLoja(ctl.loja);
  if (e.carga === "lendo" && !e.dados)
    return (
      <p className="profiles-note" role="status">
        Carregando…
      </p>
    );
  if (e.carga === "falha" || !e.dados)
    return (
      <>
        <p className="people-alert" role="alert">
          {e.semAcesso ? SEM_ACESSO : e.erro}
        </p>
        {e.semAcesso ? null : (
          <button className="btn ghost" type="button" onClick={() => void ctl.carregar()}>
            Tentar de novo
          </button>
        )}
      </>
    );
  const d = e.dados;
  const cargos = cargosDaTela();
  const nomes = R.nomesDosCargos(cargos, d.cargos);
  const resumo = R.resumoDoPgr(d, cargos);
  const j = e.janela;
  return (
    <>
      <p className="profiles-error" role="alert">
        {e.erro}
      </p>
      <p className="profiles-note" role="status">
        {e.status}
      </p>
      <ComoFunciona ctl={ctl} aberto={e.comoFunciona ?? d.riscos.length === 0} componentes={d.componentes.length} />
      {d.riscos.length || d.componentes.length ? <Resumo r={resumo} /> : null}
      <Componentes ctl={ctl} d={d} mostrar={e.mostrar} />
      <Riscos
        ctl={ctl}
        d={d}
        cargos={cargos}
        nomes={nomes}
        f={e}
        semRisco={new Set(resumo.semRisco.map((c) => c.chave))}
      />
      {j?.tipo === "risco" ? (
        <JanelaRisco key={j.risco?.id ?? "novo"} ctl={ctl} d={d} cargos={cargos} risco={j.risco} cargo={j.cargo} />
      ) : null}
      {j?.tipo === "componente" ? (
        <JanelaComponente key={j.componente?.id ?? "novo"} ctl={ctl} componente={j.componente} />
      ) : null}
      {j?.tipo === "excluir" ? (
        <JanelaExcluir key={j.risco.id} ctl={ctl} risco={j.risco} descricao={j.descricao} />
      ) : null}
    </>
  );
}
