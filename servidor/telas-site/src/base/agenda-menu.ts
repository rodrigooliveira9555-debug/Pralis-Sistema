// Base do site, área Agenda: só o menu lateral, que precisa rodar antes dos arquivos que arrumam o menu. Vira dist/react/base-agenda-menu.js
// (servidor/scripts/gerar-telas-dp.mjs). O resto da Agenda está em base/agenda.ts, que roda depois das peças do Compras.
import { ligarMenu } from "./agenda/menu.ts";

ligarMenu();
