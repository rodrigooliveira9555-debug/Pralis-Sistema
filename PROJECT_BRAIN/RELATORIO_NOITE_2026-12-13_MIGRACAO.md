# Relatório da noite — 13/12/2026 — migração de Clientes

Ramo: `claude/react-clientes-fornecedores-caixa-0a79fc` (saiu de `feat/react-motor-cadastros-20261212`, com o rascunho
`feat/clientes-servidor-react` juntado sem conflito).
Comparar com a main e abrir o pull request:
https://github.com/rodrigooliveira9555-debug/Pralis-Sistema/compare/main...claude/react-clientes-fornecedores-caixa-0a79fc

Nada foi publicado, nada foi para a main, o banco de produção não foi tocado. Todo teste usou banco descartável
(Testcontainers, Docker) e dados fictícios.

---

## 1. Resumo em uma frase

Os clientes passam a morar no servidor, com os dados pessoais (CPF, WhatsApp, e-mail etc.) cifrados e **visíveis só para
quem o administrador liberar**, como você pediu. A tela de Clientes ainda é a antiga (JavaScript), agora lendo do servidor.
A tela em React, Fornecedores e Caixa **não** foram feitos — explico abaixo por quê.

## 2. O que ficou pronto

### 2.1 Sua decisão sobre quem vê os dados pessoais (P-71, ajuste de 13/12)
- Duas permissões novas: **"Dados pessoais dos clientes"** e **"Dados pessoais dos fornecedores"**.
  - Quem tem *cadastrar clientes* cadastra, mas **não vê** os dados pessoais gravados.
  - Só o administrador já tem essas permissões. Nenhuma migration dá elas a ninguém (há teste conferindo).
  - **Só o administrador consegue liberar** (o servidor recusa se outra pessoa tentar; há teste).
- Em **Configurações → Pessoas com Acesso**, na ficha da pessoa, apareceu o bloco de liberação:
  "Dados pessoais dos clientes" e "Dados pessoais dos fornecedores", com "Não vê / Vê". Só o administrador enxerga esse bloco.
- O 0078 e o rollback foram ajustados: a migration não dá CPF a ninguém; o rollback também tira as permissões novas.
- Decisão registrada em `PROJECT_BRAIN/11_DECISOES_PENDENTES.md`, linha P-71, itens 18 a 22.

### 2.2 Clientes no servidor (API)
- Rotas novas em `servidor/api/src/clientes/`: listar, abrir, cadastrar, editar, copiar do aparelho, pasta de contratos e
  "empresa usada em contrato".
- No banco, CPF, WhatsApp, e-mail, razão social e dados pessoais ficam **cifrados campo a campo**; o CPF tem busca por hash.
- Sem a permissão, o servidor **nem manda** o dado (vem marcado como "oculto"); quem tenta gravar um dado pessoal sem a
  permissão é recusado.
- Quem tem a permissão e abre um cliente fica registrado na auditoria (quem, qual cliente, quando — nunca o valor).
- Edição com controle de versão: se duas pessoas editarem ao mesmo tempo, a segunda é avisada em vez de apagar a primeira.

### 2.3 A tela VND - Clientes (a antiga) já usa o servidor quando há login
- A lista, o cadastro, a edição, o "visualizar" e o ativar/desativar leem e gravam no servidor.
- Quem não tem a permissão vê "Oculto (só com autorização do administrador)" e, ao tentar editar, recebe o aviso para pedir
  ao administrador.
- **Os clientes que já estavam no iPad:** o primeiro administrador que abrir a tela copia todos para o servidor, em lotes,
  **sem apagar nada do aparelho**. Pode rodar de novo sem duplicar. Cliente com erro ou que diverge do servidor fica separado
  ("quarentena") e a cópia não se dá por concluída até alguém conferir.
- Sem internet, a tela avisa e **não** mostra lista vazia (para ninguém cadastrar de novo).
- Sem login (revisão local), continua tudo como antes, no aparelho.

### 2.4 Pasta de contratos e Dados da Empresa
- **VND - Contratos Clientes** lê do servidor. Para quem não tem a permissão, a linha mostra "Dados ocultos" e o contrato
  **não abre** (para nunca sair contrato sem CPF).
- **Dados da Empresa**: ao excluir uma empresa, o sistema confere no servidor se ela é a contratada em algum contrato de
  cliente. Se o servidor não responder, **não exclui**.

### 2.5 Testes (todos verdes)
| Teste | Resultado |
| --- | --- |
| API de clientes (integração, banco descartável) | 12 de 12 |
| Migração 0078 + regras de clientes + acessos (rodada conjunta) | 60 |
| Regras de clientes (unidade) | 28 |
| Acessos (integração) | 12 |
| Acessos, documentos, saúde, acessos por tela, permissão de documentos | 52 |
| Tela Clientes com servidor (navegador, API fingida) | 14 verificações |
| Pessoas com Acesso — liberação de saúde e dados pessoais (navegador) | 24 verificações |
| Compras no navegador (fluxo + 54 combinações tela × largura × tema) | 322 verificações |
| Regras de Compras no navegador | 52 verificações |
| Checagem de tipos (shared, api, tests, telas-site) e conferência do pacote React | sem erro |

Suíte completa do servidor rodada no fim da noite: ver a seção 7.

## 3. O que NÃO ficou pronto, e por quê

1. **Tela de Clientes em React (Entrega 5) — não feita.** O visual-padrão das telas piloto está no ramo
   `feat/cliente-rotulo-no-campo-20261210`, que **não está na main** (340 commits, 407 arquivos, mexido por outra sessão).
   Copiar esse visual para cá criaria uma segunda versão do mesmo padrão (proibido pela regra de "fonte única"). Por isso fiz
   primeiro a parte que vale para qualquer tela: o servidor e a ligação da tela antiga a ele. Quando o piloto entrar na main, a
   tela React troca a antiga e `dist/compras/clientes.js` sai na mesma entrega.
2. **Fornecedores — não feito.** Precisa de uma **migration nova** (tabela de fornecedores), e migration só com a sua
   autorização. Por isso a permissão "Dados pessoais dos fornecedores" já existe e aparece na tela, mas **ainda não protege
   nada**: os fornecedores continuam no documento do aparelho.
3. **Caixa (Entrega 6) — não iniciado.** Não sobrou tempo, e o Caixa envolve regras de dinheiro que precisam ser
   conferidas com você antes. Nada foi inventado.
4. **Liberar por cargo pela tela — não existe.** Hoje a liberação dos dados pessoais pela tela é **por pessoa**. Por cargo,
   só pela API (e só o administrador). Falta um editor de cargos na tela de Configurações.
5. **Busca por CPF na tela — não feita** (o servidor já guarda o hash para isso).

## 4. Limites que você precisa saber

- **O documento do aparelho ainda tem os clientes com CPF.** Enquanto a limpeza não for autorizada, quem tem acesso a
  Compras ainda consegue chegar a esses dados pelo documento antigo `cicluz-compras-v1` (e pelas versões guardadas dele).
  A proteção completa só vem com a limpeza.
- **Dados da Empresa** ainda confere também os clientes do documento antigo. Isso é mais rígido (pode impedir uma exclusão
  por um contrato antigo), nunca mais frouxo.
- O **link de cadastro externo** (o cliente preenche pelo link) ainda grava no documento; o administrador vê o aviso
  "só neste aparelho" e a cópia leva para o servidor.
- A área nova "Acesso aos dados pessoais" aparece também na lista de áreas da Agenda.
- A rota "empresa usada em contrato" exige ver clientes **ou** gerenciar pessoas/permissões. Quem não tiver nenhuma das três
  não consegue excluir empresa (o sistema não consegue conferir e bloqueia).

## 5. Autorizações para a manhã (só você pode dar)

1. **Confirmar a aprovação do 0078.** O recado da outra sessão dizia que você aprovou, mas o arquivo
   `servidor/db/migrations/0078_clientes.sql` continua marcado como "SQL AGUARDANDO APROVAÇÃO DO RODRIGO". Não troquei o
   marcador sem você confirmar.
2. **Abrir o pull request e fazer o merge** (link no topo). Nada foi para a main.
3. **Publicar** (servidor e site). Nada foi publicado.
4. **Limpar os clientes do documento do aparelho** (`cicluz-compras-v1` e as versões guardadas), depois que a cópia de
   cada empresa estiver concluída. É mudança em massa de dado salvo: só com você.
5. **Migration de fornecedores**, para a permissão "Dados pessoais dos fornecedores" passar a valer.

## 6. Perguntas para você

Da P-71:
- (a) O contrato do item 13: o que entra exatamente?
- (b) A razão social de empresa (pessoa jurídica) é dado pessoal? Hoje está **protegida** (escolha mais segura).
- (c) A liberação dos dados pessoais é fixa ou deve ter prazo?
- (d) Conta de posto (uso compartilhado no balcão) pode cadastrar cliente? Hoje **não pode**.

Do pré-mortem:
- (e) Cliente que só existe num aparelho entra sozinho no servidor quando um administrador abre a tela (hoje é assim), ou
  você quer conferir antes?
- (f) Quem não tem a permissão deve poder gerar contrato de pessoa física? Hoje **não pode** (o contrato precisa do CPF).
- (g) O link de cadastro externo deve gravar direto no servidor, ou continua como simulação até a P-30?

## 7. Commits do ramo nesta noite

- `41fc5148`: junta o rascunho `feat/clientes-servidor-react`.
- `e2bfb4c2` e `03497e37`: permissões de dados pessoais, bloco em Pessoas com Acesso, ajuste do 0078 e testes.
- `25482a08`: API de clientes com cifra, auditoria, versão e cópia do aparelho.
- `37edf04b`: desfaz reformatação automática em arquivos que não a usam.
- `40ed0933`: correções do pré-mortem na cópia do aparelho; ponte para as telas.
- `97ce713b`: a tela VND - Clientes lê e grava no servidor.
- `dfdd73d9`: pasta de contratos e exclusão de empresa conferem no servidor.

Suíte completa do servidor (Vitest, integração e unidade): **1182 de 1185 passaram**. As 3 falhas não têm a ver com
clientes e não vieram desta noite:
- `unidade/ficha-regras.test.ts` ("Como se pede", Ficha Técnica): falha já no ramo de origem; nenhum arquivo de produção
  foi tocado aqui.
- `integracao/whatsapp-evolution.test.ts` (2 testes): o teste depende do relógio. Espera 10:00 e recebeu a hora real
  (03:14 da madrugada). Precisa fixar a hora no teste; fica como pendência separada.
