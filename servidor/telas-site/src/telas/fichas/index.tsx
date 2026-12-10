import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { pecasDoSite, site } from "../../site/globais.ts";
import { useLoja } from "../../site/loja.ts";
import { criarVista } from "../../site/vista.ts";
import { criarControle, type Controle } from "./controle.ts";
import { Global } from "./Global.tsx";
import { Perfil } from "./Perfil.tsx";
import { Quadro } from "./Quadro.tsx";
import * as R from "./regras.ts";

// Monta Cadastros Geral Colaboradores › DES - Ficha de Cargos (antes dist/job-profiles.js): o quadro por área, a ficha de cada cargo e
// a Matriz de Exigências, e publica window.CicluzJobCards, que as outras telas leem (Escalas, Contratos, Horas extras, Avaliações e
// o Caixa, que acha o gerente pelo líder direto). daVaga e abrirVaga são da ficha da vaga (Colaboradores e Quadro de Lotação).

function Tela({ ctl }: { ctl: Controle }) {
  const e = useLoja(ctl.loja);
  if (e.tela.tipo === "perfil") {
    const id = e.tela.id;
    const r = ctl.dados().roles.find((x) => x.id === id);
    return r ? <Perfil key={e.geracao} ctl={ctl} r={r} vagaId={e.tela.vagaId || ""} /> : null;
  }
  if (e.tela.tipo === "global") return <Global key={e.geracao} ctl={ctl} e={e} aba={e.tela.aba} />;
  return e.tela.tipo === "quadro" ? <Quadro key="quadro" ctl={ctl} e={e} /> : null;
}

export function montarFichasDeCargos() {
  const pecas = pecasDoSite();
  if (!pecas) return;
  let voltar = () => {};
  const vista = criarVista(pecas, {
    viewId: "job-profiles-view",
    titulo: "DES - Ficha de Cargos",
    tituloCurto: "Ficha de Cargos",
    grupo: "Cadastros Geral Colaboradores",
    voltar: () => voltar(),
    classePainel: "panel",
    classeCorpo: "content profiles-content",
  });
  // A lupa do cabeçalho abre a busca de exigência do quadro (só no quadro por área).
  const lupa = document.createElement("button");
  lupa.className = "shortcut-circle";
  lupa.type = "button";
  lupa.title = "Buscar exigência";
  lupa.setAttribute("aria-label", "Buscar exigência");
  lupa.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>';
  vista.view.querySelector(".shortcut-actions")?.append(lupa);

  const ctl = criarControle(pecas, vista, lupa);
  voltar = ctl.voltar;
  lupa.onclick = ctl.alternarBusca;
  flushSync(() => createRoot(vista.corpo).render(<Tela ctl={ctl} />));
  ctl.semear();

  const w = site();
  w.showJobProfiles = ctl.mostrarQuadro;
  w.CicluzJobCards = {
    card: (sid) => ctl.ficha(sid),
    bySourceId: (sid) => ctl.ficha(sid),
    forJobName(nome) {
      const e = ctl
        .catalogo()
        .find((x) => R.dobrar(x.j.nome) === R.dobrar(nome) || R.dobrar(x.name) === R.dobrar(nome));
      return e
        ? { sourceId: e.sourceId, name: e.name, full: e.j.nome, cbo: e.j.cbo || "", card: ctl.ficha(e.sourceId) }
        : null;
    },
    liderDoCargo(id) {
      const e = ctl.catalogo().find((x) => x.id === id);
      const c = e && ctl.ficha(e.sourceId);
      return (c && c.leaderDirectJobId) || "";
    },
    requirementsOf(sid) {
      const d = ctl.dados();
      const ids = new Set(d.roles.filter((r) => r.sourceId === sid).flatMap((r) => r.required));
      return R.GRUPOS.map(([k, n]) => ({
        group: k,
        name: n,
        items: d.requirements.filter((q) => q.group === k && ids.has(q.id)).map((q) => q.text),
      }));
    },
    showGlobal: ctl.mostrarGlobal,
    daVaga: ctl.daVaga,
    abrirVaga: (postoId) => void ctl.abrirVaga(postoId),
  };
}
