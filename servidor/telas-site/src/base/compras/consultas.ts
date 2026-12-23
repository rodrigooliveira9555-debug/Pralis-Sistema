// Consultas públicas de CNPJ e de CEP para os cadastros do site. Era dist/consultas-publicas.js, uma cópia do que as telas novas já usam;
// desde 23/12/2026 é o mesmo arquivo. Publica window.CicluzConsultas.
import { UFS, cepMask, consultarCep, consultarCnpj } from "../../../../telas/src/paginas/compras-empresa/consultas.ts";
import { site } from "./site.ts";

export function ligarConsultas() {
  site()["CicluzConsultas"] = { UFS, cepMask, cnpj: consultarCnpj, cep: consultarCep };
}
