import { useCallback, useRef, useState, type ReactNode } from "react";
import { vagasPorCargo } from "@cicluz/shared/dp/lotacao.ts";
import { lerPessoasEVagas } from "../../api/vagas.ts";
import type { PlanoResposta, Progressao as LinhaProgressao } from "@cicluz/shared/dp/plano-cargos-regras.ts";
import { lerPlanoCargos } from "../../api/plano-cargos.ts";
import { Botao } from "../../componentes/Basicos.tsx";
import { Carreiras, type PessoasPorCargo } from "./Carreiras.tsx";
import { JanelaCarreira } from "./JanelaCarreira.tsx";
import { PassoAPasso, Resumo } from "./Painel.tsx";
import { Progressao } from "./Progressao.tsx";

// DES - Plano de Cargos (DP item 3.8; opção A, Marco 10/12/2026): carreiras com degraus (cada degrau é um cargo do cadastro), faixa
// de referência e regra para subir; e quem pode subir. Nasce vazio. Nada aqui muda salário: ele continua na Atualização Salários.

const NOTA =
  "Monte a carreira com os cargos do cadastro em ordem (ex.: Padeiro I, Padeiro II, Padeiro III). O salário de cada degrau é o do cargo, definido na Atualização Salários. A faixa só avisa quando o salário sai dela, e a lista de quem pode subir só sugere: nada muda sozinho.";

type Estado = { tipo: "carregando" } | { tipo: "falha"; erro: string } | { tipo: "pronto"; d: PlanoResposta };

export function PlanoCargosTela({
  registrar,
  trocarPosto,
}: {
  registrar: (abrir: () => void) => void;
  /** Abre o Cadastro Simples da pessoa (a troca de posto de sempre). */
  trocarPosto: (colaboradorId: string) => void;
}) {
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });
  const [janela, setJanela] = useState<ReactNode>(null);
  const [status, setStatus] = useState("");
  const [pessoas, setPessoas] = useState<PessoasPorCargo>(null);

  // Cada leitura leva um número: resposta de uma leitura antiga (sair e reabrir com a rede lenta) não sobrescreve a nova.
  const leitura = useRef(0);
  const carregar = useCallback(async () => {
    const minha = ++leitura.current;
    setEstado({ tipo: "carregando" });
    // O plano aparece assim que chega; os nomes de quem está em cada degrau vêm depois, das pessoas (quem não as vê fica só com o
    // número que o plano já traz).
    const pessoasLidas = lerPessoasEVagas();
    const r = await lerPlanoCargos();
    if (minha !== leitura.current) return;
    setEstado(r.dados ? { tipo: "pronto", d: r.dados } : { tipo: "falha", erro: r.erro });
    const vagas = await pessoasLidas;
    if (minha !== leitura.current) return;
    setPessoas(
      vagas.dados
        ? new Map(
            [...vagasPorCargo(vagas.dados.postos.postos, vagas.dados.colaboradores)].map(([k, v]) => [k, v.pessoas]),
          )
        : null,
    );
  }, []);
  registrar(() => {
    setStatus("");
    void carregar();
  });

  if (estado.tipo === "carregando")
    return (
      <p className="profiles-note" role="status">
        Carregando…
      </p>
    );
  if (estado.tipo === "falha")
    return (
      <>
        <p className="people-alert" role="alert">
          {estado.erro}
        </p>
        <Botao secundario onClick={() => void carregar()}>
          Tentar de novo
        </Botao>
      </>
    );

  const d = estado.d;
  const fechar = () => setJanela(null);
  const gravou = (dados: PlanoResposta, mensagem: string) => {
    setEstado({ tipo: "pronto", d: dados });
    setStatus(mensagem);
  };
  const editar = (id: string | null) =>
    setJanela(
      <JanelaCarreira
        key={"c:" + (id ?? "nova") + ":" + Date.now()}
        c={d.carreiras.find((c) => c.id === id) ?? null}
        plano={d}
        aoGravar={gravou}
        aoFechar={fechar}
      />,
    );
  const subir = (l: LinhaProgressao) => {
    setStatus(
      `No Cadastro Simples de ${l.nome}, escolha um posto de ${l.paraCargoNome} e salve. Depois avise o DP da ConPlus da mudança de cargo.`,
    );
    trocarPosto(l.colaboradorId);
  };

  return (
    <>
      <div className="form-note">{NOTA}</div>
      <p className="profiles-note" role="status">
        {status}
      </p>
      <PassoAPasso vazio={!d.carreiras.length} />
      {d.carreiras.length ? <Resumo d={d} /> : null}
      <div className="people-banner-tools">
        <Botao desligado={!d.cargos.length} onClick={() => editar(null)}>
          Nova carreira
        </Botao>
      </div>
      {d.cargos.length ? null : (
        <p className="profiles-note">Nenhum cargo ativo no cadastro. Cadastre os cargos em DES - Cargos C/Salários.</p>
      )}
      <Carreiras lista={d.carreiras} pessoas={pessoas} aoEditar={editar} />
      <Progressao linhas={d.progressao} podeTrocarPosto={d.podeTrocarPosto} aoTrocarPosto={subir} />
      {janela}
    </>
  );
}
