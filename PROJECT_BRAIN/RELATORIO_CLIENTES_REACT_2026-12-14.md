# VND - Clientes em React — relatório (14/12/2026)

Ramo `claude/react-clientes-4565ad` (sem merge, sem publicar).
Pull request a abrir: https://github.com/rodrigooliveira9555-debug/Pralis-Sistema/compare/integra/noite-20261213...claude/react-clientes-4565ad

## O que mudou, em palavras simples

- A tela **VND - Clientes** (a lista) e o **Novo cliente / Editar cliente** (a janela com o anel de etapas) saíram do JavaScript antigo
  (`dist/compras/clientes.js`, **apagado**) e agora são React + TypeScript em `servidor/telas-site/src/telas/clientes/`
  (`index.tsx`, `Lista.tsx`, `Cadastro.tsx`, `pecas.tsx`, `regras.ts`, `dados.ts`, `site.ts`). Entram no mesmo pacote das outras telas
  migradas (`dist/dp/react/telas-dp.js`), do mesmo jeito que Grupos, Horário de Funcionamento e Comandas.
- **Aparência:** as mesmas classes e o mesmo CSS (`dist/compras/compras.css`). Nenhum `!important`, `<style>` ou MutationObserver novo.
- **Regras:** a tela usa as regras de `servidor/shared/src/clientes-regras.ts`, **as mesmas do servidor** (arquivo novo, sem Zod, para não
  pesar o pacote do site; `clientes.ts` continua reexportando tudo). CPF e CNPJ foram para `servidor/shared/src/cpf-cnpj.ts`.
- **Servidor:** a API de clientes não mudou. Com login, a lista e o cadastro leem e gravam em `/api/clientes`; sem a permissão de dados
  pessoais, os campos aparecem como "Oculto (só com autorização do administrador)" e editar fica bloqueado (ativar/desativar continua).
  Nada de cliente fica guardado no aparelho com login.
- **Dados do aparelho:** a cópia do aparelho para o servidor (só o administrador, em lotes, sem apagar nada) continua igual.
- **O que se grava:** igual ao de hoje — conferido gravando o mesmo cadastro nas duas telas (antiga e nova) e comparando o resultado.
- **Caminho antigo removido:** `dist/compras/clientes.js` e o `<script>` dele; as regras de cliente do `dist/compras/dominio.js` (só a tela
  antiga as usava) e os testes delas em `tests/compras-dominio.cjs`. Paga a parte do cliente da dívida DT-20.
- `window.CicluzComprasClientes` (abrir, `MODELOS_LINK`, `abrirExterno`) continua, porque `compras/modulo.js` e `convite-link.js` o usam.

### Uma mudança de comportamento (já decidida)
Sem login (revisão local), a tela antiga **impedia** salvar cliente com CPF ou CNPJ repetido e com nome + WhatsApp repetido. Agora segue a
regra do servidor que o Rodrigo decidiu na P-71 (itens 2 e 9): CPF/CNPJ repetido é aceito e nome + WhatsApp repetido **só avisa**.

## Testes (números)

| O quê | Resultado |
| --- | --- |
| Fotos antes × depois (`tests/clientes-prints.mjs`): 19 estados × 320/390/1024 × claro/escuro, a tela antiga tirada do commit `2faf7f44` | **114 de 114 iguais no pixel** (maior diferença 2/255, serrilhado). HTML: igual, menos um `style=""` vazio |
| O que se grava (`tests/clientes-cadastro-navegador.mjs`): novo PF, novo PJ em etapas, editar, corrigir pela Revisão, desativar | **14 de 14 ok**; o documento gravado é **idêntico** ao da tela antiga |
| Clientes no servidor (`tests/clientes-servidor-navegador.mjs`) | 13 de 13 ok |
| `npm test` | ok |
| `npm run --prefix servidor check` | ok |
| `npm run --prefix servidor build:telas` e `npm run -s versoes` | ok |
| `npm run test:telas` | tudo ok, menos 1 verificação de `tests/ponto-telas.mjs` ("POST do AFD"), que passou ao rodar de novo sozinha (instável, sem relação com clientes) |
| `npm run --prefix servidor test` | 1184 de 1185; a falha é a da Ficha Técnica, que já existia |
| Testes novos de regra da tela (`regras.test.ts`) | 9 de 9 |

Estados fotografados: lista; visualizar; novo PF; novo PJ; editar PJ na Revisão; editar Quem assina; editar Endereço da PF;
PJ com contrato (Quem assina e etapa Contrato); cliente mensal "Sim"; novo PF com contrato; erro ao avançar vazio; link de cadastro
PF e PJ; confirmação de troca de tipo; gaveta da linha aberta; confirmação de desativar; lista e visualização no servidor sem a
permissão de dados pessoais. Todas em porta de teste livre (nunca 8011/8012), só com dados fictícios.

## Fotos
Amostra em `PROJECT_BRAIN/fotos-clientes-react-2026-12-14/` (antes-… e depois-… de: lista 390 claro, novo PJ 390 escuro,
revisão PJ 1024 claro, visualizar sem permissão 320 claro, PJ com contrato 390 claro, erro 390 escuro).
O conjunto completo se refaz com `node tests/clientes-prints.mjs <pasta>` (e `CLIENTES_DIST=<dist antigo>` para a tela antiga).

## Revisões do time
- Orquestrador (antes): plano seguido; a decisão "embutida no site em vez de `/novo/clientes`" ficou registrada em
  `docs/CLIENTES_NO_SERVIDOR_PLANO.md`.
- Design (antes e depois): **AMARELO → resolvido**. Pediu foto dos estados com contrato, erro, mensal, link, gaveta e confirmações
  (feito: 114/114 iguais) e a chave da linha sem depender do nome (feito).
- Segurança (depois): **VERDE**. O ícone PF/PJ da linha tinha saído quebrado no meio do caminho (achado dela) e foi corrigido.
- QA: ver o resultado anexado no fim da sessão (gate final).

## O que NÃO foi feito
- **Conferência completa no servidor (pendência antiga, gravidade média):** o serviço `servidor/api/src/clientes/clientes.service.ts`
  confere o cadastro com `validarCliente`, não com `conferirCliente`. Quem chama a API direto pode gravar cliente com contrato sem o
  bloco completo de quem assina. Não mudei porque mexe na regra do servidor e pode recusar clientes antigos copiados do aparelho:
  precisa de decisão do Rodrigo.
- Link de cadastro externo (P-30) continua simulado e grava no documento mesmo com login, como antes (pergunta (g) da P-71, aberta).
- Limpeza do documento `cicluz-compras-v1` (clientes ainda lá): continua esperando o Rodrigo liberar.
- A parte do contrato da DT-20 (regras de contrato em `dominio.js`) fica para quando o Fornecedor migrar.
- Ativar/desativar não avisa antes quem não tem permissão de cadastrar (o servidor recusa e a tela mostra a mensagem).
- Não testei no iPad nem no Safari; só no Chromium do Playwright.
- Nada publicado, nenhum merge.

## Gate final (QA, 14/12/2026)
**VERDE — pode fechar.** O QA rodou de novo: cadastro e servidor no navegador (tudo certo), `compras-telas.mjs` (323 ok), vitest das
telas (295 ok), build reproduzível (o `dist/` não mudou ao refazer), nenhuma referência viva a `clientes.js`, nenhuma função removida do
`dominio.js` ainda em uso. As duas ressalvas (comentários antigos em `compras.css` e na P-30, e este relatório sem commit) foram
resolvidas. Falta cobrir, para uma próxima vez: teste automático de rolagem lateral de Clientes (hoje garantido pelas fotos iguais) e
teste de Enter e Cancelar no cadastro.
