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
