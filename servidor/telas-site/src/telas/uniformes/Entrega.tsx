import { useRef, useState } from "react";
import { site, type MovimentoUniforme } from "../../site/globais.ts";
import { dataBR, hoje } from "../../site/formato.ts";
import { useLoja, type Loja } from "../../site/loja.ts";
import { useNosDoSite } from "../../componentes/NoDoSite.ts";
import { Abas, PainelDaAba } from "../../componentes/Abas.tsx";
import { LinhaLista, Numero } from "../../componentes/LinhaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { algunsNomes } from "../exames/vencimento.ts";
import * as R from "./entrega-regras.ts";
import { HistoricoEntrega } from "./HistoricoEntrega.tsx";

// DES - Uniformes Entrega (-) Recebimento (+) (antes renderHistory de dist/uniforms.js). Pedido do Marco, 10/12/2026: telas do DP
// "mais ricas, profissionais". Ordem: o resumo (termos pendentes, uniforme incompleto, o mês), o colaborador em destaque (o bonequinho
// com o kit do cargo, só para ver, e o histórico da pessoa, com o atalho para lançar para ela) e o histórico de todos com filtros. As
// janelas de lançar, ver, comprovante e cancelar continuam as do site (window.CicluzUniformLancamento). Desde 16/12/2026 (Marco: "trabalhar
// por etapa"; o molde de DES - Exames Ocupacionais), em duas abas, uma coisa por vez: Lançamentos ("Para fazer agora" e o histórico em
// linhas) e Por colaborador (o colaborador em destaque).

export type EstadoEntrega = { versao: number };

export type Lancamentos = {
  novo(): void;
  novoPara(pessoaId: string): void;
  colaboradores(): { id: string; name: string; jobName?: string; active: boolean; situacaoTexto?: string }[];
  ativo(m: MovimentoUniforme): boolean;
  boneco(pessoaId: string): HTMLElement | null;
  detalhes(id: string): void;
  comprovante(id: string): void;
  temComprovante(tipo: string): boolean;
  editar(id: string): void;
  cancelar(id: string): void;
};
export const lancamentos = () =>
  (window as unknown as { CicluzUniformLancamento?: Lancamentos }).CicluzUniformLancamento;

const plural = (n: number, um: string, varios: string) => n + " " + (n === 1 ? um : varios);

type Aba = "lancamentos" | "colaborador";
const ABAS: readonly (readonly [Aba, string])[] = [
  ["lancamentos", "Lançamentos"],
  ["colaborador", "Por colaborador"],
];

export function Entrega({ loja }: { loja: Loja<EstadoEntrega> }) {
  const { versao } = useLoja(loja);
  const [aba, setAba] = useState<Aba>("lancamentos");
  const [pessoa, escolher] = useState("");
  const [termo, filtrarTermo] = useState(0);
  const w = site();
  const st = w.CicluzUniformStore;
  const L = lancamentos();
  if (!st || !L) return null;
  const dados = st.get();
  const movimentos = dados.movements as R.Lancamento[];
  const dia = dados.hoje || hoje();
  const r = R.resumoDaEntrega(movimentos, dia);
  const pessoas = L.colaboradores().sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const incompletos = st.carregado()
    ? pessoas.filter((p) => {
        if (!p.active) return false;
        const x = st.previstoDoColaborador(p.id);
        return !!x?.referencia && x.entregue < x.previsto;
      })
    : [];
  const mes = R.TIPOS.map(([t, nome]) => nome + " " + (r.noMes[t] ?? 0)).join(" · ");
  return (
    <>
      <Abas prefixo="uniformes" rotulo="Uniformes" abas={ABAS} atual={aba} aoTrocar={setAba} classe="exames-abas" />
      <PainelDaAba prefixo="uniformes" chave="lancamentos" atual={aba}>
        {st.carregado() ? (
          <SecaoLista titulo="Para fazer agora">
            <LinhaLista
              icone="termo"
              titulo="Termos pendentes"
              texto={
                r.termosPendentes.length
                  ? "Entregas sem o termo assinado (sem ele, nenhum desconto vale): " +
                    algunsNomes([...new Set(r.termosPendentes.map((m) => m.collaboratorName || "Sem nome"))]) +
                    "."
                  : "Todas as entregas têm o termo assinado."
              }
              direita={
                <>
                  <Numero valor={r.termosPendentes.length} alerta={r.termosPendentes.length > 0} />
                  {r.termosPendentes.length ? (
                    <button
                      className="btn ghost"
                      type="button"
                      aria-label="Ver as entregas com termo pendente"
                      onClick={() => filtrarTermo((n) => n + 1)}
                    >
                      Ver
                    </button>
                  ) : null}
                </>
              }
            />
            <LinhaLista
              icone="camisa"
              titulo="Uniforme incompleto"
              texto={
                incompletos.length
                  ? "Colaboradores ativos com peça do cargo ainda por entregar: " +
                    incompletos
                      .slice(0, 3)
                      .map((p) => p.name)
                      .join(", ") +
                    (incompletos.length > 3 ? " e mais " + (incompletos.length - 3) : "") +
                    ". Em Por colaborador, escolha a pessoa para ver o que falta."
                  : "Todo colaborador ativo com uniforme no cargo já recebeu o kit."
              }
              direita={
                <>
                  <Numero valor={incompletos.length} alerta={incompletos.length > 0} />
                  {incompletos.length ? (
                    <button
                      className="btn ghost"
                      type="button"
                      aria-label="Ver quem está com o uniforme incompleto"
                      onClick={() => {
                        escolher(incompletos[0]!.id);
                        setAba("colaborador");
                      }}
                    >
                      Ver
                    </button>
                  ) : null}
                </>
              }
            />
            <LinhaLista
              icone="calendario"
              titulo={"Lançamentos de " + dataBR(dia).slice(3)}
              texto={mes + " · " + plural(r.pecasNoMes, "peça entregue", "peças entregues") + " no mês."}
              direita={<Numero valor={Object.values(r.noMes).reduce((a, b) => a + b, 0)} />}
            />
          </SecaoLista>
        ) : null}
        <HistoricoEntrega movimentos={movimentos} podeEditar={!!dados.podeEditar} termo={termo} />
      </PainelDaAba>
      <PainelDaAba prefixo="uniformes" chave="colaborador" atual={aba}>
        <Destaque pessoa={pessoa} escolher={escolher} pessoas={pessoas} movimentos={movimentos} versao={versao} />
      </PainelDaAba>
    </>
  );
}

function Destaque({
  pessoa,
  escolher,
  pessoas,
  movimentos,
  versao,
}: {
  pessoa: string;
  escolher: (id: string) => void;
  pessoas: ReturnType<Lancamentos["colaboradores"]>;
  movimentos: R.Lancamento[];
  versao: number;
}) {
  const p = pessoas.find((x) => x.id === pessoa);
  const L = lancamentos()!;
  const U = site().CicluzUniformUI!;
  const lista = p ? R.daPessoa(movimentos, p.id) : [];
  return (
    <SecaoLista titulo="Colaborador" corpo="livre">
      <p className="profiles-note">
        Escolha a pessoa para ver o uniforme do cargo no bonequinho (o que já está com ela e o que falta) e o histórico
        dela.
      </p>
      <div className="form-fields uniforms-selector dp-filtros">
        <label>
          Colaborador
          <select
            aria-label="Colaborador em destaque"
            value={pessoa}
            onChange={(ev) => escolher(ev.currentTarget.value)}
          >
            <option value="">Selecione o colaborador</option>
            {pessoas.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name +
                  (x.situacaoTexto && x.situacaoTexto !== "Ativo"
                    ? " (" + x.situacaoTexto.toLocaleLowerCase("pt-BR") + ")"
                    : "")}
              </option>
            ))}
          </select>
        </label>
      </div>
      {p ? (
        <div className="uniformes-destaque">
          {/* O bonequinho é o do lançamento, só para ver: refeito a cada pessoa e a cada gravação (key). */}
          <Boneco key={p.id + ":" + versao} pessoaId={p.id} />
          <div className="uniformes-destaque-historico">
            <div className="uniformes-destaque-cab">
              <b>{"Histórico de " + p.name}</b>
              {L && site().CicluzUniformStore?.get().podeEditar ? (
                <button className="btn" type="button" onClick={() => L.novoPara(p.id)}>
                  {"Lançar para " + p.name.split(" ")[0]}
                </button>
              ) : null}
            </div>
            {lista.length ? (
              <ol
                className="uniformes-destaque-lista"
                aria-label={"Lançamentos de " + p.name + ", do mais recente ao mais antigo"}
              >
                {lista.map((m) => (
                  <li key={m.id} className={m.status === "CANCELADO" ? "is-cancelled" : undefined}>
                    <span className="uniformes-destaque-linha">
                      <b>{dataBR(m.date) + " · " + m.type}</b>
                      {m.status === "CANCELADO" ? <span className="pill p-red">Cancelado</span> : null}
                      {m.type === "ENTREGUE" && m.status !== "CANCELADO" ? (
                        <span className={"pill " + (m.termoAssinadoEm ? "p-green" : "p-yellow")}>
                          {m.termoAssinadoEm ? "Termo assinado" : "Termo pendente"}
                        </span>
                      ) : null}
                    </span>
                    <small>{m.items.map((i) => U.uniformName(i.uniformId) + " ×" + i.quantity).join(" · ")}</small>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="profiles-note">Nenhum lançamento de uniforme para {p.name}.</p>
            )}
          </div>
        </div>
      ) : null}
    </SecaoLista>
  );
}

/** O bonequinho do lançamento (dist/dp/uniformes-boneco.js), sem os botões de entregar: o site desenha, o React só põe no lugar. */
function Boneco({ pessoaId }: { pessoaId: string }) {
  const casa = useRef<HTMLDivElement>(null);
  useNosDoSite(
    () => [lancamentos()?.boneco(pessoaId)],
    (nos) => casa.current?.append(...nos),
  );
  return <div className="uniformes-destaque-boneco" ref={casa} />;
}
