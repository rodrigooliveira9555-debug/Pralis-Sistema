import { Fragment, useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { site } from "../../site/globais.ts";
import { BotaoAdicionarItem, BotaoExcluirItem } from "../../componentes/AcoesDaLista.tsx";
import { Chave } from "../../componentes/JanelaDoSite.tsx";
import { compactDoSite, novoId } from "./dados.ts";
import { desenhoIcone, iconePorId, icones } from "./icones.ts";
import { compactar, DIAS, ORDEM, siglaDoNome, type Faixa, type Horario, type Identidade } from "./regras.ts";

// Corpo da janela "Novo horário de funcionamento" / "Editar horário" (dentro de CicluzComprasUI.dialogo, que põe o título, o caminho,
// o erro e Cancelar · Salvar). Mesmo HTML da tela antiga: o quadro Horário (nome, identificador por sigla ou ícone, situação), um quadro
// por faixa (nome, dias, Abre às, Fecha às) com Excluir faixa / Adicionar faixa embaixo, e a nota. Os campos de texto não são
// controlados (o site formata o texto ao sair do campo e marca os exemplos vistos); a hora é o campo do site (U.campoHora).

/** O que o salvar da janela lê. */
export type Controle = {
  nome: () => HTMLInputElement;
  sigla: () => HTMLInputElement | null;
  identidade: () => Identidade;
  ativo: () => boolean;
  faixas: () => FaixaViva[];
};
export type FaixaViva = {
  id: string;
  abre: HTMLInputElement;
  fecha: HTMLInputElement;
  valor: () => { nome: string; dias: string[]; abre: string; fecha: string };
};

/** Linha com o nome à esquerda e o que vier à direita (não é <label>: os botões de dentro não podem ser acionados ao tocar no nome). */
const LinhaCampo = ({ rotulo, children }: { rotulo: string; children?: ReactNode }) => (
  <div className="compras-campo">
    <span className="compras-rotulo">{rotulo}</span>
    {children}
  </div>
);

/** Põe o campo de hora do site (a caixa e o painel da roleta) no fim da linha. */
function HoraDoSite({ rotulo, campo }: { rotulo: string; campo: { caixa: HTMLElement; painel: HTMLElement } }) {
  const linha = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    linha.current!.append(campo.caixa, campo.painel);
  }, [campo]);
  return (
    <div className="compras-campo" ref={linha}>
      <span className="compras-rotulo">{rotulo}</span>
    </div>
  );
}

function QuadroFaixa({
  f,
  numero,
  registrar,
}: {
  f: Faixa | null;
  numero: number;
  registrar: (viva: FaixaViva | null) => void;
}) {
  const [dias, setDias] = useState(() => new Set(f ? f.dias : []));
  const diasAtuais = useRef(dias);
  diasAtuais.current = dias;
  const nome = useRef<HTMLInputElement>(null);
  const quadro = useRef<HTMLFieldSetElement>(null);
  const [horas] = useState(() => {
    const U = site().CicluzComprasUI!;
    return {
      aberto: U.campoHora!({ rotulo: "Abre às", valor: f ? f.abre : "" }),
      fechado: U.campoHora!({ rotulo: "Fecha às", valor: f ? f.fecha : "" }),
    };
  });
  const [id] = useState(() => (f ? f.id : novoId("fx")));
  useLayoutEffect(() => {
    // Os ícones das linhas (o site põe pelo nome do campo), depois que as horas entraram.
    site().CicluzComprasUI?.iconarLinhas?.(quadro.current!);
    registrar({
      id,
      abre: horas.aberto.input,
      fecha: horas.fechado.input,
      valor: () => ({
        nome: nome.current!.value.trim().replace(/\s+/g, " "),
        dias: ORDEM.filter((d) => diasAtuais.current.has(d)),
        abre: horas.aberto.input.value,
        fecha: horas.fechado.input.value,
      }),
    });
    return () => registrar(null);
    // Só na montagem: a faixa guarda o próprio estado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const refNome = useCallback((n: HTMLInputElement | null) => {
    nome.current = n;
    if (n) n.value = f && f.nome ? f.nome : "";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const alternar = (chave: string) =>
    setDias((atual) => {
      const novo = new Set(atual);
      if (novo.has(chave)) novo.delete(chave);
      else novo.add(chave);
      return novo;
    });
  return (
    <fieldset className="compras-fieldset" ref={quadro}>
      <legend>{"Faixa " + numero}</legend>
      <LinhaCampo rotulo="Nome da faixa">
        <input
          type="text"
          autoComplete="off"
          maxLength={30}
          placeholder="Ex.: Normal, Sábado, Feriado"
          aria-label="Nome da faixa"
          ref={refNome}
        />
      </LinhaCampo>
      <LinhaCampo rotulo="Dias *">
        <div className="compras-chips compras-dias-grade" role="group" aria-label={"Dias da faixa " + numero}>
          {DIAS.map(([chave, curto, longo]) => (
            <button
              key={chave}
              className={"compras-chip" + (dias.has(chave) ? " ativo" : "")}
              type="button"
              title={longo}
              aria-label={longo}
              aria-pressed={dias.has(chave)}
              onClick={() => alternar(chave)}
            >
              {curto}
            </button>
          ))}
        </div>
      </LinhaCampo>
      <HoraDoSite rotulo="Abre às *" campo={horas.aberto} />
      <HoraDoSite rotulo="Fecha às *" campo={horas.fechado} />
    </fieldset>
  );
}

/** A linha "Ícone *": o botão redondo mostra o ícone escolhido; tocar abre o painel com os ícones (o escolhido fica marcado). */
function LinhaIcone({ icone, escolher }: { icone: string; escolher: (id: string) => void }) {
  const mostra = useRef<HTMLButtonElement>(null);
  const painel = useRef<HTMLDivElement>(null);
  const abrirPainel = useRef<(sim: boolean) => void>(() => {});
  const linha = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const U = site().CicluzComprasUI;
    if (U?.flutuante) abrirPainel.current = U.flutuante(mostra.current!, painel.current!);
    U?.iconarLinhas?.(linha.current!);
  }, []);
  const atual = iconePorId(icone);
  return (
    <div className="compras-campo" ref={linha}>
      <span className="compras-rotulo">Ícone *</span>
      <button
        ref={mostra}
        className="shortcut-circle compras-redondo compras-icone-escolhido"
        type="button"
        title={"Ícone: " + atual.label + " (tocar para trocar)"}
        aria-label={"Ícone: " + atual.label + ". Tocar para trocar"}
        onClick={() => abrirPainel.current(painel.current!.hidden)}
        dangerouslySetInnerHTML={{ __html: desenhoIcone(atual.path) }}
      />
      <div
        ref={painel}
        className="compras-escolha-painel compras-icone-painel"
        role="dialog"
        aria-label="Escolher o ícone do horário"
      >
        <p className="transferencia-folha-titulo">Escolher o ícone</p>
        <div className="compras-icone-grade" role="group">
          {icones().map((i) => (
            <button
              key={i.id}
              className="compras-icone-opcao"
              type="button"
              title={i.label}
              aria-label={i.label}
              aria-pressed={i.id === atual.id}
              onClick={() => {
                escolher(i.id);
                abrirPainel.current(false);
                mostra.current!.focus();
              }}
              dangerouslySetInnerHTML={{ __html: desenhoIcone(i.path) }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

type ItemDaLista = { chave: number; f: Faixa | null };
const NOTA =
  "Cada faixa tem os dias e a hora de abrir e de fechar. Para fechar no almoço, use duas faixas com o mesmo dia (ex.: 06:00–12:00 e " +
  "14:00–20:00). Se fechar depois da meia-noite, informe a hora do dia seguinte (ex.: abre 18:00, fecha 02:00).";

export function Cadastro({ h, controle }: { h: Horario | null; controle: { atual: Controle | null } }) {
  const compact = compactDoSite();
  const nome = useRef<HTMLInputElement | null>(null);
  const sigla = useRef<HTMLInputElement | null>(null);
  // A sigla nasce do nome e acompanha o nome até ser digitada à mão. Guardada aqui também: com "Ícone", a linha da sigla sai da janela
  // e volta com o que já estava.
  const siglaTexto = useRef(h ? h.identidade.sigla : "");
  const manual = useRef(Boolean(h) && h!.identidade.sigla !== siglaDoNome(h!.nome, compact));
  const [modo, setModo] = useState(h ? h.identidade.modo : "sigla");
  const modoAtual = useRef(modo);
  modoAtual.current = modo;
  // Antes de trocar o modo a sigla não é marcada como obrigatória no campo (como a antiga); depois, só no modo sigla.
  const [trocouModo, setTrocouModo] = useState(false);
  const [icone, setIcone] = useState(h ? h.identidade.icone : "relogio");
  const iconeAtual = useRef(icone);
  iconeAtual.current = icone;
  const ativo = useRef(h ? h.ativo : true);
  const quadroHorario = useRef<HTMLFieldSetElement>(null);

  const [faixas, setFaixas] = useState<ItemDaLista[]>(() => (h ? h.faixas : [null]).map((f, i) => ({ chave: i, f })));
  const proxima = useRef(faixas.length);
  const vivas = useRef(new Map<number, FaixaViva>());
  const ordem = useRef(faixas);
  ordem.current = faixas;
  // A troca de modo põe a outra linha no quadro: ela ganha o ícone do campo como as demais.
  useLayoutEffect(() => {
    if (trocouModo) site().CicluzComprasUI?.iconarLinhas?.(quadroHorario.current!);
  }, [modo, trocouModo]);

  const pintarSigla = (v: string) => {
    siglaTexto.current = v;
    if (sigla.current) sigla.current.value = v;
  };
  controle.atual = {
    nome: () => nome.current!,
    sigla: () => sigla.current,
    identidade: () => ({
      modo: modoAtual.current,
      // Lido do campo, como a antiga (o site pode ter mexido no texto); com "Ícone", o que estava nele.
      sigla: compactar(sigla.current ? sigla.current.value : siglaTexto.current, compact),
      icone: iconePorId(iconeAtual.current).id,
    }),
    ativo: () => ativo.current,
    faixas: () => ordem.current.map((x) => vivas.current.get(x.chave)!).filter(Boolean),
  };

  // Refs estáveis (useCallback): o React só as chama ao montar e ao desmontar o campo, não a cada desenho.
  const refNome = useCallback((n: HTMLInputElement | null) => {
    nome.current = n;
    if (!n) return;
    n.value = h ? h.nome : "";
    if (!h) pintarSigla(siglaDoNome(n.value, compact));
    // Ouvinte direto no campo, como a antiga: a formatação do site ao sair do campo também conta.
    n.addEventListener("input", () => {
      if (!manual.current) pintarSigla(siglaDoNome(n.value, compact));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const refSigla = useCallback((n: HTMLInputElement | null) => {
    // A linha sai (troca para "Ícone"): guarda o que estava no campo para quando voltar.
    if (!n && sigla.current) siglaTexto.current = sigla.current.value;
    sigla.current = n;
    if (!n) return;
    n.value = siglaTexto.current;
    n.addEventListener("input", () => {
      n.value = compactar(n.value, compact);
      manual.current = n.value !== "";
      if (!manual.current) n.value = siglaDoNome(nome.current!.value, compact);
      siglaTexto.current = n.value;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const adicionar = () => {
    const chave = proxima.current++;
    flushSync(() => setFaixas((l) => [...l, { chave, f: null }]));
    const x = vivas.current.get(chave);
    x?.abre.closest("fieldset")?.scrollIntoView({ block: "nearest" });
    x?.abre.focus();
  };

  return (
    <>
      <fieldset className="compras-fieldset" ref={quadroHorario}>
        <legend>Horário</legend>
        <label className="compras-campo">
          <span className="compras-rotulo">Nome do horário *</span>
          <input
            type="text"
            autoComplete="off"
            maxLength={60}
            placeholder="Ex.: Loja Centro"
            required
            aria-label="Nome do horário *"
            ref={refNome}
          />
        </label>
        <label className="compras-campo">
          <span className="compras-rotulo">Identificador</span>
          <select
            aria-label="Identificador"
            value={modo}
            onChange={(e) => {
              setModo(e.target.value);
              setTrocouModo(true);
            }}
          >
            <option value="sigla">3 caracteres</option>
            <option value="icone">Ícone</option>
          </select>
        </label>
        {modo === "icone" ? (
          <LinhaIcone icone={icone} escolher={setIcone} />
        ) : (
          <label className="compras-campo">
            <span className="compras-rotulo">Até 3 caracteres *</span>
            <input
              type="text"
              autoComplete="off"
              placeholder="Ex.: LCE"
              aria-label="Até 3 caracteres *"
              required={trocouModo ? true : undefined}
              ref={refSigla}
            />
          </label>
        )}
        <div className="account-status compras-situacao-quadro">
          <span>Situação do horário</span>
          <Chave
            titulo="Situação do horário"
            ligada={ativo.current}
            textos={["Ativo", "Inativo"]}
            aoMudar={(v) => (ativo.current = v)}
          />
          <small className="profiles-note">Horário inativo continua cadastrado, mas não entra em uso.</small>
        </div>
      </fieldset>
      {/* Faixas: quantas precisar. O mesmo dia pode voltar em outra faixa, desde que as horas não se cruzem (ex.: fechar no almoço). */}
      <div className="compras-etapa">
        {faixas.map((x, i) => (
          <Fragment key={x.chave}>
            <QuadroFaixa
              f={x.f}
              numero={i + 1}
              registrar={(viva) => {
                if (viva) vivas.current.set(x.chave, viva);
                else vivas.current.delete(x.chave);
              }}
            />
            <div className="compras-form-rodape compras-item-acoes">
              {faixas.length > 1 ? (
                <span className="compras-item-acao">
                  <BotaoExcluirItem
                    key={faixas.length}
                    rotulo="Excluir faixa"
                    aoExcluir={() => setFaixas((l) => l.filter((y) => y.chave !== x.chave))}
                  />
                </span>
              ) : null}
              {i === faixas.length - 1 ? (
                <span className="compras-item-acao">
                  <BotaoAdicionarItem rotulo="Adicionar faixa" aoAdicionar={adicionar} />
                </span>
              ) : null}
            </div>
          </Fragment>
        ))}
      </div>
      <div className="compras-form-rodape compras-item-acoes so-adicionar" hidden />
      <p className="profiles-note">{NOTA}</p>
    </>
  );
}
