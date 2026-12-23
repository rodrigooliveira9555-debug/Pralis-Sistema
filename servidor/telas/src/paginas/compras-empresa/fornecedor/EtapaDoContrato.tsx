import {
  Acoes,
  Bloco,
  Botao,
  CampoArea,
  CampoData,
  CampoDinheiro,
  CampoLista,
  CampoNumero,
  CampoTexto,
  Erro,
  Interruptor,
  Janela,
  JanelaDeEscolha,
  LinhaDeVinculo,
  Nota,
  Numerada,
  Revisao,
  Secao,
  Subtitulo,
  dataBR,
  reais,
} from "@cicluz/pecas-contrato";
import {
  Clientes,
  ContratoDocumento as CD,
  Fornecedores as F,
  ProducaoDominio,
  type Fornecedores,
} from "@cicluz/shared";
import { useEffect, useMemo, useState } from "react";
import { arvoreComItens, arvoreDeGrupos, marcadosDoObjeto, objetoCom, type TipoDoObjeto } from "./arvores";
import { PreviaDoContrato } from "./DocumentoContrato";
import { imprimirContrato } from "./imprimirContrato";
import { JanelaDeTipos, type GravarModelo } from "./JanelaDeTipos";
import { ListaAtividades } from "./ListaAtividades";
import { CampoRecorrencia } from "./Recorrencia";

// Etapa Contrato, a MESMA no cadastro de fornecedor (/novo) e no de cliente (dentro do site), em blocos na ordem em que o documento é montado
// (18/11/2026, Rodrigo; migração para React, 22/12/2026): 1 Contratante · 2 Contratado · 3 Objeto · 4 Valor, vencimento e reajuste · 5 Incluso ·
// 6 Não incluso · 7 Rescisão · 8 Tipo de contrato e cláusulas · 9 Assinaturas e documento. Tudo só informado: sem cobrança, sem lançamento e
// sem cálculo de reajuste. papel "fornecedor": a sua empresa contrata o fornecedor; "cliente": o cliente contrata a sua empresa.
// Os campos, janelas e botões vêm de "@cicluz/pecas-contrato", o desenho de cada lugar (ver pecas.tsx).
type Contrato = Fornecedores.Contrato;
type Atividades = Contrato["atividadesIncluidas"];
/** O que a etapa usa dos outros cadastros. */
export type ApoioDoContrato = Pick<
  Fornecedores.ApoioFornecedor,
  "modelos" | "mercadorias" | "despesas" | "patrimonios" | "produtos" | "bens" | "empresas" | "hierarquia" | "salario"
>;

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

const OBJETOS = [
  {
    tipo: "produto",
    rotulo: "MER - Grupos de Mercadorias",
    dica: "Escolher grupos, subgrupos ou produtos deste contrato",
    titulo: "Produtos do contrato: grupos de mercadorias",
    busca: "Buscar grupo, subgrupo ou produto",
    vazio: "Nenhum grupo de mercadorias cadastrado em Saídas › Grupos de Mercadorias.",
    nomes: "produtos",
  },
  {
    tipo: "despesa",
    rotulo: "DES - Grupos de Despesas",
    dica: "Escolher os grupos e subgrupos de despesa deste contrato",
    titulo: "Despesas do contrato: grupos de despesa",
    busca: "Buscar grupo ou subgrupo",
    vazio: "Nenhum grupo de despesa cadastrado em Saídas › Grupos de Despesas.",
    nomes: "despesas",
  },
  {
    tipo: "patrimonio",
    rotulo: "RET - Patrimônios",
    dica: "Escolher grupos ou patrimônios deste contrato",
    titulo: "Patrimônios do contrato: grupos de patrimônio",
    busca: "Buscar grupo ou patrimônio",
    vazio: "Nenhuma categoria de patrimônio disponível.",
    nomes: "patrimonios",
  },
] as const;

export function EtapaDoContrato(p: {
  papel: CD.Papel;
  /** O cadastro inteiro como será gravado (as partes do contrato vêm dele); o contrato é o da propriedade ao lado. */
  registro: Record<string, unknown>;
  contrato: Contrato;
  apoio: ApoioDoContrato;
  /** Cliente mensal: a forma e o vencimento vêm das Informações de cobrança. */
  mensal?: boolean;
  podeEditar: boolean;
  /** Antes de cada documento: por que ele não pode sair (dado pessoal oculto ou que não abriu), ou vazio. Nunca sai com o CPF em branco. */
  conferirAntes: () => string | Promise<string>;
  aoMudar: (contrato: Contrato) => void;
  gravarModelo: GravarModelo;
  aoMudarModelos: (modelos: Fornecedores.ModeloContrato[]) => void;
}) {
  const { apoio, papel, contrato: c } = p;
  const cliente = papel === "cliente";
  const CHAVE = Clientes.papelContrato(papel);
  const mudar = (x: Partial<Contrato>) => p.aoMudar({ ...c, ...x });
  const [notas, setNotas] = useState("");
  const [avisoRescisao, setAvisoRescisao] = useState("");
  const [tipos, setTipos] = useState(false);
  const [trocarPor, setTrocarPor] = useState<Fornecedores.ModeloContrato | null>(null);
  const [aviso, setAviso] = useState("");
  const [previa, setPrevia] = useState<"" | "ver" | "assinar">("");
  const [escolhendo, setEscolhendo] = useState<TipoDoObjeto | "">("");

  // A sua empresa já vem escolhida (a primeira) quando o contrato ainda não tem uma, ou quando a que tinha não existe mais.
  const guardada = c[CHAVE.empresa] ?? "";
  const empresaId = apoio.empresas.some((e) => e.id === guardada) ? guardada : (apoio.empresas[0]?.id ?? "");
  useEffect(() => {
    if (empresaId && empresaId !== guardada) mudar({ [CHAVE.empresa]: empresaId });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando a empresa certa muda
  }, [empresaId, guardada]);

  const inteiro: Record<string, unknown> = { ...p.registro, contrato: { ...c, [CHAVE.empresa]: empresaId } };
  const ctx = useMemo<CD.ContextoDoContrato>(
    () => ({
      empresas: apoio.empresas,
      hierarquia: apoio.hierarquia,
      produtos: new Map(apoio.produtos.map((x) => [x.id, x.nome])),
      bens: new Map(apoio.bens.map((x) => [x.id, x.nome])),
      categoriasPatrimonio: ProducaoDominio.CATEGORIAS as unknown as readonly (readonly [string, string])[],
    }),
    [apoio],
  );
  const partes = CD.partesDoContrato(inteiro, papel, ctx);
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
  const daEmpresa = "Os dados vêm de Configurações → Empresa → Dados da Empresa.";
  const doCadastro = "Os dados vêm das etapas anteriores deste cadastro.";
  const escolhaDaEmpresa = (
    <>
      <CampoLista
        rotulo={cliente ? "Empresa contratada" : "Empresa contratante"}
        valor={empresaId}
        vazio="Selecione a empresa"
        opcoes={apoio.empresas.map(
          (e) =>
            [
              e.id,
              (e.razaoSocial || e.nomeFantasia || "(empresa sem nome)") + (e.vinculo === "matriz" ? " (Matriz)" : ""),
            ] as const,
        )}
        aoMudar={(id) => (id ? mudar({ [CHAVE.empresa]: id }) : undefined)}
      />
      {apoio.empresas.length ? null : (
        <Nota>
          Nenhuma empresa cadastrada. Cadastre em Configurações → Empresa → Dados da Empresa para ela aparecer aqui.
        </Nota>
      )}
    </>
  );

  /* ---------- 3 Objeto ---------- */
  const nomes = CD.nomesDoObjeto(c.objeto, ctx);
  const nosDoObjeto = (tipo: TipoDoObjeto) => {
    const conj = new Set(marcadosDoObjeto(c.objeto, tipo));
    if (tipo === "produto")
      return arvoreComItens(apoio.mercadorias, apoio.produtos, conj, "prd:", ["produto", "produtos"]);
    if (tipo === "despesa") return arvoreDeGrupos(apoio.despesas, conj);
    const bens = apoio.bens.map((b) => ({ ...b, ativo: !b.baixado }));
    return arvoreComItens(apoio.patrimonios, bens, conj, "bem:", ["patrimônio", "patrimônios"]);
  };
  const escolha = OBJETOS.find((o) => o.tipo === escolhendo);

  /* ---------- 4 Valor, vencimento e reajuste ---------- */
  const mensal = cliente && Boolean(p.mensal);
  // No fornecedor, boleto ou dinheiro (que é toda sexta-feira). Valor antigo (PIX, transferência) continua aparecendo até ser trocado.
  const formas: (readonly [string, string])[] = [
    ...(cliente ? Clientes.FORMAS_PAGAMENTO_CONTRATO : F.FORMAS_PAGAMENTO_FORNECEDOR),
  ];
  const antiga = Clientes.FORMAS_PAGAMENTO_CONTRATO.find(([id]) => id === c.formaPagamento);
  if (antiga && !formas.some(([id]) => id === antiga[0])) formas.push([antiga[0], antiga[1] + " (cadastro anterior)"]);
  const sexta = !cliente && c.formaPagamento === "dinheiro";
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
  // O salário mínimo foi cadastrado agora, com o contrato aberto: o valor é calculado na hora.
  const temSalario = Boolean(salario);
  const [tinhaSalario, setTinhaSalario] = useState(temSalario);
  useEffect(() => {
    if (temSalario === tinhaSalario) return;
    setTinhaSalario(temSalario);
    if (temSalario && comMinimo && pct) mudarMinimo(true, pct);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando o salário aparece
  }, [temSalario]);
  const notaMinimo = !salario
    ? 'Sem o salário mínimo cadastrado, o percentual não vira valor. Toque em "Cadastrar salário mínimo".'
    : esperado != null && c.valorCentavos != null && esperado !== c.valorCentavos
      ? "Atenção: pelo salário vigente, este percentual dá " +
        reais(esperado) +
        ", e o valor do contrato está em " +
        reais(c.valorCentavos) +
        ". Digite o percentual de novo para atualizar o valor."
      : "Digite o percentual para calcular o valor, ou o valor para calcular o percentual.";

  /* ---------- 8 Tipo de contrato ---------- */
  const modelos = apoio.modelos
    .filter((m) => m.ativo || m.id === c.modeloId)
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const opcoesModelo = modelos.map((m) => [m.id, m.nome + (m.ativo ? "" : " (inativo)")] as const);
  if (c.modeloId && !modelos.some((m) => m.id === c.modeloId))
    opcoesModelo.push([c.modeloId, (c.modeloNome || "Tipo") + " (modelo removido)"]);
  const aplicar = (m: Fornecedores.ModeloContrato) => {
    const r = F.aplicarModelo(c, m);
    p.aoMudar(r.contrato);
    setNotas(r.notas.join(" "));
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
  async function documento(acao: "imprimir" | "ver" | "assinar") {
    const bloqueio = await p.conferirAntes();
    if (bloqueio) return setAviso(bloqueio);
    const faltas = Clientes.faltasDoContrato(inteiro as unknown as Clientes.ClienteRegra, papel);
    if (faltas.length)
      return setAviso(faltas.length === 1 && /Tem contrato/.test(faltas[0]!) ? faltas[0]! : CD.avisoDeFaltas(faltas));
    setAviso("");
    if (acao === "imprimir") imprimirContrato(CD.montarDocumento(inteiro, papel, ctx));
    else setPrevia(acao);
  }

  return (
    <>
      <Secao
        titulo="1 · Contratante"
        sub={cliente ? "Quem contrata: este cliente. " + doCadastro : "Quem contrata: a sua empresa. " + daEmpresa}
      >
        {cliente ? null : escolhaDaEmpresa}
        <Revisao linhas={linhasDaParte(partes.contratante)} />
      </Secao>
      <Secao
        titulo="2 · Contratado"
        sub={
          cliente
            ? "Quem é contratado: a sua empresa. " + daEmpresa
            : "Quem é contratado: este fornecedor. " + doCadastro
        }
      >
        {cliente ? escolhaDaEmpresa : null}
        <Revisao linhas={linhasDaParte(partes.contratado)} />
      </Secao>
      <Secao
        titulo="3 · Objeto do contrato"
        sub="O que está sendo contratado: produtos, despesas e/ou patrimônios, escolhidos dos cadastros que já existem. Pode ter um ou vários."
      >
        {OBJETOS.map((o) => {
          const n = marcadosDoObjeto(c.objeto, o.tipo).length;
          return (
            <LinhaDeVinculo
              key={o.tipo}
              tipo={o.tipo}
              rotulo={o.rotulo}
              dica={o.dica}
              resumo={n ? n + (n === 1 ? " vinculado" : " vinculados") : "Vincular"}
              nomes={nomes[o.nomes]}
              aoTocar={() => setEscolhendo(o.tipo)}
            />
          );
        })}
      </Secao>
      <Secao
        titulo="4 · Valor, vencimento e reajuste"
        sub="Quanto é, como e quando se paga, por quanto tempo vale e como o valor é reajustado."
      >
        {mensal ? (
          <Nota>
            Cliente mensal: fechamento do dia 1º ao último dia do mês, pagamento por boleto, com vencimento todo dia{" "}
            {Clientes.CLIENTE_MENSAL.vencimentoDia} (definido nas Informações de cobrança, na etapa do responsável
            financeiro).
          </Nota>
        ) : (
          <CampoLista
            rotulo="Forma de pagamento"
            valor={c.formaPagamento ?? ""}
            vazio="Selecione"
            opcoes={formas}
            aoMudar={(f) => {
              const dinheiro = !cliente && f === "dinheiro";
              mudar({
                formaPagamento: f,
                diaPagamento: dinheiro ? "sexta" : "",
                ...(dinheiro ? { vencimentoData: "" } : {}),
              });
            }}
          />
        )}
        {mensal ? null : sexta ? (
          <Nota>
            Dia de pagamento: <strong>Toda sexta-feira</strong>. Só informativo: o sistema não faz o pagamento nem marca
            como pago.
          </Nota>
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
            <Nota>
              {salario
                ? "Salário mínimo vigente: " +
                  reais(salario.valorCentavos) +
                  ", desde " +
                  dataBR(salario.inicio) +
                  ". Vem de Configurações → Diversos → Salário Mínimo Vigente." +
                  (salario.alerta ? " Atenção: " + salario.alerta : "")
                : "Ainda não há salário mínimo cadastrado. "}
              {salario ? null : (
                <a href="/novo/salario-minimo?novo=1" target="_blank" rel="noopener">
                  Cadastrar salário mínimo
                </a>
              )}
            </Nota>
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
          padraoDoSite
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
        {avisoRescisao ? <Nota aviso>{avisoRescisao}</Nota> : null}
        <Acoes>
          <Botao
            aoTocar={() => {
              if (c.rescisao?.trim())
                return setAvisoRescisao("Já existe um texto: apague-o antes, se quiser usar o sugerido.");
              mudar({ rescisao: F.RESCISAO_SUGERIDA });
              setAvisoRescisao(
                "Texto sugerido inserido: preencha o prazo e revise com quem cuida da parte jurídica da empresa.",
              );
            }}
          >
            Usar texto sugerido
          </Botao>
        </Acoes>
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
        {notas ? <Nota aviso>{notas}</Nota> : null}
        {clausulas.length ? (
          <Bloco>
            <Subtitulo>Cláusulas do tipo de contrato (cópia da versão {c.modeloVersao || "—"})</Subtitulo>
            <Numerada
              itens={clausulas.map((x, i) => (
                <span key={i}>
                  {x.titulo ? <b>{x.titulo}: </b> : null}
                  {x.texto}
                </span>
              ))}
            />
          </Bloco>
        ) : null}
        {extras.length ? <Subtitulo>Informações adicionais do contrato</Subtitulo> : null}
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
        <Acoes>
          <Botao icone="tipos" aoTocar={() => setTipos(true)}>
            Tipos de contrato
          </Botao>
        </Acoes>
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
        <Erro>{aviso}</Erro>
        <Acoes>
          <Botao icone="imprimir" aoTocar={() => void documento("imprimir")}>
            Imprimir / Assinatura Física
          </Botao>
          <Botao icone="enviar" aoTocar={() => void documento("assinar")}>
            Enviar / Assinatura Digital
          </Botao>
          <Botao icone="ver" aoTocar={() => void documento("ver")}>
            Visualizar contrato
          </Botao>
        </Acoes>
      </Secao>

      {escolha ? (
        <JanelaDeEscolha
          key={escolha.tipo}
          tipo={escolha.tipo}
          titulo={escolha.titulo}
          busca={escolha.busca}
          vazio={escolha.vazio}
          marcados={marcadosDoObjeto(c.objeto, escolha.tipo)}
          nos={() => nosDoObjeto(escolha.tipo)}
          aoConfirmar={(ids) => mudar({ objeto: objetoCom(c.objeto, escolha.tipo, ids) })}
          aoFechar={() => setEscolhendo("")}
        />
      ) : null}
      {tipos ? (
        <JanelaDeTipos
          modelos={apoio.modelos}
          despesas={apoio.despesas}
          podeEditar={p.podeEditar}
          gravar={p.gravarModelo}
          aoMudar={p.aoMudarModelos}
          aoFechar={() => setTipos(false)}
        />
      ) : null}
      {trocarPor ? (
        <Janela
          titulo="Trocar o tipo de contrato?"
          aoFechar={() => setTrocarPor(null)}
          confirmar={{
            rotulo: "Trocar",
            aoConfirmar: () => {
              aplicar(trocarPor);
              return "";
            },
          }}
        >
          <Nota>
            As cláusulas e os campos adicionais do tipo atual ({c.modeloNome}) serão trocados pelos de "{trocarPor.nome}
            ". As atividades que você já tem ficam, e o que já estava preenchido é mantido.
          </Nota>
        </Janela>
      ) : null}
      {previa === "ver" ? (
        <Janela titulo={CD.tituloDoContrato(inteiro, papel) + " — visualização"} aoFechar={() => setPrevia("")}>
          <PreviaDoContrato documento={CD.montarDocumento(inteiro, papel, ctx)} />
        </Janela>
      ) : previa === "assinar" ? (
        <Janela titulo="Assinatura digital" aoFechar={() => setPrevia("")}>
          <Nota>A assinatura digital ainda não está ativa neste sistema.</Nota>
          <Nota>
            Falta contratar e integrar um serviço de assinatura eletrônica. Enquanto isso, nada é enviado e nenhuma
            assinatura é registrada. Use "Imprimir / Assinatura Física" para assinar à mão.
          </Nota>
        </Janela>
      ) : null}
    </>
  );
}
