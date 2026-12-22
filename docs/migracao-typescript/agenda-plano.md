# Agenda em React: o plano em partes (22/12/2026)

A Agenda é a maior tela do site: são 14 arquivos em `dist/agenda/`, uns 450 KB. Ela também é usada por todas as outras telas: o aviso "Hoje
nesta tela", o ícone roxo de agendar, os alertas e as tarefas que nascem dos pedidos. Por isso vai em partes, como o Patrimônio e a Produção.
Cada parte é um ramo e um PR, com testes. Cada parte só é publicada com a autorização do Rodrigo.

**O que já está pronto e não muda:**
- os dados da Agenda já moram no servidor (`/api/agenda…`, tabelas `agenda_*`);
- as regras já são TypeScript (`servidor/shared/src/agenda/regras.ts`, `contratos.ts`), e o site usa a cópia gerada `dist/agenda/regras.js`.

Falta só a tela.

## As partes
| Parte | O que | Arquivos antigos | Depende de |
| ----- | ----- | ---------------- | ---------- |
| **1 (feita)** | Aba **Desempenho** | parte de `rotina.js` | nada: só lê o servidor |
| **2 (feita)** | **Transferência** (levar a Agenda antiga para o servidor, uma vez, pelo administrador) | `transferencia.js` | nada: só o servidor |
| 3 | **Configurações da Agenda** | parte de `rotina.js` | **P-108** |
| 4 | **Listas e a janela do compromisso** (o centro da Agenda: as outras abas abrem a mesma janela) | `telas.js`, `mapa.js` (lugar no mapa) | **P-108** (o campo "Tela" lê o menu do site) |
| 5 | **Calendário** e **Kanban** | `calendario.js`, `kanban.js` | parte 4 |
| 6 | **Mapa mental** | `mapa-mental.js`, `mapa-layout.js` | parte 4 |
| 7 | **Mensagens** (chat do compromisso e do grupo, arquivos) | `conversa.js` | parte 4 |

**Ficam no site antigo enquanto houver tela antiga**, porque servem todas as telas:
- o ícone de agendar, o aviso "Hoje nesta tela", a contagem das ações, o tempo parado e o envio das escalas (`rotina.js`);
- os alertas (`alertas.js`);
- a porta da API (`dados.js`) e as regras de exibição (`dominio.js`).

As telas novas já têm o seu próprio aviso e o ícone (`moldura/AgendaDaTela.tsx`).

## O que trava as partes 3 e 4 (P-108)
Duas coisas que a Agenda usa só existem dentro da página do site antigo:
1. **Os colaboradores do cadastro do DP.** Ficam só no aparelho (`CicluzPeople`, P-11: "o cadastro não vai para o servidor"). A Agenda mostra
   o nome do colaborador ligado a cada conta.
2. **O menu do site** (`sections`, `menuCardsOf` e `menuColor` do `index.html`). Daqui saem:
   - a lista "Telas com o ícone de agendar", nas Configurações;
   - o campo "Tela" do compromisso, na janela.

A sessão do DP/Acessos (#399) teve o mesmo problema. Ela pôs Pessoas com Acesso e Acesso por Tela **dentro do site**
(`servidor/telas-site`), e não no `/novo/`. Mas o `telas-site` é a área do Rodrigo (Vendas, Caixa e Clientes). Fazer o mesmo com a Agenda é
uma decisão de transição, e a regra 3.5 e a seção 7 do `CLAUDE.md` mandam perguntar antes. Por isso as partes 3 e 4 esperam a P-108.

## Parte 1, feita: a aba Desempenho
- **Tela:** `/novo/agenda-desempenho` (`servidor/telas/src/paginas/AgendaDesempenho.tsx`). A aba Desempenho da Agenda abre a tela, e o
  Voltar traz de volta à Agenda.
- **As contas:** em `servidor/shared/src/agenda/desempenho.ts` (atalhos do período, % no prazo, textos), testadas em
  `servidor/tests/unidade/agenda-desempenho.test.ts`. Os números continuam vindo do servidor (`GET /api/agenda/desempenho`). Quem vê o
  quê é o servidor que decide: o administrador vê todos, os outros veem o seu.
- **Saiu:** o desenho do Desempenho em `dist/agenda/rotina.js` e o CSS `.agenda-desempenho-*` em `dist/agenda/agenda.css`.
- **Testes:**
  - `tests/agenda-desempenho-navegador.mjs`: 20 verificações;
  - `tests/agenda-telas.mjs`: o trecho do Desempenho agora passa pela aba e confere o cartão na tela nova.
- **Diferença pequena:** com uma das datas vazia, a tela agora diz "Informe as duas datas do período.". Antes, só não pedia nada ao servidor.

## Parte 2, feita: levar a Agenda para o servidor
- **Tela:** `/novo/agenda-transferencia` (`servidor/telas/src/paginas/AgendaTransferencia.tsx`), com os mesmos textos da tela antiga.
  - Antes da transferência, a Agenda mostra ao administrador o botão "Levar a Agenda para o servidor", que abre a tela nova.
  - Quem não é administrador continua vendo o aviso de espera, na Agenda e na tela nova.
  - A confirmação fica na própria página, como nas outras telas React. Depois de levar, o botão "Abrir a Agenda" volta para a Agenda.
- **O formato da prévia** virou um tipo do `shared` (`PreviaTransferenciaAgenda` em `servidor/shared/src/agenda/contratos.ts`), usado pelo
  servidor (`transferencia.service.ts › previa`) e pela tela.
- **Saiu:** `dist/agenda/transferencia.js`, o `previaTransferencia` e o `transferir` de `dist/agenda/dados.js` e o CSS
  `.agenda-transferencia-*` de `dist/agenda/agenda.css`.
- **Não mudou:** o servidor continua lendo o próprio documento, conferindo a soma e não apagando nada. A cópia antiga que estiver num aparelho
  continua indo uma vez para o servidor, sozinha (`dados.js`).
- **Testes:** o trecho 0 de `tests/agenda-telas.mjs` agora passa pela tela nova, e o fim do teste mede a tela em 320, 390 e 1024, no claro e
  no escuro. `tests/produto-react-navegador.mjs` leva a Agenda direto pela API.
