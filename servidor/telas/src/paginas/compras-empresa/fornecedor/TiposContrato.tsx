import { Clientes, Fornecedores as F, type Fornecedores } from "@cicluz/shared";
import { useState } from "react";
import { chamarApi, ErroApi } from "../../../api/cliente";
import { Janela } from "../../../componentes/Arvore";
import { Interruptor } from "../../../componentes/Campos";
import { CampoArea, CampoLista, CampoNumero, CampoTexto } from "../../patrimonio/campos";
import { Secao } from "../../produto/Partes";
import { CampoDinheiro } from "../campos";
import { ListaAtividades } from "./ListaAtividades";

// Tipos de contrato (modelos), 16/11/2026 (Rodrigo): cláusulas, atividades, valores e campos prontos que um contrato copia quando o tipo é
// escolhido. O sistema não escreve cláusula nenhuma: só guarda o texto que a empresa aprovou. A versão sobe quando o conteúdo muda.
type Modelo = Fornecedores.ModeloContrato;
const mensagem = (e: unknown) => (e instanceof ErroApi || e instanceof Error ? e.message : "Não foi possível salvar.");

export function JanelaTiposContrato(p: {
  modelos: readonly Modelo[];
  despesas: readonly Fornecedores.NoDeGrupo[];
  podeEditar: boolean;
  aoMudar: (modelos: Modelo[]) => void;
  aoFechar: () => void;
}) {
  const [editando, setEditando] = useState<{ m: Modelo; novo: boolean } | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function gravar(m: Modelo, novo: boolean) {
    const falta = F.validarModelo(m, p.modelos);
    if (falta) return setErro(falta);
    setOcupado(true);
    setErro("");
    try {
      const { id, ...corpo } = m;
      const r = await chamarApi<{ modelos: Modelo[] }>(
        novo ? "/modelos-contrato" : "/modelos-contrato/" + encodeURIComponent(id),
        { metodo: novo ? "POST" : "PUT", corpo },
      );
      p.aoMudar(r.modelos);
      setEditando(null);
    } catch (e) {
      setErro(mensagem(e));
    } finally {
      setOcupado(false);
    }
  }
  const fechar = () => {
    setErro("");
    if (editando) setEditando(null);
    else p.aoFechar();
  };
  const avisoErro = erro ? (
    <p className="aviso aviso-erro" role="alert">
      {erro}
    </p>
  ) : null;

  if (editando)
    return (
      <Janela
        titulo={editando.novo ? "Novo tipo de contrato" : "Editar tipo de contrato"}
        aberta
        aoFechar={fechar}
        rodape={
          <>
            <button type="button" className="botao" onClick={fechar}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao botao-cheio"
              disabled={ocupado}
              onClick={() => void gravar(editando.m, editando.novo)}
            >
              {ocupado ? "Salvando…" : "Salvar tipo"}
            </button>
          </>
        }
      >
        <EditorDeModelo m={editando.m} despesas={p.despesas} aoMudar={(m) => setEditando({ ...editando, m })} />
        {avisoErro}
      </Janela>
    );
  return (
    <Janela
      titulo="Tipos de contrato (modelos)"
      aberta
      aoFechar={fechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={fechar}>
            Fechar
          </button>
          {p.podeEditar ? (
            <button
              type="button"
              className="botao botao-cheio"
              onClick={() => setEditando({ m: F.modeloVazio(), novo: true })}
            >
              Novo tipo de contrato
            </button>
          ) : null}
        </>
      }
    >
      {avisoErro}
      {p.modelos.length ? (
        <ul className="lista" aria-label="Tipos de contrato">
          {p.modelos.map((m) => (
            <li key={m.id} className={m.ativo ? "item" : "item item-inativo"}>
              <div className="item-principal">
                <strong>{m.nome + (m.ativo ? "" : " (inativo)")}</strong>
                <small>
                  Versão {m.versao} · {m.clausulas.length} cláusula(s) · {m.incluidas.length} incluída(s) ·{" "}
                  {m.excluidas.length} não incluída(s)
                </small>
              </div>
              {p.podeEditar ? (
                <div className="item-acoes">
                  <button
                    type="button"
                    className="botao"
                    aria-label={"Editar o tipo " + m.nome}
                    onClick={() => setEditando({ m, novo: false })}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="botao"
                    disabled={ocupado}
                    aria-label={(m.ativo ? "Inativar" : "Reativar") + " o tipo " + m.nome}
                    onClick={() => void gravar({ ...m, ativo: !m.ativo }, false)}
                  >
                    {m.ativo ? "Inativar" : "Reativar"}
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="texto-suave">Nenhum tipo de contrato cadastrado.</p>
      )}
      <p className="texto-suave">
        O contrato do fornecedor guarda uma cópia do modelo no momento em que ele é escolhido: mudar o modelo depois não
        altera contratos que já foram feitos.
      </p>
    </Janela>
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
        <CampoArea rotulo="Descrição" valor={m.descricao} aoMudar={(d) => mudar({ descricao: d.slice(0, 1000) })} />
      </Secao>
      <Secao titulo="Cláusulas" sub="Escreva só o texto aprovado pela empresa. O sistema não cria cláusulas.">
        {m.clausulas.map((c, i) => (
          <div key={i} className="compras-clausula" role="group" aria-label={"Cláusula " + (i + 1)}>
            <CampoTexto
              rotulo={"Título da cláusula " + (i + 1) + " (opcional)"}
              valor={c.titulo}
              max={120}
              aoMudar={(titulo) => mudar({ clausulas: trocar(m.clausulas, i, { titulo }) })}
            />
            <CampoLongo
              rotulo={"Texto da cláusula " + (i + 1)}
              valor={c.texto}
              aoMudar={(texto) => mudar({ clausulas: trocar(m.clausulas, i, { texto }) })}
            />
            <button
              type="button"
              className="botao botao-perigo"
              onClick={() => mudar({ clausulas: sem(m.clausulas, i) })}
            >
              Excluir cláusula {i + 1}
            </button>
          </div>
        ))}
        <div className="item-acoes">
          <button
            type="button"
            className="botao"
            onClick={() => mudar({ clausulas: [...m.clausulas, { titulo: "", texto: "" }] })}
          >
            Adicionar cláusula
          </button>
        </div>
      </Secao>
      <Secao titulo="Atividades e responsabilidades">
        <h3 className="rotulo-forte">Incluídas no contrato</h3>
        <ListaAtividades
          incluidas
          itens={m.incluidas}
          outra={m.excluidas}
          despesas={p.despesas}
          aoMudar={(incluidas) => mudar({ incluidas })}
        />
        <h3 className="rotulo-forte">Não incluídas no contrato</h3>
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
        sub="Informações a preencher no fornecedor quando este modelo for escolhido (texto, data, número ou valor)."
      >
        {m.camposAdicionais.map((c, i) => (
          <div key={c.id} className="compras-clausula" role="group" aria-label={"Campo adicional " + (i + 1)}>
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
            <button
              type="button"
              className="botao botao-perigo"
              onClick={() => mudar({ camposAdicionais: sem(m.camposAdicionais, i) })}
            >
              Excluir campo adicional {i + 1}
            </button>
          </div>
        ))}
        <div className="item-acoes">
          <button
            type="button"
            className="botao"
            onClick={() =>
              mudar({
                camposAdicionais: [
                  ...m.camposAdicionais,
                  { id: F.novoId("ca"), rotulo: "", tipo: "texto", obrigatorio: false },
                ],
              })
            }
          >
            Adicionar campo adicional
          </button>
        </div>
      </Secao>
    </>
  );
}

/** Texto longo (até 4000 letras), que o campo de área comum corta em 2000. */
function CampoLongo(p: { rotulo: string; valor: string; aoMudar: (v: string) => void }) {
  return (
    <label className="campo">
      <span className="rotulo">{p.rotulo}</span>
      <textarea rows={4} maxLength={4000} value={p.valor} onChange={(e) => p.aoMudar(e.target.value)} />
    </label>
  );
}
