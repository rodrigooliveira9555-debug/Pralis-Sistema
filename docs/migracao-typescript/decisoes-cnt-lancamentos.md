# Transferências e Lançamentos — decisões da migração para TypeScript (22/12/2026)

Área desta sessão: **CNT - Transferências**, os **Lançamentos DES, MER e RET** e os **Grupos de cada menu** (Despesas, Mercadorias,
Retiradas e Contas). O Zé mandou não parar para perguntar: onde faltou regra, segui o que o código e os documentos já mostravam e anotei
aqui, com a pergunta para o Rodrigo quando ela existe. Nada aqui foi escrito no doc 11 nem no topo do `DESIGN_SYSTEM.md`.

## Antes de começar: o trabalho do Marco (P-73)
- PRs abertos do Marco em 22/12: #371, #376, #385 e #388, todos do DP. Nenhum mexe em Lançamentos, Transferências ou Grupos.
- Ramos com "lanc", "grupo", "transf", "financ" ou "hierar" no nome: todos já estão na `main` (nenhum commit fora dela).
- Por isso nada aqui atropela trabalho em andamento. Onde as regras dele e as desta área se encontram, ficaram as duas (D1, D3).

## D1. Grupos de Despesas, Mercadorias e Retiradas: já estão em TypeScript (não refeitos)
- **O que existe:** as telas dos grupos (lista e cadastro de VND, DES, MER, RET, Tipos de Venda, Bandeiras, Operadoras e Computadores) já
  são React + TypeScript desde a P-92 (12/12/2026, Marco), em `servidor/telas-site/src/telas/grupos/`, publicadas no site por
  `dist/dp/react/telas-dp.js`. Os dados moram no documento `cicluz-financial-hierarchy-v1` (sincronizado) e o servidor já reconstrói a
  tabela `fin_grupos` a cada gravação (projeção "financeiro"), que é a que a API (`/api/financeiro/grupos`) e os Lançamentos leem.
- **Por que não refiz:** é um motor só para oito cadastros, e cinco deles são de Vendas (área do Rodrigo). Trocar a fonte da verdade do
  documento para a tabela só para DES, MER e RET deixaria dois caminhos para o mesmo documento (regra 3.1) e quebraria o motor do Marco e as
  telas de Vendas. Copiar o motor para `/novo/` deixaria duas telas para o mesmo cadastro.
- **Pergunta para o Rodrigo e o Marco:** a hierarquia financeira inteira (grupos, tipos de venda, bandeiras, operadoras e taxas) passa a ter
  a tabela como fonte da verdade, numa entrega só, com o motor dos grupos lendo e gravando pela API? Até lá ela continua como está.

## D2. Lançamentos DES, MER e RET: a tela vira React; o servidor já existia
- A tela `/novo/lancamentos?categoria=despesas|mercadorias|retiradas` substitui `dist/lancamentos/lancamentos.js` (apagado). Os dados já
  estavam em tabela (`lancamentos`, `lancamentos_itens`, `lancamentos_recorrencias`) e a conta de dinheiro já estava no `shared`: **nenhuma
  migration**.
- As contas da tela (juros, discriminação, desconto do item e da nota, juros pelo total pago, a soma que tem de bater) foram copiadas, iguais,
  para `servidor/telas/src/paginas/lancamentos/modelo.ts`, com testes. A calculadora foi para `servidor/shared/src/lancamentos/calculadora.ts`.
- **A porta do site:** `dist/lancamentos/lancamentos-porta.js` mantém os nomes `CicluzLancamentos.abrir` e `editar`. Assim os cartões do menu,
  os atalhos do cabeçalho e a DES - Despesas Colaboradores (do Marco) continuam iguais e passam a abrir a tela nova.
- **O Voltar:** pelo cartão do menu, volta aos cartões do grupo; de dentro de outra tela (ex.: Despesas Colaboradores), volta a ela.
  "Salvar" grava e volta (o site mostra o aviso); "Salvar e criar" grava e abre a próxima em branco, com o mesmo credor pronto.
- **Continuam só de tela, como antes (P-47):** o credor Fornecedor e o Sócio, as fotos e os arquivos, e a leitura por IA. A tela avisa.
- **Não vieram (eram só desenho, nada era guardado):** gravar áudio e ditar texto na observação, e as opções "Texto" e "Localização" do
  "Anexar outros", que só avisavam "ainda é só o desenho".
- **Achado na tela antiga:** desde o commit 823d1af9 (13/12/2026, ajustes da Nova Mercadoria) a Nova Despesa **não mostrava** os quadros
  Pagamento e Discriminação. Na linha 506 de `lancamentos.js`, um comentário novo entrou antes do `else corpo.append(gPag, gDisc, itensBox)`
  e o deixou dentro do comentário. O commit só queria mudar a ordem da Mercadoria. A tela nova mostra os dois quadros na Despesa, como era
  antes.

## D3. Contas liberadas para cada pessoa: o site calcula, a tela nova filtra
- A regra do Rodrigo (16/12/2026): na conta de onde o dinheiro sai, só as contas marcadas para a pessoa no Acesso por Tela › Cadastros Geral
  › CNT - Grupos de Contas (− ou ± = origem; + ou ± = destino).
- Essa configuração mora **só no aparelho** (`cicluz-acessos-telas-v1`, com o cadastro de pessoas do DP). O servidor não recebe os itens
  (o `configTelaSchema` só guarda telas e ações).
- **Como ficou:** antes de abrir a tela nova, a porta do site calcula as contas liberadas com `CicluzHierarquia.contasLiberadas` e deixa o
  resultado nesta aba (`sessionStorage`, chave `cicluz-contas-liberadas-v1`, com o id de quem entrou). A tela nova filtra por ele.
  - O administrador vê todas.
  - Aberta direto pelo endereço, sem passar pelo site, a tela pede para abrir pelo menu.
  - Conta já gravada no lançamento nunca some da escolha.
- **Pergunta para o Rodrigo e o Marco:** as contas liberadas por pessoa vão para o servidor junto com o Acesso por Tela (área do DP)? Só
  assim o servidor também recusa uma conta não liberada; hoje ele confere que a conta existe.
