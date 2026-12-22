# Migração para TypeScript — Transferências, Lançamentos e Grupos (22/12/2026)

Relatório da sessão da área **Transferências/Lançamentos**. Nada foi juntado na `main` nem publicado por aqui: a sessão principal junta e publica
em lotes. As decisões, uma a uma, estão em `decisoes-cnt-lancamentos.md` (D1 a D10).

## Os PRs, na ordem de publicar
| Ordem | PR | Entrega | Tela nova | Migration |
| ----- | -- | ------- | --------- | --------- |
| 1 | #398 | DES - Despesas, MER - Mercadorias e RET - Retiradas (Lançamentos) | `/novo/lancamentos` | nenhuma |
| 2 | #400 | CNT - Transferências, que agora grava no servidor | `/novo/transferencias` | **0110** |
| 3 | #403 | CNT - Grupos de Contas, e este relatório | `/novo/grupos-contas` | nenhuma |

Cada PR contém o anterior. Os três já têm a `main` de 22/12 com o #389 e o #391.

## Migration
- **0110_transferencias:** cria `transferencias`, `transferencias_destinos` e `transferencias_retornos`. Não mexe em tabela que já existe. Volta em
  `servidor/db/rollback/0110_transferencias.sql`.
- **Atenção ao juntar os lotes:** o migrador do Drizzle pula, sem avisar, uma migration com `when` mais antigo que o da última já aplicada no
  banco. O número do arquivo não conta. Conferir a ordem no `servidor/db/migrations/meta/_journal.json` antes de cada publicação.

## O que saiu do site antigo
`dist/lancamentos/lancamentos.js`, `dist/lancamentos/regras.js` (e o gerador), a tela Nova Transferência e o cadastro de contas que morava no
`dist/index.html`. Ficaram:
- `dist/lancamentos/lancamentos-porta.js`, que leva os cartões, os atalhos e a DES - Despesas Colaboradores para as telas novas;
- `dist/transferencias/pecas.js`, com as peças de formulário que cerca de 15 telas antigas ainda usam.

## Testes
| Teste | Resultado |
| ----- | --------- |
| Calculadora do valor (unidade, `shared`) | 10 de 10 |
| Contas e conferências das telas (Vitest: lançamentos 15, transferências 4, contas 6) | 25 de 25 |
| Integração com o Postgres: transferências 13 e contas 3 | rodam no CI de cada PR |
| Navegador com a API de verdade: lançamentos 38, transferências 14, contas 15 | todos certos |
| Navegador do site: atalhos do menu rápido 63, motor dos grupos 247, DES - Despesas Colaboradores | todos certos |

As telas novas foram conferidas em 320, 390 e 1024, no claro e no escuro, sem rolagem lateral.

## O que mudou para quem usa
- **Transferência** agora é gravada de verdade.
- **Nova Despesa** voltou a mostrar Pagamento e Discriminação, que tinham sumido por engano em 13/12 (D2).
- Depois de gravar uma **conta**, o site antigo pede para tocar em **Atualizar**, como nas outras telas migradas que gravam em documento.

## O que ficou de fora, e por quê
- **Grupos de Despesas, Mercadorias e Retiradas:** já são React + TypeScript (motor do Marco, o mesmo de Vendas) e já têm a tabela `fin_grupos`.
  O documento continua sendo a fonte (D1).
- **Contas:** a fonte também continua nos documentos, porque Vendas, Caixa e Acesso por Tela ainda leem dali (D10).
- **Editar, cancelar, listar e confirmar transferência, e movimentar saldo:** não há regra escrita (D4, D8).
- **Anexos, credor Fornecedor e Sócio, e leitura por IA:** continuam só de tela, como antes (P-47, P-66). A tela avisa.
- **Contas liberadas por pessoa:** o servidor ainda não confere, porque essa configuração mora só no aparelho (D3).
- **Relatórios e Pastas de Documentos** desses menus: são cartões vazios ("em definição"), não há tela para migrar.

## Perguntas para o Rodrigo
1. Transferência com vários destinos: o valor se divide entre as contas (como?) ou cada conta recebe o valor inteiro? (D7)
2. Quem confirma o recebimento, e a transferência deve mexer no saldo das contas? O que acontece quando o tempo de aceite vence? (D8, P-48, P-51)
3. O cadastro de contas continua aberto a qualquer conta de acesso (menos a de posto do caixa) ou só para o administrador? (D10)
4. As contas liberadas por pessoa podem ir para o servidor, junto com o Acesso por Tela? (D3, com o Marco)
5. A hierarquia financeira inteira passa a ter a tabela como fonte, numa entrega só? (D1, com o Marco)
