import {
  dadosColaboradorSchema,
  formatarCpf,
  formatarWhatsapp,
  herdadoDoPosto,
  TURNOS_COLABORADOR,
  type ColaboradorResumo,
  type HistoricoPosto,
  type PostosDpResposta,
} from "@cicluz/shared";
import { useEffect, useMemo, useState } from "react";
import { chamarApi } from "../../../api/cliente";
import { EscolhaNaArvore, Janela } from "../../../componentes/Arvore";
import { Campo, EscolhaUnica } from "../../../componentes/Campos";
import { dataBr, nosDosPostos } from "./dados";

// Cadastro simples em janela (padrão das telas novas: Cancelar · Salvar; Enter não salva). Campos do cadastro de antes
// (people.js): nome, CPF, WhatsApp, e-mail, nascimento e turno. "Função" e "Áreas e setores" viraram o POSTO (a vaga no
// Organograma), que traz cargo, lugar, horário, contratação e pagamento (decisões do Marco, 03/12/2026).

export type EnvioColaborador = {
  campos: { nome: string; cpf: string; whatsapp: string; email: string; nascimento: string; turno: string };
  postoId: string | null;
  mudouPosto: boolean;
  inicio: string;
};

type Props = {
  colaborador: ColaboradorResumo | null;
  postos: PostosDpResposta;
  hoje: string;
  ocupado: boolean;
  erro: string | null;
  repetidoId: string | null;
  aoFechar: () => void;
  aoSalvar: (envio: EnvioColaborador) => void;
  aoAbrirExistente: (id: string) => void;
};

type Form = EnvioColaborador["campos"];
const CAMPOS: (keyof Form)[] = ["nome", "cpf", "whatsapp", "email", "nascimento", "turno"];

export function JanelaColaborador(p: Props) {
  const c = p.colaborador;
  const [form, setForm] = useState<Form>(() => ({
    nome: c?.nome ?? "",
    cpf: c?.cpf ? formatarCpf(c.cpf) : "",
    whatsapp: c?.contato?.whatsapp ? formatarWhatsapp(c.contato.whatsapp) : "",
    email: c?.contato?.email ?? "",
    nascimento: c?.contato?.nascimento ?? "",
    turno: c?.turno ?? "",
  }));
  const [postoId, setPostoId] = useState(c?.posto?.postoId ?? "");
  const [inicio, setInicio] = useState(p.hoje);
  const [erros, setErros] = useState<Partial<Record<keyof Form | "inicio", string | undefined>>>({});
  const [historico, setHistorico] = useState<HistoricoPosto[] | null>(null);
  const nos = useMemo(() => nosDosPostos(p.postos.lugares, p.postos.postos), [p.postos]);
  const cpfTravado = !!c && c.situacao !== "candidato";
  const mudouPosto = (c?.posto?.postoId ?? "") !== postoId;
  const minimoInicio = c?.posto?.inicio ?? "";

  useEffect(() => {
    if (!c) return;
    chamarApi<HistoricoPosto[]>(`/dp/colaboradores/${encodeURIComponent(c.id)}/postos`)
      .then(setHistorico)
      .catch(() => setHistorico(null));
  }, [c]);

  const herdado = useMemo(() => {
    const posto = p.postos.postos.find((x) => x.id === postoId) ?? null;
    const local = posto ? p.postos.lugares.find((l) => l.id === posto.localId) : undefined;
    return herdadoDoPosto(postoId ? { postoId, inicio, posto, localNome: local?.nome ?? null } : null);
  }, [postoId, inicio, p.postos]);

  const mudar = (campo: keyof Form, valor: string) => {
    setForm((f) => ({ ...f, [campo]: valor }));
    setErros((e) => ({ ...e, [campo]: undefined }));
  };

  function salvar() {
    const r = dadosColaboradorSchema.safeParse(form);
    const novos: typeof erros = {};
    if (!r.success) {
      for (const issue of r.error.issues) {
        const campo = issue.path[0] as keyof Form;
        if (CAMPOS.includes(campo) && !novos[campo]) novos[campo] = issue.message;
      }
    }
    if (form.nascimento && form.nascimento > p.hoje) novos.nascimento = "A data de nascimento não pode ser futura.";
    if (!form.nascimento) novos.nascimento = "Informe a data de nascimento.";
    if (c && mudouPosto && (!inicio || inicio > p.hoje || (minimoInicio && inicio < minimoInicio))) {
      novos.inicio = `Use uma data entre ${dataBr(minimoInicio || p.hoje)} e hoje.`;
    }
    setErros(novos);
    if (Object.values(novos).some(Boolean)) return;
    p.aoSalvar({ campos: form, postoId: postoId || null, mudouPosto, inicio: c ? inicio : p.hoje });
  }

  const texto = (
    rotulo: string,
    campo: keyof Form,
    extra: {
      ph?: string;
      max?: number;
      modo?: "numeric" | "tel" | "email";
      formatar?: (v: string) => string;
      somenteLeitura?: boolean;
      dica?: string;
    } = {},
  ) => (
    <Campo rotulo={rotulo} aviso={erros[campo]} dica={extra.dica}>
      {(props) => (
        <input
          {...props}
          value={form[campo]}
          placeholder={extra.ph}
          maxLength={extra.max}
          inputMode={extra.modo}
          autoComplete="off"
          readOnly={extra.somenteLeitura}
          onChange={(e) => mudar(campo, extra.formatar ? extra.formatar(e.target.value) : e.target.value)}
        />
      )}
    </Campo>
  );

  return (
    <Janela
      titulo={c ? `Cadastro simples de ${c.nome}` : "Novo colaborador"}
      aberta
      aoFechar={p.aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={p.aoFechar}>
            Cancelar
          </button>
          <button type="button" className="botao botao-cheio" onClick={salvar} disabled={p.ocupado}>
            {p.ocupado ? "Salvando…" : "Salvar"}
          </button>
        </>
      }
    >
      <section aria-labelledby="colab-dados" className="bloco">
        <h3 id="colab-dados" className="secao-titulo">
          Dados do colaborador
        </h3>
        {texto("Nome completo *", "nome", { max: 120, ph: "Nome completo do candidato" })}
        {texto("CPF *", "cpf", {
          ph: "000.000.000-00",
          max: 14,
          modo: "numeric",
          formatar: formatarCpf,
          somenteLeitura: cpfTravado,
          ...(cpfTravado ? { dica: "O CPF só muda enquanto a pessoa é candidata." } : {}),
        })}
        <div className="campo-linha">
          {texto("WhatsApp *", "whatsapp", { ph: "(32) 99999-9999", max: 15, modo: "tel", formatar: formatarWhatsapp })}
          {texto("E-mail", "email", { ph: "nome@exemplo.com", max: 120, modo: "email" })}
        </div>
        <Campo rotulo="Data de nascimento *" aviso={erros.nascimento}>
          {(props) => (
            <input
              {...props}
              type="date"
              max={p.hoje}
              value={form.nascimento}
              onChange={(e) => mudar("nascimento", e.target.value)}
            />
          )}
        </Campo>
        <EscolhaUnica
          rotulo="Turno *"
          opcoes={TURNOS_COLABORADOR.map((t) => ({ valor: t, titulo: t }))}
          valor={(form.turno || null) as (typeof TURNOS_COLABORADOR)[number] | null}
          aoEscolher={(v) => mudar("turno", v)}
          aviso={erros.turno}
        />
      </section>

      <section aria-labelledby="colab-posto" className="bloco">
        <h3 id="colab-posto" className="secao-titulo">
          Posto (vaga)
        </h3>
        <div className="campo">
          <span className="rotulo">Posto</span>
          <EscolhaNaArvore
            rotulo="Posto"
            titulo="Escolher o posto"
            nos={nos}
            valor={postoId}
            aoEscolher={setPostoId}
            vazio="Sem posto (banco de reservas)"
            semNos="Nenhum posto no Organograma Multifuncional. Cadastre o cargo no lugar primeiro."
            limpar
          />
          <small className="campo-dica">
            Cargo com horário num lugar do Organograma. Uma pessoa fica num posto só.
          </small>
        </div>
        {c && mudouPosto ? (
          <Campo rotulo={postoId ? "A troca vale a partir de *" : "Sai do posto a partir de *"} aviso={erros.inicio}>
            {(props) => (
              <input
                {...props}
                type="date"
                min={minimoInicio || undefined}
                max={p.hoje}
                value={inicio}
                onChange={(e) => (setInicio(e.target.value), setErros((x) => ({ ...x, inicio: undefined })))}
              />
            )}
          </Campo>
        ) : null}
        <dl className="revisao" aria-label="O que vem do posto">
          {herdado.map((i) => (
            <div key={i.rotulo}>
              <dt>{i.rotulo}</dt>
              <dd className={i.falta ? "texto-alerta" : undefined}>{i.valor ?? i.falta}</dd>
            </div>
          ))}
        </dl>
        {historico && historico.length ? (
          <details className="historico">
            <summary>Postos anteriores e atual ({historico.length})</summary>
            <ul className="lista">
              {historico.map((h) => (
                <li key={`${h.postoId}-${h.inicio}`} className="item">
                  <div className="item-principal">
                    <strong>
                      {[h.cargoNome ?? "Posto fora do organograma", h.localNome].filter(Boolean).join(" · ")}
                    </strong>
                    <small>
                      {dataBr(h.inicio)} {h.fim ? `até ${dataBr(h.fim)}` : "até hoje"}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      {p.erro ? (
        <div className="aviso aviso-erro" role="alert">
          <p>{p.erro}</p>
          {p.repetidoId ? (
            <button type="button" className="botao" onClick={() => p.aoAbrirExistente(p.repetidoId!)}>
              Abrir cadastro existente
            </button>
          ) : null}
        </div>
      ) : null}
    </Janela>
  );
}
