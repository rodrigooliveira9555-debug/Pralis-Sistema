# Migração para TypeScript — relatório da frente Caixa/Vendas (22/12/2026)

A área era Caixa, Vendas/PDV, Clientes e Open Finance. Nada foi publicado: nada entrou na `main` por esta frente e não houve Redeploy.

## Resultado
Não sobrou tela em JavaScript antigo nesta área. O que era JavaScript em `dist/caixa/`, `dist/extrato-tnp/` e
`dist/compras/horarios-dos-caixas.js` foi para React + TypeScript, com o mesmo desenho e as mesmas contas. Em `dist/` ficaram só os arquivos
de estilo (`caixa.css`, `extrato-tnp.css`), que as telas novas usam.

## Os PRs, na ordem de juntar
Cada um contém o anterior, e todos contêm o #389. **Junte o #389 primeiro.**

| Ordem | PR | O que leva | Migration |
| ----- | -- | ---------- | --------- |
| 1 | #393 | CNT - API Open Finance TNP / HORA / LI | nenhuma |
| 2 | #395 | As 5 regras puras do Caixa | nenhuma |
| 3 | #PR_CAIXA | O Caixa inteiro: motor, grupo de vendas, Abertura, Turno, Fechamento, Fechamentos de Caixa, Gerência, Tesouraria e a rotina do horário dos caixas (um commit por parte) | nenhuma |

Se der conflito em `dist/dp/react/telas-dp.js`, não resolva à mão: gere de novo com `npm run gerar:telas-dp` (em `servidor/`) e rode
`node scripts/atualizar-versoes.cjs`.

## Migrations
Nenhuma. O intervalo 0130 a 0139 ficou livre. O Open Finance só lê a API, e o Caixa é demonstração em memória: não havia dado no aparelho
para levar ao servidor.

## Testes
TESTES_AQUI

## O que ficou com o Rodrigo
- **Já eram React, feitas por ele, e não foram refeitas:** Vendas Geral (PDVs), Cartões Stone, Comandas, Horário de Funcionamento e
  Clientes. Na Vendas dos PDVs mudou só a origem de duas regras, que agora vêm do `shared`.
- **PR #359, dele:** nenhum arquivo daquele PR foi mexido.
- **Decisões que faltam:**
  - Gerência de Caixas e Tesouraria continuam sem cartão no menu, desde 24/11/2026. Apagar ou religar?
  - A gravação de verdade do Caixa (P-66). Até lá ele segue como demonstração.

## O que ficou de fora, e por quê
- **Contrato do cliente** (`dist/compras/dominio.js` e `contratos.js`): é o mesmo do Fornecedor, da frente Compras.
- **Horário de Funcionamento e Grupos de Vendas continuam gravando no aparelho:** o Rodrigo migrou as telas assim. Levar esses dados para
  tabelas é uma entrega própria, porque DES, MER, RET e CNT usam o mesmo documento (`cicluz-financial-hierarchy-v1`).
- **A ponte `window.CicluzVendasPdvPopup`** continua porque a tela das Comandas ainda a usa.

As decisões tomadas no caminho estão em `decisoes-vendas-caixa.md`.
