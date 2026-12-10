import { useEffect, useId, useState } from "react";
import type { LugarDp, PostoDp } from "@cicluz/shared/dp/postos.ts";
import { lerPostos } from "../../api/dp.ts";
import type { Controle } from "./controle.ts";
import * as JV from "./JanelasDaVaga.tsx";
import { RiscosPgr } from "./RiscosPgr.tsx";
import { Sugestoes } from "./Sugestoes.tsx";
import type { Vinculo } from "./tipos.ts";
import * as V from "./vaga.ts";

// A ficha do cargo OU da vaga (decisão do Marco, 10/12/2026). O seletor "Ficha de" escolhe o cargo inteiro ou uma vaga (posto do
// cargo em DES - Área / Setor / Local, lido do servidor). Na vaga, cada linha diz de onde vem: Vaga (item próprio), Cargo (herdado)
// ou Posto (lugar, horário, contratação e vagas, que se mudam na Área / Setor / Local).

export type Vagas =
  | { tipo: "carregando" }
  | { tipo: "falha"; texto: string; semAcesso: boolean }
  | { tipo: "pronto"; postos: PostoDp[]; lugares: LugarDp[]; aviso: string };

/** As vagas do cargo, lidas do servidor a cada vez que a ficha abre (a Área / Setor / Local pode ter mudado). */
export function useVagasDoCargo(ctl: Controle, r: Vinculo): [Vagas, () => void] {
  // O id (texto) e não o objeto do cargo: o catálogo é refeito a cada leitura.
  const cargoId = ctl.cargoDe(r)?.id || "";
  const [vagas, setVagas] = useState<Vagas>({ tipo: "carregando" });
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    let vivo = true;
    setVagas({ tipo: "carregando" });
    void lerPostos().then((l) => {
      if (!vivo) return;
      if (!l.dados) return setVagas({ tipo: "falha", texto: l.erro, semAcesso: !!l.semAcesso });
      const postos = V.postosDoCargo(l.dados.postos, cargoId ? { id: cargoId } : undefined);
      const s = l.dados.situacao;
      const aviso = s?.situacao === "falha" ? "Os lugares no servidor estão na última versão boa: " + s.mensagem : "";
      setVagas({ tipo: "pronto", postos, lugares: l.dados.lugares, aviso });
    });
    return () => {
      vivo = false;
    };
  }, [cargoId, tentativa]);
  return [vagas, () => setTentativa((n) => n + 1)];
}

// A da vaga em roxo (o que é próprio se destaca); as outras, a pílula sem fundo, no texto de sempre (contraste AA nos dois temas).
const PILULA: Record<V.Origem, [string, string]> = {
  Vaga: ["pill p-purple", "Da vaga"],
  Cargo: ["pill", "Do cargo"],
  Posto: ["pill", "Do posto"],
};

/** As linhas da ficha com a etiqueta da origem ao lado do nome. */
export const InfoComOrigem = ({ linhas }: { linhas: V.LinhaComOrigem[] }) => (
  <dl className="profiles-info">
    {linhas.map(([k, v, o], i) => [
      <dt key={"t" + i}>
        {k + " "}
        <span className={PILULA[o][0]}>{PILULA[o][1]}</span>
      </dt>,
      <dd key={"d" + i}>{v || "—"}</dd>,
    ])}
  </dl>
);

/** "Ficha de": o cargo inteiro ou uma das vagas do cargo (com a marca de quem tem ficha própria). */
export function SeletorDaFicha({
  ctl,
  vagas,
  vagaId,
  tentar,
}: {
  ctl: Controle;
  vagas: Vagas;
  vagaId: string;
  tentar: () => void;
}) {
  const id = useId();
  const lista = vagas.tipo === "pronto" ? vagas.postos : [];
  const achou = lista.some((p) => p.id === vagaId);
  const marca = (p: PostoDp) => {
    const s = V.situacaoDaVaga(ctl.dados(), p);
    return s.tipo === "propria" ? " (ficha própria)" : s.tipo === "desativada" ? " (ficha própria desativada)" : "";
  };
  return (
    <>
      {vagas.tipo === "falha" ? (
        vagas.semAcesso ? (
          <p className="profiles-note">{vagas.texto}</p>
        ) : (
          <div className="profiles-error" role="alert">
            {vagas.texto + " "}
            <button className="btn secondary" type="button" onClick={tentar}>
              Tentar de novo
            </button>
          </div>
        )
      ) : null}
      {vagas.tipo === "pronto" && vagas.aviso ? <p className="profiles-note">{vagas.aviso}</p> : null}
      {/* Sem as vagas (falha), o seletor só aparece para voltar ao cargo inteiro. */}
      {vagas.tipo !== "falha" || vagaId ? (
        <div className="profiles-controls">
          <label htmlFor={id}>
            Ficha de
            <select
              id={id}
              value={vagaId}
              disabled={vagas.tipo === "carregando"}
              onChange={(e) => ctl.escolherVaga(e.currentTarget.value)}
            >
              <option value="">Cargo inteiro</option>
              {vagaId && !achou ? (
                <option value={vagaId}>
                  {vagas.tipo === "carregando" ? "Buscando as vagas…" : "Vaga não encontrada neste cargo"}
                </option>
              ) : null}
              {lista.map((p) => (
                <option key={p.id} value={p.id}>
                  {"Vaga: " + V.rotuloDaVaga(p, vagas.tipo === "pronto" ? vagas.lugares : []) + marca(p)}
                </option>
              ))}
            </select>
          </label>
          {vagas.tipo === "pronto" && !lista.length && !vagas.aviso ? (
            <p className="profiles-note">
              Este cargo ainda não tem vaga em DES - Área / Setor / Local: a ficha vale para o cargo inteiro.
            </p>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

/** A ficha que vale para a vaga, com as ações dela. */
export function BlocoDaVaga({
  ctl,
  r,
  posto,
  vagas,
}: {
  ctl: Controle;
  r: Vinculo;
  posto: PostoDp;
  vagas: Extract<Vagas, { tipo: "pronto" }>;
}) {
  const s = V.situacaoDaVaga(ctl.dados(), posto);
  const c = ctl.ficha(r.sourceId);
  const doCargo = c || {};
  const temPrimariaPropria = s.tipo === "propria" && "primary" in s.ficha.itens;
  const outras = vagas.postos.filter((p) => p.id !== posto.id);
  const vaga = { posto, lugares: vagas.lugares };
  const [aviso, setAviso] = useState("");
  function alternar() {
    if (s.tipo !== "propria" && s.tipo !== "desativada") return;
    const ok = ctl.gravarVagas((cards) => (cards[posto.id] = V.alternarVaga(s.ficha, new Date().toISOString())));
    if (!ok) return setAviso("Não foi possível salvar neste navegador. A ficha ficou como estava.");
    ctl.mostrarPerfil(r.id, posto.id);
  }
  function incluir(texto: string) {
    return ctl.gravarVagas(
      (cards) =>
        (cards[posto.id] = V.incluirNaPrimariaDaVaga(s, doCargo, posto, r.sourceId, texto, new Date().toISOString())),
    );
  }
  return (
    <>
      <p className="profiles-note">
        {s.tipo === "propria"
          ? "Esta vaga tem ficha própria: os itens marcados Vaga valem no lugar dos do cargo; o resto vem da ficha do cargo."
          : s.tipo === "desativada"
            ? "A ficha própria desta vaga está desativada: vale a ficha do cargo. Ela continua guardada e pode ser reativada."
            : s.tipo === "outro-cargo"
              ? "A ficha própria desta vaga foi feita quando o posto era de outro cargo e não vale mais (continua guardada). Vale a ficha do cargo."
              : "Esta vaga usa a ficha do cargo. Crie a ficha da vaga só para o que for diferente aqui."}
      </p>
      {!c ? (
        <p className="profiles-note">
          O cargo ainda não tem ficha: os itens que esta vaga não tiver como próprios ficam vazios. Para preencher,
          escolha Cargo inteiro em “Ficha de”.
        </p>
      ) : c.active === false ? (
        <p className="profiles-note">
          A ficha do cargo está desativada: os itens marcados “Do cargo” vêm dela mesmo assim. Para reativar, escolha
          Cargo inteiro em “Ficha de”.
        </p>
      ) : null}
      <div className="profiles-controls">
        {s.tipo !== "desativada" ? (
          <button className="btn" type="button" onClick={() => JV.fichaDaVaga(ctl, r, posto, vagas.lugares)}>
            {s.tipo === "propria" ? "Editar ficha da vaga" : "Criar ficha da vaga"}
          </button>
        ) : null}
        <button className="btn secondary" type="button" onClick={() => void ctl.imprimir(r, vaga)}>
          Imprimir ficha da vaga
        </button>
        {s.tipo === "propria" ? (
          <button
            className="btn secondary"
            type="button"
            onClick={() => JV.replicar(ctl, r, posto, outras, vagas.lugares)}
          >
            Replicar para outras vagas
          </button>
        ) : null}
        {s.tipo === "propria" || s.tipo === "desativada" ? (
          <button className="btn secondary" type="button" onClick={alternar}>
            {s.tipo === "propria" ? "Voltar a usar só a do cargo" : "Reativar ficha da vaga"}
          </button>
        ) : null}
      </div>
      {aviso ? (
        <p className="profiles-error" role="alert">
          {aviso}
        </p>
      ) : null}
      <InfoComOrigem linhas={ctl.linhasDaVaga(r, posto, vagas.lugares)} />
      <p className="profiles-note">Uniformes e exames: os do cargo (DES - Uniformes e Exames por cargo).</p>
      {s.tipo === "sem-ficha" || s.tipo === "propria" ? (
        <Sugestoes
          unidades={[posto.localId]}
          ficha={V.fichaEfetiva(doCargo, s)}
          incluir={incluir}
          aoIncluir={() => ctl.mudar({ versao: ctl.loja.ler().versao + 1 })}
          nota={
            "Vêm das etapas do ciclo do produto marcadas no lugar desta vaga (DES - Área / Setor / Local). Inclua só o que esta vaga faz" +
            (s.tipo === "sem-ficha" || !("primary" in s.ficha.itens)
              ? ": ao incluir, as atividades primárias do cargo passam a ser próprias desta vaga, com a nova no fim."
              : ".")
          }
        />
      ) : null}
      {temPrimariaPropria ? (
        <p className="profiles-note">
          Rotina do setor na Agenda: ainda usa as atividades primárias da ficha do cargo, por setor. Para levar,
          atualizar ou tirar, escolha Cargo inteiro em “Ficha de”.
        </p>
      ) : null}
      <RiscosPgr ctl={ctl} r={r} soLeitura />
    </>
  );
}
