import { useState, type FormEvent } from "react";
import { CampoData, Tabela, useCampoData } from "../../componentes/Campos.tsx";
import { dataBR, hoje } from "../../site/formato.ts";
import type { Pessoa } from "../../site/globais.ts";
import { emMemoria, ler, salvarAlternativos } from "./dados.ts";
import * as E from "./escala.ts";
import type { MudarEscala } from "./Escala.tsx";
import { Mensagens, NAO_SALVOU } from "./Pecas.tsx";
import { nomeDaVaga, OPCIONAIS, textoDasHoras } from "./regras.ts";
import type { Dados, Opcional } from "./tipos.ts";

/** Os horários opcionais da pessoa (alternativos, domingo e feriado), a partir de uma data. Os anteriores ficam no histórico. */
export function HorariosDoColaborador({
  p,
  dia,
  recado,
  mudar,
}: {
  p: Pessoa;
  dia: string;
  recado: string;
  mudar: MudarEscala;
}) {
  const d = emMemoria();
  // Os que valem no período à vista, de quando a tela foi desenhada.
  const [atual] = useState(() => E.alternativosNoDia(d, p.id, dia));
  const [escolhas, setEscolhas] = useState<Record<Opcional, string>>(() => {
    // Cadastro que não existe mais não fica escolhido às escondidas: vale "Não usar".
    const valida = (id: string | undefined) => (id && nomeDoCadastro(d, id) ? id : "");
    return {
      alt2: valida(atual?.alt2),
      alt3: valida(atual?.alt3),
      sunday: valida(atual?.sunday),
      holiday: valida(atual?.holiday),
    };
  });
  const [aoAbrir] = useState(hoje);
  const data = useCampoData(aoAbrir);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState(recado);
  const principal = E.vigente(d, p.id, dia).shift;

  function enviar(e: FormEvent) {
    e.preventDefault();
    setErro("");
    setAviso("");
    ler();
    const from = data.iso();
    if (!from) return setErro("Informe a data de início (DD/MM/AAAA).");
    if (atual && OPCIONAIS.every((v) => (atual[v] || "") === escolhas[v])) return setAviso("Nada mudou nos horários.");
    if (!salvarAlternativos(p.id, from, escolhas)) return setErro(NAO_SALVOU);
    mudar({ recado: "Horários salvos a partir de " + dataBR(from) + ". Os anteriores ficam no histórico." });
  }

  return (
    <>
      <h3 className="uniforms-heading">Horários do colaborador</h3>
      <p className="profiles-note">
        {"Horário principal: " +
          (principal ? principal.name + " · " + textoDasHoras(principal) : "não vinculado") +
          ". Os alternativos, de domingo e de feriado são opcionais e usam os cadastros de DES - Horário / Escala (vale o horário do dia naquele cadastro)."}
      </p>
      <form className="form-fields uniforms-form" noValidate onSubmit={enviar}>
        <CampoData nome="A partir de *" campo={data} />
        {OPCIONAIS.map((v) => (
          <label key={v}>
            {nomeDaVaga(v)}
            <select
              aria-label={nomeDaVaga(v)}
              value={escolhas[v]}
              onChange={(e) => {
                const id = e.currentTarget.value;
                setEscolhas((x) => ({ ...x, [v]: id }));
              }}
            >
              <option value="">Não usar</option>
              {opcoes(d, atual?.[v]).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.texto}
                </option>
              ))}
            </select>
          </label>
        ))}
        <Mensagens erro={erro} aviso={aviso} />
        <div className="uniforms-wide actions">
          <button className="btn" type="submit">
            Salvar horários
          </button>
        </div>
      </form>
      <Historico d={d} p={p} />
    </>
  );
}

const nomeDoCadastro = (d: Dados, id: string | undefined) => (E.jornadaPorId(d, id) || E.turnoPorId(d, id))?.name;

/** Os cadastros ativos e o que já estava escolhido, mesmo inativo ou antigo. */
function opcoes(d: Dados, atual: string | undefined) {
  return [
    ...d.jornadas.filter((x) => x.active || x.id === atual).map((x) => ({ id: x.id, name: x.name, h: x.padrao })),
    ...d.shifts.filter((x) => x.id === atual).map((x) => ({ id: x.id, name: x.name, h: x })),
  ]
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    .map((x) => ({ id: x.id, texto: x.name + " · " + x.h.start + " às " + x.h.end }));
}

function Historico({ d, p }: { d: Dados; p: Pessoa }) {
  const lista = d.sets
    .filter((s) => s.personId === p.id)
    .sort((a, b) => b.from.localeCompare(a.from) || b.createdAt.localeCompare(a.createdAt));
  if (!lista.length) return null;
  const nome = (id: string | undefined) => nomeDoCadastro(d, id) || "—";
  return (
    <>
      <h4>Histórico dos horários</h4>
      <div className="uniforms-table-wrap">
        <Tabela cabecalho={["A partir de", "Alt. 2", "Alt. 3", "Domingo", "Feriado"]}>
          {lista.map((s) => (
            <tr key={s.id}>
              <td>{dataBR(s.from)}</td>
              {OPCIONAIS.map((v) => (
                <td key={v}>{nome(s[v])}</td>
              ))}
            </tr>
          ))}
        </Tabela>
      </div>
    </>
  );
}
