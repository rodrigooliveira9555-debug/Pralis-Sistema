import type { RotinaNoSetor } from "@cicluz/shared/dp/rotina-setor-regras.ts";
import { Selo } from "../../componentes/Basicos.tsx";
import { pessoasDoDia, resumoDoDia, seloDoDia, textoDoDia } from "./progresso-do-dia.ts";

// Progresso de hoje de cada pessoa na rotina (pedido do Marco, 11/12/2026). Usado no bloco "Rotina do setor na Agenda" (cargo) e no
// "Rotina desta vaga na Agenda". A linha de números fica sempre à vista; a lista de pessoas abre no `details` nativo (teclado e leitor
// de tela de graça). Sem rotina na Agenda ou sem ninguém recebendo, não aparece.

export function ProgressoDoDia({
  rotinas,
}: {
  rotinas: readonly Pick<RotinaNoSetor, "setor" | "progresso" | "hoje">[];
}) {
  const pessoas = pessoasDoDia(rotinas);
  const hoje = rotinas.find((r) => r.hoje)?.hoje ?? "";
  if (!pessoas.length || !hoje) return null;
  const atrasadas = pessoas.some((p) => p.situacao === "atrasada");
  return (
    <details className="rotina-atividades rotina-progresso">
      <summary>
        <span className={atrasadas ? "compras-alerta-texto" : undefined}>{resumoDoDia(pessoas, hoje)}</span>
      </summary>
      <ul aria-label={"Progresso de hoje de cada pessoa"}>
        {pessoas.map((p) => {
          const s = seloDoDia(p);
          return (
            <li key={p.setor + ":" + p.usuarioId} className="profiles-delivery profiles-sugestao">
              <span>
                {p.nome}
                <small className="profiles-note">{" · " + textoDoDia(p)}</small>
              </span>
              <Selo estado={s.estado}>{s.texto}</Selo>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
