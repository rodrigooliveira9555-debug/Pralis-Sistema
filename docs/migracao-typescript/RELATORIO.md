# Migração para TypeScript — relatório (21/12/2026)

Relatório da migração das telas antigas (JavaScript puro em `dist/`) para React + TypeScript (`servidor/telas`, publicadas em `/novo/`),
seguindo `docs/PLANO_MIGRACAO_REACT_ZE.md` e o `CLAUDE.md` (seção 7). Nada foi publicado, nada foi juntado na `main`, e não houve Redeploy
no Coolify. Cada entrega tem o seu ramo e o seu PR, pronto e com os testes verdes, esperando a autorização do Rodrigo.

## Como os testes foram rodados
- **Banco:** um Postgres 17 local (porta 5544, cada teste num banco novo, ICU pt-BR), não o container do testcontainers. O Docker deste PC
  precisa de um reinício que não deu para fazer. O CI do GitHub roda os mesmos testes no container, e os PRs abertos estão verdes lá.
- **Por entrega:** `npm run check`, `npm run lint`, `npm run formato`, o build das telas, os testes das telas, `npm test` (site antigo),
  os testes de navegador com a API de verdade (Playwright) e o Vitest do servidor (unidade + integração).
- **Entregas 16 a 23:** cada ramo passou na checagem de tipos, no lint e no formato. A bateria completa rodou na ponta da pilha, que contém
  todas elas; os testes de navegador que falharam ali foram corrigidos no ramo da entrega e rodados de novo.
- **Falha que já existia antes da migração:** `tests/agenda-telas.mjs` parava na parte 5k (Perfis) com `CicluzAcessos is not defined`,
  igual na `main`. A entrega 19 reescreveu essa parte para gravar o perfil pela API.

## Os PRs, na ordem de publicar
Cada PR está em cima do anterior. Quando o anterior entra na `main`, a base do seguinte muda sozinha. **Publique nesta ordem:**

| Ordem | PR | Entrega | Tela | Migration |
| ----- | -- | ------- | ---- | --------- |
| 1 | #369 | (publicação em andamento, fora desta migração) | | |
| 2 | #370 | 11 | Unidades de Medida | **0094** (tabela própria, com volta) |
| 3 | #372 | 12 | MER - Catálogo e Preço-Base | nenhuma |
| 4 | #373 | 13 | MER - Contagem de Estoque e MER - Grupo Mercadorias | nenhuma |
| 5 | #374 | 14 | MER - Agenda de Pedidos | nenhuma |
| 6 | #375 | 15 (parte 1) | MER - Pedido de Compra | nenhuma |
| 7 | #377 | 16 | MER - Pedidos a Receber | nenhuma |
| 8 | #378 | 17 | Configurações › Dados no Servidor | nenhuma |
| 9 | #379 | 18 | Configurações › Minha Senha e Senha de Outra Pessoa | nenhuma |
| 10 | #380 | 19 | Configurações › Perfis Comportamentais | nenhuma |
| 11 | #381 | 20 | Configurações › Horários Empresa | nenhuma |
| 12 | #382 | 21 | Configurações › Feriados | nenhuma |
| 13 | #383 | 22 | Configurações › Leitura por IA | nenhuma |
| 14 | #384 | 23 | Design System › Catálogo de Elementos HTML (este PR traz este relatório) | nenhuma |

O #368 e o #369 estavam sendo publicados por outra pessoa: os ramos deles não foram tocados.

### O que cada entrega fez e o que ficou de fora
- **11, Unidades de Medida:** tabela própria no servidor (migration 0094, com volta), a cópia única do documento antigo na primeira leitura,
  e o site antigo lendo as siglas da API. A tela antiga foi apagada.
- **12, Catálogo e Preço-Base:** o servidor grava no documento do Compras. A tela antiga foi apagada.
- **13, Contagem de Estoque e Grupo Mercadorias:** o servidor grava o ajuste e o movimento no extrato. As telas antigas foram apagadas.
- **14, Agenda de Pedidos:** o agendador e a tarefa da Agenda rodam no servidor. A tela antiga foi apagada.
- **15 (parte 1), Pedido de Compra:** enviar abre a cotação, cria um convite por fornecedor e conclui a tarefa. **Ficou de fora a parte 2**
  (MER - Cotação por Fornecedor e a página do fornecedor): depende da P-104.
- **16, Pedidos a Receber:** receber e cancelar no servidor, e quem conferiu passa a ser quem gravou. P-105.
- **17, Dados no Servidor:** o servidor também confere que é o administrador. P-106.
- **18, Senhas:** as conferências da tela foram para o `shared`; quem grava continua sendo o better-auth.
- **19, Perfis Comportamentais:** usa o servidor e as regras que já existiam. O botão da Agenda abre o questionário na tela nova. Erro antigo corrigido: o primeiro perfil gravado por quem gerencia pessoas agora já sai com a origem "gestor".
- **20, Horários Empresa:** as regras foram para o `shared`, e a cópia do site antigo é gerada delas. O servidor grava no documento do Compras.
- **21, Feriados:** as regras foram para o `shared`, e o servidor grava no documento do Compras. As duas migrações que rodam uma vez em cada
  aparelho (a carga de 2026 a 2030 e a separação dos feriados do DES) foram mantidas no site antigo, sem tela, para nada se perder.
- **22, Leitura por IA:** o mesmo esboço travado (a P-66 continua aberta). Nada é guardado.
- **23, Catálogo de Elementos HTML:** a mesma página de referência num quadro, que acompanha o tema do cabeçalho.

**Atenção ao site antigo depois das telas novas:** o site antigo guarda uma cópia do documento do Compras no aparelho. Quando uma tela nova
grava no servidor, o site antigo daquele aparelho mostra "Há dados novos salvos em outro aparelho. Atualizar" (confere a cada minuto e
quando a aba volta a ficar visível). Tocando em Atualizar, ele lê o que a tela nova gravou. É o mesmo de sempre entre dois aparelhos, e a
trava de versão impede que a cópia velha apague o que o servidor tem.

## Telas que ficaram de fora, e por quê
| Tela | Por quê |
| ---- | ------- |
| DP / Gestão de Pessoas | Trabalho em andamento do Marco (não mexer). |
| Vendas, Caixa e Clientes | Trabalho em andamento do Rodrigo (`servidor/telas-site`). |
| Agenda | Tem PR aberto mexendo nela (#364, `fix/aviso-agenda-folga-20261221`). Também é a maior tela do site. |
| Open Finance (extrato TNP, HORA e LI) | Usa as mesmas peças, o mesmo CSS (`vendas-pdv-*`) e o mesmo teste (`tests/vendas-pdv-telas.mjs`) da Vendas dos PDVs, que é área do Rodrigo. |
| CNT - Transferências | É esboço sem servidor (P-48), e as peças dela (calculadora, anexar, quadro) servem os outros lançamentos de Saídas e telas do Caixa. Migrar sem decidir a gravação e sem levar essas telas junto deixaria dois caminhos. |
| Pessoas com Acesso | Lê os colaboradores, os cargos e as áreas do DP pelo aparelho (`CicluzHierarquia`, área do Marco) e manda o Acesso por Tela para o servidor. Vai junto com o DP. |
| Acesso por Tela | Esboço sem servidor, montado em cima dos colaboradores, cargos e áreas do DP (`CicluzHierarquia`). Vai junto com o DP. |
| Dados da Empresa | Guarda CPF e RG dos responsáveis legais e é a base dos Contratos (Compras). Levar esses dados para o servidor pede a criptografia campo a campo da regra 7.5, e a chave ainda não existe (P-107). Vai com os Contratos. |
| Salário Mínimo Vigente | O Contrato (Compras) cadastra o mínimo no meio do preenchimento. Vai com os Contratos. |
| Estrutura de Dados da Empresa | Cartão sem conteúdo ("Em definição"): não há tela para migrar. |
| MER - Cotação por Fornecedor e a página do fornecedor | Esperam a P-104. |
| Compras (Fornecedores, Contratos e o resto) | Por último, como manda o `CLAUDE.md` 7.8. Os fornecedores guardam dados pessoais (CPF, WhatsApp, e-mail), que pedem a mesma criptografia (P-107). |

## Perguntas para o Rodrigo (P-novas no `PROJECT_BRAIN/11_DECISOES_PENDENTES.md`)
- **P-104:** a Cotação por Fornecedor e a página do fornecedor (entrega 15, parte 2).
- **P-105 (Pedidos a Receber):** quem pode conferir o recebimento e cancelar um pedido? Qualquer pessoa de Compras, ou só quem tem
  "Receber compra"? Cancelar um pedido que já chegou em parte deve avisar o fornecedor?
- **P-106 (Dados no Servidor):** a situação dos dados no servidor continua só para o administrador, ou outra pessoa também pode ver?
- **P-107 (dados pessoais da empresa e dos fornecedores):** CPF, RG e contatos dos responsáveis da empresa e dos fornecedores podem ir para o
  servidor criptografados campo a campo? Quem cria e guarda a chave (variável de ambiente no Coolify ou cofre de chaves)? Sem essa
  resposta, Dados da Empresa, Fornecedores e Contratos continuam no site antigo.

## Para publicar (só com a autorização do Rodrigo)
1. Juntar os PRs **na ordem da tabela**, um de cada vez, esperando o CI ficar verde depois de cada um.
2. A única migration é a **0094** (entrega 11). Ela roda sozinha na subida do servidor e tem volta.
3. Depois de juntar, o Redeploy no Coolify publica o servidor e as telas novas juntos. As telas novas precisam do servidor novo, porque as
   rotas `/api/...` delas são desta migração.
4. Conferir no ambiente de teste, com dados fictícios, antes de produção.
