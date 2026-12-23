import { useRef, useState, type FormEvent } from "react";
import { Botao } from "../../componentes/Basicos.tsx";
import { Aviso, Erro } from "../../componentes/Mensagens.tsx";
import { novoId } from "../../site/documento.ts";
import { site } from "../../site/globais.ts";
import { alternarModelo, dados, guardarModelo, modelosAtivos } from "./dados.ts";
import { verModelo } from "./site.ts";

export const SEM_MODELO = "Modelo oficial de Contrato de Trabalho pendente de disponibilização.";

/** O modelo oficial (PDF) aprovado pela empresa: cadastrar, ver, desativar e reativar. */
export function Modelos({ mudou }: { mudou: () => void }) {
  const nome = useRef<HTMLInputElement>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const oficial = useRef<HTMLInputElement>(null);
  const [mensagem, setMensagem] = useState({ erro: "", aviso: "" });
  const falhou = (erro: string) => setMensagem({ erro, aviso: "" });
  const ativos = modelosAtivos();
  const cadastrar = async (e: FormEvent) => {
    e.preventDefault();
    falhou("");
    const guarda = site().CicluzDocuments?.files;
    const texto = nome.current!.value.trim(),
      f = arquivo.current!.files?.[0];
    const erros: string[] = [];
    if (!texto) erros.push("Informe o nome do modelo.");
    if (!f) erros.push("Escolha o arquivo PDF do modelo.");
    if (!oficial.current!.checked) erros.push("Confirme que é o modelo oficial aprovado.");
    if (f) {
      const ruim = guarda ? await guarda.inspect(f) : "Armazenamento indisponível.";
      if (ruim) erros.push(ruim);
      else if (f.type !== "application/pdf") erros.push("Use o modelo em PDF.");
    }
    if (erros.length || !f || !guarda) return falhou(erros.join(" "));
    const id = novoId();
    try {
      await guarda.put(id, f);
    } catch {
      return falhou("Não foi possível guardar o modelo neste navegador.");
    }
    if (!guardarModelo(texto, { id, name: f.name, type: f.type, size: f.size }))
      return falhou("Não foi possível salvar neste navegador.");
    nome.current!.value = "";
    arquivo.current!.value = "";
    oficial.current!.checked = false;
    setMensagem({ erro: "", aviso: "Modelo oficial cadastrado." });
    mudou();
  };
  return (
    <form className="form-fields uniforms-form" noValidate onSubmit={cadastrar}>
      <h3 className="uniforms-wide uniforms-heading">Modelo oficial</h3>
      <p className="uniforms-wide">
        <span className={"pill " + (ativos.length ? "p-green" : "p-yellow")}>
          {ativos.length ? "Modelo oficial disponível: " + ativos.map((m) => m.name).join(", ") : SEM_MODELO}
        </span>
      </p>
      <label>
        Nome do modelo *
        <input ref={nome} maxLength={100} aria-label="Nome do modelo" />
      </label>
      <label>
        Arquivo do modelo (PDF) *
        <input ref={arquivo} type="file" accept="application/pdf" aria-label="Arquivo do modelo (PDF)" />
      </label>
      <label className="uniforms-wide jornada-check">
        <input ref={oficial} type="checkbox" />
        <span>Confirmo que este é o modelo oficial aprovado pela empresa</span>
      </label>
      <Erro texto={mensagem.erro} />
      <Aviso texto={mensagem.aviso} />
      <div className="uniforms-wide actions">
        <button className="btn" type="submit">
          Cadastrar modelo
        </button>
      </div>
      <div className="uniforms-wide">
        {dados().models.map((m) => (
          <div key={m.id} className="people-banner-tools">
            <span>{m.name + " · " + m.file.name + (m.active ? "" : " (inativo)")}</span>
            <Botao secundario onClick={() => verModelo(m.name, m.file)}>
              Ver
            </Botao>
            <Botao
              key={String(m.active)}
              secundario
              onClick={() => {
                alternarModelo(m.id);
                mudou();
              }}
            >
              {m.active ? "Desativar" : "Reativar"}
            </Botao>
          </div>
        ))}
      </div>
    </form>
  );
}
