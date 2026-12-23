import { Fragment, useLayoutEffect } from "react";
import { GRUPO_ROTULO, GRUPOS, NIVEL_ROTULO, type Nivel } from "@cicluz/shared/dp/ocorrencias-catalogo.ts";
import { Chave, Linha, LinhaDe, Quadro, Secao, valorInicial } from "../../componentes/JanelaDoSite.tsx";
import { site } from "../../site/globais.ts";
import { useLoja } from "../../site/loja.ts";
import { CATEGORIAS } from "../documentos/categorias.ts";
import { TIPOS } from "../ocorrencias/regras.ts";
import type { Controle } from "./controle.ts";
import { niveisDoGrupo, NOVA, umaLinha } from "./formulario-regras.ts";
import { categoriaPorId, categoriasAtivas } from "./listaDoDp.ts";

// O cadastro de DES - Tipos de Ocorrência, linha por linha (padrão da Nova Transferência, 27/11/2026): grupos com o título acima e quadro
// de linhas com o nome à esquerda e o valor à direita. Vai no <form> que o site leva para a janela de edição.

type Opcao = { id: string; nome: string };
type ComNome = { id: string; name: string; active: boolean };
const inativa = (x: ComNome): Opcao => ({ id: x.id, nome: x.name + (x.active ? "" : " (inativa)") });
/** As ativas e a do cadastro aberto, mesmo que tenha saído da lista. */
const comPropria = (ativas: ComNome[], propria: ComNome | null | undefined) =>
  [...ativas, ...(propria && !ativas.some((x) => x.id === propria.id) ? [propria] : [])].map(inativa);

export function Formulario({ ctl, form }: { ctl: Controle; form: HTMLFormElement }) {
  const { abertura } = useLoja(ctl.loja);
  // Nada até a primeira abertura; depois, os campos nascem de novo a cada uma.
  return abertura ? <Campos key={abertura} ctl={ctl} form={form} /> : null;
}

function Campos({ ctl, form }: { ctl: Controle; form: HTMLFormElement }) {
  const { campos: f, propria, orientacao, erro, salvando } = useLoja(ctl.loja);
  const cat = categoriaPorId(f.cat);
  const novaCategoria = f.cat === NOVA;
  const novaSubcategoria = f.sub === NOVA;
  // O ícone de cada linha é do site; as linhas dos nomes novos entram depois de aberta a janela.
  useLayoutEffect(() => {
    site().CicluzComprasUI?.iconarLinhas?.(form);
  }, [form, novaCategoria, novaSubcategoria]);
  const vazioDaSubcategoria = cat
    ? "Selecione a subcategoria"
    : novaCategoria
      ? "Cadastre a subcategoria abaixo"
      : "Escolha a categoria primeiro";
  return (
    <>
      <Secao titulo="Dados do tipo de ocorrência">
        <Quadro>
          <LinhaDe rotulo="Tipo de ocorrência *">
            <select value={f.tipo} onChange={(e) => ctl.escolherTipo(e.currentTarget.value)}>
              <Opcoes vazio="Selecione o tipo" lista={TIPOS.map(([t]) => ({ id: t, nome: t }))} />
            </select>
          </LinhaDe>
          <LinhaDe rotulo="Grupo *">
            <select value={f.grupo} onChange={(e) => ctl.escolherGrupo(e.currentTarget.value as typeof f.grupo)}>
              <Opcoes vazio="Selecione o grupo" lista={GRUPOS.map((g) => ({ id: g, nome: GRUPO_ROTULO[g] }))} />
            </select>
          </LinhaDe>
          <LinhaDe rotulo="Nome da categoria *">
            <select value={f.cat} onChange={(e) => ctl.escolherCategoria(e.currentTarget.value)}>
              <Opcoes
                vazio="Selecione a categoria"
                lista={comPropria(categoriasAtivas(), categoriaPorId(propria.cat))}
              />
              <option value={NOVA}>+ Cadastrar nova categoria</option>
            </select>
          </LinhaDe>
          {novaCategoria ? (
            <LinhaDe rotulo="Nome da nova categoria *">
              <NomeNovo ctl={ctl} qual="categoria" />
            </LinhaDe>
          ) : null}
          <LinhaDe rotulo="Subcategoria *">
            <select value={f.sub} onChange={(e) => ctl.campo({ sub: e.currentTarget.value })}>
              <Opcoes
                vazio={vazioDaSubcategoria}
                lista={comPropria(
                  cat?.subs.filter((s) => s.active) ?? [],
                  cat?.subs.find((s) => s.id === propria.sub),
                )}
              />
              {cat || novaCategoria ? <option value={NOVA}>+ Cadastrar nova subcategoria</option> : null}
            </select>
          </LinhaDe>
          {novaSubcategoria ? (
            <LinhaDe rotulo="Nome da nova subcategoria *">
              <NomeNovo ctl={ctl} qual="subcategoria" />
            </LinhaDe>
          ) : null}
          <LinhaDe rotulo="Tipo de documento *">
            <select value={f.doc} onChange={(e) => ctl.campo({ doc: e.currentTarget.value })}>
              <Opcoes
                vazio="Selecione o documento"
                lista={[
                  ...CATEGORIAS.map((d) => ({ id: d.id, nome: d.name })),
                  { id: "none", nome: "Sem documento associado (anexar o assinado)" },
                ]}
              />
            </select>
          </LinhaDe>
          <Linha rotulo="Situação do cadastro">
            <Chave
              titulo="Situação do cadastro"
              ligada={f.ativo}
              textos={["Ativo", "Inativo"]}
              aoMudar={(ativo) => ctl.campo({ ativo })}
            />
          </Linha>
        </Quadro>
        <p className="profiles-note">
          Cadastro inativo continua guardado. O grupo E (registros sem punição) aceita declaração, falta justificada,
          férias, afastamento, retorno de afastamento, licença, falta legal e reconhecimento; os seis últimos só existem
          nele.
        </p>
      </Secao>
      <Secao titulo="Configurações adicionais">
        <Quadro>
          <LinhaDe rotulo="Nível">
            <select value={f.nivel} onChange={(e) => ctl.campo({ nivel: e.currentTarget.value as Nivel | "" })}>
              <Opcoes
                vazio="Não definido"
                lista={niveisDoGrupo(f.grupo).map((n) => ({ id: n, nome: NIVEL_ROTULO[n] }))}
              />
            </select>
          </LinhaDe>
          <Linha rotulo="Exige revisão pelo DP">
            <Chave
              titulo="Exige revisão pelo DP"
              ligada={f.needsDP}
              textos={["Sim", "Não"]}
              aoMudar={(needsDP) => ctl.campo({ needsDP })}
            />
          </Linha>
          <Linha rotulo="Exige revisão jurídica">
            <Chave
              titulo="Exige revisão jurídica"
              ligada={f.needsLegal}
              textos={["Sim", "Não"]}
              aoMudar={(needsLegal) => ctl.campo({ needsLegal })}
            />
          </Linha>
          <LinhaDe rotulo="Orientação recomendada">
            <input
              maxLength={1000}
              ref={(n) => {
                ctl.textos.orientacao.current = n;
                // Texto livre: a regra global de nomes não mexe nas letras.
                valorInicial(umaLinha(orientacao), true)(n);
              }}
            />
          </LinhaDe>
        </Quadro>
        <p className="profiles-note">
          Leve, Médio e Grave escolhem a escada por reincidência (só sugere a próxima medida). Registro e Positiva são
          do grupo E, sem punição. Nada aqui define prazo jurídico.
        </p>
      </Secao>
      <p className="uniforms-wide profiles-error" role="alert">
        {erro}
      </p>
      <div className="uniforms-wide actions">
        <button className="btn ghost" type="button" onClick={ctl.fechar}>
          Cancelar
        </button>
        <button className="btn" type="submit" disabled={salvando}>
          Salvar
        </button>
      </div>
    </>
  );
}

/** O nome novo não é controlado (o site formata o texto ao sair do campo); className e aria-label vêm da linha (LinhaDe). */
const NomeNovo = ({ ctl, qual, ...daLinha }: { ctl: Controle; qual: "categoria" | "subcategoria" }) => (
  <input
    {...daLinha}
    maxLength={80}
    ref={(n) => {
      ctl.textos[qual].current = n;
      valorInicial(ctl.nomesNovos[qual])(n);
    }}
    onInput={(e) => {
      ctl.nomesNovos[qual] = e.currentTarget.value;
    }}
  />
);

const Opcoes = ({ vazio, lista }: { vazio: string; lista: Opcao[] }) => (
  <Fragment>
    <option value="">{vazio}</option>
    {lista.map((o) => (
      <option key={o.id} value={o.id}>
        {o.nome}
      </option>
    ))}
  </Fragment>
);
