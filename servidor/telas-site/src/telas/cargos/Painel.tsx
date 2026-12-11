import { useState } from "react";
import type { VagasDoCargo } from "@cicluz/shared/dp/lotacao.ts";
import { Atalho, ComoFunciona } from "../../componentes/PainelDaTela.tsx";
import { LinhaLista, Numero } from "../../componentes/LinhaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import * as A from "../../site/atalhos.ts";
import * as R from "./regras.ts";
import type { CargoDaLista } from "./site.ts";

// O topo e o pé da lista DES - Cargos C/Salários (10/12/2026, pedido do Marco: telas do DP mais ricas): o passo a passo do cargo até a
// carreira, com atalho para cada tela; o Resumo (ativos, faixa de salário, sem CBO, sem salário, vagas × pessoas); e, depois da
// lista, as faixas de salário por categoria. Tudo só leitura: o salário continua vindo da Atualização Salários.

export type Vagas =
  { tipo: "lendo" } | { tipo: "pronto"; porCargo: Map<string, VagasDoCargo> } | { tipo: "falha"; erro: string };

export function PassoAPasso({ vazio }: { vazio: boolean }) {
  const [aberto, setAberto] = useState<boolean | null>(null);
  const mostrar = aberto ?? vazio;
  return (
    <ComoFunciona
      id="cargos-como-funciona"
      aberto={mostrar}
      alternar={() => setAberto(!mostrar)}
      passos={[
        {
          icone: "pessoa",
          titulo: "Cadastre o cargo",
          texto:
            'Aqui, em "Novo Cargo": nome, categoria, CBO e identificador. Desativar guarda o histórico e os salários.',
        },
        {
          icone: "dinheiro",
          titulo: "Defina o salário pela vigência",
          texto: "Na Atualização Salários (dissídio): cada atualização vale a partir de uma data e não muda depois.",
          atalho: <Atalho rotulo="Abrir Atualização Salários" abrir={A.abrirAtualizacaoSalarios()} />,
        },
        {
          icone: "setor",
          titulo: "Ponha o cargo no setor, com as vagas",
          texto: "No Organograma Multifuncional, na janela do cargo: o horário, a contratação e as vagas previstas.",
          atalho: <Atalho rotulo="Abrir Organograma" abrir={A.abrirOrganograma()} />,
        },
        {
          icone: "ficha",
          titulo: "Preencha a ficha do cargo",
          texto: "Na Ficha de Cargos: missão, exigências, entregas, rotina e riscos do PGR.",
          atalho: <Atalho rotulo="Abrir Ficha de Cargos" abrir={A.abrirFichaDeCargos()} />,
        },
        {
          icone: "escada",
          titulo: "Monte a carreira",
          texto:
            "No Plano de Cargos: os degraus (ex.: Padeiro I, II e III), a faixa de referência e a regra para subir.",
          atalho: <Atalho rotulo="Abrir Plano de Cargos" abrir={A.abrirPlanoCargos()} />,
        },
      ]}
    />
  );
}

export function Resumo({ ativos, inativos, vagas }: { ativos: CargoDaLista[]; inativos: number; vagas: Vagas }) {
  const r = R.resumoDosCargos(ativos, inativos);
  const total = { previstas: 0, ocupadas: 0, faltam: 0, acima: 0, semVaga: [] as string[] };
  if (vagas.tipo === "pronto")
    for (const c of ativos) {
      const v = vagas.porCargo.get(R.idDoCargo(c));
      if (!v || !v.previstas) total.semVaga.push(c.j.nome);
      total.previstas += v?.previstas ?? 0;
      total.ocupadas += v?.ocupadas ?? 0;
      total.faltam += v?.faltam ?? 0;
      total.acima += v?.acima ?? 0;
    }
  // Falta e sobra vêm posto a posto: uma não cobre a outra.
  const { faltam, acima } = total;
  return (
    <SecaoLista titulo="Resumo">
      <LinhaLista
        icone="pessoa"
        titulo="Cargos ativos"
        texto={
          r.categorias.length +
          (r.categorias.length === 1 ? " categoria" : " categorias") +
          (r.inativos ? " · " + r.inativos + (r.inativos === 1 ? " inativo guardado" : " inativos guardados") : "")
        }
        direita={<Numero valor={r.ativos} />}
      />
      <LinhaLista
        icone="dinheiro"
        titulo="Faixa de salário"
        texto="Do menor ao maior salário de referência vigente. O valor muda na Atualização Salários."
        direita={<Numero valor={R.textoDaFaixa(r.faixa)} />}
      />
      <LinhaLista
        icone="pessoas"
        titulo="Pessoas nas vagas"
        texto={
          vagas.tipo === "lendo"
            ? "Lendo as vagas…"
            : vagas.tipo === "falha"
              ? vagas.erro
              : (faltam ? "Faltam " + faltam + ". " : "") +
                (acima ? acima + " acima do previsto. " : "") +
                (total.semVaga.length
                  ? "Sem vaga prevista: " + R.algunsNomes(total.semVaga) + "."
                  : "Todos os cargos ativos têm vaga prevista.")
        }
        direita={
          vagas.tipo === "pronto" ? (
            <Numero valor={total.ocupadas + " de " + total.previstas} alerta={faltam > 0 || acima > 0} />
          ) : null
        }
      />
      <LinhaLista
        icone="alerta"
        titulo="Sem CBO"
        texto={r.semCbo.length ? R.algunsNomes(r.semCbo) : "Todos os cargos ativos têm o código CBO."}
        direita={<Numero valor={r.semCbo.length} alerta={r.semCbo.length > 0} />}
      />
      <LinhaLista
        icone="alerta"
        titulo="Sem salário"
        texto={r.semSalario.length ? R.algunsNomes(r.semSalario) : "Todos os cargos ativos têm salário de referência."}
        direita={<Numero valor={r.semSalario.length} alerta={r.semSalario.length > 0} />}
      />
    </SecaoLista>
  );
}

/** Depois da lista: o salário de cada categoria (um valor ou do menor ao maior) e os cargos dela. */
export function FaixasPorCategoria({ ativos }: { ativos: CargoDaLista[] }) {
  const { categorias } = R.resumoDosCargos(ativos, 0);
  if (!categorias.length) return null;
  return (
    <SecaoLista
      titulo="Faixa de salário por categoria"
      contagem={{ total: categorias.length, um: "categoria", varios: "categorias" }}
    >
      {categorias.map((c) => (
        <LinhaLista
          key={c.categoria}
          icone="dinheiro"
          titulo={c.categoria}
          texto={
            c.cargos.length +
            (c.cargos.length === 1 ? " cargo: " : " cargos: ") +
            R.algunsNomes(c.cargos, 6) +
            (c.semSalario ? " · " + c.semSalario + " sem salário" : "")
          }
          direita={<Numero valor={R.textoDaFaixa(c.faixa)} alerta={c.semSalario > 0} />}
        />
      ))}
    </SecaoLista>
  );
}
