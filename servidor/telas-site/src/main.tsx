import { montarChecklist } from "./montar.tsx";
import { ADMISSAO } from "./telas/admissao.ts";
import { DESLIGAMENTO } from "./telas/desligamento/index.ts";
import { montarPeriodo } from "./telas/periodo/index.tsx";

// Entrada do bundle dist/dp/react/telas-dp.js: monta as telas do DP já migradas para React, na ordem em que as views existiam
// no site (o <script> fica no lugar dos arquivos antigos em dist/index.html). Tela nova migrada: acrescente aqui.
montarPeriodo();
montarChecklist(ADMISSAO, "Lançamentos Colaboradores", "showAdmission");
montarChecklist(DESLIGAMENTO, "Lançamentos Colaboradores", "showDismissal");
