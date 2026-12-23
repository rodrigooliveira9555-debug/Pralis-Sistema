import { Fornecedores as F, type Fornecedores } from "@cicluz/shared";
import { useState } from "react";
import { chamarApi } from "../../../api/cliente";
import { Janela } from "../../../componentes/Arvore";
import { EscolhaVarias, Interruptor } from "../../../componentes/Campos";
import { CampoTexto } from "../../patrimonio/campos";
import { Secao } from "../../produto/Partes";
import { CampoMascara, mascaraTelefone } from "../campos";
import { CampoAniversario } from "./CampoAniversario";

// Categoria Serviço: as funções do prestador (várias, de uma lista só para todos os fornecedores) e os prestadores 2, 3… (16/11/2026, Rodrigo).
type Funcao = Fornecedores.FuncaoPrestador;
type Prestador = Fornecedores.Prestador;
const mensagem = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível salvar.");

export function FuncoesDoPrestador(p: {
  numero: number;
  funcoes: readonly Funcao[];
  marcadas: string[];
  podeEditar: boolean;
  aoMudar: (ids: string[]) => void;
  aoMudarFuncoes: (funcoes: Funcao[]) => void;
}) {
  const [janela, setJanela] = useState<"" | "nova" | "gerenciar">("");
  return (
    <>
      <EscolhaVarias
        rotulo={"Funções do prestador " + p.numero + " (pode marcar várias)"}
        opcoes={p.funcoes
          .filter((f) => f.ativa || p.marcadas.includes(f.id))
          .map((f) => ({ valor: f.id, titulo: f.nome }))}
        marcados={p.marcadas}
        aoMudar={p.aoMudar}
        vazio="Nenhuma função cadastrada."
      />
      {p.podeEditar ? (
        <div className="item-acoes">
          <button
            type="button"
            className="botao"
            aria-label={"Acrescentar função para o prestador " + p.numero}
            onClick={() => setJanela("nova")}
          >
            Acrescentar opção
          </button>
          <button
            type="button"
            className="botao"
            aria-label={"Gerenciar funções (prestador " + p.numero + ")"}
            onClick={() => setJanela("gerenciar")}
          >
            Gerenciar funções
          </button>
        </div>
      ) : null}
      {janela ? (
        <JanelaDeFuncoes
          funcoes={p.funcoes}
          comecaNova={janela === "nova"}
          aoFechar={() => setJanela("")}
          aoMudar={p.aoMudarFuncoes}
          aoCriar={(id) => {
            if (!p.marcadas.includes(id)) p.aoMudar([...p.marcadas, id]);
            setJanela("");
          }}
        />
      ) : null}
    </>
  );
}

function JanelaDeFuncoes(p: {
  funcoes: readonly Funcao[];
  comecaNova: boolean;
  aoFechar: () => void;
  aoMudar: (funcoes: Funcao[]) => void;
  aoCriar: (id: string) => void;
}) {
  const [nova, setNova] = useState("");
  const [editando, setEditando] = useState<Funcao | null>(null);
  const [excluir, setExcluir] = useState<Funcao | null>(null);
  const [aviso, setAviso] = useState<{ erro: boolean; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function pedir(caminho: string, metodo: "POST" | "PUT" | "DELETE", corpo?: unknown): Promise<Funcao[] | null> {
    setOcupado(true);
    setAviso(null);
    try {
      const r = await chamarApi<Funcao[]>("/funcoes-prestador" + caminho, {
        metodo,
        ...(corpo === undefined ? {} : { corpo }),
      });
      p.aoMudar(r);
      return r;
    } catch (e) {
      setAviso({ erro: true, texto: mensagem(e) });
      return null;
    } finally {
      setOcupado(false);
    }
  }
  async function criar() {
    const falta = F.validarFuncao(nova, []);
    if (falta) return setAviso({ erro: true, texto: falta });
    const r = await pedir("", "POST", { nome: nova });
    const feita = r && F.funcaoIgual(r, nova.replace(/\s+/g, " ").trim());
    if (feita) p.aoCriar(feita.id);
  }
  async function salvarEdicao() {
    if (!editando) return;
    const r = await pedir("/" + encodeURIComponent(editando.id), "PUT", { nome: editando.nome, ativa: editando.ativa });
    if (r) {
      setEditando(null);
      setAviso({ erro: false, texto: "Função salva." });
    }
  }
  async function confirmarExclusao() {
    if (!excluir) return;
    const alvo = excluir;
    const r = await pedir("/" + encodeURIComponent(alvo.id), "DELETE");
    if (!r) return;
    setExcluir(null);
    setAviso({
      erro: false,
      texto: r.some((f) => f.id === alvo.id)
        ? '"' + alvo.nome + '" está em uso e ficou inativa: ela sai das opções, e quem já usa continua com ela.'
        : "Função excluída.",
    });
  }
  const caixaNova = (
    <>
      <CampoTexto rotulo="Nova função" valor={nova} max={60} aoMudar={setNova} />
      <div className="item-acoes">
        <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => void criar()}>
          Salvar função
        </button>
      </div>
    </>
  );
  return (
    <Janela
      titulo={p.comecaNova ? "Acrescentar função" : "Funções do prestador"}
      aberta
      aoFechar={p.aoFechar}
      rodape={
        <button type="button" className="botao" onClick={p.aoFechar}>
          Fechar
        </button>
      }
    >
      {aviso ? (
        <p className={aviso.erro ? "aviso aviso-erro" : "aviso aviso-ok"} role={aviso.erro ? "alert" : "status"}>
          {aviso.texto}
        </p>
      ) : null}
      {p.comecaNova ? (
        caixaNova
      ) : editando ? (
        <>
          <Interruptor
            rotulo="Situação da função"
            textos={["Ativa", "Inativa"]}
            ligado={editando.ativa}
            aoMudar={(ativa) => setEditando({ ...editando, ativa })}
          />
          <p className="texto-suave">Função inativa sai das opções. Nada é apagado.</p>
          <CampoTexto
            rotulo="Nome da função *"
            valor={editando.nome}
            max={60}
            aoMudar={(nome) => setEditando({ ...editando, nome })}
          />
          <div className="item-acoes">
            <button type="button" className="botao" onClick={() => setEditando(null)}>
              Cancelar
            </button>
            <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => void salvarEdicao()}>
              Salvar função
            </button>
          </div>
        </>
      ) : excluir ? (
        <>
          <p>
            Excluir "{excluir.nome}"? Se algum fornecedor usa, ela só fica inativa; sem uso, sai de vez e não dá para
            desfazer.
          </p>
          <div className="item-acoes">
            <button type="button" className="botao" onClick={() => setExcluir(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao botao-perigo"
              disabled={ocupado}
              onClick={() => void confirmarExclusao()}
            >
              Excluir função
            </button>
          </div>
        </>
      ) : (
        <>
          <ul className="lista" aria-label="Funções">
            {[...p.funcoes]
              .sort((a, b) => Number(b.ativa) - Number(a.ativa) || a.nome.localeCompare(b.nome, "pt-BR"))
              .map((f) => (
                <li key={f.id} className={f.ativa ? "item" : "item item-inativo"}>
                  <div className="item-principal">
                    <strong>{f.nome}</strong>
                    <small>{f.ativa ? "Ativa" : "Inativa"}</small>
                  </div>
                  <div className="item-acoes">
                    <button
                      type="button"
                      className="botao"
                      aria-label={"Editar a função " + f.nome}
                      onClick={() => setEditando(f)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="botao botao-perigo"
                      aria-label={"Excluir a função " + f.nome}
                      onClick={() => setExcluir(f)}
                    >
                      Excluir
                    </button>
                  </div>
                </li>
              ))}
          </ul>
          {caixaNova}
        </>
      )}
    </Janela>
  );
}

/** Um prestador além do primeiro. */
export function QuadroPrestador(p: {
  numero: number;
  p: Prestador;
  aoMudar: (x: Prestador) => void;
  aoRemover: () => void;
  children: React.ReactNode;
}) {
  const x = p.p;
  return (
    <Secao titulo={"Prestador " + p.numero}>
      <CampoTexto rotulo="Nome do prestador *" valor={x.nome} max={120} aoMudar={(nome) => p.aoMudar({ ...x, nome })} />
      <CampoMascara
        rotulo="WhatsApp do prestador"
        tipo="tel"
        valor={x.whatsapp}
        mascara={mascaraTelefone}
        max={15}
        placeholder="(00) 00000-0000"
        aoMudar={(whatsapp) => p.aoMudar({ ...x, whatsapp })}
      />
      <CampoAniversario
        rotulo="Aniversário"
        valor={x.aniversario}
        aoMudar={(aniversario) => p.aoMudar({ ...x, aniversario })}
      />
      <CampoTexto
        rotulo="E-mail do prestador"
        valor={x.email}
        max={160}
        aoMudar={(email) => p.aoMudar({ ...x, email })}
      />
      {p.children}
      <div className="item-acoes">
        <button type="button" className="botao botao-perigo" onClick={p.aoRemover}>
          Remover prestador
        </button>
      </div>
    </Secao>
  );
}
