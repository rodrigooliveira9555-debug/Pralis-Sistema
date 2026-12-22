# Migração Compras/Empresa — decisões e perguntas para o Rodrigo (22/12/2026)

Sessão "Compras/Empresa" da migração de 22/12/2026 (Salário Mínimo, Dados da Empresa, Fornecedores, Contratos, Cotação). O Zé mandou
não parar para perguntar: cada escolha abaixo segue o que o código e os documentos já indicam. A sessão principal passa isto para o
`PROJECT_BRAIN/11_DECISOES_PENDENTES.md` (P-novas) e para o `DESIGN_SYSTEM.md` ao publicar.

## Salário Mínimo Vigente (PR 1)
- **Onde o dado mora:** continua no documento do Compras (`cicluz-compras-v1 › salariosMinimos`), gravado pelo servidor, como a frente 1 fez
  com Horários Empresa e Feriados. Motivo: o contrato do site antigo (`compras/contratos.js`, ainda em JavaScript) calcula o valor pelo
  mínimo vigente; trocar o lugar do dado agora pediria uma segunda leitura no contrato. Sem migration. Quando o contrato virar React, o
  mínimo pode ir para tabela própria (pergunta abaixo).
- **Regras numa fonte só:** `servidor/shared/src/salario-minimo.ts`. O site antigo usa a cópia gerada (`dist/acessos/salario-minimo-dominio.js`);
  as funções repetidas saíram de `dist/compras/dominio.js`, e os testes delas foram de `tests/compras-dominio.cjs` para
  `tests/salario-minimo-dominio.cjs` (os mesmos casos).
- **"Hoje" no servidor:** o dia em São Paulo (`hojeNoNegocio`), e não o relógio do servidor, que pode estar noutro fuso. Antes era o dia do
  aparelho.
- **O botão "Cadastrar salário mínimo" do contrato:** antes abria uma janela dentro do contrato. Agora abre a tela nova noutra aba, já no
  valor novo (`/novo/salario-minimo?novo=1`), para o contrato em preenchimento não se perder; quando a pessoa volta para a aba do contrato,
  o valor é lido de novo do servidor e o contrato calcula na hora (como antes).
- **Quem vê e quem grava:** os mesmos de antes (quem lê / grava o documento do Compras). O servidor agora confere isso também na gravação.

### Perguntas para o Rodrigo
- **P-nova (Salário Mínimo):** quem deve poder cadastrar o salário mínimo? Hoje é qualquer pessoa que grava em Compras. Deve ser só quem
  cuida de contratos, ou só o administrador?
