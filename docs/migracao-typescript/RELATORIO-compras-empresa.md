# Migração Compras/Empresa — relatório (22/12/2026)

**A área não ficou inteira.** Saíram três entregas. Fornecedores, a etapa Contrato e a Cotação continuam em JavaScript.
Nada foi juntado na `main` e não houve Redeploy.

## Os PRs, na ordem de publicar (cada um em cima do anterior; todos depois do #389)
| Ordem | PR | Telas | Migration |
| ----- | -- | ----- | --------- |
| 1 | #391 | Salário Mínimo Vigente | nenhuma |
| 2 | #397 | Dados da Empresa e Estrutura de Dados da Empresa | **0100** (`empresa_responsaveis`, com volta) |
| 3 | PR deste relatório | DES e MER - Contratos Fornecedores, VND - Contratos Clientes (Pastas Documentos) | nenhuma |

A data da 0100 no diário do Drizzle é posterior à da 0094. Se entrar antes dela uma migration com data mais nova, refaça a data da 0100, senão o
migrador a pula.

## Variáveis de ambiente
Nenhuma nova. O #397 precisa da **`DADOS_PESSOAIS_CHAVE`**, a mesma do DP, da ConPlus e dos Clientes: confira no Coolify que ela existe. Não
gere outra por cima: os dados já cifrados deixariam de abrir.

## Testes
| Entrega | Unidade | Integração | Navegador |
| ------- | ------- | ---------- | --------- |
| Salário Mínimo | 4, mais `tests/salario-minimo-dominio.cjs` | — | 28 |
| Dados da Empresa | 9 | 6 | 32 |
| Pastas de Contratos | — | 4 | 16, com o documento comparado seção por seção com o do site antigo |

## O que ficou de fora, e por quê
| Tela | Tamanho | O que prende |
| ---- | ------- | ------------ |
| Fornecedores (MER e DES), com o convite por link | 103 KB | A última etapa é a etapa Contrato. **O CPF, o WhatsApp, o e-mail e os contatos dos fornecedores continuam abertos no documento do Compras.** Quem lê esses dados e precisa mudar junto: Cotação, Pedido de Compra, contratos, compras de uniforme (DP). |
| Etapa Contrato e Tipos de contrato | 81 KB | É a mesma peça no fornecedor e no cadastro de cliente (`servidor/telas-site`, área de outra sessão). |
| MER - Cotação por Fornecedor e Pedido Urgente | 46 KB | Tem regra de compra automática (dinheiro). O Pedido Urgente também é aberto pela Avaliação do Setor (DP). |
| Página do fornecedor (`rodada.html`) | junto com a Cotação | Hoje é simulação no mesmo aparelho. No servidor pede rota pública por link (P-104). |

Ordem sugerida: etapa Contrato → Fornecedores com tabela cifrada → Cotação com a página do fornecedor.

As versões antigas do documento do Compras ainda guardam abertos os dados pessoais dos assinantes da empresa. Limpar é operação em produção e
espera o Rodrigo.

Decisões e perguntas: `docs/migracao-typescript/decisoes-compras-empresa.md`.
