# Entrega 6: Pedidos de Produção em React (P-97, pergunta 8; Zé, 15/12/2026)

**Decisão do Zé:** passar a tela para React mantendo o mesmo funcionamento. Ela é as entregas 7 e 8 do
`docs/PLANO_MIGRACAO_REACT_ZE.md`:
- **7:** MER - Agenda de Produção;
- **8:** MER - Pedidos de Produção e MER - Abastecimento.

Vale a regra de 08/12: tela e tabela juntas. Agendas, ocorrências, pedidos e ordens saem do documento `cicluz-producao-v1` para
tabelas no servidor.

## O que existe hoje
- **Telas antigas:**
  - `dist/producao/telas-pedidos.js` (33 KB): Agenda, Pedidos, Pedido extra, Fazer pedido, Ver pedido e Aprovar reposição;
  - `dist/producao/telas-mapa.js` (17 KB): o Mapa de Produção e o Abastecimento.
- **Lógica no aparelho** (`dist/producao/servico.js`, 60 KB):
  - gerar os pedidos da agenda e do estoque de horário;
  - planejar os itens (do estoque e a produzir);
  - criar as ordens e a massa base;
  - marcar as etapas;
  - lançar o estoque (grava movimentos no documento do Compras);
  - reposição;
  - abastecer, conferir na loja e fechar a folha.
- **Quem mais lê os pedidos e as ordens:**
  - o Mapa de Produção;
  - o Relatório (MER - Produção);
  - o servidor, ao excluir uma ficha técnica (ficha em uso);
  - o rótulo dos movimentos no Recebimento do Compras.
- **Em produção (15/12/2026):** 0 agendas, 0 pedidos e 0 ordens. A cópia do documento não tem o que perder.

## As partes
Cada parte é um PR com testes e só é publicada com o sim do Zé.

1. **Tabelas e servidor (migration 0087).** Nada muda na tela.
   - As 6 tabelas:
     - `producao_agendas`;
     - `producao_agenda_ocorrencias`;
     - `producao_pedidos`;
     - `producao_pedido_itens`;
     - `producao_ordens`;
     - `producao_ordem_etapas`.
   - As rotas `/api/producao/pedidos` (ler e gravar, com versão para dois aparelhos não se atropelarem).
   - A cópia única do documento na primeira leitura.
   - O **número do pedido e da ordem passa a ser dado pelo servidor**; antes, dois iPads podiam dar o mesmo número.
   - Uma porta no site antigo (`dist/producao/pedidos-api.js`), no padrão do Patrimônio: o `servico.js`, o Mapa, o Abastecimento e o
     Relatório continuam iguais, mas lendo e gravando nas tabelas.
   - A exclusão de ficha técnica passa a conferir as ordens na tabela; o banco também impede.
2. **(Feita em 15/12/2026: o `dominio.js` passou a ser gerado; planejar os itens e o estoque livre ficaram para a parte 4, junto do envio.)** **Regras em TypeScript** (`servidor/shared/src/producao/pedidos-*.ts`), gerando o arquivo do site, como já se faz com a ficha
   técnica. A fonte é única para o site antigo e a tela nova:
   - situações e janela;
   - planejar os itens;
   - estoque livre;
   - sugestão de reposição;
   - motor de ciclo;
   - relatório.
3. **(Feita em 16/12/2026: /novo/agenda-producao; os pedidos agendados nascem no servidor a cada leitura dos pedidos.)** **MER - Agenda de Produção em React** (`/novo/producao/agenda`):
   - lista, formulário e "excluir só esta data";
   - a geração dos pedidos agendados vai para o servidor, que não depende de alguém abrir a tela.
4. **(Feita em 16/12/2026: /novo/pedidos-producao; o envio, o pedido extra, o cancelamento, a reposição e o pedido do estoque de horário no servidor, com as regras em `servidor/shared/src/producao/pedido-planejamento.ts`; a tela antiga e o cálculo do site saíram junto.)** **MER - Pedidos de Produção em React** (`/novo/producao/pedidos`):
   - as seções Repor estoque, Transferir entre níveis, Para fazer, Na produção e Recentes;
   - Fazer o pedido (com o motor), Pedido extra, Ver pedido, Cancelar e Aprovar reposição;
   - o envio e a criação das ordens vão para o servidor.
5. **(Feita em 16/12/2026: /novo/abastecimento; o servidor grava o pedido e o movimento no documento do Compras na mesma transação, decisão do Zé de 16/12; regras em `servidor/shared/src/producao/abastecimento.ts`.)** **MER - Abastecimento em React:** abastecer, conferir na loja e fechar a folha.
   - O estoque (saldo e movimentos) ainda mora no documento do Compras. Gravar nele pelo servidor é um passo novo, decidido na hora,
     com o teste de não lançar duas vezes.
6. **(Feita junto das partes 4 e 5, 16/12/2026.)** **Tirar o antigo:**
   - ~~telas e funções de pedidos do `telas-pedidos.js` e do `servico.js`~~ (saíram na parte 4, 16/12/2026);
   - ~~o Abastecimento do `telas-mapa.js`~~ (saiu na parte 5, com abastecer, conferir e fechar do `servico.js`);
   - ~~os testes de tela passam para as telas novas~~ (`tests/pedidos-producao-navegador.mjs` e `tests/abastecimento-navegador.mjs`; os sem servidor usam `tests/ajuda-pedidos-producao.mjs`);
   - o Mapa de Produção e o Relatório continuam no site antigo (entregas 9 e 10 do plano; o Relatório entra na entrega 7 da demanda).

## Fica igual
- As regras de hoje:
  - janela;
  - horário limite;
  - motor de ciclo;
  - estoque livre;
  - reposição automática, semiautomática e manual;
  - conferência em duas etapas;
  - curva A.
- Os avisos da Agenda: tarefa do pedido e "produção para lançar".
- O estoque de horário e a cascata (já estão no servidor).
