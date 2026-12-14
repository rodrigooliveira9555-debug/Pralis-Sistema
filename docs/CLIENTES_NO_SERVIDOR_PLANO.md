# Clientes no servidor e em React (P-71)

Decidido pelo Rodrigo em 12/12/2026 (ver `PROJECT_BRAIN/11`, P-71). Mesmo caminho de Produtos (`docs/PRODUTOS_NO_SERVIDOR_PLANO.md`).
Branch `feat/clientes-servidor-react`, um commit por passo, uma PR por entrega.

## Por que
- Hoje os clientes ficam em `cicluz-compras-v1` → `clientes` (`dist/compras/dados.js`), no mesmo documento e transação de Fornecedores,
  Produtos e pedidos. Esse documento é sincronizado com o servidor (`servidor/shared/src/documentos.ts`), então CPF, WhatsApp,
  e-mail e dados do responsável legal dos clientes já estão no banco **sem cifra**, inclusive nas versões antigas. A exceção da
  P-11a cobre só fornecedores.
- A arquitetura (CLAUDE.md, seção 7) pede tela nova em React + TypeScript e dado novo em tabela no servidor.

## Regras decididas (P-71)
- Cada empresa tem os próprios clientes. CPF/CNPJ **podem repetir** (sem índice único).
- Permissão nova `clientes` (ver, cadastrar), de Vendas; quem tem Compras hoje ganha a nova.
- Quem cadastra vê o CPF aberto no cliente; a lista nunca mostra CPF.
- Dados pessoais cifrados campo a campo (`servidor/api/src/cripto/dados-pessoais.ts`); CPF com hash para busca.
- Original de cada cliente guardado cifrado (`clientes_origem`). Depois da contagem conferida, os clientes saem do documento e
  das versões antigas dele (operação em produção: **parar para o Rodrigo liberar**).
- Etapa Contrato vai para React já no cliente; Fornecedor migra logo depois (dívida registrada em `PROJECT_BRAIN/09`).
- SQL aprovado pelo Rodrigo; o Marco publica depois do teste com dados fictícios (só porta 8016 / Docker local).

## Entregas
1. **Servidor (nenhuma tela muda):** `servidor/shared/src/clientes.ts` (Zod + regras portadas de `dist/compras/dominio.js`,
   vitest com `tests/compras-dominio.cjs` como gabarito); `servidor/db/migrations/0078_clientes.sql` + rollback `servidor/db/rollback/0078_clientes.sql` (**parar para
   aprovação**); API `servidor/api/src/clientes/` (login, cargo, empresa, auditoria, versão).
2. **Cópia do iPad e site lendo a API:** `dist/compras/clientes-api.js` (porta única), transferência em lotes idempotente,
   conclusão só com contagem igual, flag `migracoes.clientesServidor`; `contratos.js` (pasta Contratos Clientes) e
   `acessos/empresa.js` (vínculo da empresa em contrato) leem da API; sai a gravação de clientes do documento.
3. **Tela React:** ~~`servidor/telas/src/paginas/clientes/` + componentes do piloto (stepper com anel, menu de escolha, menu de
   data, botão com círculo, cartão PF/PJ, rótulo no campo) com o visual registrado no `DESIGN_SYSTEM.md`; `modulo.js` abre
   `/novo/clientes`; teste `tests/clientes-react-navegador.mjs`~~ **Feita em 14/12/2026 de outro jeito (decisão da sessão que coordena a migração, como Grupos, Horário de Funcionamento e Comandas):** a tela entrou **embutida no site** (`servidor/telas-site/src/telas/clientes/`, no `dist/dp/react/telas-dp.js`), na mesma moldura e com as mesmas classes e o mesmo CSS (`dist/compras/compras.css`), em vez de uma página própria `/novo/clientes`; `window.CicluzComprasClientes` continua para `modulo.js` e `convite-link.js`. **`dist/compras/clientes.js` apagado**, e com ele as regras de cliente de `dist/compras/dominio.js` (a tela usa as de `servidor/shared/src/clientes-regras.ts`, sem Zod). Provas: `tests/clientes-prints.mjs` (54 fotos antes x depois, 320/390/1024, claro/escuro), `tests/clientes-cadastro-navegador.mjs` (o que se grava igual ao da tela antiga) e `tests/clientes-servidor-navegador.mjs`. Relatório: `PROJECT_BRAIN/RELATORIO_CLIENTES_REACT_2026-12-14.md`.
4. **Liquid Glass** na barra de baixo da moldura React (decidir se vale para todo o sistema).

## Abertas
P-30 (botão "Enviar" link) · Liquid Glass só React ou todo o sistema · ambiente de teste igual ao real · uso sem internet.
