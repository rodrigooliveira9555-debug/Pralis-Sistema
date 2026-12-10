import { useState, type ReactNode } from "react";
import {
  abreManutencao,
  type AvaliacaoSetorResposta,
  type PendenciaLinha,
} from "@cicluz/shared/dp/avaliacao-setor-regras.ts";
import { confirmarPendencia, descartarPendencia, lerAvaliacaoSetor } from "../../api/avaliacao-setor.ts";
import { BotaoIcone, Selo } from "../../componentes/Basicos.tsx";
import { CampoData, Rotulo, Tabela, useCampoData, useTexto } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { site } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import { seloDaPendencia, textoDoApontamento } from "./regras.ts";

// Pendências da avaliação do setor (decisões do Marco, 10/12/2026): o DP ou o gerente confirma ou descarta. Bem parcial ou parado:
// confirmar abre a manutenção no Patrimônio com o prazo escolhido (D1). Bem faltando: aquisição com prazo. Insumo: abre o pedido
// urgente de Compras já preenchido; só depois de enviado ao fornecedor a pendência fica confirmada (D2). Nada sai sozinho.

type Gravou = (d: AvaliacaoSetorResposta, mensagem: string) => void;

function JanelaPrazo({
  p,
  hoje,
  aoGravar,
  aoFechar,
}: {
  p: PendenciaLinha;
  hoje: string;
  aoGravar: Gravou;
  aoFechar: () => void;
}) {
  const prazo = useCampoData(hoje);
  const manutencao = abreManutencao(p.estado);
  const salvar = () => {
    const iso = prazo.iso();
    if (!iso) return "Informe o prazo no formato DD/MM/AAAA.";
    return confirmarPendencia(p.id, { prazo: iso, solicitacaoRef: null }).then((g) => {
      if (!g.dados) return g.erro;
      aoGravar(
        g.dados,
        (manutencao ? "Manutenção aberta no Patrimônio para " : "Aquisição confirmada para ") +
          p.nome +
          ", até " +
          dataBR(iso) +
          ".",
      );
      return null;
    });
  };
  return (
    <Janela
      titulo={(manutencao ? "Abrir manutenção — " : "Confirmar aquisição — ") + p.nome}
      rotuloSalvar="Confirmar"
      salvar={salvar}
      aoFechar={aoFechar}
    >
      <p className="profiles-note">
        {p.setor} · {textoDoApontamento(p)}
      </p>
      <p className="profiles-note">
        {manutencao
          ? "A manutenção corretiva entra agendada no histórico do bem, no Patrimônio, com o prazo como data. O Patrimônio avisa quando vencer."
          : "O item fica como aquisição em andamento, com o prazo. Passou do prazo, a linha fica em alerta."}
      </p>
      <CampoData nome="Prazo *" campo={prazo} />
    </Janela>
  );
}

function JanelaDescarte({ p, aoGravar, aoFechar }: { p: PendenciaLinha; aoGravar: Gravou; aoFechar: () => void }) {
  const motivo = useTexto("");
  const salvar = () =>
    descartarPendencia(p.id, motivo.valor()).then((g) => {
      if (!g.dados) return g.erro;
      aoGravar(g.dados, "Pendência de " + p.nome + " descartada.");
      return null;
    });
  return (
    <Janela titulo={"Descartar — " + p.nome} rotuloSalvar="Descartar" salvar={salvar} aoFechar={aoFechar}>
      <p className="profiles-note">
        {p.setor} · {textoDoApontamento(p)}
      </p>
      <Rotulo nome="Por que não vai ser atendida? *">
        <textarea ref={motivo.ref} aria-label="Por que não vai ser atendida?" rows={3} maxLength={500} />
      </Rotulo>
    </Janela>
  );
}

export function Pendencias({
  d,
  aoGravar,
  aoAvisar,
}: {
  d: AvaliacaoSetorResposta;
  aoGravar: Gravou;
  aoAvisar: (erro: string) => void;
}) {
  const [janela, setJanela] = useState<ReactNode>(null);
  const fechar = () => setJanela(null);
  const gravou: Gravou = (dados, mensagem) => aoGravar(dados, mensagem);

  // Insumo: o pedido urgente de Compras (dist/compras/telas-cotacao.js) já preenchido; o gerente escolhe o fornecedor e envia.
  const pedir = async (p: PendenciaLinha) => {
    const compras = site().CicluzComprasCotacao;
    if (!compras)
      return aoAvisar("Compras não está disponível nesta conta. Peça a permissão de Compras ou descarte a pendência.");
    aoAvisar("");
    // Relê antes de abrir: se outra pessoa já decidiu, não abre um segundo pedido ao fornecedor.
    const agora = await lerAvaliacaoSetor();
    if (!agora.dados) return aoAvisar(agora.erro);
    if (!agora.dados.pendencias.some((x) => x.id === p.id && x.situacao === "pendente"))
      return gravou(agora.dados, "A pendência de " + p.nome + " já foi decidida por outra pessoa.");
    // A quantidade apontada é na unidade do estoque: o pedido abre em "Comprar em" = unidade do estoque (o gerente pode trocar).
    const unidade = site().CicluzComprasDados?.produto(p.produtoId!)?.unidade ?? "";
    const quantidade = String(p.quantidade ?? "").replace(".", ",");
    compras.pedidoUrgente([{ produtoId: p.produtoId!, quantidade, ...(unidade ? { compraEm: unidade } : {}) }], {
      // Só o setor: o detalhe é texto interno do avaliador e a observação vai ao fornecedor.
      observacao: "Avaliação do setor " + p.setor,
      aoEnviar: (rodadaId: string) =>
        void confirmarPendencia(p.id, { prazo: null, solicitacaoRef: rodadaId }).then((g) =>
          g.dados
            ? gravou(g.dados, "Pedido urgente de " + p.nome + " enviado e pendência confirmada.")
            : aoAvisar(g.erro),
        ),
    });
  };

  const pendentes = d.pendencias.filter((p) => p.situacao === "pendente");
  const andamento = d.pendencias.filter((p) => p.situacao === "confirmada");
  const linha = (p: PendenciaLinha, acoes: ReactNode) => {
    const s = seloDaPendencia(p, d.hoje);
    return (
      <tr key={p.id}>
        <td>{dataBR(p.avaliadoEm.slice(0, 10))}</td>
        <td>{p.setor}</td>
        <td>{p.nome}</td>
        <td>{textoDoApontamento(p)}</td>
        <td>{p.avaliadoPor}</td>
        <td>
          <Selo estado={s.estado}>{s.texto}</Selo>
        </td>
        <td className="uniforms-row-actions">{acoes}</td>
      </tr>
    );
  };
  const cabecalho = ["Data", "Setor", "Item", "O que foi apontado", "Avaliado por", "Situação", "Ações"];

  return (
    <>
      <h3 className="uniforms-heading">Pendências para confirmar</h3>
      <div className="uniforms-table-wrap">
        {pendentes.length ? (
          <Tabela cabecalho={cabecalho}>
            {pendentes.map((p) =>
              linha(
                p,
                <>
                  {p.tipo === "insumo" ? (
                    <BotaoIcone
                      rotulo={"Fazer o pedido urgente de " + p.nome}
                      icone="mais"
                      destaque
                      onClick={() => void pedir(p)}
                    />
                  ) : (
                    <BotaoIcone
                      rotulo={(abreManutencao(p.estado) ? "Abrir manutenção de " : "Confirmar aquisição de ") + p.nome}
                      icone="ok"
                      destaque
                      onClick={() =>
                        setJanela(
                          <JanelaPrazo key={"c" + p.id} p={p} hoje={d.hoje} aoGravar={gravou} aoFechar={fechar} />,
                        )
                      }
                    />
                  )}
                  <BotaoIcone
                    rotulo={"Descartar " + p.nome}
                    icone="proibido"
                    perigo
                    onClick={() =>
                      setJanela(<JanelaDescarte key={"d" + p.id} p={p} aoGravar={gravou} aoFechar={fechar} />)
                    }
                  />
                </>,
              ),
            )}
          </Tabela>
        ) : (
          <p className="profiles-empty">Nenhuma pendência. Tudo que foi apontado já foi confirmado ou descartado.</p>
        )}
      </div>
      <h3 className="uniforms-heading">Em andamento</h3>
      <div className="uniforms-table-wrap">
        {andamento.length ? (
          <Tabela cabecalho={cabecalho}>{andamento.map((p) => linha(p, null))}</Tabela>
        ) : (
          <p className="profiles-empty">Nada confirmado ainda.</p>
        )}
      </div>
      {janela}
    </>
  );
}
