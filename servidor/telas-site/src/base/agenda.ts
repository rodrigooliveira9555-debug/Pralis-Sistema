// Base do site, área Agenda: o que era dist/agenda/*.js, dist/acessos/feriados-*.js e horarios-empresa-dominio.js e as outras telas leem por window. Vira dist/react/base-agenda.js
// (servidor/scripts/gerar-telas-dp.mjs). As regras vêm de servidor/shared, sem cópia. A ordem importa: os dados primeiro.
import * as MapaLayout from "@cicluz/shared/agenda/mapa-layout.ts";
import { ligarAvisos } from "./agenda/avisos.ts";
import { ligarDados } from "./agenda/dados.ts";
import { ligarFeriadosEHorarios } from "./agenda/feriados.ts";
import { ligarPorta } from "./agenda/porta.ts";
import { ligarRotina } from "./agenda/rotina.ts";
import { publicar } from "./agenda/site.ts";

ligarDados();
// O desenho em árvore do mapa também é usado pelo organograma (dist/compras/organograma-multifuncional.js).
publicar("CicluzAgendaMapaLayout", MapaLayout);
ligarAvisos();
ligarPorta();
ligarRotina();
ligarFeriadosEHorarios();
