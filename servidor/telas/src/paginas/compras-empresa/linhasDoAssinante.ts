import { Empresa as E, type Empresa } from "@cicluz/shared";
import { dataBR } from "./campos";

/** As linhas da Revisão de um assinante (só o que está preenchido). */
export function linhasDoAssinante(r: Empresa.Responsavel): [string, string][] {
  const en = r.endereco;
  const rp = r.representacao;
  return [
    ["Nome completo", r.nome],
    [
      "Representação legal",
      rp.precisa
        ? E.nomeDe(E.MOTIVOS_REPRESENTACAO, rp.motivo) +
          ": " +
          E.formaDaRepresentacao(rp.motivo) +
          " " +
          rp.representantes
            .map((p) => p.nome)
            .filter(Boolean)
            .join(" e ")
        : "",
    ],
    ["CPF", r.cpf],
    ["RG", r.rg ? r.rg + (r.rgOrgao ? " (" + r.rgOrgao + ")" : "") : ""],
    ["Nacionalidade", r.nacionalidade],
    ["Estado civil", E.nomeDe(E.ESTADOS_CIVIS, r.estadoCivil)],
    ["Profissão", r.profissao],
    ["Data de nascimento", dataBR(r.nascimento)],
    ["WhatsApp", r.whatsapp],
    ["E-mail", r.email],
    [
      "Endereço",
      [en.logradouro, en.numero, en.complemento, en.bairro, en.cidade, en.uf, en.cep].filter(Boolean).join(", "),
    ],
  ];
}
