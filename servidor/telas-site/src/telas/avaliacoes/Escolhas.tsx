import { useState, type CSSProperties } from "react";
import { Botao, Svg } from "../../componentes/Basicos.tsx";
import { Erro } from "../../componentes/Mensagens.tsx";
import { ICONE } from "../../site/icones.ts";
import { site } from "../../site/globais.ts";
import { ACCENT } from "../../site/vista.ts";
import type { Navegacao, Passo } from "./controle.ts";
import { Botoes, CampoEscolha } from "./Pecas.tsx";
import { CRITERIOS, EQUIPE, GRUPOS_DO_INDIVIDUAL, type Categoria } from "./regras.ts";
import { ambientes, pessoasDoSetor, produtosAtivos, setores, type PessoaDoSetor } from "./site.ts";

// Antes dos critérios: o início, com as modalidades, e a escolha de quem ou do que será avaliado.

const COR = { "--card-color": ACCENT } as CSSProperties;

export function Inicio({ nav }: { nav: Navegacao }) {
  const [aberto, setAberto] = useState(true);
  const ir = (tela: "individual" | "equipe" | "geral" | "salvas") => () => nav.ir({ tela });
  const itens: [string, string, () => void][] = [
    ["individual", "Avaliação Individual", ir("individual")],
    ["equipe", "Avaliação em Equipe", ir("equipe")],
    ["geral", "Avaliação Geral", ir("geral")],
    ["setor", "Avaliação do setor", () => site().showAvaliacaoSetor?.()],
    ["salvas", "Avaliações salvas", ir("salvas")],
  ];
  return (
    <>
      <div className="form-note">
        Esboço funcional para o Rodrigo refinar: as avaliações usam os cadastros que já existem (Área/Setor, Cargos,
        Colaboradores, Compras e Patrimônio). Aqui só se marca o que está conforme ou não; nenhuma premiação é
        calculada.
      </div>
      <button
        className="avaliacoes-head"
        type="button"
        style={COR}
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
      >
        <span className="avaliacoes-head-icon">
          <Svg d={ICONE.aso} />
        </span>
        <span className="avaliacoes-head-title">
          <b>Avaliações</b>
          <small>Individual, em equipe e geral</small>
        </span>
      </button>
      <div className="docs-subcards" role="group" aria-label="Avaliações" style={COR} hidden={!aberto}>
        {itens.map(([modo, nome, abrir], i) => (
          <button key={modo} className="docs-sub-card" type="button" data-mode={modo} onClick={abrir}>
            <span className="docs-nav-index">{i + 1}</span>
            <span className="docs-sub-name">{nome}</span>
            <span className="card-arrow">›</span>
          </button>
        ))}
      </div>
    </>
  );
}

/** O setor e a pessoa dele, escolhida ou sorteada (Individual e Serviço). */
function EscolhaDaPessoa({
  nav,
  titulo,
  nota,
  continuar,
}: {
  nav: Navegacao;
  titulo: string;
  nota?: string;
  continuar: (setorId: string, pessoaId: string) => void;
}) {
  const [setorId, setSetorId] = useState("");
  const [pessoaId, setPessoaId] = useState("");
  // null: ainda não mexeu no setor (a tela abre sem o texto de ajuda).
  const [pessoas, setPessoas] = useState<PessoaDoSetor[] | null>(null);
  const [erro, setErro] = useState("");
  const ajuda = !pessoas
    ? ""
    : !setorId
      ? "Escolha o setor para ver os colaboradores vinculados."
      : pessoas.length
        ? pessoas.length +
          " colaborador(es) ativo(s) vinculado(s) ao setor (pelo cargo na Ficha de Cargos ou pela estrutura do cadastro)."
        : "Nenhum colaborador vinculado a este setor ainda. Vincule o cargo ao setor na Ficha de Cargos ou a estrutura no Cadastro Simples.";
  const sortear = () => {
    setErro("");
    if (!setorId) return setErro("Escolha o setor antes de sortear.");
    const lista = pessoasDoSetor(setorId);
    if (!lista.length) return setErro("Não há colaboradores neste setor para sortear.");
    setPessoaId(lista[Math.floor(Math.random() * lista.length)]!.id);
  };
  const seguir = () => {
    setErro("");
    if (!setorId) return setErro("Selecione o setor.");
    if (!pessoaId) return setErro("Selecione ou sorteie o colaborador.");
    continuar(setorId, pessoaId);
  };
  return (
    <>
      <div className="form-fields uniforms-form">
        <h3 className="uniforms-wide uniforms-heading">{titulo}</h3>
        <CampoEscolha
          nome="Setor *"
          convite="Selecione o setor"
          opcoes={setores()}
          valor={setorId}
          aoMudar={(id) => {
            setSetorId(id);
            setPessoaId("");
            setPessoas(id ? pessoasDoSetor(id) : []);
          }}
        />
        <CampoEscolha
          nome="Colaborador *"
          convite="Selecione o colaborador"
          opcoes={(pessoas || []).map((p) => [p.id, p.name + (p.jobName ? " · " + p.jobName : "")])}
          valor={pessoaId}
          aoMudar={setPessoaId}
        />
        <p className="profiles-note">{ajuda}</p>
        <Erro texto={erro} />
        {nota ? <p className="uniforms-wide profiles-note">{nota}</p> : null}
      </div>
      <Botoes>
        <Botao secundario onClick={sortear}>
          Sortear colaborador
        </Botao>
        <Botao secundario onClick={nav.voltar}>
          Voltar
        </Botao>
        <Botao onClick={seguir}>Continuar</Botao>
      </Botoes>
    </>
  );
}
export const Individual = ({ nav }: { nav: Navegacao }) => (
  <EscolhaDaPessoa
    nav={nav}
    titulo="Avaliação Individual — quem será avaliado"
    continuar={(sectorId, personId) =>
      nav.ir({
        tela: "criterios",
        contexto: { mode: "individual", sectorId, personId, groups: GRUPOS_DO_INDIVIDUAL },
      })
    }
  />
);
const deEquipe = (category: Categoria, sectorId: string, mais?: { personId?: string; productId?: string }): Passo => ({
  tela: "criterios",
  contexto: { mode: "equipe", category, sectorId, ...mais, groups: [category] },
});
export const Servico = ({ nav }: { nav: Navegacao }) => (
  <EscolhaDaPessoa
    nav={nav}
    titulo={CRITERIOS.servico.title}
    nota="A avaliação de Serviço fica registrada no colaborador avaliado, mesmo dentro da modalidade Equipe."
    continuar={(sectorId, personId) => nav.ir(deEquipe("servico", sectorId, { personId }))}
  />
);

/** Equipe: a categoria. */
export const Equipe = ({ nav }: { nav: Navegacao }) => (
  <>
    <h3 className="uniforms-heading">Avaliação em Equipe — escolha a categoria</h3>
    <div className="avaliacoes-grid">
      {(Object.keys(EQUIPE) as Categoria[]).map((c) => (
        <button key={c} className="avaliacoes-card" type="button" data-cat={c} onClick={() => nav.ir({ tela: c })}>
          <b>{EQUIPE[c]}</b>
          <small>{CRITERIOS[c].title.split("—")[1]!.trim()}</small>
        </button>
      ))}
    </div>
    <Botoes>
      <Botao secundario onClick={nav.voltar}>
        Voltar
      </Botao>
    </Botoes>
  </>
);

export function Produto({ nav }: { nav: Navegacao }) {
  const [setorId, setSetorId] = useState("");
  const [produtoId, setProdutoId] = useState("");
  const [erro, setErro] = useState("");
  const produtos = setorId ? produtosAtivos() : [];
  const ajuda = !setorId
    ? "Escolha o setor."
    : !produtos.length
      ? "Cadastro de produtos indisponível."
      : produtos.length +
        " produto(s) ativo(s) no cadastro" +
        (produtos.some((p) => p.curvaA)
          ? "; os de Curva A vêm primeiro (★)."
          : ". Curva A ainda não disponível para estes itens.");
  const seguir = () => {
    setErro("");
    if (!setorId || !produtoId) return setErro("Selecione o setor e o produto.");
    nav.ir(deEquipe("produto", setorId, { productId: produtoId }));
  };
  return (
    <>
      <div className="form-fields uniforms-form">
        <h3 className="uniforms-wide uniforms-heading">{CRITERIOS.produto.title}</h3>
        <CampoEscolha
          nome="Setor *"
          convite="Selecione o setor"
          opcoes={setores()}
          valor={setorId}
          aoMudar={(id) => {
            setSetorId(id);
            setProdutoId("");
          }}
        />
        <CampoEscolha
          nome="Produto *"
          convite="Selecione o produto"
          opcoes={produtos.map((p) => [p.id, (p.curvaA ? "★ Curva A · " : "") + p.name])}
          valor={produtoId}
          aoMudar={setProdutoId}
        />
        <p className="uniforms-wide profiles-note">{ajuda}</p>
        <Erro texto={erro} />
      </div>
      <Botoes>
        <Botao secundario onClick={nav.voltar}>
          Voltar
        </Botao>
        <Botao onClick={seguir}>Continuar</Botao>
      </Botoes>
    </>
  );
}

export function Ambiente({ nav }: { nav: Navegacao }) {
  const [id, setId] = useState("");
  const [erro, setErro] = useState("");
  const seguir = () => {
    setErro("");
    if (!id) return setErro("Selecione o setor ou ambiente.");
    nav.ir(deEquipe("ambiente", id));
  };
  return (
    <>
      <div className="form-fields uniforms-form">
        <h3 className="uniforms-wide uniforms-heading">{CRITERIOS.ambiente.title}</h3>
        <CampoEscolha
          nome="Setor ou ambiente *"
          convite="Selecione o setor ou ambiente"
          opcoes={ambientes()}
          valor={id}
          aoMudar={setId}
          largo
        />
        <Erro texto={erro} />
      </div>
      <Botoes>
        <Botao secundario onClick={nav.voltar}>
          Voltar
        </Botao>
        <Botao onClick={seguir}>Continuar</Botao>
      </Botoes>
    </>
  );
}
