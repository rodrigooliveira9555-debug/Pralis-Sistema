import { Conplus } from "@cicluz/shared";
import { useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Campo } from "../../componentes/Campos";
import { useConplus } from "./contexto";

// Aba Retorno: o que volta da ConPlus. Os relatórios em CSV (folha do dia 05, adiantamento do dia 20, rescisões e férias)
// são lidos nas telas DES - Folha de Pagamento… (Saídas · Despesas › Cadastros Geral Colaboradores): mesma leitura, sem um
// segundo importador aqui. O relatório identifica o empregado pelo contrato ("Func:" = CODIGOFUNCCONTR, confirmado pela
// ConPlus em 03/12/2026), e a ligação com o cadastro usa os contratos guardados no servidor (aba Colaboradores). Contrato
// que ainda não veio na planilha da ConPlus (admissão recente) é ligado à mão aqui.

const digitos = (v: string) => v.replace(/\D/g, "");

export function AbaRetorno() {
  const { empresas, contratos, recarregarContratos } = useConplus();
  const reais = empresas.filter((e) => !e.homologacao);
  const [cnpj, setCnpj] = useState("");
  const [contrato, setContrato] = useState("");
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState<{ tom: "ok" | "erro"; texto: string } | null>(null);
  const escolhida = cnpj || reais[0]?.cnpj || Conplus.CNPJ_HOMOLOGACAO;
  const manuais = contratos.filter((x) => x.origem === "manual").sort((a, b) => a.contrato - b.contrato);

  async function vincular() {
    const r = Conplus.vinculoManualSchema.safeParse({
      cnpj: digitos(escolhida),
      contrato,
      nome: nome.trim().toUpperCase(),
      cpf: Conplus.formatarCpf(cpf),
    });
    if (!r.success) {
      setMensagem({ tom: "erro", texto: r.error.issues[0]?.message ?? "Confira os campos." });
      return;
    }
    setOcupado(true);
    try {
      await chamarApi("/conplus/contratos", { metodo: "POST", corpo: r.data });
      setMensagem({
        tom: "ok",
        texto: `Contrato ${r.data.contrato} ligado ao CPF ${Conplus.mascararCpf(r.data.cpf)}.`,
      });
      setContrato("");
      setNome("");
      setCpf("");
      await recarregarContratos();
    } catch (e) {
      setMensagem({
        tom: "erro",
        texto:
          e instanceof ErroApi && e.codigo === "CONPLUS_CONTRATO_DA_PLANILHA"
            ? "Este contrato já veio da planilha da ConPlus (aba Colaboradores). Corrija lá e importe de novo."
            : e instanceof Error
              ? e.message
              : "Não foi possível salvar.",
      });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="bloco">
      <section aria-labelledby="conplus-ret-relatorios">
        <h2 id="conplus-ret-relatorios" className="secao-titulo">
          CSV dos relatórios
        </h2>
        <p className="texto-suave">
          A folha (dia 05), o adiantamento (dia 20), as rescisões e as férias são importados nas telas DES - Folha de
          Pagamento… em Saídas · Despesas › Cadastros Geral Colaboradores. Quando a linha do relatório não traz CPF, o
          contrato ("Func:") é procurado nos contratos da aba Colaboradores e nos vínculos abaixo. O cabeçalho traz
          "código-EMPRESA", sem CNPJ: o contrato precisa ser de uma empresa só.
        </p>
        <p className="texto-suave">{contratos.length} contrato(s) no servidor para ligar os relatórios ao cadastro.</p>
      </section>

      <section aria-labelledby="conplus-ret-vinculo" className="conplus-cartao">
        <h2 id="conplus-ret-vinculo" className="secao-titulo">
          Ligar um contrato à mão
        </h2>
        <p className="texto-suave">
          Para o contrato que ainda não está na planilha da ConPlus (admissão recente): o código volta nos documentos
          admissionais que o DP manda.
        </p>
        <div className="conplus-linha-campos">
          <Campo rotulo="Empresa *">
            {(p) => (
              <select {...p} value={escolhida} onChange={(e) => setCnpj(e.target.value)}>
                {(reais.length ? reais : empresas).map((e) => (
                  <option key={e.cnpj} value={e.cnpj}>
                    {e.nome}
                  </option>
                ))}
              </select>
            )}
          </Campo>
          <Campo rotulo="Contrato (CODIGOFUNCCONTR) *">
            {(p) => (
              <input
                {...p}
                inputMode="numeric"
                value={contrato}
                onChange={(e) => setContrato(e.target.value.replace(/\D/g, ""))}
              />
            )}
          </Campo>
          <Campo rotulo="CPF *">
            {(p) => (
              <input
                {...p}
                inputMode="numeric"
                autoComplete="off"
                value={cpf}
                onChange={(e) => setCpf(e.target.value)}
              />
            )}
          </Campo>
          <Campo rotulo="Nome *">
            {(p) => <input {...p} autoComplete="off" value={nome} onChange={(e) => setNome(e.target.value)} />}
          </Campo>
        </div>
        {mensagem ? (
          <p
            className={"aviso " + (mensagem.tom === "ok" ? "aviso-ok" : "aviso-erro")}
            role={mensagem.tom === "ok" ? "status" : "alert"}
          >
            {mensagem.texto}
          </p>
        ) : null}
        <div className="botoes">
          <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => void vincular()}>
            Ligar contrato
          </button>
        </div>
      </section>

      <section aria-labelledby="conplus-ret-manuais">
        <h2 id="conplus-ret-manuais" className="secao-titulo">
          Ligados à mão · {manuais.length}
        </h2>
        {manuais.length ? (
          <ul className="lista">
            {manuais.map((x) => (
              <li key={x.id} className="item">
                <div className="item-principal">
                  <strong>{x.nome}</strong>
                  <small>
                    Contrato {x.contrato} · CPF {Conplus.mascararCpf(x.cpf)} ·{" "}
                    {empresas.find((e) => digitos(e.cnpj) === x.cnpj)?.nome ?? x.cnpj}
                  </small>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="texto-suave">Nenhum contrato ligado à mão.</p>
        )}
      </section>
    </div>
  );
}
