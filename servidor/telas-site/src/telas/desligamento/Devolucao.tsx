import { useState } from "react";
import {
  ROTULO_SITUACAO,
  ROTULO_TIPO,
  SITUACOES_DEVOLUCAO,
  TIPOS_DEVOLUCAO,
  contarDevolucoes,
  type ItemDevolucao,
} from "@cicluz/shared/dp/devolucoes-regras.ts";
import type { Pessoa } from "../../site/globais.ts";
import { dataBR, hoje } from "../../site/formato.ts";
import { gravarDevolucao, lancarDevolucao, retirarDevolucao } from "../../api/dp.ts";
import { Botao, BotaoIcone } from "../../componentes/Basicos.tsx";
import { CampoData, Rotulo, Tabela, useCampoData, useTexto } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import type { Controle } from "../checklist/tipos.ts";
import { envioDaDevolucao, envioDoLancamento, PILL_SITUACAO, textoDaSituacao } from "./devolucao.ts";

// Crachá, chave e EPI fora do Uniformes (0076, P-91), em DES - Demissão / Desligamento: o DP lança o que a pessoa tem a devolver e
// registra a devolução. O uniforme e o EPI entregues pelo DES - Uniformes ficam em "Uniformes devolvidos" (não se lançam aqui). O item
// "Crachá, chave e EPI devolvidos" do checklist sai desta lista.

const NOTA =
  "Lance o crachá, as chaves e o EPI que não foram entregues pelo DES - Uniformes (o que saiu por lá já aparece em Uniformes devolvidos). Item lançado por engano pode ser retirado enquanto estiver a devolver.";

export function DevolucaoDaPessoa({
  pessoa: p,
  ctl,
  podeEditar,
}: {
  pessoa: Pessoa;
  ctl: Controle;
  podeEditar: boolean;
}) {
  const itens = ctl.extra.devolucoes.filter((d) => d.colaboradorId === p.id);
  const c = contarDevolucoes(itens);
  const abrir = (item: ItemDevolucao | null) =>
    ctl.abrirJanela(<JanelaDevolucao key={item?.id ?? "novo"} pessoa={p} item={item} ctl={ctl} />);
  const retirar = (item: ItemDevolucao) =>
    ctl.abrirJanela(
      <Janela
        titulo="Retirar item da lista?"
        rotuloSalvar="Retirar item"
        aoFechar={ctl.fecharJanela}
        salvar={() =>
          retirarDevolucao(p.id, item.id, item.versao).then((r) => {
            if (r.erro !== undefined) return r.erro;
            ctl.aplicar(r.dados, item.descricao + " saiu da lista de " + p.name + ".");
            return null;
          })
        }
      >
        <p className="uniforms-confirm-text">
          {item.descricao +
            " sai da lista de devolução de " +
            p.name +
            ". Use só para item lançado por engano: a retirada fica registrada na auditoria."}
        </p>
      </Janela>,
    );
  return (
    <SecaoLista
      titulo="Crachá, chave e EPI"
      corpo="livre"
      contagem={{ total: c.pendentes, um: "item a devolver", varios: "itens a devolver" }}
    >
      <p className="profiles-note">{NOTA}</p>
      {itens.length ? (
        <div className="uniforms-table-wrap">
          <Tabela cabecalho={["Item", "Tipo", "Identificação", "Situação", "Ações"]}>
            {itens.map((i) => (
              <tr key={i.id} className={i.situacao === "nao_devolvido" ? "is-attention" : undefined}>
                <td>{i.descricao}</td>
                <td>{ROTULO_TIPO[i.tipo]}</td>
                <td>{i.identificacao || "—"}</td>
                <td>
                  <span className={"pill " + PILL_SITUACAO[i.situacao]}>{textoDaSituacao(i, dataBR)}</span>
                  {i.observacao ? <small className="profiles-note">{" " + i.observacao}</small> : null}
                </td>
                <td className="uniforms-row-actions">
                  {podeEditar ? (
                    <>
                      <BotaoIcone
                        rotulo={"Registrar a devolução de " + i.descricao}
                        icone={i.situacao === "pendente" ? "ok" : "editar"}
                        destaque
                        onClick={() => abrir(i)}
                      />
                      {i.situacao === "pendente" ? (
                        <BotaoIcone
                          rotulo={"Retirar " + i.descricao + " da lista"}
                          icone="lixeira"
                          onClick={() => retirar(i)}
                        />
                      ) : null}
                    </>
                  ) : null}
                </td>
              </tr>
            ))}
          </Tabela>
        </div>
      ) : (
        <p className="profiles-note">
          Nada lançado. Se a pessoa não tinha crachá, chave nem EPI fora do Uniformes, marque o item do checklist como
          não aplicável.
        </p>
      )}
      {podeEditar ? (
        <div className="people-banner-tools">
          <Botao secundario onClick={() => abrir(null)}>
            Lançar item a devolver
          </Botao>
        </div>
      ) : null}
    </SecaoLista>
  );
}

/** Janela do item: lançar (tipo, descrição, identificação) ou registrar a devolução de um item lançado. */
function JanelaDevolucao({ pessoa: p, item, ctl }: { pessoa: Pessoa; item: ItemDevolucao | null; ctl: Controle }) {
  const [tipo, setTipo] = useState<string>(item?.tipo ?? "");
  const [descricao, setDescricao] = useState(item?.descricao ?? "");
  const [identificacao, setIdentificacao] = useState(item?.identificacao ?? "");
  const [situacao, setSituacao] = useState<string>(item?.situacao ?? "pendente");
  const devolvidoEm = useCampoData(item?.devolvidoEm ?? hoje());
  const obs = useTexto(item?.observacao ?? "");
  const salvar = () => {
    const campos = { tipo, descricao, identificacao };
    if (!item) {
      const e = envioDoLancamento(campos);
      if ("erro" in e) return e.erro;
      return lancarDevolucao(p.id, e.corpo).then((r) => {
        if (r.erro !== undefined) return r.erro;
        ctl.aplicar(r.dados, e.corpo.descricao + " lançado para " + p.name + ".");
        return null;
      });
    }
    const e = envioDaDevolucao(
      { ...campos, situacao, devolvidoEm: devolvidoEm.iso(), observacao: obs.valor() },
      item.versao,
    );
    if ("erro" in e) return e.erro;
    return gravarDevolucao(p.id, item.id, e.corpo).then((r) => {
      if (r.erro !== undefined) return r.erro;
      ctl.aplicar(
        r.dados,
        e.corpo.descricao + " de " + p.name + ": " + ROTULO_SITUACAO[e.corpo.situacao].toLowerCase() + ".",
      );
      return null;
    });
  };
  return (
    <Janela
      titulo={(item ? "Devolução — " : "Lançar item a devolver — ") + p.name}
      salvar={salvar}
      aoFechar={ctl.fecharJanela}
    >
      <Rotulo nome="Tipo *">
        <select aria-label="Tipo" value={tipo} onChange={(e) => setTipo(e.currentTarget.value)}>
          <option value="">Escolha o tipo</option>
          {TIPOS_DEVOLUCAO.map((t) => (
            <option key={t} value={t}>
              {ROTULO_TIPO[t]}
            </option>
          ))}
        </select>
      </Rotulo>
      <Rotulo nome="Item *">
        <input
          aria-label="Item"
          maxLength={120}
          placeholder="Ex.: Chave do depósito"
          value={descricao}
          onChange={(e) => setDescricao(e.currentTarget.value)}
        />
      </Rotulo>
      <Rotulo nome="Identificação">
        <input
          aria-label="Identificação"
          maxLength={60}
          placeholder="Nº do crachá, da chave ou o CA"
          value={identificacao}
          onChange={(e) => setIdentificacao(e.currentTarget.value)}
        />
      </Rotulo>
      {item ? (
        <>
          <Rotulo nome="Situação">
            <select aria-label="Situação" value={situacao} onChange={(e) => setSituacao(e.currentTarget.value)}>
              {SITUACOES_DEVOLUCAO.map((s) => (
                <option key={s} value={s}>
                  {ROTULO_SITUACAO[s]}
                </option>
              ))}
            </select>
          </Rotulo>
          <CampoData nome="Data da devolução *" campo={devolvidoEm} escondido={situacao !== "devolvido"} />
          <Rotulo nome={situacao === "nao_devolvido" ? "Observação (por que não voltou) *" : "Observação"}>
            <textarea ref={obs.ref} aria-label="Observação" rows={3} maxLength={500} />
          </Rotulo>
          <p className="profiles-note">
            O sistema não decide desconto: item não devolvido fica registrado para o DP analisar na rescisão.
          </p>
        </>
      ) : null}
    </Janela>
  );
}
