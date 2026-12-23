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

**Junte só o #416** (`feat/contrato-peca-unica-20261222`). Ele contém o #397, o #401, o #410 e o #415, com a etapa Contrato única para Clientes e
Fornecedores. **Não junte o #410 nem o #415 sozinhos:** neles o link da cotação sem login ainda nasce ligado.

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
O CI do GitHub não inicia desde a tarde de 22/12, por cobrança da conta (não é teste quebrado). Rodado no PC no commit b5a308b8 (ramo do #415, com a
`main` até o #414); a bateria do ramo único é à parte:
- **Unidade:** servidor 892 e telas 431, tudo certo.
- **Integração, com banco de verdade:** 718. Um de Projeções (outra área) passou do tempo com o PC carregado e passou ao repetir.
- **Navegador:** todos os testes das listas do `package.json`. Os da área: Fornecedores 34, cadastro pelo link 32, Dados da Empresa 32, Pastas 16,
  Cotação 30, Pedido de Compra 34 e Compras 44. O da Agenda (695) falhou duas vezes por ritmo do navegador e passou na terceira; uma das
  duas causas foi corrigida no teste.
- `avaliacao-setor-telas` e `dp-pessoas-rico-telas` guardam fotos em `D:/DevCaches/tmp`. Noutro PC, rode com `PASTA_PRINTS` e `PRINTS_DP_RICO`
  apontando para uma pasta que exista.

### Ramo único (#416), com a `main` até a Agenda em React (#417), 23/12/2026
- **Unidade:** servidor 907, telas novas 62 e telas do site 393, tudo certo. `npm test`, tipos e lint sem erro.
- **Integração, com banco de verdade:** 726 em 96 arquivos, tudo certo, antes de juntar a Agenda. Depois dela, repetidos os 141 de Agenda,
  Transferências, Dados da Empresa e Fornecedores, tudo certo.
- **Navegador:** 51 testes. Um falhou: os botões redondos do site tinham perdido o fundo cinza e o realce, porque a limpeza de Compras tirou do
  `compras.css` duas regras que valem para o site todo. Corrigido; esse teste e mais 15 das telas do site foram repetidos, tudo certo.
- **Exclusão de empresa e de fornecedor com a cópia pendente:** guarda antes os dados cifrados na tabela; sem a chave, recusa e nada muda.

Fornecedores foi conferido em 320, 390 e 1024 px, claro e escuro: sem rolagem lateral e com campos de 16 px.

## O que ficou de fora, e por quê
- **Etapa Contrato do cadastro de clientes:** feita no ramo único. Clientes e Fornecedores usam a mesma etapa em React, e `contratos.js`,
  `recorrencia.js` e `servico.js` saíram do site. Fica só `convite-link.js`, que a lista de Clientes ainda usa.
- **`ui.js`, `dados.js` e `dominio.js` de `dist/compras/`.** São as peças comuns do site antigo: Agenda, Transferências, Clientes, DP e Produção
  ainda usam. O que era só de Compras e perdeu o uso foi apagado, com o estilo.
- **Versões antigas do documento do Compras.** Ainda guardam abertos os dados pessoais de empresa e de fornecedores. Limpar é operação em
  produção e espera o Rodrigo.

Decisões e perguntas para o Rodrigo: `docs/migracao-typescript/decisoes-compras-empresa.md`.
