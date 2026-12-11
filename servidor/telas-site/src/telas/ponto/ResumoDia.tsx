import { LinhaDaLista, Numero } from "../../componentes/LinhaDaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { site } from "../../site/globais.ts";
import * as S from "./resumo.ts";

// Resumo do dia e filtro da lista do DES - Ponto Eletrônico (pedido do Marco, 10/12/2026). Peças do Quadro de Lotação e do Mapa da
// Loja (seção, linha de 52 px, âmbar no que pede atenção); o filtro usa os chips da barra do ponto (compras-chip, aria-pressed).

const abrirMapa = () => site().showMapaLoja?.();

export function ResumoDia({ r, titulo }: { r: S.ResumoDoDia; titulo: string }) {
  return (
    <SecaoLista
      titulo={titulo}
      acao={
        <button key="mapa" className="btn secondary" type="button" onClick={abrirMapa}>
          Ver no Mapa da Loja
        </button>
      }
    >
      <LinhaDaLista
        icone="pessoa"
        titulo="Escalados no dia"
        texto={r.folga ? r.folga + " de folga ou fora da escala." : "Todos com horário de trabalho."}
        direita={<Numero valor={r.escalados} />}
      />
      <LinhaDaLista
        icone="ok"
        titulo="Presentes"
        texto="Colaboradores com ao menos uma batida no dia. O Mapa da Loja conta por vaga do Quadro de Lotação."
        direita={<Numero valor={r.presentes} />}
      />
      <LinhaDaLista
        icone="relogio"
        titulo="Atrasos"
        texto="Entrada depois do previsto, além da tolerância."
        direita={<Numero valor={r.atrasos} alerta />}
      />
      <LinhaDaLista
        icone="alerta"
        titulo="Sem marcação"
        texto={
          r.aguardando
            ? r.aguardando + " ainda aguardando o arquivo do relógio (não conta aqui)."
            : "Escalados sem a batida esperada."
        }
        direita={<Numero valor={r.semMarcacao} alerta />}
      />
    </SecaoLista>
  );
}

export function FiltrosDoDia({
  filtro,
  mudar,
  busca,
  buscar,
  contagem,
}: {
  filtro: S.Filtro;
  busca: string;
  mudar: (f: S.Filtro) => void;
  buscar: (b: string) => void;
  contagem: Partial<Record<S.Filtro, number>>;
}) {
  return (
    <div className="ponto-lista-filtros">
      <div className="compras-chips" role="group" aria-label="Mostrar">
        {S.FILTROS.map(([v, t]) => (
          <button
            key={v}
            className={"compras-chip" + (filtro === v ? " ativo" : "")}
            type="button"
            aria-pressed={filtro === v}
            onClick={() => mudar(v)}
          >
            {t + (contagem[v] === undefined ? "" : " (" + contagem[v] + ")")}
          </button>
        ))}
      </div>
      <label className="compras-campo">
        <span className="compras-rotulo">Buscar</span>
        <input
          type="search"
          placeholder="Nome ou posto"
          aria-label="Buscar colaborador no ponto do dia"
          defaultValue={busca}
          onInput={(ev) => buscar(ev.currentTarget.value)}
        />
      </label>
    </div>
  );
}
