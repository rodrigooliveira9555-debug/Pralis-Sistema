import { useRef } from "react";
import { Janela } from "../../componentes/Janela.tsx";
import { algunsNomes } from "../pgr/regras.ts";
import type { ControleVinculacao, EstadoVinculacao } from "./controle.ts";
import * as R from "./regras.ts";

// As janelas de DES - Vinculação Rápida: o mesmo valor em vários cargos (o nome da coluna é o botão) e as confirmações.

export function JanelaDaColuna({
  ctl,
  e,
  coluna,
  linhas,
}: {
  ctl: ControleVinculacao;
  e: EstadoVinculacao;
  coluna: R.Coluna;
  linhas: R.Linha[];
}) {
  const valor = useRef<HTMLSelectElement>(null);
  const g = e.grades[e.aba];
  const livres = linhas.filter((l) => !g.travas.get(l.chave)?.has(coluna.id));
  const modelo = e.aba === "risco" && e.base?.pgr ? R.modeloDoRisco(e.base.pgr, coluna.id) : null;
  return (
    <Janela
      titulo={"Aplicar a vários cargos: " + coluna.nome}
      rotuloSalvar="Aplicar"
      salvar={() => {
        ctl.coluna(coluna, valor.current!.value);
        return null;
      }}
      aoFechar={() => ctl.mudar({ janela: null })}
    >
      <label>
        O que aplicar
        <select ref={valor} aria-label="O que aplicar">
          {R.OPCOES[e.aba].map(([v, nome]) => (
            <option key={v} value={v}>
              {nome}
            </option>
          ))}
        </select>
      </label>
      <p className="profiles-note">
        Vale para {livres.length === 1 ? "o cargo" : "os " + livres.length + " cargos"} que a tabela está mostrando:{" "}
        {algunsNomes(livres.map((l) => l.nome))}. Para escolher outros, use a busca ou a área antes.
      </p>
      {modelo ? (
        <p className="profiles-note">
          {modelo.igual
            ? "O cargo que ainda não tem este perigo recebe as mesmas medidas e o mesmo EPI dos outros."
            : "As medidas ou o EPI deste perigo mudam de um cargo para outro: no cargo novo, o que difere fica em branco para completar em DES - PGR / Riscos."}
        </p>
      ) : null}
      <p className="profiles-note">Nada é gravado agora: confira a tabela e toque em Salvar.</p>
    </Janela>
  );
}

export function JanelaTirarRiscos({ ctl, riscos }: { ctl: ControleVinculacao; riscos: string[] }) {
  const confirmou = useRef(false);
  return (
    <Janela
      titulo={riscos.length === 1 ? "Tirar 1 risco do cargo?" : "Tirar " + riscos.length + " riscos dos cargos?"}
      rotuloSalvar="Tirar e salvar"
      salvar={() => {
        confirmou.current = true;
        return null;
      }}
      depois={() => void ctl.salvar(true)}
      aoFechar={() => (confirmou.current ? undefined : ctl.mudar({ janela: null }))}
    >
      <ul className="matriz-lista-tirar">
        {riscos.slice(0, 8).map((r) => (
          <li key={r}>{r}</li>
        ))}
        {riscos.length > 8 ? <li>e mais {riscos.length - 8}</li> : null}
      </ul>
      <p className="profiles-note">
        As medidas e o EPI escritos nesses riscos saem junto. A auditoria guarda o que havia, com quem tirou e quando.
      </p>
    </Janela>
  );
}

export function JanelaCancelar({ ctl, total }: { ctl: ControleVinculacao; total: number }) {
  return (
    <Janela
      titulo="Descartar as mudanças?"
      rotuloSalvar="Descartar"
      salvar={() => null}
      depois={ctl.cancelar}
      aoFechar={() => ctl.mudar({ janela: null })}
    >
      <p>
        {total === 1 ? "1 célula mudada volta" : total + " células mudadas voltam"} ao que estava gravado, nas quatro
        abas.
      </p>
    </Janela>
  );
}
