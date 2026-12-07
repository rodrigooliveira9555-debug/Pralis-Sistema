/* DES - Admissão / Contratação (DP bloco 05b, 06/12/2026): o checklist da admissão de cada pessoa, no cartão que estava vazio em
   Lançamentos Colaboradores. A situação de cada item sai da tela dele — Cadastro Simples, Exame, Período de Teste, Cadastro Completo e
   ativação (servidor); Documentos, Contrato e Uniformes (ainda no aparelho) — e nunca é copiada. O servidor guarda só o que é manual:
   responsável, prazo, observação e a situação da Capacitação (sem tela própria) e do "não aplicável" do uniforme. "Admissão
   regularizada" é um estado à parte: não trava a ativação. A tabela, a lista e a janela são as de dist/dp/checklist-tela.js. */
(()=>{
'use strict';
const P=window.CicluzPeople,T=window.CicluzChecklistTela;if(!P||!T)return;
/* A mesma lista de servidor/shared/src/dp/checklist.ts (o servidor recusa item fora dela). etapa = chave de P.stages. */
const ITENS=[
 {id:'cadastro',nome:'Cadastro Simples',etapa:'simple'},
 {id:'exame',nome:'Exame Admissional APTO',etapa:'exam',abrir:p=>window.showExams?.({personId:p.id,type:'ADMISSIONAL'})},
 {id:'periodo',nome:'Período de Teste aprovado',etapa:'trial',abrir:p=>window.showTrial?.({personId:p.id})},
 {id:'completo',nome:'Cadastro Completo',etapa:'complete'},
 {id:'documentos',nome:'Documentos assinados',abrir:()=>window.CicluzDocuments?.show()},
 {id:'contrato',nome:'Contrato de Trabalho assinado',abrir:p=>window.CicluzDocuments?.show({cat:'contrato',personId:p.id})},
 {id:'uniforme',nome:'Uniforme do cargo entregue',situacoes:['nao_aplicavel'],segue:'Segue os lançamentos de uniforme',abrir:p=>window.showUniforms?.('launch',{collaboratorId:p.id})},
 {id:'capacitacao',nome:'Capacitação inicial',situacoes:['entregue','nao_aplicavel']},
 {id:'ativacao',nome:'Colaborador ativado',etapa:'active'}];
const DA_ETAPA={done:'feito',legacy:'na',progress:'andamento',pending:'pendente',attention:'atencao',failed:'bloqueado',blocked:'bloqueado'};

function documentos(p){const D=window.CicluzDocuments;if(!D)return {estado:'pendente',texto:'Tela de Documentos indisponível'};const cats=D.CATS.filter(c=>c.id!=='contrato');let feito=0,na=0,rev=0;
 for(const c of cats){const s=D.catState(p.id,c.id);if(s==='done')feito++;else if(s==='na')na++;else if(s==='review')rev++}const ap=cats.length-na;
 if(!ap)return {estado:'na',texto:'Nenhum se aplica'};const t=feito+' de '+ap+' conferidos';return feito===ap?{estado:'feito',texto:t}:{estado:rev?'andamento':'pendente',texto:t+(rev?' · '+rev+' aguardando conferência':'')}}
function contrato(p){const s=window.CicluzDocuments?.catState(p.id,'contrato');return ({done:{estado:'feito',texto:'Conferido pelo DP'},na:{estado:'na',texto:'Não aplicável'},review:{estado:'andamento',texto:'Aguardando conferência'}})[s]||{estado:'pendente',texto:'Pendente'}}
function uniforme(p,m){if(m?.situacao==='nao_aplicavel')return {estado:'na',texto:'Não aplicável'};const r=window.CicluzUniformStore?.previstoDoColaborador(p.id);
 if(!r?.referencia)return {estado:'pendente',texto:'Cargo sem referência de uniforme'};const t=r.entregue+' de '+r.previsto+' peça'+(r.previsto>1?'s':'');return r.entregue>=r.previsto?{estado:'feito',texto:t}:{estado:r.entregue?'andamento':'pendente',texto:t}}
function situacao(p,def,m){if(def.id==='exame'&&!P.podeVerSaude())return {estado:'bloqueado',texto:'Sem acesso a dado de saúde'};if(def.etapa){const s=P.stages(p).find(x=>x.key===def.etapa);return {estado:DA_ETAPA[s?.state]||'pendente',texto:s?.text||'—'}}
 return def.id==='documentos'?documentos(p):def.id==='contrato'?contrato(p):def.id==='uniforme'?uniforme(p,m):T.manualFeito(m)}

const tela=T.criar({viewId:'admission-view',titulo:'DES - Admissão / Contratação',tituloCurto:'Admissão / Contratação',processo:'admissao',itens:ITENS,situacao,
 nota:'Checklist da admissão de cada pessoa. A situação de cada item vem da tela dele; aqui o DP define quem responde pela pendência, o prazo e a observação. Admissão regularizada é diferente de Cadastro Completo e não trava a ativação.',
 pessoas:()=>P.get().people.filter(p=>!p.demo&&(p.status==='CANDIDATO'||p.status==='ATIVO')),rotulo:p=>p.name+(p.status==='ATIVO'?' (ativo)':' (candidato)'),podeEditar:()=>true,
 emAberto:(p,r)=>p.status==='CANDIDATO'||!r.completo,tituloLista:'Admissões em aberto',vazio:'Nenhuma admissão em aberto.',
 textoCompleto:'Admissão regularizada: todos os itens feitos ou não aplicáveis.',rotuloCompleto:'Regularizada'});
window.showAdmission=tela.show;
})();
