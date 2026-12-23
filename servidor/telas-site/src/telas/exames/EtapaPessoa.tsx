import { useState } from "react";
import { cargosVigentes, site } from "../../site/globais.ts";
import { useLoja } from "../../site/loja.ts";
import { tiposDeExame } from "../tipos-exame/controle.ts";
import type { ControleExames } from "./controle.ts";
import type { EstadoExames } from "./estado.ts";
import { Campo, CampoEmBarra, Data, mostrar, Nota, Quadro } from "./pecas.tsx";
import * as R from "./regras.ts";

/** Ícones de Sim / Não / Não sabe (Rodrigo, 23/12/2026: toda pílula com ícone): check, X e interrogação. */
const DESENHOS_COMPLEMENTAR: Record<string, string> = {
  SIM: '<path d="m5 12 5 5L20 7"/>',
  NÃO: '<path d="M18 6 6 18M6 6l12 12"/>',
  "NÃO SABE": '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
};

// Etapa 1 da guia, "Quem e qual exame": a pessoa, o tipo e os complementares. Os dados da pessoa (WhatsApp, documentos, cargo, setor e
// datas) vêm do cadastro ao escolher e ficam guardados atrás de "Conferir dados da pessoa": quem lança só os abre para corrigir.
// A troca de função aparece só para MUDANÇA DE FUNÇÃO ou quando já tem valores (pintarTipo do controle).

/** Setores em que a Ficha de Cargos já lista o cargo (pelo cartão do cargo e pelos perfis de cargo deste aparelho). */
function setoresDoCargo(nome: string) {
  const w = site();
  try {
    const d = JSON.parse(localStorage.getItem("cicluz-job-profiles-v1") || "null") as {
      roles?: { jobName?: string; areaName?: string }[];
    } | null;
    return R.setoresDoCargo(
      nome,
      (n) => {
        const ids = w.CicluzJobCards?.forJobName(n)?.card?.unitIds;
        return ids?.length ? w.CicluzOrg?.namesOf(ids, 2) || [] : [];
      },
      d?.roles || [],
    );
  } catch {
    return [];
  }
}
export const catalogo = () => cargosVigentes().map((e) => ({ name: e.j.nome, cbo: e.j.cbo || "" }));
const COMPLEMENTAR: [string, string][] = [
  ["SIM", "Sim"],
  ["NÃO", "Não"],
  ["NÃO SABE", "Não sabe"],
];
/** Erro que é de um dos dados da pessoa: o bloco abre sozinho para mostrar o campo. */
const ERRO_DOS_DADOS = /WhatsApp|CPF|nascimento|admissão/;

export function EtapaPessoa({ ctl, e }: { ctl: ControleExames; e: EstadoExames }) {
  const { P, campos } = ctl;
  const PH = site().CicluzPhoneBR!;
  const [verDados, setVerDados] = useState(false);
  const dadosAbertos = verDados || ERRO_DOS_DADOS.test(e.erro);
  const pessoas = P.get().people;
  const pessoa = P.byId(e.pessoa);
  const { carga } = useLoja(tiposDeExame.loja);
  const opcoes = tiposDeExame.complementares();
  const marcados = new Set(e.marcados);
  const telefone = (ev: { currentTarget: HTMLInputElement }) => {
    ev.currentTarget.value = PH.mask(ev.currentTarget.value);
  };
  return (
    <>
      <Quadro titulo="Colaborador">
        <Campo rotulo="Nome do colaborador *" iconeDe="Colaborador">
          <select value={e.pessoa} onChange={(ev) => ctl.escolherPessoa(ev.currentTarget.value)}>
            <option value="">Selecione o colaborador</option>
            {pessoas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name + ({ CANDIDATO: " (candidato)", INATIVO: " (inativo)" }[p.status] || "")}
              </option>
            ))}
          </select>
        </Campo>
        <div className="compras-largo exames-linha-botoes">
          <button
            className="btn secondary"
            type="button"
            title="Pessoa não cadastrada? Abrir Cadastro Simples"
            disabled={e.salvando}
            onClick={() => P.editSimple(null)}
          >
            Cadastrar pessoa nova
          </button>
          <button
            className="btn ghost"
            type="button"
            aria-expanded={dadosAbertos}
            aria-controls="exames-dados-pessoa"
            onClick={() => setVerDados(!dadosAbertos)}
          >
            {dadosAbertos ? "Esconder dados da pessoa" : "Conferir dados da pessoa"}
          </button>
        </div>
        <Nota visivel={!!pessoa && !dadosAbertos}>
          Os dados da pessoa (WhatsApp, documentos, cargo e datas) vieram do cadastro. Abra para conferir ou corrigir.
        </Nota>
      </Quadro>
      <Quadro titulo="Dados da pessoa" visivel={dadosAbertos} id="exames-dados-pessoa">
        <Campo rotulo="WhatsApp do colaborador" iconeDe="WhatsApp">
          <input
            ref={campos.whatsapp}
            type="tel"
            inputMode="tel"
            placeholder="(32) 99999-9999"
            maxLength={15}
            onInput={telefone}
          />
        </Campo>
        <Data rotulo="Data de nascimento" campo={campos.nascimento} />
        <Campo rotulo="CPF">
          <input ref={campos.cpf} type="text" maxLength={14} inputMode="numeric" />
        </Campo>
        <Campo rotulo="RG" iconeDe="Documento">
          <input ref={campos.rg} type="text" maxLength={20} />
        </Campo>
        <Campo rotulo="Cargo atual" iconeDe="Cargo">
          <input ref={campos.cargo} type="text" maxLength={120} />
        </Campo>
        <Campo rotulo="Setor atual" iconeDe="Setor">
          <input ref={campos.setor} type="text" maxLength={80} />
        </Campo>
        <Data rotulo="Data de admissão" campo={campos.admissao} />
      </Quadro>
      <Quadro titulo="Exame">
        <Campo rotulo="Tipo de exame clínico *" iconeDe="Tipo">
          <select
            value={e.tipo}
            onChange={(ev) => {
              ctl.mudar({ tipo: ev.currentTarget.value });
              ctl.pintarTipo();
            }}
          >
            <option value="">Selecione</option>
            {R.TIPOS.map((t) => (
              <option key={t} value={t}>
                {R.rotuloDoTipo(t)}
              </option>
            ))}
            {e.tipo && !R.TIPOS.includes(e.tipo) ? (
              <option value={e.tipo}>{R.rotuloDoTipo(e.tipo) + " (registro anterior)"}</option>
            ) : null}
          </select>
        </Campo>
        <CampoEmBarra
          key={e.pintura}
          rotulo="Possui exames complementares?"
          iconeDe="Exame"
          opcoes={COMPLEMENTAR}
          desenhos={DESENHOS_COMPLEMENTAR}
          inicial={e.complementar}
          aoMudar={(v) => ctl.mudar({ complementar: v })}
        />
        <div className="compras-largo exam-complementary" style={mostrar(e.complementar === "SIM")}>
          {carga === "falha" && !opcoes.length ? (
            <p className="people-alert">
              A lista de exames não carregou.{" "}
              <button className="btn ghost" type="button" onClick={() => void tiposDeExame.carregar()}>
                Tentar de novo
              </button>
            </p>
          ) : null}
          <div className="exam-comp-list" key={e.pintura} role="group" aria-label="Quais exames complementares?">
            {[...opcoes, ...e.marcados.filter((o) => !opcoes.includes(o))].map((o) => (
              <label key={o} className="exam-comp-item">
                <input
                  ref={(n) => {
                    if (n) n.checked = marcados.has(o);
                  }}
                  type="checkbox"
                  value={o}
                  onChange={(ev) => ctl.marcar(o, ev.currentTarget.checked)}
                />
                <span>{opcoes.includes(o) ? o : o + " (registro anterior)"}</span>
              </label>
            ))}
          </div>
          <div className="exam-comp-add">
            <input
              ref={campos.novaOpcao}
              aria-label="Nova opção de exame complementar"
              placeholder="Nova opção (ex.: Raio-X de tórax)"
              data-texto-livre=""
            />
            <button
              className="btn secondary"
              type="button"
              disabled={e.salvando}
              onClick={() => void ctl.acrescentarOpcao()}
            >
              Adicionar opção
            </button>
          </div>
          <p className="profiles-note">
            A indicação dos exames complementares segue o PCMSO e a orientação profissional. A opção nova entra em DES -
            Tipos de Exame.
          </p>
        </div>
      </Quadro>
      <TrocaDeFuncao ctl={ctl} e={e} />
    </>
  );
}

/** "Se trocar de função e setor": novo cargo (com o CBO do cadastro de Cargos), novo setor e os setores do cargo na Ficha de Cargos. */
function TrocaDeFuncao({ ctl, e }: { ctl: ControleExames; e: EstadoExames }) {
  const { campos } = ctl;
  const cargos: { valor: string; texto: string }[] = [{ valor: "", texto: "Sem troca de cargo" }];
  for (const j of catalogo())
    if (!cargos.some((o) => o.valor === j.name))
      cargos.push({ valor: j.name, texto: j.name + (j.cbo ? " · CBO " + j.cbo : "") });
  if (e.novoCargo && !cargos.some((o) => o.valor === e.novoCargo))
    cargos.push({ valor: e.novoCargo, texto: e.novoCargo });
  const setores = setoresDoCargo(e.novoCargo);
  return (
    <Quadro titulo="Se trocar de função e setor" visivel={e.mudanca}>
      <Campo rotulo="Novo cargo" iconeDe="Cargo">
        <select
          value={e.novoCargo}
          onChange={(ev) => {
            const nome = ev.currentTarget.value;
            ctl.mudar({ novoCargo: nome });
            if (campos.cbo.current) campos.cbo.current.value = catalogo().find((x) => x.name === nome)?.cbo || "";
            ctl.repintarGuia();
          }}
        >
          {cargos.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.texto}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Novo setor" iconeDe="Setor">
        <input ref={campos.novoSetor} type="text" maxLength={80} list="exam-new-sector-options" />
      </Campo>
      <datalist id="exam-new-sector-options">
        {setores.map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </datalist>
      <p className="profiles-note compras-largo" aria-live="polite">
        {R.dicaDosSetores(e.novoCargo, setores)}
      </p>
      <Campo rotulo="CBO" iconeDe="Código">
        <input ref={campos.cbo} type="text" maxLength={10} placeholder="Preenchido pelo cadastro de Cargos" />
      </Campo>
    </Quadro>
  );
}
