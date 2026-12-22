import { createRef } from "react";
import { moeda, somaMaquininhas } from "@cicluz/shared/caixa/motor.ts";
import type { Fechamento } from "@cicluz/shared/caixa/tipos.ts";
import { Quadro, Secao, valorInicial } from "../../../componentes/JanelaDoSite.tsx";
import { Nota } from "../../vendas-pdv/VendasTela.tsx";
import { avisar, dialogo } from "../moldura.tsx";
import { Acoes, LinhaSituacao, Pendencias, QuadroDeLeituras } from "../pecas-formulario.tsx";
import { Alerta, Formulario, Leitura, LinhaCampo, type Par } from "../pecas.tsx";
import { caixa } from "../ponte.ts";
import { pendenciasFinais } from "./regras.ts";

// Caixa — Fechamento, etapa 4: esperado × contado (só aparece aqui, como manda a contagem cega), o aceite da quebra, a folha do malote, o
// lacre, a observação, o gerente responsável e a revisão antes de encerrar. Mesmo HTML de dist/caixa/fechamento-revisao.js.

type Etapa = { f: Fechamento; pintar: () => void };
const comSinal = (d: number) => (d > 0 ? "+" : "") + moeda(d);

/** A quebra é aceita aqui, logo abaixo do alerta da falta (P-66, item 4.7): só o operador que abriu o caixa. */
function Quebra({ f, falta, pintar }: Etapa & { falta: number }) {
  const C = caixa();
  const q = f.quebraAceita;
  if (q && q.valor === falta)
    return (
      <Nota
        texto={
          "Quebra aceita por " +
          q.por +
          " às " +
          q.em +
          ". Ao fechar o caixa, é lançada em DES - Quebra de caixa (despesa de colaborador) de " +
          moeda(falta) +
          ", descontada da folha de pagamento (DES - Folha de Pagamento) no fim do mês."
        }
      />
    );
  if (C.estado.perfil !== "operador")
    return (
      <Nota
        texto={
          "A quebra de " +
          moeda(falta) +
          " será descontada do operador que abriu o caixa; só ele aceita (Ver como: Operador)."
        }
      />
    );
  return (
    <>
      <Nota
        texto={
          "Confira a quebra acima: " +
          moeda(falta) +
          " serão descontados da sua folha de pagamento (DES - Folha de Pagamento) no fim do mês. Ao aceitar, ela é lançada em DES - Quebra de caixa, com o seu nome e a data."
        }
      />
      <Acoes esquerda>
        <button
          className="btn"
          type="button"
          onClick={() => {
            const erro = C.podeAceitarQuebra();
            if (erro) return avisar(erro);
            f.quebraAceita = { por: C.estado.abertura!.responsavel, em: C.hora(), valor: falta };
            pintar();
          }}
        >
          Aceitar
        </button>
      </Acoes>
    </>
  );
}

function EsperadoContado({ f, pintar }: Etapa) {
  const reg = f.contagem.registrada;
  if (!reg)
    return (
      <Secao titulo="Esperado × contado">
        <Nota texto="Registre a contagem do dinheiro na etapa 1 para ver o esperado × contado." />
      </Secao>
    );
  const d = reg.diferenca;
  return (
    <Secao titulo="Esperado × contado">
      <QuadroDeLeituras
        pares={[
          ["Esperado (sistema)", moeda(reg.esperado)],
          ["Contado", moeda(reg.total)],
          ["Diferença", comSinal(d)],
        ]}
      />
      <p className={"caixa-diferenca " + (d < 0 ? "falta" : d > 0 ? "sobra" : "bateu")} role="status">
        {d < 0
          ? "▼ A falta de " + moeda(-d) + " gera quebra de caixa e notifica a Tesouraria. A observação é obrigatória."
          : d > 0
            ? "▲ Há sobra de " +
              moeda(d) +
              "; não há quebra positiva, mas a Tesouraria será notificada. A observação é obrigatória."
            : "✓ Confere com o sistema."}
      </p>
      {d < 0 ? <Quebra f={f} falta={-d} pintar={pintar} /> : null}
    </Secao>
  );
}

/** Só com mais de uma pessoa no cargo líder: escolher numa lista (nunca digitar). */
function escolherGerente({ f, pintar }: Etapa) {
  const candidatos = (f.gerenteBusca && f.gerenteBusca.candidatos) || [];
  const escolha = createRef<HTMLSelectElement>();
  dialogo({
    padrao: true,
    titulo: "Gerente responsável pelo fechamento",
    subtitulo: "Mais de uma pessoa ocupa o cargo líder de quem abriu o caixa.",
    rotuloSalvar: "Confirmar gerente",
    corpo: (
      <Formulario>
        <Secao titulo="Gerente responsável">
          <Quadro>
            <LinhaCampo rotulo="Gerente responsável" obrigatorio>
              <select
                ref={(n) => {
                  escolha.current = n;
                  valorInicial(f.gerenteId || "")(n);
                }}
                required
              >
                <option value="">Escolha…</option>
                {candidatos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </LinhaCampo>
          </Quadro>
          <Nota texto="A lista traz só quem ocupa o cargo líder do cargo de quem abriu o caixa." />
        </Secao>
      </Formulario>
    ),
    salvar: () => {
      const c = candidatos.find((x) => x.id === escolha.current?.value);
      if (!c) return "Escolha o gerente responsável.";
      Object.assign(f, { gerente: c.name, gerenteId: c.id, gerenteOk: true });
      pintar();
      return null;
    },
  });
}

function Gerente({ f, pintar }: Etapa) {
  const b = f.gerenteBusca;
  const varios = Boolean(b && b.situacao === "varios");
  const motivo = f.gerenteMotivoOriginal;
  return (
    <Secao titulo="Gerente responsável">
      <Quadro>
        <LinhaSituacao
          rotulo="Situação"
          texto={f.gerenteOk ? "Confirmado: " + f.gerente : varios ? "Falta escolher" : "Sem gerente definido"}
          tom={f.gerenteOk ? "positivo" : "atencao"}
        />
        <Leitura rotulo="Responsável pelo caixa" valor={caixa().estado.abertura!.responsavel} />
        <Leitura rotulo="Gerente responsável" valor={f.gerenteOk ? f.gerente : "—"} />
      </Quadro>
      <Nota texto="O responsável pelo caixa (R-226) é quem abriu. O gerente responsável vem do organograma: é o líder direto do cargo de quem abriu." />
      {f.gerentePorAdministrador ? (
        <Nota
          texto={
            "Administrador: assume como gerente responsável porque o organograma não definiu um" +
            (motivo ? " (" + motivo.split(". ")[0]!.replace(/\.$/, "") + ")" : "") +
            "."
          }
        />
      ) : null}
      {varios ? (
        <Acoes esquerda>
          <button
            key={f.gerenteOk ? "alterar" : "escolher"}
            className={f.gerenteOk ? "btn secondary" : "btn"}
            type="button"
            onClick={() => escolherGerente({ f, pintar })}
          >
            {f.gerenteOk ? "Alterar gerente" : "Escolher gerente"}
          </button>
        </Acoes>
      ) : !f.gerenteOk && b && b.motivo ? (
        <Alerta>{b.motivo}</Alerta>
      ) : null}
    </Secao>
  );
}

function revisar({ f, pintar }: Etapa) {
  const C = caixa();
  const reg = f.contagem.registrada!;
  const d = reg.diferenca;
  const S = somaMaquininhas(f.maq);
  const itens = f.maq.itens;
  const varias = itens.length > 1;
  dialogo({
    padrao: true,
    titulo: "Revisar fechamento do caixa",
    subtitulo: "Confira antes de encerrar. Depois de confirmado não dá para editar.",
    rotuloSalvar: "Confirmar fechamento",
    corpo: (
      <Formulario>
        <Secao titulo="Contagem">
          <QuadroDeLeituras
            pares={[
              ["Total contado", moeda(reg.total)],
              ["Diferença", d === 0 ? "Conferência: bateu" : comSinal(d)],
              ["Dinheiro físico", moeda(reg.especie)],
              ["Moedas", moeda(reg.moedas)],
            ]}
          />
          {d !== 0 ? (
            <p className={"caixa-diferenca " + (d < 0 ? "falta" : "sobra")}>
              {(d < 0 ? "▼ Falta de " : "▲ Sobra de ") +
                moeda(Math.abs(d)) +
                (d < 0 ? ": gera quebra de caixa." : ": só notifica a Tesouraria.")}
            </p>
          ) : null}
        </Secao>
        <Secao titulo="Fechamento">
          <QuadroDeLeituras
            pares={[
              ["Lacre de fechamento", f.lacre],
              ["Caixa responsável", C.estado.abertura!.responsavel],
              ["Supervisor responsável", f.gerente],
              ["Observação", f.observacao.trim() || "—"],
              ["Anexos", "Folha 1 · CREARE 1 · Comprovantes de cartão 1"],
            ]}
          />
        </Secao>
        <Secao titulo={"Maquininha" + (varias ? "s (soma)" : "")}>
          <QuadroDeLeituras
            pares={[
              ["Maquininha" + (varias ? "s" : ""), itens.map((i) => i.rotulo).join(" + ")],
              ...itens
                .filter((i) => i.desde)
                .map((i): Par => ["Troca · " + i.rotulo, "desde " + i.desde + " · " + i.motivo]),
              ["Crédito", moeda(S.credito)],
              ["Débito", moeda(S.debito)],
              ["Pix", moeda(S.pix)],
              ["Voucher", moeda(S.voucher)],
            ]}
          />
        </Secao>
      </Formulario>
    ),
    salvar: () => {
      const erro = C.fecharCaixa({ lacre: f.lacre, observacao: f.observacao });
      if (erro) return erro;
      avisar("Caixa fechado com sucesso.");
      pintar();
      return null;
    },
  });
}

export function EtapaFechamento({ f, pintar }: Etapa) {
  const reg = f.contagem.registrada;
  const diverge = Boolean(reg && reg.diferenca !== 0);
  const pendencias = pendenciasFinais(f);
  const lacre = caixa().estado.abertura!.lacreFechamento;
  return (
    <>
      <EsperadoContado f={f} pintar={pintar} />
      <Secao titulo="Folha de fechamento do malote">
        <QuadroDeLeituras pares={[["Folha anexada", String(f.folhaFechamento || "Nenhuma")]]} />
        <Acoes esquerda>
          <button
            key={f.folhaFechamento ? "trocar" : "anexar"}
            className="btn secondary"
            type="button"
            onClick={() => {
              f.folhaFechamento = "folha-fechamento-malote.jpg";
              pintar();
            }}
          >
            {f.folhaFechamento
              ? "Trocar folha de fechamento (simulado)"
              : "Anexar folha de fechamento do malote (simulado)"}
          </button>
          {f.folhaFechamento ? (
            <button
              className="btn secondary"
              type="button"
              onClick={() => {
                f.folhaFechamento = null;
                pintar();
              }}
            >
              Remover
            </button>
          ) : null}
        </Acoes>
      </Secao>
      <Secao titulo="Lacre e observação">
        <Quadro>
          <LinhaCampo rotulo="Lacre de fechamento" obrigatorio>
            <select
              required
              value={f.lacre}
              onChange={(e) => {
                f.lacre = e.currentTarget.value;
                pintar();
              }}
            >
              <option value="">Escolha…</option>
              <option value={lacre}>{lacre}</option>
            </select>
          </LinhaCampo>
          <LinhaCampo rotulo={diverge ? "Observação da divergência" : "Observação do fechamento"} obrigatorio={diverge}>
            <input
              ref={valorInicial(f.observacao)}
              type="text"
              autoComplete="off"
              onInput={(e) => {
                f.observacao = e.currentTarget.value;
                pintar();
              }}
            />
          </LinhaCampo>
        </Quadro>
        <Nota texto="A Tesouraria reservou este lacre no malote; o servidor recusa qualquer outro." />
        <Nota texto="Observação: máximo 500 caracteres. (No principal também dá para ditar por voz.)" />
      </Secao>
      <Gerente f={f} pintar={pintar} />
      <Pendencias titulo="Antes de encerrar:" lista={pendencias} />
      <Acoes>
        <button className="btn" type="button" disabled={pendencias.length > 0} onClick={() => revisar({ f, pintar })}>
          {reg && reg.diferenca < 0 ? "Encerrar com divergência" : "Encerrar e enviar à Tesouraria"}
        </button>
      </Acoes>
    </>
  );
}
