// "@cicluz/shared" dentro do site: só as regras que a etapa Contrato e as consultas públicas usam. O índice inteiro do pacote traria o Zod e as regras de todos os
// módulos para o bundle (250 KB a mais em toda visita ao site). tsconfig.json › paths e vite.config.ts › alias.
export * as Clientes from "@cicluz/shared/clientes-regras.ts";
export * as ContratoDocumento from "@cicluz/shared/contrato-documento.ts";
export * as Fornecedores from "@cicluz/shared/fornecedores.ts";
export * as ProducaoDominio from "@cicluz/shared/producao/producao-dominio.ts";
export { formatarNomeSistema } from "@cicluz/shared/nome-sistema.ts";
