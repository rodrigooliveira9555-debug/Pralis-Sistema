// Base do site, área Agenda: o que era dist/agenda/*.js, dist/acessos/feriados-*.js e horarios-empresa-dominio.js e as outras telas leem por window. Vira dist/react/base-agenda.js
// (servidor/scripts/gerar-telas-dp.mjs). As regras vêm de servidor/shared, sem cópia. A ordem importa: os dados primeiro.
import { ligarAvisos } from "./agenda/avisos.ts";
import { ligarDados } from "./agenda/dados.ts";
import { ligarFeriadosEHorarios } from "./agenda/feriados.ts";
import { ligarPorta } from "./agenda/porta.ts";
import { ligarRotina } from "./agenda/rotina.ts";

ligarDados();
ligarAvisos();
ligarPorta();
ligarRotina();
ligarFeriadosEHorarios();
