import { valorInicial } from "../../../componentes/JanelaDoSite.tsx";
import { Botao, Chips, Nota, Secao, Situacao, Vazio } from "../Pecas.tsx";
import { etiquetas, filtrar, iniciais, type Conta, type Filtro, type PostoConta, type Turno } from "./regras.ts";

// A lista de Pessoas com Acesso: a busca, os filtros, "Novo usuário" e, embaixo, as contas ou a grade dos postos do caixa. O mesmo HTML de
// dist/acessos/usuarios.js (desenhar, desenharLista, linhaPessoa e gradePostos).

export type DadosDaLista = {
  contas: Conta[];
  turnos: Turno[];
  pdvs: number[];
  usuarioId: string;
  podeEditar: boolean;
};

const FILTROS = (semAcesso: number): [Filtro, string][] => [
  ["todas", "Todas"],
  ["pessoas", "Pessoas"],
  ["postos", "Postos do Caixa"],
  ["sem-acesso", "Sem Acesso" + (semAcesso ? " · " + semAcesso : "")],
];
const TITULOS: Record<string, string> = { todas: "Contas", pessoas: "Pessoas", "sem-acesso": "Contas sem acesso" };

export function Lista({
  dados,
  filtro,
  busca,
  aoFiltrar,
  aoBuscar,
  editar,
}: {
  dados: DadosDaLista;
  filtro: Filtro;
  busca: string;
  aoFiltrar: (f: Filtro) => void;
  aoBuscar: (texto: string) => void;
  editar: (conta: Conta | null, posto?: PostoConta) => void;
}) {
  const semAcesso = dados.contas.filter((u) => !u.ativo).length;
  return (
    <>
      <div className="acessos-barra">
        {/* A busca não é controlada: o site a leva para dentro da lupa (revisao-de-layout.ts) e o valor fica no próprio campo. */}
        <input
          type="search"
          placeholder="Buscar nome, e-mail ou cargo"
          aria-label="Buscar nome, e-mail ou cargo"
          className="compras-busca"
          ref={valorInicial(busca)}
          onInput={(e) => aoBuscar(e.currentTarget.value)}
        />
        <Chips rotulo="Filtrar contas" opcoes={FILTROS(semAcesso)} valor={filtro} aoMudar={aoFiltrar} />
        {/* Ação com nome visível (pedido do Marco); faz o mesmo que o "+" do menu rápido. */}
        {dados.podeEditar ? (
          <Botao texto="Novo usuário" aoTocar={() => editar(null)} classe="btn acessos-novo" />
        ) : null}
      </div>
      <div className="acessos-lista-box">
        {filtro === "postos" ? (
          <GradePostos dados={dados} editar={editar} />
        ) : (
          <Contas dados={dados} filtro={filtro} busca={busca} editar={editar} />
        )}
      </div>
    </>
  );
}

function Contas({
  dados,
  filtro,
  busca,
  editar,
}: {
  dados: DadosDaLista;
  filtro: Filtro;
  busca: string;
  editar: (conta: Conta) => void;
}) {
  const linhas = filtrar(dados.contas, filtro, busca);
  return (
    <Secao titulo={TITULOS[filtro] || "Contas"} contador={linhas.length}>
      {!linhas.length ? (
        <Vazio
          titulo={busca ? "Ninguém encontrado" : "Nenhuma conta aqui"}
          texto={busca ? "Tente outro nome ou e-mail." : ""}
        />
      ) : null}
      <div className="acessos-lista">
        {linhas.map((u) => (
          <LinhaConta key={u.id} u={u} dados={dados} editar={editar} />
        ))}
      </div>
    </Secao>
  );
}

function LinhaConta({ u, dados, editar }: { u: Conta; dados: DadosDaLista; editar: (conta: Conta) => void }) {
  const eu = u.id === dados.usuarioId;
  const classe = "acessos-pessoa" + (u.ativo ? "" : " inativa");
  const conteudo = (
    <>
      <span className={"acessos-avatar" + (u.posto ? " posto" : "")} aria-hidden="true">
        {u.posto ? "P" + u.posto.pdv : iniciais(u.nome)}
      </span>
      <span className="acessos-pessoa-texto">
        {/* O leitor de tela ouve "Editar Fulano, e-mail, etiquetas" (aria-label apagaria o resto da linha). */}
        <b>
          {dados.podeEditar ? <span className="acessos-oculto">Editar </span> : null}
          {u.nome + (eu ? " (você)" : "")}
        </b>
        <small>{u.email}</small>
      </span>
      <span className="acessos-tags">
        {etiquetas(u, dados.turnos).map(([texto, tom], i) => (
          <Situacao key={i} texto={texto} tom={tom} />
        ))}
      </span>
    </>
  );
  return dados.podeEditar ? (
    <button className={classe} type="button" onClick={() => editar(u)}>
      {conteudo}
    </button>
  ) : (
    <div className={classe}>{conteudo}</div>
  );
}

/** Os postos (PDV × turno) lado a lado: livre mostra "Criar conta"; ocupado abre a conta. */
function GradePostos({
  dados,
  editar,
}: {
  dados: DadosDaLista;
  editar: (conta: Conta | null, posto?: PostoConta) => void;
}) {
  const ocupados = dados.contas.filter((u) => u.posto).length;
  return (
    <Secao titulo="Postos do caixa" contador={ocupados + "/" + dados.pdvs.length * dados.turnos.length}>
      <Nota>
        Cada posto tem uma conta só. Quem opera o PDV naquele turno entra com ela; o operador não escolhe PDV nem turno.
      </Nota>
      <div className="acessos-postos">
        {dados.pdvs.flatMap((pdv) =>
          dados.turnos.map((t) => {
            const conta = dados.contas.find((u) => u.posto && u.posto.pdv === pdv && u.posto.turno === t.id);
            return (
              <div
                key={pdv + "|" + t.id}
                className={"acessos-posto" + (conta ? (conta.ativo ? " ocupado" : " ocupado inativa") : "")}
              >
                <b>{"PDV" + pdv + " · " + t.nome}</b>
                <small>{conta ? conta.nome + (conta.ativo ? "" : " · sem acesso") : "Livre"}</small>
                {dados.podeEditar ? (
                  <Botao
                    texto={conta ? "Editar" : "Criar conta"}
                    aoTocar={() => editar(conta || null, { pdv, turno: t.id })}
                    classe={conta ? "btn secondary" : "btn"}
                  />
                ) : null}
              </div>
            );
          }),
        )}
      </div>
    </Secao>
  );
}
