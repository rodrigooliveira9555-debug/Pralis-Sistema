import {
  AcoesDeTela as T,
  AgendaExibicao as E,
  AgendaRegras as R,
  type CaracteristicaPerfilResposta,
  type PerfisResposta,
  type SugestaoPerfilResposta,
} from "@cicluz/shared";
import { useEffect, useState } from "react";
import { chamarApi } from "../../api/cliente";
import { EscolhaNaArvore } from "../../componentes/Arvore";
import { CampoHora } from "../../ds/Hora";
import { CampoTexto, Desenho, ICONE, Linha, Nota, Quadro } from "../../ds/Pecas";
import { nomeTerceiro, type Cadastros } from "./cadastros";
import { atividadeNova, mensagemDe, subatividadeNova, useAgendaAberta, type Atividade, type Item } from "./dados";
import { CampoNumero, JanelaAcao, LinhaBotao, LinhaPilulas, Selecao, TRACO } from "./pecas";

// Atividades do compromisso (P-58), parte A2 da Agenda em React: a lista delas e, em cada uma, o executor, os supervisores, o perfil que ela
// pede, as ações que contam, o prazo, a interação fora do expediente, o fornecedor ou prestador e as subatividades. Concluir não é aqui: é
// na lista, pelo executor (com a prova quando não há tela).

type Interacao = { interacaoFora: string; interacaoForaMinutos: number | null };
/** Regra de interação fora do expediente (0020): peça única do compromisso, da atividade e da subatividade. Minutos vazio = sem limite. */
export function LinhasInteracao(p: {
  valor: Interacao;
  vazio: string;
  extra?: string;
  aoMudar: (v: Interacao) => void;
}) {
  const extra = p.extra ?? "";
  return (
    <>
      <Selecao
        icone={TRACO.chat}
        rotulo="Interação fora do expediente"
        nome={"Interação fora do expediente" + extra}
        vazio={p.vazio}
        opcoes={R.INTERACOES_FORA as readonly (readonly [string, string])[]}
        valor={p.valor.interacaoFora}
        aoMudar={(v) =>
          p.aoMudar({
            interacaoFora: v,
            interacaoForaMinutos: v === "tambem-fora" ? p.valor.interacaoForaMinutos : null,
          })
        }
      />
      {p.valor.interacaoFora === "tambem-fora" ? (
        <CampoNumero
          rotulo="Até quantos minutos"
          nome={"Até quantos minutos fora" + extra}
          exemplo="Sem limite"
          min={1}
          max={1440}
          valor={p.valor.interacaoForaMinutos}
          aoMudar={(v) => p.aoMudar({ ...p.valor, interacaoForaMinutos: v })}
        />
      ) : null}
    </>
  );
}
export const OPCOES_HORA_FORA = R.REMUNERACOES_FORA as readonly (readonly [string, string])[];

/** Data do prazo: a data do compromisso mais os dias (a mesma distância em cada repetição). */
const prazo = (item: Item, s: { prazoDias: number | null; prazoHora: string }) =>
  item.data && s.prazoDias !== null ? R.somarDias(item.data, s.prazoDias) : "";
const textoDoPrazo = (item: Item, s: { prazoDias: number | null; prazoHora: string }) => {
  const d = prazo(item, s);
  return d ? "até " + E.dataCurta(d) + (s.prazoHora ? " " + s.prazoHora : "") : "";
};
/** "Executor: Ana · até 03/12/26 17:00 · 1 supervisor" */
export function resumoAtividade(
  item: Item,
  s: Item["subtarefas"][number],
  nome: (id: string) => string,
  c: Cadastros,
): string {
  const d = prazo(item, s);
  const terceiro = nomeTerceiro(c, s.terceiroTipo, s.terceiroId);
  const feitas = s.subatividades.filter((x) => x.concluida).length;
  const n = s.supervisorIds.length;
  return [
    "Executor: " + nome(s.executorId || item.criadoPor),
    terceiro &&
      terceiro +
        (s.avaliacaoTerceiro
          ? " (nota: " + E.textoNota(s.avaliacaoTerceiro.tipo, s.avaliacaoTerceiro.valor) + ")"
          : ""),
    s.perfilTracos.length ? "Perfil: " + s.perfilTracos.map((t) => R.tracoPerfil(t)?.nome ?? t).join(", ") : "",
    textoDoPrazo(item, s),
    // O supervisor fiscaliza o prazo: feita, diz se foi no prazo.
    d && s.concluida && s.concluidaEm
      ? new Date(s.concluidaEm) <= new Date(d + "T" + (s.prazoHora || "23:59") + ":59")
        ? "feita no prazo"
        : "feita fora do prazo"
      : "",
    n ? n + (n === 1 ? " supervisor" : " supervisores") : "",
    ...R.notasDaAtividade(item, s.id).map(
      (nt) => "Avaliação de " + nome(nt.porId ?? "") + ": " + E.textoNota(R.tipoDoSupervisor(item), nt.valor),
    ),
    ...s.acoes.map(
      (a) =>
        T.rotuloDaAcaoDeTela(a.acao) +
        (a.grupo ? " · " + (c.grupos.find((g) => g.id === a.grupo)?.caminho.join(" › ") ?? "grupo removido") : "") +
        " " +
        a.feitas +
        "/" +
        a.quantidade,
    ),
    s.subatividades.length
      ? feitas + "/" + s.subatividades.length + (s.subatividades.length === 1 ? " subatividade" : " subatividades")
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
export const resumoSubatividade = (
  item: Item,
  s: Item["subtarefas"][number],
  sa: Item["subtarefas"][number]["subatividades"][number],
  nome: (id: string) => string,
) =>
  ["Executor: " + nome(sa.executorId || s.executorId || item.criadoPor), textoDoPrazo(item, sa)]
    .filter(Boolean)
    .join(" · ");

export type DoCompromisso = {
  titulo: string;
  data: string;
  gestorId: string;
  membros: string[];
  tela: string;
  horaForaTipo: string;
} & Interacao;

export function JanelaAtividades(p: {
  valor: Atividade[];
  do: DoCompromisso;
  cadastros: Cadastros;
  soLeitura: boolean;
  aoAplicar: (v: Atividade[]) => void;
  aoFechar: () => void;
}) {
  const a = useAgendaAberta();
  const [subs, setSubs] = useState(p.valor);
  const [detalhe, setDetalhe] = useState<number | null>(null);
  const trocar = (n: number, s: Atividade) => setSubs(subs.map((x, i) => (i === n ? s : x)));
  const aberta = detalhe === null ? undefined : subs[detalhe];
  return (
    <JanelaAcao
      titulo="Atividades"
      subtitulo={p.do.titulo || "Compromisso"}
      fazer={p.soLeitura ? undefined : "Aplicar"}
      aoFechar={p.aoFechar}
      aoFazer={() => {
        p.aoAplicar(subs.filter((s) => s.titulo.trim()));
        return "";
      }}
    >
      <Quadro titulo="Atividades">
        {subs.map((s, n) => (
          <div key={s.id ?? "nova-" + n} className="ds-linha ag-atividade-edicao">
            <span className="ds-linha-icone">
              <Desenho d={s.concluida ? ICONE.check : TRACO.lista} />
            </span>
            <span>
              <input
                className="ds-entrada"
                aria-label={"Atividade " + (n + 1)}
                placeholder="Atividade"
                maxLength={200}
                value={s.titulo}
                readOnly={p.soLeitura}
                autoFocus={!s.titulo && !s.id}
                onChange={(e) => trocar(n, { ...s, titulo: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || p.soLeitura) return;
                  e.preventDefault();
                  setSubs([...subs.slice(0, n + 1), atividadeNova(), ...subs.slice(n + 1)]);
                }}
              />
              <small>
                {"Executor: " + a.nomePessoa(s.executorId || p.do.gestorId) + (s.concluida ? " · feita" : "")}
              </small>
            </span>
            {p.soLeitura ? null : (
              <span className="ag-botoes">
                <button
                  type="button"
                  className="ds-redondo"
                  aria-label={"Executor, supervisores e prazo da atividade " + (n + 1)}
                  onClick={() => setDetalhe(n)}
                >
                  <Desenho d={ICONE.seta} tamanho={18} />
                </button>
                <button
                  type="button"
                  className="ds-redondo"
                  aria-label={"Tirar atividade " + (n + 1)}
                  onClick={() => setSubs(subs.filter((_, i) => i !== n))}
                >
                  <Desenho d={TRACO.lixeira} tamanho={18} />
                </button>
              </span>
            )}
          </div>
        ))}
        {p.soLeitura ? null : (
          <LinhaBotao texto="Adicionar atividade" aoTocar={() => setSubs([...subs, atividadeNova()])} />
        )}
      </Quadro>
      <Nota>Toque na seta para escolher o executor (sem escolha, é o gestor), os supervisores e o prazo.</Nota>
      {aberta && detalhe !== null ? (
        <JanelaAtividade
          valor={aberta}
          do={p.do}
          cadastros={p.cadastros}
          aoAplicar={(s) => trocar(detalhe, s)}
          aoFechar={() => setDetalhe(null)}
        />
      ) : null}
    </JanelaAcao>
  );
}

function JanelaAtividade(p: {
  valor: Atividade;
  do: DoCompromisso;
  cadastros: Cadastros;
  aoAplicar: (s: Atividade) => void;
  aoFechar: () => void;
}) {
  const a = useAgendaAberta();
  const [s, setS] = useState<Atividade>(() => structuredClone(p.valor));
  const mudar = (m: Partial<Atividade>) => setS((x) => ({ ...x, ...m }));
  const executor = s.executorId || p.do.gestorId;
  const membros = [...new Set(p.do.membros)];
  const nome = (id: string) => a.nomePessoa(id) + (id === p.do.gestorId ? " (gestor)" : "");
  const catalogo = T.acoesDaTela(p.do.tela);
  const ligado = s.terceiroTipo ? s.terceiroTipo + ":" + s.terceiroId : "";
  const terceiros = p.cadastros.terceiros.filter((t) => t.ativo || t.valor === ligado);
  if (ligado && !terceiros.some((t) => t.valor === ligado))
    terceiros.push({ valor: ligado, nome: nomeTerceiro(p.cadastros, s.terceiroTipo, s.terceiroId), ativo: true });
  return (
    <JanelaAcao
      titulo="Atividade"
      subtitulo={s.titulo || "Atividade"}
      fazer="Aplicar"
      aoFechar={p.aoFechar}
      aoFazer={() => {
        const semAcao = s.acoes.findIndex((x) => !x.acao);
        if (semAcao >= 0) return "Escolha a ação " + (semAcao + 1) + " (ou tire a ação).";
        const semNome = s.subatividades.findIndex((x) => !x.titulo.trim());
        if (semNome >= 0) return "Escreva a subatividade " + (semNome + 1) + " (ou tire a subatividade).";
        // Só a hora do prazo: vale no dia do compromisso (0 dias depois).
        const comPrazo = <X extends { prazoDias: number | null; prazoHora: string }>(x: X): X =>
          x.prazoHora && x.prazoDias === null ? { ...x, prazoDias: 0 } : x;
        p.aoAplicar(
          comPrazo({
            ...s,
            executorId: executor,
            supervisorIds: s.supervisorIds.filter((id) => id !== executor && membros.includes(id)),
            subatividades: s.subatividades.map(comPrazo),
          }),
        );
        return "";
      }}
    >
      <Quadro titulo="Quem faz">
        <Selecao
          icone={ICONE.pessoa}
          rotulo="Executor"
          opcoes={membros.map((id) => [id, nome(id)])}
          valor={executor}
          aoMudar={(v) => mudar({ executorId: v, supervisorIds: s.supervisorIds.filter((id) => id !== v) })}
        />
        <LinhaPilulas
          icone={ICONE.pessoa}
          titulo="Supervisores"
          rotulo="Supervisores"
          opcoes={membros.filter((id) => id !== executor).map((id) => ({ id, texto: a.nomePessoa(id) }))}
          marcadas={s.supervisorIds}
          aoTocar={(id) =>
            mudar({
              supervisorIds: s.supervisorIds.includes(id)
                ? s.supervisorIds.filter((x) => x !== id)
                : [...s.supervisorIds, id],
            })
          }
        />
      </Quadro>
      <Nota>O executor conclui a atividade; o supervisor acompanha e avalia a execução.</Nota>
      <PerfilPedido s={s} membros={membros} executor={executor} nome={nome} aoMudar={mudar} />
      {catalogo.length ? (
        <>
          {s.acoes.map((x, n) => {
            const trocar = (m: Partial<typeof x>) =>
              mudar({ acoes: s.acoes.map((y, i) => (i === n ? { ...y, ...m } : y)) });
            return (
              <Quadro key={n} titulo={"Ação " + (n + 1)}>
                <Selecao
                  icone={ICONE.check}
                  rotulo="Ação"
                  nome={"Ação " + (n + 1)}
                  vazio="Selecione a ação"
                  opcoes={catalogo.map((y) => [y.id, y.rotulo])}
                  valor={x.acao}
                  aoMudar={(v) => trocar({ acao: v, grupo: T.acaoTemGrupo(v) ? x.grupo : "" })}
                />
                <CampoNumero
                  rotulo="Quantidade"
                  nome={"Quantidade da ação " + (n + 1)}
                  min={1}
                  max={365}
                  valor={x.quantidade}
                  aoMudar={(v) => trocar({ quantidade: v ?? 1 })}
                />
                {T.acaoTemGrupo(x.acao) ? (
                  <Linha icone={ICONE.pasta} rotulo="Grupo">
                    <EscolhaNaArvore
                      rotulo={"Grupo da ação " + (n + 1)}
                      titulo="Grupo da ação"
                      nos={p.cadastros.grupos}
                      valor={x.grupo}
                      vazio="Qualquer grupo"
                      limpar
                      semNos="Nenhum grupo em MER - Grupos de Mercadorias."
                      aoEscolher={(v) => trocar({ grupo: v })}
                    />
                  </Linha>
                ) : null}
                <LinhaBotao
                  perigo
                  texto="Tirar ação"
                  nome={"Tirar ação " + (n + 1)}
                  aoTocar={() => mudar({ acoes: s.acoes.filter((_, i) => i !== n) })}
                />
              </Quadro>
            );
          })}
          <Quadro titulo={s.acoes.length ? "Mais uma ação" : "Ações que contam"}>
            <LinhaBotao
              texto="Adicionar ação"
              aoTocar={() => mudar({ acoes: [...s.acoes, { acao: "", quantidade: 1, grupo: "" }] })}
            />
          </Quadro>
          <Nota>
            Cada vez que o executor faz a ação na tela, conta. Quando todas chegam na quantidade (em cada repetição), a
            atividade conclui sozinha.
          </Nota>
        </>
      ) : (
        <Nota>Ações que contam: escolha a tela do compromisso (Tela e área) para a atividade contar ações.</Nota>
      )}
      <Quadro titulo="Prazo">
        <CampoNumero
          rotulo="Dias depois da data"
          min={0}
          max={365}
          valor={s.prazoDias}
          aoMudar={(v) => mudar({ prazoDias: v })}
        />
        <CampoHora rotulo="Hora do prazo" valor={s.prazoHora} aoMudar={(v) => mudar({ prazoHora: v })} />
      </Quadro>
      <Nota>
        {p.do.data
          ? "Conta a partir da data do compromisso; quando ele repete, o prazo vai junto."
          : "O prazo conta a partir da data do compromisso: dê uma data a ele para o prazo valer."}
      </Nota>
      <Quadro titulo="Fora do expediente">
        <LinhasInteracao
          valor={s}
          vazio={"Como o compromisso (" + R.textoInteracao(R.regraInteracao(p.do)) + ")"}
          aoMudar={mudar}
        />
        <Selecao
          icone={ICONE.relogio}
          rotulo="Hora fora do expediente"
          vazio={"Como o compromisso (" + R.nomeRemuneracao(p.do.horaForaTipo) + ")"}
          opcoes={OPCOES_HORA_FORA}
          valor={s.horaForaTipo}
          aoMudar={(v) => mudar({ horaForaTipo: v })}
        />
      </Quadro>
      <Nota>
        A interação vale para concluir e para o chat desta atividade. A hora é só registro: aparece no Desempenho e não
        vai para a folha.
      </Nota>
      <Quadro titulo="Fornecedor ou prestador">
        <Selecao
          icone={ICONE.pessoa}
          rotulo="Ligado a"
          vazio="Nenhum"
          opcoes={terceiros.map((t) => [t.valor, t.nome + (t.ativo ? "" : " (inativo)")])}
          valor={ligado}
          aoMudar={(v) => {
            const [tipo = "", ...id] = v.split(":");
            mudar({ terceiroTipo: tipo, terceiroId: id.join(":") });
          }}
        />
      </Quadro>
      <Nota>Quem de fora participa desta atividade. Ele não entra no sistema: fica só o vínculo com o cadastro.</Nota>
      {s.subatividades.map((x, n) => {
        const de = " da subatividade " + (n + 1);
        const trocar = (m: Partial<typeof x>) =>
          mudar({ subatividades: s.subatividades.map((y, i) => (i === n ? { ...y, ...m } : y)) });
        return (
          <Quadro key={x.id ?? "nova-" + n} titulo={"Subatividade " + (n + 1) + (x.concluida ? " · feita" : "")}>
            <CampoTexto
              icone={TRACO.lista}
              rotulo="Subatividade"
              exemplo="Ex.: Ligar para a empresa"
              maximo={200}
              valor={x.titulo}
              aoMudar={(v) => trocar({ titulo: v })}
            />
            <Selecao
              icone={ICONE.pessoa}
              rotulo="Executor"
              nome={"Executor" + de}
              vazio="O executor da atividade"
              opcoes={membros.map((id) => [id, a.nomePessoa(id)])}
              valor={x.executorId}
              aoMudar={(v) => trocar({ executorId: v })}
            />
            <CampoNumero
              rotulo="Dias depois da data"
              nome={"Dias depois da data" + de}
              min={0}
              max={365}
              valor={x.prazoDias}
              aoMudar={(v) => trocar({ prazoDias: v })}
            />
            <CampoHora rotulo="Hora" valor={x.prazoHora} aoMudar={(v) => trocar({ prazoHora: v })} />
            <LinhasInteracao valor={x} vazio="Como a atividade" extra={de} aoMudar={trocar} />
            <Selecao
              icone={ICONE.relogio}
              rotulo="Hora fora do expediente"
              nome={"Hora fora do expediente" + de}
              vazio="Como a atividade"
              opcoes={OPCOES_HORA_FORA}
              valor={x.horaForaTipo}
              aoMudar={(v) => trocar({ horaForaTipo: v })}
            />
            <LinhaBotao
              perigo
              texto="Tirar subatividade"
              nome={"Tirar subatividade " + (n + 1)}
              aoTocar={() => mudar({ subatividades: s.subatividades.filter((_, i) => i !== n) })}
            />
          </Quadro>
        );
      })}
      <Quadro titulo={s.subatividades.length ? "Mais uma subatividade" : "Subatividades"}>
        <LinhaBotao
          texto="Adicionar subatividade"
          aoTocar={() => mudar({ subatividades: [...s.subatividades, subatividadeNova()] })}
        />
      </Quadro>
      <Nota>
        Quando todas as subatividades terminam (e as ações chegam na quantidade), a atividade conclui sozinha.
      </Nota>
    </JanelaAcao>
  );
}

/** Perfil que a atividade pede (P-67): os traços, as características deles e quem combina (só a nota: o perfil das pessoas não chega aqui). */
function PerfilPedido(p: {
  s: Atividade;
  membros: string[];
  executor: string;
  nome: (id: string) => string;
  aoMudar: (m: Partial<Atividade>) => void;
}) {
  const [catalogo, setCatalogo] = useState<CaracteristicaPerfilResposta[]>([]);
  const [sugestao, setSugestao] = useState<SugestaoPerfilResposta>([]);
  const [erro, setErro] = useState("");
  useEffect(() => {
    chamarApi<PerfisResposta>("/perfis")
      .then((r) => setCatalogo(r.caracteristicas))
      .catch(() => undefined);
  }, []);
  const { perfilTracos: tracos, perfilCaracteristicas: caracteristicas } = p.s;
  const pedido = JSON.stringify({ tracos, caracteristicaIds: caracteristicas, candidatos: p.membros });
  const vazio = !tracos.length && !caracteristicas.length;
  useEffect(() => {
    let vivo = true;
    setErro("");
    if (vazio) setSugestao([]);
    else
      chamarApi<SugestaoPerfilResposta>("/perfis/sugestao", { metodo: "POST", corpo: JSON.parse(pedido) as unknown })
        .then((r) => vivo && setSugestao(r))
        .catch((e: unknown) => vivo && setErro(mensagemDe(e)));
    return () => {
      vivo = false;
    };
  }, [pedido, vazio]);
  const opcoes = catalogo.filter((c) => tracos.includes(c.traco) && (c.ativa || caracteristicas.includes(c.id)));
  const alternar = (l: string[], id: string) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]);
  return (
    <>
      <Quadro titulo="Perfil que a atividade pede">
        <LinhaPilulas
          icone={TRACO.estrela}
          titulo="Traços"
          rotulo="Traços que a atividade pede"
          opcoes={R.TRACOS_PERFIL.map((t) => ({ id: t.id, texto: t.nome }))}
          marcadas={tracos}
          // Tirar o traço tira as características dele.
          aoTocar={(id) =>
            p.aoMudar({
              perfilTracos: alternar(tracos, id),
              perfilCaracteristicas: tracos.includes(id)
                ? caracteristicas.filter((x) => catalogo.find((c) => c.id === x)?.traco !== id)
                : caracteristicas,
            })
          }
        />
        {opcoes.length ? (
          <LinhaPilulas
            icone={TRACO.estrela}
            titulo="Características"
            rotulo="Características que a atividade pede"
            opcoes={opcoes.map((c) => ({ id: c.id, texto: c.nome, dica: c.descricao || undefined }))}
            marcadas={caracteristicas}
            aoTocar={(id) => p.aoMudar({ perfilCaracteristicas: alternar(caracteristicas, id) })}
          />
        ) : null}
      </Quadro>
      {erro ? <Nota>Sugestão indisponível: {erro}</Nota> : null}
      {sugestao.length && !vazio ? (
        <>
          <Quadro titulo="Quem combina">
            {sugestao.slice(0, 5).map((x) => (
              <Linha key={x.usuarioId} icone={ICONE.pessoa} rotulo={p.nome(x.usuarioId)}>
                <span className="ag-valor">
                  {x.pontos +
                    "%" +
                    (x.deCaracteristicas ? " · " + x.caracteristicas + " de " + x.deCaracteristicas : "")}
                </span>
                {x.usuarioId === p.executor ? (
                  <small>Executor</small>
                ) : (
                  <button
                    type="button"
                    className="ag-pilula"
                    aria-label={"Usar " + p.nome(x.usuarioId) + " como executor"}
                    onClick={() =>
                      p.aoMudar({
                        executorId: x.usuarioId,
                        supervisorIds: p.s.supervisorIds.filter((id) => id !== x.usuarioId),
                      })
                    }
                  >
                    Usar
                  </button>
                )}
              </Linha>
            ))}
          </Quadro>
          <Nota>Nota de 0 a 100: características pedidas que a pessoa tem (60%) e o nível dela nos traços (40%).</Nota>
        </>
      ) : null}
      <Nota>
        {tracos.length && !opcoes.length
          ? "Nenhuma característica cadastrada para estes traços (Configurações › Perfis Comportamentais)."
          : "Escolha os traços e, se quiser, as características: a Agenda mostra quem combina."}
      </Nota>
    </>
  );
}
