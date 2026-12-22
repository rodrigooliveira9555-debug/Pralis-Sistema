import { dobrar } from "../../site/formato.ts";
import { site, type CicluzPeople } from "../../site/globais.ts";
import type { Loja } from "../../site/loja.ts";
import type { CampoDeTexto, EstadoExames } from "./estado.ts";
import * as R from "./regras.ts";
import type { GuiaDeExame } from "./tipos.ts";

// A empresa da guia: o CNPJ pela empresa escolhida, quem autorizou (com os nomes já usados) e a empresa da sessão.

export function criarEmpresa(o: {
  P: CicluzPeople;
  loja: Loja<EstadoExames>;
  mudar: (parcial: Partial<EstadoExames>) => void;
  ler: (c: CampoDeTexto) => string;
  escrever: (c: CampoDeTexto, v: string) => void;
  repintarGuia: () => void;
}) {
  const { P, loja, mudar, ler, escrever } = o;
  const PH = site().CicluzPhoneBR!;
  const cnpjDaEmpresa = (nome: string) =>
    R.EMPRESAS.find((c) => c.name === nome)?.cnpj || P.get().companies.find((x) => x.name === nome)?.cnpj || "";
  function escolherEmpresa(nome: string) {
    mudar({ empresa: nome });
    const d = cnpjDaEmpresa(nome);
    escrever("cnpj", d ? R.mascaraCnpj(d) : "");
    o.repintarGuia();
  }
  return {
    cnpjDaEmpresa,
    escolherEmpresa,
    /** Quem autorizou: um nome já usado na empresa traz o telefone. */
    digitouAutorizador() {
      const c = P.get().companies.find((x) => dobrar(x.name) === dobrar(loja.ler().empresa));
      const a = c?.authorizers?.find((x) => dobrar(x.name) === dobrar(ler("autorizador")));
      if (a?.phone) escrever("telefoneAutorizador", PH.mask(a.phone));
    },
    /** Empresa pela sessão: o login informa o nome (sem CNPJ); se bater com uma empresa da lista, já vem escolhida. */
    empresaDaSessao() {
      let n = "";
      try {
        n = JSON.parse(sessionStorage.getItem("cicluz-sync-aba") || "null")?.perfil?.empresa?.nome || "";
      } catch {
        /* sem sessão */
      }
      const achada = n ? R.EMPRESAS.find((c) => dobrar(c.name) === dobrar(n)) : undefined;
      if (achada) {
        escolherEmpresa(achada.name);
        mudar({
          notaEmpresa:
            "Empresa preenchida pela sessão (" +
            achada.name +
            "). Altere somente se o colaborador for de outra empresa do grupo.",
        });
      } else
        mudar({
          notaEmpresa: n
            ? 'A empresa da sessão ("' +
              n +
              '") não está cadastrada nesta tela: selecione a empresa e o CNPJ será preenchido.'
            : "A sessão não informa a empresa: selecione a empresa e o CNPJ será preenchido.",
        });
    },
    /** A empresa e quem autorizou ficam guardados neste aparelho, para a próxima guia. */
    guardarEmpresa(c: GuiaDeExame["company"]) {
      if (!c.name) return;
      P.transact((d) => {
        let x = d.companies.find((y) => dobrar(y.name) === dobrar(c.name));
        if (!x) {
          x = { name: c.name, cnpj: "", authorizers: [] };
          d.companies.push(x);
        }
        if (c.cnpj) x.cnpj = c.cnpj;
        x.authorizers ??= [];
        if (c.authorizer && !x.authorizers.some((a) => dobrar(a.name) === dobrar(c.authorizer)))
          x.authorizers.push({ name: c.authorizer, phone: c.authorizerPhone });
      });
    },
  };
}
