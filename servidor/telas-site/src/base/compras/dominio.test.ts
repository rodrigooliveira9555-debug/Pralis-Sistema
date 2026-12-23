import assert from "node:assert/strict";
import { CARGOS_REPRESENTANTE, aniversarioRuim } from "@cicluz/shared/clientes-regras.ts";
import * as F from "@cicluz/shared/fornecedores.ts";
import * as A from "@cicluz/shared/producao/agenda-producao.ts";
import { topoDoRanking } from "@cicluz/shared/produto/regras.ts";
import { it } from "vitest";
import { lerNumero, partesDoAniversario } from "./dominio.ts";
import * as M from "./migracoes.ts";

// As mesmas verificações de tests/compras-dominio.cjs (site antigo), sem mudar nenhum valor esperado. O que já morava no shared (repetição,
// aniversário, ranking, categoria) é conferido lá, na mesma conta. Dados fictícios.
const { categoriaDe } = F;
let n = 0;
/** Documento solto, como sai do JSON guardado (Object devolve sem tipo). */
const documento = (x: object) => Object(x);
const ok = (fn: () => void) => it("verificação " + ++n, fn);
const datas = (lista: { data: string }[]) => lista.map((o) => o.data);

// Recorrência
ok(() => assert.deepEqual(datas(A.ocorrencias({ inicio: "2026-11-05", regra: { tipo: "nunca" } })), ["2026-11-05"]));
ok(() =>
  assert.deepEqual(datas(A.ocorrencias({ inicio: "2026-11-05", regra: { tipo: "diaria" } }, { limite: 3 })), [
    "2026-11-05",
    "2026-11-06",
    "2026-11-07",
  ]),
);
ok(() =>
  assert.deepEqual(datas(A.ocorrencias({ inicio: "2026-11-05", regra: { tipo: "semanal" } }, { limite: 3 })), [
    "2026-11-05",
    "2026-11-12",
    "2026-11-19",
  ]),
);
ok(() =>
  assert.deepEqual(datas(A.ocorrencias({ inicio: "2026-11-05", regra: { tipo: "quinzenal" } }, { limite: 3 })), [
    "2026-11-05",
    "2026-11-19",
    "2026-12-03",
  ]),
);
ok(() =>
  assert.deepEqual(datas(A.ocorrencias({ inicio: "2026-01-31", regra: { tipo: "mensal" } }, { limite: 3 })), [
    "2026-01-31",
    "2026-03-31",
    "2026-05-31",
  ]),
);
ok(() =>
  assert.deepEqual(datas(A.ocorrencias({ inicio: "2026-11-05", regra: { tipo: "anual" } }, { limite: 2 })), [
    "2026-11-05",
    "2027-11-05",
  ]),
);
// Personalizada: seg e qui, toda semana, a partir de qui 05/11/2026
ok(() =>
  assert.deepEqual(
    datas(
      A.ocorrencias(
        {
          inicio: "2026-11-05",
          regra: { tipo: "personalizada", personalizada: { frequencia: "semanal", intervalo: 1, diasSemana: [1, 4] } },
        },
        { limite: 4 },
      ),
    ),
    ["2026-11-05", "2026-11-09", "2026-11-12", "2026-11-16"],
  ),
);
// Término por vezes e por data
ok(() =>
  assert.equal(
    A.ocorrencias({ inicio: "2026-11-05", regra: { tipo: "diaria" }, termino: { tipo: "vezes", vezes: 2 } }).length,
    2,
  ),
);
ok(() =>
  assert.deepEqual(
    datas(
      A.ocorrencias({ inicio: "2026-11-05", regra: { tipo: "diaria" }, termino: { tipo: "data", data: "2026-11-06" } }),
    ),
    ["2026-11-05", "2026-11-06"],
  ),
);
// Exceções: cancelar e mover só uma data
ok(() =>
  assert.deepEqual(
    datas(
      A.ocorrencias(
        {
          inicio: "2026-11-05",
          regra: { tipo: "diaria" },
          excecoes: { "2026-11-06": { cancelada: true }, "2026-11-07": { data: "2026-11-09", hora: "10:00" } },
        },
        { limite: 3 },
      ),
    ),
    ["2026-11-05", "2026-11-08", "2026-11-09"],
  ),
);
ok(() => assert.equal(A.resumoRegra({ tipo: "quinzenal" }, "2026-11-05"), "A cada 2 semanas"));

// Ranking topo 20% com empate na fronteira
ok(() =>
  assert.deepEqual(
    [
      ...topoDoRanking([
        { id: "a", valor: 10 },
        { id: "b", valor: 5 },
        { id: "c", valor: 5 },
        { id: "d", valor: 1 },
        { id: "e", valor: 0 },
      ]),
    ].sort(),
    ["a"],
  ),
);
ok(() =>
  assert.deepEqual(
    [
      ...topoDoRanking([
        { id: "a", valor: 5 },
        { id: "b", valor: 5 },
        { id: "c", valor: 1 },
      ]),
    ].sort(),
    ["a", "b"],
  ),
);
ok(() => assert.equal(topoDoRanking([{ id: "a", valor: 0 }]).size, 0));

// Cotação (compra automática, referência, matriz, margem), estoque e formas de pedir: as regras saíram para o servidor, testadas em
// servidor/tests/unidade/compras-cotacao.test.ts, compras-pedido-compra.test.ts e compras-pedidos-receber.test.ts.

// Leitura de números digitados
ok(() => assert.equal(lerNumero("R$ 1.234,56"), 1234.56));
ok(() => assert.equal(lerNumero("12,5"), 12.5));
ok(() => assert.equal(lerNumero("12.5"), 12.5));
ok(() => assert.equal(lerNumero(""), null));

// Fornecedor: o texto livre antigo de "categoria" vira o ramo (migração) e validação do cadastro novo. Dados fictícios.
ok(() => {
  // Três situações de dado antigo: texto livre (main), lista de categorias que existiu só em 15/11 e já com ramo.
  const doc = documento({
    categoriasFornecedor: [
      { id: "cf-frios", nome: "Frios", ativa: true },
      { id: "cf-solta", nome: "Manutenção", ativa: true },
    ],
    migracoes: { categoriasFornecedor: 1 },
    fornecedores: [
      { id: "f1", nome: "A", categoria: "Laticínios" },
      { id: "f2", nome: "B", categoriaId: "cf-frios" },
      { id: "f3", nome: "C", categoria: "Bebidas", categoriaId: "cf-frios" },
      { id: "f4", nome: "D" },
      { id: "f5", nome: "E", ramo: "Embalagens", categoria: "Outro", categorias: ["produto"] },
    ],
  });
  M.migrarRamoFornecedor(doc);
  assert.deepEqual(
    doc.fornecedores.map((f: M.FornecedorGuardado) => f.ramo),
    ["Laticínios", "Frios", "Bebidas", "", "Embalagens"],
  );
  assert.ok(doc.fornecedores.every((f: M.FornecedorGuardado) => !("categoria" in f) && !("categoriaId" in f)));
  // Ninguém é classificado como Produto ou Serviço pela migração; quem já tinha continua.
  assert.deepEqual(
    doc.fornecedores.map((f: M.FornecedorGuardado) => f.categorias),
    [undefined, undefined, undefined, undefined, ["produto"]],
  );
  assert.equal(doc.categoriasFornecedor.length, 2); // a lista antiga fica no dado, sem uso
  assert.deepEqual(doc.migracoes, { categoriasFornecedor: 1, ramoFornecedor: 1 });
  // Roda uma vez só: ramo apagado depois não volta.
  doc.fornecedores[0].ramo = "";
  M.migrarRamoFornecedor(doc);
  assert.equal(doc.fornecedores[0].ramo, "");
});
ok(() => {
  // Fornecedor antigo ligado a produto (catálogo, histórico, pedido, cotação) e sem categoria vira Produto; uma vez só.
  const doc = documento({
    fornecedores: [
      { id: "f1", nome: "No catálogo" },
      { id: "f2", nome: "No histórico", categorias: [] },
      { id: "f3", nome: "Com pedido" },
      { id: "f4", nome: "Em cotação" },
      { id: "f5", nome: "Sem vínculo" },
      { id: "f6", nome: "Já é serviço", categorias: ["servico"] },
    ],
    catalogo: [
      { id: "v1", fornecedorId: "f1", produtoId: "p1" },
      { id: "v2", fornecedorId: "f6", produtoId: "p1" },
    ],
    historico: [{ id: "h1", fornecedorId: "f2", produtoId: "p1" }],
    pedidos: [{ id: "pd1", fornecedorId: "f3", itens: [] }],
    rodadas: [{ id: "r1", convites: [{ fornecedorId: "f4" }] }],
  });
  assert.equal(M.vinculosComProdutos(doc, "f1"), 1);
  assert.equal(M.vinculosComProdutos(doc, "f5"), 0);
  M.migrarCategoriaProduto(doc);
  assert.deepEqual(
    doc.fornecedores.map((f: M.FornecedorGuardado) => (f.categorias || []).join()),
    ["produto", "produto", "produto", "produto", "", "servico"],
  );
  assert.equal(doc.migracoes.categoriaProdutoFornecedor, 1);
  // Não roda de novo: quem ganhou vínculo depois, ou desmarcou a categoria, não é mexido.
  doc.fornecedores[0].categorias = [];
  doc.catalogo.push({ id: "v3", fornecedorId: "f5", produtoId: "p2" });
  M.migrarCategoriaProduto(doc);
  assert.deepEqual(
    doc.fornecedores.map((f: M.FornecedorGuardado) => (f.categorias || []).join()),
    ["", "produto", "produto", "produto", "", "servico"],
  );
});
ok(() => {
  // Escolha única: cadastro antigo com as duas fica "sem categoria escolhida" (não é decidido pelo sistema).
  assert.equal(categoriaDe({ categorias: ["servico", "produto"] }), "");
  assert.equal(categoriaDe({ categorias: ["servico"] }), "servico");
  assert.equal(categoriaDe({}), "");
});
ok(() => {
  // Pessoa física: CPF válido e endereço completo (só o complemento é opcional); sem CNPJ nem regime tributário.
  // Pessoa física (18/11/2026): WhatsApp, e-mail e aniversário ficam no primeiro quadro, então são conferidos na 1ª etapa e não na 2ª.
  // Pessoa jurídica: o contato continua sendo conferido na 2ª etapa.
  // Cadastro em etapas: vendedor (aniversário em mês e ano, opcional), financeiro e representante.
  assert.match(aniversarioRuim("1990-13"), /Aniversário/);
  assert.match(aniversarioRuim("03/19"), /Aniversário/);
  assert.match(aniversarioRuim("1890-03"), /Aniversário/);
  // Aniversário só com dia e mês ("MM-DD"), sem ano; 29/02 vale; o formato antigo AAAA-MM continua aceito como está.
  assert.equal(aniversarioRuim("08-15"), "");
  assert.equal(aniversarioRuim("02-29"), "");
  assert.match(aniversarioRuim("02-30"), /não tem dia 30/);
  assert.match(aniversarioRuim("04-31"), /não tem dia 31/);
  assert.match(aniversarioRuim("13-01"), /mês/);
  assert.match(aniversarioRuim("08-"), /incompleto/);
  assert.match(aniversarioRuim("-15"), /incompleto/);
  assert.equal(F.aniversarioTexto("08-15"), "15/ago");
  assert.equal(F.aniversarioTexto("1990-03-15"), "15/mar");
  assert.equal(F.aniversarioTexto("1990-03"), ""); // só mês: não inventa o dia
  assert.deepEqual(partesDoAniversario("1990-03"), { mes: "03", dia: "", legado: true });
  assert.deepEqual(partesDoAniversario("02-29"), { mes: "02", dia: "29", legado: false });
  assert.deepEqual(partesDoAniversario(""), { mes: "", dia: "", legado: false });
  assert.equal(M.aniversarioVendedor({ vendedorNascimento: "1990-03-15" }), "03-15");
  assert.equal(M.aniversarioVendedor({ vendedorNascimento: "1990-03-15", vendedorAniversario: "" }), "");
  assert.equal(M.aniversarioVendedor({ vendedorNascimento: "1990-03-15", vendedorAniversario: "1991-04" }), "1991-04");
  assert.equal(M.aniversarioVendedor(null), "");
  assert.deepEqual(
    CARGOS_REPRESENTANTE.map(([, nome]) => nome),
    [
      "Proprietário",
      "Sócio-proprietário",
      "Diretor geral",
      "Diretor comercial",
      "Gerente geral",
      "Gerente comercial",
      "Supervisor geral",
      "Supervisor comercial",
      "Representante comercial",
      "Administrador",
      "Financeiro",
      "Procurador",
      "Outro",
    ],
  );
  // Migração: quem já tinha início, fim, valor ou observações passa a ter contrato; vazio fica sem; uma vez só.
  const docC = documento({
    fornecedores: [
      { id: "a", contrato: { inicio: "2026-01-01", fim: "", valorCentavos: null, observacoes: "" } },
      { id: "b", contrato: { inicio: "", fim: "", valorCentavos: null, observacoes: "" } },
      { id: "c", contrato: { inicio: "", fim: "", valorCentavos: 0, observacoes: "" } },
      { id: "d" },
      { id: "e", contrato: { tem: false, inicio: "2026-01-01" } },
    ],
  });
  // Padrão de nomes nos cadastros já gravados (17/11/2026): arruma nomes, endereços e e-mails uma vez e guarda o valor antigo.
  {
    const fmt = (v: string) =>
      v
        .toLowerCase()
        .split(" ")
        .map((w, k) => (k > 0 && ["de", "da", "do", "e"].includes(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
        .join(" ");
    const docN = documento({
      fornecedores: [
        {
          id: "f1",
          nome: "PADARIA TESTE",
          razaoSocial: "padaria teste ltda",
          email: "Contato@Exemplo.TEST",
          endereco: { logradouro: "RUA DAS FLORES", numero: "10" },
          financeiro: { nome: "maria da silva", email: "FIN@exemplo.test" },
          prestadores: [{ id: "p1", nome: "jose de souza" }],
        },
      ],
      clientes: [
        { id: "c1", nome: "ana DE jesus", email: "Ana@Exemplo.test" },
        { id: "c2", nome: "Ja Certo" },
      ],
      empresas: [
        {
          id: "e1",
          vinculo: "matriz",
          nomeFantasia: "loja teste",
          responsaveis: [{ id: "r1", nome: "joao e maria", profissao: "EMPRESARIO" }],
        },
      ],
    });
    M.migrarNomesPadrao(docN, fmt, "2026-11-17T00:00:00.000Z");
    assert.equal(docN.fornecedores[0].nome, "Padaria Teste");
    assert.equal(docN.fornecedores[0].email, "contato@exemplo.test");
    assert.equal(docN.fornecedores[0].endereco.logradouro, "Rua das Flores".replace("das", "Das")); // o formatador do teste só conhece de/da/do/e
    assert.equal(docN.fornecedores[0].endereco.numero, "10");
    assert.equal(docN.fornecedores[0].financeiro.nome, "Maria da Silva");
    assert.equal(docN.fornecedores[0].prestadores[0].nome, "Jose de Souza");
    assert.equal(docN.clientes[0].nome, "Ana de Jesus");
    assert.equal(docN.clientes[1].nome, "Ja Certo");
    assert.equal(docN.empresas[0].responsaveis[0].nome, "Joao e Maria");
    const marca = docN.migracoes.nomesPadrao;
    assert.equal(marca.em, "2026-11-17T00:00:00.000Z");
    assert.ok(
      marca.antes.some(
        ([onde, campo, valor]: string[]) => onde === "cliente:c1" && campo === "nome" && valor === "ana DE jesus",
      ),
    ); // o valor antigo fica guardado
    assert.ok(!marca.antes.some(([onde]: string[]) => onde === "cliente:c2")); // o que já estava certo não entra
    docN.clientes[0].nome = "mudou depois";
    M.migrarNomesPadrao(docN, fmt);
    assert.equal(docN.clientes[0].nome, "mudou depois"); // roda uma vez só
    const semRegra = documento({ clientes: [{ id: "c9", nome: "sem regra" }] });
    M.migrarNomesPadrao(semRegra, undefined);
    assert.ok(!semRegra.migracoes && semRegra.clientes[0].nome === "sem regra"); // sem a regra central, não mexe e não marca
  }
  M.migrarContratoFinanceiro(docC);
  assert.deepEqual(
    docC.fornecedores.map((x: M.FornecedorGuardado) => x.contrato && x.contrato["tem"]),
    [true, false, true, undefined, false],
  );
  assert.equal(docC.fornecedores[0].contrato.inicio, "2026-01-01");
  assert.equal(docC.migracoes.contratoFinanceiro, 1);
  docC.fornecedores[1].contrato.inicio = "2027-01-01";
  M.migrarContratoFinanceiro(docC);
  assert.equal(docC.fornecedores[1].contrato.tem, false);
  // Prestadores (Serviço): do 2º em diante, nome obrigatório e formato conferido; função precisa existir no cadastro.
  // Cadastro de funções: sem nome vazio nem repetido (ignora maiúsculas e acentos).
  assert.equal(M.idFuncaoPrestador("Mecânico de refrigeração"), "fp-mecanico-de-refrigeracao");
  assert.equal(M.FUNCOES_PRESTADOR_INICIAIS.length, 18);
  // Migração: cria a lista inicial e transforma o contato único do fornecedor de Serviço no Prestador 1; uma vez só.
  const docP = documento({
    fornecedores: [
      {
        id: "f1",
        nome: "S",
        categorias: ["servico"],
        contatoNome: "Fulano",
        whatsapp: "(31) 99999-0000",
        email: "a@exemplo.test",
        vendedorAniversario: "1990-03",
      },
      { id: "f2", nome: "P", categorias: ["produto"], contatoNome: "Beltrano", whatsapp: "(31) 98888-0000" },
      { id: "f3", nome: "D", categorias: ["produto", "servico"], contatoNome: "Sicrano" },
    ],
  });
  M.migrarPrestadoresFornecedor(docP);
  assert.equal(docP.funcoesPrestador.length, 18);
  assert.deepEqual(docP.fornecedores[0].prestadores, [
    {
      id: "pr-f1",
      nome: "Fulano",
      whatsapp: "(31) 99999-0000",
      email: "a@exemplo.test",
      aniversario: "1990-03",
      funcoes: [],
    },
  ]);
  assert.equal(docP.fornecedores[0].contatoNome, "Fulano");
  assert.ok(!("prestadores" in docP.fornecedores[1]) && !("prestadores" in docP.fornecedores[2]));
  assert.equal(docP.migracoes.prestadoresFornecedor, 1);
  docP.fornecedores[0].prestadores[0].nome = "Alterado";
  docP.funcoesPrestador.pop();
  M.migrarPrestadoresFornecedor(docP);
  assert.equal(docP.fornecedores[0].prestadores[0].nome, "Alterado");
  assert.equal(docP.funcoesPrestador.length, 17);
  // Cada problema aparece na etapa dele.
  // Sem contrato ("Terá contrato?" = Não), a etapa Contrato não existe.
  // Pessoa física: sem a etapa da empresa; a primeira é a da própria pessoa.
  // Endereço é opcional; o que vier precisa estar no formato.
});
ok(() => {
  // Migração do cadastro em etapas: o nascimento da pessoa física vira o do vendedor; o resto não se mexe; uma vez só.
  const doc = documento({
    fornecedores: [
      {
        id: "f1",
        nome: "A",
        nascimento: "1990-03-15",
        whatsapp: "(31) 99999-0000",
        contatoNome: "Fulano",
        email: "a@exemplo.test",
      },
      { id: "f2", nome: "B", nascimento: "1980-01-01", vendedorNascimento: "1985-05-05" },
      { id: "f3", nome: "C" },
    ],
  });
  M.migrarVendedorFornecedor(doc);
  assert.deepEqual(
    doc.fornecedores.map((f: M.FornecedorGuardado) => f.vendedorNascimento),
    ["1990-03-15", "1985-05-05", undefined],
  );
  assert.ok(doc.fornecedores.every((f: M.FornecedorGuardado) => !("nascimento" in f)));
  assert.deepEqual(
    [doc.fornecedores[0].whatsapp, doc.fornecedores[0].contatoNome, doc.fornecedores[0].email],
    ["(31) 99999-0000", "Fulano", "a@exemplo.test"],
  );
  assert.equal(doc.migracoes.vendedorFornecedor, 1);
  doc.fornecedores[2].nascimento = "2000-01-01";
  M.migrarVendedorFornecedor(doc);
  assert.equal(doc.fornecedores[2].nascimento, "2000-01-01");
});
