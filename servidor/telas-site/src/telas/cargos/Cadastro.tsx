import { useLayoutEffect, useRef, type ReactNode } from "react";
import { NOMES_NIVEL_PROFISSIONAL } from "@cicluz/shared/dp/cargos.ts";
import { useLoja } from "../../site/loja.ts";
import type { ControleDoCadastro } from "./cadastro.ts";
import { Icones } from "./Icones.tsx";
import { janela, type PecasDosCargos } from "./site.ts";

// DES - Cargos C/Salários › cadastro do cargo (a view #job-edit). O formulário é montado uma vez e preenchido a cada abertura
// (cadastro.ts).

const CBO = "https://cbo.mte.gov.br/cbosite/pages/pesquisas/BuscaPorTitulo.jsf";

const Secao = ({ titulo, children, depois }: { titulo: string; children: ReactNode; depois?: ReactNode }) => (
  <section className="transferencia-secao">
    <h4 className="transferencia-secao-titulo">{titulo}</h4>
    <div className="transferencia-quadro">{children}</div>
    {depois}
  </section>
);
const Linha = ({ rotulo, children }: { rotulo: string; children: ReactNode }) => (
  <div className="transferencia-linha">
    <span className="transferencia-linha-rotulo">{rotulo}</span>
    {children}
  </div>
);
const CONTROLE = "transferencia-linha-controle";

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
  const quadro = useRef<HTMLDivElement>(null);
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
        className="transferencia-tela transferencia-corpo"
        onSubmit={(ev) => {
          ev.preventDefault();
          ctl.salvar();
        }}
      >
        <Secao titulo="Dados do cargo">
          <Linha rotulo="Nome do cargo *">
            <input
              id="job-name"
              className={CONTROLE}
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
              className={CONTROLE}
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
              className={CONTROLE}
              maxLength={80}
              aria-label="Categoria"
              onBlur={(ev) => ctl.formatarAoSair(ev.currentTarget)}
            />
          </Linha>
          <Linha rotulo="Nível profissional">
            <select
              id="job-level"
              className={CONTROLE}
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
            <input id="job-description" className={CONTROLE} aria-label="Descrição resumida" />
          </Linha>
        </Secao>
        <section className="transferencia-secao">
          <h4 className="transferencia-secao-titulo">Identificador</h4>
          <div className="transferencia-quadro" ref={quadro}>
            <div className="transferencia-linha" id="job-linha-modo" data-icone-de="Identificador">
              <span className="transferencia-linha-rotulo">Tipo</span>
              <select
                id="job-identity-mode"
                className={CONTROLE}
                aria-label="Identificador"
                onChange={(ev) => ctl.mudarModo(ev.currentTarget.value)}
              >
                <option value="icon">Ícone</option>
                <option value="text">3 caracteres</option>
              </select>
            </div>
            <div className="transferencia-linha account-previa">
              <span ref={selo} className="job-icon icon-live-badge compras-campo-icone account-previa-icone" />
              <span className="transferencia-linha-rotulo">{e.nome || "Nome do cargo"}</span>
            </div>
            {texto ? (
              <div className="transferencia-linha" data-icone-de="Identificador">
                <span className="transferencia-linha-rotulo">Caracteres *</span>
                <input
                  key={e.vez}
                  className={CONTROLE}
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
          </div>
        </section>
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
            <input
              id="job-cbo"
              className={CONTROLE}
              placeholder="0000-00"
              aria-label="Código CBO"
              data-texto-livre="1"
            />
          </Linha>
          <Linha rotulo="Título CBO">
            <input
              id="job-cbo-title"
              className={CONTROLE}
              aria-label="Título CBO"
              data-texto-livre="1"
              onBlur={(ev) => ctl.formatarAoSair(ev.currentTarget)}
            />
          </Linha>
          <Linha rotulo="Nomes relacionados ao CBO">
            <input
              id="job-aliases"
              className={CONTROLE}
              aria-label="Nomes relacionados ao CBO"
              data-texto-livre="1"
              onBlur={(ev) => ctl.formatarAoSair(ev.currentTarget)}
            />
          </Linha>
          <button
            type="button"
            id="job-cbo-site"
            className="transferencia-linha transferencia-linha-acao"
            onClick={() => void window.open(CBO, "_blank", "noopener,noreferrer")}
          >
            <span className="transferencia-linha-rotulo">Buscar CBO no site do governo</span>
            <span className="transferencia-linha-valor" />
            <span className="transferencia-seta" aria-hidden="true">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </span>
          </button>
        </Secao>
        <Secao
          titulo="Salário de referência"
          depois={
            <p className="profiles-note" id="job-salary-hint">
              {e.dica}
            </p>
          }
        >
          <div className="transferencia-linha">
            <span className="transferencia-linha-rotulo" id="job-value-rotulo">
              Salário de referência (R$)
            </span>
            <input
              id="job-value"
              className={CONTROLE}
              inputMode="decimal"
              readOnly
              placeholder="Definido na atualização salarial"
              aria-labelledby="job-value-rotulo"
            />
          </div>
          <Linha rotulo="Ano de referência">
            <input
              id="job-year"
              className={CONTROLE}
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
