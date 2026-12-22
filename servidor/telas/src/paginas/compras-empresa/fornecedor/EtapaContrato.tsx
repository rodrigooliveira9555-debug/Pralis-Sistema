import { Clientes, ContratoDocumento as CD, Fornecedores as F, type Fornecedores } from "@cicluz/shared";
import { useMemo, useState } from "react";
import { Janela } from "../../../componentes/Arvore";
import { Interruptor } from "../../../componentes/Campos";
import { CampoArea, CampoData, CampoLista, CampoNumero, CampoTexto } from "../../patrimonio/campos";
import { Secao } from "../../produto/Partes";
import { CampoDinheiro, dataBR, reais } from "../campos";
import { Revisao } from "../Revisao";
import { arvoreComItens, arvoreDeGrupos, marcadosDoObjeto, objetoCom, type TipoDoObjeto } from "./arvores";
import { PreviaDoContrato } from "./DocumentoContrato";
import { imprimirContrato } from "./imprimirContrato";
import { ListaAtividades } from "./ListaAtividades";
import { CampoRecorrencia } from "./Recorrencia";
import { SeletorDeItens } from "./SeletorDeItens";
import { JanelaTiposContrato } from "./TiposContrato";

// Etapa Contrato do fornecedor, em blocos na ordem em que o documento é montado (18/11/2026, Rodrigo; migração para React, 22/12/2026):
// 1 Contratante · 2 Contratado · 3 Objeto · 4 Valor, vencimento e reajuste · 5 Incluso · 6 Não incluso · 7 Rescisão · 8 Tipo de contrato e
// cláusulas · 9 Assinaturas e documento. Tudo só informado: sem cobrança, sem lançamento e sem cálculo de reajuste. O cadastro de cliente
// ainda usa a etapa do site antigo (dist/compras/contratos.js).
type Contrato = Fornecedores.Contrato;
type Atividades = Contrato["atividadesIncluidas"];

const lerPercentual = (t: string) => {
  const n = Number(t.replace("%", "").replace(",", ".").trim());
  return t.trim() && Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
};
const textoPercentual = (n: number | null | undefined) => (typeof n === "number" ? String(n).replace(".", ",") : "");
/** Percentual com vírgula. O texto fica como foi digitado ("12," no meio do caminho); valor muda por fora quando o cálculo é ao contrário. */
function CampoPercentual(p: {
  rotulo: string;
  valor: number | null | undefined;
  aoMudar: (n: number | null) => void;
  dica?: string;
  placeholder?: string;
}) {
  const [texto, setTexto] = useState(textoPercentual(p.valor));
  const mostrado = lerPercentual(texto) === (p.valor ?? null) ? texto : textoPercentual(p.valor);
  return (
    <CampoNumero
      rotulo={p.rotulo}
      dica={p.dica}
      valor={mostrado}
      {...(p.placeholder ? { placeholder: p.placeholder } : {})}
      aoMudar={(t) => {
        setTexto(t);
        p.aoMudar(lerPercentual(t));
      }}
    />
  );
}

export function EtapaContrato(p: {
  f: Fornecedores.Fornecedor;
  apoio: Fornecedores.ApoioFornecedor;
  podeEditar: boolean;
  ocultos: boolean;
  aoMudar: (contrato: Contrato) => void;
  aoMudarModelos: (modelos: Fornecedores.ModeloContrato[]) => void;
}) {
  const { apoio } = p;
  const c = p.f.contrato;
  const mudar = (x: Partial<Contrato>) => p.aoMudar({ ...c, ...x });
  const [notas, setNotas] = useState("");
  const [avisoRescisao, setAvisoRescisao] = useState("");
  const [tipos, setTipos] = useState(false);
  const [trocarPor, setTrocarPor] = useState<Fornecedores.ModeloContrato | null>(null);
  const [aviso, setAviso] = useState("");
  const [previa, setPrevia] = useState<"" | "ver" | "assinar">("");

  const inteiro = F.paraGravar(p.f);
  const ctx = useMemo<CD.ContextoDoContrato>(
    () => ({
      empresas: apoio.empresas,
      hierarquia: apoio.hierarquia,
      produtos: new Map(apoio.produtos.map((x) => [x.id, x.nome])),
      bens: new Map(apoio.bens.map((x) => [x.id, x.nome])),
    }),
    [apoio],
  );
  const partes = CD.partesDoContrato(inteiro, "fornecedor", ctx);
  const linhasDaParte = (x: CD.Parte): [string, string][] => [
    [x.pf ? "Nome completo" : "Razão social", x.nome],
    ["Nome fantasia", x.fantasia],
    [x.pf ? "CPF" : "CNPJ", x.documento],
    ["Endereço", x.endereco],
    ["Representante legal", [x.representante, x.cargo].filter(Boolean).join(" — ")],
    ["Qualificação do representante", x.qualificacao],
  ];
  const quemAssina = (x: CD.Parte) =>
    [x.nome, [x.representante, x.cargo].filter(Boolean).join(" — ")].filter(Boolean).join(" · ");

  /* ---------- 3 Objeto ---------- */
  const nomes = CD.nomesDoObjeto(c.objeto, ctx);
  const caixaObjeto = (tipo: TipoDoObjeto, rotulo: string, dica: string, escolhidos: string[], classe: string) => {
    const marcados = marcadosDoObjeto(c.objeto, tipo);
    const conj = new Set(marcados);
    return (
      <div className={"compras-objeto " + classe} role="group" aria-label={rotulo}>
        <span className="rotulo-forte">{rotulo}</span>
        <SeletorDeItens
          botao={
            marcados.length ? marcados.length + (marcados.length === 1 ? " vinculado" : " vinculados") : "Vincular"
          }
          rotulo={rotulo + ": " + dica}
          titulo={dica}
          marcados={marcados}
          vazio="Nada cadastrado."
          nos={() =>
            tipo === "produto"
              ? arvoreComItens(apoio.mercadorias, apoio.produtos, conj, "prd:", ["produto", "produtos"])
              : tipo === "despesa"
                ? arvoreDeGrupos(apoio.despesas, conj)
                : arvoreComItens(
                    apoio.patrimonios,
                    apoio.bens.map((b) => ({ ...b, ativo: !b.baixado })),
                    conj,
                    "bem:",
                    ["patrimônio", "patrimônios"],
                  )
          }
          aoConfirmar={(ids) => mudar({ objeto: objetoCom(c.objeto, tipo, ids) })}
        />
        {escolhidos.length ? <small className="texto-suave">{escolhidos.join("; ")}</small> : null}
      </div>
    );
  };

  /* ---------- 4 Valor, vencimento e reajuste ---------- */
  const formas: (readonly [string, string])[] = [...F.FORMAS_PAGAMENTO_FORNECEDOR];
  const antiga = Clientes.FORMAS_PAGAMENTO_CONTRATO.find(([id]) => id === c.formaPagamento);
  if (antiga && !formas.some(([id]) => id === antiga[0])) formas.push([antiga[0], antiga[1] + " (cadastro anterior)"]);
  const sexta = c.formaPagamento === "dinheiro";
  const salario = apoio.salario;
  const comMinimo = Boolean(c.salarioMinimo?.ativo);
  const pct = c.salarioMinimo?.percentual ?? null;
  const esperado = salario && pct ? Clientes.valorDoPercentualDoMinimo(salario.valorCentavos, pct) : null;
  const mudarValor = (v: number) => {
    const novo = comMinimo && salario ? Clientes.percentualDoValorSobreMinimo(v, salario.valorCentavos) : null;
    mudar({ valorCentavos: v || null, ...(novo ? { salarioMinimo: { ativo: true, percentual: novo } } : {}) });
  };
  const mudarMinimo = (ativo: boolean, percentual: number | null) => {
    const v =
      ativo && salario && percentual ? Clientes.valorDoPercentualDoMinimo(salario.valorCentavos, percentual) : null;
    mudar({
      salarioMinimo: { ativo, percentual },
      ...(ativo ? { reajuste: "salario-minimo", reajustePercentual: null } : {}),
      ...(v != null ? { valorCentavos: v } : {}),
    });
  };
  const notaMinimo = !salario
    ? "Sem o salário mínimo cadastrado, o percentual não vira valor."
    : esperado != null && c.valorCentavos != null && esperado !== c.valorCentavos
      ? "Atenção: pelo salário vigente, este percentual dá " +
        reais(esperado) +
        ", e o valor do contrato está em " +
        reais(c.valorCentavos) +
        ". Digite o percentual de novo para atualizar o valor."
      : "Digite o percentual para calcular o valor, ou o valor para calcular o percentual.";

  /* ---------- 8 Tipo de contrato ---------- */
  const modelos = apoio.modelos.filter((m) => m.ativo || m.id === c.modeloId);
  const opcoesModelo = modelos.map((m) => [m.id, m.nome + (m.ativo ? "" : " (inativo)")] as const);
  if (c.modeloId && !modelos.some((m) => m.id === c.modeloId))
    opcoesModelo.push([c.modeloId, (c.modeloNome || "Tipo") + " (modelo removido)"]);
  const aplicar = (m: Fornecedores.ModeloContrato) => {
    const r = F.aplicarModelo(c, m);
    p.aoMudar(r.contrato);
    setNotas(r.notas.join(" "));
    setTrocarPor(null);
  };
  const escolherModelo = (id: string) => {
    const m = modelos.find((x) => x.id === id);
    if (!m) return;
    if (!c.modeloId || c.modeloId === m.id) aplicar(m);
    else setTrocarPor(m);
  };
  const clausulas = c.clausulas ?? [];
  const extras = c.camposAdicionaisDef ?? [];
  const valorExtra = (id: string, v: string | number | null) =>
    mudar({ camposAdicionais: { ...c.camposAdicionais, [id]: v } });

  /* ---------- 9 Documento ---------- */
  function documento(acao: "imprimir" | "ver" | "assinar") {
    if (p.ocultos)
      return setAviso(
        "Os dados pessoais deste fornecedor estão ocultos para você. O contrato só é gerado por quem tem acesso a eles, liberado pelo administrador.",
      );
    const faltas = Clientes.faltasDoContrato(inteiro as unknown as Clientes.ClienteRegra, "fornecedor");
    if (faltas.length) return setAviso(CD.avisoDeFaltas(faltas));
    setAviso("");
    if (acao === "imprimir") imprimirContrato(CD.montarDocumento(inteiro, "fornecedor", ctx));
    else setPrevia(acao);
  }

  return (
    <>
      <Secao
        titulo="1 · Contratante"
        sub="Quem contrata: a sua empresa. Os dados vêm de Configurações → Empresa → Dados da Empresa."
      >
        <CampoLista
          rotulo="Empresa contratante"
          valor={c.contratanteEmpresaId ?? ""}
          vazio="Selecione a empresa"
          opcoes={apoio.empresas.map(
            (e) =>
              [
                e.id,
                (e.razaoSocial || e.nomeFantasia || "(empresa sem nome)") + (e.vinculo === "matriz" ? " (Matriz)" : ""),
              ] as const,
          )}
          aoMudar={(id) => mudar({ contratanteEmpresaId: id })}
        />
        {apoio.empresas.length ? null : (
          <p className="texto-suave">
            Nenhuma empresa cadastrada. Cadastre em Configurações → Empresa → Dados da Empresa para ela aparecer aqui.
          </p>
        )}
        <Revisao linhas={linhasDaParte(partes.contratante)} />
      </Secao>
      <Secao
        titulo="2 · Contratado"
        sub="Quem é contratado: este fornecedor. Os dados vêm das etapas anteriores deste cadastro."
      >
        <Revisao linhas={linhasDaParte(partes.contratado)} />
      </Secao>
      <Secao
        titulo="3 · Objeto do contrato"
        sub="O que está sendo contratado: produtos, despesas e/ou patrimônios, escolhidos dos cadastros que já existem. Pode ter um ou vários."
      >
        {caixaObjeto(
          "produto",
          "MER - Grupos de Mercadorias",
          "Escolher grupos, subgrupos ou produtos deste contrato",
          nomes.produtos,
          "compras-objeto-mer",
        )}
        {caixaObjeto(
          "despesa",
          "DES - Grupos de Despesas",
          "Escolher os grupos e subgrupos de despesa deste contrato",
          nomes.despesas,
          "compras-objeto-des",
        )}
        {caixaObjeto(
          "patrimonio",
          "RET - Patrimônios",
          "Escolher grupos ou patrimônios deste contrato",
          nomes.patrimonios,
          "compras-objeto-ret",
        )}
      </Secao>
      <Secao
        titulo="4 · Valor, vencimento e reajuste"
        sub="Quanto é, como e quando se paga, por quanto tempo vale e como o valor é reajustado."
      >
        <CampoLista
          rotulo="Forma de pagamento"
          valor={c.formaPagamento ?? ""}
          vazio="Selecione"
          opcoes={formas}
          aoMudar={(f) =>
            mudar({
              formaPagamento: f,
              diaPagamento: f === "dinheiro" ? "sexta" : "",
              ...(f === "dinheiro" ? { vencimentoData: "" } : {}),
            })
          }
        />
        {sexta ? (
          <p className="texto-suave">
            Dia de pagamento: <strong>Toda sexta-feira</strong>. Só informativo: o sistema não faz o pagamento nem marca
            como pago.
          </p>
        ) : c.formaPagamento ? (
          <CampoData
            rotulo={c.formaPagamento === "boleto" ? "Data de vencimento do boleto" : "Data de vencimento"}
            valor={c.vencimentoData ?? ""}
            aoMudar={(vencimentoData) => mudar({ vencimentoData })}
          />
        ) : null}
        <CampoRecorrencia
          valor={c.recorrencia ?? ""}
          personalizada={c.recorrenciaPersonalizada}
          aoMudar={(recorrencia, recorrenciaPersonalizada) =>
            mudar({ recorrencia, ...(recorrenciaPersonalizada ? { recorrenciaPersonalizada } : {}) })
          }
        />
        <CampoDinheiro
          rotulo="Valor (R$)"
          centavos={c.valorCentavos ?? 0}
          aoMudar={mudarValor}
          dica={F.resumoValorRecorrencia(c.valorCentavos, c.recorrencia)}
        />
        <Interruptor rotulo="Referência do salário mínimo" ligado={comMinimo} aoMudar={(v) => mudarMinimo(v, pct)} />
        {comMinimo ? (
          <>
            <p className="texto-suave">
              {salario
                ? "Salário mínimo vigente: " +
                  reais(salario.valorCentavos) +
                  ", desde " +
                  dataBR(salario.inicio) +
                  ". Vem de Configurações → Diversos → Salário Mínimo Vigente." +
                  (salario.alerta ? " Atenção: " + salario.alerta : "")
                : "Ainda não há salário mínimo cadastrado. "}
              {salario ? null : (
                <a href="/novo/salario-minimo" target="_blank" rel="noopener">
                  Cadastrar salário mínimo
                </a>
              )}
            </p>
            <CampoPercentual
              rotulo="Percentual do salário mínimo (%)"
              valor={pct}
              placeholder="Ex.: 50"
              dica={notaMinimo}
              aoMudar={(n) => mudarMinimo(true, n)}
            />
          </>
        ) : null}
        <CampoData rotulo="Início da vigência" valor={c.inicio ?? ""} aoMudar={(inicio) => mudar({ inicio })} />
        <CampoData rotulo="Término da vigência" valor={c.fim ?? ""} aoMudar={(fim) => mudar({ fim })} />
        <CampoLista
          rotulo="Reajuste"
          valor={comMinimo ? "salario-minimo" : (c.reajuste ?? "")}
          vazio="Selecione"
          desabilitado={comMinimo}
          opcoes={Clientes.REAJUSTES_CONTRATO}
          dica={
            comMinimo
              ? "Vinculado ao salário mínimo: o valor é um percentual dele, então o reajuste acompanha o salário mínimo."
              : "Só o índice combinado; o sistema não calcula o reajuste."
          }
          aoMudar={(reajuste) =>
            mudar({ reajuste, ...(reajuste === "percentual" ? {} : { reajustePercentual: null }) })
          }
        />
        {c.reajuste === "percentual" && !comMinimo ? (
          <CampoPercentual
            rotulo="Percentual do reajuste (%) *"
            valor={c.reajustePercentual}
            placeholder="0,00"
            aoMudar={(n) => mudar({ reajustePercentual: n })}
          />
        ) : null}
        <CampoArea
          rotulo="Observações do contrato"
          linhas={3}
          valor={c.observacoes ?? ""}
          aoMudar={(observacoes) => mudar({ observacoes })}
        />
      </Secao>
      <Secao titulo="5 · O que está incluso" sub="As atividades e responsabilidades que fazem parte do contrato.">
        <ListaAtividades
          incluidas
          itens={c.atividadesIncluidas ?? []}
          outra={c.atividadesExcluidas ?? []}
          despesas={apoio.despesas}
          aoMudar={(l) => mudar({ atividadesIncluidas: l as Atividades })}
        />
      </Secao>
      <Secao titulo="6 · O que não está incluso" sub="O que fica de fora, para não haver dúvida depois.">
        <ListaAtividades
          incluidas={false}
          itens={c.atividadesExcluidas ?? []}
          outra={c.atividadesIncluidas ?? []}
          despesas={apoio.despesas}
          aoMudar={(l) => mudar({ atividadesExcluidas: l as Atividades })}
        />
      </Secao>
      <Secao titulo="7 · Condições de rescisão" sub="Como o contrato pode ser encerrado e com quanto tempo de aviso.">
        <CampoArea
          rotulo="Condições de rescisão"
          linhas={5}
          valor={c.rescisao ?? ""}
          aoMudar={(rescisao) => mudar({ rescisao })}
        />
        <div className="item-acoes">
          <button
            type="button"
            className="botao"
            onClick={() => {
              if (c.rescisao?.trim())
                return setAvisoRescisao("Já existe um texto: apague-o antes, se quiser usar o sugerido.");
              mudar({ rescisao: F.RESCISAO_SUGERIDA });
              setAvisoRescisao(
                "Texto sugerido inserido: preencha o prazo e revise com quem cuida da parte jurídica da empresa.",
              );
            }}
          >
            Usar texto sugerido
          </button>
        </div>
        {avisoRescisao ? (
          <p className="texto-suave" role="status">
            {avisoRescisao}
          </p>
        ) : null}
      </Secao>
      <Secao
        titulo="8 · Tipo de contrato e cláusulas"
        sub="Opcional: um tipo de contrato traz cláusulas e campos prontos, que se somam aos blocos acima."
      >
        <CampoLista
          rotulo="Tipo de contrato"
          valor={c.modeloId ?? ""}
          vazio={opcoesModelo.length ? "Selecione o tipo de contrato" : "Nenhum tipo de contrato cadastrado"}
          opcoes={opcoesModelo}
          aoMudar={escolherModelo}
        />
        {notas ? (
          <p className="texto-suave" role="status">
            {notas}
          </p>
        ) : null}
        {clausulas.length ? (
          <>
            <span className="rotulo-forte">
              Cláusulas do tipo de contrato (cópia da versão {c.modeloVersao || "—"})
            </span>
            <ol className="compras-contrato-itens">
              {clausulas.map((x, i) => (
                <li key={i} className="compras-contrato-texto">
                  {x.titulo ? <b>{x.titulo}: </b> : null}
                  {x.texto}
                </li>
              ))}
            </ol>
          </>
        ) : null}
        {extras.length ? <span className="rotulo-forte">Informações adicionais do contrato</span> : null}
        {extras.map((d) => {
          const v = c.camposAdicionais?.[d.id];
          const rotulo = d.rotulo + (d.obrigatorio ? " *" : "");
          const t = v == null ? "" : String(v);
          return d.tipo === "data" ? (
            <CampoData key={d.id} rotulo={rotulo} valor={t} aoMudar={(x) => valorExtra(d.id, x)} />
          ) : d.tipo === "moeda" ? (
            <CampoDinheiro
              key={d.id}
              rotulo={rotulo}
              centavos={typeof v === "number" ? v : 0}
              aoMudar={(x) => valorExtra(d.id, x || "")}
            />
          ) : d.tipo === "numero" ? (
            <CampoNumero key={d.id} rotulo={rotulo} valor={t} aoMudar={(x) => valorExtra(d.id, x)} />
          ) : (
            <CampoTexto key={d.id} rotulo={rotulo} valor={t} max={500} aoMudar={(x) => valorExtra(d.id, x)} />
          );
        })}
        <div className="item-acoes">
          <button type="button" className="botao" onClick={() => setTipos(true)}>
            Tipos de contrato
          </button>
        </div>
      </Secao>
      <Secao
        titulo="9 · Assinaturas e documento"
        sub="Confira quem assina por cada parte e gere o documento. A assinatura é feita no papel impresso."
      >
        <Revisao
          linhas={[
            ["Assina pelo contratante", quemAssina(partes.contratante)],
            ["Assina pelo contratado", quemAssina(partes.contratado)],
          ]}
        />
        {aviso ? (
          <p className="aviso aviso-erro" role="alert">
            {aviso}
          </p>
        ) : null}
        <div className="item-acoes">
          <button type="button" className="botao" onClick={() => documento("imprimir")}>
            Imprimir / Assinatura Física
          </button>
          <button type="button" className="botao" onClick={() => documento("assinar")}>
            Enviar / Assinatura Digital
          </button>
          <button type="button" className="botao" onClick={() => documento("ver")}>
            Visualizar contrato
          </button>
        </div>
      </Secao>

      {tipos ? (
        <JanelaTiposContrato
          modelos={apoio.modelos}
          despesas={apoio.despesas}
          podeEditar={p.podeEditar}
          aoMudar={p.aoMudarModelos}
          aoFechar={() => setTipos(false)}
        />
      ) : null}
      {trocarPor ? (
        <Janela
          titulo="Trocar o tipo de contrato?"
          aberta
          aoFechar={() => setTrocarPor(null)}
          rodape={
            <>
              <button type="button" className="botao" onClick={() => setTrocarPor(null)}>
                Cancelar
              </button>
              <button type="button" className="botao botao-cheio" onClick={() => aplicar(trocarPor)}>
                Trocar
              </button>
            </>
          }
        >
          <p>
            As cláusulas e os campos adicionais do tipo atual ({c.modeloNome}) serão trocados pelos de "{trocarPor.nome}
            ". As atividades que você já tem ficam, e o que já estava preenchido é mantido.
          </p>
        </Janela>
      ) : null}
      {previa === "ver" ? (
        <Janela
          titulo={CD.tituloDoContrato(inteiro, "fornecedor") + " — visualização"}
          aberta
          aoFechar={() => setPrevia("")}
        >
          <PreviaDoContrato documento={CD.montarDocumento(inteiro, "fornecedor", ctx)} />
        </Janela>
      ) : previa === "assinar" ? (
        <Janela titulo="Assinatura digital" aberta aoFechar={() => setPrevia("")}>
          <p>A assinatura digital ainda não está ativa neste sistema.</p>
          <p className="texto-suave">
            Falta contratar e integrar um serviço de assinatura eletrônica. Enquanto isso, nada é enviado e nenhuma
            assinatura é registrada. Use "Imprimir / Assinatura Física" para assinar à mão.
          </p>
        </Janela>
      ) : null}
    </>
  );
}
