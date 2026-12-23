# Agenda em React: plano em partes (22/12/2026)

> **Situação em 22/12/2026: as sete partes estão prontas** (`/novo/agenda` e `/novo/agenda-configuracoes`). O menu do site abre as telas
> novas pela porta `dist/agenda/porta.js`, e os arquivos antigos saíram na mesma entrega. Testes: `tests/agenda-react-navegador.mjs`,
> `tests/agenda-react-pessoas-navegador.mjs` e `tests/agenda-no-site-navegador.mjs`.

A Agenda é a maior tela do site antigo (`dist/agenda/`, 443 KB). É um aplicativo inteiro, no formato do Lembretes do iPhone, e todas as
outras telas usam pedaços dela (o aviso "Hoje nesta tela", o ícone de agendar e os alertas).

O servidor dela já existe: `servidor/api/src/agenda/`, com os compromissos, os grupos, a rotina, as mensagens e a transferência, mais as
regras em `servidor/shared/src/agenda/`. Por isso cada parte é **só tela**, sem migration, salvo onde estiver escrito.

Regras de todas as partes:
- as peças do Design System (`servidor/telas/src/ds/`);
- CSS num arquivo próprio (`servidor/telas/src/tema/agenda.css`);
- 320/390/1024, claro e escuro;
- teste de navegador com a API de verdade.

| Parte | O quê | Arquivos do site que saem |
| ----- | ----- | ------------------------- |
| A1 | **Listas:** as listas automáticas (Para hoje, Programados, Todos, Sinalizados, Atrasados, Atribuídos a mim, Concluídos), Minhas listas e a lista escolhida com as linhas (concluir, sinalizar, abrir a tela ligada, linha nova rápida). A porta da API em TypeScript. | ainda nenhum (o editor ainda é o do site) |
| A2 | **Editor do compromisso e da lista:** título, notas, data e hora, repetição, prioridade, lista, etiquetas, sinalizado, subtarefas, a atividade (executor, supervisores, prazo e prova), a avaliação, as pessoas e o excluir; editar a lista (grupo e membros). | `telas.js` (o editor e as listas) |
| A3 | **Calendário** (dia, semana, mês e ano) e **Kanban** (colunas e arrastar). | `calendario.js`, `kanban.js` |
| A4 | **Chat e arquivos** do compromisso e do grupo. | `conversa.js` |
| A5 | **Mapa mental.** | `mapa-mental.js`, `mapa-layout.js` |
| A6 | **Lugar no mapa** (Leaflet) e **alertas** nas telas React. | `mapa.js` (os alertas do site ficam enquanto houver tela antiga) |
| A7 | **Rotina:** Configurações da Agenda e Desempenho. Depois, o menu leva só às telas novas. | o resto de `rotina.js`, `transferencia.js`, `agenda.css` |

**O que continua no site até a última tela antiga sair** (são peças de todas as telas antigas, não da Agenda):
- o ícone roxo de agendar e o aviso "Hoje nesta tela" das telas antigas (`rotina.js`, a parte das telas);
- os alertas (`alertas.js`);
- os dados que os dois usam (`dados.js`, só leitura, concluir, adiar e a fila das tarefas das telas);
- `mapa-layout.js`, gerado de `servidor/shared/src/agenda/mapa-layout.ts`: o organograma multifuncional usa a mesma conta.

As telas React já têm a versão delas em `moldura/AgendaDaTela.tsx`.
