import { useRef, useState, type FormEvent } from "react";
import { BotaoIcone } from "../../componentes/Basicos.tsx";
import { CampoData, Tabela, useCampoData } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { dataBR } from "../../site/formato.ts";
import { cancelarFeriado, cadastrarFeriado, emMemoria, ler } from "./dados.ts";
import { feriadoEm } from "./escala.ts";
import type { MudarEscala } from "./Escala.tsx";
import { Mensagens, NAO_SALVOU, useIconesDasLinhas } from "./Pecas.tsx";
import type { Feriado } from "./tipos.ts";

/** Os feriados que valem só para a escala (os da empresa moram em Configurações › Empresa › Feriados). Cancelar não apaga. */
export function Feriados({ mudar }: { mudar: MudarEscala }) {
  const form = useIconesDasLinhas<HTMLFormElement>();
  const data = useCampoData("");
  const nome = useRef<HTMLInputElement>(null);
  const [erro, setErro] = useState("");
  const [cancelar, setCancelar] = useState<Feriado | null>(null);
  const lista = emMemoria()
    .holidays.filter((h) => !h.cancelledAt)
    .sort((a, b) => a.date.localeCompare(b.date));

  function enviar(e: FormEvent) {
    e.preventDefault();
    ler();
    const iso = data.iso(),
      texto = nome.current?.value.trim() ?? "";
    const erros = [
      iso ? "" : "Informe a data (DD/MM/AAAA).",
      texto ? "" : "Informe o nome do feriado.",
      iso && feriadoEm(emMemoria(), iso) ? "Já existe um feriado cadastrado nesta data." : "",
    ].filter(Boolean);
    if (erros.length) return setErro(erros.join(" "));
    if (!cadastrarFeriado(iso, texto)) return setErro(NAO_SALVOU);
    mudar();
  }

  return (
    <>
      <h3 className="uniforms-heading">Feriados</h3>
      <p className="profiles-note">
        Cadastre manualmente os feriados que valem para a escala. A plataforma não traz lista de feriados.
      </p>
      <form ref={form} className="form-fields uniforms-form" data-quadro="Feriados" noValidate onSubmit={enviar}>
        <CampoData nome="Data *" campo={data} />
        <label>
          Nome do feriado *
          <input ref={nome} aria-label="Nome do feriado" maxLength={60} />
        </label>
        <Mensagens erro={erro} aviso="" />
        <div className="uniforms-wide actions">
          <button className="btn" type="submit">
            Cadastrar feriado
          </button>
        </div>
      </form>
      {lista.length ? (
        <div className="uniforms-table-wrap">
          <Tabela cabecalho={["Data", "Feriado", "Ações"]}>
            {lista.map((h) => (
              <tr key={h.id}>
                <td>{dataBR(h.date)}</td>
                <td>{h.name}</td>
                <td className="uniforms-row-actions">
                  <BotaoIcone rotulo={"Cancelar feriado " + h.name} icone="proibido" onClick={() => setCancelar(h)} />
                </td>
              </tr>
            ))}
          </Tabela>
        </div>
      ) : (
        <p className="profiles-note">Nenhum feriado cadastrado.</p>
      )}
      {cancelar ? (
        <Janela
          titulo="Cancelar este feriado?"
          rotuloSalvar="Cancelar feriado"
          salvar={() => (cancelarFeriado(cancelar.id) ? null : NAO_SALVOU)}
          aoFechar={() => setCancelar(null)}
          depois={() => mudar()}
        >
          <p className="uniforms-confirm-text">
            {cancelar.name +
              " em " +
              dataBR(cancelar.date) +
              " deixa de valer para a escala. O registro não é apagado."}
          </p>
        </Janela>
      ) : null}
    </>
  );
}
