import { Botao, BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { LinhaDe, Quadro, Secao } from "../../componentes/JanelaDoSite.tsx";
import type { Pessoa } from "../../site/globais.ts";
import { CATEGORIAS, COMPROVANTES, enderecoDoModelo, MODELOS, PESSOAIS, type Categoria } from "./categorias.ts";
import { ativos, pessoaPorId, type Controle } from "./controle.ts";
import { daCategoria, estadoDe } from "./dados.ts";
import { janelaConferir } from "./Janelas.tsx";
import { recibos } from "./Comprovantes.tsx";
import { pessoaisRecebidos } from "./Pessoais.tsx";
import { Marca, PainelDaPessoa } from "./Pessoa.tsx";
import { contar, ESTADO, estadoDoRegistro, temArquivo, type Estado } from "./regras.ts";
import { Baixar, verArquivos, verModelo } from "./Visor.tsx";

const Item = (p: { estado: Estado; numero: string; nome: string; nota: string; abrir: () => void }) => (
  <button className="docs-nav-item" type="button" onClick={p.abrir}>
    <Marca estado={p.estado} />
    <span className="docs-nav-index">{p.numero}</span>
    <span className="docs-nav-name">{p.nome}</span>
    <small>{p.nota}</small>
  </button>
);

/** A lista: os documentos da empresa, os pessoais do Cadastro Completo e os comprovantes que a plataforma gera. */
export function Lista({ ctl }: { ctl: Controle }) {
  const equipe = ativos();
  const pessoais = pessoaisRecebidos();
  const porConferir = pessoais.filter((x) => !x.r.checkedAt).length;
  const comprovantes = recibos().length;
  return (
    <>
      <h3 className="uniforms-heading">Documentos internos da empresa</h3>
      <div className="docs-nav docs-index">
        {CATEGORIAS.map((c, i) => {
          const s = contar(equipe.map((p) => estadoDe(p.id, c.id)));
          return (
            <Item
              key={c.id}
              estado={s.total && s.done + s.na === s.total ? "done" : s.review ? "review" : "pending"}
              numero={String(i + 1)}
              nome={c.name}
              nota={
                `${s.done} de ${s.total - s.na} concluído(s)` +
                (s.review ? ` · ${s.review} a conferir` : "") +
                (s.na ? ` · ${s.na} não aplicável` : "")
              }
              abrir={() => ctl.abrir(c.id)}
            />
          );
        })}
      </div>
      <h3 className="uniforms-heading">{PESSOAIS.nome}</h3>
      <div className="docs-nav docs-index">
        <Item
          estado={!pessoais.length ? "na" : porConferir ? "review" : "done"}
          numero="•"
          nome={PESSOAIS.nome}
          nota={
            pessoais.length
              ? `${pessoais.length} recebido(s) pelo Cadastro Completo` +
                (porConferir ? ` · ${porConferir} a conferir` : "")
              : "Nenhum recebido pelo Cadastro Completo"
          }
          abrir={() => ctl.abrir(PESSOAIS.id)}
        />
      </div>
      <h3 className="uniforms-heading">Gerados pela plataforma</h3>
      <div className="docs-nav docs-index">
        <Item
          estado={comprovantes ? "done" : "na"}
          numero="•"
          nome={COMPROVANTES.nome}
          nota={comprovantes ? comprovantes + " comprovante(s) de entrega, venda ou devolução" : "Nenhum comprovante"}
          abrir={() => ctl.abrir(COMPROVANTES.id)}
        />
      </div>
    </>
  );
}

/** Um documento: o modelo e todos os colaboradores ativos com a situação dele. */
export function Documento({ ctl, cat, pessoaId }: { ctl: Controle; cat: Categoria; pessoaId: string }) {
  const m = MODELOS[cat.id];
  const equipe = ativos();
  const s = contar(equipe.map((p) => estadoDe(p.id, cat.id)));
  const pessoa = pessoaId ? pessoaPorId(pessoaId) : undefined;
  return (
    <>
      <div className="people-banner-tools">
        <Botao secundario onClick={() => ctl.abrir("")}>
          ← Documentos Colaboradores
        </Botao>
      </div>
      <div className="transferencia-tela transferencia-corpo">
        <Secao titulo="Ir para outro documento">
          <Quadro>
            <LinhaDe rotulo="Documento">
              <select value={cat.id} onChange={(e) => ctl.abrir(e.currentTarget.value)}>
                {CATEGORIAS.map((c, i) => (
                  <option key={c.id} value={c.id}>
                    {i + 1 + ". " + c.name}
                  </option>
                ))}
              </select>
            </LinhaDe>
          </Quadro>
        </Secao>
      </div>
      <section className="profiles-section docs-model">
        <h3>{cat.name}</h3>
        {m ? (
          <div className="people-banner-tools">
            <Botao onClick={() => verModelo(cat)}>Visualizar Modelo</Botao>
            <Baixar rotulo="Baixar Modelo" endereco={enderecoDoModelo(m.pdf)} nome={m.file + ".pdf"} />
            {m.original ? (
              <Baixar rotulo="Baixar original (DOCX)" endereco={enderecoDoModelo(m.original)} nome={m.file + ".docx"} />
            ) : null}
          </div>
        ) : (
          <p className="profiles-note">
            {cat.id === "contrato"
              ? "Modelo do contrato de trabalho ainda não disponibilizado."
              : "Modelo deste documento ainda não disponibilizado pela empresa: anexe o documento assinado."}
          </p>
        )}
        {cat.note ? <p className="profiles-note">{cat.note}</p> : null}
        {cat.sensitive ? (
          <p className="people-alert">
            Documento com dados de saúde: abra os anexos somente na área do DP. Esta versão não tem controle de acesso
            por perfil.
          </p>
        ) : null}
      </section>
      <h3 className="uniforms-heading">Colaboradores</h3>
      <p className="profiles-note">
        {equipe.length
          ? `${s.done} concluído(s) · ${s.review} aguardando conferência · ${s.pending} pendente(s)` +
            (s.na ? ` · ${s.na} não aplicável` : "")
          : "Nenhum colaborador ativo. Colaboradores ativados em Colaboradores Cadastrados aparecem aqui automaticamente."}
      </p>
      {equipe.length ? (
        <div className="uniforms-table-wrap">
          <Tabela
            key={ctl.loja.ler().vez}
            cabecalho={["Colaborador", "Função", "Status", "Ações"]}
            classe="uniforms-table docs-table"
          >
            {equipe.map((p) => (
              <LinhaDaPessoa key={p.id} ctl={ctl} cat={cat} p={p} aberta={p.id === pessoaId} />
            ))}
          </Tabela>
        </div>
      ) : null}
      {pessoa ? <PainelDaPessoa key={pessoa.id + cat.id} ctl={ctl} p={pessoa} cat={cat} /> : null}
    </>
  );
}

function LinhaDaPessoa({ ctl, cat, p, aberta }: { ctl: Controle; cat: Categoria; p: Pessoa; aberta: boolean }) {
  const estado = estadoDe(p.id, cat.id);
  const k = daCategoria(p.id, cat.id);
  const comArquivo = k.records.filter(temArquivo);
  const semArquivo = k.records.find((r) => !temArquivo(r)) ?? null;
  const podeAnexar = !k.na && (!!semArquivo || !k.records.length);
  const conferir = k.records.find((r) => estadoDoRegistro(r) === "review");
  const alternar = () => {
    ctl.loja.mudar({ pessoaId: aberta ? "" : p.id });
    if (!aberta)
      requestAnimationFrame(() =>
        document
          .querySelector("#documents-view .docs-person-panel")
          ?.scrollIntoView({ block: "start", behavior: "smooth" }),
      );
  };
  return (
    <tr className={aberta ? "is-selected" : undefined}>
      <td>{p.name}</td>
      <td>{p.jobName || "—"}</td>
      <td className="docs-status-cell">
        <Marca estado={estado} />
        <span>{ESTADO[estado].texto + (comArquivo.length > 1 ? ` · ${comArquivo.length} registros` : "")}</span>
      </td>
      <td className="uniforms-row-actions">
        {podeAnexar ? (
          <>
            <BotaoIcone
              rotulo={"Tirar foto do documento assinado de " + p.name}
              icone="camera"
              destaque
              onClick={() => ctl.escolherArquivo(p, cat, semArquivo, "new", true)}
            />
            <BotaoIcone
              rotulo={"Anexar documento assinado de " + p.name}
              icone="clipe"
              destaque
              onClick={() => ctl.escolherArquivo(p, cat, semArquivo, "new", false)}
            />
          </>
        ) : null}
        {comArquivo.length ? (
          <BotaoIcone
            rotulo={"Visualizar documento de " + p.name}
            icone="ver"
            onClick={() =>
              verArquivos(
                cat.name + " — " + p.name,
                comArquivo.flatMap((r) => r.files),
                !!cat.sensitive,
              )
            }
          />
        ) : null}
        {conferir ? (
          <BotaoIcone
            rotulo={"Conferir documento de " + p.name}
            icone="ok"
            destaque
            onClick={() => janelaConferir({ p, cat, avisar: (aviso) => ctl.loja.mudar({ aviso }) }, conferir)}
          />
        ) : null}
        <BotaoIcone rotulo={"Mais opções de " + p.name} icone="editar" onClick={alternar} />
      </td>
    </tr>
  );
}
