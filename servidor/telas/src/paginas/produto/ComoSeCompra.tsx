import { useState } from "react";
import { Campo, EscolhaUnica, Interruptor } from "../../componentes/Campos";
import { Linha, Secao, Select } from "./Partes";
import { MEDIDAS_BASE, type Rascunho } from "./modelo";

// "Como se compra" em perguntas, uma puxando a outra, até chegar em quilo, litro ou unidade (call com o Rodrigo, 04/12/2026):
// como é comprado → em qual embalagem → dentro dela vem o quê → quantos → cada unidade tem quanto. Grava nos mesmos campos de antes
// (embalagem, C/ ou DE, quantidade, medida de compra, gramatura e medida base): nenhum produto muda de formato.

const SOLTAS = ["UN", "KG", "LT"] as const;
type Solta = (typeof SOLTAS)[number];
/** Unidades que não são embalagem (são medida). */
const NAO_EMBALAGEM = new Set(["UN", "KG", "LT", "G", "ML", "DZ", "MI"]);
const NOME_EMBALAGEM: Record<string, string> = {
  CX: "caixa",
  FD: "fardo",
  PC: "pacote",
  PCT: "pacote",
  SC: "saco",
  BAND: "bandeja",
  POTE: "pote",
  EMB: "embalagem",
};
const NOME_DENTRO: Record<string, [string, string, string]> = {
  UN: ["unidade", "unidades", "Quantas"],
  KG: ["quilo", "quilos", "Quantos"],
  LT: ["litro", "litros", "Quantos"],
};
const nomeEmbalagem = (sigla: string) => NOME_EMBALAGEM[sigla] ?? sigla.toLowerCase();

type Forma = Solta | "EMB";
function formaDe(r: Rascunho): Forma | null {
  if (!r.embalagem) return null;
  return (SOLTAS as readonly string[]).includes(r.embalagem) ? (r.embalagem as Solta) : "EMB";
}

/** A frase do fim: "Compra-se fardo de COCA-COLA com 6 unidades de 2 LT". Peso variável: o "aproximadamente" vai junto do
 *  peso de cada unidade ("360 unidades de aproximadamente 56 G", pedido do Zé 08/12/2026); sem peso por unidade, junto da quantidade. */
export function legendaCompra(r: Rascunho): string {
  const forma = formaDe(r);
  if (!forma) return "";
  const nome = r.nome.trim().toLocaleUpperCase("pt-BR") || "o produto";
  const aprox = r.aproximado ? " aproximadamente" : "";
  const peso =
    r.gramatura.trim() && Number(r.gramatura.replace(",", ".")) > 0 && r.medida
      ? `${r.gramatura.trim()} ${r.medida}`
      : "";
  const cada = peso ? ` de${aprox} ${peso}` : "";
  if (forma === "UN") return `Compra-se ${nome} por unidade${cada}`;
  if (forma === "KG") return `Compra-se ${nome} por quilo`;
  if (forma === "LT") return `Compra-se ${nome} por litro`;
  const dentro = NOME_DENTRO[r.medidaCompra];
  const qtd = r.qtdEmbalagem.trim() || "?";
  if (!dentro) return `Compra-se ${nomeEmbalagem(r.embalagem)} de ${nome}`;
  const plural = Number(qtd) === 1 ? dentro[0] : dentro[1];
  if (r.medidaCompra === "UN" && cada) {
    const total = totalDaEmbalagem(r);
    const fim = total ? ` (total${r.aproximado ? " aproximado" : ""} de ${total})` : "";
    return `Compra-se ${nomeEmbalagem(r.embalagem)} de ${nome} com ${qtd} ${plural}${cada}${fim}`;
  }
  return `Compra-se ${nomeEmbalagem(r.embalagem)} de ${nome} com${aprox} ${qtd} ${plural}`;
}

/** Quanto vem na embalagem inteira, pela conta das unidades × o peso de cada uma (360 × 56 G = 20,16 KG): nada é digitado de novo
 *  (pedido do Zé, 08/12/2026: o sistema já sabe quantos ovos vêm na caixa e quanto pesa cada um). G e ML viram KG e LT a partir de 1.000. */
export function totalDaEmbalagem(r: Rascunho): string {
  const qtd = Number(r.qtdEmbalagem.trim());
  const cada = Number(r.gramatura.trim().replace(",", "."));
  if (!(qtd > 1) || !(cada > 0) || !r.medida || r.medida === "UN") return "";
  let total = qtd * cada;
  let un = r.medida;
  if ((un === "G" || un === "ML") && total >= 1000) {
    total /= 1000;
    un = un === "G" ? "KG" : "LT";
  }
  return `${total.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} ${un}`;
}

export function ComoSeCompra({
  rasc,
  unidades,
  setR,
  aviso,
}: {
  rasc: Rascunho;
  unidades: string[];
  setR: (r: Rascunho) => void;
  aviso: (campo: string) => string | undefined;
}) {
  const [emEmbalagem, setEmEmbalagem] = useState(formaDe(rasc) === "EMB");
  const forma: Forma | null = emEmbalagem ? "EMB" : formaDe(rasc);
  const embalagens = unidades
    .filter((u) => !NAO_EMBALAGEM.has(u))
    .concat(
      rasc.embalagem && !NAO_EMBALAGEM.has(rasc.embalagem) && !unidades.includes(rasc.embalagem)
        ? [rasc.embalagem]
        : [],
    );
  const mostraCada = forma === "UN" || (forma === "EMB" && rasc.medidaCompra === "UN");
  const nomeEmb = rasc.embalagem && forma === "EMB" ? nomeEmbalagem(rasc.embalagem) : "embalagem";
  const dentro = NOME_DENTRO[rasc.medidaCompra];

  function escolherForma(f: Forma) {
    if (f === "EMB") {
      setEmEmbalagem(true);
      if (!rasc.embalagem || (SOLTAS as readonly string[]).includes(rasc.embalagem))
        setR({ ...rasc, embalagem: "", medidaCompra: "" });
      return;
    }
    setEmEmbalagem(false);
    // Comprado solto: a embalagem é a própria medida (1 unidade, 1 quilo, 1 litro).
    setR({
      ...rasc,
      embalagem: f,
      cDe: "C/",
      qtdEmbalagem: "1",
      medidaCompra: f,
      ...(f === "UN" ? {} : { medida: f }),
    });
  }
  function escolherDentro(d: Solta) {
    // "Fardo com 6 un" usa C/; "saco de 25 kg" usa DE. Dentro em quilo ou litro, a medida base é a mesma.
    setR({ ...rasc, medidaCompra: d, cDe: d === "UN" ? "C/" : "DE", ...(d === "UN" ? {} : { medida: d }) });
  }

  return (
    <Secao titulo="Como se compra" sub="Responda em ordem: o sistema monta a frase no fim">
      <EscolhaUnica
        rotulo="Como este produto é comprado?"
        valor={forma}
        aoEscolher={escolherForma}
        opcoes={[
          { valor: "UN", titulo: "Por unidade", detalhe: "Ex.: 1 pote, 1 garrafa" },
          { valor: "KG", titulo: "Por quilo", detalhe: "Ex.: presunto no peso" },
          { valor: "LT", titulo: "Por litro", detalhe: "Ex.: leite a granel" },
          { valor: "EMB", titulo: "Em embalagem", detalhe: "Caixa, fardo, pacote, saco…" },
        ]}
      />
      {forma === "EMB" ? (
        <>
          <Campo rotulo="Qual embalagem?" aviso={aviso("embalagem")}>
            {(p) => (
              <Select
                id={p.id}
                valor={rasc.embalagem}
                vazio="Selecione"
                opcoes={embalagens.map((u) => [u, `${u} - ${nomeEmbalagem(u)}`] as [string, string])}
                aoMudar={(v) => setR({ ...rasc, embalagem: v })}
              />
            )}
          </Campo>
          {rasc.embalagem ? (
            <EscolhaUnica
              rotulo={`Dentro de 1 ${nomeEmb} vem o quê?`}
              valor={(SOLTAS as readonly string[]).includes(rasc.medidaCompra) ? (rasc.medidaCompra as Solta) : null}
              aoEscolher={escolherDentro}
              opcoes={[
                { valor: "UN", titulo: "Unidades" },
                { valor: "KG", titulo: "Quilos" },
                { valor: "LT", titulo: "Litros" },
              ]}
            />
          ) : null}
          {rasc.embalagem && dentro ? (
            <Campo rotulo={`${dentro[2]} ${dentro[1]} vêm em 1 ${nomeEmb}?`} aviso={aviso("qtdEmbalagem")}>
              {(p) => (
                <input
                  {...p}
                  type="number"
                  min={1}
                  step={1}
                  value={rasc.qtdEmbalagem}
                  onChange={(e) => setR({ ...rasc, qtdEmbalagem: e.target.value })}
                />
              )}
            </Campo>
          ) : null}
        </>
      ) : null}
      {mostraCada ? (
        <Linha>
          <Campo
            rotulo="Cada unidade tem quanto?"
            dica="Ex.: 2 (litros), 350 (ml), 85 (g). Vazio se for só a unidade."
            aviso={aviso("gramatura")}
          >
            {(p) => (
              <input
                {...p}
                inputMode="decimal"
                value={rasc.gramatura}
                onChange={(e) => setR({ ...rasc, gramatura: e.target.value })}
              />
            )}
          </Campo>
          <Campo rotulo="Em quê? *" aviso={aviso("medida")}>
            {(p) => (
              <Select
                id={p.id}
                valor={rasc.medida}
                vazio="Selecione"
                opcoes={MEDIDAS_BASE.filter((m) => unidades.includes(m) || m === rasc.medida)}
                aoMudar={(v) => setR({ ...rasc, medida: v })}
              />
            )}
          </Campo>
        </Linha>
      ) : null}
      {forma ? (
        <Interruptor
          rotulo="Peso variável? (o peso real entra na conferência do recebimento)"
          ligado={rasc.aproximado}
          aoMudar={(v) => setR({ ...rasc, aproximado: v })}
        />
      ) : null}
      <Campo
        rotulo="Como fica no pedido de compra"
        aviso={
          rasc.liberadoCompra && (!rasc.embalagem || !rasc.medidaCompra)
            ? 'Responda as perguntas acima: sem isso o produto liberado fica pendente em "como se compra".'
            : undefined
        }
      >
        {(p) => <input {...p} readOnly value={legendaCompra(rasc)} placeholder="A frase aparece aqui" />}
      </Campo>
    </Secao>
  );
}
