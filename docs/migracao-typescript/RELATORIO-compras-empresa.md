# Migração Compras/Empresa — relatório final (22/12/2026)

**A área está inteira em React + TypeScript, com os dados no servidor.** Nada foi juntado na `main` e não houve Redeploy.

## Os PRs, na ordem
| Ordem | PR | Telas | Migration |
| ----- | -- | ----- | --------- |
| 1 | #391 (já publicado) | Salário Mínimo Vigente | nenhuma |
| 2 | #397 | Dados da Empresa e Estrutura de Dados da Empresa | **0100** (`empresa_responsaveis`) |
| 3 | #401 | Pastas de contratos: DES e MER - Fornecedores, VND - Clientes | nenhuma |
| 4 | #410 | MER - Cotação por Fornecedor, Pedido Urgente e página do fornecedor | **0101** (`cotacao_links`) |
| 5 | PR deste relatório | MER e DES - Fornecedores, etapa Contrato, Tipos de contrato, cadastro pelo link | **0102** (`fornecedores_pessoais`) |

**Basta juntar o PR 5.** Ele contém os outros três e já está com a `main` (até o #413). O 2, o 3 e o 4 sozinhos dão conflito com a `main` nas
listas (`package.json`, `index.html` e o diário das migrations), já resolvido no 5.

As três migrations têm volta em `servidor/db/rollback/` e data posterior à da 0110. Se antes delas entrar uma migration com data mais nova,
refaça a data das três no `_journal.json`; senão o migrador as pula sem avisar.

## Antes de publicar
- **`DADOS_PESSOAIS_CHAVE` no Coolify.** É a mesma do DP, da ConPlus e dos Clientes; nenhuma variável nova. Não gere outra por cima: os dados já
  cifrados deixariam de abrir. Sem ela, Empresa e Fornecedores abrem, avisam e não gravam.
- **O link da cotação sai desligado.** `COTACAO_LINK_EXTERNO` não precisa ser criada no Coolify: sem ela, a página do fornecedor sem login não
  existe, e quem compra registra a resposta dele na própria Cotação. Para ligar depois do sim do Rodrigo: pôr o valor `ligado`, exatamente
  assim, e fazer Redeploy. **Pergunta para o Rodrigo:** o fornecedor pode responder por um link sem senha, aberto na internet?
- **Backup do banco.** Na primeira vez que alguém que grava no Compras abre as telas, os dados pessoais saem do documento e vão cifrados para as
  tabelas. O original de cada registro também vai, cifrado.
- **Quem trabalha com fornecedor precisa da liberação** `fornecedores_dados_pessoais`. Sem ela, a pessoa não vê WhatsApp, e-mail nem CPF e não
  abre o contrato.

## Testes
O CI do GitHub não inicia desde a tarde de 22/12, por cobrança da conta (não é teste quebrado). Tudo foi rodado no PC, com a `main` junta:
@@TESTES@@

Fornecedores foi conferido em 320, 390 e 1024 px, claro e escuro: sem rolagem lateral e com campos de 16 px.

## O que ficou de fora, e por quê
- **Etapa Contrato do cadastro de clientes** (VND - Clientes). Está no React embutido do site antigo, área de outra sessão, e ainda usa
  `contratos.js`, `recorrencia.js`, `convite-link.js` e quatro peças de `cadastros.js`. Saem quando aquele cadastro for para o `/novo`.
- **`ui.js`, `dados.js` e `dominio.js` de `dist/compras/`.** São as peças comuns do site antigo: Agenda, Transferências, Clientes, DP e Produção
  ainda usam. O que era só de Compras e perdeu o uso foi apagado, com o estilo.
- **Versões antigas do documento do Compras.** Ainda guardam abertos os dados pessoais de empresa e de fornecedores. Limpar é operação em
  produção e espera o Rodrigo.

Decisões e perguntas para o Rodrigo: `docs/migracao-typescript/decisoes-compras-empresa.md`.
