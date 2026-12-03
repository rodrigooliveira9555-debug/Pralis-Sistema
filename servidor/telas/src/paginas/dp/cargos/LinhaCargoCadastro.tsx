import { type Cargos as C, ReajusteSalarios as R } from "@cicluz/shared";
import { IconeCargo } from "./IconeCargo";
import type { IconeBiblioteca } from "./icones";

// Linha da lista de cargos: selo, nome (no máximo 2 linhas), categoria · CBO · lugares, salário vigente e as ações.
// Colunas da lista de antes (17_RAIO_X 3.6): Cargo, Categoria, CBO ("a conferir" se vazio), Setor e Salário. O Setor agora
// vem dos postos do Organograma Multifuncional (é lá que o cargo se liga ao lugar, Rodrigo 29/11/2026).
type Props = {
  cargo: C.Cargo;
  icones: Map<string, IconeBiblioteca>;
  lugares: string[] | null;
  salario: R.SalarioVigente | null | "sem-acesso";
  podeGravar: boolean;
  confirmando: boolean;
  ocupado: boolean;
  aoEditar: () => void;
  aoPedirSituacao: () => void;
  aoCancelar: () => void;
  aoConfirmar: () => void;
};

export function LinhaCargoCadastro(p: Props) {
  const c = p.cargo;
  const detalhes = [
    c.categoria,
    c.cbo ? `CBO ${c.cbo}` : "CBO a conferir",
    p.lugares === null ? null : p.lugares.length ? p.lugares.join(", ") : "Sem lugar no Organograma",
  ].filter(Boolean);
  return (
    <li className={"item" + (c.inativo ? " item-inativo" : "")}>
      <IconeCargo modo={c.modo} sigla={c.sigla} icone={c.icone} icones={p.icones} />
      <div className="item-principal">
        <strong className="cargo-nome" title={c.nome}>
          {c.nome}
        </strong>
        <small>{detalhes.join(" · ")}</small>
      </div>
      {p.salario === "sem-acesso" ? null : (
        <span className="cargo-salario">
          {p.salario ? (
            <>
              {R.reaisDe(p.salario.centavos)}
              <small>desde {R.dataBr(p.salario.inicio)}</small>
            </>
          ) : (
            <small>Sem salário lançado</small>
          )}
        </span>
      )}
      {p.podeGravar ? (
        p.confirmando ? (
          <div className="aviso aviso-alerta cargo-confirmar" role="alertdialog" aria-label={`Confirmar ${c.nome}`}>
            <p>
              {c.inativo
                ? `Reativar ${c.nome}? Ele volta para as escolhas de cargo.`
                : `Desativar ${c.nome}? Ele sai das escolhas de cargo; o histórico e os salários ficam, e dá para reativar.`}
            </p>
            <div className="item-acoes">
              <button type="button" className="botao" onClick={p.aoCancelar}>
                Voltar
              </button>
              <button
                type="button"
                className={"botao " + (c.inativo ? "botao-cheio" : "botao-perigo")}
                disabled={p.ocupado}
                onClick={p.aoConfirmar}
              >
                {p.ocupado ? "Gravando…" : c.inativo ? "Sim, reativar" : "Sim, desativar"}
              </button>
            </div>
          </div>
        ) : (
          <div className="item-acoes">
            {c.inativo ? null : (
              <button type="button" className="botao" onClick={p.aoEditar} aria-label={`Editar ${c.nome}`}>
                Editar
              </button>
            )}
            <button
              type="button"
              className="botao"
              onClick={p.aoPedirSituacao}
              aria-label={`${c.inativo ? "Reativar" : "Desativar"} ${c.nome}`}
            >
              {c.inativo ? "Reativar" : "Desativar"}
            </button>
          </div>
        )
      ) : null}
    </li>
  );
}
