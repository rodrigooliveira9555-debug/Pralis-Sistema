/* DES - Demissão / Desligamento (DP bloco 05c, 06/12/2026): o único lugar para iniciar, concluir e cancelar o desligamento (decisão
   do Marco: os botões saíram da ficha de DES - Cadastro Colaborador, que só mostra a situação) e o checklist da demissão. O
   desligamento mora no servidor (POST /api/dp/colaboradores/:id/desligamento, .../concluir, .../cancelar); concluir inativa a pessoa.
   O checklist não trava a conclusão: a janela mostra o que está em aberto e o DP confirma que analisou. Tabela e janela do item:
   dist/dp/checklist-tela.js. */
(()=>{
'use strict';
const P=window.CicluzPeople,U=window.CicluzUniformUI,T=window.CicluzChecklistTela;if(!P||!U||!T)return;
const {el,button,dateBR,dialog,confirmDialog}=U;
/* A mesma lista de servidor/shared/src/dp/checklist.ts (processo demissao). */
const ITENS=[
 {id:'exame',nome:'Exame Demissional',etapa:true,abrir:p=>window.showExams?.({personId:p.id,type:'DEMISSIONAL'})},
 {id:'uniforme',nome:'Uniformes devolvidos',situacoes:['nao_aplicavel'],segue:'Segue os lançamentos de uniforme',abrir:p=>window.showUniforms?.('launch',{collaboratorId:p.id})},
 {id:'patrimonio',nome:'Patrimônio e crachá devolvidos',situacoes:['entregue','nao_aplicavel']},
 {id:'lancamentos',nome:'Lançamentos conferidos',situacoes:['entregue','nao_aplicavel'],abrir:p=>window.showCollaborators?.({personId:p.id})},
 {id:'rescisao',nome:'Dados da rescisão ao contador',situacoes:['entregue','nao_aplicavel']},
 {id:'conclusao',nome:'Desligamento concluído',etapa:true}];
/* O desligamento que vale aqui: em andamento, ou concluído de quem segue inativo (reativado depois, começa outro). */
const atual=p=>p.dismissal&&(p.dismissal.status==='andamento'||p.status==='INATIVO')?p.dismissal:null;
const examSituation=e=>!e?'Nenhum exame demissional registrado':e.type+' · '+e.scheduleStatus+(e.date?' em '+dateBR(e.date)+(e.time?' '+e.time:''):'')+' · resultado: '+e.result;
const exameDo=p=>atual(p)?.status==='concluido'?P.get().exams.find(e=>e.id===p.dismissal.examId):P.dismissalExams(p)[0];
function exame(p){if(!atual(p))return {estado:'bloqueado',texto:'Inicie o desligamento'};const e=exameDo(p);if(!e)return {estado:'pendente',texto:'Sem exame demissional'};
 return e.result==='APTO'?{estado:'feito',texto:'APTO'}:e.result==='NÃO APTO'?{estado:'atencao',texto:'NÃO APTO · análise do DP'}:{estado:'andamento',texto:e.scheduleStatus+(e.date?' · '+dateBR(e.date):'')}}
function uniforme(p,m){if(m?.situacao==='nao_aplicavel')return {estado:'na',texto:'Não aplicável'};const n=window.CicluzUniformStore?.pecasComColaborador(p.id)??0;
 return n?{estado:'pendente',texto:n+' peça'+(n>1?'s':'')+' com o colaborador'}:{estado:'feito',texto:'Nenhuma peça com o colaborador'}}
function conclusao(p){const d=atual(p);return d?.status==='concluido'?{estado:'feito',texto:'Concluído em '+dateBR(d.date)}:d?{estado:'pendente',texto:'Em andamento'}:{estado:'bloqueado',texto:'Não iniciado'}}
function situacao(p,def,m){return def.id==='exame'?(P.podeVerSaude()?exame(p):{estado:'bloqueado',texto:'Sem acesso a dado de saúde'}):def.id==='uniforme'?uniforme(p,m):def.id==='conclusao'?conclusao(p):T.manualFeito(m)}
/* Quem aparece: ativos (para iniciar) e inativos com desligamento concluído (a rescisão pode fechar depois). */
const pessoas=()=>P.get().people.filter(p=>!p.demo&&(p.status==='ATIVO'||(p.status==='INATIVO'&&p.dismissal?.status==='concluido')));

/* Situação do desligamento e os três atos, acima do checklist. */
function topo(p,box){const d=atual(p),tools=el('div','people-banner-tools');
 box.append(el('p','people-next',!d?p.name+' está ativo, sem desligamento em andamento. Iniciar não inativa: o DP conclui depois.':d.status==='andamento'?'Desligamento em andamento desde '+dateBR(d.startedDay)+'. '+p.name+' segue ativo até o DP concluir.':'Desligamento concluído em '+dateBR(d.date)+': '+p.name+' está inativo.'));
 if(!d&&p.status==='ATIVO')tools.append(button('Iniciar desligamento',()=>iniciar(p),'btn'));
 if(d?.status==='andamento')tools.append(button('Exame Demissional',()=>window.showExams?.({personId:p.id,type:'DEMISSIONAL'}),'btn'),button('Concluir desligamento',()=>concluir(p),'btn'),button('Cancelar desligamento',()=>cancelar(p)));
 if(tools.childElementCount)box.append(tools)}
const repintar=msg=>{tela.pintar();if(msg)tela.status.textContent=msg};
function iniciar(p){confirmDialog('Iniciar desligamento?','O desligamento de '+p.name+' ficará em andamento e '+p.name+' continua ativo até o DP concluir. Depois, lance o Exame Demissional e acompanhe o checklist aqui. Nenhum dado é excluído.','Iniciar Desligamento',()=>P.startDismissal(p.id),()=>repintar('Desligamento de '+p.name+' iniciado.'))}
function cancelar(p){confirmDialog('Cancelar desligamento?','O desligamento de '+p.name+' será cancelado e o colaborador segue ativo. Exames já registrados permanecem no histórico.','Cancelar desligamento',()=>P.cancelDismissal(p.id),()=>repintar('Desligamento de '+p.name+' cancelado.'))}
/* O sistema aponta o que precisa de análise; concluir continua sendo decisão do DP. */
function concluir(p){p=P.byId(p.id);if(!P.inDismissal(p))return;const e=exameDo(p),abertos=tela.resumo(p).abertos.filter(l=>l.def.id!=='conclusao'&&l.def.id!=='exame');
 const avisos=[!e?'Não há exame demissional registrado para este desligamento.':e.result==='NÃO APTO'?'O exame demissional teve resultado NÃO APTO (inapto).':e.result!=='APTO'?'O exame demissional ainda está pendente ('+e.scheduleStatus+', '+e.result.toLowerCase()+').':'',
  abertos.length?'Checklist em aberto: '+abertos.map(l=>l.def.nome).join(', ')+'.':''].filter(Boolean);
 dialog('Concluir desligamento — '+p.name,(f,form)=>{const d=el('dl','profiles-info');for(const [k,v] of [['Colaborador',p.name],['Desligamento iniciado em',dateBR(p.dismissal.startedDay)],['Exame demissional',examSituation(e)]])d.append(el('dt',null,k),el('dd',null,v));form.append(d);
  const date=window.CicluzDateBR.field('Data do desligamento *');date.set(U.today());form.append(date.label);const notes=f('Observações',el('textarea'));notes.rows=3;notes.maxLength=1000;notes.addEventListener('focusout',e=>e.stopPropagation());
  let ack=null;if(avisos.length){const box=el('div','people-alert');for(const a of avisos)box.append(el('p',null,a));box.append(el('p',null,'O sistema não toma decisões trabalhistas: confirme somente após a análise do DP.'));const l=el('label','profiles-choice');ack=el('input');ack.type='checkbox';ack.setAttribute('aria-label','Ciente das pendências');l.append(ack,' Estou ciente e o DP analisou esta situação.');box.append(l);form.append(box)}
  form.append(el('p','profiles-note','Ao confirmar, o colaborador passa a Inativo. Dados cadastrais, documentos, exames, ocorrências, uniformes e histórico são preservados.'));return {date,notes,ack}},
  ({date,notes,ack})=>{const iso=date.iso();if(!iso)return 'Informe a data do desligamento (DD/MM/AAAA).';if(ack&&!ack.checked)return 'Marque que o DP analisou a situação antes de concluir.';return P.concludeDismissal(p.id,{date:iso,notes:notes.value.trim(),ciente:!!ack})},
  'Concluir Desligamento',(()=>repintar('Desligamento de '+p.name+' concluído: colaborador inativo.')))}

const tela=T.criar({viewId:'dismissal-view',titulo:'DES - Demissão / Desligamento',tituloCurto:'Demissão / Desligamento',processo:'demissao',itens:ITENS,situacao,topo,
 nota:'Início, conclusão e cancelamento do desligamento, e o checklist da demissão. A situação de cada item vem da tela dele; aqui o DP define quem responde pela pendência, o prazo e a observação. O checklist não impede a conclusão: o DP confirma que analisou o que estiver em aberto.',
 pessoas,rotulo:p=>p.name+(p.status==='INATIVO'?' (desligado)':P.inDismissal(p)?' (em desligamento)':' (ativo)'),podeEditar:p=>!!atual(p),
 emAberto:(p,r)=>!!atual(p)&&(atual(p).status==='andamento'||!r.completo),tituloLista:'Desligamentos em aberto',vazio:'Nenhum desligamento em aberto.',
 textoCompleto:'Desligamento encerrado: todos os itens feitos ou não aplicáveis.',rotuloCompleto:'Encerrado'});
window.showDismissal=tela.show;
})();
