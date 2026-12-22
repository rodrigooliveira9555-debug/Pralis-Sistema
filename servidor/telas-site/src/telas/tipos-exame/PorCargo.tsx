import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { cargosVigentes, site } from "../../site/globais.ts";
import { dobrar } from "../../site/formato.ts";
import { criarLoja, useLoja } from "../../site/loja.ts";
import { BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { examesQueValem } from "@cicluz/shared/dp/exames-vencimento.ts";
import * as R from "../exames/regras.ts";
import type { ExamesDoCargo } from "../exames/tipos.ts";
import { tiposDeExame } from "./controle.ts";

// Exames por cargo (antes dist/dp/exames-cargo.js), aba Por cargo de DES - Tipos de Exame: de quantos em quantos meses é o periódico de
// cada cargo e a SUGESTÃO de complementares que a guia nova traz marcada (o PCMSO e o médico decidem; o DP muda o que quiser). Mora no
// servidor: GET /api/dp/exames-cargo e PUT /api/dp/exames-cargo/:chave. A guia (sugestao) e os alertas do ASO (aviso, exam-aso.js)
// leem daqui por window.CicluzExamesCargo.

// postos: as vagas com exame próprio (ficha da vaga, 0071), que substituem o do cargo na sugestão da guia.
type Dados = { cargos: ExamesDoCargo[]; avisoDias: number; postos?: (ExamesDoCargo & { postoId: string })[] };
type Estado = {
  porCargo: Map<string, ExamesDoCargo>;
  porVaga: Map<string, ExamesDoCargo>;
  avisoDias: number | null;
  erro: string;
  status: string;
  filtro: string;
  janela: { chave: string; nome: string } | null;
};
export type ControlePorCargo = ReturnType<typeof criarPorCargo>;

/** Cargos ativos como a tela de cargos mostra: a chave é a mesma do posto e do servidor. */
const cargos = () =>
  cargosVigentes()
    .map((e) => ({ chave: e.id, nome: e.j.nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

export function criarPorCargo() {
  const loja = criarLoja<Estado>({
    porCargo: new Map(),
    porVaga: new Map(),
    avisoDias: null,
    erro: "",
    status: "",
    filtro: "",
    janela: null,
  });
  const mudar = (parcial: Partial<Estado>) => flushSync(() => loja.mudar(parcial));
  const aplicar = (d: Dados) =>
    mudar({
      porCargo: new Map(d.cargos.map((c) => [c.cargoChave, c])),
      porVaga: new Map((d.postos || []).map((v) => [v.postoId, v])),
      avisoDias: d.avisoDias,
    });
  let lendo: Promise<void> | null = null;
  function carregar() {
    const A = site().CicluzAdmissaoApi;
    if (!A) return Promise.resolve();
    lendo ??= A.lerExamesCargo()
      .then((d) => {
        if ("erro" in d) return mudar({ erro: d.erro });
        mudar({ erro: "" });
        aplicar(d);
      })
      .finally(() => {
        lendo = null;
      });
    return lendo;
  }
  /** Ao abrir a tela: relê do servidor, com o aviso enquanto lê. */
  async function mostrar() {
    mudar({ status: "Lendo os exames por cargo…" });
    await carregar();
    mudar({ status: "" });
  }
  function gravar(chave: string, nome: string, periodicidade: string, complementares: string[], observacao: string) {
    const lida = R.lerPeriodicidade(periodicidade);
    if ("erro" in lida) return lida.erro;
    const x = loja.ler().porCargo.get(chave);
    return site()
      .CicluzAdmissaoApi!.gravarExamesCargo(chave, {
        periodicidadeMeses: lida.n,
        complementares,
        observacao: observacao.trim(),
        versao: x?.versao ?? null,
      })
      .then((r) => {
        if ("erro" in r) return r.erro;
        aplicar(r.dados);
        mudar({ status: "Exames de " + nome + " salvos." });
        // Quantos cargos sugerem cada exame, na outra aba.
        void tiposDeExame.carregar();
        void (site().CicluzPeople as { sincronizar?: () => unknown } | undefined)?.sincronizar?.();
        return null;
      });
  }
  // A guia e os alertas leem daqui; a primeira leitura vem com o cadastro (quem não edita pessoas recebe 403 e fica sem sugestão).
  window.addEventListener(
    "cicluz-pessoas-atualizadas",
    () => {
      if (loja.ler().avisoDias === null && !loja.ler().erro) void carregar();
    },
    { once: true },
  );
  return {
    loja,
    mudar,
    carregar,
    mostrar,
    gravar,
    /** A sugestão da guia: a da vaga da pessoa, quando a vaga tem exame próprio do mesmo cargo, ou a do cargo. */
    sugestao: (chave: string | undefined, postoId?: string) => {
      if (!chave) return [];
      const e = loja.ler();
      return (
        examesQueValem(e.porCargo.get(chave), postoId ? e.porVaga.get(postoId) : null, chave)?.complementares || []
      );
    },
    aviso: () => loja.ler().avisoDias,
  };
}

export function PorCargo({ ctl }: { ctl: ControlePorCargo }) {
  const e = useLoja(ctl.loja);
  const q = dobrar(e.filtro);
  const lista = cargos().filter((c) => !q || dobrar(c.nome).includes(q));
  return (
    <section className="uniforms-history exams-cargo">
      <h3 className="uniforms-heading">Exames por cargo</h3>
      <p className="profiles-note">
        De quantos em quantos meses é o exame periódico de cada cargo e os exames complementares sugeridos na guia. Quem
        decide é o PCMSO e o médico: a sugestão vem marcada e o DP muda o que quiser. Sem periodicidade, o periódico só
        vence pela data escrita no ASO.
      </p>
      <p className="profiles-error" role="alert">
        {e.erro}
      </p>
      <p className="profiles-note" role="status">
        {e.status}
      </p>
      <div className="form-fields uniforms-selector">
        <label className="uniforms-wide">
          Cargo
          <input
            type="search"
            placeholder="Buscar cargo"
            aria-label="Buscar cargo"
            onInput={(ev) => ctl.mudar({ filtro: ev.currentTarget.value })}
          />
        </label>
      </div>
      <div className="uniforms-table-wrap">
        {lista.length ? (
          <Tabela cabecalho={["Cargo", "Periódico a cada", "Exames sugeridos", "Observação", "Ações"]}>
            {lista.map((c) => {
              const x = e.porCargo.get(c.chave);
              return (
                <tr key={c.chave}>
                  <td>{c.nome}</td>
                  <td>
                    {x?.periodicidadeMeses ? (
                      R.meses(x.periodicidadeMeses)
                    ) : (
                      <span className="pill p-yellow">Sem periódico definido</span>
                    )}
                  </td>
                  <td>{x?.complementares.length ? x.complementares.join(", ") : "—"}</td>
                  <td>{x?.observacao || "—"}</td>
                  <td className="uniforms-row-actions">
                    <BotaoIcone
                      rotulo={"Editar exames de " + c.nome}
                      icone="editar"
                      destaque
                      onClick={() => ctl.mudar({ janela: { chave: c.chave, nome: c.nome } })}
                    />
                  </td>
                </tr>
              );
            })}
          </Tabela>
        ) : (
          <p className="profiles-empty">{q ? "Nenhum cargo com esse nome." : "Nenhum cargo cadastrado."}</p>
        )}
      </div>
      {e.janela ? <JanelaDoCargo key={e.janela.chave} ctl={ctl} {...e.janela} /> : null}
    </section>
  );
}

const iniciados = new WeakSet<HTMLInputElement>();

/** A periodicidade (vazio = sem periódico), os complementares sugeridos e a observação de um cargo. */
function JanelaDoCargo({ ctl, chave, nome }: { ctl: ControlePorCargo; chave: string; nome: string }) {
  const x = ctl.loja.ler().porCargo.get(chave);
  const [marcados] = useState(() => new Set(x?.complementares || []));
  const opcoes = tiposDeExame.complementares();
  for (const m of marcados) if (!opcoes.includes(m)) opcoes.push(m);
  const per = useRef<HTMLInputElement>(null);
  const obs = useRef<HTMLTextAreaElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (per.current) per.current.value = String(x?.periodicidadeMeses ?? "");
    const t = obs.current!;
    t.value = x?.observacao || "";
    const parar = (ev: Event) => ev.stopPropagation();
    t.addEventListener("focusout", parar);
    return () => t.removeEventListener("focusout", parar);
  }, [x]);
  return (
    <Janela
      titulo={"Exames do cargo — " + nome}
      salvar={() =>
        ctl.gravar(
          chave,
          nome,
          per.current?.value ?? "",
          [...(lista.current?.querySelectorAll<HTMLInputElement>("input:checked") ?? [])].map((i) => i.value),
          obs.current?.value ?? "",
        )
      }
      aoFechar={() => ctl.mudar({ janela: null })}
    >
      <label>
        Exame periódico a cada (meses)
        <input
          ref={per}
          aria-label="Exame periódico a cada (meses)"
          type="number"
          min="1"
          max="60"
          step="1"
          inputMode="numeric"
        />
      </label>
      <p className="profiles-note">Vazio = sem periódico definido para o cargo. De 1 a 60 meses, conforme o PCMSO.</p>
      <fieldset className="uniforms-wide exam-complementary">
        <legend>Exames complementares sugeridos</legend>
        <div ref={lista} className="exam-comp-list">
          {opcoes.map((o) => (
            <label key={o} className="exam-comp-item">
              <input
                ref={(n) => {
                  // Marca só ao nascer (sem gravar o atributo checked, como o antigo); depois quem manda é o clique.
                  if (n && !iniciados.has(n)) {
                    n.checked = marcados.has(o);
                    iniciados.add(n);
                  }
                }}
                type="checkbox"
                value={o}
              />
              <span>{o}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        Observação
        <textarea ref={obs} aria-label="Observação" rows={2} maxLength={500} />
      </label>
    </Janela>
  );
}
