import { BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { site } from "../../site/globais.ts";
import { pessoaDoCargo, valeParaCargo, type CargoDaTela, type Painel } from "./painel.ts";

// "Quem falta" (pedido do Marco, 10/12/2026): cada colaborador ativo com os treinamentos ativos do cargo que ainda não fez. O botão
// abre o "Lançar quem fez" com a pessoa e o primeiro treinamento que falta já escolhidos; o outro abre a pasta do colaborador.

export function QuemFalta({
  painel,
  cargos,
  cargo,
  erroPessoas,
  podeEditar,
  aoLancar,
}: {
  painel: Painel;
  cargos: CargoDaTela[];
  /** Filtro de cargo da seção Treinamentos (chave da tela). */
  cargo: string;
  erroPessoas: string;
  podeEditar: boolean;
  aoLancar: (pessoaId: string, treinamentoId: string) => void;
}) {
  const faltas = painel.faltas
    .filter((f) => pessoaDoCargo(f.pessoa, cargo, cargos))
    .map((f) => ({ ...f, treinamentos: f.treinamentos.filter((t) => valeParaCargo(t, cargo)) }))
    .filter((f) => f.treinamentos.length);
  const nomeDoCargo = cargos.find((c) => c.key === cargo)?.nome;
  return (
    <SecaoLista titulo="Quem falta" corpo="livre" contagem={{ total: faltas.length, um: "pessoa", varios: "pessoas" }}>
      <p className="profiles-note">
        {nomeDoCargo
          ? "Colaboradores ativos de " +
            nomeDoCargo +
            " com treinamento por fazer (o filtro de cargo vale aqui também)."
          : "Colaboradores ativos com treinamento do cargo por fazer. Treinamento inativo não entra."}
      </p>
      {painel.limitado ? (
        <p className="profiles-note compras-alerta-texto">
          A tela lê os 1000 lançamentos mais recentes: quem fez há mais tempo pode aparecer aqui. Confira na pasta do
          colaborador antes de lançar de novo.
        </p>
      ) : null}
      {erroPessoas ? (
        <p className="people-alert" role="status">
          {"Não deu para ler os colaboradores: " + erroPessoas}
        </p>
      ) : faltas.length ? (
        <Tabela cabecalho={["Colaborador", "Cargo", "Falta fazer", "Ações"]}>
          {faltas.map((f) => (
            <tr key={f.pessoa.id}>
              <td>{f.pessoa.nome}</td>
              <td>{f.cargo}</td>
              <td>{f.treinamentos.map((t) => t.titulo).join(" · ")}</td>
              <td className="uniforms-row-actions">
                {podeEditar ? (
                  <BotaoIcone
                    rotulo={"Lançar " + f.treinamentos[0]!.titulo + " de " + f.pessoa.nome}
                    icone="mais"
                    destaque
                    onClick={() => aoLancar(f.pessoa.id, f.treinamentos[0]!.id)}
                  />
                ) : null}
                <BotaoIcone
                  rotulo={"Abrir a pasta de " + f.pessoa.nome}
                  icone="link"
                  onClick={() => site().showCollaborators?.({ personId: f.pessoa.id })}
                />
              </td>
            </tr>
          ))}
        </Tabela>
      ) : (
        <p className="profiles-empty">
          {nomeDoCargo
            ? "Ninguém de " + nomeDoCargo + " com treinamento por fazer."
            : "Todos os colaboradores ativos fizeram os treinamentos do cargo."}
        </p>
      )}
    </SecaoLista>
  );
}
