import { montarChecklist } from "./montar.tsx";
import { ADMISSAO } from "./telas/admissao.ts";
import { DESLIGAMENTO } from "./telas/desligamento/index.ts";
import { montarPeriodo } from "./telas/periodo/index.tsx";
import { montarColaboradores } from "./telas/colaboradores/index.tsx";
import { montarLotacao } from "./telas/lotacao/index.tsx";

// Entrada do bundle dist/dp/react/telas-dp.js: monta as telas do DP já migradas para React, na ordem em que as views existiam
// no site (o <script> fica no lugar dos arquivos antigos em dist/index.html). Tela nova migrada: acrescente aqui.
montarPeriodo();
montarChecklist(ADMISSAO, "Lançamentos Colaboradores", "showAdmission");
montarChecklist(DESLIGAMENTO, "Lançamentos Colaboradores", "showDismissal");
// O Cadastro Colaborador vinha logo depois deste bundle (dist/collaborators.js): a view dele continua sendo a última daqui.
montarColaboradores();
// O Quadro de Lotação cria a tela na primeira abertura (moldura de dist/compras/ui.js, que carrega depois).
montarLotacao();
