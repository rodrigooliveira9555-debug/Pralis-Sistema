import { useId, type ReactNode } from "react";
import { Chave, Desenho, ICONE } from "../ds/Pecas";
import { Icone, type NomeIcone } from "./Icone";

// Peças de formulário das telas novas (fonte única): campo com rótulo e aviso, escolha em cartões e interruptor sim/não. Desde 22/12/2026
// (peças do Design System, parte 3) o interruptor é a Chave do Design System (ds/Pecas.tsx) e os cartões têm o desenho do cartão de escolha
// dele (a marca redonda à direita); a forma de chamar continua a mesma em todas as telas.
// Campos com 42 px e fonte 16 px (o iPhone não amplia). Enter não salva: nenhum campo fica dentro de <form>.

type CampoProps = {
  rotulo: string;
  aviso?: string | undefined;
  dica?: string | undefined;
  children: (props: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => ReactNode;
};
/** O desenho da linha no formulário do padrão do site, pelo nome do campo (como iconeDoCampo do site). */
export function iconeDoRotulo(rotulo: string): NomeIcone {
  const r = rotulo.toLowerCase();
  if (/instrução|instrucao|o que fazer|descrição|descricao|observação/.test(r)) return "etiqueta";
  if (/tempo|minuto|\(min\)|hora/.test(r)) return "relogio";
  if (/custo|preço|preco|valor|r\$|margem/.test(r)) return "moeda";
  if (/peso|\(kg\)|\(g\)|porção|porcao/.test(r)) return "balanca";
  if (/quantidade|quantas|rende|produção de|produção até|capacidade|ciclo/.test(r)) return "numero";
  if (/unidade/.test(r)) return "regua";
  if (/dia|data|período|periodo/.test(r)) return "calendario";
  if (/nível|nivel|cargo|quem|pessoa/.test(r)) return "pessoa";
  if (/local|onde/.test(r)) return "local";
  if (/processo|etapa/.test(r)) return "etapas";
  if (/item|produto|ingrediente|componente|marca/.test(r)) return "caixa";
  return "etiqueta";
}

/**
 * Rótulo em cima, campo, e embaixo a dica ou o aviso (o aviso em vermelho, lido pelo leitor de tela). No formulário do padrão do site
 * (Tela padrao) vira a linha do site: o desenho, o nome à esquerda e o valor à direita (o desenho só aparece lá).
 */
export function Campo({ rotulo, aviso, dica, children }: CampoProps) {
  const id = useId();
  const descricao = aviso || dica ? id + "-desc" : undefined;
  return (
    <div className="campo campo-rotulado">
      <span className="campo-icone" aria-hidden="true">
        <Icone nome={iconeDoRotulo(rotulo)} />
      </span>
      <label className="rotulo" htmlFor={id}>
        {rotulo}
      </label>
      {children({
        id,
        ...(descricao ? { "aria-describedby": descricao } : {}),
        ...(aviso ? { "aria-invalid": true } : {}),
      })}
      {aviso ? (
        <small id={descricao} className="campo-aviso" role="alert">
          {aviso}
        </small>
      ) : dica ? (
        <small id={descricao} className="campo-dica">
          {dica}
        </small>
      ) : null}
    </div>
  );
}

export type Opcao<T extends string> = {
  valor: T;
  titulo: string;
  detalhe?: string | undefined;
  desabilitada?: boolean | undefined;
};

/** Escolha de UMA opção em cartões (grupo de rádio). */
export function EscolhaUnica<T extends string>(props: {
  rotulo: string;
  opcoes: Opcao<T>[];
  valor: T | null;
  aoEscolher: (v: T) => void;
  aviso?: string | undefined;
}) {
  const nome = useId();
  // Grupo com rótulo ligado (e não fieldset + legend): o Safari não quebra o texto de um <legend> longo e ele sai da tela no celular.
  return (
    <div className="escolha" role="radiogroup" aria-labelledby={nome + "-rotulo"}>
      <span className="campo-icone" aria-hidden="true">
        <Icone nome={iconeDoRotulo(props.rotulo)} />
      </span>
      <span id={nome + "-rotulo"} className="rotulo">
        {props.rotulo}
      </span>
      <div className="escolha-opcoes">
        {props.opcoes.map((o) => (
          <label key={o.valor} className={"cartao" + (o.desabilitada ? " cartao-desabilitado" : "")}>
            <input
              type="radio"
              name={nome}
              checked={props.valor === o.valor}
              disabled={o.desabilitada}
              onChange={() => props.aoEscolher(o.valor)}
            />
            <span className="cartao-texto">
              <strong>{o.titulo}</strong>
              {o.detalhe ? <small>{o.detalhe}</small> : null}
            </span>
            <span className="cartao-marca" aria-hidden="true">
              <Desenho d={ICONE.check} tamanho={16} />
            </span>
          </label>
        ))}
      </div>
      {props.aviso ? (
        <small className="campo-aviso" role="alert">
          {props.aviso}
        </small>
      ) : null}
    </div>
  );
}

/** Escolha de VÁRIAS opções em cartões (caixas de marcar), no mesmo desenho da escolha única. */
export function EscolhaVarias(props: {
  rotulo: string;
  opcoes: Opcao<string>[];
  marcados: string[];
  aoMudar: (v: string[]) => void;
  vazio?: string;
  aviso?: string | undefined;
}) {
  const nome = useId();
  return (
    <div className="escolha" role="group" aria-labelledby={nome + "-rotulo"}>
      <span className="campo-icone" aria-hidden="true">
        <Icone nome={iconeDoRotulo(props.rotulo)} />
      </span>
      <span id={nome + "-rotulo"} className="rotulo">
        {props.rotulo}
      </span>
      {props.opcoes.length ? (
        <div className="escolha-opcoes">
          {props.opcoes.map((o) => (
            <label key={o.valor} className={"cartao" + (o.desabilitada ? " cartao-desabilitado" : "")}>
              <input
                type="checkbox"
                checked={props.marcados.includes(o.valor)}
                disabled={o.desabilitada}
                onChange={(e) =>
                  props.aoMudar(
                    e.target.checked ? [...props.marcados, o.valor] : props.marcados.filter((x) => x !== o.valor),
                  )
                }
              />
              <span className="cartao-texto">
                <strong>{o.titulo}</strong>
                {o.detalhe ? <small>{o.detalhe}</small> : null}
              </span>
              <span className="cartao-marca" aria-hidden="true">
                <Desenho d={ICONE.check} tamanho={16} />
              </span>
            </label>
          ))}
        </div>
      ) : props.vazio ? (
        <p className="texto-suave">{props.vazio}</p>
      ) : null}
      {props.aviso ? (
        <small className="campo-aviso" role="alert">
          {props.aviso}
        </small>
      ) : null}
    </div>
  );
}
/** Interruptor sim/não (o "toggle" do documento do Rodrigo). */
export function Interruptor(props: {
  rotulo: string;
  ligado: boolean;
  aoMudar: (v: boolean) => void;
  textos?: [string, string];
  desabilitado?: boolean;
}) {
  return (
    <div className="interruptor-linha">
      <span className="rotulo-forte">{props.rotulo}</span>
      <Chave
        rotulo={props.rotulo}
        ligada={props.ligado}
        aoMudar={props.aoMudar}
        textos={props.textos ?? ["Sim", "Não"]}
        desabilitada={props.desabilitado}
      />
    </div>
  );
}

/** Número digitado com vírgula ou ponto; vazio = null. */
export function lerNumero(texto: string): number | null {
  const t = texto.trim().replace(/\./g, "").replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
export const escreverNumero = (n: number | null | undefined) =>
  n == null ? "" : n.toLocaleString("pt-BR", { maximumFractionDigits: 3, useGrouping: false });
