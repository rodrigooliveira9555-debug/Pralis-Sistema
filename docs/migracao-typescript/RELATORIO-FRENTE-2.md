# Migração para TypeScript — relatório da frente 2 (22/12/2026)

Em 21/12/2026 o Zé pediu que o sistema inteiro passasse para TypeScript. Duas frentes trabalharam nisso ao mesmo tempo; o Zé decidiu
manter as duas ("Deixar as duas"). Este relatório é o da **frente 2**. O da frente 1 está em `docs/migracao-typescript/RELATORIO.md`,
no ramo do PR #384.

Nada foi publicado: nada foi juntado na `main` e não houve Redeploy no Coolify. Cada entrega tem o seu ramo e o seu PR, pronto e com os
testes verdes, esperando a autorização do Rodrigo.

## O que já existia quando esta frente começou (frente 1, não mexida aqui)
Os PRs #370 a #384 (entregas 11 a 23), um em cima do outro, com o relatório no #384:
- Unidades de Medida;
- Catálogo e Preço-Base;
- Contagem de Estoque e Grupo Mercadorias;
- Agenda de Pedidos;
- Pedido de Compra (parte 1);
- Pedidos a Receber;
- Dados no Servidor;
- Senhas;
- Perfis Comportamentais;
- Horários Empresa;
- Feriados;
- Leitura por IA;
- Catálogo de Elementos HTML.

Em 22/12 de manhã, dois deles estavam **vermelhos no CI**:
- o #380 (Perfis), nos testes de tela;
- o #382 (Feriados), nos testes do servidor.

Por decisão do Zé, esses PRs e os ramos deles ficam com quem os criou: esta frente não tocou em nenhum.

## O que esta frente fez
| Ordem | PR | Entrega | Telas | Migration | Testes |
| ----- | -- | ------- | ----- | --------- | ------ |
| 1 | #386 | 24 | Desenvolvimento do Sistema › Padrão Técnico de Arquitetura de Software e Padrão do Cadastro de Cliente (os documentos de leitura) | nenhuma | Vitest do texto; `tests/documentos-desenvolvimento-navegador.mjs` (29); `tests/documentacao-tecnica.cjs` |
| 2 | #387 (em cima do #386) | 25 | Desenvolvimento do Sistema › Quadro de Tarefas e Processo de Desenvolvimento (o protótipo visual) | nenhuma | Vitest das regras (6); `tests/quadro-tarefas-navegador.mjs` (33); `tests/documentacao-tecnica.cjs` (25) |

### Entrega 24, os documentos
- **O que mudou:** o texto saiu de `dist/documentacao/` e foi para `servidor/telas/src/paginas/documentos/`, palavra por palavra (conferido bloco a bloco com o antigo antes de apagar).
- **Telas novas:** `/novo/arquitetura-software` e `/novo/padrao-cadastro-cliente`.
- **Moldura:** ganhou o `selo` opcional, um desenho no lugar da sigla, para os menus que não têm sigla.
- **Saiu:** a pasta `dist/documentacao/` e a tela de leitura do `desenvolvimento-menu.js`.

### Entrega 25, o protótipo do Quadro de Tarefas
- **O que mudou:** o protótipo saiu de `dist/prototipo-quadro/` e foi para `servidor/telas/src/paginas/quadro-tarefas/`:
  - regras e dados de exemplo em `modelo.ts`;
  - janelas em `Janelas.tsx`;
  - a tela em `QuadroTarefas.tsx`.
- **Telas novas:** `/novo/quadro-tarefas` e `/novo/processo-desenvolvimento`. Cada cartão abre o seu painel, como o site mostrava.
- **Continua protótipo:** dados de exemplo, nada é salvo.
- **Saíram:**
  - a pasta `dist/prototipo-quadro/`;
  - o quadro (iframe) dentro do menu;
  - a exceção do `vercel.json` que deixava o protótipo abrir num quadro (`X-Frame-Options SAMEORIGIN`): uma brecha de segurança a menos.
- **Resultado:** o menu **Desenvolvimento do Sistema** inteiro está em React. O `dist/desenvolvimento-menu.js` só monta os cartões.

**Como os testes rodaram:**
- `npm run build --workspace @cicluz/telas` (inclui o `tsc` strict);
- `eslint telas` e `npm run formato --workspace @cicluz/telas`;
- o Vitest das telas;
- `npm test` (site antigo);
- os testes de navegador, com a API de verdade e o Postgres no Docker deste PC.

## Telas que ficaram de fora, e por quê
Levantamento de todo o `dist/` em 22/12/2026. Além das que a frente 1 já listou no relatório dela:

| Tela | Por quê |
| ---- | ------- |
| **Agenda** (`dist/agenda/`, 443 KB, a maior do site) | Não tem PR aberto mexendo nela; o #364 já entrou na `main`. Mas é grande demais para uma entrega e é usada por todas as telas (aviso "Hoje nesta tela", tarefas, rotina do setor). Precisa de um plano em partes, como o Patrimônio teve (6 partes). Os dados dela já moram no servidor: falta só a tela. **É a próxima entrega recomendada**, numa sessão própria. |
| ~~Configurações › Design System (`acessos/design-system.js`)~~ em TypeScript desde 23/12/2026 em `servidor/telas-site/src/base/design-system` (`topicos.ts`) | As amostras vivas são feitas com as peças do site antigo (`CicluzComprasUI`), para nunca ficarem diferentes do que as telas antigas usam. O Rodrigo atualiza essas amostras junto com cada mudança de CSS do site. Em React, as amostras deixariam de mostrar o site antigo. Migra quando as telas que ele documenta forem React. |
| Modelos de Tela (~~`acessos/ds-modelos.js`~~, em TypeScript desde 23/12/2026 em `servidor/telas-site/src/base/design-system`/`modelos`) e Ver como celular (`celular.html`) | Estão no PR aberto do Rodrigo (#359). |
| ~~Conferência do Design System (`acessos/ds-conferencia.js`)~~ em TypeScript desde 23/12/2026 em `servidor/telas-site/src/base/design-system`/`conferencia` | É a rotina que abre as telas antigas e mede se seguem as regras: uma ferramenta do site antigo, que sai junto com ele. |
| Biblioteca de Ícones (`icon-library-manager.js`) | Não é uma tela: é uma janela dentro dos formulários antigos (cargos, contas, uniformes do DP). Vai junto com esses formulários. |
| Lançamentos DES/MER/RET (`lancamentos/`) e os Grupos de cada menu (`cicluz-financial-hierarchy-v1`) | Divididos com o Marco: alinhar antes (P-73, n.º 2, e o `docs/PLANO_MIGRACAO_REACT_ZE.md`). |
| Avaliações, Entrevistas, Prestadores, Contrato de Trabalho e o resto da Gestão de Pessoas | Área do Marco (DP), com PRs dele abertos (#376, #385). |

## Perguntas novas para o Rodrigo
Nenhuma. As duas entregas não tocam regra de negócio nem dado guardado: são páginas de leitura e um protótipo que não salva nada.

## Para publicar (só com a autorização do Rodrigo)
1. Primeiro a frente 1, na ordem do relatório dela: #370 … #384. O #380 e o #382 precisam ficar verdes antes.
2. Depois o **#386** (entrega 24) e, em seguida, o **#387** (entrega 25). O #387 está em cima do #386: quando o #386 entrar, a base dele muda sozinha para a `main`.
3. **Conflitos esperados com a frente 1:** pequenos, e todos de linhas acrescentadas no mesmo lugar. Para resolver, mantenha as duas versões:
   - as rotas em `App.tsx` e `telasDoMenu.ts`;
   - o selo do cabeçalho em `Tela.tsx` (a frente 1 pôs o ícone de Configurações; esta, o `selo` opcional);
   - o fim do `tema.css`;
   - a lista `test:telas-api` do `package.json`.
4. Nenhuma migration nesta frente. O Redeploy no Coolify publica as telas novas (`/novo/`) junto com o site.
5. Conferir no ambiente de teste antes de produção.
