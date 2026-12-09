import { useLayoutEffect, useRef, type ReactNode } from "react";
import { cargosVigentes, site } from "../../site/globais.ts";
import { dobrar } from "../../site/formato.ts";
import { useLoja } from "../../site/loja.ts";
import { Botao } from "../../componentes/Basicos.tsx";
import { BotaoRedondo } from "../../componentes/BotaoRedondo.tsx";
import { CampoBusca, CampoData } from "../../componentes/Campos.tsx";
import type { ControleExames } from "./controle.ts";
import { Previa } from "./Previa.tsx";
import * as R from "./regras.ts";

// Formulário da guia de encaminhamento: raiz React própria no <form>, porque o site o leva para a janela de edição (openEditor) e o
// devolve ao fechar. Os filhos diretos do <form> são FIXOS: dist/people-header-pilot.js os agrupa em quadros (.grupo-quadro) pelos
// títulos, e um nó movido não pode ser tirado nem posto pelo React. Só o conteúdo de dentro de cada um muda (ou o hidden).

const ICO = {
  aviao: "M22 2 11 13M22 2l-7 20-4-9-9-4z",
  email: "M3 5h18v14H3zM3 6l9 7 9-7",
  sms: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2zM8 9h8M8 13h5",
  conversa: "M4 20l1.5-4A8 8 0 1 1 8 18.5zM9 9.5c0 3 2.5 5.5 5.5 5.5",
};
const NOTA_AUTORIZOU =
  'Pessoa da empresa que autorizou este encaminhamento. Aparece nos detalhes do exame como "Autorizado por"; nomes e telefones já usados ficam sugeridos para a mesma empresa.';
const SEM_MENSAGEM = "Preencha tipo de exame, unidade, dia e hora (HH:MM) para montar a mensagem.";

const Secao = ({ children, escondido }: { children: string; escondido?: boolean }) => (
  <h3 className="uniforms-wide uniforms-heading exams-section" hidden={escondido}>
    {children}
  </h3>
);
/** Rótulo com o campo (o nome acessível do campo é o rótulo sem o asterisco). */
const Rotulo = ({ nome, escondido, children }: { nome: string; escondido?: boolean; children: ReactNode }) => (
  <label hidden={escondido}>
    {nome}
    {children}
  </label>
);
const sem = (nome: string) => nome.replace(/\s*\*$/, "");

/** Setores em que a Ficha de Cargos já lista o cargo (pelo cartão do cargo e pelos perfis de cargo deste aparelho). */
function setoresDoCargo(nome: string) {
  const w = site();
  try {
    const d = JSON.parse(localStorage.getItem("cicluz-job-profiles-v1") || "null") as {
      roles?: { jobName?: string; areaName?: string }[];
    } | null;
    return R.setoresDoCargo(
      nome,
      (n) => {
        const ids = w.CicluzJobCards?.forJobName(n)?.card?.unitIds;
        return ids?.length ? w.CicluzOrg?.namesOf(ids, 2) || [] : [];
      },
      d?.roles || [],
    );
  } catch {
    return [];
  }
}
const catalogo = () => cargosVigentes().map((e) => ({ name: e.j.nome, cbo: e.j.cbo || "" }));

export function Formulario({ ctl }: { ctl: ControleExames }) {
  const { P, campos } = ctl;
  const e = useLoja(ctl.loja);
  const w = site();
  const PH = w.CicluzPhoneBR!;
  const PR = w.CicluzProviders;
  const g = ctl.rascunho();
  const u = ctl.unidade(e.unidade);
  const m = ctl.mensagem(g);
  const envio = useRef<HTMLDivElement>(null);

  // CNPJ, RG e CBO: o foco que sai deles não sobe para os ajudantes do site (como no antigo).
  useLayoutEffect(() => {
    const nos = [campos.cnpj.current, campos.rg.current, campos.cbo.current];
    const parar = (ev: Event) => ev.stopPropagation();
    nos.forEach((n) => n?.addEventListener("focusout", parar));
    return () => nos.forEach((n) => n?.removeEventListener("focusout", parar));
  }, [campos]);

  // Assinatura desenhada com o dedo ou o mouse (demonstração, sem validade jurídica).
  useLayoutEffect(() => {
    const c = campos.assinatura.current!;
    const gc = c.getContext("2d");
    if (!gc) return;
    let desenhando = false;
    const ponto = (ev: PointerEvent): [number, number] => {
      const r = c.getBoundingClientRect();
      return [((ev.clientX - r.left) * c.width) / r.width, ((ev.clientY - r.top) * c.height) / r.height];
    };
    const desce = (ev: PointerEvent) => {
      desenhando = true;
      c.setPointerCapture(ev.pointerId);
      gc.lineWidth = 2.4;
      gc.lineCap = "round";
      gc.strokeStyle = "#27272a";
      gc.beginPath();
      gc.moveTo(...ponto(ev));
    };
    const move = (ev: PointerEvent) => {
      if (!desenhando) return;
      gc.lineTo(...ponto(ev));
      gc.stroke();
      ctl.assinatura.suja = true;
    };
    const fim = () => {
      if (!desenhando) return;
      desenhando = false;
      ctl.repintarGuia();
    };
    c.addEventListener("pointerdown", desce);
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerup", fim);
    c.addEventListener("pointercancel", fim);
    return () => {
      c.removeEventListener("pointerdown", desce);
      c.removeEventListener("pointermove", move);
      c.removeEventListener("pointerup", fim);
      c.removeEventListener("pointercancel", fim);
    };
  }, [campos, ctl]);

  // O menu de envio fecha com um clique fora dele.
  useLayoutEffect(() => {
    const fora = (ev: MouseEvent) => {
      if (!envio.current?.contains(ev.target as Node) && ctl.loja.ler().menuEnvio) ctl.mudar({ menuEnvio: false });
    };
    document.addEventListener("click", fora);
    return () => document.removeEventListener("click", fora);
  }, [ctl]);

  // Opções dos seletores.
  const q = dobrar(e.busca);
  const pessoas = P.get().people.filter((p) => p.id === e.pessoa || dobrar(p.name).includes(q));
  const cargos: { valor: string; texto: string }[] = [{ valor: "", texto: "Sem troca de cargo" }];
  for (const j of catalogo())
    if (!cargos.some((o) => o.valor === j.name))
      cargos.push({ valor: j.name, texto: j.name + (j.cbo ? " · CBO " + j.cbo : "") });
  if (e.novoCargo && !cargos.some((o) => o.valor === e.novoCargo))
    cargos.push({ valor: e.novoCargo, texto: e.novoCargo });
  const empresa = P.get().companies.find((x) => dobrar(x.name) === dobrar(e.empresa));
  const setores = setoresDoCargo(e.novoCargo);
  const opcoes = R.opcoesComplementares();
  const marcados = new Set(e.marcados);
  const desligado = e.salvando || undefined;
  const fecharMenu = () => ctl.mudar({ menuEnvio: false });

  return (
    <>
      <h3 className="uniforms-wide uniforms-heading" hidden>
        {e.titulo}
      </h3>
      <Secao>Exame</Secao>
      <Rotulo nome="Tipo de exame clínico *">
        <select
          aria-label="Tipo de exame clínico"
          value={e.tipo}
          onChange={(ev) => {
            ctl.mudar({ tipo: ev.currentTarget.value });
            ctl.pintarTipo();
          }}
        >
          <option value="">Selecione</option>
          {R.TIPOS.map((t) => (
            <option key={t} value={t}>
              {R.rotuloDoTipo(t)}
            </option>
          ))}
          {e.tipo && !R.TIPOS.includes(e.tipo) ? (
            <option value={e.tipo}>{R.rotuloDoTipo(e.tipo) + " (registro anterior)"}</option>
          ) : null}
        </select>
      </Rotulo>
      <Rotulo nome="Possui exames complementares?">
        <select
          aria-label="Possui exames complementares?"
          value={e.complementar}
          onChange={(ev) => ctl.mudar({ complementar: ev.currentTarget.value })}
        >
          <option value="">Selecione</option>
          {R.COMPLEMENTAR.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </Rotulo>
      <fieldset className="uniforms-wide exam-complementary" hidden={e.complementar !== "SIM"}>
        <legend>Quais exames complementares?</legend>
        <div className="exam-comp-list" key={e.pintura}>
          {[...opcoes, ...e.marcados.filter((o) => !opcoes.includes(o))].map((o) => (
            <label key={o} className="exam-comp-item">
              <input
                ref={(n) => {
                  if (n) n.checked = marcados.has(o);
                }}
                type="checkbox"
                value={o}
                onChange={(ev) => ctl.marcar(o, ev.currentTarget.checked)}
              />
              <span>{opcoes.includes(o) ? o : o + " (registro anterior)"}</span>
            </label>
          ))}
        </div>
        <div className="exam-comp-add">
          <input
            ref={campos.novaOpcao}
            aria-label="Nova opção de exame complementar"
            placeholder="Nova opção (ex.: Raio-X de tórax)"
            data-texto-livre=""
          />
          <button className="btn" type="button" disabled={desligado} onClick={ctl.acrescentarOpcao}>
            Adicionar opção
          </button>
        </div>
        <p className="profiles-note">
          A indicação dos exames complementares segue o PCMSO e a orientação profissional.
        </p>
      </fieldset>
      <Secao>Informações da empresa</Secao>
      <Rotulo nome="Empresa">
        <select aria-label="Empresa" value={e.empresa} onChange={(ev) => ctl.escolherEmpresa(ev.currentTarget.value)}>
          <option value="">Selecione a empresa</option>
          {R.EMPRESAS.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
          {e.empresa && !R.EMPRESAS.some((c) => c.name === e.empresa) ? (
            <option value={e.empresa}>{e.empresa + " (registro anterior)"}</option>
          ) : null}
        </select>
      </Rotulo>
      <Rotulo nome="CNPJ">
        <input
          ref={campos.cnpj}
          type="text"
          maxLength={18}
          readOnly
          tabIndex={-1}
          placeholder="Preenchido pela empresa selecionada"
          aria-label="CNPJ"
        />
      </Rotulo>
      <p className="uniforms-wide profiles-note">{e.notaEmpresa}</p>
      <Rotulo nome="Nome da pessoa que autorizou os exames">
        <input
          ref={campos.autorizador}
          type="text"
          maxLength={120}
          list="exams-authorizer-options"
          aria-label="Nome da pessoa que autorizou os exames"
          onInput={ctl.digitouAutorizador}
        />
      </Rotulo>
      <p className="uniforms-wide profiles-note">{NOTA_AUTORIZOU}</p>
      <datalist id="exams-authorizer-options">
        {(empresa?.authorizers || []).map((a, i) => (
          <option key={i + a.name} value={a.name}>
            {a.phone ? PH.mask(a.phone) : ""}
          </option>
        ))}
      </datalist>
      <Rotulo nome="Telefone da pessoa que autorizou os exames">
        <input
          ref={campos.telefoneAutorizador}
          type="tel"
          inputMode="tel"
          placeholder="(32) 99999-9999"
          maxLength={15}
          aria-label="Telefone da pessoa que autorizou os exames"
          onInput={(ev) => {
            ev.currentTarget.value = PH.mask(ev.currentTarget.value);
          }}
        />
      </Rotulo>
      <Secao>Informações do colaborador</Secao>
      <CampoBusca
        nome="Nome do colaborador *"
        dicaBusca="Buscar colaborador"
        buscaRef={campos.busca}
        aoBuscar={(busca) => ctl.mudar({ busca })}
        valor={e.pessoa}
        aoEscolher={ctl.escolherPessoa}
      >
        <option value="">Selecione o colaborador</option>
        {pessoas.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name + ({ CANDIDATO: " (candidato)", INATIVO: " (inativo)" }[p.status] || "")}
          </option>
        ))}
      </CampoBusca>
      <div className="uniforms-wide people-banner-tools">
        <Botao secundario desligado={e.salvando} onClick={() => P.editSimple(null)}>
          Pessoa não cadastrada? Abrir Cadastro Simples
        </Botao>
      </div>
      <Rotulo nome="WhatsApp do colaborador">
        <input
          ref={campos.whatsapp}
          type="tel"
          inputMode="tel"
          placeholder="(32) 99999-9999"
          maxLength={15}
          aria-label="WhatsApp do colaborador"
          onInput={(ev) => {
            ev.currentTarget.value = PH.mask(ev.currentTarget.value);
          }}
        />
      </Rotulo>
      <CampoData nome="Data de nascimento" campo={{ ref: campos.nascimento, iso: () => g.snapshot.birthDate }} />
      <Rotulo nome="CPF">
        <input ref={campos.cpf} type="text" maxLength={14} inputMode="numeric" aria-label="CPF" />
      </Rotulo>
      <Rotulo nome="RG">
        <input ref={campos.rg} type="text" maxLength={20} aria-label="RG" />
      </Rotulo>
      <Rotulo nome="Cargo atual">
        <input ref={campos.cargo} type="text" maxLength={120} aria-label="Cargo atual" />
      </Rotulo>
      <Rotulo nome="Setor atual">
        <input ref={campos.setor} type="text" maxLength={80} aria-label="Setor atual" />
      </Rotulo>
      <CampoData nome="Data de admissão" campo={{ ref: campos.admissao, iso: () => g.snapshot.admissionDate }} />
      <h3 className="uniforms-wide uniforms-heading exams-section" hidden={!e.mudanca}>
        Se trocar de função e setor
      </h3>
      <Rotulo nome="Novo cargo" escondido={!e.mudanca}>
        <select
          aria-label="Novo cargo"
          value={e.novoCargo}
          onChange={(ev) => {
            const nome = ev.currentTarget.value;
            ctl.mudar({ novoCargo: nome });
            if (campos.cbo.current) campos.cbo.current.value = catalogo().find((x) => x.name === nome)?.cbo || "";
            ctl.repintarGuia();
          }}
        >
          {cargos.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.texto}
            </option>
          ))}
        </select>
      </Rotulo>
      <Rotulo nome="Novo setor" escondido={!e.mudanca}>
        <input
          ref={campos.novoSetor}
          type="text"
          maxLength={80}
          list="exam-new-sector-options"
          aria-label="Novo setor"
        />
      </Rotulo>
      <datalist id="exam-new-sector-options" hidden={!e.mudanca}>
        {setores.map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </datalist>
      <p className="uniforms-wide profiles-note" aria-live="polite" hidden={!e.mudanca}>
        {R.dicaDosSetores(e.novoCargo, setores)}
      </p>
      <Rotulo nome="CBO" escondido={!e.mudanca}>
        <input
          ref={campos.cbo}
          type="text"
          maxLength={10}
          placeholder="Preenchido pelo cadastro de Cargos"
          aria-label="CBO"
        />
      </Rotulo>
      <Secao>Prestador e endereço de atendimento</Secao>
      <Rotulo nome="Prestador *">
        <select
          aria-label="Prestador"
          value={e.prestador}
          onChange={(ev) => ctl.escolherPrestador(ev.currentTarget.value)}
        >
          {R.opcoesDePrestador(PR, e.chaveOriginal).map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.texto}
            </option>
          ))}
        </select>
      </Rotulo>
      <p className="uniforms-wide profiles-note">{R.avisoDoPrestador(PR, e.prestador)}</p>
      <Rotulo nome="Endereço de atendimento *">
        <select
          aria-label="Endereço de atendimento"
          value={e.unidade}
          onChange={(ev) => ctl.mudar({ unidade: ev.currentTarget.value })}
        >
          {R.opcoesDeEndereco(PR, e.prestador, e.chaveOriginal).map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.texto}
            </option>
          ))}
        </select>
      </Rotulo>
      <div className="uniforms-wide exams-address">
        {u ? (
          <>
            <b>{u.clinic.name + " — Unidade " + u.label}</b>
            <span>{u.address + " · " + u.city}</span>
            <Botao secundario desligado={e.salvando} onClick={() => ctl.U.openExternal(R.linkDoMapa(u))}>
              Ver localização
            </Botao>
          </>
        ) : (
          <span className="profiles-note">Selecione o prestador e o endereço de atendimento.</span>
        )}
      </div>
      <Secao>Data e horário do exame</Secao>
      <CampoData nome="Agendado para — Dia" campo={{ ref: campos.dia, iso: () => g.date }} />
      <Rotulo nome="Hora">
        <input
          ref={campos.hora}
          type="text"
          inputMode="numeric"
          placeholder="HH:MM"
          maxLength={5}
          aria-label="Hora"
          onInput={(ev) => {
            ev.currentTarget.value = R.mascaraHora(ev.currentTarget.value);
          }}
        />
      </Rotulo>
      <p className="uniforms-wide profiles-note">{u ? u.clinic.hours : ""}</p>
      <Rotulo nome="Status do agendamento">
        <select
          aria-label="Status do agendamento"
          value={e.agenda}
          onChange={(ev) => ctl.mudar({ agenda: ev.currentTarget.value })}
        >
          {R.AGENDAS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </Rotulo>
      <Secao>Responsável pelo encaminhamento</Secao>
      <Rotulo nome="Nome do responsável pelo encaminhamento">
        <input
          ref={campos.encaminhador}
          type="text"
          maxLength={120}
          aria-label="Nome do responsável pelo encaminhamento"
        />
      </Rotulo>
      <CampoData nome="Data de encaminhamento" campo={{ ref: campos.encaminhamento, iso: () => g.referrer.date }} />
      <div className="uniforms-wide exams-signature">
        <span className="uniforms-enum-label">
          Assinatura do responsável (desenho demonstrativo, sem validade jurídica)
        </span>
        <canvas
          ref={campos.assinatura}
          width={600}
          height={160}
          aria-label="Assinatura desenhada do responsável (demonstração)"
          role="img"
        />
        <Botao
          secundario
          desligado={e.salvando}
          onClick={() => {
            ctl.limparAssinatura();
            ctl.repintarGuia();
          }}
        >
          Limpar assinatura
        </Botao>
      </div>
      <Secao>Pré-visualização da guia</Secao>
      <div className="uniforms-wide exams-guide" aria-label="Pré-visualização da guia">
        <Previa e={g} u={u} nome={P.byId(g.personId)?.name || ""} assinatura={ctl.imagemDaAssinatura()} />
      </div>
      <Secao>Envio por WhatsApp</Secao>
      <div className="uniforms-wide exams-message">
        <span className="uniforms-enum-label">Mensagem para o colaborador</span>
        <pre className="exams-message-text">{m || SEM_MENSAGEM}</pre>
        <small className="profiles-note">
          {m
            ? g.whatsapp && PH.valid(g.whatsapp)
              ? "Salvar e Enviar por WhatsApp salva o exame e abre o WhatsApp para " +
                PH.mask(g.whatsapp) +
                " com a mensagem pronta; o envio é confirmado por você. CPF e RG não são incluídos."
              : "Sem WhatsApp válido do colaborador: Salvar e Enviar por WhatsApp abre o WhatsApp para você escolher o contato. CPF e RG não são incluídos."
            : ""}
        </small>
      </div>
      <p className="uniforms-wide profiles-error" role="alert">
        {e.erro}
      </p>
      <p className="uniforms-wide profiles-note" role="status">
        {e.aviso}
      </p>
      <div className="uniforms-wide actions exam-actions">
        <button
          className="btn ghost"
          type="button"
          disabled={desligado}
          onClick={() => {
            ctl.resetar();
            ctl.mudar({ aviso: "Encaminhamento descartado." });
          }}
        >
          Cancelar
        </button>
        <button className="btn" type="submit" disabled={desligado}>
          Salvar
        </button>
        {/* Enviar (avião de papel): o menu E-mail/WhatsApp/SMS salva e abre o aplicativo; nada é enviado sozinho. */}
        <div
          ref={envio}
          className="exam-send"
          onKeyDown={(ev) => {
            if (ev.key === "Escape" && e.menuEnvio) {
              fecharMenu();
              envio.current?.querySelector<HTMLButtonElement>(":scope>button")?.focus();
              ev.stopPropagation();
            }
          }}
        >
          <BotaoRedondo
            rotulo="Enviar"
            d={ICO.aviao}
            menu
            aberto={e.menuEnvio}
            desligado={desligado}
            aoClicar={() => ctl.mudar({ menuEnvio: !e.menuEnvio })}
          />
          <div className="exam-send-menu" hidden={!e.menuEnvio} role="menu">
            <BotaoRedondo
              rotulo="E-mail"
              d={ICO.email}
              papel="menuitem"
              desligado={desligado}
              aoClicar={() => ctl.enviar("email")}
            />
            <BotaoRedondo
              rotulo="WhatsApp"
              d={ICO.conversa}
              papel="menuitem"
              desligado={desligado}
              aoClicar={() => ctl.enviar("whatsapp")}
            />
            <BotaoRedondo
              rotulo="SMS"
              d={ICO.sms}
              papel="menuitem"
              desligado={desligado}
              aoClicar={() => ctl.enviar("sms")}
            />
          </div>
        </div>
      </div>
    </>
  );
}
