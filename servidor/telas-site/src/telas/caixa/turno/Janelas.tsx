import { createRef, useRef, useState, type ReactNode } from "react";
import { centavos, moeda, TIPOS_SAIDA } from "@cicluz/shared/caixa/motor.ts";
import type { ItemVendido, Saida, Transferencia } from "@cicluz/shared/caixa/tipos.ts";
import { Chave, Linha, Quadro, Secao as SecaoDoGrupo, valorInicial } from "../../../componentes/JanelaDoSite.tsx";
import { dobrar } from "../../extrato-tnp/regras.ts";
import { Nota, Vazio } from "../../vendas-pdv/VendasTela.tsx";
import { avisar, dialogo } from "../moldura.tsx";
import { Alerta, Formulario, Grupo, Leitura, Leituras, LinhaCampo, Situacao, Tabela } from "../pecas.tsx";
import { QuadroValor } from "../dinheiro.tsx";
import { abrir, caixa } from "../ponte.ts";
import { confirmar } from "./site.ts";

// Caixa — Turno: as janelas (sangria, despesa/mercadoria/retirada, PDV desligado, vendas, canceladas, "Não recebi") e o "Fechar caixa".
// Mesmo HTML e mesmos textos de dist/caixa/turno-dialogos.js e turno.js. Tudo lê e muda o estado único do motor, em memória. A sangria
// vira transferência pendente: sai do caixa na hora e só entra no Cofre quando a Tesouraria conferir. Contagem cega (R-232): acima do
// disponível, o operador só vê "acima do disponível no caixa", sem número.

type Atualizar = () => void;

export function naoRecebi(r: Transferencia, atualizar: Atualizar) {
  const C = caixa();
  dialogo({
    titulo: "Não recebeu " + moeda(r.valor) + "?",
    rotuloSalvar: "Não recebi",
    corpo: (
      <p>
        {"A transferência é cancelada, o valor volta para " + C.conta(r.origem).nome + " e a Tesouraria é avisada."}
      </p>
    ),
    salvar: () => {
      C.resolverRecebimento(r.id, false);
      avisar("Recebimento recusado. A Tesouraria foi avisada.");
      atualizar();
      return null;
    },
  });
}

/** Fechar caixa (P-66): vai direto ao Fechamento, sem janela de confirmação. */
export function encerrar() {
  const C = caixa();
  if (C.resumo()!.pendentes.length) return void avisar("Resolva os recebimentos pendentes antes de fechar o caixa.");
  C.iniciarFechamento();
  avisar("Vendas encerradas às " + C.hora() + ".");
  abrir("fechamento");
}

/** Janela com o quadro do valor no topo: a linha repetida do cabeçalho sai. */
const semSubtitulo = (d: HTMLElement | null) => d?.querySelector(".compras-dialog-sub")?.remove();
const Opcoes = ({ lista }: { lista: [string, string][] }) => (
  <>
    <option value="">Escolha…</option>
    {lista.map(([v, t]) => (
      <option key={v} value={v}>
        {t}
      </option>
    ))}
  </>
);

/* ---------- Sangria ---------- */

export function novaSangria(atualizar: Atualizar) {
  const C = caixa();
  const responsavel = C.estado.abertura!.responsavel;
  const bolsas = C.bolsasLivres();
  const AJUDA = "Envie dinheiro físico do caixa aberto para o cofre.";
  const total = createRef<HTMLInputElement>();
  const lacre = createRef<HTMLSelectElement>();
  const obs = createRef<HTMLInputElement>();
  semSubtitulo(
    dialogo({
      titulo: "Nova sangria",
      subtitulo: AJUDA,
      rotuloSalvar: "Salvar sangria",
      padrao: true,
      corpo: (
        <Formulario>
          {/* Só o VALOR TOTAL (P-66, Washington, 30/11/2026): sem a composição de dinheiro físico e moedas. */}
          <QuadroValor rotulo="Valor total *" nome="Valor total" campo={total} />
          {bolsas.length ? (
            <Grupo
              titulo="Lacre"
              linhas={
                <LinhaCampo rotulo="Lacre disponível" obrigatorio>
                  <select ref={lacre} required>
                    <Opcoes lista={bolsas.map((b) => [b, b])} />
                  </select>
                </LinhaCampo>
              }
            >
              <Nota texto={AJUDA} />
              <Nota texto="Confira fisicamente o número antes de fechar a bolsa." />
            </Grupo>
          ) : (
            <SecaoDoGrupo titulo="Lacre">
              <Nota texto="Nenhum lacre disponível. Solicite à Tesouraria." />
            </SecaoDoGrupo>
          )}
          <Grupo titulo="Responsável" linhas={<Leitura rotulo="Responsável pela sangria" valor={responsavel} />}>
            <Nota texto="Preenchido com quem abriu o caixa." />
          </Grupo>
          <Grupo
            titulo="Observação"
            linhas={
              <LinhaCampo rotulo="Observação (opcional)">
                <input ref={obs} type="text" autoComplete="off" />
              </LinhaCampo>
            }
          />
          {/* Só a Gerência vê o teto; o operador recebe a recusa sem o número. */}
          {C.estado.perfil === "gerente" ? (
            <Nota texto={"Disponível para retorno: " + moeda(C.resumo()!.saldoLivre) + "."} />
          ) : null}
        </Formulario>
      ),
      salvar: () => {
        const valor = centavos(total.current?.value);
        const bolsa = lacre.current?.value;
        if (!valor) return "Informe o valor total da sangria, maior que zero.";
        if (!bolsa) return "Escolha o lacre da sangria.";
        if (valor > C.resumo()!.saldoLivre) return "Valor acima do disponível no caixa.";
        // Sem composição informada: o valor todo conta como dinheiro; a Tesouraria conta dinheiro e moedas na conferência.
        C.registrarSangria({
          valor,
          especie: valor,
          moedas: 0,
          lacre: bolsa,
          obs: (obs.current?.value ?? "").trim(),
          responsavel,
        });
        avisar("Sangria de " + moeda(valor) + " registrada com o lacre " + bolsa + ".");
        atualizar();
        return null;
      },
    }),
  );
}

/* ---------- Despesa, mercadoria ou retirada do turno (P-66, só telas) ---------- */

/** existente: o lançamento a corrigir (só o administrador chega aqui com um). */
export function novaSaida(tipo: string, atualizar: Atualizar, existente?: Saida) {
  const C = caixa();
  const nome = (TIPOS_SAIDA.find(([k]) => k === tipo) || [tipo, "Lançamento"])[1];
  const total = createRef<HTMLInputElement>();
  const ciente = createRef<HTMLSelectElement>();
  let desc: HTMLInputElement | null = null;
  let forma: HTMLSelectElement | null = null;
  const descInicial = valorInicial(existente?.descricao ?? "");
  const formaInicial = valorInicial(existente?.forma ?? "");
  semSubtitulo(
    dialogo({
      titulo: (existente ? "Corrigir " : "Nova ") + nome.toLowerCase(),
      subtitulo: "Lançamento do turno, pago com o dinheiro do caixa ou por outra forma.",
      rotuloSalvar: existente ? "Salvar correção" : "Salvar " + nome.toLowerCase(),
      padrao: true,
      corpo: (
        <Formulario>
          <QuadroValor rotulo="Valor *" nome="Valor" campo={total} valor={existente ? moeda(existente.valor) : ""} />
          <Grupo
            titulo="Lançamento"
            linhas={
              <>
                <LinhaCampo rotulo="Descrição" obrigatorio>
                  <input
                    ref={(n: HTMLInputElement | null) => {
                      if (n) desc = n;
                      descInicial(n);
                    }}
                    type="text"
                    maxLength={120}
                    autoComplete="off"
                  />
                </LinhaCampo>
                <LinhaCampo rotulo="Pago com" obrigatorio>
                  <select
                    ref={(n: HTMLSelectElement | null) => {
                      if (n) forma = n;
                      formaInicial(n);
                    }}
                    required
                  >
                    <Opcoes
                      lista={[
                        ["dinheiro", "Dinheiro do caixa"],
                        ["outra", "Outra forma (fora do caixa)"],
                      ]}
                    />
                  </select>
                </LinhaCampo>
              </>
            }
          >
            <Nota texto="Só o que sai do dinheiro do caixa desconta do saldo do turno. Demonstração: nada é gravado em Lançamentos; o banco ainda não está estruturado." />
          </Grupo>
          <Grupo titulo="Responsável" linhas={<Leitura rotulo="Lançado por" valor={C.estado.abertura!.responsavel} />}>
            <Nota texto="Preenchido com quem abriu o caixa." />
          </Grupo>
          {/* Correção: o administrador confirma que sabe que o lançamento foi errado (Washington, 30/11/2026). */}
          {existente ? (
            <Grupo
              titulo="Correção"
              linhas={
                <LinhaCampo rotulo="Confirmação" obrigatorio>
                  <select ref={ciente} required>
                    <Opcoes lista={[["sim", "Estou ciente de que este lançamento foi lançado errado"]]} />
                  </select>
                </LinhaCampo>
              }
            >
              <Nota texto="A correção guarda o valor anterior, quem corrigiu e a hora. Só o administrador corrige." />
            </Grupo>
          ) : null}
        </Formulario>
      ),
      salvar: () => {
        const valor = centavos(total.current?.value) ?? 0;
        const dados = { tipo, valor, descricao: desc?.value ?? "", forma: forma?.value ?? "" };
        const erro = existente
          ? C.corrigirSaida(existente.id, { ...dados, ciente: ciente.current?.value === "sim" })
          : C.registrarSaida(dados);
        if (erro) return erro;
        avisar(existente ? nome + " corrigida." : nome + " de " + moeda(valor) + " lançada.");
        atualizar();
        return null;
      },
    }),
  );
}

/** Cancelar um lançamento do turno: só o administrador, ciente de que ele foi lançado errado (a confirmação é o próprio botão). */
export function cancelarSaida(x: Saida, atualizar: Atualizar) {
  confirmar(
    "Cancelar lançamento",
    'Estou ciente de que o lançamento "' +
      x.descricao +
      '", de ' +
      moeda(x.valor) +
      ", foi lançado errado. Ele fica na lista, marcado como cancelado, e deixa de contar no saldo.",
    "Estou ciente, cancelar",
    () => {
      const erro = caixa().cancelarSaida(x.id, true);
      if (erro) return erro;
      avisar("Lançamento cancelado.");
      atualizar();
      return undefined;
    },
  );
}

/* ---------- PDV desligado e a volta ---------- */

export type Parada = { desde: string; motivos: string[]; outro: string };
const MOTIVOS = [
  "Falta de energia na loja",
  "Oscilação ou pane elétrica",
  "Internet caiu",
  "Esbarrão em fio / cabo desconectado",
  "Computador travou, tive que reiniciar",
  "Limpeza ou manutenção na loja",
  "Atualização do sistema (Windows)",
  "Outro",
];

/** Uma linha por motivo, com a chave Sim/Não; o "Outro" abre a linha de descrição no fim do quadro. */
function Motivos({ marcados, outro }: { marcados: Set<string>; outro: { texto: string } }) {
  const [comOutro, setComOutro] = useState(false);
  return (
    <Quadro>
      {MOTIVOS.map((m) => (
        <Linha key={m} rotulo={m}>
          <Chave
            titulo={m}
            ligada={false}
            textos={["Sim", "Não"]}
            aoMudar={(sim) => {
              if (sim) marcados.add(m);
              else marcados.delete(m);
              if (m === "Outro") setComOutro(sim);
            }}
          />
        </Linha>
      ))}
      {comOutro ? (
        <LinhaCampo rotulo="Descreva o outro motivo" obrigatorio>
          <input
            ref={valorInicial(outro.texto)}
            type="text"
            autoComplete="off"
            onInput={(e: { currentTarget: HTMLInputElement }) => {
              outro.texto = e.currentTarget.value;
            }}
          />
        </LinhaCampo>
      ) : null}
    </Quadro>
  );
}

export function registrarParada(atualizar: Atualizar) {
  const C = caixa();
  const marcados = new Set<string>();
  const outro = { texto: "" };
  dialogo({
    titulo: "PDV desligado",
    subtitulo: "O PDV está ligado. Ao registrar os motivos abaixo, ele ficará marcado como desligado.",
    rotuloSalvar: "Registrar parada",
    padrao: true,
    corpo: (
      <Formulario>
        <SecaoDoGrupo titulo="Motivos (marque pelo menos um)">
          <Motivos marcados={marcados} outro={outro} />
          <Nota
            texto={"Solicitação iniciada às " + C.hora() + ". A hora oficial será confirmada ao registrar a parada."}
          />
        </SecaoDoGrupo>
      </Formulario>
    ),
    salvar: () => {
      const comOutro = marcados.has("Outro");
      if (!marcados.size) return "Marque pelo menos um motivo.";
      if (comOutro && !outro.texto.trim()) return "Obrigatório para Outro.";
      const t = C.estado.turno!;
      const parada: Parada = {
        desde: C.hora(),
        motivos: MOTIVOS.filter((m) => marcados.has(m)),
        outro: comOutro ? outro.texto.trim() : "",
      };
      t.pdvLigado = false;
      t.parada = parada;
      avisar("Parada do PDV registrada às " + parada.desde + ".");
      atualizar();
      return null;
    },
  });
}

export function registrarRetorno(atualizar: Atualizar) {
  const C = caixa();
  const t = C.estado.turno!;
  const parada = t.parada as Parada;
  dialogo({
    titulo: "PDV desligado",
    subtitulo: "O PDV está desligado desde " + parada.desde + ".",
    rotuloSalvar: "Computador voltou",
    corpo: (
      <p>
        Quando o computador voltar a funcionar, registre o retorno para concluir este intervalo no histórico do caixa.
      </p>
    ),
    salvar: () => {
      t.paradas.push({ ...parada, ate: C.hora() });
      t.parada = null;
      t.pdvLigado = true;
      avisar("Retorno do PDV registrado.");
      atualizar();
      return null;
    },
  });
}

/* ---------- Vendas do turno e canceladas ---------- */

const Itens = ({ itens }: { itens: ItemVendido[] }) => (
  <Tabela
    colunas={[
      ["Produto", (i) => i[0]],
      ["Qtd.", (i) => String(i[1]), "caixa-num"],
      ["Unitário", (i) => moeda(i[2]), "caixa-num"],
      ["Total", (i) => moeda(i[1] * i[2]), "caixa-num"],
    ]}
    linhas={itens}
    chave={(i) => i.join("|")}
    vazio="Nada para mostrar."
  />
);
const CartaoVenda = ({
  v,
  extra,
  children,
}: {
  v: { descricao: string; hora: string; valor: number };
  extra: string;
  children: ReactNode;
}) => (
  <details className="caixa-venda">
    <summary>
      <span className="caixa-venda-texto">
        <b>{v.descricao}</b>
        <small>{v.hora + " · " + extra}</small>
      </span>
      <span className="caixa-dinheiro">{moeda(v.valor)}</span>
    </summary>
    {children}
  </details>
);
const formasDe = (vendas: { formas: [string, number][] }[]) => [
  ...new Set(vendas.flatMap((v) => v.formas.map((f) => f[0]))),
];

function VendasDoTurno() {
  const todas = caixa().estado.turno!.vendas;
  const produto = useRef<HTMLInputElement>(null);
  const [termo, setTermo] = useState("");
  const [forma, setForma] = useState("");
  const achadas = todas.filter(
    (v) =>
      (!termo || v.itens.some((i) => dobrar(i[0]).includes(termo))) && (!forma || v.formas.some((f) => f[0] === forma)),
  );
  const usadas = formasDe(achadas);
  return (
    <>
      <Formulario>
        <Grupo
          titulo="Filtros"
          linhas={
            <>
              <LinhaCampo rotulo="Produto">
                <input
                  ref={produto}
                  type="text"
                  placeholder="Ex.: pão"
                  autoComplete="off"
                  onInput={(e: { currentTarget: HTMLInputElement }) => setTermo(dobrar(e.currentTarget.value.trim()))}
                  onKeyDown={(e: { key: string; preventDefault(): void }) => {
                    if (e.key === "Enter") e.preventDefault();
                  }}
                />
              </LinhaCampo>
              <LinhaCampo rotulo="Forma de pagamento">
                <select
                  value={forma}
                  onChange={(e: { currentTarget: HTMLSelectElement }) => setForma(e.currentTarget.value)}
                >
                  <option value="">Todas as formas</option>
                  {formasDe(todas).map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </LinhaCampo>
            </>
          }
        />
        <div className="caixa-acoes caixa-acoes-esq">
          <button
            className="btn secondary"
            type="button"
            onClick={() => {
              if (produto.current) produto.current.value = "";
              setTermo("");
              setForma("");
            }}
          >
            Limpar filtros
          </button>
        </div>
        <div>
          {/* O resumo é refeito a cada filtro, como na tela antiga (as linhas novas não ganham o ícone que o site põe ao abrir a janela). */}
          <Grupo
            key={termo + "|" + forma}
            titulo="Resumo"
            linhas={
              <Leituras
                pares={[
                  ["Vendas encontradas", String(achadas.length)],
                  ["Total recebido", achadas.length ? moeda(achadas.reduce((s, v) => s + v.valor, 0)) : "—"],
                  ["Formas usadas", usadas.length ? usadas.join(" · ") : "—"],
                ]}
              />
            }
          />
        </div>
      </Formulario>
      <div className="caixa-vendas">
        {achadas.length ? (
          achadas.map((v) => (
            <CartaoVenda key={v.id} v={v} extra={v.formas.map((f) => f[0]).join(" + ")}>
              <Itens itens={v.itens} />
            </CartaoVenda>
          ))
        ) : (
          <Vazio titulo="Nenhuma venda aprovada deste caixa corresponde aos filtros." />
        )}
      </div>
    </>
  );
}

export function verVendas() {
  const a = caixa().estado.abertura!;
  dialogo({
    titulo: "Vendas do caixa",
    subtitulo: "Consulta do turno atual · " + a.pdv + " · de " + a.abertoEm + " até agora",
    largo: true,
    corpo: <VendasDoTurno />,
  });
}

export function verCanceladas() {
  const lista = caixa().estado.turno!.canceladas;
  dialogo({
    titulo: "Vendas canceladas",
    subtitulo: "Auditoria: estas vendas não entram nos totais nem no saldo do caixa.",
    largo: true,
    corpo: lista.length ? (
      lista.map((c) => (
        <CartaoVenda key={c.id} v={c} extra={c.id}>
          <Alerta>Cancelamento no CREARE</Alerta>
          <Formulario>
            <Grupo
              titulo=""
              linhas={
                <Leituras
                  pares={[
                    ["Autorizado por", c.autorizadoPor || "Não informado"],
                    ["Motivo", c.motivo || "Não informado"],
                    ["Justificativa", c.justificativa || "Não informada"],
                  ]}
                />
              }
            />
          </Formulario>
          <h4 className="caixa-subtitulo">Forma de pagamento</h4>
          <Situacao texto={c.forma + ": " + moeda(c.valor)} />
          <h4 className="caixa-subtitulo">Produtos da venda</h4>
          <Itens itens={c.itens} />
          <Situacao texto="Cancelado" tom="negativo" />
        </CartaoVenda>
      ))
    ) : (
      <Vazio titulo="Nenhuma venda cancelada foi vinculada a este caixa." />
    ),
  });
}
