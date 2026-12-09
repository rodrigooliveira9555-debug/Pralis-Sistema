import { PatrimonioDominio as PD, PatrimonioFicha as PF } from "@cicluz/shared";
import { useState } from "react";
import { Interruptor, lerNumero } from "../../componentes/Campos";
import { reduzirFoto } from "../../componentes/foto";
import { Secao } from "../produto/Partes";
import { Bloco, CampoArea, CampoData, CampoLista, CampoNumero, CampoTexto } from "./campos";
import type { Manutencao, Peca } from "./estado";
import type { Ctx } from "./FormBem";

// Bloco 7 do cadastro do bem (P-65): manutenção periódica, histórico de manutenção, inspeções, peças e componentes, patrimônio composto.

const txt = (v: unknown) => (v == null ? "" : String(v));
const nomeDe = (lista: readonly PD.Opcao[], id: unknown) => lista.find(([x]) => x === id)?.[1] ?? "";
const rotuloBem = (b: PD.Bem) => txt(b.nome) + (b.numeroPatrimonio ? " · " + txt(b.numeroPatrimonio) : "");
const meses = (t: string) => (t.trim() === "" ? null : Number(t));

type FormMan = {
  id: string;
  data: string;
  tipo: string;
  descricao: string;
  responsavel: string;
  pecas: string;
  custo: string;
  documentoId: string;
  proxima: string;
  situacao: string;
  erro: string;
};
type FormPeca = Record<string, string> & { id: string; foto: string; erro: string; somenteVer: string };
const CAMPOS_PECA = [
  "nome",
  "codigo",
  "tipo",
  "marca",
  "modelo",
  "serie",
  "quantidade",
  "unidade",
  "valor",
  "situacao",
  "substituidaPor",
  "obs",
  "fornecedorId",
  "grupo",
  "ultimaTroca",
  "intervaloMeses",
  "proximaTroca",
];

export function BlocoManutencao(ctx: Ctx) {
  const { r, mudar, d, bem } = ctx;
  const m = (k: string) => r.man[k] ?? "";
  const mudarMan = (k: string, v: string) => mudar({ man: { ...r.man, [k]: v } });
  const i = (k: string) => r.insp[k] ?? "";
  const mudarInsp = (k: string, v: string) => mudar({ insp: { ...r.insp, [k]: v } });
  const documentos = PD.normalizar(bem).documentos;
  const opcDoc = documentos.map(
    (x) =>
      [x.id, (nomeDe(PD.TIPOS_DOCUMENTO, x.tipo) ? nomeDe(PD.TIPOS_DOCUMENTO, x.tipo) + " — " : "") + x.name] as const,
  );
  const fornecedores = (atual: string) =>
    d.fornecedores
      .filter((x) => x.ativo || x.id === atual)
      .map((x) => [x.id, x.nome + (x.ativo ? "" : " (inativo)")] as const);
  // Próxima manutenção = última + periodicidade (decisão do Rodrigo, 15/11/2026); sem uma das duas, digita-se a data.
  const proximaCalculada = PD.proximaData(r.revisao.ultima, meses(r.revisao.intervaloMeses));
  const mudarRevisao = (rv: Partial<typeof r.revisao>) => {
    const nova = { ...r.revisao, ...rv };
    const calc = PD.proximaData(nova.ultima, meses(nova.intervaloMeses));
    mudar({ revisao: calc ? { ...nova, proxima: calc } : nova });
  };

  /* ---- Histórico de manutenção ---- */
  const [man, setMan] = useState<FormMan | null>(null);
  function salvarMan() {
    if (!man) return;
    const erro = !man.data
      ? "Informe a data da manutenção."
      : !man.tipo
        ? "Escolha o tipo da manutenção."
        : !man.descricao.trim()
          ? "Descreva o serviço."
          : "";
    if (erro) {
      setMan({ ...man, erro });
      return;
    }
    const n: Manutencao = {
      id: man.id || `man-${crypto.randomUUID()}`,
      data: man.data,
      tipo: man.tipo,
      descricao: man.descricao.trim(),
      responsavel: man.responsavel.trim(),
      pecas: man.pecas.trim(),
      custo: lerNumero(man.custo),
      documentoId: man.documentoId,
      proxima: man.proxima,
      situacao: man.situacao,
    };
    const lista = man.id ? r.manutencoes.map((x) => (x.id === man.id ? n : x)) : [...r.manutencoes, n];
    mudar({ manutencoes: lista.sort((a, c) => a.data.localeCompare(c.data)) });
    setMan(null);
  }

  /* ---- Peças e componentes ---- */
  const [peca, setPeca] = useState<FormPeca | null>(null);
  const totais = PD.totaisComponentes(r.pecas);
  const abrirPeca = (p: Peca | null, somenteVer = false) =>
    setPeca({
      ...Object.fromEntries(
        CAMPOS_PECA.map((k) => [
          k,
          k === "quantidade" ? txt(p?.[k] ?? 1) : k === "situacao" ? txt(p?.[k] ?? "ativo") : txt(p?.[k] ?? ""),
        ]),
      ),
      grupo: p && p["grupoDespesaId"] ? txt(p["grupoDespesaId"]) + "|" + txt(p["subgrupoDespesaId"]) : "",
      valor: p && p["valor"] != null ? txt(p["valor"]).replace(".", ",") : "",
      id: p ? txt(p.id) : "",
      foto: txt(p?.["foto"] ?? ""),
      erro: "",
      somenteVer: somenteVer ? "1" : "",
    });
  const opcGrupo: [string, string][] = [];
  for (const g of d.gruposDespesa) {
    const meu = peca && peca["grupo"]?.split("|")[0] === g.id;
    if (g.ativo || meu) opcGrupo.push([g.id + "|", g.nome]);
    for (const s of g.subgrupos)
      if ((g.ativo && s.ativo) || (meu && peca?.["grupo"] === g.id + "|" + s.id))
        opcGrupo.push([g.id + "|" + s.id, g.nome + " › " + s.nome]);
  }
  function salvarPeca() {
    if (!peca) return;
    const q = Number(peca["quantidade"]);
    const erro = !(peca["nome"] ?? "").trim()
      ? "Informe o nome da peça."
      : !(Number.isInteger(q) && q >= 1)
        ? "A quantidade deve ser um número inteiro a partir de 1."
        : "";
    if (erro) {
      setPeca({ ...peca, erro });
      return;
    }
    const [grupoDespesaId = "", subgrupoDespesaId = ""] = (peca["grupo"] ?? "").split("|");
    const calc = PD.proximaData(peca["ultimaTroca"], meses(peca["intervaloMeses"] ?? ""));
    const n: Peca = {
      ...(r.pecas.find((x) => x.id === peca.id) ?? {}),
      id: peca.id || `peca-tmp-${crypto.randomUUID()}`,
      nome: (peca["nome"] ?? "").trim(),
      codigo: (peca["codigo"] ?? "").trim(),
      tipo: (peca["tipo"] ?? "").trim(),
      marca: (peca["marca"] ?? "").trim(),
      modelo: (peca["modelo"] ?? "").trim(),
      serie: (peca["serie"] ?? "").trim(),
      quantidade: q,
      unidade: peca["unidade"],
      valor: lerNumero(peca["valor"] ?? ""),
      situacao: peca["situacao"],
      substituidaPor: (peca["substituidaPor"] ?? "").trim(),
      obs: (peca["obs"] ?? "").trim(),
      fornecedorId: peca["fornecedorId"],
      grupoDespesaId,
      subgrupoDespesaId,
      ultimaTroca: peca["ultimaTroca"],
      intervaloMeses: peca["intervaloMeses"],
      proximaTroca: calc || peca["proximaTroca"],
      foto: peca.foto || null,
    };
    mudar({ pecas: peca.id ? r.pecas.map((x) => (x.id === peca.id ? n : x)) : [...r.pecas, n] });
    setPeca(null);
  }
  const [confirmarPeca, setConfirmarPeca] = useState("");

  /* ---- Patrimônio composto ---- */
  const [msgVinc, setMsgVinc] = useState("");
  const outros = d.bens.filter(
    (x) => x.id !== bem.id && !r.vinculados.includes(txt(x.id)) && !(bem.id && PD.criaCiclo(d.bens, bem.id, [x.id])),
  );

  const ver = Boolean(peca?.somenteVer);
  return (
    <Bloco
      titulo="7. Manutenção periódica"
      chave="Informar manutenção periódica?"
      ligado={r.chManut}
      aoMudar={(v) => mudar({ chManut: v })}
    >
      <Secao titulo="Manutenção">
        <Interruptor rotulo="Exige manutenção periódica?" ligado={r.exige} aoMudar={(v) => mudar({ exige: v })} />
        {r.exige ? (
          <>
            <CampoLista
              rotulo="Tipo de manutenção"
              valor={m("tipo")}
              vazio="Selecione"
              opcoes={PD.TIPOS_MANUTENCAO}
              aoMudar={(v) => mudarMan("tipo", v)}
            />
            <CampoNumero
              rotulo="Periodicidade — a cada (meses)"
              inteiro
              placeholder="Ex.: 6"
              valor={r.revisao.intervaloMeses}
              aoMudar={(v) => mudarRevisao({ intervaloMeses: v })}
            />
            <CampoData
              rotulo="Data da última manutenção"
              valor={r.revisao.ultima}
              aoMudar={(v) => mudarRevisao({ ultima: v })}
            />
            <CampoData
              rotulo="Próxima manutenção prevista"
              dica="Calculada pela última manutenção e pela periodicidade; sem elas, digite a data."
              somenteLer={Boolean(proximaCalculada)}
              valor={r.revisao.proxima}
              aoMudar={(v) => mudarRevisao({ proxima: v })}
            />
            <CampoTexto
              rotulo="Responsável pela manutenção"
              valor={m("responsavel")}
              aoMudar={(v) => mudarMan("responsavel", v)}
            />
            <CampoLista
              rotulo="Fornecedor ou prestador"
              valor={m("fornecedorId")}
              vazio="Sem fornecedor ou prestador"
              opcoes={fornecedores(m("fornecedorId"))}
              aoMudar={(v) => mudarMan("fornecedorId", v)}
            />
            <CampoNumero
              rotulo="Custo estimado (R$)"
              placeholder="0,00"
              valor={m("custoEstimado")}
              aoMudar={(v) => mudarMan("custoEstimado", v)}
            />
            <CampoArea rotulo="Observações" valor={m("obs")} aoMudar={(v) => mudarMan("obs", v)} />
          </>
        ) : null}
      </Secao>
      <Secao titulo="Histórico de manutenção" sub="O histórico só mostra o que for lançado aqui: nada é inventado.">
        {r.manutencoes.length ? (
          <ul className="lista" aria-label="Histórico de manutenção">
            {r.manutencoes.map((x) => {
              const doc = documentos.find((y) => y.id === x.documentoId);
              return (
                <li key={x.id} className="item">
                  <div className="item-principal">
                    <strong>
                      {PF.dataBR(x.data)} — {nomeDe(PD.TIPOS_MANUTENCAO, x.tipo)}
                    </strong>
                    <small>
                      {[
                        x.descricao,
                        x.responsavel,
                        x.pecas,
                        x.custo != null ? PF.dinheiro(x.custo) : "",
                        doc ? doc.name : "",
                        x.proxima ? "próxima " + PF.dataBR(x.proxima) : "",
                        nomeDe(PD.SITUACOES_MANUTENCAO, x.situacao),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </div>
                  <div className="item-acoes">
                    <button
                      type="button"
                      className="botao"
                      aria-label={`Editar manutenção de ${PF.dataBR(x.data)}`}
                      onClick={() =>
                        setMan({ ...x, custo: x.custo != null ? String(x.custo).replace(".", ",") : "", erro: "" })
                      }
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="botao botao-perigo"
                      aria-label={`Remover manutenção de ${PF.dataBR(x.data)}`}
                      onClick={() => mudar({ manutencoes: r.manutencoes.filter((y) => y.id !== x.id) })}
                    >
                      Remover
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="texto-suave">Nenhuma manutenção registrada.</p>
        )}
        {man ? (
          <div
            className="bloco-bem-item"
            role="group"
            aria-label={man.id ? "Editar manutenção" : "Registrar manutenção"}
          >
            <strong>{man.id ? "Editar manutenção" : "Registrar manutenção"}</strong>
            {man.erro ? (
              <p className="aviso aviso-erro" role="alert">
                {man.erro}
              </p>
            ) : null}
            <CampoData rotulo="Data *" valor={man.data} aoMudar={(v) => setMan({ ...man, data: v })} />
            <CampoLista
              rotulo="Tipo *"
              valor={man.tipo}
              vazio="Selecione"
              opcoes={PD.TIPOS_MANUTENCAO}
              aoMudar={(v) => setMan({ ...man, tipo: v })}
            />
            <CampoArea
              rotulo="Descrição do serviço *"
              valor={man.descricao}
              aoMudar={(v) => setMan({ ...man, descricao: v })}
            />
            <CampoTexto
              rotulo="Responsável"
              valor={man.responsavel}
              aoMudar={(v) => setMan({ ...man, responsavel: v })}
            />
            <CampoTexto
              rotulo="Peças substituídas"
              max={200}
              placeholder="Peças trocadas neste serviço"
              valor={man.pecas}
              aoMudar={(v) => setMan({ ...man, pecas: v })}
            />
            <CampoNumero
              rotulo="Custo (R$)"
              placeholder="0,00"
              valor={man.custo}
              aoMudar={(v) => setMan({ ...man, custo: v })}
            />
            <CampoLista
              rotulo="Documento"
              valor={opcDoc.some(([k]) => k === man.documentoId) ? man.documentoId : ""}
              vazio={documentos.length ? "Sem documento" : "Anexe em Aquisição › Documentos"}
              opcoes={opcDoc}
              aoMudar={(v) => setMan({ ...man, documentoId: v })}
            />
            <CampoData
              rotulo="Próxima manutenção"
              valor={man.proxima}
              aoMudar={(v) => setMan({ ...man, proxima: v })}
            />
            <CampoLista
              rotulo="Situação"
              valor={man.situacao}
              opcoes={PD.SITUACOES_MANUTENCAO}
              aoMudar={(v) => setMan({ ...man, situacao: v })}
            />
            <div className="botoes">
              <button type="button" className="botao" onClick={() => setMan(null)}>
                Cancelar
              </button>
              <button type="button" className="botao botao-cheio" onClick={salvarMan}>
                Salvar manutenção
              </button>
            </div>
          </div>
        ) : (
          <div className="botoes">
            <button
              type="button"
              className="botao"
              onClick={() =>
                setMan({
                  id: "",
                  data: "",
                  tipo: "",
                  descricao: "",
                  responsavel: "",
                  pecas: "",
                  custo: "",
                  documentoId: "",
                  proxima: "",
                  situacao: "realizada",
                  erro: "",
                })
              }
            >
              Registrar manutenção
            </button>
          </div>
        )}
      </Secao>
      <Secao titulo="Inspeções e conformidade">
        <Interruptor
          rotulo="Necessita inspeção periódica?"
          ligado={r.inspPossui}
          aoMudar={(v) => mudar({ inspPossui: v })}
        />
        {r.inspPossui ? (
          <>
            <CampoTexto
              rotulo="Tipo de inspeção"
              max={80}
              placeholder="Ex.: vaso de pressão, extintores, elétrica"
              valor={i("tipo")}
              aoMudar={(v) => mudarInsp("tipo", v)}
            />
            <CampoData rotulo="Última inspeção" valor={i("ultima")} aoMudar={(v) => mudarInsp("ultima", v)} />
            <CampoData rotulo="Próxima inspeção" valor={i("proxima")} aoMudar={(v) => mudarInsp("proxima", v)} />
            <CampoLista
              rotulo="Resultado"
              valor={i("resultado")}
              vazio="Selecione"
              opcoes={PD.RESULTADOS_INSPECAO}
              aoMudar={(v) => mudarInsp("resultado", v)}
            />
            <CampoTexto rotulo="Responsável" valor={i("responsavel")} aoMudar={(v) => mudarInsp("responsavel", v)} />
            <CampoLista
              rotulo="Documento comprobatório"
              valor={opcDoc.some(([k]) => k === i("documentoId")) ? i("documentoId") : ""}
              vazio={documentos.length ? "Sem documento" : "Anexe em Aquisição › Documentos"}
              opcoes={opcDoc}
              aoMudar={(v) => mudarInsp("documentoId", v)}
            />
            <CampoArea rotulo="Observações" valor={i("obs")} aoMudar={(v) => mudarInsp("obs", v)} />
          </>
        ) : null}
      </Secao>
      <Secao
        titulo="Peças e componentes"
        sub={`${totais.tipos} tipo(s) de componente · ${totais.unidades} unidade(s) de peças · ${totais.ativos} ativo(s)${totais.substituidos ? ` · ${totais.substituidos} substituído(s)` : ""}`}
      >
        {r.pecas.length ? (
          <ul className="lista" aria-label="Peças e componentes">
            {r.pecas.map((p) => (
              <li key={p.id} className="item">
                <div className="item-principal">
                  <strong>
                    {txt(p.nome)}
                    {p["codigo"] ? ` (${txt(p["codigo"])})` : ""}
                  </strong>
                  <small>
                    {[
                      txt(p["tipo"]),
                      txt(p["marca"]),
                      txt(p["modelo"]),
                      txt(p["quantidade"] ?? 1) + (p["unidade"] ? " " + txt(p["unidade"]) : ""),
                      p["valor"] != null
                        ? PF.dinheiro(p["valor"]) +
                          " cada = " +
                          PF.dinheiro(PD.totalPeca({ valor: p["valor"], quantidade: p["quantidade"] }))
                        : "",
                      p["proximaTroca"] ? "substituir em " + PF.dataBR(p["proximaTroca"]) : "",
                      nomeDe(PD.SITUACOES_PECA, p["situacao"] || "ativo"),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </div>
                <div className="item-acoes">
                  <button
                    type="button"
                    className="botao"
                    aria-label={`Visualizar peça ${txt(p.nome)}`}
                    onClick={() => abrirPeca(p, true)}
                  >
                    Ver
                  </button>
                  <button
                    type="button"
                    className="botao"
                    aria-label={`Editar peça ${txt(p.nome)}`}
                    onClick={() => abrirPeca(p)}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="botao botao-perigo"
                    aria-label={`Remover peça ${txt(p.nome)}`}
                    onClick={() => {
                      if (confirmarPeca !== p.id) return setConfirmarPeca(p.id);
                      setConfirmarPeca("");
                      mudar({ pecas: r.pecas.filter((x) => x.id !== p.id) });
                    }}
                  >
                    {confirmarPeca === p.id ? "Confirmar remoção" : "Remover"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="texto-suave">
            Nenhuma peça cadastrada. Adicione carregador, memória, motor, correias, sensores e o que mais fizer parte do
            bem.
          </p>
        )}
        {peca ? (
          <div
            className="bloco-bem-item"
            role="group"
            aria-label={ver ? "Peça" : peca.id ? "Editar peça" : "Nova peça"}
          >
            <fieldset className="campos-so-ver" disabled={ver}>
              <strong>{ver ? "Peça — " + (peca["nome"] ?? "") : peca.id ? "Editar peça" : "Nova peça"}</strong>
              {peca.erro ? (
                <p className="aviso aviso-erro" role="alert">
                  {peca.erro}
                </p>
              ) : null}
              <CampoTexto
                rotulo="Peça *"
                placeholder="Ex.: SSD, correia, resistência"
                valor={peca["nome"] ?? ""}
                aoMudar={(v) => setPeca({ ...peca, nome: v })}
              />
              <CampoTexto
                rotulo="Código"
                max={40}
                valor={peca["codigo"] ?? ""}
                aoMudar={(v) => setPeca({ ...peca, codigo: v })}
              />
              <CampoTexto
                rotulo="Tipo"
                max={60}
                placeholder="Ex.: memória, motor, sensor"
                valor={peca["tipo"] ?? ""}
                aoMudar={(v) => setPeca({ ...peca, tipo: v })}
              />
              <CampoTexto rotulo="Marca" valor={peca["marca"] ?? ""} aoMudar={(v) => setPeca({ ...peca, marca: v })} />
              <CampoTexto
                rotulo="Modelo"
                valor={peca["modelo"] ?? ""}
                aoMudar={(v) => setPeca({ ...peca, modelo: v })}
              />
              <CampoTexto
                rotulo="Número de série"
                max={60}
                valor={peca["serie"] ?? ""}
                aoMudar={(v) => setPeca({ ...peca, serie: v })}
              />
              <CampoNumero
                rotulo="Quantidade *"
                inteiro
                valor={peca["quantidade"] ?? ""}
                aoMudar={(v) => setPeca({ ...peca, quantidade: v })}
              />
              <CampoLista
                rotulo="Unidade"
                valor={peca["unidade"] ?? ""}
                vazio="Unidade"
                opcoes={d.unidades.map((u) => [u, u] as const)}
                aoMudar={(v) => setPeca({ ...peca, unidade: v })}
              />
              <CampoNumero
                rotulo="Valor unitário"
                placeholder="0,00"
                valor={peca["valor"] ?? ""}
                aoMudar={(v) => setPeca({ ...peca, valor: v })}
              />
              <CampoTexto
                rotulo="Valor total (quantidade × valor unitário)"
                somenteLer
                valor={(() => {
                  const v = lerNumero(peca["valor"] ?? "");
                  const q = Number(peca["quantidade"]);
                  return v != null && Number.isInteger(q) && q >= 1
                    ? PF.dinheiro(PD.totalPeca({ valor: v, quantidade: q }))
                    : "";
                })()}
                aoMudar={() => undefined}
              />
              <CampoLista
                rotulo="Situação"
                valor={peca["situacao"] ?? "ativo"}
                opcoes={PD.SITUACOES_PECA}
                aoMudar={(v) => setPeca({ ...peca, situacao: v })}
              />
              <CampoTexto
                rotulo="Substituída por"
                placeholder="Quando for uma peça substituída: o que a substituiu"
                valor={peca["substituidaPor"] ?? ""}
                aoMudar={(v) => setPeca({ ...peca, substituidaPor: v })}
              />
              <CampoArea rotulo="Observações" valor={peca["obs"] ?? ""} aoMudar={(v) => setPeca({ ...peca, obs: v })} />
              <CampoLista
                rotulo="Fornecedor"
                valor={peca["fornecedorId"] ?? ""}
                vazio={d.fornecedores.length ? "Sem fornecedor" : "Cadastre em MER - Fornecedores"}
                opcoes={fornecedores(peca["fornecedorId"] ?? "")}
                aoMudar={(v) => setPeca({ ...peca, fornecedorId: v })}
              />
              <CampoLista
                rotulo="Grupo de despesas"
                dica="Ao lançar a despesa desta peça, é este o grupo que deve vir preenchido."
                valor={peca["grupo"] ?? ""}
                vazio="Sem grupo"
                opcoes={opcGrupo}
                aoMudar={(v) => setPeca({ ...peca, grupo: v })}
              />
              <CampoData
                rotulo="Última troca"
                valor={peca["ultimaTroca"] ?? ""}
                aoMudar={(v) => setPeca({ ...peca, ultimaTroca: v })}
              />
              <CampoNumero
                rotulo="A cada (meses)"
                inteiro
                placeholder="Ex.: 6"
                valor={peca["intervaloMeses"] ?? ""}
                aoMudar={(v) => setPeca({ ...peca, intervaloMeses: v })}
              />
              <CampoData
                rotulo="Substituir em"
                somenteLer={Boolean(PD.proximaData(peca["ultimaTroca"], meses(peca["intervaloMeses"] ?? "")))}
                valor={
                  PD.proximaData(peca["ultimaTroca"], meses(peca["intervaloMeses"] ?? "")) ||
                  (peca["proximaTroca"] ?? "")
                }
                aoMudar={(v) => setPeca({ ...peca, proximaTroca: v })}
              />
              <div className="campo">
                <span className="rotulo">Foto da peça</span>
                {peca.foto ? (
                  <img className="foto-previa" src={peca.foto} alt={`Foto de ${peca["nome"] ?? "peça"}`} />
                ) : (
                  <small className="campo-dica">Adicione uma imagem da peça (opcional).</small>
                )}
                {ver ? null : (
                  <div className="botoes">
                    <label className="botao">
                      {peca.foto ? "Trocar foto" : "Adicionar foto"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="escondido"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          if (f)
                            void reduzirFoto(f).then(
                              (u) => setPeca((p) => (p ? { ...p, foto: u } : p)),
                              (err: Error) => setPeca((p) => (p ? { ...p, erro: err.message } : p)),
                            );
                        }}
                      />
                    </label>
                    {peca.foto ? (
                      <button type="button" className="botao" onClick={() => setPeca({ ...peca, foto: "" })}>
                        Tirar foto
                      </button>
                    ) : null}
                  </div>
                )}
              </div>
            </fieldset>
            <div className="botoes">
              <button type="button" className="botao" onClick={() => setPeca(null)}>
                {ver ? "Fechar" : "Cancelar"}
              </button>
              {ver ? null : (
                <button type="button" className="botao botao-cheio" onClick={salvarPeca}>
                  Salvar peça
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="botoes">
            <button type="button" className="botao" onClick={() => abrirPeca(null)}>
              Adicionar peça
            </button>
          </div>
        )}
      </Secao>
      <Secao titulo="Patrimônio composto">
        <Interruptor
          rotulo="Este patrimônio é composto por outros bens?"
          ligado={r.composto}
          aoMudar={(v) => mudar({ composto: v })}
        />
        <p className="texto-suave">Ex.: computador com monitor e periféricos, linha de produção, conjunto de móveis.</p>
        {r.composto ? (
          <>
            <CampoLista
              rotulo="Vincular patrimônio"
              valor=""
              vazio={outros.length ? "Selecione o patrimônio" : "Nenhum outro patrimônio disponível"}
              opcoes={outros
                .sort((a, c) => txt(a.nome).localeCompare(txt(c.nome), "pt-BR"))
                .map((x) => [txt(x.id), rotuloBem(x)] as const)}
              aoMudar={(v) => {
                setMsgVinc("");
                if (!v) return;
                if (bem.id && PD.criaCiclo(d.bens, bem.id, [v]))
                  return setMsgVinc("Vínculo circular: esse patrimônio já contém este.");
                if (!r.vinculados.includes(v)) mudar({ vinculados: [...r.vinculados, v] });
              }}
            />
            {msgVinc ? (
              <p className="aviso aviso-erro" role="alert">
                {msgVinc}
              </p>
            ) : null}
            <ul className="lista" aria-label="Patrimônios vinculados">
              {r.vinculados.map((vid) => {
                const x = d.porId.get(vid);
                return (
                  <li key={vid} className="item">
                    <div className="item-principal">
                      <strong>{x ? rotuloBem(x) : "Patrimônio não encontrado"}</strong>
                    </div>
                    <div className="item-acoes">
                      <button
                        type="button"
                        className="botao"
                        aria-label={`Desvincular ${txt(x?.nome)}`}
                        onClick={() => mudar({ vinculados: r.vinculados.filter((y) => y !== vid) })}
                      >
                        Desvincular
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="texto-suave">
              Cada bem vinculado continua com a sua identificação e o seu valor: o valor dele não soma ao deste
              patrimônio (sem dupla contagem).
            </p>
          </>
        ) : null}
      </Secao>
    </Bloco>
  );
}
