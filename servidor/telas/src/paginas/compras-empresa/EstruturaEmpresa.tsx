import { Tela } from "../../moldura/Tela";
import { Secao } from "../produto/Partes";

// Configurações › Empresa › Estrutura de Dados da Empresa (18/11/2026, Rodrigo): por enquanto só o cartão no menu. O conteúdo ainda vai ser
// definido por ele; a tela diz isso e não grava nada. Migração para React (22/12/2026): era o fim de dist/acessos/empresa.js.
export function EstruturaEmpresa() {
  return (
    <Tela origem="configuracoes" titulo="Estrutura de Dados da Empresa" subtitulo="Em definição">
      <Secao titulo="Em definição.">
        <p className="texto-suave">O conteúdo desta tela ainda vai ser definido. Nada é gravado aqui por enquanto.</p>
      </Secao>
    </Tela>
  );
}
