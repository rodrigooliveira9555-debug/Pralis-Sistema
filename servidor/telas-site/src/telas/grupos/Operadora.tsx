import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { BotaoAdicionarItem, BotaoExcluirItem } from "../../componentes/AcoesDaLista.tsx";
import { valorInicial } from "../../componentes/JanelaDoSite.tsx";
import { CustosDaOperadora, type LeituraDosCustos } from "./Custos.tsx";
import { BlocoDeLinhas, Interruptor, Linha, LinhaDe, Quadro, Secao } from "./pecas.tsx";
import * as R from "./regras.ts";
import type { ItemDeEscolha } from "./site.ts";
import type { Controle } from "./tela.tsx";

/*
 * Cadastro de operadora de cartão em etapas (VND - Tipos de Operadoras Cartões), 25/11/2026, pedido do Rodrigo; antes em
 * dist/financeiro/operadoras-etapas.js: 1 Dados da operadora · 2 Cadastro das máquinas (uma ou mais) · 3 Custo das máquinas. As taxas por
 * bandeira ficam na própria bandeira. Usa o cartão de etapas com o anel (CicluzStepper, layout anel), como o Novo cliente.
 * Dados (só neste aparelho), dentro da operadora:
 *   maquinas:      [{ id, apelido, modelo, serie, ativa }]
 *   custosMaquina: [{ id, expenseId, tipo, descricao, cobrado, aplicaA, calculo, valor, periodicidade, faixa, faixaDe, faixaAte, faixaMedida, inicio, fim, obs }]
 * Operadora antiga sem esses campos abre com listas vazias; nada é apagado. Máquina já salva não se exclui (turnos e fechamentos podem
 * citá-la): inativa-se. O custo da máquina é só CADASTRO: nenhum relatório ou cálculo do sistema o usa ainda (regra de uso pendente, doc 11 P-50).
 */

/** O que o salvar lê da operadora. */
export type LeituraDaOperadora = {
  textoCustos: () => string;
  lerMaquinas: () => R.Maquina[] | { erro: string };
  lerCustos: () => R.Custo[] | { erro: string };
  irParaEtapa: (i: number, mensagem: string) => void;
};
type MaquinaViva = {
  id: string;
  apelido: () => HTMLInputElement;
  modelo: () => HTMLInputElement;
  serie: () => HTMLInputElement;
  ativa: () => boolean;
};
export type ListarMaquinas = () => { id: string; rotulo: string }[];

/* ---------- Etapa 2: cadastro das máquinas ---------- */

/** O id de máquina e de custo novos (o mesmo da antiga). */
export const novoId = () =>
  crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function Maquina({
  dados,
  numero,
  focar,
  registrar,
  rodape,
  iconar,
}: {
  iconar: (raiz: HTMLElement) => void;
  dados: Partial<R.Maquina>;
  numero: number;
  focar: boolean;
  registrar: (m: MaquinaViva | null) => void;
  rodape: ReactNode;
}) {
  const [id] = useState(() => dados.id || novoId());
  const [ativa, setAtiva] = useState(dados.ativa !== false);
  const ativaAgora = useRef(ativa);
  ativaAgora.current = ativa;
  const quadro = useRef<HTMLElement | null>(null);
  const apelido = useRef<HTMLInputElement | null>(null);
  const modelo = useRef<HTMLInputElement | null>(null);
  const serie = useRef<HTMLInputElement | null>(null);
  registrar({
    id,
    apelido: () => apelido.current!,
    modelo: () => modelo.current!,
    serie: () => serie.current!,
    ativa: () => ativaAgora.current,
  });
  useLayoutEffect(() => {
    iconar(quadro.current!);
    if (focar) apelido.current!.focus();
    return () => registrar(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const texto = (
    rotulo: string,
    ref: { current: HTMLInputElement | null },
    valor: unknown,
    max: number,
    placeholder?: string,
  ) => (
    <LinhaDe key={rotulo} rotulo={rotulo}>
      <input
        type="text"
        autoComplete="off"
        maxLength={max}
        placeholder={placeholder}
        ref={(n) => {
          ref.current = n;
          valorInicial(valor == null ? "" : String(valor))(n);
        }}
      />
    </LinhaDe>
  );
  return (
    <Secao
      titulo={"Máquina " + numero}
      className={"operadora-item" + (ativa ? "" : " inativo")}
      pecas={[
        <Quadro
          key="quadro"
          caixaRef={quadro}
          pecas={[
            texto("Apelido da máquina *", apelido, dados.apelido, 60, "Ex.: Moderninha do balcão"),
            texto("Modelo", modelo, dados.modelo, 60, "Ex.: PagBank Moderninha"),
            texto("Número de série", serie, dados.serie, 40),
            <Linha key="situacao" rotulo="Situação da máquina">
              <Interruptor
                rotulo="Máquina ativa ou inativa"
                ligado={ativa}
                textos={["Ativa", "Inativa"]}
                aoTocar={() => setAtiva(!ativa)}
              />
            </Linha>,
          ]}
        />,
        <Fragment key="rodape">{rodape}</Fragment>,
      ]}
    />
  );
}

function MaquinasDaOperadora({
  item,
  registrar,
  iconar,
}: {
  iconar: (raiz: HTMLElement) => void;
  item: R.No | null;
  registrar: (l: { ler: () => R.Maquina[] | { erro: string }; listar: ListarMaquinas }) => void;
}) {
  const [lista, setLista] = useState(() =>
    ((item && item.maquinas) || []).map((dados, i) => ({ chave: i, dados: dados as Partial<R.Maquina>, focar: false })),
  );
  const proxima = useRef(lista.length);
  const vivas = useRef(new Map<number, MaquinaViva>());
  const atual = useRef(lista);
  atual.current = lista;
  const salvas = useRef(new Set(((item && item.maquinas) || []).map((m) => m.id)));
  const em = () => atual.current.map((m) => vivas.current.get(m.chave)!).filter(Boolean);
  registrar({
    ler() {
      const linhas = em();
      const r = R.lerMaquinas(
        linhas.map((e) => ({
          id: e.id,
          apelido: e.apelido().value,
          modelo: e.modelo().value,
          serie: e.serie().value,
          ativa: e.ativa(),
        })),
      );
      if (!Array.isArray(r)) {
        const e = linhas[r.foco.i]!;
        (r.foco.campo === "serie" ? e.serie() : e.apelido()).focus();
        return { erro: r.erro };
      }
      return r;
    },
    listar: () => em().map((e, i) => ({ id: e.id, rotulo: e.apelido().value.trim() || "Máquina " + (i + 1) })),
  });
  // Embaixo de cada máquina: Excluir máquina (só a que ainda não foi salva) e, na última, Adicionar máquina.
  const adicionar = () => setLista((l) => [...l, { chave: proxima.current++, dados: {}, focar: true }]);
  const botaoAdicionar = <BotaoAdicionarItem key="adicionar" rotulo="Adicionar máquina" aoAdicionar={adicionar} />;
  return (
    <section className="operator-machines">
      <p className="profiles-note">
        Cadastre uma ou mais máquinas desta operadora: o apelido que você reconhece, o modelo e o número de série.
        Máquina já salva não é excluída: use Inativa para tirá-la de uso.
      </p>
      <div className="operadora-itens">
        {lista.map((m, k) => (
          <Maquina
            key={m.chave}
            dados={m.dados}
            numero={k + 1}
            focar={m.focar}
            iconar={iconar}
            registrar={(v) => {
              if (v) vivas.current.set(m.chave, v);
              else vivas.current.delete(m.chave);
            }}
            rodape={
              <div className="compras-form-rodape compras-item-acoes">
                {!salvas.current.has(m.dados.id as string) ? (
                  <span className="compras-item-acao">
                    <BotaoExcluirItem
                      rotulo="Excluir máquina"
                      aoExcluir={() => setLista((l) => l.filter((x) => x.chave !== m.chave))}
                    />
                  </span>
                ) : null}
                {k === lista.length - 1 ? <span className="compras-item-acao">{botaoAdicionar}</span> : null}
              </div>
            }
          />
        ))}
      </div>
      <p className="profiles-note" hidden={lista.length > 0}>
        Nenhuma máquina cadastrada. Use &quot;Adicionar máquina&quot;.
      </p>
      <div className="compras-form-rodape compras-item-acoes so-adicionar" hidden={lista.length > 0}>
        {lista.length ? null : <span className="compras-item-acao">{botaoAdicionar}</span>}
      </div>
    </section>
  );
}

/* ---------- As etapas ---------- */

type Props = {
  ctl: Controle;
  item: R.No | null;
  /** O campo do nome (volta para a etapa 1 quando é recusado). */
  nome: () => HTMLInputElement;
  /** Dados da operadora e Identificador: a etapa 1. */
  dados: ReactNode;
  itensDespesa: (atual: string | undefined) => ItemDeEscolha[];
  aoCancelar: () => void;
  registrar: (l: LeituraDaOperadora) => void;
};

export function EtapasDaOperadora({ ctl, item, nome, dados, itensDespesa, aoCancelar, registrar }: Props) {
  const iconar = (raiz: HTMLElement) => ctl.p.ux()?.iconarLinhas(raiz);
  const [atual, setAtual] = useState(0);
  const [versao, setVersao] = useState(0);
  const atualAgora = useRef(atual);
  const erro = useRef<HTMLParagraphElement>(null);
  // O formulário é do Cadastro (a referência dele só chega depois deste efeito): achado pela primeira etapa.
  const etapa1 = useRef<HTMLDivElement>(null);
  const textoCustos = useRef<HTMLTextAreaElement | null>(null);
  const maq = useRef<{ ler: () => R.Maquina[] | { erro: string }; listar: ListarMaquinas } | null>(null);
  const custos = useRef<LeituraDosCustos | null>(null);
  const tentarAgora = useRef<(i: number) => void>(() => {});
  const [barra] = useState(() =>
    ctl.p.stepper()!.create({
      steps: R.ETAPAS.map((label) => ({ label })),
      current: 0,
      layout: "anel",
      label: "Etapas do cadastro da operadora",
      onSelect: (i) => tentarAgora.current(i),
    }),
  );
  const ir = (i: number) => {
    const n = Math.max(0, Math.min(R.ETAPAS.length - 1, i));
    atualAgora.current = n;
    flushSync(() => {
      setAtual(n);
      if (n === 2) setVersao((v) => v + 1);
    });
    erro.current!.textContent = "";
  };
  /** Antes de sair de uma etapa, ela precisa estar certa: nome (1), máquinas (2), custos (3). */
  const tentar = (i: number) => {
    const a = atualAgora.current;
    if (i <= a) return ir(i);
    if (a === 0) {
      nome().setCustomValidity("");
      if (!nome().reportValidity()) return;
    }
    if (a <= 1 && i > 1) {
      const r = maq.current!.ler();
      if (!Array.isArray(r)) {
        ir(1);
        erro.current!.textContent = r.erro;
        return;
      }
    }
    if (a <= 2 && i > 2) {
      const r = custos.current!.ler();
      if (!Array.isArray(r)) {
        ir(2);
        erro.current!.textContent = r.erro;
        return;
      }
    }
    ir(i);
  };
  tentarAgora.current = tentar;
  registrar({
    textoCustos: () => textoCustos.current!.value,
    lerMaquinas: () => maq.current!.ler(),
    lerCustos: () => custos.current!.ler(),
    irParaEtapa: (i, mensagem) => {
      ir(i);
      if (mensagem) erro.current!.textContent = mensagem;
    },
  });
  useLayoutEffect(() => {
    const f = etapa1.current!.closest("form")!;
    f.prepend(barra.el);
    // Um campo recusado (nome repetido, em branco…) leva à etapa dele em vez de ficar escondido.
    const aoRecusar = () => {
      if (atualAgora.current !== 0) ir(0);
    };
    const campo = nome();
    campo.addEventListener("invalid", aoRecusar);
    return () => {
      campo.removeEventListener("invalid", aoRecusar);
      barra.el.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(() => {
    barra.set(atual);
  }, [atual, barra]);
  const ultima = atual === R.ETAPAS.length - 1;
  // Operadora nova só salva na última etapa; a que já existe salva de qualquer etapa.
  return (
    <>
      <div
        className="operadora-etapa operadora-etapa-dados compras-etapa compras-largo"
        hidden={atual !== 0}
        ref={etapa1}
      >
        {dados}
      </div>
      <div className="operadora-etapa compras-etapa compras-largo" hidden={atual !== 1}>
        <BlocoDeLinhas>
          <MaquinasDaOperadora item={item} iconar={iconar} registrar={(l) => void (maq.current = l)} />
        </BlocoDeLinhas>
      </div>
      <div className="operadora-etapa compras-etapa compras-largo" hidden={atual !== 2}>
        <BlocoDeLinhas>
          <CustosDaOperadora
            ctl={ctl}
            item={item}
            versao={versao}
            listarMaquinas={() => maq.current!.listar()}
            itensDespesa={itensDespesa}
            registrar={(l) => void (custos.current = l)}
            textoCustos={
              <LinhaDe key="texto" rotulo="Aluguel, mensalidade e condições">
                <textarea
                  rows={3}
                  ref={(n) => {
                    textoCustos.current = n;
                    valorInicial(item?.fees?.overhead || "")(n);
                  }}
                />
              </LinhaDe>
            }
          />
        </BlocoDeLinhas>
      </div>
      <p className="profiles-error" role="alert" ref={erro} />
      <div className="actions">
        {atual === 0 ? null : (
          <button
            key="voltar"
            type="button"
            className="btn secondary footer-cancel-accent form-back-action"
            onClick={() => ir(atualAgora.current - 1)}
          >
            Voltar
          </button>
        )}
        <button key="cancelar" type="button" className="btn secondary" onClick={aoCancelar}>
          Cancelar
        </button>
        {ultima ? null : (
          <button key="avancar" type="button" className="btn" onClick={() => tentar(atualAgora.current + 1)}>
            Avançar
          </button>
        )}
        {ultima || item ? (
          <button key="salvar" type="submit" className="btn">
            Salvar
          </button>
        ) : null}
      </div>
    </>
  );
}
