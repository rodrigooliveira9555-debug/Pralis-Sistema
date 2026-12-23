# Telas do site em React (ilha React) — `@cicluz/telas-site`

Telas do DP escritas em React + TypeScript que rodam **dentro do site** (`dist/index.html`), no mesmo lugar das telas em JavaScript:
mesma moldura (cabeçalho, migalha, menu, atalhos, barra de baixo), **mesmas classes CSS do site**, mesmo tema Luz/Sombra. O operador não
vê diferença; muda só o código por trás. Decisão registrada em `PROJECT_BRAIN/04_DADOS_E_CODIGO.md` ("Telas do DP em React dentro do site").

Não confundir com `servidor/telas` (`/novo/…`, do Zé): aquelas são páginas React **próprias**, com moldura e `tema.css` delas. Aqui não há
tema nem moldura própria — a tela é uma ilha dentro da view do site.

## Como funciona

- `src/main.tsx` monta cada tela e publica a função global que o menu do site chama (ex.: `window.showAdmission`).
- `src/site/vista.ts` cria a view (`section.view` > `.panel` > cabeçalho com a migalha + `.content`) do mesmo jeito que as telas em JS, e o
  React desenha dentro do `.content` (`src/montar.tsx`).
- `src/site/globais.ts` é a **fronteira** com o JavaScript antigo: só o que está tipado ali pode ser usado (`CicluzPeople`, `menuCrumb`,
  `addShortcuts`…). `menuCrumb`, `menuBack` e os outros nomes do menu vêm de `src/base/navegacao.ts` (em `window`).
- `src/api/` fala com `/api/dp/...`; regras e tipos vêm de `@cicluz/shared` (mesma fonte do servidor, sem cópia).
- Build: Vite em modo biblioteca (IIFE) → **`dist/dp/react/telas-dp.js`, commitado** (o site é estático). O `?v=` da tag é recalculado por
  `scripts/atualizar-versoes.cjs`.

## Convivência com os ajudantes do site (leia antes de mexer)

O site altera o DOM depois que a tela desenha (MutationObserver). O React não pode brigar com isso:

| Ajudante do site | O que faz | Regra no React |
| --- | --- | --- |
| `people-header-pilot.js` | envolve tabelas em `.shell-table-scroll` | o React já desenha o `.shell-table-scroll` (componente `Tabela`) |
| `prepareDialog` | move o `h2` e o `form` do `<dialog>` para painel/cabeçalho/conteúdo e põe a barra de baixo | filhos do `<dialog>` e dos `<label>` são fixos: nunca removidos nem usados como referência de inserção (use `hidden`) |
| `revisao-de-layout.ts` | envolve o campo de busca em `.local-search-control`; alterna `single-field-block` | o mesmo: nó fixo, só `hidden` |
| `botoes-padrao.ts` | põe svg e `acao-com-circulo` nos `.btn`; estilo nos selects | botões de texto com `key` pelo texto (trocar o texto = trocar o nó) |
| `validacao-de-campos.ts` | grava `data-exemplo-visto` | `input`/`textarea` **não controlados** (valor pela ref); controlados gravariam o atributo `value` |
| `campos-de-data.ts` | reescreve todo `input[type=date]` | não use `type=date`: use `CampoData` (texto DD/MM/AAAA, como as telas atuais) |
| `people-header-pilot.js` (`agruparFormularios`) | no formulário com `h3.uniforms-heading`, move os campos para `.grupo-quadro` | filhos diretos do `<form>` fixos; só o conteúdo de dentro de cada um muda |
| nós prontos do site (`P.stepper`, a lista de Horário / Escala do organograma) | o site desenha o nó inteiro | `useNosDoSite` (`src/componentes/NoDoSite.ts`) põe o nó ao lado de um nó React depois de desenhar e o tira ao desmontar; quem usa remonta pela `key` |
| `CicluzUniformUI.openEditor` | leva o `<form>` da página para um `<dialog>` na view e o devolve ao fechar | o `<form>` é uma **raiz React própria** (`createRoot(form)`), com o estado num `criarLoja` (`src/site/loja.ts`) compartilhado com a raiz da tela; o `submit` vai em `form.onsubmit` (o form é o contêiner, o React não o vê) |

Selects podem ser controlados (o React só mexe em `.selected`). A ordem das props segue a ordem dos atributos do site.

## Comandos (na pasta `servidor/`)

```
npm run gerar:telas-dp                            # gera dist/dp/react/telas-dp.js (rode depois de mudar a fonte)
node scripts/gerar-telas-dp.mjs --conferir        # falha se o bundle commitado divergir da fonte (também é teste: tests/unidade/dp-telas-site.test.ts)
npm run check --workspace @cicluz/telas-site      # tsc
npm run test --workspace @cicluz/telas-site       # regras de tela (src/**/*.test.ts)
npm run formatar --workspace @cicluz/telas-site   # prettier
```

Depois de gerar, rode `node scripts/atualizar-versoes.cjs` na raiz para atualizar o `?v=` no `dist/index.html`.

## Migrar uma tela do site para cá

1. Tire os prints da tela atual **antes** (na main): `node tests/dp-react-prints.mjs <pasta-antes>` (acrescente os estados da tela lá).
2. Escreva a tela em `src/telas/<tela>/` (componentes até ~400 linhas; regra pura em `regras.ts` com teste).
3. Registre em `src/main.tsx`, gere o bundle, troque a tag `<script>` no `dist/index.html` e **apague o `.js` antigo** (nada de dois caminhos).
4. Rode os testes de tela da raiz (`tests/*-telas.mjs`) e os prints **depois**:
   `node tests/dp-react-prints.mjs <pasta-depois>` e `node tests/dp-react-prints.mjs --comparar <antes> <depois> <saida>`.
   Exigido: HTML da tela idêntico (atributos comparados em ordem alfabética) e zero pixel com diferença visível em 1440/1024/768/390, Luz e
   Sombra. A página `<saida>/index.html` mostra os pares lado a lado.

## Ajuda das telas (o "?")

`src/ajuda/`: o "?" no cabeçalho de toda tela com texto em `src/ajuda/telas/<id>.ts` (React e antigas). Mudou a tela, atualize o
arquivo dela; tela nova, arquivo novo (o registro junta sozinho). Regra completa: `DESIGN_SYSTEM.md`, "Ajuda das telas".

## Telas migradas

- DES - Admissão / Contratação (`showAdmission`) e DES - Demissão / Desligamento (`showDismissal`), sobre o checklist comum
  (`src/telas/checklist/`). Saíram `dist/admission.js`, `dist/dismissal.js` e `dist/dp/checklist-tela.js`.
- DES - Período de Teste (`showTrial`), em `src/telas/periodo/`: corpo e formulário em duas raízes com o mesmo controle
  (`controle.ts`). Saiu `dist/trial.js`.
- DES - Cadastro Colaborador (`showCollaborators`), em `src/telas/colaboradores/`: abas, acompanhamento da admissão e ficha
  individual (a ficha é um retrato do momento em que abriu: `memo` + `key`). Saiu `dist/collaborators.js`.
- DES - Quadro de Lotação (`showQuadroLotacao`), em `src/telas/lotacao/`, na moldura de `CicluzComprasUI.criarTela` (criada na
  primeira abertura); regra importada de `@cicluz/shared/dp/lotacao.ts`. Saíram `dist/dp/quadro-lotacao.js` e a cópia
  `dist/dp/lotacao-regras.js`.
- DES - Mapa da Loja (`showMapaLoja`, tela nova do bloco 11, PROVISÓRIA), em `src/telas/mapa/`, na mesma moldura; regras de
  `@cicluz/shared/dp/mapa-loja.ts`. A presença é simulada no servidor até o ponto (bloco 10).
- DES - Emissão da Guia (`showExams`), DES - Resultado de Exames (`showExamsResult`) e o relatório (`showExamsReport`), em `src/telas/exames/`,
  e DES - Tipos de Exame (`showExamTypes`, com a aba Por cargo), em `src/telas/tipos-exame/`; continuam publicados `CicluzExams` (link do
  Cadastro Completo) e `CicluzExamesCargo` (sugestão e antecedência, lidas pela guia e pelo relatório). Saíram `dist/exams.js`,
  `dist/exam-report.js`, `dist/dp/exames-cargo.js` e, em 22/12/2026, `dist/exam-aso.js` (o ASO: `aso.ts`, `andamento.ts`, `JanelasAso.tsx`).
- DES - Prestadores de Serviços (`showPrestadores`), em `src/telas/prestadores/`; publica `CicluzProviders` (`list`, `byId`, `resolve`).
  Saiu `dist/prestadores.js`.
- Avaliações (`showAvaliacoes`, quadro Agenda) e a tela reservada de Entrevistas (`showEntrevistas`), em `src/telas/avaliacoes/`. **Grava no
  aparelho** (`cicluz-avaliacoes-v1`, `dados.ts`) e publica `window.CicluzAvaliacoes` (`evaluationsOf`, lida pela Ficha do colaborador, e
  `relatedToOccurrence`, pelas Ocorrências). Saiu `dist/avaliacoes.js`. Provas: `tests/avaliacoes-telas.mjs`.
- DES - Contrato de Trabalho (`showContracts`), em `src/telas/contrato-trabalho/`, e DES - Referências de Pagamento (`showPaymentRefs`), em
  `src/telas/referencias/`. **Gravam no aparelho** (`cicluz-contratos-v1`, com os modelos e as versões, e `cicluz-referencias-pagamento-v1`)
  por `site/documento.ts`; os prazos da experiência vão ao servidor. Publicam `CicluzContracts` (`showVersion`, `versionsOf`,
  `experienceOf`) e `CicluzPaymentRefs`. Saíram `dist/contracts.js` e `dist/payment-refs.js`.
- DES - Ficha de Cargos (`showJobProfiles`), em `src/telas/fichas/`: quadro por área, ficha do cargo, Matriz de Exigências e
  Ranking, e `window.CicluzJobCards` (lido por Escalas, Contratos, Horas extras, Avaliações e Caixa). As janelas usam a janela padrão
  do site (`CicluzComprasUI.dialogo`) com o corpo em React (`componentes/JanelaDoSite.tsx`). Saiu `dist/job-profiles.js`. A ficha pode
  ser do cargo inteiro ou de uma vaga (posto): `vaga.ts`, `FichaDaVaga.tsx`, `JanelasDaVaga.tsx`; `CicluzJobCards.daVaga` e `abrirVaga`. Na vaga, `RotinaDaVaga.tsx`,
  `ExamesDaVaga.tsx` e `UniformeDaVaga.tsx` (0071) falam com o servidor por `api/vaga.ts`.
- DES - Área / Setor (`showConfig('area', …)`), em `src/telas/area/`: árvore de quatro níveis, busca, A a Z, arrastar e setas,
  Expandir/Recolher todos, excluir com transferência e histórico. A árvore, a janela de cadastro do lugar e as funções que Compras,
  Organograma, Uniformes e Lotação usam continuam em `dist/location-tree.js` (`CicluzLocationTree`, agora com `arvore()`,
  `transferencias()`, `gravar()` e `restaurar()` para a tela). Saiu de lá só o código da tela (`showLocationTree`).
- DES - Cargos C/Salários (`showJobs`), em `src/telas/cargos/`: a lista (busca, categoria, colunas recolhíveis, desativar e reativar
  com a confirmação) e o cadastro do cargo (`#job-edit`). Os dados (`jobsCurrent`, `customJobs`, `jobOverrides`, `jobIcons`) continuam
  no script do `dist/index.html`, lidos por outras telas. DES - Atualização Salários (`showSalaryUpdate`) fica em `src/telas/reajuste/`. Saiu de lá o `showJobs`/`renderJobs` e a camada `#job-confirm`.
- Horários e Escalas (`showJornada`), em `src/telas/horarios/`: DES - Horário / Escala (`shifts`), DES - Lançamento de Horário / Escala
  (`links`) e DES - Escala Individual (`calendar`), mais a seção "Horário e escala" da ficha do colaborador (`SecaoHorario.tsx`). **Grava no
  aparelho** (`cicluz-jornadas-v1` e `cicluz-horarios-v1`, mesmo JSON, em `dados.ts`) e publica `window.CicluzJornada` (`ponte.ts`; lida por
  base/agenda/feriados.ts, base/agenda/rotina.ts, telas/avaliacoes, telas/contrato-trabalho e a Ficha de Cargos). A **lista** de DES - Horário / Escala
  é o `CartaoHorarios.tsx` do Organograma. Saiu `dist/schedules.js`. Provas: `tests/horarios-lancamento-telas.mjs`.
- DES - Organograma Multifuncional (`CicluzOrganogramaMultifuncional.abrir`), em `src/telas/organograma/`: o mapa (`Mapa.tsx`, `posicoes.ts`,
  `arrastar.ts`), a visão Barra, os vínculos de cargo, pessoa, patrimônio e produto, e a janela e a lista do Horário / Escala. Não tem cadastro
  próprio: grava em Área / Setor, Colaboradores, Patrimônios, Produtos e Horários; no aparelho ficam só as preferências do desenho. Saiu
  `dist/compras/organograma-multifuncional.js`. Provas: `tests/organograma-telas.mjs`, `organograma-vagas-telas.mjs`, `horario-escala-telas.mjs`.
- VND - API Vendas Comandas TNP / Sistema Compilart (`CicluzComandasCreare`, Entradas › API, fora do DP), em
  `src/telas/comandas-creare/`, na moldura de `CicluzComprasUI.criarTela` com as classes de Vendas dos PDVs; só lê
  `/api/comandas-creare*` (`api.ts`), popup pelo `CicluzVendasPdvPopup`, dia pelo `U.campoData`. Saiu `dist/comandas-creare/`.
- VND - API Vendas Geral TNP / Sistema Criare (`CicluzVendasPdv`, Entradas › API, fora do DP), em `src/telas/vendas-pdv/`, na moldura de
  `CicluzComprasUI.criarTela`; só lê `/api/vendas-pdv*` (`api.ts`), data e hora pelos campos do site. Publica também as pontes que as telas em
  JavaScript usam: `window.CicluzVendasPdvPopup` (`Popup.tsx`) e `window.CicluzVendasPdvDados` (`dados.ts`, lido por groups.js). Saíram
  `dist/vendas-pdv/{dados,filtros,popup,tela}.js`; o `vendas-pdv.css` fica.
- VND - API Cartões TNP / HORA / LI (`CicluzCartaoApi`, Entradas › API, fora do DP), em `src/telas/cartao-api/`, uma tela por negócio na moldura
  de `CicluzComprasUI.criarTela` com as classes de Vendas dos PDVs; só lê `/api/cartoes*` (`lerDaApi`), datas pelo `U.campoData`, detalhe no
  popup das Vendas dos PDVs. Reaproveita as peças de `src/telas/vendas-pdv/` (seção, vazio, nota, número, linha de campo, blocos do detalhe).
  Saíram `dist/cartao-api/{dados,filtros,paineis,detalhe,tela}.js`; o `cartao-api.css` fica.
- CNT - API Open Finance TNP / HORA / LI (`CicluzExtratoTnp`, Transferências › API, fora do DP; Caixa/Vendas, 22/12/2026), em
  `src/telas/extrato-tnp/`: uma tela por empresa na moldura de `CicluzComprasUI.criarTela`; só lê `/api/extrato-tnp*` (`lerDaApi`), datas pelo
  `U.campoData`, detalhe no popup das Vendas dos PDVs. Regras portadas iguais em `regras.ts` (com `regras.test.ts`, que inclui o antigo
  `tests/extrato-tnp-dados.cjs`). Saíram `dist/extrato-tnp/{dados,filtros,paineis,detalhe,tela}.js`; o `extrato-tnp.css` fica. Prova:
  `tests/extrato-tnp-telas.mjs` (o mesmo teste passa na antiga e na nova; o HTML de 13 dos 14 estados saiu igual).
- VND - Horário de Funcionamento (`CicluzHorarioFuncionamento`, Entradas › Cadastros Geral, fora do DP), em `src/telas/horario-funcionamento/`,
  na moldura de `CicluzComprasUI.criarTela`, com a janela padrão (`U.dialogo`) de corpo em React e a hora pelo `U.campoHora`. **Grava no
  aparelho** (`cicluz-horarios-funcionamento-v2`, mesmo JSON, mesma conversão da v1, em `dados.ts`) e publica a ponte com a mesma interface ao
  carregar o bundle (`ponte.ts`; lida por groups.js, caixa/dados.js, compras/modulo.js, compras/horarios-dos-caixas.js e Vendas dos PDVs).
  Saiu `dist/compras/horario-funcionamento.js`.
- VND - Clientes (`CicluzComprasClientes`, Entradas › Vendas › Cadastros Geral, fora do DP), em `src/telas/clientes/`: a lista (`Lista.tsx`) na
  moldura de `CicluzComprasUI.criarTela` e o Novo/Editar cliente (`Cadastro.tsx`, anel de etapas do `CicluzStepper`) na janela padrão
  (`U.dialogo`), com as classes e o CSS de `dist/compras/compras.css`. Com login lê e grava em `/api/clientes` pela ponte `servidor.ts` (nada
  de cliente fica no aparelho; dados pessoais só com `clientes_dados_pessoais`, senão "Oculto"); sem login, no documento `cicluz-compras-v1`.
  Regras de `@cicluz/shared/clientes-regras.ts` (sem Zod, para não pesar o pacote). Os nós prontos do site (aniversário, UF, bloco do
  responsável, etapa Contrato) são criados uma vez e só mudam de lugar (`Caixa`). Saíram `dist/compras/clientes.js` e as regras de cliente
  do `dist/compras/dominio.js`. Provas: `tests/clientes-prints.mjs`, `tests/clientes-cadastro-navegador.mjs`.
- Motor dos cadastros, parte 1 (P-92 item 1, Entradas › Cadastros Geral e os Cadastros Geral de DES, MER e RET), em `src/telas/grupos/`: a carga
  da hierarquia financeira com as importações de uma vez só (`dados.ts`, `regras.ts`, `semente.json`) e as pontes `window.financialGroups`,
  `window.groupConfig` e `window.CicluzGruposVendas` (`index.ts`, montado primeiro). Regras idênticas às antigas, com teste contra as saídas do
  código antigo. **Parte 2 (12/12/2026): as telas dos grupos também** (`tela.tsx`, `Lista`, `Cadastro`, `Identificador`, `VendasDoSubgrupo`, `Taxas`, `Operadora`, `Custos`); saíram `dist/groups.js` e `dist/financeiro/operadoras-etapas.js`.
