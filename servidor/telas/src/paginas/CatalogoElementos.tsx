import { useEffect, useState } from "react";
import { Tela } from "../moldura/Tela";
import { EVENTO_TEMA, temaSalvo, type Tema } from "../tema/tema";

// Desenvolvimento do Sistema › Design System › Componentes de Tela › Catálogo de Elementos HTML (27/11/2026, pedido do Washington;
// migração para React, entrega 23, 21/12/2026). O catálogo visual de todos os elementos HTML, em claro e escuro, com os estados lado a
// lado. É uma página própria (dist/acessos/design-system-referencia.html) mostrada num quadro. Só leitura: nada é gravado.
// Por que srcdoc e não src: a publicação manda X-Frame-Options DENY e frame-ancestors 'none', que bloqueiam um quadro que aponte para um
// endereço. O texto da página é lido e entregue ao quadro em srcdoc, sem mexer nos cabeçalhos de segurança. O tema vai no data-tema do
// quadro (a página lê ao abrir: "light" ou "dark"); trocar o tema recarrega o quadro. Era dist/acessos/ds-referencia.js, com os mesmos textos.
const ARQUIVO = "/acessos/design-system-referencia.html?v=20261127";
type Carga = { situacao: "carregando" } | { situacao: "erro" } | { situacao: "pronta"; html: string };

export function CatalogoElementos() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [tema, setTema] = useState<Tema>(temaSalvo);

  useEffect(() => {
    const mudou = (e: Event) => setTema((e as CustomEvent<Tema>).detail);
    window.addEventListener(EVENTO_TEMA, mudou);
    return () => window.removeEventListener(EVENTO_TEMA, mudou);
  }, []);
  useEffect(() => {
    let vivo = true;
    fetch(ARQUIVO, { cache: "no-cache" })
      .then(async (r) => {
        if (!r.ok) throw new Error("http " + r.status);
        const html = await r.text();
        if (vivo) setCarga({ situacao: "pronta", html });
      })
      .catch(() => {
        if (vivo) setCarga({ situacao: "erro" });
      });
    return () => {
      vivo = false;
    };
  }, []);

  return (
    <Tela
      origem="configuracoes"
      titulo="Catálogo de Elementos HTML"
      subtitulo="Todos os elementos HTML, com estados, em claro e escuro"
    >
      <p className="texto-suave">
        Todos os elementos HTML do sistema, com estados e nos temas claro e escuro. Só leitura: nada é gravado aqui. A
        regra escrita de cada assunto está nos outros tópicos do Design System.
      </p>
      {carga.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : carga.situacao === "erro" ? (
        <div className="aviso aviso-erro" role="alert">
          <strong>Não foi possível carregar a referência.</strong> Confira a conexão e abra de novo. Nada foi alterado.
        </div>
      ) : (
        <iframe
          key={tema}
          className="ds-referencia-quadro"
          title="Design System Referência: catálogo visual dos elementos HTML"
          allow="clipboard-write; fullscreen"
          allowFullScreen
          data-tema={tema === "sombra" ? "dark" : "light"}
          srcDoc={carga.html}
        />
      )}
    </Tela>
  );
}
