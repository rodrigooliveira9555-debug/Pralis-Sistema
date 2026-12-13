# Relatório da noite de 13/12/2026 — Design System em todas as telas

Para o Rodrigo ler de manhã. Ramo: `claude/design-system-todas-as-telas-416589`. Nada foi publicado e nada foi para a `main`.

**PR (abrir quando quiser):** https://github.com/rodrigooliveira9555-debug/Pralis-Sistema/compare/main...claude/design-system-todas-as-telas-416589

> O ramo nasceu do commit `4ac4b991`, o mesmo de `feat/cliente-rotulo-no-campo-20261210`, que **ainda não está na `main`**. Por isso o
> PR também mostra os commits daquele ramo. Os desta noite são os 8 últimos: `4be96826`, `cb7bfef7`, `8fce8135`, `fdf60fc2`,
> `5a0f62b8`, `43218997`, `12e4d258` e `2defd1f2`, mais o commit deste relatório.

## 1. O que foi feito, em português simples

1. **As três telas que você aprovou viraram a regra do sistema.** O menu Cadastros Geral, a lista VND - Clientes e o Novo cliente
   foram medidos no navegador e as medidas estão no topo do `DESIGN_SYSTEM.md`, em "Referências definitivas (Rodrigo, 13/12/2026)".
   As fotos estão em `PROJECT_BRAIN/fotos-design-system-2026-12-13/` (`ref-menu`, `ref-lista` e `ref-novo`, em 320, 390 e 1024, claro
   e escuro).
2. **O padrão passou a ser ligado num lugar só.** Toda tela que usa o cabeçalho com cartão (`U.topoDoCartao`, em
   `dist/compras/ui.js`) entra no padrão sozinha, e todo submenu do menu principal também (`dist/groups.js`). Nenhuma tela liga o padrão
   à mão: a linha que fazia isso no VND - Clientes foi apagada.
3. **Telas que passaram ao padrão** (cabeçalho de 60, cartão de botões colado no cabeçalho, explicação no "!", lista em quadro de
   canto 30 com linhas de 60):
   - **Grupo 1, telas que já usavam as peças:**
     - todos os submenus do menu principal;
     - Entradas › Cadastros Geral: Grupos de Vendas, Tipos de Venda, Bandeiras, Operadoras (agora com o anel), Computadores e Horário
       de Funcionamento;
     - CNT/DES/MER/RET - Grupos;
     - Compras: Agenda de Pedidos, Pedido de Compra, Cotação, Pedidos a Receber, Unidades de Medida, Grupo Mercadorias, Contagem de
       Estoque e Contratos Fornecedores;
     - Configurações › Dados da Empresa (agora com o anel);
     - as janelas de cadastro dessas telas.
   - **Grupo 2, Produção:** Agenda de Produção, Pedidos de Produção, Mapa de Produção e Abastecimento.
   - **Grupo 3, Configurações:** Horários Empresa, Feriados e Salário Mínimo Vigente.
   - **Grupo 4:** o relatório MER - Produção.
4. **Correções que apareceram no caminho:**
   - **Pílulas e rodapé:** a pílula com nome longo (ex.: "Novo Agendamento") alarga em vez de passar por cima do círculo; o "Novo
     Cliente" continua com 144. Os botões do rodapé dentro do quadro (Pedido urgente: "Adicionar item", "Preencher com o que está no
     mínimo") alargam com o nome, e o Cancelar e o Avançar continuam com 126.
   - **Linhas e listas:** as linhas das listas perderam o fio colorido de 4, e as listas de grupos passaram de 52 para 60.
   - **Cabeçalho:** o título longo não quebra mais em duas linhas (termina em "…").
   - **Um Fixo só:** no cadastro com etapas (ex.: Operadora) aparecia um segundo "Fixo".
   - **Caixa:** as janelas "linha por linha" (Caixa e outras) não entram mais no padrão por engano.

## 2. O que NÃO foi revisado, e por quê

| Telas | Por quê |
| ----- | ------- |
| VND - Clientes | Já é a referência. |
| MER/DES - Fornecedores e Caixa | Outra sessão está levando essas telas para React. Nenhum arquivo delas foi tocado. Os Fornecedores pegaram o cabeçalho novo sozinhos, pela peça comum. |
| Telas React (`/novo/…`: Produtos, Fichas, Ingredientes, Patrimônios, Estoques…) e `servidor/telas-site` | Fora do escopo; não foram tocadas. |
| Janelas "linha por linha" (Caixa, Feriados, Horários Empresa, Perfis, Salário mínimo, Nova Transferência) | Têm padrão próprio documentado. Você decide se passam ao formulário do Novo cliente (P-93, item 2). |
| API (cartões Stone, comandas, Conplus, extrato TNP, vendas PDV), MER - Catálogo e Preço-Base, Agenda | São painéis de números, tabelas com abas ou calendário, e as três referências não têm esse tipo de tela. Não inventei desenho (P-93, item 3). |
| Telas antigas do DP (exames, uniformes, ocorrências e as outras) | Não usam as peças comuns. Ligar o padrão nelas quebra a moldura, e eu testei e desfiz. Só reescrevendo ou na ida para React (P-93, item 7). |
| MER - Pedidos a Receber em 320 | Tem rolagem para o lado, e já tinha na versão antiga. |
| Pessoas com Acesso, Senhas, Acesso por Tela, Perfis, Leitura por IA, Dados no Servidor, Design System | Não houve tempo nesta noite. Usam as peças, então são as próximas candidatas. |

## 3. Testes

Tudo rodado no fim da noite, só em portas de teste. As portas 8011 e 8012 não foram usadas.

| Bateria | Resultado |
| ------- | --------- |
| `npm test` (regras, sem navegador) | passou; a documentação deu 688 verificações |
| `npm run test:telas` | passou inteira: menu rápido 63, ajuda, Compras 323, regras de Compras 52, entrada 9, Produção 231, ponto, horário da escala, vagas do organograma e documento de horários |
| `compras-telas` e `producao-telas` depois de cada grupo | passaram todas as vezes (323 e 231) |
| `npm run test:telas-api`, parte das telas de `dist/` (Agenda e DP) | 24 de 27 passaram. Os outros 3 falharam por coisas desta máquina, não por esta entrega (lista abaixo) |
| `npm run test:telas-api`, parte das telas React (`/novo/…`) | **não rodou**: as telas React não estão compiladas neste worktree nem na pasta principal. Esta entrega não mexe nelas |

Os 3 testes da API que falharam:
- **`dp-pessoas-rico-telas`:** grava fotos em `D:\DevCaches\tmp`, e não há disco D: nesta máquina. Com outra pasta
  (`PRINTS_DP_RICO`), deu "Tudo certo".
- **`avaliacao-setor-telas`:** todas as verificações passaram. Só a foto final falha, pelo mesmo caminho fixo em D:.
- **`agenda-telas`:** abre MER - Parâmetros de Custo, que é tela React (`/novo/parametros-custo`) e não está compilada aqui.

Também:
- `ponto-telas` ("POST do AFD com o texto lido em ISO-8859-1") falhou 3 vezes seguidas no começo da noite e depois passou. Aconteceu
  igual na versão antiga, então é um teste instável e não uma regressão.
- Para rodar, o worktree recebeu atalhos para as dependências da pasta principal: `node_modules` e `servidor/*/node_modules`. Eles
  ficam fora do git.

## 4. Decisões que dependem de você (estão no doc 11, P-93)

1. **Cor da letra do cabeçalho.** O branco sobre amarelo (VND) e sobre verde (MER) fica abaixo do contraste mínimo de leitura (AA).
   É o que a referência mostra, por isso não mudei.
2. **Janelas "linha por linha":** ficam como estão ou viram o formulário do Novo cliente?
3. **Painéis, tabelas com abas e a Agenda:** precisam de uma referência própria.
4. **Campos de data e caixa de marcar dentro do cartão** (Mapa e relatório da Produção): continuam no desenho antigo.
5. **Listas de grupos:** a alça de arrastar e a setinha vêm antes do ícone, o nome fica quase colado no ícone e os subgrupos têm 40.
6. **Botões com o círculo à direita** ("Adicionar faixa", "Remover") e o filtro "Fornecedor" encostado no fio em Pedidos a Receber.
   Já eram assim antes; conferi com fotos da versão antiga.
7. **Renomear a classe `padrao-piloto`**, que deixou de ser piloto.

## 5. O que NÃO foi verificado

- **Aparelhos de verdade:** Safari, iPad, iPhone e o teclado virtual. Tudo foi visto no Chromium do Playwright, em 320, 390 e 1024.
- **Seus dados reais:** só foram usados dados fictícios de teste ("Cliente Teste PJ", "Padaria Exemplo"…). As portas 8011 e 8012 não
  foram tocadas.
- **Movimento e interação:** foco, passar o mouse, busca, rolar a lista e voltar de uma tela não foram conferidos foto a foto. Só os
  testes automáticos passam por eles.
- **Bancadas HTML:** `tests/header-layout.html`, `tests/registration-review.html` e `tests/people-toolbar-preview.html` não foram
  abertas, mesmo com a entrega mexendo em peças comuns (`ui.js`, `groups.js`, `unified-layout.css`).
- **Dados salvos:** nenhuma chave e nenhum formato do `localStorage` mudou.

## 6. Mudança em teste

- `tests/producao-telas.mjs`: a verificação dos títulos do Mapa de Produção passou a ler `.compras-secao:not(.secao-faixa)`. O Mapa
  ganhou o cartão de cima, que também tem título, e o teste antigo lia esse título por engano. O que o teste confere continua igual.

## 7. Dívidas anotadas

- `dist/unified-layout.css` (linhas 63 e 99) tem `!important` antigo que agora lê a variável `--linha-lista`. Não há `!important`
  novo, mas as regras antigas ainda estão lá.
- O cartão de etapas "barrinhas" (`createCartao` em `dist/stepper.js`) está marcado como superado e só o fornecedor o usa. Apagar
  quando o fornecedor for para React.

## 8. Revisores do time

- **cicluz-design (depois): AMARELO.** Nenhuma regra superada voltou e não entrou `!important` novo. O que ele achou e já foi
  corrigido nesta noite:
  - o quadro que vem depois do cartão ficava a 12, e agora fica a 36;
  - o botão longo do rodapé em 320 agora quebra em duas linhas;
  - o "Fixo" repetido no cadastro com etapas sumiu;
  - as telas que ninguém tinha visto foram fotografadas: Pedidos, Mapa e Abastecimento da Produção, Dados da Empresa com o anel,
    Pedido de Compra, Pedidos a Receber e Agenda de Pedidos, em 320, 390 e 1024, claro e escuro. As fotos estão em
    `PROJECT_BRAIN/fotos-design-system-2026-12-13/telas-revisadas/`, junto com Configurações e MER - Produção.

  Ficou anotado (DT-18): as medidas da referência ainda não viraram variável em `ui-foundation.css`.
- **cicluz-estrutura: AMARELO.** Nenhuma regra dura foi quebrada: não há `!important` novo, `<style>` novo nem observer de estilo, e o
  padrão é ligado só pela peça comum. Corrigido nesta noite: a documentação do Design System dentro do app ensinava o cartão de etapas
  antigo e agora ensina o anel. O resto foi anotado como dívida no doc 09 (DT-17, DT-18 e DT-19):
  - travas antigas controladas por variável;
  - três portas de entrada para o mesmo padrão;
  - regras repetidas;
  - `ui.js` grande;
  - as barrinhas vivas só pelo fornecedor.
- **Achado novo, que já era assim antes:** o MER - Pedidos a Receber em 320 tem rolagem para o lado. Conferi na versão antiga e
  estava igual. Fica para a próxima rodada, porque a causa não é deste trabalho.
- **cicluz-qa (fechamento): AMARELO**, por falhas do relatório e não do código. Ele conferiu:
  - nenhum `!important`, `<style>` ou observer novo;
  - nenhuma mudança no `localStorage`;
  - nenhum dado real nas fotos;
  - `npm test` passando.

  O que ele pediu e já foi corrigido neste relatório:
  - as fotos de referência no escuro em 320 e 1024 foram guardadas;
  - as telas revisadas foram copiadas para `telas-revisadas/`;
  - entrou a seção do que não foi verificado;
  - a mudança no teste da Produção foi declarada.
