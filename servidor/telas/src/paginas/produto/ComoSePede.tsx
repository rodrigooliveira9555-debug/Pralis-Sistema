import {
  AVISO_FICHA_INCOMPLETA,
  avisoDoPrazo,
  ciclosDoPedido,
  comoSePedeSchema,
  conferirQuantidade,
  type FichaTecnica,
  horasDoPedido,
  opcoesDeMinimo,
  PatrimonioDominio,
  rotuloDaSituacao,
  sugestaoDeHorarioLimite,
  textoCiclos,
  type ComoSePede,
  type EstoqueHorario,
  type ModeloPedido,
  type ModoEstoque,
  type OpcoesFicha,
  type UnidadeFicha,
} from "@cicluz/shared";
import { useEffect, useState, type ReactNode } from "react";
import { chamarApi } from "../../api/cliente";
import { EscolhaNaArvore, type NoArvore } from "../../componentes/Arvore";
import { Campo, EscolhaUnica, EscolhaVarias, escreverNumero, Interruptor, lerNumero } from "../../componentes/Campos";
import { TELA_AGENDA_PRODUCAO, TELA_PATRIMONIO } from "../../navegacao";
import { Secao } from "./Partes";

// Ficha do Produto, Bloco B (B3 e B4; plano docs/ficha-produto/estrutura-e-processos.md): o "Como se pede" (como fica pronto, quantidade do
// pedido e modelo de pedido) é uma etapa do cadastro do produto fabricado. São as perguntas que moravam na Etapa 1 da Ficha (documento do
// Rodrigo, seção 8.1, e respostas da P-72/P-76), com as mesmas regras do shared; o servidor confere de novo ao salvar. A Ficha só mostra.

/** P-92: dias da semana do pedido da loja ao estoque (o índice é o dia: 0 = domingo). */
const DIAS_DA_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"] as const;

/** O que a etapa edita (texto dos campos como digitado; lido ao salvar). */
export type RascunhoPedido = {
  // Todos os processos do produto, na ordem da produção (vários; Zé, 11/12/2026). Viram as etapas da Ficha Técnica nova.
  processoIds: string[];
  montagem: boolean;
  equipamentoId: string | null;
  utensilios: Record<string, string>; // utensílios marcados → quanto cabe (texto do campo)
  unidadesUtensilio: Record<string, UnidadeFicha>; // E1.13: un ou kg de cada utensílio marcado
  capacidadeHora: string;
  baseDoEstoque: boolean | null;
  baseProdutoId: string | null;
  unidade: UnidadeFicha;
  utensilioPadraoId: string | null;
  minimo: string; // contínuo e batida: digitado
  multiplo: boolean;
  maximo: string;
  modelo: ModeloPedido | null;
  modoEstoque: ModoEstoque | null;
  pedidoLoja: string; // P-76: de quanto em quanto a loja pede ao estoque (vazio = de 1 em 1)
  diasLoja: number[]; // P-92: dias da semana em que a loja pede ao estoque (0 = domingo … 6 = sábado)
  horarioLoja: string; // P-92: horário em que a loja pede ao estoque
  todoDia: boolean;
  janelaInicio: string;
  janelaFim: string;
  horarioLimite: string;
  // E1.32: estoques de horário marcados → quantidade fixa diária (EH.04) e horário limite (EH.05), como texto do campo.
  estoquesHorario: Record<string, { quantidadePadrao: string; horarioLimite: string }>;
};

export const pedidoVazio = (): RascunhoPedido => ({
  processoIds: [],
  montagem: false,
  equipamentoId: null,
  utensilios: {},
  unidadesUtensilio: {},
  capacidadeHora: "",
  baseDoEstoque: null,
  baseProdutoId: null,
  unidade: "un",
  utensilioPadraoId: null,
  minimo: "",
  multiplo: true,
  maximo: "",
  modelo: null,
  modoEstoque: null,
  pedidoLoja: "",
  diasLoja: [],
  horarioLoja: "",
  todoDia: true,
  janelaInicio: "",
  janelaFim: "",
  horarioLimite: "",
  estoquesHorario: {},
});

export function deComoSePede(f: ComoSePede | null): RascunhoPedido {
  if (!f) return pedidoVazio();
  return {
    processoIds: f.processoIds?.length ? f.processoIds : f.processoId ? [f.processoId] : [],
    montagem: f.montagem,
    equipamentoId: f.equipamentoId,
    utensilios: Object.fromEntries(f.utensilios.map((u) => [u.utensilioId, escreverNumero(u.quantidade)])),
    unidadesUtensilio: Object.fromEntries(f.utensilios.map((u) => [u.utensilioId, u.unidade])),
    capacidadeHora: escreverNumero(f.capacidadeHora),
    baseDoEstoque: f.baseDoEstoque,
    baseProdutoId: f.baseProdutoId,
    unidade: f.unidade,
    utensilioPadraoId: f.utensilioPadraoId,
    minimo: escreverNumero(f.minimo),
    multiplo: f.multiplo,
    maximo: escreverNumero(f.maximo),
    modelo: f.modelo,
    modoEstoque: f.modoEstoque,
    pedidoLoja: escreverNumero(f.pedidoLoja),
    diasLoja: f.diasLoja ?? [],
    horarioLoja: f.horarioLoja ?? "",
    todoDia: !f.janelaInicio,
    janelaInicio: f.janelaInicio ?? "",
    janelaFim: f.janelaFim ?? "",
    horarioLimite: f.horarioLimite ?? "",
    estoquesHorario: Object.fromEntries(
      f.estoquesHorario.map((e) => [
        e.estoqueId,
        { quantidadePadrao: escreverNumero(e.quantidadePadrao), horarioLimite: e.horarioLimite ?? "" },
      ]),
    ),
  };
}

/** Nada respondido ainda: o fabricado novo pode ser salvo sem o Como se pede (B1: vendido antes de ter a ficha). */
export const pedidoEmBranco = (r: RascunhoPedido) =>
  !r.montagem && !r.processoIds.length && !r.equipamentoId && !r.modelo && Object.keys(r.utensilios).length === 0;

const doEquipamento = (r: RascunhoPedido, op: OpcoesFicha | null) =>
  op?.equipamentos.find((e) => e.id === r.equipamentoId) ?? null;

/** Por ciclo, o pedido sai na unidade do utensílio do mínimo (E1.13 por utensílio); contínuo, batida e montado usam a unidade escolhida. */
export function unidadeDoPedido(r: RascunhoPedido, op: OpcoesFicha | null): UnidadeFicha {
  const eq = doEquipamento(r, op);
  if (r.montagem || eq?.modo === "continuo" || eq?.modo === "batida") return r.unidade;
  return (r.utensilioPadraoId && r.unidadesUtensilio[r.utensilioPadraoId]) || "un";
}

/** O rascunho no formato do contrato (o que vai para o servidor e para a validação). */
export function paraComoSePede(
  r: RascunhoPedido,
  papel: "final" | "base",
  op: OpcoesFicha | null,
): Record<string, unknown> {
  const eq = doEquipamento(r, op);
  const continuo = eq?.modo === "continuo";
  // Batida (masseira, fritadeira; P-76): como o contínuo, sem utensílio e com o mínimo digitado, mas sem capacidade por hora.
  const semUtensilio = continuo || eq?.modo === "batida";
  const utensilios =
    r.montagem || semUtensilio
      ? []
      : Object.entries(r.utensilios)
          // Utensílio que saiu do equipamento no Patrimônio (RI04) não vai: a tela avisa para revisar.
          .filter(([utensilioId]) => !eq || eq.utensilios.some((u) => u.id === utensilioId))
          .map(([utensilioId, q]) => ({
            utensilioId,
            quantidade: lerNumero(q) ?? 0,
            unidade: r.unidadesUtensilio[utensilioId] ?? "un",
          }));
  const padrao = utensilios.find((u) => u.utensilioId === r.utensilioPadraoId);
  const final = papel === "final";
  return {
    papel,
    // O processo do equipamento principal o servidor tira da lista (o primeiro que o equipamento faz).
    processoIds: r.processoIds,
    processoId: null,
    montagem: r.montagem,
    equipamentoId: r.montagem ? null : r.equipamentoId,
    utensilios,
    capacidadeHora: continuo ? lerNumero(r.capacidadeHora) : null,
    baseDoEstoque: r.montagem ? r.baseDoEstoque : null,
    baseProdutoId: r.montagem && r.baseDoEstoque === false ? r.baseProdutoId : null,
    unidade: unidadeDoPedido(r, op),
    minimo: r.montagem ? null : semUtensilio ? lerNumero(r.minimo) : padrao ? padrao.quantidade : null,
    utensilioPadraoId: r.montagem || semUtensilio ? null : r.utensilioPadraoId,
    multiplo: r.multiplo,
    maximo: lerNumero(r.maximo),
    modelo: final ? r.modelo : r.modelo === "estoque" || r.modelo === "direto" ? r.modelo : null,
    modoEstoque: r.modelo === "estoque" ? r.modoEstoque : null,
    pedidoLoja: final && r.modelo === "estoque" ? lerNumero(r.pedidoLoja) : null,
    diasLoja: final && r.modelo === "estoque" ? [...r.diasLoja].sort((a, b) => a - b) : [],
    horarioLoja: final && r.modelo === "estoque" && r.diasLoja.length ? r.horarioLoja || null : null,
    janelaInicio: final && r.modelo === "direto" && !r.todoDia ? r.janelaInicio || null : null,
    janelaFim: final && r.modelo === "direto" && !r.todoDia ? r.janelaFim || null : null,
    horarioLimite: final && r.modelo === "direto" ? r.horarioLimite || null : null,
    estoquesHorario:
      final && r.modelo === "estoque_horario"
        ? Object.entries(r.estoquesHorario).map(([estoqueId, e]) => ({
            estoqueId,
            quantidadePadrao: lerNumero(e.quantidadePadrao),
            horarioLimite: e.horarioLimite || null,
          }))
        : [],
  };
}

/** Avisos por campo do Como se pede (as mesmas regras do servidor), mais o utensílio marcado sem quantidade. */
export function errosDoPedido(
  r: RascunhoPedido,
  papel: "final" | "base",
  op: OpcoesFicha | null,
): Record<string, string> {
  const erros: Record<string, string> = {};
  const v = comoSePedeSchema.safeParse(paraComoSePede(r, papel, op));
  if (!v.success)
    for (const i of v.error.issues) {
      const k = String(i.path[0] ?? "processoIds");
      if (!erros[k]) erros[k] = i.message;
    }
  const eq = doEquipamento(r, op);
  for (const [id, q] of Object.entries(r.utensilios))
    if (!r.montagem && (!eq || eq.utensilios.some((u) => u.id === id)) && !((lerNumero(q) ?? 0) > 0))
      erros["utensilios"] = "Informe quanto cabe em cada utensílio marcado";
  return erros;
}

/** A etapa "Como se pede" do fabricado no cadastro de produtos. */
export function EtapaComoSePede(props: {
  op: OpcoesFicha | null;
  /** O produto já gravado (o horário limite sai do tempo da ficha técnica dele, RN10); null no produto novo. */
  produtoId?: string | null;
  papel: "final" | "base" | null;
  r: RascunhoPedido;
  mudar: (patch: Partial<RascunhoPedido>) => void;
  estoques: EstoqueHorario[];
  aoCriarEstoque: (e: EstoqueHorario) => void;
  setores: NoArvore[];
  setorResponsavelId: string;
  estoqueMin: string;
  estoqueMax: string;
  prazoFicha: string;
  situacaoFicha: string | null;
  mudarProduto: (patch: {
    setorResponsavelId?: string;
    estoqueMin?: string;
    estoqueMax?: string;
    prazoFicha?: string;
  }) => void;
  aviso: (campo: string) => string | undefined;
  /** O produto já tem o Como se pede gravado (então ele não pode ficar em branco). */
  temRegra: boolean;
  /** Bloco D: o estoque da base em cascata (só no produto base). */
  cascata?: ReactNode;
}) {
  const { op, papel, r, mudar, aviso } = props;
  if (!papel) {
    return (
      <Secao titulo="Como se pede">
        <p className="texto-suave">
          Diga antes, no Cadastro básico, para que é o produto (Venda / final ou Transformação / base).
        </p>
      </Secao>
    );
  }
  if (!op) {
    return (
      <Secao titulo="Como se pede">
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os processos e os equipamentos do Patrimônio. Feche e abra de novo.
        </p>
      </Secao>
    );
  }
  const final = papel === "final";
  const eq = doEquipamento(r, op);
  const continuo = eq?.modo === "continuo";
  const batida = eq?.modo === "batida";
  const semUtensilio = continuo || batida;
  const utensiliosMarcados = eq ? eq.utensilios.filter((u) => r.utensilios[u.id] != null) : [];
  const unidadeDe = (id: string): UnidadeFicha => r.unidadesUtensilio[id] ?? "un";
  // Cada opção de mínimo na unidade do próprio utensílio (ex.: "1 ASSADEIRA = 30 un", "1 CUBA = 25 kg").
  const opcoesMinimo = utensiliosMarcados.flatMap((u) =>
    opcoesDeMinimo(
      [{ utensilioId: u.id, nome: u.nome, quantidade: lerNumero(r.utensilios[u.id] ?? "") ?? 0 }],
      unidadeDe(u.id),
    ),
  );
  const unidadePedido = unidadeDoPedido(r, op);
  const padrao = utensiliosMarcados.find((u) => u.id === r.utensilioPadraoId);
  const qPadrao = padrao ? lerNumero(r.utensilios[padrao.id] ?? "") : null;
  const maximo = lerNumero(r.maximo);
  const minimoAtual = r.montagem ? null : semUtensilio ? lerNumero(r.minimo) : qPadrao;
  const ciclosMax =
    maximo && qPadrao && padrao?.porCiclo ? textoCiclos(ciclosDoPedido(maximo, qPadrao, padrao.porCiclo)) : "";
  const horasMax = maximo && continuo ? horasDoPedido(maximo, lerNumero(r.capacidadeHora) ?? 0) : null;
  // Batida: só informa quantas batidas o máximo dá (a massa sai exata, somada das fichas; P-76).
  const batidasMax = maximo && batida && eq?.porBatida ? Math.ceil(maximo / eq.porBatida.maximo - 1e-9) : null;
  const avisoMaximo =
    maximo != null ? conferirQuantidade(maximo, { minimo: minimoAtual, multiplo: r.multiplo, maximo: null }) : "";
  const equipamentosDoProcesso = op.equipamentos.filter((e) => e.processoIds.some((p) => r.processoIds.includes(p)));
  // O catálogo na ordem da produção (pré-pesar, misturar … armazenar), e não em ordem alfabética.
  const catalogo = PatrimonioDominio.ordenarProcessos(op.tiposProcesso);
  const naOrdem = (ids: string[]) => catalogo.map((t) => t.id).filter((id) => ids.includes(id));
  // P-92: só o equipamento chave (Patrimônio › entra na matriz da ficha técnica) é opção de principal.
  const naoChave = equipamentosDoProcesso.filter((e) => e.chave === false);
  const prontos = equipamentosDoProcesso.filter((e) => e.chave !== false && !e.faltas.length);
  const pendentes = equipamentosDoProcesso.filter((e) => e.chave !== false && e.faltas.length);
  const base = op.bases.find((b) => b.id === r.baseProdutoId);
  // RI04: o que o Como se pede usa e não está mais no Patrimônio (inativado, ficou pendente ou o utensílio saiu do equipamento).
  const revisar: string[] = [];
  if (r.processoIds.some((p) => !op.tiposProcesso.some((t) => t.id === p)))
    revisar.push("um dos processos escolhidos foi inativado");
  if (!r.montagem && r.equipamentoId && !eq) revisar.push("o equipamento escolhido foi inativado ou excluído");
  if (eq?.faltas.length) revisar.push(`o equipamento ${eq.nome} ficou pendente (falta ${eq.faltas.join(", ")})`);
  const sairam = eq ? Object.keys(r.utensilios).filter((id) => !eq.utensilios.some((u) => u.id === id)).length : 0;
  if (sairam)
    revisar.push(sairam === 1 ? "um utensílio saiu do equipamento" : `${sairam} utensílios saíram do equipamento`);
  const prazo = avisoDoPrazo(props.prazoFicha || null, props.situacaoFicha, hojeIso());

  return (
    <>
      {!props.temRegra && pedidoEmBranco(r) ? (
        <p className="aviso" role="note">
          Pode deixar para depois: sem o Como se pede o produto já pode ser vendido, mas não pode ser pedido à produção.
        </p>
      ) : null}
      {revisar.length ? (
        <p className="aviso aviso-erro" role="alert">
          O Patrimônio mudou depois que o Como se pede foi salvo: {revisar.join("; ")}. Revise abaixo.
        </p>
      ) : null}

      <Secao titulo="Como se produz">
        {op.tiposProcesso.length === 0 ? (
          <p className="aviso" role="alert">
            Nenhum tipo de processo cadastrado.{" "}
            <a className="link" href={`/novo/tipos-processo?volta=${encodeURIComponent(aqui())}`}>
              Cadastrar tipos de processo
            </a>
          </p>
        ) : null}
        <EscolhaVarias
          rotulo="Como este produto fica pronto? Marque todos os processos por que ele passa."
          marcados={r.processoIds}
          aviso={aviso("processoIds")}
          aoMudar={(v) => {
            const processoIds = naOrdem(v);
            // O equipamento escolhido continua só se ainda fizer algum dos processos marcados.
            const segue = eq && eq.processoIds.some((p) => processoIds.includes(p));
            mudar(
              segue ? { processoIds } : { processoIds, equipamentoId: null, utensilios: {}, utensilioPadraoId: null },
            );
          }}
          opcoes={catalogo.map((t) => ({ valor: t.id, titulo: t.nome }))}
        />
        {r.processoIds.length ? (
          <p className="texto-suave">
            Na ordem: {r.processoIds.map((p) => catalogo.find((t) => t.id === p)?.nome ?? p).join(" → ")}. A ficha
            técnica começa com uma etapa para cada um.
          </p>
        ) : null}
        <Interruptor
          rotulo="Só montagem? (sem equipamento: junta bases já prontas, ex.: torta confeitada)"
          ligado={r.montagem}
          aoMudar={(v) =>
            mudar(
              v
                ? { montagem: true, equipamentoId: null, utensilios: {}, utensilioPadraoId: null }
                : { montagem: false, baseDoEstoque: null, baseProdutoId: null },
            )
          }
        />

        {!r.montagem && r.processoIds.length ? (
          prontos.length === 0 ? (
            <p className="aviso aviso-erro" role="alert">
              {naoChave.length && !pendentes.length
                ? `Nenhum equipamento chave para estes processos (${naoChave.map((e) => e.nome).join(", ")} não entram na matriz da ficha técnica). Marque Sim no Patrimônio`
                : "Cadastre o equipamento no Patrimônio"}
              {pendentes.length
                ? ` (pendente: ${pendentes.map((e) => `${e.nome} — falta ${e.faltas.join(", ")}`).join("; ")})`
                : ""}
              .{" "}
              <a className="link" href={TELA_PATRIMONIO}>
                Abrir o Patrimônio
              </a>{" "}
              (salve o produto antes, para não perder o que digitou).
            </p>
          ) : (
            <>
              <EscolhaUnica
                rotulo="Qual é o equipamento principal?"
                valor={r.equipamentoId}
                aviso={aviso("equipamentoId")}
                aoEscolher={(v) => mudar({ equipamentoId: v, utensilios: {}, utensilioPadraoId: null })}
                opcoes={prontos.map((e) => ({
                  valor: e.id,
                  titulo: e.nome,
                  detalhe:
                    e.modo === "continuo"
                      ? "Contínuo (produz por hora)"
                      : e.modo === "batida"
                        ? `Por batida, sem utensílio${e.porBatida ? ` (até ${escreverNumero(e.porBatida.maximo)} ${e.porBatida.unidade.toLowerCase()} por batida)` : ""}`
                        : `${e.utensilios.length} utensílio(s)`,
                }))}
              />
              <p className="texto-suave">
                Só um: o principal define o mínimo, o máximo e os ciclos (a referência do pedido). Os outros
                equipamentos entram na ficha técnica, em cada etapa do processo.
              </p>
              {naoChave.length ? (
                <p className="texto-suave">
                  Não são equipamento chave (no Patrimônio, não entram na matriz da ficha técnica):{" "}
                  {naoChave.map((e) => e.nome).join(", ")}.
                </p>
              ) : null}
              {pendentes.length ? (
                <p className="texto-suave">
                  Pendentes no Patrimônio (não aparecem aqui):{" "}
                  {pendentes.map((e) => `${e.nome} — falta ${e.faltas.join(", ")}`).join("; ")}.
                </p>
              ) : null}
            </>
          )
        ) : null}

        {eq && !semUtensilio ? (
          <div className="escolha" role="group" aria-labelledby="pedido-utensilios-rotulo">
            <span id="pedido-utensilios-rotulo" className="rotulo">
              Quais utensílios este produto usa no {eq.nome}? E quanto cabe em cada um?
            </span>
            {eq.utensilios.length === 0 ? (
              <p className="aviso" role="alert">
                Este equipamento não tem utensílios no Patrimônio.
              </p>
            ) : null}
            {eq.utensilios.map((u) => {
              const marcado = r.utensilios[u.id] != null;
              return (
                <div key={u.id} className="linha-utensilio">
                  <label className="marcar">
                    <input
                      type="checkbox"
                      checked={marcado}
                      onChange={() => {
                        const prox = { ...r.utensilios };
                        if (marcado) delete prox[u.id];
                        else prox[u.id] = "";
                        mudar({
                          utensilios: prox,
                          utensilioPadraoId: marcado && r.utensilioPadraoId === u.id ? null : r.utensilioPadraoId,
                        });
                      }}
                    />
                    <span>
                      {u.nome}
                      {u.porCiclo ? ` · ${escreverNumero(u.porCiclo)} por ciclo` : ""}
                    </span>
                  </label>
                  {marcado ? (
                    <div className="campo-linha">
                      <Campo rotulo={`Quanto cabe em 1 ${u.nome} (${unidadeDe(u.id)})`}>
                        {(p) => (
                          <input
                            {...p}
                            inputMode="decimal"
                            value={r.utensilios[u.id] ?? ""}
                            placeholder="Ex.: 30"
                            onChange={(e) => mudar({ utensilios: { ...r.utensilios, [u.id]: e.target.value } })}
                          />
                        )}
                      </Campo>
                      <Campo rotulo={`Em quê? (${u.nome})`}>
                        {(p) => (
                          <select
                            {...p}
                            value={unidadeDe(u.id)}
                            onChange={(e) =>
                              mudar({
                                unidadesUtensilio: {
                                  ...r.unidadesUtensilio,
                                  [u.id]: e.target.value === "kg" ? "kg" : "un",
                                },
                              })
                            }
                          >
                            <option value="un">Unidade</option>
                            <option value="kg">Quilo</option>
                          </select>
                        )}
                      </Campo>
                    </div>
                  ) : null}
                </div>
              );
            })}
            {aviso("utensilios") ? (
              <small className="campo-aviso" role="alert">
                {aviso("utensilios")}
              </small>
            ) : null}
          </div>
        ) : null}

        {eq && semUtensilio ? (
          <EscolhaUnica
            rotulo="Unidade"
            valor={r.unidade}
            aoEscolher={(v) => mudar({ unidade: v })}
            opcoes={[
              { valor: "un", titulo: "Unidade" },
              { valor: "kg", titulo: "Quilo" },
            ]}
          />
        ) : null}
        {eq && batida ? (
          <p className="texto-suave">
            {eq.nome} não usa utensílio
            {eq.porBatida
              ? `: cabe até ${escreverNumero(eq.porBatida.maximo)} ${eq.porBatida.unidade.toLowerCase()} por batida`
              : ""}
            . Informe o pedido mínimo abaixo.
          </p>
        ) : null}
        {eq && continuo ? (
          <Campo rotulo={`Capacidade por hora (${r.unidade})`} aviso={aviso("capacidadeHora")}>
            {(p) => (
              <input
                {...p}
                inputMode="decimal"
                value={r.capacidadeHora}
                onChange={(e) => mudar({ capacidadeHora: e.target.value })}
              />
            )}
          </Campo>
        ) : null}

        {r.montagem ? (
          <>
            <EscolhaUnica
              rotulo="A base que usa equipamento vem de onde?"
              valor={r.baseDoEstoque == null ? null : r.baseDoEstoque ? "estoque" : "hora"}
              aviso={aviso("baseDoEstoque")}
              aoEscolher={(v) =>
                mudar({ baseDoEstoque: v === "estoque", baseProdutoId: v === "estoque" ? null : r.baseProdutoId })
              }
              opcoes={[
                { valor: "estoque", titulo: "Do estoque", detalhe: "O produto é pedido de 1 em 1" },
                {
                  valor: "hora",
                  titulo: "Feita na hora",
                  detalhe: "O pedido segue o ciclo da base (ex.: 5 massas na assadeira)",
                },
              ]}
            />
            {r.baseDoEstoque === false ? (
              op.bases.length === 0 ? (
                <p className="aviso" role="alert">
                  Nenhum produto base com o Como se pede ainda. Faça primeiro o da base.
                </p>
              ) : (
                <EscolhaUnica
                  rotulo="Qual base é feita na hora?"
                  valor={r.baseProdutoId}
                  aviso={aviso("baseProdutoId")}
                  aoEscolher={(v) => mudar({ baseProdutoId: v })}
                  opcoes={op.bases.map((b) => ({
                    valor: b.id,
                    titulo: b.nome,
                    detalhe: b.minimo
                      ? `Mínimo ${escreverNumero(b.minimo)} ${b.unidade}${b.multiplo ? ", em múltiplos" : ""}`
                      : "Sem mínimo",
                  }))}
                />
              )
            ) : null}
          </>
        ) : null}
      </Secao>

      <Secao titulo="Quantidade do pedido">
        {r.montagem ? (
          <p className="texto-suave">
            {r.baseDoEstoque
              ? "Base do estoque: o pedido sai de 1 em 1."
              : base
                ? `Herda da base ${base.nome}: mínimo ${escreverNumero(base.minimo)} ${base.unidade}${base.multiplo ? ", em múltiplos" : ""}.`
                : "Escolha a base acima, em Como se produz."}
          </p>
        ) : semUtensilio ? (
          <Campo rotulo={`Qual é o pedido mínimo? (${r.unidade})`} aviso={aviso("minimo")}>
            {(p) => (
              <input {...p} inputMode="decimal" value={r.minimo} onChange={(e) => mudar({ minimo: e.target.value })} />
            )}
          </Campo>
        ) : (
          <EscolhaUnica
            rotulo="Qual é o pedido mínimo?"
            valor={r.utensilioPadraoId}
            aviso={aviso("minimo") || aviso("utensilioPadraoId")}
            aoEscolher={(v) => mudar({ utensilioPadraoId: v })}
            opcoes={opcoesMinimo.map((o) => ({ valor: o.utensilioId, titulo: o.rotulo }))}
          />
        )}
        {!r.montagem ? (
          <Interruptor
            rotulo="O pedido sai em múltiplos do mínimo?"
            ligado={r.multiplo}
            aoMudar={(v) => mudar({ multiplo: v })}
          />
        ) : null}
        <Campo
          rotulo={`Qual é o pedido máximo? (${unidadePedido})`}
          aviso={aviso("maximo") || avisoMaximo || undefined}
          dica={
            ciclosMax
              ? `${ciclosMax} É só referência: a produção junta produtos na mesma fornada.`
              : horasMax
                ? `Isso equivale a ${escreverNumero(Math.round(horasMax * 100) / 100)} hora(s) no equipamento.`
                : batidasMax
                  ? `Isso dá ${batidasMax} batida(s) no ${eq?.nome}. É só referência: a massa sai exata, somada das fichas.`
                  : "Pode passar de um ciclo."
          }
        >
          {(p) => (
            <input {...p} inputMode="decimal" value={r.maximo} onChange={(e) => mudar({ maximo: e.target.value })} />
          )}
        </Campo>
      </Secao>

      {final ? (
        <Secao titulo="Modelo de pedido">
          <Campo
            rotulo="Qual setor responde pelo pedido?"
            dica="No semiautomático, o responsável deste setor dá o aval; no manual, é quem pede."
            aviso={aviso("setorResponsavelId")}
          >
            {() => (
              <EscolhaNaArvore
                rotulo="Setor responsável"
                titulo="Setor que responde pelo pedido"
                nos={props.setores}
                valor={props.setorResponsavelId}
                vazio="Sem setor"
                limpar
                aoEscolher={(v) => props.mudarProduto({ setorResponsavelId: v })}
              />
            )}
          </Campo>
          <EscolhaUnica
            rotulo="Como a loja recebe este produto?"
            valor={r.modelo}
            aviso={aviso("modelo")}
            aoEscolher={(v) => mudar({ modelo: v, modoEstoque: v === "estoque" ? r.modoEstoque : null })}
            opcoes={[
              { valor: "estoque", titulo: "Pede ao estoque", detalhe: "O estoque repõe quando baixa do mínimo" },
              { valor: "direto", titulo: "Pede direto à produção", detalhe: "A produção abastece a loja" },
              {
                valor: "estoque_horario",
                titulo: "Estoque por horário",
                detalhe: "A loja puxa aos poucos de um estoque com janela (ex.: Pães 1, 6h–9h)",
              },
            ]}
          />
          {r.modelo === "estoque" ? (
            <>
              {/* P-92 (chamada de 11/12/2026): dois blocos de preenchimento. 1º como o estoque pede à produção; 2º como a loja pede ao estoque. */}
              <Secao titulo="Como o estoque pede à produção">
                <p className="texto-suave">
                  {minimoAtual
                    ? `De ${escreverNumero(minimoAtual)} em ${escreverNumero(minimoAtual)} ${unidadePedido}: o pedido mínimo${r.multiplo ? " e os múltiplos" : ""}, em Quantidade do pedido.`
                    : "Pelo pedido mínimo, em Quantidade do pedido."}
                </p>
                <EscolhaUnica
                  rotulo="Como sai o pedido ao estoque?"
                  valor={r.modoEstoque}
                  aviso={aviso("modoEstoque")}
                  aoEscolher={(v) => mudar({ modoEstoque: v })}
                  opcoes={[
                    { valor: "automatico", titulo: "Automático", detalhe: "Abaixo do mínimo, a ordem sai sozinha" },
                    {
                      valor: "semiautomatico",
                      titulo: "Semiautomático",
                      detalhe: "A ordem é gerada e espera o aval do responsável do setor",
                    },
                    { valor: "manual", titulo: "Manual", detalhe: "Alguém pede" },
                  ]}
                />
                <div className="campo-linha">
                  <Campo rotulo={`Estoque mínimo (${unidadePedido})`} aviso={aviso("estoqueMin")}>
                    {(p) => (
                      <input
                        {...p}
                        inputMode="decimal"
                        value={props.estoqueMin}
                        onChange={(e) => props.mudarProduto({ estoqueMin: e.target.value })}
                      />
                    )}
                  </Campo>
                  <Campo rotulo={`Estoque máximo (${unidadePedido})`} aviso={aviso("estoqueMax")}>
                    {(p) => (
                      <input
                        {...p}
                        inputMode="decimal"
                        value={props.estoqueMax}
                        onChange={(e) => props.mudarProduto({ estoqueMax: e.target.value })}
                      />
                    )}
                  </Campo>
                </div>
              </Secao>
              <Secao titulo="Como a loja pede ao estoque">
                <Campo
                  rotulo={`De quanto em quanto a loja pede ao estoque? (${unidadePedido})`}
                  aviso={aviso("pedidoLoja")}
                  dica="Vazio: de 1 em 1."
                >
                  {(p) => (
                    <input
                      {...p}
                      inputMode="decimal"
                      placeholder="1"
                      value={r.pedidoLoja}
                      onChange={(e) => mudar({ pedidoLoja: e.target.value })}
                    />
                  )}
                </Campo>
                <EscolhaVarias
                  rotulo="Em que dias a loja pede? (até 7)"
                  marcados={r.diasLoja.map(String)}
                  aviso={aviso("diasLoja")}
                  aoMudar={(v) => mudar({ diasLoja: v.map(Number).sort((a, b) => a - b) })}
                  opcoes={DIAS_DA_SEMANA.map((d, i) => ({ valor: String(i), titulo: d }))}
                />
                <CampoHora
                  rotulo="Horário do pedido da loja"
                  valor={r.horarioLoja}
                  aviso={aviso("horarioLoja")}
                  dica="Vazio: sem horário combinado."
                  aoMudar={(v) => mudar({ horarioLoja: v })}
                />
              </Secao>
            </>
          ) : null}
          {r.modelo === "estoque_horario" ? (
            <EstoquesDeHorario
              r={r}
              mudar={mudar}
              estoques={props.estoques}
              aoCriar={props.aoCriarEstoque}
              aviso={aviso("estoquesHorario")}
              produtoId={props.produtoId ?? null}
              quantidadeSemPadrao={maximo ?? minimoAtual}
              unidade={unidadePedido}
            />
          ) : null}
          {r.modelo === "direto" ? (
            <>
              <p className="texto-suave">
                O pedido que se repete (todo dia, toda semana) é agendado em{" "}
                <a className="link" href={TELA_AGENDA_PRODUCAO}>
                  MER - Agenda de Produção
                </a>
                : na hora marcada ele vira pedido e tarefa na Agenda de quem pede.
              </p>
              <Interruptor
                rotulo="Atende da abertura ao fechamento da loja?"
                ligado={r.todoDia}
                aoMudar={(v) => mudar({ todoDia: v })}
              />
              {!r.todoDia ? (
                <div className="campo-linha">
                  <CampoHora
                    rotulo="Janela: início"
                    valor={r.janelaInicio}
                    aviso={aviso("janelaInicio")}
                    aoMudar={(v) => mudar({ janelaInicio: v })}
                  />
                  <CampoHora
                    rotulo="Janela: fim"
                    valor={r.janelaFim}
                    aviso={aviso("janelaFim")}
                    aoMudar={(v) => mudar({ janelaFim: v })}
                  />
                </div>
              ) : null}
              <CampoHora
                rotulo="Horário limite do pedido"
                valor={r.horarioLimite}
                aviso={aviso("horarioLimite")}
                aoMudar={(v) => mudar({ horarioLimite: v })}
              />
              <SugestaoDeHorario
                produtoId={props.produtoId ?? null}
                janelaFim={r.todoDia ? "" : r.janelaFim}
                quantidades={[minimoAtual, maximo]}
                unidade={unidadePedido}
                atual={r.horarioLimite}
                aoUsar={(h) => mudar({ horarioLimite: h })}
              />
            </>
          ) : null}
        </Secao>
      ) : (
        <>
          <p className="texto-suave">O produto base não é pedido pela loja.</p>
          <EscolhaUnica
            rotulo="Esta base trabalha com estoque ou é produzida direto?"
            valor={r.modelo === "estoque" || r.modelo === "direto" ? r.modelo : null}
            aviso={aviso("modelo")}
            aoEscolher={(v) => mudar({ modelo: v, modoEstoque: v === "estoque" ? r.modoEstoque : null })}
            opcoes={[
              {
                valor: "estoque",
                titulo: "Trabalha com estoque",
                detalhe: "A produção repõe quando baixa do mínimo (ou pela cascata, ex.: congelado → resfriado)",
              },
              {
                valor: "direto",
                titulo: "Produzida direto",
                detalhe: "Sai junto do pedido dos produtos que a usam, na quantidade que eles pedem",
              },
            ]}
          />
          {r.modelo === "estoque" ? (
            <EscolhaUnica
              rotulo="Como sai a reposição?"
              valor={r.modoEstoque}
              aviso={aviso("modoEstoque")}
              aoEscolher={(v) => mudar({ modoEstoque: v })}
              opcoes={[
                { valor: "automatico", titulo: "Automático", detalhe: "Abaixo do mínimo, a ordem sai sozinha" },
                { valor: "semiautomatico", titulo: "Semiautomático", detalhe: "A ordem é gerada e espera o aval" },
                { valor: "manual", titulo: "Manual", detalhe: "Ninguém pede sozinho: a pessoa pede à produção" },
              ]}
            />
          ) : null}
          {r.modelo === "direto" ? (
            <p className="texto-suave">
              A base produzida direto não usa estoque em cascata (se tiver, tire a cascata abaixo).
            </p>
          ) : null}
          {props.cascata}
        </>
      )}

      <Secao titulo="Ficha do produto">
        <p className="texto-suave">
          {rotuloDaSituacao(props.situacaoFicha)}. A ficha fica completa com o Como se pede e a ficha técnica (processo
          produtivo). Com a ficha incompleta o pedido manual à produção segue, com aviso; a ordem automática espera a
          ficha completa.
        </p>
        <Campo
          rotulo="Prazo para completar a ficha (opcional)"
          dica="Só avisa: passar do prazo não trava nada."
          aviso={aviso("prazoFicha")}
        >
          {(p) => (
            <input
              {...p}
              type="date"
              value={props.prazoFicha}
              onChange={(e) => props.mudarProduto({ prazoFicha: e.target.value })}
            />
          )}
        </Campo>
        {prazo.texto ? (
          <p className={prazo.vencido ? "aviso aviso-erro" : "aviso"} role="status">
            {prazo.texto}
          </p>
        ) : null}
      </Secao>
    </>
  );
}

/** Hoje (AAAA-MM-DD) no fuso do aparelho. */
export const hojeIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const aqui = () => window.location.pathname + window.location.search;

/** Máscara HH:MM enquanto digita (só números; os dois pontos entram sozinhos). */
function hhmm(texto: string): string {
  const d = texto.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? d.slice(0, 2) + ":" + d.slice(2) : d;
}
function CampoHora(p: {
  rotulo: string;
  valor: string;
  aviso?: string | undefined;
  dica?: string;
  aoMudar: (v: string) => void;
}) {
  return (
    <Campo rotulo={p.rotulo} aviso={p.aviso} dica={p.dica}>
      {(a) => (
        <input
          {...a}
          inputMode="numeric"
          placeholder="HH:MM"
          maxLength={5}
          value={p.valor}
          onChange={(e) => p.aoMudar(hhmm(e.target.value))}
        />
      )}
    </Campo>
  );
}

/** Os tempos já pedidos ao servidor nesta tela (produto + quantidades), para os vários campos não repetirem a mesma conta. */
const temposPedidos = new Map<string, Promise<FichaTecnica.TemposDoProduto | null>>();
function temposDaFicha(produtoId: string, quantidades: number[]) {
  const chave = produtoId + "|" + quantidades.join(",");
  let p = temposPedidos.get(chave);
  if (!p) {
    p = chamarApi<FichaTecnica.TemposDoProduto>(
      `/producao/fichas-tecnicas/produto/${encodeURIComponent(produtoId)}/tempos?quantidades=${quantidades.join(",")}`,
    ).catch(() => {
      temposPedidos.delete(chave);
      return null;
    });
    temposPedidos.set(chave, p);
  }
  return p;
}

/**
 * RN10 / E1.34 (horário limite por leitura reversa): fim da janela − tempo de produção da ficha técnica do produto, para cada quantidade.
 * É sugestão: o horário continua no campo, e quem cadastra usa a sugestão com um toque. Sem ficha ou sem tempo, fica o aviso de RN11.
 */
function SugestaoDeHorario(p: {
  produtoId: string | null;
  janelaFim: string;
  quantidades: (number | null | undefined)[];
  unidade: string;
  atual: string;
  aoUsar: (hora: string) => void;
}) {
  const qs = [...new Set(p.quantidades.filter((q): q is number => q != null && q > 0))].sort((a, b) => a - b);
  const chave = qs.join(",");
  const [tempos, setTempos] = useState<{ chave: string; t: FichaTecnica.TemposDoProduto | null } | null>(null);
  useEffect(() => {
    if (!p.produtoId || !chave) return;
    let vivo = true;
    void temposDaFicha(p.produtoId, chave.split(",").map(Number)).then((t) => {
      if (vivo) setTempos({ chave: p.produtoId + "|" + chave, t });
    });
    return () => {
      vivo = false;
    };
  }, [p.produtoId, chave]);
  const t = tempos && tempos.chave === p.produtoId + "|" + chave ? tempos.t : null;
  const sugestoes = t
    ? t.tempos
        .map((x) => sugestaoDeHorarioLimite(p.janelaFim, x.producaoMin, x.quantidade, p.unidade))
        .filter((x): x is { hora: string; texto: string } => x != null)
    : [];
  if (!sugestoes.length) {
    const motivo = !p.janelaFim
      ? "Com a janela de entrega preenchida, o horário limite sai do tempo da ficha técnica."
      : !p.produtoId || !chave
        ? "Com o produto salvo e o pedido mínimo ou máximo preenchido, o horário limite sai do tempo da ficha técnica."
        : t && !t.fichaId
          ? "Este produto ainda não tem ficha técnica: o horário limite é digitado."
          : t
            ? "A ficha técnica deste produto ainda não tem os tempos das etapas: o horário limite é digitado."
            : "";
    return motivo ? (
      <p className="texto-suave">
        {AVISO_FICHA_INCOMPLETA}. {motivo}
      </p>
    ) : null;
  }
  return (
    <div role="group" aria-label="Horário limite pela ficha técnica">
      {sugestoes.map((s) => (
        <p key={s.texto} className="texto-suave">
          {s.texto}{" "}
          {s.hora === p.atual ? (
            <span>(é o horário do campo)</span>
          ) : (
            <button type="button" className="link" onClick={() => p.aoUsar(s.hora)}>
              Usar {s.hora}
            </button>
          )}
        </p>
      ))}
    </div>
  );
}

/** E1.32: os estoques de horário que atendem o produto, com a quantidade fixa diária e o horário limite; o "+" cria um ali mesmo. */
function EstoquesDeHorario(p: {
  r: RascunhoPedido;
  mudar: (patch: Partial<RascunhoPedido>) => void;
  estoques: EstoqueHorario[];
  aoCriar: (e: EstoqueHorario) => void;
  aviso: string | undefined;
  produtoId: string | null;
  /** Sem a quantidade fixa diária, o horário limite é calculado pelo pedido máximo (ou, sem ele, pelo mínimo). */
  quantidadeSemPadrao: number | null;
  unidade: string;
}) {
  const { r, mudar } = p;
  const visiveis = p.estoques.filter((e) => e.ativo || r.estoquesHorario[e.id]);
  const trocar = (id: string, v: { quantidadePadrao: string; horarioLimite: string } | null) => {
    const lista = { ...r.estoquesHorario };
    if (v) lista[id] = v;
    else delete lista[id];
    mudar({ estoquesHorario: lista });
  };
  return (
    <div className="campo" role="group" aria-labelledby="rotulo-estoques-horario">
      <span id="rotulo-estoques-horario" className="rotulo">
        Quais estoques de horário atendem este produto?
      </span>
      {visiveis.length ? (
        visiveis.map((e) => {
          const marcado = r.estoquesHorario[e.id];
          return (
            <div key={e.id} className="linha-utensilio">
              <label className="marcar">
                <input
                  type="checkbox"
                  checked={Boolean(marcado)}
                  onChange={(ev) =>
                    trocar(e.id, ev.target.checked ? { quantidadePadrao: "", horarioLimite: "" } : null)
                  }
                />
                <span>
                  {e.nome} · {e.janelaInicio}–{e.janelaFim} ·{" "}
                  {e.forma === "automatico" ? "automático (pedido fixo diário)" : "manual (o gerente pede)"}
                </span>
              </label>
              {marcado ? (
                <div className="campo-linha">
                  <Campo
                    rotulo={`Quantidade fixa diária em ${e.nome}`}
                    dica={
                      e.forma === "automatico"
                        ? "Obrigatória no estoque automático (pedido fixo diário). Respeita o mínimo e os múltiplos."
                        : "Opcional no estoque manual."
                    }
                  >
                    {(a) => (
                      <input
                        {...a}
                        inputMode="decimal"
                        value={marcado.quantidadePadrao}
                        onChange={(ev) => trocar(e.id, { ...marcado, quantidadePadrao: ev.target.value })}
                      />
                    )}
                  </Campo>
                  <Campo rotulo={`Horário limite do pedido em ${e.nome}`}>
                    {(a) => (
                      <input
                        {...a}
                        type="time"
                        value={marcado.horarioLimite}
                        onChange={(ev) => trocar(e.id, { ...marcado, horarioLimite: ev.target.value })}
                      />
                    )}
                  </Campo>
                </div>
              ) : null}
              {marcado ? (
                <SugestaoDeHorario
                  produtoId={p.produtoId}
                  janelaFim={e.janelaFim}
                  quantidades={[lerNumero(marcado.quantidadePadrao) ?? p.quantidadeSemPadrao]}
                  unidade={p.unidade}
                  atual={marcado.horarioLimite}
                  aoUsar={(h) => trocar(e.id, { ...marcado, horarioLimite: h })}
                />
              ) : null}
            </div>
          );
        })
      ) : (
        <p className="texto-suave">Nenhum estoque de horário cadastrado ainda.</p>
      )}
      <NovoHorario
        aoCriar={(e) => {
          p.aoCriar(e);
          trocar(e.id, { quantidadePadrao: "", horarioLimite: "" });
        }}
      />
      {p.aviso ? (
        <small className="campo-aviso" role="alert">
          {p.aviso}
        </small>
      ) : null}
    </div>
  );
}

/**
 * Call com o Rodrigo (04/12/2026): no estoque por horário, os horários são cadastrados ali mesmo, com um "+". Grava no mesmo cadastro
 * de MER - Estoques de Horário (a mesma rota) e já marca o horário novo para este produto.
 */
function NovoHorario({ aoCriar }: { aoCriar: (e: EstoqueHorario) => void }) {
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("");
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [forma, setForma] = useState<"manual" | "automatico">("manual");
  const [sobra, setSobra] = useState<"proximo" | "reaproveitamento" | "perda">("proximo");
  const [erro, setErro] = useState("");
  const [gravando, setGravando] = useState(false);
  if (!aberto)
    return (
      <button type="button" className="botao" onClick={() => setAberto(true)}>
        + Novo horário
      </button>
    );
  async function criar() {
    setErro("");
    setGravando(true);
    try {
      const e = await chamarApi<EstoqueHorario>("/estoques-horario", {
        metodo: "POST",
        corpo: { nome: nome.trim(), janelaInicio: inicio, janelaFim: fim, forma, regraSobra: sobra, ativo: true },
      });
      aoCriar(e);
      setAberto(false);
      setNome("");
      setInicio("");
      setFim("");
    } catch (x) {
      setErro(x instanceof Error ? x.message : "Não foi possível criar o horário.");
    } finally {
      setGravando(false);
    }
  }
  return (
    <div className="bloco" role="group" aria-label="Novo horário">
      <Campo rotulo="Nome do estoque" dica='Ex.: "Pães 6", "Salgados manhã"'>
        {(p) => <input {...p} value={nome} maxLength={60} onChange={(e) => setNome(e.target.value)} />}
      </Campo>
      <div className="campo-linha">
        <CampoHora rotulo="Atende das" valor={inicio} aoMudar={setInicio} />
        <CampoHora rotulo="Até as" valor={fim} aoMudar={setFim} />
      </div>
      <EscolhaUnica
        rotulo="Como é feito o pedido à produção?"
        valor={forma}
        aoEscolher={(v) => setForma(v)}
        opcoes={[
          { valor: "manual", titulo: "Manual", detalhe: "O gerente pede" },
          { valor: "automatico", titulo: "Automático", detalhe: "Pedido fixo diário" },
        ]}
      />
      <EscolhaUnica
        rotulo="O que fazer com a sobra no fim da janela?"
        valor={sobra}
        aoEscolher={(v) => setSobra(v)}
        opcoes={[
          { valor: "proximo", titulo: "Passa para o próximo estoque" },
          { valor: "reaproveitamento", titulo: "Reaproveitamento" },
          { valor: "perda", titulo: "Perda" },
        ]}
      />
      {erro ? (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      ) : null}
      <div className="botoes">
        <button type="button" className="botao botao-cheio" disabled={gravando} onClick={() => void criar()}>
          {gravando ? "Criando…" : "Criar horário"}
        </button>
        <button type="button" className="botao" onClick={() => setAberto(false)}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
