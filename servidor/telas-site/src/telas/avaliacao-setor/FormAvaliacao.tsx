import { useRef, useState } from "react";
import {
  ESTADOS,
  MOTIVOS,
  NOME_MAX,
  TEXTO_MAX,
  abreManutencao,
  errosDaAvaliacao,
  type BemDoSetor,
  type Lugar,
  type ProdutoInsumo,
} from "@cicluz/shared/dp/avaliacao-setor-regras.ts";
import { lerSetorParaAvaliar, registrarAvaliacao } from "../../api/avaliacao-setor.ts";
import { Botao, BotaoIcone } from "../../componentes/Basicos.tsx";
import { Rotulo, Tabela } from "../../componentes/Campos.tsx";
import { envioDe, setoresParaEscolher, type Rascunho } from "./regras.ts";

// Avaliar o setor (14.6 e 14.7; conversa de 03/12, L420–441): os bens do Patrimônio que ficam no setor, cada um num dos 4 estados
// (com motivo, detalhe e sugestão quando não funciona bem), o que está faltando e não tem cadastro, e os insumos que faltam.
// Os textos não são controlados (o site formata os campos): cada tecla grava no rascunho; escolher redesenha.

const vazio = (localId: string): Rascunho => ({ localId, observacao: "", bens: [], faltando: [], insumos: [] });
let seq = 0;
const chave = () => "l" + ++seq;

export function FormAvaliacao({
  lugares,
  insumos,
  aoRegistrar,
}: {
  lugares: Lugar[];
  insumos: ProdutoInsumo[];
  aoRegistrar: (mensagem: string) => void;
}) {
  const rascunho = useRef<Rascunho>(vazio(""));
  const r = rascunho.current;
  const [bens, setBens] = useState<BemDoSetor[] | null>(null);
  const [erro, setErro] = useState("");
  const [gravando, setGravando] = useState(false);
  const [, redesenhar] = useState(0);
  const mudar = (f: () => void) => {
    f();
    redesenhar((n) => n + 1);
  };
  const setores = setoresParaEscolher(lugares);

  const vez = useRef(0);
  const escolherSetor = async (localId: string) => {
    rascunho.current = vazio(localId);
    vez.current++;
    setErro("");
    setBens(null);
    if (!localId) return redesenhar((n) => n + 1);
    const l = await lerSetorParaAvaliar(localId);
    if (!l.dados) return setErro(l.erro);
    if (rascunho.current.localId !== localId) return; // trocou de setor no meio
    rascunho.current.bens = l.dados.bens.map((b) => ({
      bemId: b.id,
      nome: b.nome,
      estado: "",
      motivo: "",
      detalhe: "",
      sugestao: "",
    }));
    setBens(l.dados.bens);
  };

  const registrar = async () => {
    setErro("");
    const envio = envioDe(rascunho.current);
    const erros = errosDaAvaliacao(envio);
    if (erros.length) return setErro(erros.join(" "));
    setGravando(true);
    const g = await registrarAvaliacao(envio);
    setGravando(false);
    if (!g.dados) return setErro(g.erro);
    const local = rascunho.current.localId;
    aoRegistrar(
      g.dados.pendentes
        ? `Avaliação registrada. ${g.dados.pendentes} ${g.dados.pendentes === 1 ? "item ficou" : "itens ficaram"} para o DP ou o gerente confirmar.`
        : "Avaliação registrada. Tudo funcionando.",
    );
    await escolherSetor(local);
  };

  const k = r.localId + ":" + vez.current; // as linhas recomeçam ao trocar de setor e depois de registrar
  return (
    <>
      <div className="form-fields uniforms-selector">
        <Rotulo nome="Setor *">
          <select aria-label="Setor" value={r.localId} onChange={(e) => void escolherSetor(e.currentTarget.value)}>
            <option value="">Selecione o setor</option>
            {setores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.caminho}
              </option>
            ))}
          </select>
        </Rotulo>
      </div>
      {!r.localId ? (
        <p className="profiles-note">Escolha o setor para ver os bens do Patrimônio que ficam nele.</p>
      ) : !bens ? (
        <p className="profiles-note" role="status">
          {erro ? "" : "Carregando os bens…"}
        </p>
      ) : (
        <>
          <h3 className="uniforms-heading">Patrimônio do setor</h3>
          <div className="uniforms-table-wrap">
            {r.bens.length ? (
              <Tabela cabecalho={["Bem", "Estado", "Motivo", "Detalhe (peça, problema)", "Sugestão"]}>
                {r.bens.map((b, n) => (
                  <tr key={k + b.bemId}>
                    <td>
                      {b.nome}
                      {bens[n]?.lugar ? <small className="profiles-note"> · {bens[n]!.lugar}</small> : null}
                    </td>
                    <td>
                      <select
                        aria-label={"Estado de " + b.nome}
                        value={b.estado}
                        onChange={(e) =>
                          mudar(() => {
                            b.estado = e.currentTarget.value as typeof b.estado;
                            if (!abreManutencao(b.estado)) b.motivo = "";
                          })
                        }
                      >
                        <option value="">Não avaliado</option>
                        {ESTADOS.map(([v, t]) => (
                          <option key={v} value={v}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        aria-label={"Motivo de " + b.nome}
                        value={b.motivo}
                        disabled={!abreManutencao(b.estado)}
                        onChange={(e) => mudar(() => void (b.motivo = e.currentTarget.value as typeof b.motivo))}
                      >
                        <option value="">{abreManutencao(b.estado) ? "Escolha o motivo" : "—"}</option>
                        {MOTIVOS.map(([v, t]) => (
                          <option key={v} value={v}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        aria-label={"Detalhe de " + b.nome}
                        maxLength={TEXTO_MAX}
                        disabled={!b.estado || b.estado === "funciona"}
                        onInput={(e) => void (b.detalhe = e.currentTarget.value)}
                      />
                    </td>
                    <td>
                      <input
                        aria-label={"Sugestão para " + b.nome}
                        maxLength={TEXTO_MAX}
                        disabled={!b.estado || b.estado === "funciona"}
                        onInput={(e) => void (b.sugestao = e.currentTarget.value)}
                      />
                    </td>
                  </tr>
                ))}
              </Tabela>
            ) : (
              <p className="profiles-empty">
                Nenhum bem do Patrimônio está neste setor. Aponte abaixo o que estiver faltando.
              </p>
            )}
          </div>

          <h3 className="uniforms-heading">Está faltando (sem cadastro)</h3>
          {r.faltando.map((f) => (
            <div className="form-fields uniforms-form" key={f.chave}>
              <Rotulo nome="Item que falta *">
                <input
                  aria-label="Item que falta"
                  maxLength={NOME_MAX}
                  placeholder="Ex.: amolador"
                  onInput={(e) => void (f.nome = e.currentTarget.value)}
                />
              </Rotulo>
              <Rotulo nome="Detalhe">
                <input
                  aria-label="Detalhe do item que falta"
                  maxLength={TEXTO_MAX}
                  onInput={(e) => void (f.detalhe = e.currentTarget.value)}
                />
              </Rotulo>
              <Rotulo nome="Sugestão">
                <input
                  aria-label="Sugestão para o item que falta"
                  maxLength={TEXTO_MAX}
                  onInput={(e) => void (f.sugestao = e.currentTarget.value)}
                />
              </Rotulo>
              <BotaoIcone
                rotulo={"Tirar " + (f.nome || "o item")}
                icone="lixeira"
                perigo
                onClick={() => mudar(() => (r.faltando = r.faltando.filter((x) => x !== f)))}
              />
            </div>
          ))}
          <div className="people-banner-tools">
            <Botao
              secundario
              onClick={() => mudar(() => r.faltando.push({ chave: chave(), nome: "", detalhe: "", sugestao: "" }))}
            >
              Adicionar item que falta
            </Botao>
          </div>

          <h3 className="uniforms-heading">Insumos, embalagens e materiais faltando</h3>
          {r.insumos.map((i) => (
            <div className="form-fields uniforms-form" key={i.chave}>
              <Rotulo nome="Insumo *">
                <select
                  aria-label="Insumo"
                  value={i.produtoId}
                  onChange={(e) => mudar(() => void (i.produtoId = e.currentTarget.value))}
                >
                  <option value="">
                    {insumos.length ? "Selecione o insumo" : "Nenhum produto liberado para compra"}
                  </option>
                  {insumos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))}
                </select>
              </Rotulo>
              <Rotulo nome="Quantidade que falta *">
                <input
                  aria-label="Quantidade que falta"
                  inputMode="decimal"
                  onInput={(e) => void (i.quantidade = e.currentTarget.value)}
                />
              </Rotulo>
              <Rotulo nome="Detalhe">
                <input
                  aria-label="Detalhe do insumo"
                  maxLength={TEXTO_MAX}
                  onInput={(e) => void (i.detalhe = e.currentTarget.value)}
                />
              </Rotulo>
              <BotaoIcone
                rotulo="Tirar o insumo"
                icone="lixeira"
                perigo
                onClick={() => mudar(() => (r.insumos = r.insumos.filter((x) => x !== i)))}
              />
            </div>
          ))}
          <div className="people-banner-tools">
            <Botao
              secundario
              onClick={() =>
                mudar(() => r.insumos.push({ chave: chave(), produtoId: "", quantidade: "", detalhe: "" }))
              }
            >
              Adicionar insumo faltando
            </Botao>
          </div>

          <div className="form-fields uniforms-form">
            <Rotulo nome="Observação">
              <textarea
                key={k}
                aria-label="Observação"
                rows={2}
                maxLength={TEXTO_MAX}
                onInput={(e) => void (r.observacao = e.currentTarget.value)}
              />
            </Rotulo>
          </div>
          <p className="profiles-error" role="alert">
            {erro}
          </p>
          <div className="people-banner-tools">
            <Botao desligado={gravando} onClick={() => void registrar()}>
              Registrar avaliação
            </Botao>
          </div>
        </>
      )}
      {!bens && erro ? (
        <p className="profiles-error" role="alert">
          {erro}
        </p>
      ) : null}
    </>
  );
}
