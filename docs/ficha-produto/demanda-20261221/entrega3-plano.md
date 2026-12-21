# Entrega 3: tempo em 3 modos e com segundos (plano para aprovação, 21/12/2026)

**Pedido:** README, seção 1.3, e o desenho do Rodrigo, bloco 1.4: uma caixa de tempo e três botões, Ciclo (de X até Y), Fixo
(independente da quantidade) e Unidade (×).

**Respostas que valem aqui:**
- **Pergunta 9 (Zé, 21/12):** hora:minuto:segundo. "1:30" continua sendo 1 h 30 min; "0:05:15" = 5 min 15 s.

## Como é hoje
| Onde | Modos de hoje | Como conta |
| ---- | ------------- | ---------- |
| Tempo de cada equipamento ou utensílio da etapa (entrega 4 de 15/12) | "por ciclo" ou "independente" | tempo × ciclos, ou uma vez |
| Tempo da etapa sem equipamento com tempo próprio (ex.: Dividir na mesa) | nenhum: sempre por ciclo | tempo × ciclos |
| 5S da etapa | "fixo" ou "por ciclo" | uma vez, ou tempo × ciclos |

- **Guardado em minutos com 2 casas** (`numeric(10,2)`). 10 segundos viram 0,17 min; vezes 96 pães, isso dá 19 s a mais.
- **A máscara da tela** aceita "90" ou "1:30" (hora:minuto). Não aceita segundos.

## O que muda
1. **Três modos, com os mesmos nomes em todo lugar:**

   | Botão | Texto | Conta |
   | ----- | ----- | ----- |
   | Fixo | "Fixo: independente da quantidade pedida" | uma vez |
   | Por unidade | "Por unidade: multiplica pela quantidade pedida" | tempo × quantidade pedida |
   | Por ciclo | "Por ciclo: a cada tantas unidades (de X até Y)" | tempo × ciclos |

   - Valem no tempo de cada equipamento ou utensílio e no tempo da etapa sem equipamento.
   - O "independente" de hoje vira "Fixo" (a mesma conta).
   - A etapa sem equipamento continua "por ciclo" (a mesma conta de hoje).
   - **O 5S fica como está** ("fixo" ou "por ciclo"), porque é substituído pelas sub-etapas na entrega 4.
2. **"De X até Y" do Ciclo:** são a capacidade mínima e a máxima por ciclo que a etapa já tem. Quando o Ciclo está marcado, elas aparecem logo embaixo dos botões, como no desenho ("10 até 20"). Os ciclos são a quantidade dividida pela capacidade máxima, arredondada para cima, igual a hoje.
3. **Segundos:**
   - A máscara aceita "90", "1:30" e "0:05:15".
   - A tela escreve o tempo de volta em h:mm:ss quando há segundos.
   - O banco passa a guardar 4 casas (`numeric(12,4)`), para os segundos não perderem precisão ao multiplicar pela quantidade.
4. **Tela, no padrão dos Modelos de Tela:**
   - os três botões lado a lado, na mesma barra de 3 do acompanhamento;
   - a caixa de tempo com o relógio, com o texto de ajuda "Dá para digitar 1:30 (1 h 30 min) ou 0:05:15 (5 min 15 s)".
5. **Contas e motor:**
   - "Por unidade" entra nas contas da ficha (`usosDaEtapa` recebe a quantidade) e no motor do Mapa de Produção (`planoDaFicha`: o recurso por unidade multiplica pela quantidade).
   - As ordens já criadas continuam como estão.

## Atenção: "por unidade" é da unidade do produto
- **Proposta:** por unidade multiplica pela quantidade pedida **na unidade do produto** (pães, quilos).
- O exemplo do Rodrigo, "5 min por assadeira", vira **Ciclo de até 24** (1 assadeira = 24 pães).
- O "por unidade" serve para o tempo de cada peça, como modelar um pão em 0:00:10. É por isso que precisa de segundos.
- **Confirmar com o Rodrigo** se ele lê assim. Se ele quiser "por assadeira" como unidade, a conta muda para quantidade ÷ pedido mínimo.

## Migration (0089), para aprovação do Zé
```sql
-- Demanda de 21/12/2026, entrega 3: o tempo em 3 modos (fixo, por unidade, por ciclo) e com segundos. Nada muda nos números:
-- "independente" vira "fixo" (mesma conta) e a etapa fica "por ciclo" (como hoje). As colunas só ganham casas.
ALTER TABLE "producao_ficha_etapas" ALTER COLUMN "tempo_min" TYPE numeric(12, 4);--> statement-breakpoint
ALTER TABLE "producao_ficha_etapas" ALTER COLUMN "minutos_presos" TYPE numeric(12, 4);--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_bens" ALTER COLUMN "tempo_min" TYPE numeric(12, 4);--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_bens" ALTER COLUMN "minutos_presos" TYPE numeric(12, 4);--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_apoio" ALTER COLUMN "tempo_min" TYPE numeric(12, 4);--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_bens" DROP CONSTRAINT "producao_ficha_etapa_bens_tempo_check";--> statement-breakpoint
UPDATE "producao_ficha_etapa_bens" SET "tempo_modo" = 'fixo' WHERE "tempo_modo" = 'independente';--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_bens" ADD CONSTRAINT "producao_ficha_etapa_bens_tempo_check" CHECK (("producao_ficha_etapa_bens"."tempo_min" is null and "producao_ficha_etapa_bens"."tempo_modo" is null and "producao_ficha_etapa_bens"."acompanhamento" is null and "producao_ficha_etapa_bens"."minutos_presos" is null) or ("producao_ficha_etapa_bens"."tempo_min" >= 0 and "producao_ficha_etapa_bens"."tempo_modo" in ('fixo', 'por_unidade', 'por_ciclo') and "producao_ficha_etapa_bens"."acompanhamento" in ('com', 'sem', 'parcial')));--> statement-breakpoint
ALTER TABLE "producao_ficha_etapas" ADD COLUMN "tempo_modo" text DEFAULT 'por_ciclo' NOT NULL;--> statement-breakpoint
ALTER TABLE "producao_ficha_etapas" ADD CONSTRAINT "producao_ficha_etapas_modo_check" CHECK ("producao_ficha_etapas"."tempo_modo" in ('fixo', 'por_unidade', 'por_ciclo'));
```
- **Os dados ficam todos:**
  - nenhum dado é apagado;
  - a única troca de valor é "independente" → "fixo", que conta igual;
  - ganhar casas não muda nenhum número.
- **O site antigo:** `dist/producao/ficha-tecnica.js` é gerado de novo pelas regras, porque ele lê o modo do bem.

## Arquivos
- `servidor/shared/src/producao/ficha-tecnica-regras.ts`: `MODOS_TEMPO` (fixo, por_unidade, por_ciclo), `usosDaEtapa` com a quantidade, `fichaParaMotor` com `porUnidade`, validação.
- `servidor/shared/src/producao/ficha-tecnica-esquemas.ts`: `tempoModo` da etapa e do bem.
- `servidor/shared/src/producao/ficha-tecnica-contas.ts`: o plano passa a quantidade.
- `servidor/shared/src/producao/producao-dominio.ts`: o recurso `porUnidade` no motor.
- `servidor/db/src/schema/` + `servidor/db/migrations/0089_...sql`; o repositório das fichas (`tempo_modo` da etapa).
- `servidor/telas/src/paginas/FichaTecnicaForm.tsx`: a barra de 3 botões, o "de X até Y" e a máscara h:mm:ss (`lerMinutos`).
- `dist/producao/ficha-tecnica.js` (gerado).

## Testes
- Vitest:
  - a conta dos 3 modos;
  - a máscara ("90", "1:30", "0:05:15", "1h30");
  - **antes = depois**: as fichas dos testes atuais com o mesmo custo e o mesmo tempo depois da migration;
  - o motor com `porUnidade`.
- Navegador (`tests/ficha-tecnica-navegador.mjs`): marcar Fixo, Por unidade e Por ciclo, digitar 0:05:15 e conferir o tempo do resumo; 320, 390 e 1024 px, claro e escuro.
- Os testes de Pedidos, Mapa, Abastecimento e Relatório (usam o motor) e a apresentação completa.
