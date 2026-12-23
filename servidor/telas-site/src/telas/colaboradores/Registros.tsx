import { site, type Pessoa } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import { examesParaFicha } from "../exames/andamento.ts";
import type { ExameGravado } from "../exames/tipos.ts";
import { Capacitacao } from "./Capacitacao.tsx";
import type { ControleColaboradores } from "./controle.ts";
import { Secao, TabelaDaFicha } from "./Pecas.tsx";
import * as R from "./regras.ts";

// Seções da ficha com os registros das outras telas, lidos pelo id do colaborador (nada é copiado): documentos das ocorrências,
// exames, ocorrências, avaliações, capacitação (servidor, bloco 15.1), assinaturas, contratos, uniformes e o histórico geral. Mesmos
// textos de dist/collaborators.js.

export function Documentos({ ctl, p }: { ctl: ControleColaboradores; p: Pessoa }) {
  const O = site().CicluzOccurrences;
  const docs = (O?.list() || [])
    .filter((r) => r.collaboratorId === p.id)
    .flatMap((r) => O!.attachments(r.id).map((a) => ({ r, a })));
  return (
    <>
      <p className="profiles-note">
        Os anexos das ocorrências ainda não vão ao servidor: abaixo, só os carregados nesta sessão.
      </p>
      <TabelaDaFicha
        cabecalho={["Documento", "Origem", ""]}
        linhas={docs.map(({ r, a }) => ({
          celulas: [a.name, "Ocorrência " + r.type + " · " + dataBR(r.date), { botao: "Visualizar" }],
        }))}
        vazio="Nenhum documento disponível nesta sessão."
        aoClicar={(i) => ctl.verDocumento(docs[i]!.a)}
      />
    </>
  );
}

export function Registros({ ctl, p }: { ctl: ControleColaboradores; p: Pessoa }) {
  const w = site();
  const exames = ctl.P.get()
    .exams.filter((e) => e.personId === p.id)
    .sort((a, b) => String(b.date || b.createdAt).localeCompare(String(a.date || a.createdAt)));
  const linhasDeExame = examesParaFicha(ctl.P.get().exams as unknown as ExameGravado[], p.id, w.CicluzProviders);
  const ocorrencias = (w.CicluzOccurrences?.list() || []).filter((r) => r.collaboratorId === p.id);
  const avaliacoes = w.CicluzAvaliacoes?.evaluationsOf({ personId: p.id }) || [];
  const D = w.CicluzDocuments;
  const assinaturas: Parameters<typeof R.assinaturasDaFicha>[0] = [];
  if (D)
    for (const c of D.CATS)
      for (const r of D.records(p.id, c.id))
        if (r.signMode || r.printedAt || r.esign) assinaturas.push({ nome: c.name, r });
  const contratos = w.CicluzContracts?.versionsOf(p.id) || [];
  let movimentos: ReturnType<NonNullable<typeof w.CicluzUniformStore>["get"]>["movements"] = [];
  try {
    w.CicluzUniformStore!.load();
    movimentos = w.CicluzUniformStore!.get().movements.filter((m) => m.collaboratorId === p.id);
  } catch {
    /* sem a tela de uniformes: nenhuma movimentação */
  }
  const U = w.CicluzUniformUI!;
  const nome = (id: string) => U.uniformName(id);
  return (
    <>
      <Secao titulo="Exames ocupacionais">
        <p className="profiles-note">
          Mostra só o andamento administrativo e a aptidão do ASO; nenhum dado clínico é exibido aqui.
        </p>
        <TabelaDaFicha
          cabecalho={["Data", "Tipo", "Prestador", "Endereço", "Situação", "Resultado", "ASO", ""]}
          linhas={R.examesDaFicha(linhasDeExame, exames)}
          vazio="Nenhum exame registrado."
          aoClicar={(i) => w.CicluzGP?.viewFile("ASO — " + p.name, linhasDeExame[i]!.file)}
        />
      </Secao>
      <Secao titulo="Ocorrências e medidas disciplinares">
        <TabelaDaFicha
          cabecalho={[
            "Data",
            "Tipo (medida)",
            "Categoria · subcategoria",
            "Dias",
            "Status",
            "Comunicado",
            "Observação",
          ]}
          linhas={R.ocorrenciasDaFicha(ocorrencias)}
          vazio="Nenhuma ocorrência registrada."
        />
      </Secao>
      <Secao titulo="Avaliações">
        <TabelaDaFicha
          cabecalho={["Data", "Modalidade", "Aproveitamento", "Pontos a melhorar"]}
          linhas={R.avaliacoesDaFicha(avaliacoes)}
          vazio="Nenhuma avaliação registrada."
        />
      </Secao>
      <Capacitacao pessoaId={p.id} />
      <Secao titulo="Assinaturas">
        <TabelaDaFicha
          cabecalho={["Documento", "Forma", "Impresso", "Assinatura", "Situação"]}
          linhas={R.assinaturasDaFicha(assinaturas)}
          vazio="Nenhuma assinatura registrada."
        />
      </Secao>
      <Secao titulo="Contratos">
        <TabelaDaFicha
          cabecalho={["Versão", "Gerado em", "Modelo"]}
          linhas={contratos.map((v) => ({
            celulas: ["Versão " + v.number, dataBR(v.at.slice(0, 10)), v.modelName || "—"],
          }))}
          vazio="Nenhuma versão de contrato gerada."
        />
      </Secao>
      <Secao titulo="Uniformes">
        <TabelaDaFicha
          cabecalho={["Data", "Movimentação", "Uniforme", "Quantidade", "Valor da venda", "Status"]}
          linhas={R.uniformesDaFicha(movimentos, nome, U.money)}
          vazio="Nenhuma movimentação de uniforme."
        />
      </Secao>
      <Secao titulo="Histórico Geral">
        <TabelaDaFicha
          cabecalho={["Quando", "Evento"]}
          linhas={R.historicoGeral(p, ocorrencias, avaliacoes, movimentos, nome)}
          vazio="Nenhum evento registrado."
        />
      </Secao>
    </>
  );
}
