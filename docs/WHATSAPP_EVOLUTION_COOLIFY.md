# WhatsApp da empresa pela Evolution API — como subir o TESTE no Coolify

Decisão do Marco (10/12/2026): "vamos usar o evolution API pra testar". É **só teste**, com um chip de teste, e só manda
mensagem para os números da lista `EVOLUTION_NUMEROS_TESTE`. Regras e telas: `PROJECT_BRAIN/04_DADOS_E_CODIGO.md`
(seção "WhatsApp da empresa pela Evolution API") e P-82 em `PROJECT_BRAIN/11_DECISOES_PENDENTES.md`.

Enquanto nada disto for feito, o sistema segue como antes: os botões abrem o `wa.me` e quem envia é a pessoa.

## 1. Evolution API como serviço próprio no Coolify

Um recurso **separado** da API do sistema (não entra no `docker-compose.coolify.yml` do sistema), com banco e Redis próprios.

1. No Coolify: **+ New → Service**. Se houver o modelo pronto "Evolution API", use-o; senão, **Docker Compose** com a imagem
   `evoapicloud/evolution-api` numa **tag v2 fixa** (não use `latest`), mais um Postgres e um Redis só dela.
2. Variáveis da Evolution (no painel do serviço, nunca no repositório):
   - `SERVER_URL`: o endereço https público da Evolution (ex.: `https://evolution-teste.<seu-dominio>`).
   - `AUTHENTICATION_API_KEY`: uma chave longa e aleatória (`openssl rand -hex 32`). É a **apikey** que a API do sistema usa.
   - `DATABASE_PROVIDER=postgresql` e `DATABASE_CONNECTION_URI` apontando para o Postgres **dela**.
   - `CACHE_REDIS_ENABLED=true`, `CACHE_REDIS_URI` apontando para o Redis **dela** e `CACHE_LOCAL_ENABLED=false`.
3. Domínio com https no serviço (o Coolify emite o certificado). A API do sistema recusa `EVOLUTION_URL` sem https em produção.
4. Deploy do serviço e confira que `https://<evolution>/` responde.

## 2. Instância e chip de teste

1. Crie a instância (pelo Manager em `https://<evolution>/manager`, com a apikey, ou pela API):

   ```bash
   curl -X POST "https://<evolution>/instance/create" \
     -H "apikey: <AUTHENTICATION_API_KEY>" -H "content-type: application/json" \
     -d '{"instanceName":"cicluz-teste","integration":"WHATSAPP-BAILEYS","qrcode":true}'
   ```

2. Leia o QR Code com o WhatsApp do **chip de teste** (Aparelhos conectados → Conectar aparelho). O QR também sai em
   `GET https://<evolution>/instance/connect/cicluz-teste` (mesmo cabeçalho `apikey`).
3. Use um chip só para isso. Nunca o número oficial da loja enquanto for teste.

## 3. Webhook (mensagens recebidas)

1. Gere o segredo do webhook: `openssl rand -hex 32` (pelo menos 32 caracteres).
2. Aponte a instância para a API do sistema, com o segredo no cabeçalho e só o evento de mensagem:

   ```bash
   curl -X POST "https://<evolution>/webhook/set/cicluz-teste" \
     -H "apikey: <AUTHENTICATION_API_KEY>" -H "content-type: application/json" \
     -d '{"webhook":{"enabled":true,"url":"https://<api-do-sistema>/api/whatsapp/evolution/webhook",
          "headers":{"Authorization":"Bearer <SEGREDO_DO_WEBHOOK>"},
          "byEvents":false,"base64":false,"events":["MESSAGES_UPSERT"]}}'
   ```

   Sem o segredo certo a API responde 401 e não grava nada. Mensagem repetida (mesmo id) não duplica. Só fica gravada a mensagem de
   um número da lista de teste que está no cadastro de uma pessoa; o resto é ignorado. A rota aceita até 120 pedidos por minuto por IP.
   O texto das mensagens é apagado depois de 90 dias (fica a hora) (P-88).

## 4. Variáveis da API do sistema (painel do Coolify, recurso da API)

| Variável | Valor |
| --- | --- |
| `EVOLUTION_LIGADO` | `1` para ligar; `0` (padrão) desliga e as telas voltam ao `wa.me` |
| `EVOLUTION_URL` | `https://<evolution>` (sem barra no fim) |
| `EVOLUTION_API_KEY` | a `AUTHENTICATION_API_KEY` da Evolution |
| `EVOLUTION_INSTANCIA` | `cicluz-teste` (o nome da instância) |
| `EVOLUTION_EMPRESA_ID` | o id da empresa que usa o chip (o mesmo de `CARTOES_TNP_EMPRESA_ID`, se for a TNP) |
| `EVOLUTION_WEBHOOK_SEGREDO` | o segredo do passo 3 |
| `EVOLUTION_NUMEROS_TESTE` | os WhatsApps que podem receber, separados por vírgula ou ponto e vírgula (ex.: `(32) 99999-0001, 32999990002`) |

Faltando qualquer uma (ou com a lista vazia), o canal fica desligado e o log da API diz o que falta, sem derrubar nada.
Depois de preencher: **Redeploy** da API (Marco clica no Coolify). A migration **0070** sobe junto com o deploy.

## 5. Conferir

1. DES - Ocorrências: falta com aviso gravada → "Confirmar pelo WhatsApp" diz "Enviado pelo WhatsApp da empresa às HH:MM".
2. Do celular de um número da lista, mande "oi" ao chip → na falta da mesma pessoa, "Usar mensagem recebida" lista a mensagem (o
   texto aparece só para quem tem "Dado de saúde"; os outros veem a hora).
3. DES - Mapa da Loja: num posto vago de verdade, "Chamar no WhatsApp" numa reserva da lista → responda **SIM** do celular → a
   reserva aparece em "Quem deveria estar" como "Cobre a vaga · aceitou às HH:MM". Com dois convites no mesmo dia, responda
   tocando em Responder na mensagem do convite: sem citar, o sistema pede para responder na mensagem e nada muda.
4. Número fora da lista: nada sai e o botão vira "Abrir no WhatsApp" (o `wa.me` de antes).

Para desligar a qualquer momento: `EVOLUTION_LIGADO=0` e Redeploy da API. O histórico gravado continua lá.
