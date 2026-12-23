import { useState } from "react";
import { NIVEL_ROTULO } from "@cicluz/shared/dp/ocorrencias-catalogo.ts";
import { BotaoDeTexto } from "../../componentes/BotaoDeTexto.tsx";
import { LinhaDaLista, Numero } from "../../componentes/LinhaDaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { abrirOcorrencias, catalogo, useVersao } from "../ocorrencias-painel/fonte.ts";
import { plural, type EstadoCatalogo } from "../ocorrencias-painel/regras.ts";
import * as R from "./regras.ts";

// Painel no alto de DES - Tipos de Ocorrência (pedido do Marco, 10/12/2026): Como funciona · Resumo do catálogo (ativos, sem nível e
// repetidos em âmbar) · Catálogo por grupo A–E, cada grupo com as categorias e a escada de medidas dos níveis usados. A lista de
// sempre (com Novo Cadastro, editar e desativar) e o painel "Escada por reincidência" (onde a escada é editada) continuam logo abaixo.

function ComoFunciona({ aberto, mudar, abrirEscada }: { aberto: boolean; mudar: () => void; abrirEscada: () => void }) {
  return (
    <SecaoLista
      titulo="Como funciona"
      corpoId="tipos-como-funciona"
      escondido={!aberto}
      acao={
        <BotaoDeTexto
          texto={aberto ? "Esconder o passo a passo" : "Ver o passo a passo"}
          acao={mudar}
          aberto={aberto}
          controla="tipos-como-funciona"
        />
      }
    >
      <LinhaDaLista
        icone="lista"
        titulo="1. Cadastre cada tipo com grupo, categoria e subcategoria"
        texto="Grupos A a D são de disciplina (com punição); o grupo E guarda os registros sem punição (férias, licença, atestado…)."
      />
      <LinhaDaLista
        icone="escada"
        titulo="2. Defina o nível: Leve, Médio ou Grave"
        texto="O nível escolhe a escada. Sem nível, o lançamento não sugere a próxima medida."
        direita={<BotaoDeTexto texto="Ver a escada" acao={abrirEscada} />}
      />
      <LinhaDaLista
        icone="documento"
        titulo="3. O lançamento usa este cadastro"
        texto="Em DES - Ocorrências, a pessoa escolhe tipo, categoria e subcategoria; a escada sugere a medida pelas anteriores da mesma categoria e nível. Nada é aplicado sozinho."
        direita={<BotaoDeTexto texto="Abrir DES - Ocorrências" acao={abrirOcorrencias} />}
      />
    </SecaoLista>
  );
}

function Resumo({ r, semGrupo }: { r: R.ResumoDoCatalogo; semGrupo: number }) {
  return (
    <SecaoLista titulo="Resumo">
      <LinhaDaLista
        icone="lista"
        titulo="Cadastros ativos"
        texto={
          r.diferentes +
          " diferentes (tipo, categoria e subcategoria)" +
          (r.inativos ? " · " + r.inativos + " inativos guardados" : "")
        }
        direita={<Numero valor={r.ativos} />}
      />
      <LinhaDaLista
        icone="alerta"
        titulo="Sem nível"
        texto={
          r.semNivel
            ? "A escada não sugere nada para estes. Abra o cadastro e escolha Leve, Médio ou Grave."
            : "Todos os cadastros ativos têm nível."
        }
        direita={<Numero valor={r.semNivel} alerta />}
      />
      <LinhaDaLista
        icone="alerta"
        titulo="Repetidos"
        texto={
          r.repetidos
            ? "Cadastros ativos com o mesmo tipo, categoria e subcategoria de outro. Confira e desative os que sobram."
            : "Nenhum cadastro repetido."
        }
        direita={<Numero valor={r.repetidos} alerta />}
      />
      {semGrupo ? (
        <LinhaDaLista
          icone="alerta"
          titulo="Sem grupo"
          texto="Cadastro antigo sem grupo: não aparece no catálogo por grupo."
          direita={<Numero valor={semGrupo} alerta />}
        />
      ) : null}
    </SecaoLista>
  );
}

function Grupo({ g, cat }: { g: R.GrupoDoCatalogo; cat: EstadoCatalogo }) {
  return (
    <SecaoLista
      titulo={"Grupo " + g.titulo}
      contagem={{ total: g.ativos, um: "cadastro ativo", varios: "cadastros ativos" }}
    >
      {g.categorias.length ? (
        g.categorias.map((c) => (
          <LinhaDaLista
            key={c.nome}
            icone="documento"
            titulo={c.nome}
            texto={
              plural(c.subcategorias, "subcategoria", "subcategorias") + " · " + c.tipos.join(", ") + " · " + c.niveis
            }
            direita={<Numero valor={c.cadastros} />}
          />
        ))
      ) : (
        <div className="compras-vazio">
          <b>Nenhum cadastro neste grupo.</b>
        </div>
      )}
      {g.grupo === "E" ? (
        <LinhaDaLista icone="ok" titulo="Sem escada" texto="Registros sem punição não contam para a reincidência." />
      ) : (
        g.niveisDaEscada.map((n) => (
          <LinhaDaLista
            key={n}
            icone="escada"
            titulo={"Escada " + NIVEL_ROTULO[n] + " (" + R.meses(cat.periodos[n]) + ")"}
            texto={R.textoDaEscada(cat.escala[n].passos) + (cat.escala[n].padrao ? " · padrão" : "")}
          />
        ))
      )}
      {g.semNivel && g.categorias.length ? (
        <LinhaDaLista
          icone="alerta"
          titulo={plural(g.semNivel, "cadastro sem nível", "cadastros sem nível")}
          texto="Sem nível, a escada não vale para eles."
          direita={<Numero valor={g.semNivel} alerta />}
        />
      ) : null}
    </SecaoLista>
  );
}

/** abrirEscada: abre o painel "Escada por reincidência" da tela e rola até ele. */
export function PainelTipos({ abrirEscada }: { abrirEscada: () => void }) {
  useVersao();
  const cat = catalogo();
  const [comoFunciona, setComoFunciona] = useState<boolean | null>(null);
  if (!cat)
    return (
      <p className="profiles-note" role="status">
        Carregando o resumo dos tipos de ocorrência…
      </p>
    );
  const r = R.resumoDoCatalogo(cat.linhas);
  const aberto = comoFunciona ?? r.ativos === 0;
  return (
    <>
      <ComoFunciona aberto={aberto} mudar={() => setComoFunciona(!aberto)} abrirEscada={abrirEscada} />
      {cat.linhas.length ? <Resumo r={r} semGrupo={R.semGrupo(cat.linhas)} /> : null}
      {r.ativos ? R.gruposDoCatalogo(cat.linhas).map((g) => <Grupo key={g.grupo} g={g} cat={cat} />) : null}
    </>
  );
}
