import {
  Acoes,
  Botao,
  CampoArea,
  CampoDinheiro,
  CampoLista,
  CampoNumero,
  CampoTexto,
  Conjunto,
  Erro,
  Interruptor,
  Item,
  Janela,
  Lista,
  Nota,
  Secao,
  Subtitulo,
} from "@cicluz/pecas-contrato";
import { Clientes, Fornecedores as F, type Fornecedores } from "@cicluz/shared";
import { useState } from "react";
import { ListaAtividades } from "./ListaAtividades";

// Tipos de contrato (modelos), 16/11/2026 (Rodrigo): cláusulas, atividades, valores e campos prontos que um contrato copia quando o tipo é
// escolhido. O sistema não escreve cláusula nenhuma: só guarda o texto que a empresa aprovou. A versão sobe quando o conteúdo muda. A mesma
// janela no /novo e no cadastro de cliente do site; quem abre diz como se grava.
type Modelo = Fornecedores.ModeloContrato;
/** Grava um tipo (novo ou já existente) e devolve a lista atualizada; erro = exceção com o que dizer à pessoa. */
export type GravarModelo = (m: Modelo, novo: boolean) => Promise<Modelo[]>;

export function JanelaDeTipos(p: {
  modelos: readonly Modelo[];
  despesas: readonly Fornecedores.NoDeGrupo[];
  podeEditar: boolean;
  gravar: GravarModelo;
  aoMudar: (modelos: Modelo[]) => void;
  aoFechar: () => void;
}) {
  const [editando, setEditando] = useState<{ m: Modelo; novo: boolean } | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const emOrdem = [...p.modelos].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  async function gravar(m: Modelo, novo: boolean): Promise<string> {
    const falta = F.validarModelo(m, p.modelos);
    if (falta) return falta;
    try {
      p.aoMudar(await p.gravar(m, novo));
      return "";
    } catch (e) {
      return e instanceof Error ? e.message : "Não foi possível salvar.";
    }
  }
  async function alternar(m: Modelo) {
    setOcupado(true);
    setErro(await gravar({ ...m, ativo: !m.ativo }, false));
    setOcupado(false);
  }

  return (
    <>
      <Janela titulo="Tipos de contrato (modelos)" aoFechar={p.aoFechar}>
        <Secao titulo="Tipos de contrato">
          {p.modelos.length ? (
            <Lista rotulo="Tipos de contrato">
              {emOrdem.map((m) => (
                <Item
                  key={m.id}
                  inativo={!m.ativo}
                  titulo={m.nome + (m.ativo ? "" : " (inativo)")}
                  detalhe={`Versão ${m.versao} · ${m.clausulas.length} cláusula(s) · ${m.incluidas.length} incluída(s) · ${m.excluidas.length} não incluída(s)`}
                >
                  {p.podeEditar ? (
                    <>
                      <Botao
                        icone="editar"
                        rotulo={"Editar o tipo " + m.nome}
                        aoTocar={() => setEditando({ m, novo: false })}
                      >
                        Editar
                      </Botao>
                      <Botao
                        desabilitado={ocupado}
                        rotulo={(m.ativo ? "Inativar" : "Reativar") + " o tipo " + m.nome}
                        aoTocar={() => void alternar(m)}
                      >
                        {m.ativo ? "Inativar" : "Reativar"}
                      </Botao>
                    </>
                  ) : null}
                </Item>
              ))}
            </Lista>
          ) : (
            <Nota>Nenhum tipo de contrato cadastrado.</Nota>
          )}
          <Erro>{erro}</Erro>
          <Nota>
            O contrato guarda uma cópia do modelo no momento em que ele é escolhido: mudar o modelo depois não altera
            contratos que já foram feitos.
          </Nota>
          {p.podeEditar ? (
            <Acoes>
              <Botao icone="adicionar" aoTocar={() => setEditando({ m: F.modeloVazio(), novo: true })}>
                Novo tipo de contrato
              </Botao>
            </Acoes>
          ) : null}
        </Secao>
      </Janela>
      {editando ? (
        <Janela
          titulo={editando.novo ? "Novo tipo de contrato" : "Editar tipo de contrato"}
          aoFechar={() => setEditando(null)}
          confirmar={{ rotulo: "Salvar tipo", aoConfirmar: () => gravar(editando.m, editando.novo) }}
        >
          <EditorDeModelo m={editando.m} despesas={p.despesas} aoMudar={(m) => setEditando({ ...editando, m })} />
        </Janela>
      ) : null}
    </>
  );
}

function EditorDeModelo(p: { m: Modelo; despesas: readonly Fornecedores.NoDeGrupo[]; aoMudar: (m: Modelo) => void }) {
  const m = p.m;
  const mudar = (x: Partial<Modelo>) => p.aoMudar({ ...m, ...x });
  const trocar = <T,>(lista: readonly T[], i: number, x: Partial<T>) =>
    lista.map((y, j) => (j === i ? { ...y, ...x } : y));
  const sem = <T,>(lista: readonly T[], i: number) => lista.filter((_, j) => j !== i);
  return (
    <>
      <Secao titulo="Identificação">
        <CampoTexto rotulo="Nome do tipo de contrato *" valor={m.nome} max={80} aoMudar={(nome) => mudar({ nome })} />
        <CampoArea rotulo="Descrição" valor={m.descricao} max={1000} aoMudar={(descricao) => mudar({ descricao })} />
      </Secao>
      <Secao titulo="Cláusulas" sub="Escreva só o texto aprovado pela empresa. O sistema não cria cláusulas.">
        {m.clausulas.map((c, i) => (
          <Conjunto key={i} rotulo={"Cláusula " + (i + 1)}>
            <CampoTexto
              rotulo={"Título da cláusula " + (i + 1) + " (opcional)"}
              valor={c.titulo}
              max={120}
              aoMudar={(titulo) => mudar({ clausulas: trocar(m.clausulas, i, { titulo }) })}
            />
            <CampoArea
              linhas={4}
              max={4000}
              rotulo={"Texto da cláusula " + (i + 1)}
              valor={c.texto}
              aoMudar={(texto) => mudar({ clausulas: trocar(m.clausulas, i, { texto }) })}
            />
            <Botao
              tom="perigo"
              aoTocar={() => mudar({ clausulas: sem(m.clausulas, i) })}
            >{`Excluir cláusula ${i + 1}`}</Botao>
          </Conjunto>
        ))}
        <Acoes>
          <Botao icone="adicionar" aoTocar={() => mudar({ clausulas: [...m.clausulas, { titulo: "", texto: "" }] })}>
            Adicionar cláusula
          </Botao>
        </Acoes>
      </Secao>
      <Secao titulo="Atividades e responsabilidades">
        <Subtitulo>Incluídas no contrato</Subtitulo>
        <ListaAtividades
          incluidas
          itens={m.incluidas}
          outra={m.excluidas}
          despesas={p.despesas}
          aoMudar={(incluidas) => mudar({ incluidas })}
        />
        <Subtitulo>Não incluídas no contrato</Subtitulo>
        <ListaAtividades
          incluidas={false}
          itens={m.excluidas}
          outra={m.incluidas}
          despesas={p.despesas}
          aoMudar={(excluidas) => mudar({ excluidas })}
        />
      </Secao>
      <Secao titulo="Valores, vigência e renovação">
        <CampoDinheiro
          rotulo="Valor (R$)"
          centavos={m.valorCentavos ?? 0}
          aoMudar={(v) => mudar({ valorCentavos: v || null })}
        />
        <CampoLista
          rotulo="Tipo de recorrência"
          valor={m.recorrencia}
          vazio="Não definida"
          opcoes={Clientes.RECORRENCIAS_CONTRATO.filter(([id]) => id !== "personalizado")}
          aoMudar={(recorrencia) => mudar({ recorrencia })}
        />
        <CampoNumero
          rotulo="Vigência (meses)"
          inteiro
          placeholder="Ex.: 12"
          valor={m.vigenciaMeses ? String(m.vigenciaMeses) : ""}
          aoMudar={(v) => mudar({ vigenciaMeses: v ? Number(v.slice(0, 3)) : null })}
        />
        <CampoLista
          rotulo="Renovação"
          valor={m.renovacao}
          opcoes={Clientes.RENOVACOES_CONTRATO}
          aoMudar={(renovacao) => mudar({ renovacao })}
        />
      </Secao>
      <Secao
        titulo="Campos adicionais do contrato"
        sub="Informações a preencher no cadastro quando este modelo for escolhido (texto, data, número ou valor)."
      >
        {m.camposAdicionais.map((c, i) => (
          <Conjunto key={c.id} rotulo={"Campo adicional " + (i + 1)}>
            <CampoTexto
              rotulo={"Nome do campo adicional " + (i + 1)}
              valor={c.rotulo}
              max={60}
              aoMudar={(rotulo) => mudar({ camposAdicionais: trocar(m.camposAdicionais, i, { rotulo }) })}
            />
            <CampoLista
              rotulo={"Tipo do campo adicional " + (i + 1)}
              valor={c.tipo}
              opcoes={Clientes.TIPOS_CAMPO_ADICIONAL}
              aoMudar={(tipo) => mudar({ camposAdicionais: trocar(m.camposAdicionais, i, { tipo }) })}
            />
            <Interruptor
              rotulo="Obrigatório"
              ligado={Boolean(c.obrigatorio)}
              aoMudar={(obrigatorio) => mudar({ camposAdicionais: trocar(m.camposAdicionais, i, { obrigatorio }) })}
            />
            <Botao
              tom="perigo"
              aoTocar={() => mudar({ camposAdicionais: sem(m.camposAdicionais, i) })}
            >{`Excluir campo adicional ${i + 1}`}</Botao>
          </Conjunto>
        ))}
        <Acoes>
          <Botao
            icone="adicionar"
            aoTocar={() =>
              mudar({
                camposAdicionais: [
                  ...m.camposAdicionais,
                  { id: F.novoId("ca"), rotulo: "", tipo: "texto", obrigatorio: false },
                ],
              })
            }
          >
            Adicionar campo adicional
          </Botao>
        </Acoes>
      </Secao>
    </>
  );
}
