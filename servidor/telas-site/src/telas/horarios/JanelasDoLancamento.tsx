import { useRef, useState } from "react";
import { CampoData, Tabela, useCampoData } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { dataBR, hoje } from "../../site/formato.ts";
import type { Pessoa } from "../../site/globais.ts";
import { emMemoria, ler, vincular } from "./dados.ts";
import * as E from "./escala.ts";
import { CampoHora, NAO_SALVOU } from "./Pecas.tsx";
import { errosDoIntervalo, textoDoIntervalo, textoDoModelo, textoDosDias } from "./regras.ts";
import type { Vinculo } from "./tipos.ts";

/** Todos os vínculos da pessoa, do mais novo ao mais antigo, com o cadastro como era no dia do vínculo. */
export function JanelaDoHistorico({ p, aoFechar }: { p: Pessoa; aoFechar: () => void }) {
  const d = emMemoria(),
    dia = hoje();
  const lista = E.vinculosDaPessoa(d, p.id).reverse();
  const temNovo = !!E.vinculoNoDia(d, p.id, "jornada", dia);
  const situacao = (l: Vinculo) => {
    if (l.from > dia) return "Programado";
    const vale = l === E.vinculoNoDia(d, p.id, l.kind, dia) && (l.kind === "jornada" || !temNovo);
    return vale ? "Vigente" : "Encerrado";
  };
  return (
    <Janela titulo={"Histórico de horário / escala — " + p.name} aoFechar={aoFechar}>
      {lista.length ? (
        <div className="uniforms-table-wrap">
          <Tabela cabecalho={["A partir de", "Cadastro", "Dias e horário no vínculo", "Situação"]}>
            {lista.map((l) => (
              <tr key={l.id}>
                <td>{dataBR(l.from)}</td>
                <td>{l.snapshot?.name || E.cadastroDoVinculo(d, l)?.name || "—"}</td>
                <td>{textoDoRetrato(l)}</td>
                <td>{situacao(l)}</td>
              </tr>
            ))}
          </Tabela>
        </div>
      ) : (
        <p className="profiles-note">Nenhum vínculo registrado.</p>
      )}
    </Janela>
  );
}
function textoDoRetrato(l: Vinculo): string {
  const s = l.snapshot || {};
  const individual = l.breakStart ? textoDoIntervalo(l.breakStart, l.breakEnd) + " (individual)" : "";
  if (l.kind === "jornada")
    return (
      (s.dias && s.padrao ? textoDoModelo({ dias: s.dias, padrao: s.padrao }) : "—") +
      (individual ? " · intervalo " + individual : "")
    );
  if (l.kind === "shift")
    return (
      "Horário (cadastro antigo): " +
      s.start +
      " às " +
      s.end +
      " · intervalo " +
      (individual || textoDoIntervalo(s.breakStart, s.breakEnd))
    );
  return "Escala (cadastro antigo): " + textoDosDias(s.days || []);
}

/** Intervalo individual: um vínculo novo da mesma pessoa com o mesmo cadastro, a partir da data escolhida. */
export function JanelaDoIntervalo({
  p,
  aoFechar,
  depois,
}: {
  p: Pessoa;
  aoFechar: () => void;
  depois: (cadastro: string) => void;
}) {
  // O vínculo e o cadastro de quando a janela abriu.
  const [{ l, m }] = useState(() => {
    const vinculo = E.vinculoNoDia(emMemoria(), p.id, "jornada", hoje());
    return { l: vinculo, m: E.jornadaPorId(emMemoria(), vinculo?.modelId) };
  });
  const [aoAbrir] = useState(hoje);
  const data = useCampoData(aoAbrir);
  const inicio = useRef<HTMLInputElement>(null),
    fim = useRef<HTMLInputElement>(null);
  const [doCadastro, setDoCadastro] = useState(false);
  if (!l || !m) return null;
  const salvar = () => {
    const dia = data.iso();
    if (!dia) return "Informe a data (DD/MM/AAAA).";
    if (dia < l.from) return "A data não pode ser anterior ao início do vínculo atual (" + dataBR(l.from) + ").";
    const a = inicio.current?.value || "",
      b = fim.current?.value || "";
    if (!doCadastro) {
      if (!a && !b) return 'Informe o intervalo ou marque "Voltar a usar o intervalo do cadastro".';
      const e = errosDoIntervalo(m, a, b)[0];
      if (e) return e;
    }
    ler();
    return vincular("jornada", m.id, [p.id], dia, doCadastro ? null : [a, b]) ? null : NAO_SALVOU;
  };
  return (
    <Janela
      titulo={"Intervalo individual de " + p.name}
      rotuloSalvar="Salvar intervalo"
      salvar={salvar}
      aoFechar={aoFechar}
      depois={() => depois(m.name)}
    >
      <p className="profiles-note">
        {'"' +
          m.name +
          '": ' +
          textoDoModelo(m) +
          ". A alteração vale só para " +
          p.name +
          "; o cadastro e os demais colaboradores não mudam."}
      </p>
      <CampoData nome="A partir de *" campo={data} />
      <CampoHora
        nome="Início do intervalo"
        campo={inicio}
        inicial={l.breakStart || m.padrao.breakStart || ""}
        desligado={doCadastro}
      />
      <CampoHora
        nome="Fim do intervalo"
        campo={fim}
        inicial={l.breakEnd || m.padrao.breakEnd || ""}
        desligado={doCadastro}
      />
      <label className="jornada-check">
        <input type="checkbox" checked={doCadastro} onChange={(e) => setDoCadastro(e.currentTarget.checked)} />
        <span>Voltar a usar o intervalo do cadastro</span>
      </label>
    </Janela>
  );
}
