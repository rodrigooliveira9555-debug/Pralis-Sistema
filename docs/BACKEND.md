# Backend e app do CICLUZ — login, banco, tabelas por assunto, usuários e Lançamentos

Estrutura copiada do Sistema Pralis (Fastify + better-auth + Drizzle + Postgres + Zod + Vitest com
Testcontainers), dentro de `servidor/`. O site continua em `dist/`, sem build.

```
servidor/
  api/       Fastify — auth/, documentos/, projecoes/, consultas/, usuarios/, saude/
             (controller → service → repository)
  db/        Drizzle — schema + migrations SQL (db/migrations) + dados/cargos-referencia.json
  shared/    Zod — contratos e a lista de chaves sincronizadas (fonte única)
  web/       app Nuxt 4 + Vuetify + TS (só Lançamentos), em /app/; nenhuma tela nova nasce mais aqui (CLAUDE.md 7.1)
  telas/     telas novas em React + TypeScript (Vite), em /novo/ — padrão desde 02/12/2026 (ver telas/README.md)
  tests/     Vitest + Testcontainers (Postgres real em container)
  Dockerfile, docker-compose.coolify.yml   deploy no Coolify (a imagem gera o app e a API o entrega)
dist/
  entrar.html, entrar.css, react/base-entrada*.js   tela de entrada
  acessos/            Configurações (Usuários, Permissões, Senhas) no menu do site: contas, postos
                      do caixa, cargos de acesso, exceções por pessoa, senhas e situação dos dados
  react/base-sessao.js  (fonte: servidor/telas-site/src/base/sessao) chamadas à API e marcas de sincronização (usado pelas páginas avulsas)
                        e o porteiro do index: exige login e envia cada gravação ao servidor
```

## Como funciona

1. `index.html` carrega `react/base-sessao.js` no `<head>`. Aba sem dados preparados → vai para `entrar.html`.
2. `entrar.html`: e-mail e senha → sessão em cookie httpOnly (12 h, renovada com o uso).
3. Primeira vez da empresa: **só o administrador** vê "Importação inicial" e envia os dados do
   aparelho escolhido (o iPad em uso). Antes disso nenhum aparelho grava no servidor.
4. Depois: a tela de entrada envia o que ficou pendente no aparelho, guarda no histórico o que ele
   tinha de diferente (só na primeira vez do aparelho) e troca os dados do aparelho pelos do servidor.
5. Nas telas, cada gravação de dado de negócio no `localStorage` sobe num lote único (tudo ou nada),
   com a versão base da aba. Outro aparelho gravou antes → 409: nada se perde (o lote vai para
   `documentos_historico`) e a tela pede "Atualizar".
6. Sair: só com tudo enviado; apaga do aparelho os dados de negócio da empresa.
7. **Tabelas por assunto:** na mesma transação de cada gravação, o servidor reconstrói as tabelas
   relacionais do assunto (financeiro, contas, cargos, salários, ficha de cargos, locais, organograma,
   identidade). As regras do banco (FK, CHECK, vigências sem sobreposição) valem nessas tabelas. Se o
   dado da tela ferir uma regra, a tela salva assim mesmo e o assunto aparece como "Precisa de
   correção" na tela Usuários (e em toda consulta, no campo `situacao`), com a mensagem de onde corrigir; as tabelas
   ficam na última versão boa. Gravações simultâneas do mesmo assunto projetam uma de cada vez. Na
   subida da API (e no deploy) o servidor reconstrói o que ficou defasado em relação aos documentos.
   Valores de dinheiro não são convertidos nem arredondados: ficam como a tela gravou.
8. **Consultas** (só leitura, sempre da empresa da sessão): `/api/financeiro/grupos`, `/tipos-venda`,
   `/bandeiras`, `/operadoras`, `/taxas?operadora=&bandeira=&data=`; `/api/contas`, `/api/cargos`,
   `/api/salarios/vigentes?data=AAAA-MM-DD` (mesma regra da tela), `/api/locais`, `/api/organograma`,
   `/api/ficha-de-cargos`, `/api/projecoes`.
9. **Usuários** (nome do usuário no rodapé do menu): todos trocam a própria senha; o administrador
   cria contas, muda papel, tira/devolve acesso (encerra as sessões na hora) e define senha nova.

10. **Telas novas (`/novo/`, React + TypeScript, desde 02/12/2026):** toda tela nova nasce em
   `servidor/telas` (decisão do Rodrigo, CLAUDE.md seção 7). Mesmo login e mesma saída do site; a imagem
   do Coolify gera as telas e a API as entrega em `/novo/`; a Vercel repassa `/novo/*` para a API.
   Como rodar e testar: `servidor/telas/README.md`.

   **App Nuxt (`/app/`)**: nasceu aqui, gravando direto na API (banco como fonte da
   verdade). Usa o mesmo login (`entrar.html`) e a mesma saída (`entrar.html?sair=1`) do site. A
   primeira tela é **Lançamentos** (Despesas, Mercadorias, Retiradas; Entradas só consulta), com as
   regras do Sistema Pralis: ver `PROJECT_BRAIN/13_LANCAMENTOS.md`. O menu "Lançamentos" do site
   abre o app; a maquete antiga foi removida.

11. **Agenda nas tabelas** (migration `0007_agenda_tabelas`, plano `docs/AGENDA_NO_SERVIDOR_PLANO.md`):
   cada compromisso é um registro e a permissão é conferida no servidor (o documento `cicluz-agenda-v1`
   não decide mais nada). `GET /api/agenda` devolve só o que a pessoa vê, com `acesso` pronto e `ETag`
   (304 sem mudança); gravações por compromisso com `versao` (409 `AGENDA_VERSAO` só no que mudou);
   concluir pelo estado desejado (duplo toque não duplica). Listas, membros, colunas, avaliações (não
   mudam: trigger no banco), soneca por pessoa e ligações do mapa têm rotas próprias. O chat e os
   arquivos (0003) conferem a permissão nas mesmas tabelas. A regra (acesso, avaliação, validação,
   repetição) está escrita uma vez em `servidor/shared/src/agenda/regras.ts`; a tela usa a cópia gerada
   `dist/agenda/regras.js` (`node servidor/scripts/gerar-regras-agenda.mjs`; um teste falha se divergir).
   **Transferência:** o administrador vê a prévia (`GET /api/agenda/transferencia`) e confirma
   (`POST`): o servidor lê o próprio documento, grava numa transação e confere a contagem; se não
   fechar, nada muda e a tentativa fica em `agenda_transferencias` como recusada. Rodar de novo não
   duplica. A cópia antiga de um aparelho vai para `POST /api/agenda/transferencia/aparelho` (guardada
   no histórico, nada aplicado sozinho). Antes da transferência, gravar na Agenda responde
   `AGENDA_NAO_TRANSFERIDA` (409). Publicar: API → transferência logo em seguida → site.

Dados que vão para o banco: a lista fechada em `servidor/shared/src/documentos.ts`. Preferências de
tela (tema, ordem de menus) e o Cadastro completo (CPF) ficam só no aparelho (PROJECT_BRAIN/11, P-11).

## Vendas dos PDVs (lidas do Sistema Pralis, 24/11/2026)

O S2 **não guarda venda**. A tela VND - Vendas dos PDVs (Entradas › API) chama `GET /api/vendas-pdv`, `/totais`,
`/opcoes` e `/situacao` (módulo `api/src/vendas-pdv/`), que repassam ao Sistema Pralis (`GET /api/s2/vendas*`) com o
token de leitura no cabeçalho. O Sistema Pralis recebe o robô do CREARE na loja: o S2 vê o que ele já tem, com a mesma
conta do Relatório de Vendas de lá. Variáveis da API (só no painel do Coolify):
- `S1_VENDAS_URL`: endereço https da API do Sistema Pralis.
- `S1_VENDAS_TOKEN`: o mesmo valor de `S2_LEITURA_TOKEN` configurado no Sistema Pralis (gerar com `openssl rand -hex 32`).
- `S1_VENDAS_EMPRESA_ID`: o id da empresa do S2 que pode ver essas vendas (o token é de uma loja só; outra empresa do S2 recebe 403).
Sem as três, a tela mostra "A leitura das vendas ainda não foi ligada". Permissão: `vendas_pdv_visualizar`.

## Extrato da Caixa PJ da TNP (Open Finance, 24/11/2026)

A tela Open Finance · Caixa TNP (Resultados › API) chama `GET /api/extrato-tnp?desde=&ate=&conta=` e
`/api/extrato-tnp/situacao` (módulo `api/src/extrato-tnp/`), que repassam ao coletor do Meu Pluggy da TNP
(`D:\TNP-Extrato-Pluggy`, `GET /api/v1/extrato`) com o token no cabeçalho; o coletor não libera CORS, então o token
nunca vai ao navegador. Período de até 31 dias; dinheiro em centavos; pendente fora dos totais. Variáveis (só no Coolify):
- `TNP_EXTRATO_URL`: endereço https do coletor.
- `TNP_EXTRATO_TOKEN`: o mesmo valor de `S2_TOKEN` do coletor (32 caracteres ou mais).
- `TNP_EXTRATO_EMPRESA_ID`: o id da empresa do S2 que pode ver o extrato (outra empresa recebe 403).
Sem as três, a tela mostra "O extrato ainda não foi ligado". Permissão: `extrato_bancario_visualizar`.

## Vendas de cartão (Stone, 30/11/2026)

As telas VND - API Cartões TNP / HORA / LI (Entradas › API) chamam `GET /api/cartoes?fonte=tnp|hora|lisboa&desde=&ate=`
e `/api/cartoes/situacao?fonte=` (módulo `api/src/cartoes/`), que repassam ao painel Stone do negócio
(`D:\Stone-HORA-Teste`, `GET /api/v1/dados`) com o token no cabeçalho; a resposta passa pela lista branca
`cartoes.formato.ts`. Período de até 31 dias; dinheiro em centavos. Variáveis (só no Coolify), por negócio (`TNP`, `HORA`, `LISBOA`):
- `CARTOES_<NEGOCIO>_URL`: endereço https do painel Stone.
- `CARTOES_<NEGOCIO>_TOKEN`: o mesmo valor de `S2_TOKEN` do painel (32 caracteres ou mais).
- `CARTOES_<NEGOCIO>_EMPRESA_ID`: o id da empresa do S2 que pode ver (outra empresa recebe 403).
Sem as três, a tela mostra "A leitura dos cartões ainda não foi ligada". Permissão: `cartoes_visualizar` (só o administrador até ser entregue por cargo).
Taxa, líquido e data de recebimento só aparecem quando a Stone devolver (API de Conciliação, D+1, ainda não liberada).

## WhatsApp da empresa pela Evolution API (só TESTE, 10/12/2026)
Módulo `api/src/whatsapp/`: envia pela Evolution (texto; mídia pronta no cliente) e recebe pelo webhook
`POST /api/whatsapp/evolution/webhook`, autorizado por segredo e idempotente pelo id da mensagem. Desligado por padrão
(`EVOLUTION_LIGADO=0`): as telas abrem o `wa.me` de sempre. Ligado, só manda para os números de `EVOLUTION_NUMEROS_TESTE`.
Variáveis `EVOLUTION_*` só no Coolify; como subir a Evolution, o chip e o webhook: `docs/WHATSAPP_EVOLUTION_COOLIFY.md`.

## Cotação: resposta do fornecedor pelo link (22/12/2026)
O fornecedor pode responder a cotação por um link, **sem login** (`/novo/cotacao-fornecedor` e `/api/publico/cotacao`). Nasce **desligado**.
- `COTACAO_LINK_EXTERNO` (só no Coolify): apenas o valor exato `ligado` abre. Ausente, vazia ou qualquer outro valor: as rotas não existem, a
  tela não mostra link nem "Enviar pelo WhatsApp", e nenhum link é registrado no banco.
- **Ligar:** pôr `ligado` na variável e fazer Redeploy. As cotações abertas ganham o link quando alguém que grava em Compras abre a tela.
- **Desligar:** apagar o valor e fazer Redeploy. Os links já enviados param de abrir na hora.
- Ligada ou não, quem grava em Compras registra a resposta do fornecedor com login (`/api/compras/convites/:id/resposta`).

## Dados pessoais do DP criptografados (D-02, 03/12/2026)
CPF, telefone, e-mail, dados bancários e salário do DP ficam no banco **cifrados campo a campo**
(`servidor/api/src/cripto/`):
- AES-256-GCM com IV aleatório; o contexto do campo (ex.: `colaboradores.cpf`) entra como dado autenticado, então um
  valor copiado para outra coluna não abre. Formato gravado: `v1:<idChave>:<iv>:<tag>:<cifra>`.
- Busca por CPF/e-mail/telefone pelo **hash** (HMAC-SHA256 do valor normalizado), gravado ao lado da cifra.
- A chave mestra é a variável **`DADOS_PESSOAIS_CHAVE`** (32 bytes em base64: `openssl rand -base64 32`), criada pelo
  Marco **só no painel do Coolify**. Vazia: o sistema sobe e as rotas de dado pessoal respondem 503. Mal formada: o
  boot falha. **Nunca troque a chave sem migrar os dados**: o que já foi gravado não abre mais.

## Rodar no computador

```bash
cd servidor
cp .env.example .env            # ajuste o BETTER_AUTH_SECRET
npm install
npm run db:subir                # Postgres em 127.0.0.1:5545 (Docker)
npm run db:migrar
read -rs CICLUZ_SENHA && export CICLUZ_SENHA   # digita a senha sem eco
CICLUZ_EMPRESA="Cicluz" CICLUZ_EMPRESA_NOVA=1 CICLUZ_NOME="Seu nome" \
  CICLUZ_EMAIL="voce@exemplo.com" CICLUZ_PAPEL=administrador npm run usuario:criar
npm run dev                     # API + site em http://localhost:4200/entrar.html
npm run build:web               # gera o app; a API o entrega em http://localhost:4200/app/
npm run dev:web                 # (opcional) app com recarga ao vivo em http://localhost:3100/app/
```

`CICLUZ_EMPRESA_NOVA=1` só na primeira conta da empresa; as outras o administrador cria na tela Usuários.

Qualidade: `npm run lint`, `npm run check`, `npm test` (os testes antigos de `tests/*.cjs` + os de integração).

Catálogo dos 32 cargos de referência: fica no código da tela (`referenceJobs` no `index.html`). O
servidor usa a cópia `servidor/db/dados/cargos-referencia.json`; se o Rodrigo mudar o catálogo, rode
`node scripts/extrair-cargos-referencia.mjs` (um teste falha enquanto as duas divergirem).

## Publicar no Coolify (decidido em 03/11/2026; ainda NÃO feito)

Ordem obrigatória: **API primeiro, site depois.** Se o site com login for publicado sem a API no ar,
ninguém entra.

1. No Coolify: um Postgres novo (banco separado do Sistema Pralis) e um recurso Docker Compose deste
   repositório com Base Directory `/servidor` e compose `/docker-compose.coolify.yml`. O serviço
   `migrate` aplica as migrations e reconstrói as tabelas; a `api` só sobe depois dele.
2. Variáveis no painel: `DATABASE_URL`, `BETTER_AUTH_SECRET` próprio, `AUTH_BASE_URL` e `WEB_ORIGINS`
   = domínio https do site (http é recusado no boot) e `PROXIES_CONFIAVEIS` = número exato de proxies
   na frente (Vercel → Traefik = 2). A API **não** deve ter domínio público direto: só o proxy chega nela.
3. No Vercel, repassar `/api/*` para a API (rewrite), para o cookie ser do próprio site (o Safari do
   iPad bloqueia cookie de outro domínio). Os previews do Vercel não podem apontar para a API de produção.
   Acrescentar os cabeçalhos do site: `X-Frame-Options: DENY`, `Content-Security-Policy:
   frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`.
4. Criar a conta do administrador com `npm run usuario:criar` (terminal do container da API) e fazer a
   importação no iPad. As outras contas o administrador cria na tela Usuários.

O `.vercelignore` tira `servidor/` do deploy estático.

## Banco (migrations `0000` a `0012`)

| Tabela | Para quê |
| ------ | -------- |
| `user`, `session`, `account`, `verification` | better-auth (iguais ao Sistema Pralis) |
| `empresas` | empresa; `dados_importados_em` marca a importação inicial |
| `perfis_usuarios` | usuário → empresa, nome, papel (`administrador` / `usuario`), ativo |
| `usuarios_auditoria` | só INSERT: quem criou, alterou ou definiu senha de quem, e quando |
| `documentos` | versão atual de cada chave por empresa (`valor` texto, `versao` ≥ 1) |
| `documentos_historico` | só INSERT: gravada, conflito, substituida_pelo_servidor, removida |
| `projecoes` | situação de cada assunto (ok / falha + mensagem), versão de cada documento usado e versão da regra |
| `fin_grupos`, `fin_tipos_venda`, `fin_bandeiras`, `fin_operadoras`, `fin_taxas`, `fin_transferencias` | financeiro; % e tarifa (R$) exatamente como a tela grava, com até 4 casas; chave da taxa = operadora + bandeira + posição; EXCLUDE de vigência/parcela sobreposta |
| `contas` | contas por nome (como a tela), situação ATIVA/INATIVA |
| `cargos`, `salarios_vigencias`, `salarios_valores` | catálogo de cargos (referência + locais) e salários em reais, exatos como a tela grava |
| `perfis_areas`, `perfis_requisitos`, `perfis_cargos`, `perfis_cargos_requisitos` | ficha de cargos |
| `locais`, `locais_transferencias` | Área › Setor › Local › Sublocal |
| `organograma_posicoes`, `organograma_versoes` | organograma |
| `icones_personalizados`, `cores_personalizadas` | identidade visual cadastrada |
| `lancamentos`, `lancamentos_itens`, `lancamentos_recorrencias` | Lançamentos (fonte da verdade): reais numeric(14,2), conta em centavos, itens com rateio, séries |
| `agenda_mensagens`, `agenda_chat_leituras`, `agenda_arquivos` | chat e arquivos de cada compromisso (0003) |
| `agenda_config_pessoas`, `agenda_horas_fora`, `agenda_grupo_mensagens`, `agenda_grupo_leituras` | rotina da Agenda (0008): configurações por pessoa, hora fora do expediente (só relatório), chat do grupo |
| `agenda_acoes_progresso`, `agenda_telas_icone` | 0012 (P-53): progresso da ação programada por tela (conclui sozinha na quantidade) e telas em que o ícone de agendar aparece (só exceções). Também `agenda_compromissos.acao_tela/acao_quantidade` e `agenda_mensagens.arquivo_id` (foto/áudio do chat) |
| `expedientes_colaboradores`, `sessoes_atividade` | 0009 (P-46): expediente dia a dia dos colaboradores ligados a contas (só trabalha/folga e horário) e última atividade de cada sessão (tempo parado; padrão 15 min; posto do caixa não sai). Também `perfis_usuarios.colaborador_id` e `agenda_grupos.area` |
| `agenda_estado`, `agenda_grupos`, `agenda_grupo_membros`, `agenda_colunas`, `agenda_compromissos`, `agenda_participantes`, `agenda_avaliacoes`, `agenda_adiamentos`, `agenda_relacoes`, `agenda_transferencias` | Agenda (0007, fonte da verdade): empresa em toda chave; pessoa = conta da mesma empresa; excluir = esconder; avaliação imutável; registro de cada transferência |

## O que este backend NÃO faz (de propósito)

- As telas continuam gravando no `localStorage` e sincronizando; as tabelas são derivadas (decisão de
  03/11/2026: não reescrever os arquivos que o Rodrigo edita todos os dias).
- Cadastro completo (CPF) fica só no aparelho até a decisão P-11.
- Referências que a tela guarda por nome (conta na taxa, cargo no organograma) continuam por nome.
