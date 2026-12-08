# Plano: telas do Zé em React + TypeScript (Mercadorias e Retiradas)

Pedido do Zé em 08/12/2026: migrar primeiro as telas marcadas "responsável: Zé" no Quadro de Tarefas, que são:
- Saídas · Mercadorias / CMV: 27 telas;
- Saídas · Retiradas / Investimentos: 11 telas.

**Decisão do Zé (08/12/2026): tela e tabela juntas.** Cada tela vira React e os dados dela saem do documento guardado (`documentos`) para uma tabela própria no servidor, na mesma entrega.
- É o processo de 6 passos do Quadro de Tarefas: desenhar, tela React, tabela e migration, rota com validação e permissão, ligar e testar, revisão.
- O SQL de cada migration é mostrado ao Zé antes.
- Nada é apagado: o documento antigo fica guardado.

**Ordem (CLAUDE.md 7.8):** das menores para as maiores, e Compras por último. Depois de cada entrega publicada, a tela antiga sai (regra 3.1: nada de dois caminhos).

## Onde os dados estão hoje
| Documento (tabela `documentos` no servidor) | Coleções | Telas |
| ------------------------------------------- | -------- | ----- |
| `cicluz-producao-v1` | produtos, fichas, agendas, ocorrencias, pedidos, ordens, ingredientes, locaisProducao (+ parâmetros) | Produção |
| `cicluz-taco-v1` | linhas, colunas | Ingredientes / TACO |
| `cicluz-compras-v1` | fornecedores, catalogo, precosBase, historico, agendas, ocorrencias, solicitacoes, rodadas, convites, pedidos, movimentos, conferenciaAgendas, conferencias, unidades… | Compras |
| tabelas próprias (`/api/patrimonio`) | bens, tipos de processo | Patrimônio |

O documento já está no servidor, então a migration copia de lá para a tabela nova, sem depender do iPad. A "Produção do Produto" já foi feita assim.

## Situação das 38 telas
- **Já em React (3):** MER - Produtos, MER - Ficha Técnica de Produtos, MER - Produtos da Produção. MER - Estoques de Horário e Estoque de Horário do Dia também já são React.
- **A migrar (18):** as entregas 1 a 15 abaixo.
- **Dividida com outro responsável (5), alinhar antes:**
  - MER - Mercadorias e RET - Retiradas (Criar/Lançar): ficam no app de Lançamentos (Vue, `servidor/web`), o mesmo de DES - Despesas, do Marcos. É a pendência P-73 n.º 2.
  - MER - Grupos de Mercadorias e RET - Grupos de Retiradas: o mesmo editor de grupos de todos os menus (`cicluz-financial-hierarchy-v1`).
  - MER - Fornecedores: o mesmo cadastro abre em DES - Fornecedores.
- **Ainda não existem (12): hoje abrem uma tela vazia ("em definição"), e o conteúdo é regra de negócio, que o Rodrigo define:**
  - relatórios MER - Mercadorias, MER - Pedidos e RET - Retiradas;
  - RET - Grupo Patrimônio (estoque);
  - Pastas Documentos: 3 de MER e 5 de RET.

## Entregas (uma por vez, cada uma com PR, testes e publicação autorizada)
| # | Tela(s) | Hoje | Dados que vão para tabela |
| - | ------- | ---- | ------------------------- |
| 1 | MER - Parâmetros de Custo | `producao/telas-custos.js` (4 KB) | `parametros` (horas por mês, encargos, kWh, gás). No mesmo objeto moram `regrasVinculo` (Locais) e `equipe` (Mapa), que vão junto com as telas delas |
| 2 | MER - Locais de Produção | `producao/telas-locais.js` (11 KB) | locaisProducao |
| 3 | RET - Tipos de Patrimônio | `producao/telas-tipos-patrimonio.js` (6 KB) | tipos do bem (conferir se já estão no servidor) |
| 4 | RET - Patrimônios | `producao/telas-patrimonio*.js` (129 KB) | já está no servidor: só a tela |
| 5 | MER - Ingredientes Ficha Técnica / TACO | `producao/telas-ingredientes.js` (18 KB) | ingredientes e a tabela TACO |
| 6 | MER - Agenda de Produção | `producao/telas-pedidos.js` | agendas e ocorrencias |
| 7 | MER - Pedidos de Produção + MER - Abastecimento | `producao/telas-pedidos.js` (31 KB) | pedidos e ordens |
| 8 | MER - Mapa de Produção | `producao/telas-mapa.js` (16 KB) | lê as ordens (sem dado próprio) |
| 9 | MER - Produção (relatório) | `producao/telas-relatorios.js` (4 KB) | só leitura |
| 10 | Unidades de Medida | `compras/telas-produto-extras.js` (12 KB) | unidades |
| 11 | MER - Catálogo e Preço-Base | `compras/telas-cadastro.js` (11 KB) | catalogo, precosBase e historico |
| 12 | MER - Contagem de Estoque + MER - Grupo Mercadorias (estoque) | `compras/telas-conferencia.js` (19 KB) e parte de `telas-recebimento.js` | conferências e movimentos |
| 13 | MER - Agenda de Pedidos | `compras/telas-pedido.js` | agendas e ocorrencias |
| 14 | MER - Pedido de Compra + MER - Cotação por Fornecedor | `compras/telas-pedido.js` e `telas-cotacao.js` (41 KB) | solicitacoes, rodadas e convites (inclui o link do fornecedor) |
| 15 | MER - Pedidos a Receber | `compras/telas-recebimento.js` (18 KB) | pedidos e recebimento |

A ordem 6 → 9 segue a dependência: o mapa e o relatório leem os pedidos e as ordens. Por isso essas telas só vão depois que os dados delas estiverem na tabela.

## Riscos conhecidos
- **Mesma coleção lida pela tela antiga e pela nova:** enquanto uma coleção não for para a tabela, a tela antiga que a usa continua lendo o documento. Cada entrega lista quem mais lê aquela coleção e liga todos à tabela.
- **Aparelho sem internet:** a fila de envio de hoje (sincronização) vale só para documentos. Uma tela em tabela precisa de uma fila própria, como a do Patrimônio e a do Estoque de Horário do Dia.
- **Vercel:** o `/novo/` continua publicado na Vercel até a saída decidida na P-73 n.º 1.
