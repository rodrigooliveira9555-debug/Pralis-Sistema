import { Botao, BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { dataBR } from "../../site/formato.ts";
import { site } from "../../site/globais.ts";
import { dados, marcarImpressa, versaoPorId } from "./dados.ts";
import { Ficha } from "./Ficha.tsx";
import { fecharJanelas, situacaoDe, verModelo } from "./site.ts";

const nomeDe = (id: string) => site().CicluzPeople!.byId(id)?.name;
const diaDe = (at: string) => dataBR(at.slice(0, 10));

export function Versoes({ abrir }: { abrir: (id: string) => void }) {
  const versoes = [...dados().versions].sort((a, b) => b.at.localeCompare(a.at));
  if (!versoes.length) return <p className="profiles-note">Nenhuma versão gerada.</p>;
  return (
    <div className="uniforms-table-wrap">
      <Tabela cabecalho={["Colaborador", "Versão", "Modelo", "Gerado em", "Situação", ""]}>
        {versoes.map((v) => {
          const s = situacaoDe(v);
          return (
            <tr key={v.id}>
              <td>{nomeDe(v.personId) || "—"}</td>
              <td className="uniforms-num">{v.number}</td>
              <td>{v.modelName}</td>
              <td>{diaDe(v.at)}</td>
              <td>
                <span className={"pill " + s.cor}>{s.texto}</span>
              </td>
              <td className="uniforms-row-actions">
                <BotaoIcone
                  rotulo={`Ver versão ${v.number} de ${nomeDe(v.personId) || ""}`}
                  icone="ver"
                  onClick={() => abrir(v.id)}
                />
              </td>
            </tr>
          );
        })}
      </Tabela>
    </div>
  );
}

/** Uma versão gerada, com os dados como estavam na geração. */
export function JanelaDaVersao({ id, aoFechar, mudou }: { id: string; aoFechar: () => void; mudou: () => void }) {
  const v = versaoPorId(id);
  if (!v) return null;
  const s = situacaoDe(v);
  const modelo = dados().models.find((m) => m.id === v.modelId);
  return (
    <Ficha
      titulo={`Contrato — versão ${v.number} — ${nomeDe(v.personId) || ""}`}
      linhas={[...v.snapshot, ["Modelo oficial", v.modelName], ["Gerado em", diaDe(v.at)], ["Situação", s.texto]]}
      rodape="Dados congelados na geração desta versão. Use o modelo oficial para o texto do contrato; a assinatura é anexada em Documentos Colaboradores."
      aoFechar={aoFechar}
    >
      {!v.printedAt && s.texto.startsWith("Gerado") ? (
        <Botao
          onClick={() => {
            marcarImpressa(v.id);
            fecharJanelas();
            mudou();
          }}
        >
          Marcar como impresso
        </Botao>
      ) : null}
      {modelo ? (
        <Botao secundario onClick={() => verModelo(modelo.name, modelo.file)}>
          Ver modelo oficial
        </Botao>
      ) : null}
      <Botao
        secundario
        onClick={() => {
          fecharJanelas();
          site().CicluzDocuments?.show({ cat: "contrato", personId: v.personId });
        }}
      >
        Abrir em Documentos Colaboradores
      </Botao>
    </Ficha>
  );
}
