import { ARQUITETURA_SOFTWARE } from "./documentos/arquiteturaSoftware";
import { IconeDoCartao, TelaDocumento } from "./documentos/Documento";
import { PADRAO_CADASTRO_CLIENTE } from "./documentos/padraoCadastroCliente";

// Desenvolvimento do Sistema: os dois documentos de leitura (Rodrigo, 11/12/2026), em React desde a migração (frente 2, entrega 24,
// 22/12/2026). Eram a tela de leitura do dist/desenvolvimento-menu.js com o texto de dist/documentacao/. O título e o caminho são os
// de antes: o nome do cartão e "Desenvolvimento do Sistema · <grupo>".

export function ArquiteturaSoftware() {
  return (
    <TelaDocumento
      titulo="Padrão Técnico de Arquitetura de Software"
      subtitulo="Desenvolvimento do Sistema · Arquitetura de Software / Stack Tecnológica"
      selo={
        <IconeDoCartao>
          <path d="M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14" />
        </IconeDoCartao>
      }
      documento={ARQUITETURA_SOFTWARE}
    />
  );
}

export function PadraoCadastroCliente() {
  return (
    <TelaDocumento
      titulo="Padrão do Cadastro de Cliente"
      subtitulo="Desenvolvimento do Sistema · Componentes de Tela"
      selo={
        <IconeDoCartao>
          <path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.4-4-7.8-9-7.8z" />
          <circle cx="7.5" cy="10.5" r="1" />
          <circle cx="10.5" cy="7" r="1" />
          <circle cx="15" cy="7.5" r="1" />
        </IconeDoCartao>
      }
      documento={PADRAO_CADASTRO_CLIENTE}
    />
  );
}
