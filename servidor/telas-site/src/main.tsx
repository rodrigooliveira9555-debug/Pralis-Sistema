import { montarChecklist } from "./montar.tsx";
import { montarMotorDosCadastros, montarTelasDosGrupos } from "./telas/grupos/index.ts";
import { ADMISSAO } from "./telas/admissao.ts";
import { DESLIGAMENTO } from "./telas/desligamento/index.ts";
import { montarPeriodo } from "./telas/periodo/index.tsx";
import { montarColaboradores } from "./telas/colaboradores/index.tsx";
import { montarLotacao } from "./telas/lotacao/index.tsx";
import { montarMapaLoja } from "./telas/mapa/index.tsx";
import { montarExames } from "./telas/exames/index.tsx";
import { montarPrestadores } from "./telas/prestadores/index.tsx";
import { montarTiposExame } from "./telas/tipos-exame/index.tsx";
import { montarVinculacao } from "./telas/vinculacao/index.tsx";
import { montarOcorrencias } from "./telas/ocorrencias/index.tsx";
import { montarHorarios } from "./telas/horarios/index.tsx";
import { montarFichasDeCargos } from "./telas/fichas/index.tsx";
import { montarAreaSetor } from "./telas/area/index.tsx";
import { montarCargos } from "./telas/cargos/index.tsx";
import { montarPgr } from "./telas/pgr/index.tsx";
import { montarCapacitacao } from "./telas/capacitacao/index.tsx";
import { montarPonto } from "./telas/ponto/index.tsx";
import { montarFolha } from "./telas/folha/index.tsx";
import { montarDespesasColaboradores } from "./telas/despesas-colaboradores/index.tsx";
import { montarDocumentos } from "./telas/documentos/index.tsx";
import { montarReceberDocumentos } from "./telas/receber-documentos/index.tsx";
import { montarContratoDeTrabalho } from "./telas/contrato-trabalho/index.tsx";
import { montarReferencias } from "./telas/referencias/index.tsx";
import { montarAvaliacoes } from "./telas/avaliacoes/index.tsx";
import { montarAvaliacaoSetor } from "./telas/avaliacao-setor/index.tsx";
import { montarPlanoCargos } from "./telas/plano-cargos/index.tsx";
import { montarTopoDasEntradas } from "./telas/pessoas/index.tsx";
import { montarCompleto } from "./telas/completo/index.tsx";
import { montarReajuste } from "./telas/reajuste/index.tsx";
import { montarUniformes } from "./telas/uniformes/index.tsx";
import { ligarAjudaDasTelas } from "./ajuda/botao.ts";
import { montarOrganograma } from "./telas/organograma/index.tsx";
import { montarTiposOcorrencia } from "./telas/tipos-ocorrencia/index.tsx";
import { montarComandasCreare } from "./telas/comandas-creare/index.tsx";
import { montarVendasPdv } from "./telas/vendas-pdv/index.tsx";
import { montarCartaoApi } from "./telas/cartao-api/index.tsx";
import { montarHorarioFuncionamento } from "./telas/horario-funcionamento/index.tsx";
import { montarClientesServidor } from "./telas/clientes/servidor.ts";
import { montarClientes } from "./telas/clientes/index.tsx";
import { montarAgendaCopia } from "./telas/agenda-copia/index.tsx";
// Caixa/Vendas (migração para TypeScript, 22/12/2026)
import { montarExtratoTnp } from "./telas/extrato-tnp/index.tsx";
import { ligarHorariosDosCaixas } from "./telas/horario-funcionamento/caixas.ts";
import { publicarMotorDoCaixa } from "./telas/caixa/ponte.ts";
import { montarFechamentosDeCaixa } from "./telas/caixa/fechamentos/index.tsx";
import { montarGrupoDeVendas } from "./telas/caixa/grupo/index.tsx";
import { montarAberturaDeCaixa } from "./telas/caixa/abertura/index.tsx";
import { montarGerenciaDeCaixas } from "./telas/caixa/gerencia/index.tsx";
import { montarTesouraria } from "./telas/caixa/tesouraria/index.tsx";
import { montarTurnoDoCaixa } from "./telas/caixa/turno/index.tsx";
import { montarFechamentoDeCaixa } from "./telas/caixa/fechamento/index.tsx";
// fim Caixa/Vendas
import { ligarPilulaDeRolagem } from "./site/pilulaRolagem.ts";
import { ligarMenuAberto } from "./site/menuAberto.ts";
// DP/Acessos (início)
import { montarPessoasComAcesso } from "./telas/acessos/pessoas/index.tsx";
import { montarAcessoPorTela } from "./telas/acessos/telas/index.tsx";
// DP/Acessos (fim)

// Entrada do bundle dist/dp/react/telas-dp.js: monta as telas do DP já migradas para React, na ordem em que as views existiam
// no site (o <script> fica no lugar dos arquivos antigos em dist/index.html). Tela nova migrada: acrescente aqui.
// Motor dos cadastros (P-92 item 1, 12/12/2026): a hierarquia financeira (window.financialGroups, com as importações de uma vez só),
// window.groupConfig e window.CicluzGruposVendas, antes no começo de dist/groups.js (carregado logo antes deste bundle). Vem primeiro:
// as outras telas daqui e os scripts depois deste bundle leem o documento.
montarMotorDosCadastros();
// As telas dos grupos (antes dist/groups.js e dist/financeiro/operadoras-etapas.js): o menu chama showTiGroup(chave, título, ícone).
montarTelasDosGrupos();
// A Ficha de Cargos vinha antes (dist/job-profiles.js) e publica CicluzJobCards, lido pelas outras telas quando abrem.
montarFichasDeCargos();
// DES - Área / Setor (antes a tela dentro de dist/location-tree.js): o cartão do menu chama showConfig('area', seção).
montarAreaSetor();
// DES - Cargos C/Salários (antes showJobs/renderJobs no script do dist/index.html): a lista; o cadastro do cargo segue no site.
montarCargos();
// DES - Prestadores de Serviços (22/12/2026): no lugar de dist/prestadores.js; publica window.showPrestadores e window.CicluzProviders, que
// as telas de exame e a Agenda leem ao abrir.
montarPrestadores();
// DES - Tipos de Exame (21/12/2026) e, com os exames por cargo dela, DES - Emissão da Guia, DES - Resultado de Exames e o relatório (antes
// dist/exams.js e dist/exam-report.js).
montarExames(montarTiposExame());
// DES - Vinculação Rápida (22/12/2026): as tabelas cargo × uniforme, EPI, risco e exame, no lugar do quadro que ficava em DES - Tipos de
// Uniforme. Publica window.showQuickLink.
montarVinculacao();
// DES - Ocorrências (16/12/2026): no lugar de dist/occurrences.js; publica window.showOccurrences e window.CicluzOccurrences.
montarOcorrencias();
montarPeriodo();
montarChecklist(ADMISSAO, "Relatórios", "showAdmission");
montarChecklist(DESLIGAMENTO, "Relatórios", "showDismissal");
// O Cadastro Colaborador vinha logo depois deste bundle (dist/collaborators.js): a view dele continua sendo a última daqui.
montarColaboradores();
// Horários e Escalas (22/12/2026): no lugar de dist/schedules.js; publica window.showJornada e window.CicluzJornada.
montarHorarios();
// O Quadro de Lotação cria a tela na primeira abertura (moldura de dist/compras/ui.js, que carrega depois).
montarLotacao();
// DES - Mapa da Loja (bloco 11, PROVISÓRIO: presença simulada até o ponto): tela nova, ao lado do Quadro de Lotação.
montarMapaLoja();
// DES - PGR / Riscos (bloco 13, tela nova): também na moldura de dist/compras/ui.js, criada na primeira abertura.
montarPgr();
// DES - Capacitação / Desenvolvimento (bloco 15.1): tela nova, no lugar do cartão vazio.
montarCapacitacao();
// DES - Ponto Eletrônico Importação (bloco 10): no lugar de dist/ponto.js (CSV no aparelho); moldura de dist/compras/ui.js.
montarPonto();
// DES - Documentos Colaboradores e DES - Receber Documentos (23/12/2026): no lugar de dist/documents.js e documents-ext.js; publicam
// window.showDocuments, window.showDocReceive e window.CicluzDocuments (a guarda de arquivos que o ASO e as Ocorrências usam).
montarDocumentos();
montarReceberDocumentos();
// DES - Folha de Pagamento (relatório e importação) e DES - Despesas Colaboradores (23/12/2026): no lugar de dist/folha-custos.js e
// dist/dp/despesas-colaboradores.js; a moldura é a de dist/compras/ui.js.
montarFolha();
montarDespesasColaboradores();
// DES - Contrato de Trabalho (23/12/2026): no lugar de dist/contracts.js; publica window.showContracts e CicluzContracts.
montarContratoDeTrabalho();
// DES - Referências de Pagamento (23/12/2026): no lugar de dist/payment-refs.js; publica window.showPaymentRefs e CicluzPaymentRefs.
montarReferencias();
// Avaliações e a tela reservada de Entrevistas (23/12/2026): no lugar de dist/avaliacoes.js; publica window.showAvaliacoes,
// window.showEntrevistas e window.CicluzAvaliacoes.
montarAvaliacoes();
// Avaliações › Avaliação do setor (bloco 14c): tela nova, no lugar de "Vínculos do setor" das Avaliações.
montarAvaliacaoSetor();
// DES - Plano de Cargos (DP 3.8): tela nova em Cadastros Geral Colaboradores, ao lado da Atualização Salários.
montarPlanoCargos();
// Topo das listas do DES - Simples Colaborador e do DES - Completo Colaborador (telas do site, dist/people.js): etapas da admissão e
// resumo, em React (10/12/2026). A lista pede o topo na primeira vez que abre (window.CicluzDPTopo).
montarTopoDasEntradas();
// O formulário do DES - Completo Colaborador C/Dependente em etapas (16/12/2026): no lugar do assistente de 4 etapas do dist/index.html
// e de dist/dp/cadastro-completo.js e dist/complete-registration.js. Publica window.CicluzCadastroCompleto, que o people.js chama.
montarCompleto();
// DES - Atualização Salários Dissídio Coletivo (10/12/2026): a tela segue no dist/index.html; daqui, o resumo, o percentual e a prévia.
montarReajuste();
// Uniformes (10/12/2026, telas do DP mais ricas): o estoque, o histórico e o colaborador em destaque da entrega e o topo e o fim de
// DES - Tipos de Uniforme, dentro das telas de dist/uniforms.js e dist/uniform-types.js (carregadas antes deste bundle).
montarUniformes();
// O "?" de ajuda no cabeçalho de toda tela com texto em src/ajuda/telas/ (React e as antigas em JavaScript): uma peça só.
ligarAjudaDasTelas();
// DES - Tipos de Ocorrência (23/12/2026): no lugar de dist/occurrence-catalog.js e occurrence-matrix.js; publica
// window.showOccurrenceCatalog, window.CicluzOccurrenceCatalog e window.CicluzMatrix.
montarTiposOcorrencia();
montarOrganograma();
// VND - API Vendas Comandas TNP / Sistema Compilart (Entradas › API, 12/12/2026): no lugar de dist/comandas-creare/; o menu chama
// window.CicluzComandasCreare (cards e abrir) e a tela nasce na primeira abertura, na moldura de dist/compras/ui.js.
montarComandasCreare();
// VND - API Vendas Geral TNP / Sistema Criare (Entradas › API, 12/12/2026): no lugar de dist/vendas-pdv/*.js (o vendas-pdv.css fica). Publica
// window.CicluzVendasPdv (cards e abrir), window.CicluzVendasPdvPopup (o popup que as Comandas chamam) e
// window.CicluzVendasPdvDados (lido por groups.js); a tela nasce na primeira abertura, na moldura de dist/compras/ui.js.
montarVendasPdv();
// VND - API Cartões TNP / HORA / LI (Stone, Entradas › API, 12/12/2026): no lugar de dist/cartao-api/*.js (o cartao-api.css fica). Publica
// window.CicluzCartaoApi (cards e abrir); cada negócio nasce na primeira abertura, na moldura de dist/compras/ui.js.
montarCartaoApi();
// VND - Horário de Funcionamento (Entradas › Vendas › Cadastros Geral, 12/12/2026): no lugar de dist/compras/horario-funcionamento.js. Lê os
// horários do aparelho ao carregar (e converte a v1 uma vez, como a antiga) e publica window.CicluzHorarioFuncionamento, que compras/modulo.js,
// groups.js, caixa/dados.js, compras/horarios-dos-caixas.js e as Vendas dos PDVs chamam; a tela nasce na primeira abertura (dist/compras/ui.js).
montarHorarioFuncionamento();
// VND - Clientes no servidor (P-71, passo 2, 13/12/2026): window.CicluzClientesServidor, a única porta do site para /api/clientes (lida por
// esta tela, pela etapa Contrato e por acessos/empresa.js). Com login, os clientes moram no servidor; sem login, no documento, como antes.
montarClientesServidor();
// VND - Clientes (Entradas › Vendas › Cadastros Geral, 14/12/2026): no lugar de dist/compras/clientes.js. Publica window.CicluzComprasClientes
// (abrir, MODELOS_LINK e abrirExterno), que compras/modulo.js e convite-link.js chamam; a tela nasce na primeira abertura (dist/compras/ui.js).
montarClientes();
// Caixa/Vendas (migração para TypeScript, 22/12/2026)
// CNT - API Open Finance TNP / HORA / LI (Transferências › API): no lugar de dist/extrato-tnp/*.js (o extrato-tnp.css fica). Publica
// window.CicluzExtratoTnp (cards e abrir), que o menu de Transferências › API chama; cada empresa nasce na primeira abertura (dist/compras/ui.js).
montarExtratoTnp();
// O Caixa (Entradas › Criar / Lançar e Relatórios): o motor em memória (servidor/shared/src/caixa/motor.ts) e, abaixo, as telas, no lugar
// de dist/caixa/*.js (o caixa.css fica). Publica window.CicluzCaixa, que o menu do site chama.
publicarMotorDoCaixa();
// VND - Fechamentos de Caixa (Entradas › Relatórios), no lugar de dist/caixa/fechamentos*.js; a tela nasce na primeira abertura.
montarFechamentosDeCaixa();
// Os grupos de vendas do Criar / Lançar (window.CicluzCaixa.cardsDeVendas e abrir("vendas@id")), a Abertura, o Turno e o Fechamento de
// Caixa, no lugar de dist/caixa/vendas.js, abertura.js, turno*.js e fechamento*.js.
montarGrupoDeVendas();
montarAberturaDeCaixa();
montarTurnoDoCaixa();
montarFechamentoDeCaixa();
// VND - Gerência de Caixas e CNT - Tesouraria (sem cartão no menu desde 24/11/2026), no lugar de dist/caixa/gerencia*.js e tesouraria*.js.
montarGerenciaDeCaixas();
montarTesouraria();
// O horário de cada caixa PDV (1M, 1T…), criado uma vez por aparelho a partir de Horários Empresa: no lugar de
// dist/compras/horarios-dos-caixas.js, com as mesmas chaves.
ligarHorariosDosCaixas();
// fim Caixa/Vendas
// Agenda sem internet: window.CicluzAgendaCopia, chamada por base/agenda/porta.ts quando não há conexão.
montarAgendaCopia();
// Pílula de rolagem (Rodrigo, 18/12/2026): a chave de pé no canto de toda tela que rola, React ou JavaScript (src/site/pilulaRolagem.ts).
ligarPilulaDeRolagem();
// Bloco aberto do menu principal à vista, a 12 da barra de baixo (Rodrigo, 18/12/2026; src/site/menuAberto.ts).
ligarMenuAberto();
// DP/Acessos (início): Configurações › Usuários › Pessoas com Acesso (22/12/2026), no lugar de dist/acessos/usuarios.js. Publica
// window.CicluzAcessosPessoas; o base/acessos/modulo.ts (carregado depois deste bundle) abre a tela por ele.
montarPessoasComAcesso();
// Configurações › Permissões › Acesso por Tela (22/12/2026), no lugar de dist/acessos/telas.js e telas-dados.js: window.CicluzAcessosTelas.
montarAcessoPorTela();
// DP/Acessos (fim)
