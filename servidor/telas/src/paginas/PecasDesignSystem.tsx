import { useRef, useState } from "react";
import { Tela } from "../moldura/Tela";
import { CampoData, CartaoEtapas } from "../ds/Etapas";
import { CampoHora } from "../ds/Hora";
import { CartaoValor, type AlcaValor } from "../ds/Valor";
import { BotoesDoFim, CampoTexto, CartoesEscolha, ICONE, LinhaBarra, LinhaChave, Nota, Quadro } from "../ds/Pecas";

// Peças do Design System em React (parte 1, 22/12/2026): a página de conferência. Monta o "Modelo de preenchimento" do site (Desenvolvimento
// do Sistema › Modelos de Tela) só com as peças React, para comparar lado a lado com o do site e para o teste medir as duas. Fica fora do menu
// (abrir por /novo/pecas-design-system), como o "Ver como celular". Nada é gravado.

const ETAPAS = ["Dados", "Contato", "Endereço", "Contrato", "Revisão"];
const mascaraCpf = (v: string) =>
  v
    .replace(/\D/g, "")
    .slice(0, 11)
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1-$2");
const mascaraTelefone = (v: string) =>
  v
    .replace(/\D/g, "")
    .slice(0, 11)
    .replace(/^(\d{2})(\d)/, "($1) $2")
    .replace(/(\d{5})(\d{1,4})$/, "$1-$2");

export function PecasDesignSystem() {
  return new URLSearchParams(window.location.search).get("modelo") === "lancamento" ? (
    <ModeloLancamento />
  ) : (
    <ModeloPreenchimento />
  );
}

function ModeloPreenchimento() {
  const [etapa, setEtapa] = useState(0);
  const [ativo, setAtivo] = useState(true);
  const [cadastro, setCadastro] = useState<"fisica" | "juridica" | null>("fisica");
  const [pessoa, setPessoa] = useState<"fisica" | "juridica">("fisica");
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [nascimento, setNascimento] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [whats, setWhats] = useState(false);
  const [aviso, setAviso] = useState("");

  return (
    <Tela
      origem="formularios"
      titulo="Modelo de preenchimento"
      subtitulo="Peças do Design System em React · conferência"
    >
      <CartaoEtapas etapas={ETAPAS} atual={etapa} aoIr={setEtapa} />
      {etapa === 0 ? (
        <>
          <Quadro titulo="Situação">
            <LinhaChave
              icone={ICONE.chave}
              rotulo="Situação"
              ligada={ativo}
              aoMudar={setAtivo}
              textos={["Ativo", "Inativo"]}
            />
            <div className="ds-linha">
              <span className="ds-linha-icone" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18">
                  <path d={ICONE.pasta} />
                </svg>
              </span>
              <span className="ds-rotulo">Tipo de cadastro *</span>
            </div>
            <CartoesEscolha
              rotulo="Tipo de cadastro"
              valor={cadastro}
              aoMudar={setCadastro}
              opcoes={[
                { valor: "fisica", titulo: "Pessoa física", texto: "Cadastro por CPF", icone: ICONE.pessoa },
                {
                  valor: "juridica",
                  titulo: "Pessoa jurídica",
                  texto: "Cadastro por CNPJ",
                  icone: "M4 21V5h10v16M14 9h6v12M8 9h2M8 13h2M8 17h2",
                },
              ]}
            />
          </Quadro>
          <Quadro titulo="Identificação">
            <LinhaBarra
              icone={ICONE.pessoa}
              rotulo="Tipo de pessoa"
              opcoes={[
                ["fisica", "Física"],
                ["juridica", "Jurídica"],
              ]}
              valor={pessoa}
              aoMudar={setPessoa}
            />
            <CampoTexto
              icone={ICONE.pessoa}
              rotulo="Nome completo"
              obrigatorio
              valor={nome}
              aoMudar={setNome}
              exemplo="Ex: Maria Exemplo"
              maximo={80}
            />
            <CampoTexto
              icone={ICONE.documento}
              rotulo="CPF"
              valor={cpf}
              aoMudar={setCpf}
              exemplo="000.000.000-00"
              modo="numeric"
              mascara={mascaraCpf}
            />
            <CampoData rotulo="Data de nascimento" valor={nascimento} aoMudar={setNascimento} />
          </Quadro>
        </>
      ) : (
        <Quadro titulo="Contato">
          <CampoTexto
            icone={ICONE.telefone}
            rotulo="Telefone"
            tipo="tel"
            modo="tel"
            valor={telefone}
            aoMudar={setTelefone}
            exemplo="(00) 00000-0000"
            mascara={mascaraTelefone}
          />
          <LinhaChave icone={ICONE.telefone} rotulo="É WhatsApp" ligada={whats} aoMudar={setWhats} />
          <CampoTexto
            icone={ICONE.email}
            rotulo="E-mail"
            tipo="email"
            modo="email"
            valor={email}
            aoMudar={setEmail}
            exemplo="nome@exemplo.com"
          />
        </Quadro>
      )}
      <BotoesDoFim
        voltar={etapa > 0 ? { rotulo: "Voltar", aoTocar: () => setEtapa(etapa - 1) } : undefined}
        avancar={
          etapa < ETAPAS.length - 1
            ? { rotulo: "Avançar", aoTocar: () => setEtapa(etapa + 1) }
            : { rotulo: "Salvar", aoTocar: () => setAviso("Modelo do Design System: nada é gravado.") }
        }
      />
      {aviso ? (
        <p className="aviso aviso-ok" role="status">
          {aviso}
        </p>
      ) : null}
      <Nota>
        Modelo do Design System: nada é gravado. Confira os campos e compare com o Modelo de preenchimento do site.
      </Nota>
    </Tela>
  );
}

/** O "Modelo de lançamento" (parte 2): o cartão do valor com a calculadora e os campos de data, hora, barra e chave. */
function ModeloLancamento() {
  const valor = useRef<AlcaValor | null>(null);
  const [data, setData] = useState(() => new Date().toISOString().slice(0, 10));
  const [hora, setHora] = useState("");
  const [forma, setForma] = useState<"dinheiro" | "pix" | "cartao">("dinheiro");
  const [conferido, setConferido] = useState(false);
  const [aviso, setAviso] = useState("");
  return (
    <Tela origem="formularios" titulo="Modelo de lançamento" subtitulo="Peças do Design System em React · conferência">
      <CartaoValor ref={valor} rotulo="Valor do lançamento *" />
      <Quadro titulo="Data/Horário">
        <CampoData rotulo="Data do lançamento" obrigatorio valor={data} aoMudar={setData} />
        <CampoHora rotulo="Horário" valor={hora} aoMudar={setHora} />
      </Quadro>
      <Quadro titulo="Pagamento">
        <LinhaBarra
          icone={ICONE.documento}
          rotulo="Forma de pagamento"
          opcoes={[
            ["dinheiro", "Dinheiro"],
            ["pix", "Pix"],
            ["cartao", "Cartão"],
          ]}
          valor={forma}
          aoMudar={setForma}
        />
        <LinhaChave
          icone={ICONE.check}
          rotulo="Conferido"
          ligada={conferido}
          aoMudar={setConferido}
          textos={["Conf.", "S/conf"]}
        />
      </Quadro>
      <BotoesDoFim
        avancar={{
          rotulo: "Salvar",
          aoTocar: () => {
            const r = valor.current?.finalizar();
            setAviso(
              !r
                ? ""
                : "erro" in r
                  ? r.erro
                  : "Modelo do Design System: nada é gravado. Valor fechado: " +
                    (r.total / 100).toFixed(2).replace(".", ",") +
                    ".",
            );
          },
        }}
      />
      {aviso ? (
        <p className="aviso aviso-ok" role="status">
          {aviso}
        </p>
      ) : null}
      <Nota>
        Modelo do Design System: nada é gravado. Confira os campos e compare com o Modelo de lançamento do site.
      </Nota>
    </Tela>
  );
}
