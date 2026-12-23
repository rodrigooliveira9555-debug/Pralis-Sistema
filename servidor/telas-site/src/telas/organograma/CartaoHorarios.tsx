import { useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { Botao } from "../../componentes/Basicos.tsx";
import { ICONES_LINHA, LinhaLista, Numero } from "../../componentes/LinhaLista.tsx";
import { BotaoTitulo, LinhaComAcoes, Vazio } from "../../componentes/PecasDoCompras.tsx";
import { site } from "../../site/globais.ts";
import { alternarAtivo } from "../horarios/dados.ts";
import { horarioPorId, todosHorarios, vinculados } from "./dados.ts";
import {
  DIAS,
  ESCALAS,
  MIN_DIA,
  textoDoHorario,
  trabalhoNoDia,
  trechosDoDia,
  type HorarioDoCadastro,
  type Trabalho,
} from "./horario-regras.ts";
import { editarHorario } from "./janela-horario.ts";
import { abrirOrganograma, confirmar, NAO_SALVOU, ui } from "./site.ts";

// A lista do cartão DES - Horário / Escala: o mesmo cadastro e a mesma janela do Organograma Multifuncional; antes dela, o passo a passo (com
// atalho para cada tela) e o Resumo em números. Horário não se apaga: o botão da gaveta desativa e reativa.

const COMO_FUNCIONA = "horario-como-funciona";
const alguns = (nomes: string[]) =>
  nomes.length <= 3 ? nomes.join(", ") : nomes.slice(0, 3).join(", ") + " e mais " + (nomes.length - 3);

function alternarSituacao(h: HorarioDoCadastro, aoMudar: () => void) {
  const n = vinculados(h.id);
  const trocar = () => {
    if (!alternarAtivo(h.id)) return NAO_SALVOU;
    ui().avisar("Horário / escala " + (h.ativo ? "desativado." : "ativado."));
    aoMudar();
    return null;
  };
  if (h.ativo)
    return confirmar(
      "Desativar horário / escala?",
      '"' +
        h.nome +
        '" não poderá ser escolhido em novos vínculos.' +
        (n ? " Os " + n + " colaborador(es) já vinculados continuam com ele até receberem outro." : ""),
      "Desativar",
      trocar,
    );
  const erro = trocar();
  if (erro) ui().avisar(erro);
}

/* ---------- A semana do horário (10/12/2026) ----------
 * Seg a Dom lado a lado: o dia, a régua das 24 horas com o trabalho (o almoço é o vão) e a entrada–saída; a folga fica vazia e o dia com
 * horário próprio ganha a borda da cor. No 12x36 a semana não se repete: um plantão só. */
const Regua = ({ t }: { t: Trabalho | null }) => (
  <span className="org-semana-regua" aria-hidden="true">
    {(t ? trechosDoDia(t) : []).map(([i, f]) => (
      <span
        key={i}
        className="org-semana-trecho"
        style={{ "--ini": String(i / MIN_DIA), "--fim": String(f / MIN_DIA) } as CSSProperties}
      />
    ))}
  </span>
);
function DiaDaSemana({ h, dia }: { h: HorarioDoCadastro; dia: (typeof DIAS)[number] }) {
  const [d, curto, longo] = dia;
  const t = trabalhoNoDia(h, d);
  const proprio = Boolean(t && h.porDia?.[d]);
  const texto = !t
    ? "folga"
    : t.entrada +
      " às " +
      t.saida +
      (t.almoco ? ", intervalo " + t.almoco.join(" às ") : ", sem intervalo") +
      (proprio ? ", horário próprio" : "");
  return (
    <div
      className={"org-semana-dia" + (t ? "" : " is-folga") + (proprio ? " is-proprio" : "")}
      role="listitem"
      aria-label={longo + ": " + texto}
    >
      <b>{curto}</b>
      <Regua t={t} />
      {/* Entrada e saída em dois pedaços: no celular (dia com ~32 px) cada um vai numa linha, sem cortar. */}
      <small>
        {t ? (
          <>
            <span>{t.entrada}</span>
            <span>{"–" + t.saida}</span>
          </>
        ) : (
          "Folga"
        )}
      </small>
    </div>
  );
}
function SemanaDoHorario({ h }: { h: HorarioDoCadastro }) {
  const plantao = h.escala === "12x36" ? trabalhoNoDia(h, "1") : undefined;
  return (
    <div className="org-semana" role="list" aria-label={"Semana de " + h.nome}>
      {plantao === undefined ? (
        DIAS.map((dia) => <DiaDaSemana key={dia[0]} h={h} dia={dia} />)
      ) : (
        <div className="org-semana-dia org-semana-plantao" role="listitem">
          <b>12x36</b>
          <Regua t={plantao} />
          <small>
            {plantao
              ? "Plantão " + plantao.entrada + "–" + plantao.saida + ", um dia sim, um dia não"
              : "Sem horário"}
          </small>
        </div>
      )}
    </div>
  );
}

/* ---------- Como funciona e Resumo ---------- */
function ComoFunciona({ abertoAoEntrar }: { abertoAoEntrar: boolean }) {
  const [aberto, setAberto] = useState(abertoAoEntrar);
  const ponta = useRef<HTMLSpanElement>(null);
  const { showJornada } = site();
  return (
    <section className="compras-secao">
      <div className="compras-secao-cab">
        <h3>Como funciona</h3>
        <span className="compras-secao-ponta" ref={ponta}>
          {/* O site completa os botões de texto depois (ícone): trocar o texto pede um botão novo. */}
          <button
            key={String(aberto)}
            className="btn secondary"
            type="button"
            aria-expanded={aberto}
            aria-controls={COMO_FUNCIONA}
            onClick={() => {
              flushSync(() => setAberto(!aberto));
              ponta.current?.querySelector("button")?.focus();
            }}
          >
            {aberto ? "Esconder o passo a passo" : "Ver o passo a passo"}
          </button>
        </span>
      </div>
      <div className="compras-lista" id={COMO_FUNCIONA} hidden={!aberto}>
        <LinhaLista
          icone="relogio"
          titulo="1. Cadastre o horário / escala"
          texto='Aqui, em "Novo Horário / Escala": a escala, os dias, a carga da semana, a entrada e o intervalo; a saída é calculada.'
        />
        <LinhaLista
          icone="relogio"
          titulo="2. Ligue o horário ao cargo no setor"
          texto="No Organograma Multifuncional, cada cargo do setor tem um horário e as vagas."
          direita={
            <Botao secundario onClick={abrirOrganograma}>
              Abrir Organograma
            </Botao>
          }
        />
        <LinhaLista
          icone="relogio"
          titulo="3. Vincule as pessoas"
          texto="Em DES - Lançamento de Horário / Escala, a partir de uma data; o histórico fica guardado."
          direita={
            showJornada ? (
              <Botao secundario onClick={() => showJornada("links")}>
                Abrir Lançamento
              </Botao>
            ) : null
          }
        />
      </div>
    </section>
  );
}
function Resumo({ lista }: { lista: HorarioDoCadastro[] }) {
  const ativos = lista.filter((h) => h.ativo).map((h) => ({ ...h, gente: vinculados(h.id) }));
  const vazios = ativos.filter((h) => !h.gente).map((h) => h.nome);
  const revisar = lista.filter((h) => h.revisar?.length).map((h) => h.nome);
  const escalas = ESCALAS.map(([e]) => [e, ativos.filter((h) => h.escala === e).length] as const)
    .filter(([, n]) => n)
    .map(([e, n]) => e + " " + n)
    .join(" · ");
  const inativos = lista.length - ativos.length;
  return (
    <section className="compras-secao">
      <div className="compras-secao-cab">
        <h3>Resumo</h3>
      </div>
      <div className="compras-lista">
        <LinhaLista
          icone="relogio"
          titulo="Horários ativos"
          texto={(escalas || "Sem escala definida") + (inativos ? " · " + inativos + " inativo(s)" : "")}
          direita={<Numero valor={ativos.length} />}
        />
        <LinhaLista
          icone="relogio"
          titulo="Colaboradores vinculados"
          texto={vazios.length ? "Sem ninguém: " + alguns(vazios) + "." : "Todo horário ativo tem gente vinculada."}
          direita={<Numero valor={ativos.reduce((t, h) => t + h.gente, 0)} />}
        />
        <LinhaLista
          icone="relogio"
          titulo="Pedem revisão"
          texto={
            revisar.length
              ? alguns(revisar) + " (convertidos do cadastro antigo)."
              : "Nenhum horário pedindo revisão."
          }
          direita={<Numero valor={revisar.length} alerta={revisar.length > 0} />}
        />
      </div>
    </section>
  );
}

/** Refeito a cada desenho da tela (key de quem usa): lê o cadastro ao montar. */
export function CartaoHorarios({ aoMudar }: { aoMudar: () => void }) {
  const [lista] = useState(() =>
    todosHorarios().sort((a, b) => Number(b.ativo) - Number(a.ativo) || a.nome.localeCompare(b.nome, "pt-BR")),
  );
  const descricao =
    lista.length + (lista.length === 1 ? " horário / escala cadastrado" : " horários / escalas cadastrados");
  return (
    <>
      <ComoFunciona abertoAoEntrar={!lista.length} />
      {lista.length ? <Resumo lista={lista} /> : null}
      <section className="compras-secao">
        <div className="compras-secao-cab">
          <h3>
            <BotaoTitulo dica="Criar horário / escala" aoClicar={() => editarHorario(null, aoMudar)}>
              Novo Horário / Escala
            </BotaoTitulo>
          </h3>
          <span className="compras-secao-ponta">
            <span className="compras-contagem" role="img" aria-label={descricao} title={descricao}>
              {String(lista.length)}
            </span>
          </span>
        </div>
        <div className="compras-lista">
          {lista.length ? null : (
            <Vazio
              titulo="Nenhum horário / escala cadastrado."
              texto='Use "Novo Horário / Escala" para criar.'
            />
          )}
          {lista.map((h) => {
            const n = vinculados(h.id);
            return (
              <LinhaComAcoes
                key={h.id}
                d={ICONES_LINHA.relogio}
                titulo={h.nome}
                detalhe={[
                  ...(h.revisar?.length ? ["Revisar"] : []),
                  textoDoHorario(h),
                  n + (n === 1 ? " colaborador" : " colaboradores"),
                ].join(" · ")}
                estado={h.ativo ? "Ativo" : "Inativo"}
                situacao={h.ativo}
                aoEditar={() => editarHorario(horarioPorId(h.id) ?? null, aoMudar)}
                aoExcluir={() => alternarSituacao(h, aoMudar)}
              >
                <SemanaDoHorario h={h} />
              </LinhaComAcoes>
            );
          })}
        </div>
      </section>
    </>
  );
}
