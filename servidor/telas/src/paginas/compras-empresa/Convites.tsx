import type { PedidoCompra as PC } from "@cicluz/shared";
import { useState } from "react";

// Os fornecedores de uma cotação (migração para React, 22/12/2026). Quem compra registra a resposta de cada um, com login. Com o acesso externo
// ligado no servidor (linkExterno), há também o link de cada fornecedor, para copiar ou mandar pelo WhatsApp; desligado, o servidor nem manda o
// link. O sistema não manda mensagem sozinho: quem envia é a pessoa, no WhatsApp dela. O token vai depois do "#", que o navegador
// não manda ao servidor (não fica em registro nenhum).
const linkDaCotacao = (token: string) => `${location.origin}/novo/cotacao-fornecedor#${token}`;
const linkDoWhatsapp = (whatsapp: string, numero: number, token: string) => {
  const d = whatsapp.replace(/\D/g, "");
  const mensagem = `Olá! Segue a nossa cotação nº ${numero}. Responda por este link: ${linkDaCotacao(token)}`;
  return `https://wa.me/${d.length > 11 ? d : "55" + d}?text=${encodeURIComponent(mensagem)}`;
};
const SITUACAO: Record<PC.ConviteEnviado["situacao"], { texto: string; classe: string }> = {
  respondeu: { texto: "Respondeu", classe: "etiqueta etiqueta-ok" },
  cotando: { texto: "Cotando", classe: "etiqueta" },
  enviado: { texto: "Sem resposta", classe: "etiqueta" },
};

export function ListaDeConvites({
  numero,
  convites,
  linkExterno,
  aoRegistrar,
}: {
  numero: number;
  convites: readonly PC.ConviteEnviado[];
  linkExterno: boolean;
  aoRegistrar?: ((conviteId: string) => void) | undefined;
}) {
  const [copiado, setCopiado] = useState<string | null>(null);
  return (
    <>
      <ul className="lista" aria-label="Fornecedores da cotação">
        {convites.map((c) => (
          <li key={c.id} className="item item-coluna">
            <div className="item-principal">
              <strong>{c.nome}</strong>
              <small>
                {c.itens} item(ns) · {c.whatsapp || "sem WhatsApp"}
              </small>
            </div>
            <div className="item-acoes">
              <span className={SITUACAO[c.situacao].classe}>{SITUACAO[c.situacao].texto}</span>
              {linkExterno && c.token ? (
                <>
                  <button
                    type="button"
                    className="botao"
                    aria-label={`Copiar o link de ${c.nome}`}
                    onClick={() =>
                      void navigator.clipboard?.writeText(linkDaCotacao(c.token)).then(
                        () => setCopiado(c.id),
                        () => setCopiado(null),
                      )
                    }
                  >
                    {copiado === c.id ? "Link copiado" : "Copiar link"}
                  </button>
                  {c.whatsapp ? (
                    <a
                      className="botao botao-cheio"
                      href={linkDoWhatsapp(c.whatsapp, numero, c.token)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Enviar pelo WhatsApp: ${c.nome}`}
                    >
                      Enviar pelo WhatsApp
                    </a>
                  ) : null}
                </>
              ) : null}
              {aoRegistrar ? (
                <button
                  type="button"
                  className="botao"
                  aria-label={`${c.situacao === "respondeu" ? "Ver a resposta de" : "Registrar a resposta de"} ${c.nome}`}
                  onClick={() => aoRegistrar(c.id)}
                >
                  {c.situacao === "respondeu" ? "Ver resposta" : "Registrar resposta"}
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      <p className="texto-suave">
        {linkExterno
          ? "Mande o link a cada fornecedor pelo WhatsApp. Ele responde pelo celular, sem senha, até o prazo da cotação, e a resposta aparece em MER - Cotação por Fornecedor. Quem tem o link responde por ele: envie só ao fornecedor certo."
          : "Fale com cada fornecedor e registre aqui o que ele responder, até o prazo da cotação."}
      </p>
    </>
  );
}
