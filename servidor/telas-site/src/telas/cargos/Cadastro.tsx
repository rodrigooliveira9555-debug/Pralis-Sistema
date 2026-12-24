import { useLayoutEffect, useRef, type ReactNode } from "react";
import { NOMES_NIVEL_PROFISSIONAL } from "@cicluz/shared/dp/cargos.ts";
import { useLoja } from "../../site/loja.ts";
import type { ControleDoCadastro } from "./cadastro.ts";
import { Icones } from "./Icones.tsx";
import { janela, type PecasDosCargos } from "./site.ts";

// DES - Cargos C/Salários › cadastro do cargo (a view #job-edit). O formulário é montado uma vez e preenchido a cada abertura
// (cadastro.ts).

const CBO = "https://cbo.mte.gov.br/cbosite/pages/pesquisas/BuscaPorTitulo.jsf";

// O quadro do cadastro (Rodrigo, 24/12/2026: as janelas linha por linha passam ao padrão do Novo cliente): o fieldset com o título no
// legend, uma linha compras-campo por campo (o ícone entra pelo iconarLinhas do site) e a nota dentro do quadro, embaixo.
const Secao = ({ titulo, children, depois }: { titulo: string; children: ReactNode; depois?: ReactNode }) => (
  <fieldset className="compras-fieldset compras-largo">
    <legend>{titulo}</legend>
    {children}
    {depois}
  </fieldset>
);
const Linha = ({ rotulo, children }: { rotulo: string; children: ReactNode }) => (
  <div className="compras-campo">
    <span className="compras-rotulo">{rotulo}</span>
    {children}
  </div>
);

export function CadastroDoCargo({
  ctl,
  p,
  voltar,
}: {
  ctl: ControleDoCadastro;
  p: PecasDosCargos;
  voltar: () => void;
}) {
  const e = useLoja(ctl.loja);
  const selo = useRef<HTMLSpanElement>(null);
  const quadro = useRef<HTMLFieldSetElement>(null);
  const fora = useRef<HTMLDivElement>(null);
  const texto = e.modo === "text";

  // A prévia do identificador e o ícone da linha "Caracteres", que só existe no modo de 3 caracteres.
  useLayoutEffect(() => {
    const s = selo.current!;
    if (texto) s.textContent = e.sigla || "—";
    else s.innerHTML = p.icone(e.icone);
    s.classList.toggle("financial-text-badge", texto);
    s.style.background = "#7c3aed";
    if (texto) janela().CicluzComprasUI?.iconarLinhas?.(quadro.current!);
  }, [e.vez, e.sigla, e.icone, texto, p]);

  return (
    <>
      <p>Os dados criados nesta prévia são guardados somente neste navegador.</p>
      <form
        id="job-form"
        className="compras-largo compras-etapa"
        onSubmit={(ev) => {
          ev.preventDefault();
          ctl.salvar();
        }}
      >
        <Secao titulo="Dados do cargo">
          <Linha rotulo="Nome do cargo *">
            <input
              id="job-name"
              required
              maxLength={120}
              aria-label="Nome do cargo"
              data-texto-livre="1"
              onInput={(ev) => ctl.digitouNome(ev.currentTarget)}
              onBlur={(ev) => ctl.formatarAoSair(ev.currentTarget)}
            />
          </Linha>
          <Linha rotulo="Nome reduzido">
            <input
              id="job-short-name"
              type="text"
              maxLength={15}
              placeholder="Máximo de 15 caracteres"
              aria-label="Nome reduzido"
              aria-description="Máximo de 15 caracteres, incluindo espaços"
              onInput={ctl.digitouReduzido}
            />
          </Linha>
          <Linha rotulo="Categoria">
            <input
              id="job-category"
              maxLength={80}
              aria-label="Categoria"
              onBlur={(ev) => ctl.formatarAoSair(ev.currentTarget)}
            />
          </Linha>
          <Linha rotulo="Nível profissional">
            <select
              id="job-level"
              aria-label="Nível profissional"
              aria-description="Quem pode executar as etapas da ficha técnica: nível igual ou maior que o mínimo da etapa"
            >
              <option value="">Não se aplica</option>
              {Object.entries(NOMES_NIVEL_PROFISSIONAL).map(([valor, nome]) => (
                <option key={valor} value={valor}>
                  {nome}
                </option>
              ))}
            </select>
          </Linha>
          <Linha rotulo="Descrição resumida">
            <input id="job-description" aria-label="Descrição resumida" />
          </Linha>
        </Secao>
        <fieldset className="compras-fieldset compras-largo" ref={quadro}>
          <legend>Identificador</legend>
          <div className="compras-campo" id="job-linha-modo" data-icone-de="Identificador">
            <span className="compras-rotulo">Tipo</span>
            <select
              id="job-identity-mode"
              aria-label="Identificador"
              onChange={(ev) => ctl.mudarModo(ev.currentTarget.value)}
            >
              <option value="icon">Ícone</option>
              <option value="text">3 caracteres</option>
            </select>
          </div>
          <div className="compras-campo account-previa">
            <span ref={selo} className="job-icon icon-live-badge compras-campo-icone account-previa-icone" />
            <span className="compras-rotulo">{e.nome || "Nome do cargo"}</span>
          </div>
          {texto ? (
            <div className="compras-campo" data-icone-de="Identificador">
              <span className="compras-rotulo">Caracteres *</span>
              <input
                key={e.vez}
                defaultValue={e.sigla}
                required
                maxLength={3}
                autoComplete="off"
                placeholder="Até 3"
                aria-label="Até 3 caracteres"
                data-texto-livre="1"
                onInput={(ev) => ctl.digitouSigla(ev.currentTarget)}
              />
            </div>
          ) : null}
          <Icones p={p} escolhido={e.icone} vez={e.vez} aoMudar={ctl.mudarIcone} hidden={texto} fora={fora} />
        </fieldset>
        <div className="account-biblioteca-fora" ref={fora} />
        <Secao
          titulo="CBO"
          depois={
            <p className="profiles-note">
              Abre a Classificação Brasileira de Ocupações (Ministério do Trabalho) em outra aba. Copie o código e o
              título e cole nos campos acima.
            </p>
          }
        >
          <Linha rotulo="Código CBO">
            <input id="job-cbo" placeholder="0000-00" aria-label="Código CBO" data-texto-livre="1" />
          </Linha>
          <Linha rotulo="Título CBO">
            <input
              id="job-cbo-title"
              aria-label="Título CBO"
              data-texto-livre="1"
              onBlur={(ev) => ctl.formatarAoSair(ev.currentTarget)}
            />
          </Linha>
          <Linha rotulo="Nomes relacionados ao CBO">
            <input
              id="job-aliases"
              aria-label="Nomes relacionados ao CBO"
              data-texto-livre="1"
              onBlur={(ev) => ctl.formatarAoSair(ev.currentTarget)}
            />
          </Linha>
          {/* Buscar CBO: a linha de ação do padrão (o nome e o botão redondo na ponta); tocar na linha faz o mesmo que o botão. */}
          <div
            className="compras-campo lancamento-linha-acao"
            onClick={() => void window.open(CBO, "_blank", "noopener,noreferrer")}
          >
            <span className="compras-rotulo">Buscar CBO no site do governo</span>
            <div className="lancamento-linha-ponta">
              <span className="lancamento-linha-valor" />
              <button
                type="button"
                id="job-cbo-site"
                className="shortcut-circle compras-redondo"
                title="Abrir o site da CBO"
                aria-label="Buscar CBO no site do governo"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m9 6 6 6-6 6" />
                </svg>
              </button>
            </div>
          </div>
        </Secao>
        <Secao
          titulo="Salário de referência"
          depois={
            <p className="profiles-note" id="job-salary-hint">
              {e.dica}
            </p>
          }
        >
          <div className="compras-campo">
            <span className="compras-rotulo" id="job-value-rotulo">
              Salário de referência (R$)
            </span>
            <input
              id="job-value"
              inputMode="decimal"
              readOnly
              placeholder="Definido na atualização salarial"
              aria-labelledby="job-value-rotulo"
            />
          </div>
          <Linha rotulo="Ano de referência">
            <input
              id="job-year"
              type="number"
              min="1900"
              max="2200"
              readOnly
              placeholder="Referência automática"
              aria-label="Ano de referência"
            />
          </Linha>
        </Secao>
        <div className="form-actions">
          <button
            type="button"
            className="btn ghost"
            id="job-cancel"
            ref={(n) => {
              if (n) n.onclick = voltar;
            }}
          >
            Cancelar
          </button>
          <button type="submit" className="btn">
            Salvar
          </button>
        </div>
      </form>
    </>
  );
}
