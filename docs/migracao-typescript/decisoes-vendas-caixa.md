# Migração para TypeScript — decisões da frente Caixa/Vendas (22/12/2026)

Decisões tomadas sem perguntar (o Zé mandou não parar), sempre seguindo o que o código e os documentos já indicavam. Quando uma decisão
pedir a palavra do Rodrigo, ela está marcada com **Para o Rodrigo**. Este arquivo não substitui o doc 11 nem o topo do DESIGN_SYSTEM.md:
quem juntar os PRs decide se alguma delas sobe para lá.

## Área e o que já existia
- **O Rodrigo não tem ramo aberto mexendo nesta área.** Os ramos React dele (`feat/react-vendas-pdv-20261212`, `feat/react-cartao-api-20261212`,
  `feat/react-comandas-creare-20261212`, `claude/react-clientes-*`, `feat/react-horario-func-20261212`, `integra/noite-20261213`) já estão
  todos na `main`. O único PR aberto dele é o #359 (painel de escolha), que mexe em `compras/ui.js`, `campo-data.js`, `compras.css`,
  `transferencias.js` e `lancamentos/`, e não em `caixa/` nem `extrato-tnp/`. Esses arquivos dele não foram tocados.
- **Já eram React antes desta frente** (do Rodrigo, em `servidor/telas-site`): VND - API Vendas Geral TNP (`vendas-pdv`), VND - API Cartões
  TNP/HORA/LI (`cartao-api`), VND - API Vendas Comandas TNP (`comandas-creare`), VND - Horário de Funcionamento e VND - Clientes (lista e
  cadastro, com os clientes no servidor desde a P-71).
- **Padrão seguido:** o do Rodrigo em `servidor/telas-site` (ilha React dentro do site, na moldura `CicluzComprasUI.criarTela`, mesmo HTML e
  mesmas classes da tela antiga, teste de navegador escrito ANTES contra a tela antiga e que passa igual na nova).

## Open Finance (CNT - API Open Finance TNP / HORA / LI)
- **Onde:** `servidor/telas-site/src/telas/extrato-tnp/`, e não `/novo/`, porque as outras telas da mesma família (Vendas dos PDVs, Cartões,
  Comandas) já são ilhas no site e usam as mesmas peças e o mesmo CSS (`vendas-pdv.css`, `extrato-tnp.css`).
- **Dados:** a tela só lê `/api/extrato-tnp` (o S2 não guarda extrato). Nada no aparelho, então não há tabela nova nem migration.
- **Regras iguais:** as contas da tela antiga (totais da conta x do cartão, pendentes, agrupamento, CSV) foram portadas sem mudar, com os
  casos do antigo `tests/extrato-tnp-dados.cjs` no Vitest. Uma diferença de propósito, sem efeito em dado: `nomeOperacao("toString")` (uma
  operação com o nome de uma função do JavaScript) devolvia a função; agora devolve o texto, como qualquer operação sem nome.
- **Mensagem de erro sem texto:** quando o servidor responde erro com detalhes vazios e sem título, a tela antiga ficava sem mensagem; a
  nova diz "Algo deu errado." (a mesma frase que a antiga já usava nos outros casos).
- **A lupa da busca:** na tela antiga o campo de busca era um só para as três empresas, então a lupa aberta numa empresa continuava aberta
  na outra. Na nova, cada abertura começa com a lupa fechada (o texto da busca já recomeçava ao trocar de empresa nas duas).
- **Valor inválido nos filtros:** o aviso "Valor inválido" continua no código, mas na prática não aparece: o site põe a máscara de dinheiro
  (`field-validation.js`) nos campos de valor, e letra não entra. O teste confere a máscara.
- **A ponte `window.CicluzVendasPdvPopup` fica:** o Open Finance era quem a usava pelo JS; agora importa o `Popup.tsx`. A ponte continua
  porque a tela das Comandas (React, do Rodrigo) ainda a chama por `site().CicluzVendasPdvPopup`. Trocar isso é mexer na tela dele: fica
  anotado, não feito.

## Caixa
- **Continua demonstração.** O Caixa não gravava nada (nem no aparelho, nem no servidor) e continua assim: "dados fictícios, nada é
  gravado". Por isso não há tabela nem migration: não existe dado para levar, e a regra de gravação ainda não foi decidida (P-66).
- **Onde ficam as contas:** todas em `servidor/shared/src/caixa/` (motor, regras, sementes fictícias, comparativo), em centavos. As telas,
  em `servidor/telas-site/src/telas/caixa/`, só desenham e chamam o motor.
- **Fórmulas de dinheiro:** nenhuma mudou. O motor novo repetiu 45 passos iguais aos do antigo (`caixa-motor.test.ts`), com todas as recusas
  do fechamento na mesma ordem. O que o antigo devolvia está guardado em `caixa-motor-antigo.json`.
- **Três leitores de dinheiro diferentes** (o `centavos` do Caixa, o `lerValor` do Open Finance e o `centavos` dos totais da API) ficaram
  separados, porque aceitam textos diferentes. Juntar mudaria o resultado em alguns casos.
- **Peças da Transferência:** as telas do Caixa liam as peças de `dist/transferencias/transferencias.js`, que o PR #359 do Rodrigo muda.
  Agora usam as de `componentes/JanelaDoSite.tsx`, que já tinham o mesmo HTML. Se o #359 mudar o desenho dessas linhas, o Caixa não
  acompanha sozinho: precisa mudar lá também.
- **Gerência e Tesouraria** (**Para o Rodrigo**): foram migradas, mas continuam sem cartão no menu, como desde 24/11/2026. Consequência que já
  existia: "Fechou certo" exige o retorno recebido na Tesouraria, e ninguém chega à Tesouraria pelo menu. O DESIGN_SYSTEM diz "Decisão
  pendente: apagar esse código ou religar em outro lugar".

- **Erro antigo corrigido depois da migração** (o Zé pediu, 22/12/2026): na Tesouraria, ao sair do campo, o site punha o lacre em "nome
  próprio" (`SNG-014` virava `Sng-014`), e a conferência, que compara letra por letra, recusava todo lacre com letra. Agora os campos de
  lacre da Tesouraria ficam como foram digitados. A conferência continua estrita: maiúscula e minúscula contam.

## Horário dos caixas PDV
- A rotina que dá horário a cada caixa (1M, 1T…) grava no aparelho. Foi portada com as **mesmas chaves e a mesma ordem** (copia, confere a
  cópia e só então tira do lugar antigo), sem mudar o formato do que está guardado.
- Continua no aparelho, e não numa tabela: ela só preenche VND - Horário de Funcionamento e VND - Grupos de Vendas, que o Rodrigo migrou
  mantendo os dados no aparelho. Levar só a rotina deixaria dois lugares para o mesmo dado.

## Clientes
- A lista e o cadastro já eram React, com os dados no servidor (P-71). O contrato em blocos virou a peça única abaixo.

## Etapa Contrato (Clientes e Fornecedores)
- **Uma peça só:** `servidor/telas/src/paginas/compras-empresa/fornecedor/EtapaDoContrato.tsx` (começada pela frente Compras). O fornecedor, no
  `/novo`, e o cliente, dentro do site, usam a mesma; só o desenho muda. Cada lado tem o seu `pecas.tsx`, com os mesmos nomes, que a etapa
  importa como `@cicluz/pecas-contrato` (`tsconfig.json` › paths e `vite.config.ts` › alias).
- **Mesmo texto:** 14 casos fictícios comparados palavra por palavra com o código antigo, incluindo o papel impresso
  (`documento.test.ts`), e o cadastro preenchido no navegador, comparando o papel e o que fica gravado (`tests/contrato-navegador.mjs`).
- **CPF ou RG que não abre:** o cadastro do cliente não abre em branco (o servidor recusa com aviso), e os dados de quem assina pela empresa são
  conferidos antes de imprimir, enviar ou visualizar. Novo: também avisa e para quando a conexão cai ou quando quem está logado não pode ver esses dados; antes, nesses casos, o
  contrato saía sem o CPF do assinante da empresa.
- **Observações:** no cadastro de cliente o site continua passando as iniciais para maiúscula ("Porta Lateral"), como hoje; no `/novo` o texto
  fica como foi digitado.
- **Sem migration** e sem rota nova: o contrato e os tipos de contrato continuam guardados onde estavam, no mesmo formato.
- **Saíram:** `dist/compras/contratos.js`, `dist/compras/recorrencia.js` e o CSS que só eles usavam. O clique dos cartões das pastas de contratos
  foi para `dist/documents.js`.
