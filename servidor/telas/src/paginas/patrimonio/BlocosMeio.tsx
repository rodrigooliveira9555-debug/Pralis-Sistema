import { PatrimonioDominio as PD, PatrimonioFicha as PF } from "@cicluz/shared";
import { useState } from "react";
import { Interruptor, lerNumero } from "../../componentes/Campos";
import { Secao } from "../produto/Partes";
import { Bloco, CampoArea, CampoData, CampoLista, CampoNumero, CampoTexto } from "./campos";
import type { Ctx } from "./FormBem";

// Blocos 2 a 5 do cadastro do bem (P-65): dados técnicos, características, aquisição (garantia e seguro) e depreciação.

const txt = (v: unknown) => (v == null ? "" : String(v));
const nomeDe = (lista: readonly PD.Opcao[], id: unknown) => lista.find(([x]) => x === id)?.[1] ?? "";
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/* ---------------------------------------- 2. Dados técnicos ---------------------------------------- */
export function BlocoTecnico(ctx: Ctx) {
  const { r, mudar, d, bem } = ctx;
  const ok = PD.camposTecnicos(r.categoria).filter((k) => !PD.TECNICAS_OCULTAS.includes(k));
  const tec = (k: string) => r.tecnicas[k] ?? "";
  const mudarTec = (k: string, v: string) => mudar({ tecnicas: { ...r.tecnicas, [k]: v } });
  const rotuloTec = (k: string) => nomeDe(PD.TECNICAS, k);
  const opVolt: [string, string][] = PD.VOLTAGENS.map((x) => [x, x]);
  if (tec("voltagem") && !PD.VOLTAGENS.includes(tec("voltagem")))
    opVolt.push([tec("voltagem"), tec("voltagem") + " (cadastro anterior)"]);
  const utCat = PD.CATEGORIAS_UTENSILIO.includes(r.categoria);
  const mostraMedidas = utCat || Boolean(bem.medidas);
  const outros = d.bens.filter((x) => x.id !== bem.id);
  const equipamentos = outros
    .filter(
      (x) =>
        PD.CATEGORIAS_PRODUCAO.includes(txt(x.categoria)) && x.ativo !== false && x.situacaoPatrimonial !== "baixado",
    )
    .sort((a, c) => txt(a.nome).localeCompare(txt(c.nome), "pt-BR"));
  const utensilios = outros
    .filter((x) => PD.CATEGORIAS_UTENSILIO.includes(txt(x.categoria)) && x.ativo !== false)
    .sort((a, c) => txt(a.nome).localeCompare(txt(c.nome), "pt-BR"));
  const ficha = obj(bem["fichaTecnica"]);
  const escolhidos = r.equipamentos ?? [];
  return (
    <Bloco
      titulo="2. Dados técnicos"
      chave="Informar dados técnicos?"
      ligado={r.espec}
      aoMudar={(v) => mudar({ espec: v })}
    >
      {ok.includes("fabricante") ? (
        <Secao titulo="Identificação técnica">
          <CampoTexto
            rotulo={rotuloTec("fabricante")}
            max={120}
            valor={tec("fabricante")}
            aoMudar={(v) => mudarTec("fabricante", v)}
          />
        </Secao>
      ) : null}
      <Secao titulo="Energia e consumo">
        {ok.includes("voltagem") || r.energia !== "nenhuma" ? (
          <CampoLista
            rotulo={rotuloTec("voltagem")}
            valor={tec("voltagem")}
            vazio="Selecione a voltagem"
            opcoes={opVolt}
            aoMudar={(v) => mudarTec("voltagem", v)}
          />
        ) : null}
        <CampoLista
          rotulo="Tipo de Energia"
          valor={r.energia}
          opcoes={[["nenhuma", "Não utiliza energia"], ...PD.TIPOS_ENERGIA]}
          aoMudar={(v) => mudar({ energia: v })}
        />
        {r.energia === "gas" ? (
          <>
            <CampoNumero
              rotulo="Consumo de gás por hora"
              placeholder="Ex.: 1,5"
              dica="A unidade fica junto do valor; o sistema não converte entre unidades."
              valor={r.gasValor}
              aoMudar={(v) => mudar({ gasValor: v })}
            />
            <CampoLista
              rotulo="Unidade do consumo de gás"
              valor={r.gasUn}
              vazio="Unidade"
              opcoes={PD.UNIDADES_GAS}
              aoMudar={(v) => mudar({ gasUn: v })}
            />
          </>
        ) : null}
        {r.energia === "eletrica" ? (
          <>
            <CampoNumero
              rotulo="Potência Elétrica (W)"
              placeholder="Ex.: 2000"
              dica="Potência em watts (W). Só informativa: não é o consumo e não gera custo."
              valor={r.potW}
              aoMudar={(v) => mudar({ potW: v })}
            />
            <CampoNumero
              rotulo="Consumo elétrico por hora (kWh)"
              placeholder="Ex.: 1,5"
              dica="Quanto o equipamento gasta em 1 hora de uso. É o que entra no custo de energia da ficha técnica."
              valor={r.kwh}
              aoMudar={(v) => mudar({ kwh: v })}
            />
          </>
        ) : null}
        {r.energia === "solar" ? (
          <p className="texto-suave">Energia solar selecionada. O sistema não calcula geração nem consumo solar.</p>
        ) : null}
      </Secao>
      <Secao titulo="Outras informações técnicas">
        <p className="texto-suave">
          {r.categoria
            ? `Outros dados técnicos de ${nomeDe(PD.CATEGORIAS_TODAS, r.categoria) || "a categoria"}.`
            : "Escolha a categoria (bloco 1, Outras informações) para ver os dados técnicos que se aplicam."}
        </p>
        {ok.includes("frequencia") ? (
          <CampoTexto
            rotulo={rotuloTec("frequencia")}
            max={120}
            valor={tec("frequencia")}
            aoMudar={(v) => mudarTec("frequencia", v)}
          />
        ) : null}
        {ok.includes("especificacoes") ? (
          <CampoArea
            rotulo={rotuloTec("especificacoes")}
            valor={tec("especificacoes")}
            aoMudar={(v) => mudarTec("especificacoes", v)}
          />
        ) : null}
        {ok.includes("observacoes") ? (
          <CampoArea
            rotulo={rotuloTec("observacoes")}
            valor={tec("observacoes")}
            aoMudar={(v) => mudarTec("observacoes", v)}
          />
        ) : null}
      </Secao>
      <Secao titulo="Ficha Técnica do Equipamento">
        <p className="texto-suave">
          {ficha["id"] ? txt(ficha["name"]) || "ficha técnica" : "Nenhuma ficha técnica anexada."} O documento é anexado
          no formulário do site.
        </p>
        {ctx.novo ? null : (
          <div className="botoes">
            <button type="button" className="botao" onClick={ctx.abrirNoSite}>
              Fotos, documentos e áudio
            </button>
          </div>
        )}
      </Secao>
      {mostraMedidas ? (
        <Secao
          titulo="Medidas para a produção"
          sub="Medidas úteis do utensílio (forma, assadeira) usadas pela Produção."
        >
          <CampoNumero rotulo="Largura (cm)" placeholder="cm" valor={r.larg} aoMudar={(v) => mudar({ larg: v })} />
          <CampoNumero rotulo="Comprimento (cm)" placeholder="cm" valor={r.comp} aoMudar={(v) => mudar({ comp: v })} />
          {utCat ? (
            <div className="campo" role="group" aria-label="Equipamentos em que este utensílio entra">
              <span className="rotulo">Em quais equipamentos ele entra?</span>
              {equipamentos.length ? (
                equipamentos.map((x) => (
                  <label key={txt(x.id)} className="marcar">
                    <input
                      type="checkbox"
                      checked={escolhidos.includes(txt(x.id))}
                      onChange={(e) =>
                        mudar({
                          equipamentos: e.target.checked
                            ? [...escolhidos, txt(x.id)]
                            : escolhidos.filter((y) => y !== x.id),
                        })
                      }
                    />
                    <span>
                      {txt(x.nome)}
                      {x.numeroPatrimonio ? " · " + txt(x.numeroPatrimonio) : ""}
                    </span>
                  </label>
                ))
              ) : (
                <p className="texto-suave">Nenhum equipamento de produção cadastrado ainda.</p>
              )}
            </div>
          ) : null}
          {utCat ? (
            <>
              <span className="rotulo">Equivalência com outros utensílios</span>
              {r.equivs.map((e, i) => (
                <div key={i} className="bloco-bem-item" role="group" aria-label={`Equivalência ${i + 1}`}>
                  <strong>Equivalência {i + 1}</strong>
                  <CampoNumero
                    rotulo="1 deste vale *"
                    placeholder="Ex.: 2"
                    valor={e.quantidade}
                    aoMudar={(v) => mudar({ equivs: r.equivs.map((x, k) => (k === i ? { ...x, quantidade: v } : x)) })}
                  />
                  <CampoLista
                    rotulo="Do utensílio *"
                    valor={e.utensilioId}
                    vazio={utensilios.length ? "Escolha o utensílio" : "Nenhum outro utensílio cadastrado"}
                    opcoes={utensilios.map(
                      (x) =>
                        [txt(x.id), txt(x.nome) + (x.numeroPatrimonio ? " · " + txt(x.numeroPatrimonio) : "")] as const,
                    )}
                    aoMudar={(v) => mudar({ equivs: r.equivs.map((x, k) => (k === i ? { ...x, utensilioId: v } : x)) })}
                  />
                  <button
                    type="button"
                    className="botao botao-perigo"
                    onClick={() => mudar({ equivs: r.equivs.filter((_, k) => k !== i) })}
                  >
                    Excluir equivalência
                  </button>
                </div>
              ))}
              <div className="botoes">
                <button
                  type="button"
                  className="botao"
                  onClick={() => mudar({ equivs: [...r.equivs, { utensilioId: "", quantidade: "" }] })}
                >
                  Adicionar equivalência
                </button>
              </div>
              <p className="texto-suave">
                Ex.: 1 assadeira 60x70 = 2 assadeiras 35x70. Assim, o forno que leva 8 de 60x70 também vale como 16 de
                35x70.
              </p>
            </>
          ) : null}
        </Secao>
      ) : null}
    </Bloco>
  );
}

/* ---------------------------------------- 3. Características ---------------------------------------- */
/** Tipo de material: lista agrupada por família, mais "Outro material" (texto livre). Materiais extras de cadastros antigos aparecem como etiquetas que se podem remover. */
function Material({ materiais, aoMudar }: { materiais: string[]; aoMudar: (m: string[]) => void }) {
  const todos = PD.MATERIAIS.flatMap(([, l]) => l);
  const achar = (m: string) => todos.find((x) => x.toLowerCase() === m.toLowerCase());
  const principal = materiais[0] ?? "";
  const extras = materiais.slice(1);
  const [outro, setOutro] = useState(Boolean(principal && !achar(principal)));
  const escolhido = outro ? "__outro__" : principal ? (achar(principal) ?? "") : "";
  return (
    <div className="campo">
      <label className="rotulo" htmlFor="material-bem">
        Tipo de material
      </label>
      <select
        id="material-bem"
        value={escolhido}
        onChange={(e) => {
          const v = e.target.value;
          setOutro(v === "__outro__");
          aoMudar([v === "__outro__" ? "" : v, ...extras]);
        }}
      >
        <option value="">Selecione o material</option>
        {PD.MATERIAIS.map(([grupo, itens]) => (
          <optgroup key={grupo} label={grupo}>
            {itens.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </optgroup>
        ))}
        <option value="__outro__">Outro material</option>
      </select>
      {outro ? (
        <input
          aria-label="Outro material"
          maxLength={80}
          placeholder="Nome do material"
          value={principal}
          onChange={(e) => aoMudar([e.target.value, ...extras])}
        />
      ) : null}
      {extras.length ? (
        <div className="botoes">
          {extras.map((m) => (
            <button
              key={m}
              type="button"
              className="botao"
              aria-label={`Remover material ${m}`}
              onClick={() => aoMudar([principal, ...extras.filter((x) => x !== m)])}
            >
              {m} ×
            </button>
          ))}
        </div>
      ) : null}
      <small className="campo-dica">
        Escolha o material principal. &quot;Outro material&quot; aceita um texto livre.
      </small>
    </div>
  );
}

export function BlocoCaracteristicas({ r, mudar }: Ctx) {
  return (
    <Bloco
      titulo="3. Características"
      chave="Informar características?"
      ligado={r.chCaract}
      aoMudar={(v) => mudar({ chCaract: v })}
    >
      <Secao titulo="Dimensões e material">
        <CampoNumero rotulo="Altura" placeholder="Ex.: 1,80" valor={r.dimAlt} aoMudar={(v) => mudar({ dimAlt: v })} />
        <CampoNumero
          rotulo="Largura"
          placeholder="Ex.: 0,90"
          valor={r.dimLarg}
          aoMudar={(v) => mudar({ dimLarg: v })}
        />
        <CampoNumero
          rotulo="Profundidade"
          placeholder="Ex.: 0,75"
          valor={r.dimProf}
          aoMudar={(v) => mudar({ dimProf: v })}
        />
        <CampoLista
          rotulo="Unidade das dimensões"
          valor={r.dimUn}
          opcoes={PD.UNIDADES_DIMENSAO}
          aoMudar={(v) => mudar({ dimUn: v })}
        />
        <CampoNumero rotulo="Peso" placeholder="Ex.: 85" valor={r.peso} aoMudar={(v) => mudar({ peso: v })} />
        <CampoLista
          rotulo="Unidade do peso"
          valor={r.pesoUn}
          opcoes={PD.UNIDADES_PESO}
          aoMudar={(v) => mudar({ pesoUn: v })}
        />
        <CampoTexto
          rotulo={nomeDe(PD.TECNICAS, "cor") || "Cor"}
          max={120}
          valor={r.tecnicas["cor"] ?? ""}
          aoMudar={(v) => mudar({ tecnicas: { ...r.tecnicas, cor: v } })}
        />
        <Material materiais={r.materiais} aoMudar={(m) => mudar({ materiais: m })} />
      </Secao>
    </Bloco>
  );
}
/* ---------------------------------------- 4. Aquisição ---------------------------------------- */
export function BlocoAquisicao(ctx: Ctx) {
  const { r, mudar, d, bem, hoje } = ctx;
  const f = (k: string) => r.fin[k] ?? "";
  const mudarFin = (k: string, v: string) => mudar({ fin: { ...r.fin, [k]: v } });
  const g = (k: string) => r.garantia[k] ?? "";
  const mudarGar = (k: string, v: string) => mudar({ garantia: { ...r.garantia, [k]: v } });
  const s = (k: string) => r.seguro[k] ?? "";
  const mudarSeg = (k: string, v: string) => mudar({ seguro: { ...r.seguro, [k]: v } });
  const fornecedores = d.fornecedores
    .filter((x) => x.ativo || x.id === f("fornecedorId"))
    .map((x) => [x.id, x.nome + (x.ativo ? "" : " (inativo)")] as const);
  const total = PD.valorTotalAquisicao({
    valorAquisicao: lerNumero(f("valorAquisicao")),
    frete: lerNumero(f("frete")),
    instalacao: lerNumero(f("instalacao")),
    custosAdicionais: lerNumero(f("custosAdicionais")),
    descontos: lerNumero(f("descontos")),
  });
  const documentos = PD.normalizar(bem).documentos;
  const opcDoc = documentos.map(
    (x) =>
      [x.id, (nomeDe(PD.TIPOS_DOCUMENTO, x.tipo) ? nomeDe(PD.TIPOS_DOCUMENTO, x.tipo) + " — " : "") + x.name] as const,
  );
  const prazo = PD.prazoRestante(g("inicio"), g("fim"), hoje);
  return (
    <Bloco titulo="4. Aquisição" chave="Informar aquisição?" ligado={r.chAquis} aoMudar={(v) => mudar({ chAquis: v })}>
      <Secao titulo="Aquisição">
        <CampoLista
          rotulo="Tipo de aquisição"
          valor={f("tipoAquisicao")}
          vazio="Selecione"
          opcoes={PD.TIPOS_AQUISICAO}
          aoMudar={(v) => mudarFin("tipoAquisicao", v)}
        />
        <CampoData
          rotulo="Data de aquisição"
          valor={f("dataAquisicao")}
          aoMudar={(v) => mudarFin("dataAquisicao", v)}
        />
        <CampoData
          rotulo="Data de recebimento"
          valor={f("dataRecebimento")}
          aoMudar={(v) => mudarFin("dataRecebimento", v)}
        />
        <CampoData
          rotulo="Data de entrada em operação"
          valor={f("dataOperacao")}
          aoMudar={(v) => mudarFin("dataOperacao", v)}
        />
        <CampoLista
          rotulo="Fornecedor"
          dica="Do cadastro de fornecedores (vínculo pelo id)."
          valor={f("fornecedorId")}
          vazio={d.fornecedores.length ? "Sem fornecedor" : "Cadastre em DES - Fornecedores"}
          opcoes={fornecedores}
          aoMudar={(v) => mudarFin("fornecedorId", v)}
        />
        <CampoTexto rotulo="Número da nota fiscal" max={40} valor={f("nf")} aoMudar={(v) => mudarFin("nf", v)} />
        <CampoTexto
          rotulo="Série da nota fiscal"
          max={20}
          valor={f("serieNf")}
          aoMudar={(v) => mudarFin("serieNf", v)}
        />
        <CampoNumero
          rotulo="Valor de aquisição (R$)"
          placeholder="0,00"
          valor={f("valorAquisicao")}
          aoMudar={(v) => mudarFin("valorAquisicao", v)}
        />
        <CampoNumero rotulo="Frete (R$)" placeholder="0,00" valor={f("frete")} aoMudar={(v) => mudarFin("frete", v)} />
        <CampoNumero
          rotulo="Instalação (R$)"
          placeholder="0,00"
          valor={f("instalacao")}
          aoMudar={(v) => mudarFin("instalacao", v)}
        />
        <CampoNumero
          rotulo="Custos adicionais (R$)"
          placeholder="0,00"
          valor={f("custosAdicionais")}
          aoMudar={(v) => mudarFin("custosAdicionais", v)}
        />
        <CampoNumero
          rotulo="Descontos (R$)"
          placeholder="0,00"
          valor={f("descontos")}
          aoMudar={(v) => mudarFin("descontos", v)}
        />
        <CampoTexto
          rotulo="Valor total de aquisição (R$)"
          dica="Aquisição + frete + instalação + custos − descontos. Só informativo."
          somenteLer
          valor={PF.dinheiro(total)}
          aoMudar={() => undefined}
        />
        <CampoTexto rotulo="Moeda" somenteLer valor="BRL" aoMudar={() => undefined} />
      </Secao>
      <Secao
        titulo="Documentos"
        sub="Nota fiscal, garantia, manual, laudos e contratos. Ficam só no aparelho onde foram anexados."
      >
        {documentos.length ? (
          <ul className="lista" aria-label="Documentos do patrimônio">
            {documentos.map((x) => (
              <li key={x.id} className="item">
                <div className="item-principal">
                  <strong>{x.name}</strong>
                  <small>
                    {[nomeDe(PD.TIPOS_DOCUMENTO, x.tipo), PF.dataBR(x.data), x.descricao].filter(Boolean).join(" · ")}
                  </small>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="texto-suave">Nenhum documento anexado.</p>
        )}
        {ctx.novo ? null : (
          <div className="botoes">
            <button type="button" className="botao" onClick={ctx.abrirNoSite}>
              Anexar no formulário do site
            </button>
          </div>
        )}
      </Secao>
      <Secao titulo="Garantia">
        <Interruptor rotulo="Possui garantia?" ligado={r.garPossui} aoMudar={(v) => mudar({ garPossui: v })} />
        {r.garPossui ? (
          <>
            <CampoData rotulo="Início da garantia" valor={g("inicio")} aoMudar={(v) => mudarGar("inicio", v)} />
            <CampoData rotulo="Término da garantia" valor={g("fim")} aoMudar={(v) => mudarGar("fim", v)} />
            {prazo ? <p className="texto-suave">Prazo da garantia: {prazo.texto}.</p> : null}
            <CampoTexto rotulo="Empresa responsável" valor={g("empresa")} aoMudar={(v) => mudarGar("empresa", v)} />
            <CampoTexto rotulo="Contato da assistência" valor={g("contato")} aoMudar={(v) => mudarGar("contato", v)} />
            <CampoTexto
              rotulo="Número do certificado"
              max={60}
              valor={g("certificado")}
              aoMudar={(v) => mudarGar("certificado", v)}
            />
            <CampoArea
              rotulo="Condições da garantia"
              valor={g("condicoes")}
              aoMudar={(v) => mudarGar("condicoes", v)}
            />
            <CampoLista
              rotulo="Documento da garantia"
              valor={opcDoc.some(([k]) => k === g("documentoId")) ? g("documentoId") : ""}
              vazio={documentos.length ? "Sem documento" : "Anexe em Aquisição › Documentos"}
              opcoes={opcDoc}
              aoMudar={(v) => mudarGar("documentoId", v)}
            />
          </>
        ) : null}
      </Secao>
      <Secao titulo="Seguro">
        <Interruptor rotulo="Possui seguro?" ligado={r.segPossui} aoMudar={(v) => mudar({ segPossui: v })} />
        {r.segPossui ? (
          <>
            <CampoTexto rotulo="Seguradora" valor={s("seguradora")} aoMudar={(v) => mudarSeg("seguradora", v)} />
            <CampoTexto
              rotulo="Número da apólice"
              max={60}
              valor={s("apolice")}
              aoMudar={(v) => mudarSeg("apolice", v)}
            />
            <CampoNumero
              rotulo="Valor segurado"
              placeholder="0,00"
              valor={s("valorSegurado")}
              aoMudar={(v) => mudarSeg("valorSegurado", v)}
            />
            <CampoData rotulo="Início da cobertura" valor={s("inicio")} aoMudar={(v) => mudarSeg("inicio", v)} />
            <CampoData rotulo="Término da cobertura" valor={s("fim")} aoMudar={(v) => mudarSeg("fim", v)} />
            <CampoArea rotulo="Observações do seguro" valor={s("obs")} aoMudar={(v) => mudarSeg("obs", v)} />
          </>
        ) : null}
      </Secao>
    </Bloco>
  );
}

/* ---------------------------------------- 5. Depreciação ---------------------------------------- */
export function BlocoDepreciacao({ r, mudar }: Ctx) {
  const c = (k: string) => r.contabil[k] ?? "";
  const mudarC = (k: string, v: string) => mudar({ contabil: { ...r.contabil, [k]: v } });
  return (
    <Bloco
      titulo="5. Depreciação"
      chave="Informar depreciação?"
      ligado={r.chDeprec}
      aoMudar={(v) => mudar({ chDeprec: v })}
    >
      <Secao
        titulo="Depreciação"
        sub="Estrutura simplificada nesta versão: critérios e cálculos contábeis serão definidos depois. O sistema não calcula depreciação nem gera lançamento."
      >
        <CampoLista
          rotulo="Método de depreciação"
          dica="Nem todo patrimônio é depreciável."
          valor={c("metodo")}
          vazio="Selecione"
          opcoes={PD.METODOS_DEPRECIACAO}
          aoMudar={(v) => mudarC("metodo", v)}
        />
        <CampoNumero
          rotulo="Vida útil estimada (meses)"
          inteiro
          placeholder="Meses"
          valor={c("vidaUtilMeses")}
          aoMudar={(v) => mudarC("vidaUtilMeses", v)}
        />
        <CampoData
          rotulo="Data de início de depreciação"
          valor={c("inicioDepreciacao")}
          aoMudar={(v) => mudarC("inicioDepreciacao", v)}
        />
        <CampoNumero
          rotulo="Valor residual estimado (R$)"
          placeholder="0,00"
          valor={c("valorResidual")}
          aoMudar={(v) => mudarC("valorResidual", v)}
        />
        <CampoTexto rotulo="Conta contábil" valor={c("conta")} aoMudar={(v) => mudarC("conta", v)} />
        <CampoTexto rotulo="Centro de custo" valor={c("centroCusto")} aoMudar={(v) => mudarC("centroCusto", v)} />
        <CampoArea rotulo="Observações contábeis" valor={c("obs")} aoMudar={(v) => mudarC("obs", v)} />
      </Secao>
    </Bloco>
  );
}
