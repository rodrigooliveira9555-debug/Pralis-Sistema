import { useReducer } from "react";
import { centavos, moeda } from "@cicluz/shared/caixa/motor.ts";
import { Nota } from "../../vendas-pdv/VendasTela.tsx";
import { CampoTexto, LinhaDinheiro, LinhaEscolha, Pendencia, QuadroTotal } from "../dinheiro.tsx";
import { avisar, dialogo } from "../moldura.tsx";
import { Formulario, Grupo, Leituras, LinhaCampo, type Par } from "../pecas.tsx";
import { caixa } from "../ponte.ts";

// Caixa — Tesouraria: nova transferência. É MALOTE quando a origem é o Cofre e o destino é a conta de um posto (Caixa 1M…4T): exige lacre
// de abertura e de fechamento, distintos e únicos, e aceita até 50 bolsas de sangria. Qualquer outro par é transferência COMUM. Não existe
// transferência sem fundo na origem; o dinheiro sai da origem na criação e só entra no destino quando é recebido. Mesmo HTML e mesmos textos
// de dist/caixa/tesouraria-transferencia.js. Dados fictícios, em centavos, só em memória.

const novo = () => ({
  origem: "cofre",
  destino: "cx-1m",
  especie: "",
  moedas: "",
  obs: "",
  lacre: "",
  lacreFechamento: "",
  bolsas: "",
});
type Campo = keyof ReturnType<typeof novo>;
const form = novo();
let erro = "";
export function reiniciarNova() {
  Object.assign(form, novo());
  erro = "";
}

const bolsasDe = () =>
  form.bolsas
    .split(/[,\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
const nomeConta = (id: string) => caixa().conta(id).nome;
const ehMalote = () => caixa().conta(form.origem).tipo === "cofre" && caixa().conta(form.destino).tipo === "caixa";

function validar(): string {
  const C = caixa();
  const especie = centavos(form.especie);
  const moedas = centavos(form.moedas);
  const semFundo =
    "Saldo insuficiente em " + nomeConta(form.origem) + ": não existe transferência sem fundo na origem.";
  if (form.origem === form.destino) return "Conta de destino deve ser diferente da origem.";
  if (especie === null || moedas === null) return "Informe dinheiro físico e moedas (use 0,00 quando não houver).";
  if (especie + moedas <= 0) return "O valor da transferência precisa ser maior que zero.";
  if (ehMalote()) {
    const lacre = form.lacre.trim();
    const fechamento = form.lacreFechamento.trim();
    const bolsas = bolsasDe();
    if (!lacre) return "Informe o lacre do malote de abertura.";
    if (!fechamento) return "Informe o lacre aberto reservado para o fechamento do caixa.";
    const todos = [lacre, fechamento, ...bolsas];
    if (new Set(todos.map((l) => l.toLowerCase())).size !== todos.length)
      return "Os lacres de abertura, fechamento e das bolsas precisam ser diferentes entre si.";
    if (bolsas.length > 50) return "No máximo 50 bolsas por malote.";
    const repetido = todos.find((l) => C.lacreExiste(l));
    if (repetido) return "O lacre " + repetido + " já foi utilizado em outro movimento.";
  }
  return C.saldoConta(form.origem) < especie + moedas ? semFundo : "";
}

function confirmar(aoCriar: () => void) {
  const especie = centavos(form.especie)!;
  const moedas = centavos(form.moedas)!;
  const bolsas = bolsasDe();
  const malote = ehMalote();
  const pares: Par[] = [
    ["Valor total enviado", moeda(especie + moedas)],
    ["Origem → destino", nomeConta(form.origem) + " · " + nomeConta(form.destino)],
    ["Dinheiro físico", moeda(especie)],
    ["Moedas", moeda(moedas)],
    ...(malote
      ? ([
          ["Lacre do malote", form.lacre.trim()],
          ["Lacre reservado para fechamento", form.lacreFechamento.trim()],
          [
            "Lacres de retorno / sangria",
            bolsas.length ? bolsas.length + " lacre(s): " + bolsas.join(" · ") : "Nenhum",
          ],
        ] as Par[])
      : ([["Lacre", "Sem lacre: quem recebe confirma o recebimento."]] as Par[])),
  ];
  dialogo({
    titulo: "Confirmar transferência",
    subtitulo: "Confira antes de registrar a saída.",
    rotuloSalvar: "Confirmar transferência",
    padrao: true,
    corpo: (
      <Formulario>
        <Grupo titulo="Resumo da transferência" linhas={<Leituras pares={pares} />} />
      </Formulario>
    ),
    salvar: () => {
      const C = caixa();
      if (malote)
        C.criarMalote({
          destino: form.destino,
          especie,
          moedas,
          lacre: form.lacre.trim(),
          lacreFechamento: form.lacreFechamento.trim(),
          bolsas,
          criadoPor: C.quemOpera(),
        });
      else {
        const recusa = C.criarTransferencia({
          origem: form.origem,
          destino: form.destino,
          especie,
          moedas,
          observacao: form.obs.trim(),
        });
        if (recusa) return recusa;
      }
      Object.assign(form, { especie: "", moedas: "", obs: "", lacre: "", lacreFechamento: "", bolsas: "" });
      avisar(
        malote
          ? "Malote criado. O operador de " + nomeConta(form.destino) + " já pode abrir o caixa com o lacre."
          : "Transferência registrada: aguardando confirmação do destino.",
      );
      aoCriar();
      return null;
    },
  });
}

/** Quem usa remonta este bloco (key) a cada redesenho da tela: os campos nascem com o que está em form. */
export function Nova({ atualizar, aoCriar }: { atualizar: () => void; aoCriar: () => void }) {
  const [, pintar] = useReducer((n: number) => n + 1, 0);
  const C = caixa();
  if (form.destino === form.origem) form.destino = C.estado.contas.find((c) => c.id !== form.origem)!.id;
  const contas = C.estado.contas.map((c): [string, string] => [c.id, c.nome]);
  const malote = ehMalote();
  const mudar = (chave: "origem" | "destino") => (v: string) => {
    if (v) form[chave] = v;
    atualizar();
  };
  const dinheiro = (chave: "especie" | "moedas", rotulo: string) => (
    <LinhaDinheiro
      rotulo={rotulo}
      obrigatorio
      valor={form[chave]}
      aoDigitar={(v) => {
        form[chave] = v;
        pintar();
      }}
    />
  );
  const texto = (chave: Campo, rotulo: string, placeholder?: string, obrigatorio = false) => (
    <LinhaCampo rotulo={rotulo} obrigatorio={obrigatorio}>
      <CampoTexto
        valor={form[chave]}
        comoDigitado={["lacre", "lacreFechamento", "bolsas"].includes(chave)}
        {...(placeholder ? { placeholder } : {})}
        aoDigitar={(v) => {
          form[chave] = v;
        }}
      />
    </LinhaCampo>
  );
  return (
    <Formulario>
      <QuadroTotal
        rotulo="Total da transferência"
        valor={moeda((centavos(form.especie) || 0) + (centavos(form.moedas) || 0))}
      />
      <Grupo
        titulo="Contas"
        linhas={
          <>
            <LinhaEscolha rotulo="Origem / Saída" opcoes={contas} valor={form.origem} aoMudar={mudar("origem")} />
            <LinhaEscolha
              rotulo="Destino / Entrada"
              opcoes={contas.filter(([id]) => id !== form.origem)}
              valor={form.destino}
              aoMudar={mudar("destino")}
            />
          </>
        }
      >
        <Nota texto={"Disponível em " + nomeConta(form.origem) + ": " + moeda(C.saldoConta(form.origem)) + "."} />
        <Nota
          texto={
            malote
              ? "Cofre → conta de posto é MALOTE: exige lacres. O destino abre o caixa com o lacre de abertura."
              : "Entre contas e locais comuns não há lacre: o destino confirma o recebimento (a Tesouraria também pode)."
          }
        />
      </Grupo>
      <Grupo
        titulo="Valor da transferência"
        linhas={
          <>
            {dinheiro("especie", "Dinheiro físico (R$)")}
            {dinheiro("moedas", "Moedas (R$)")}
          </>
        }
      >
        <Nota texto="Dinheiro físico mais moedas. Use 0,00 quando não houver." />
      </Grupo>
      {malote ? (
        <Grupo
          titulo="Lacres do malote"
          linhas={
            <>
              {texto("lacre", "Lacre do malote de abertura", "Ex.: 002", true)}
              {texto("lacreFechamento", "Lacre do malote de fechamento", "Ex.: FCH-002", true)}
              {texto("bolsas", "Lacres de retorno / sangria (opcional)", "SNG-021, SNG-022")}
            </>
          }
        >
          <Nota texto="Lacre de abertura: selo físico, único na empresa. O operador digita este número para abrir o caixa." />
          <Nota texto="Lacre de fechamento: vai aberto dentro do malote; o operador só fecha o caixa com este lacre." />
          <Nota texto="Lacres de retorno: bolsas separadas por vírgula; o operador escolhe uma em cada sangria." />
        </Grupo>
      ) : null}
      <Grupo titulo="Observação" linhas={texto("obs", "Observação (opcional)")} />
      <Pendencia erro={erro} />
      <div className="caixa-acoes">
        <small>Recebimento: aguardando confirmação do destinatário. O dinheiro já sai da origem ao salvar.</small>
        <button
          className="btn"
          type="button"
          onClick={() => {
            erro = validar();
            if (erro) atualizar();
            else confirmar(aoCriar);
          }}
        >
          Salvar
        </button>
      </div>
    </Formulario>
  );
}
