import { useRef, useState } from "react";
import type { LugarDp, PostoDp } from "@cicluz/shared/dp/postos.ts";
import { Chave, Linha, LinhaDe, Quadro, Secao } from "../../componentes/JanelaDoSite.tsx";
import type { Controle } from "./controle.ts";
import { abrir } from "./Janelas.tsx";
import type { Vinculo } from "./tipos.ts";
import * as V from "./vaga.ts";

// Janelas da ficha da vaga: preencher ou editar (cada item com "Próprio desta vaga": desligado, mostra o do cargo, só para ler) e
// replicar para outras vagas do mesmo cargo (ESP §2.5). Lugar, horário, contratação e vagas são do posto e não entram aqui.

type Item = (typeof V.CAMPOS_DA_VAGA)[number];
/** Lê o que ficou escrito no item; undefined = herdado do cargo (não entra na ficha da vaga). */
type Leitor = () => string | undefined;

/** Os textos livres ficam como foram escritos: o focusout não sobe ao site, que formataria o texto (como valorInicial na ficha do cargo). */
const naoFormatar = (e: Event) => e.stopPropagation();

/** Seções da janela, na ordem da ficha do cargo. */
const SECOES: [string, string[]][] = [
  ["Identificação", ["autonomyLevel", "values"]],
  ["Atividades", ["primary", "secondary", "punctual", "eventual"]],
  ["Respeito e qualidade", ["respect", "qObjectives", "qService", "qProduct", "qEnvironment", "qOther"]],
  ["Indicadores e condições", ["kpis", "conditions"]],
];

function ItemDaVaga({
  item,
  doCargo,
  inicial,
  leitores,
}: {
  item: Item;
  doCargo: string;
  inicial: string | undefined;
  leitores: Record<string, Leitor>;
}) {
  const [proprio, setProprio] = useState(inicial !== undefined);
  // O que a pessoa escreveu fica guardado ao desligar e volta ao ligar; o primeiro "ligar" começa do valor do cargo.
  const escrito = useRef(inicial ?? doCargo);
  const campo = useRef<HTMLTextAreaElement | null>(null);
  leitores[item.campo] = () => (proprio ? (campo.current?.value ?? escrito.current) : undefined);
  return (
    <>
      <Linha rotulo={item.nome}>
        <Chave
          titulo={item.nome + ": próprio desta vaga"}
          ligada={proprio}
          textos={["Próprio desta vaga", "Herdado do cargo"]}
          aoMudar={(on) => {
            if (!on && campo.current) escrito.current = campo.current.value;
            setProprio(on);
          }}
        />
      </Linha>
      <LinhaDe
        rotulo={
          item.nome + (proprio ? ": desta vaga" + (item.lista ? " (uma por linha)" : "") : ": do cargo (só leitura)")
        }
      >
        <textarea
          key={proprio ? "proprio" : "herdado"}
          rows={2}
          readOnly={!proprio}
          defaultValue={proprio ? escrito.current : doCargo}
          placeholder={proprio ? "" : "O cargo não tem este item."}
          ref={(n) => {
            campo.current = n;
            n?.addEventListener("focusout", naoFormatar);
          }}
        />
      </LinhaDe>
    </>
  );
}

/** Preencher ou editar a ficha da vaga. */
export function fichaDaVaga(ctl: Controle, r: Vinculo, posto: PostoDp, lugares: readonly LugarDp[]) {
  const s = V.situacaoDaVaga(ctl.dados(), posto);
  const doCargo = ctl.ficha(r.sourceId) || {};
  const proprios = s.tipo === "propria" ? s.ficha.itens : {};
  const leitores: Record<string, Leitor> = {};
  const porCampo = new Map(V.CAMPOS_DA_VAGA.map((c) => [c.campo, c]));
  abrir(ctl, {
    titulo: "Ficha da vaga — " + ctl.nomeDoCargo(r),
    corpo: (
      <>
        <p className="profiles-note">
          {"Vaga: " +
            V.rotuloDaVaga(posto, lugares) +
            ". Marque “Próprio desta vaga” só no que for diferente do cargo; o resto continua vindo da ficha do cargo." +
            (s.tipo === "outro-cargo"
              ? " A ficha anterior desta vaga foi feita para outro cargo: ao salvar, ela vai para o histórico."
              : "")}
        </p>
        {SECOES.map(([titulo, campos]) => (
          <Secao key={titulo} titulo={titulo}>
            <Quadro>
              {campos.map((k) => {
                const item = porCampo.get(k)!;
                return (
                  <ItemDaVaga
                    key={k}
                    item={item}
                    doCargo={V.valorNaJanela(doCargo, k, item.lista)}
                    inicial={k in proprios ? V.valorNaJanela(proprios, k, item.lista) : undefined}
                    leitores={leitores}
                  />
                );
              })}
            </Quadro>
          </Secao>
        ))}
        <p className="profiles-note">
          CBO, código, departamento, contratação, documentos, salário, premiações, benefícios, carreira, líderes e
          exigências são sempre do cargo. Lugar, horário / escala e vagas previstas se mudam em DES - Área / Setor /
          Local.
        </p>
      </>
    ),
    salvar: () => {
      const escritos: Record<string, string> = {};
      for (const [k, ler] of Object.entries(leitores)) {
        const v = ler();
        if (v !== undefined) escritos[k] = v;
      }
      const itens = V.itensDaJanela(escritos);
      if (!Object.keys(itens).length)
        return s.tipo === "propria"
          ? "Nenhum item próprio marcado. Para a vaga voltar à ficha do cargo, use “Voltar a usar só a do cargo”."
          : "Marque pelo menos um item como próprio desta vaga.";
      const agora = new Date().toISOString();
      const ok = ctl.gravarVagas((cards) => {
        cards[posto.id] = V.fichaDaVagaNova(cards[posto.id], posto, r.sourceId, itens, agora);
      });
      return ok ? null : "Não foi possível salvar neste navegador.";
    },
    depois: () => ctl.mostrarPerfil(r.id, posto.id),
  });
}

/** Replicar a ficha da vaga para outras vagas do mesmo cargo. */
export function replicar(ctl: Controle, r: Vinculo, posto: PostoDp, outras: PostoDp[], lugares: readonly LugarDp[]) {
  const s = V.situacaoDaVaga(ctl.dados(), posto);
  if (s.tipo !== "propria") return;
  const marcadas = new Set<string>();
  abrir(ctl, {
    titulo: "Replicar ficha da vaga",
    corpo: (
      <>
        <p className="profiles-note">
          {"Os itens próprios da vaga " +
            V.rotuloDaVaga(posto, lugares) +
            " passam a valer nas vagas marcadas. A vaga que já tem ficha própria fica com esta (a anterior vai para o histórico)."}
        </p>
        {outras.length ? (
          <Secao titulo="Vagas que recebem a cópia">
            <Quadro>
              {outras.map((p) => {
                const tem = V.situacaoDaVaga(ctl.dados(), p).tipo !== "sem-ficha";
                const rotulo = V.rotuloDaVaga(p, lugares) + (tem ? " (tem ficha própria: será substituída)" : "");
                return (
                  <Linha key={p.id} rotulo={rotulo}>
                    <Chave
                      titulo={rotulo}
                      ligada={false}
                      textos={["Sim", "Não"]}
                      aoMudar={(on) => (on ? marcadas.add(p.id) : marcadas.delete(p.id))}
                    />
                  </Linha>
                );
              })}
            </Quadro>
          </Secao>
        ) : (
          <p className="profiles-note">Este cargo não tem outra vaga em DES - Área / Setor / Local.</p>
        )}
      </>
    ),
    salvar: () => {
      const destinos = outras.filter((p) => marcadas.has(p.id));
      if (!destinos.length) return "Marque pelo menos uma vaga.";
      const ok = ctl.gravar(() =>
        V.replicar(ctl.dados(), { postoId: posto.id, ficha: s.ficha }, destinos, new Date().toISOString()),
      );
      return ok ? null : "Não foi possível salvar neste navegador.";
    },
    depois: () => ctl.mostrarPerfil(r.id, posto.id),
  });
}
