/* Gestão de Pessoas — one registry for candidates and collaborators, keyed by id. Every tab reads it; names are never used as links. */
(()=>{
'use strict';
const D=window.CicluzUniformData,U=window.CicluzUniformUI,F=window.CicluzFieldRules,PH=window.CicluzPhoneBR;if(!D||!U||!F||!PH)return;
const {el,button,iconButton,svg,ICON,fold,newId,dateBR,confirmDialog}=U;
const KEY='cicluz-pessoas-v1',ACCENT='var(--section-accent,#ef4444)';

/* ---------- Registry ---------- */
/* Desde 03/12/2026 (DP bloco 04a) o cadastro (nome, CPF, contato, posto e situação) mora no servidor, com CPF cifrado
   (GET /api/dp/colaboradores), e só muda em DES - Simples Colaborador (/novo/colaboradores) ou pelas ações daqui que chamam a API.
   Este aparelho guarda as etapas da admissão (exame, período de teste, cadastro completo, desligamento) até o bloco 05 e uma cópia
   do cadastro para abrir sem internet: a cada leitura do servidor a cópia é refeita e quem não está no servidor sai daqui. */
let data={version:1,people:[],exams:[],companies:[]},loadError=false;
const SITUACAO={candidato:'CANDIDATO',ativo:'ATIVO',inativo:'INATIVO',cancelado:'CANCELADO'};
function load(){try{const saved=JSON.parse(localStorage.getItem(KEY)||'null');if(saved){if(saved.version!==1||!Array.isArray(saved.people))throw Error('format');saved.exams=Array.isArray(saved.exams)?saved.exams:[];saved.companies=Array.isArray(saved.companies)?saved.companies:[];saved.people=saved.people.filter(p=>!p.demo);data=saved}loadError=false}catch{loadError=true}}
function transact(change){const before=structuredClone(data);try{if(loadError)throw Error('read');change(data);localStorage.setItem(KEY,JSON.stringify(data));return true}catch{data=before;return false}}
/* O que vem do servidor por cima do que o aparelho tem da admissão. CPF inteiro só para quem edita pessoas; os outros veem o mascarado. */
function doServidor(c,antes={}){const pt=c.posto&&c.posto.posto,ct=c.contato||{};return {...antes,id:c.id,name:c.nome,status:SITUACAO[c.situacao]||'CANDIDATO',cpf:c.cpf||ct.cpfMascarado||'',whatsapp:ct.whatsapp||'',email:ct.email||'',birthDate:ct.nascimento||antes.birthDate||'',shift:c.turno||'',postoId:c.posto?c.posto.postoId:'',jobKey:pt?pt.cargoId:'',jobName:pt?(pt.cargoNome||''):'',orgUnitIds:pt?[pt.localId]:[],sector:(c.posto&&c.posto.localNome)||'',versao:c.versao,createdAt:antes.createdAt||c.criadoEm,flow:antes.flow||2,simple:antes.simple&&antes.simple.status==='ok'?antes.simple:{status:'ok',savedAt:c.criadoEm,okAt:c.criadoEm},history:antes.history||[]}}
let lendo=null,lidoEm=0;
/* Lê o cadastro do servidor, refaz a cópia e avisa as telas abertas (evento cicluz-pessoas-atualizadas). Sem internet, fica a cópia. */
function sincronizar(){if(lendo)return lendo;lendo=fetch('/api/dp/colaboradores',{credentials:'same-origin',headers:{'X-Cicluz-Automatico':'1'}}).then(r=>r.ok?r.json():null).then(j=>{const lista=j&&j.data&&j.data.colaboradores;if(!Array.isArray(lista))return false;load();if(loadError)return false;const antes=new Map(data.people.map(p=>[p.id,p]));const ok=transact(d=>{d.people=lista.map(c=>doServidor(c,antes.get(c.id)))});lidoEm=Date.now();if(ok)window.dispatchEvent(new Event('cicluz-pessoas-atualizadas'));return ok}).catch(()=>false).finally(()=>{lendo=null});return lendo}
/* Muda no servidor e relê; devolve a mensagem de erro (ou null), como as ações daqui sempre devolveram. */
async function gravarNoServidor(caminho,corpo){try{const r=await fetch('/api/dp/colaboradores/'+caminho,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(corpo)});if(!r.ok){let m='';try{m=(await r.json()).title||''}catch{}return m||'Não foi possível gravar no servidor. Confira a internet e tente de novo.'}await sincronizar();return null}catch{return 'Sem conexão com o servidor. Nada foi alterado.'}}
const mudarSituacao=(id,situacao)=>{const p=byId(id);return gravarNoServidor(encodeURIComponent(id)+'/situacao',{situacao,versao:p&&p.versao})};
/* Posto da pessoa (um por vez, P-62), a partir de hoje; postoId nulo tira do posto. Usado pelo Organograma Multifuncional. */
const vincularPosto=(id,postoId)=>{const p=byId(id);return gravarNoServidor(encodeURIComponent(id)+'/posto',{postoId,inicio:U.today(),versao:p&&p.versao})};
/* O cadastro simples é a tela nova (React); volta para onde estava. */
const abrirCadastroSimples=id=>location.assign('/novo/colaboradores?'+(id?'id='+encodeURIComponent(id)+'&':'')+'volta='+encodeURIComponent(location.pathname+location.search+location.hash));
load();sincronizar();
window.addEventListener('focus',()=>{if(Date.now()-lidoEm>30000)sincronizar()});
const byId=id=>data.people.find(p=>p.id===id);
const log=(p,text)=>{(p.history=p.history||[]).push({at:new Date().toISOString(),text})};
const maskCpf=v=>{if(String(v||'').includes('•'))return String(v);const d=String(v||'').replace(/\D/g,'');return d.length===11?'•••.'+d.slice(3,6)+'.'+d.slice(6,9)+'-••':'—'};
const admissionExams=p=>data.exams.filter(e=>e.personId===p.id&&e.type==='ADMISSIONAL'&&e.scheduleStatus!=='Cancelado').sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
const isApto=p=>admissionExams(p).some(e=>e.result==='APTO');
/* Who appears in uniforms and occurrences: registered collaborators, not candidates. */
function selectable(){load();return data.people.filter(p=>p.status==='ATIVO'||p.status==='INATIVO').map(p=>({id:p.id,name:p.name,jobName:p.jobName||'',jobKey:p.jobKey||'',orgUnitIds:p.orgUnitIds||[],postoId:p.postoId||'',active:p.status==='ATIVO'}))}

/* Período de Teste deadlines, computed from today's date whenever a screen renders; no background jobs. */
const dayDiff=(a,b)=>Math.round((Date.parse(b+'T12:00:00')-Date.parse(a+'T12:00:00'))/864e5);
const trialDays=(start,end)=>start&&end&&end>=start?dayDiff(start,end)+1:null;
const ENDED_ALERT='O período de teste deste candidato foi encerrado. É necessário registrar a decisão do Departamento Pessoal.';
function trialInfo(p){const t=p.trial;if(!t?.start||!t?.end)return null;if(t.decision==='aprovado')return {kind:'approved',text:'Aprovado para continuidade'};if(t.decision==='reprovado')return {kind:'rejected',text:'Não aprovado'};if(t.status==='Cancelado')return {kind:'cancelled',text:'Cancelado'};
 const today=U.today();if(today<t.start)return {kind:'waiting',text:'Aguardando início em '+dateBR(t.start)+' (faltam '+dayDiff(today,t.start)+' dia(s))'};if(today===t.end)return {kind:'today',text:'Vence hoje ('+dateBR(t.end)+')',alert:'O período de teste deste candidato termina hoje. Prepare a decisão do Departamento Pessoal.'};
 if(today<t.end){const n=dayDiff(today,t.end);return {kind:'running',text:'Em andamento · '+n+' dia'+(n>1?'s':'')+' restante'+(n>1?'s':'')}}return {kind:'ended',text:'Prazo encerrado em '+dateBR(t.end)+' · aguardando decisão do DP',alert:ENDED_ALERT}}
/* Candidates created by the current flow (flow 2) pass through Período de Teste; earlier records keep the previous one.
   Order: Cadastro Simples → Exame Admissional (APTO) → Período de Teste (aprovado) → Cadastro Completo → ativação. */
const isFlow2=p=>p.flow===2;
const examReady=p=>p.simple?.status==='ok';
const trialReady=p=>isFlow2(p)&&p.simple?.status==='ok'&&isApto(p);
const completeReady=p=>isApto(p)&&(!isFlow2(p)||p.trial?.decision==='aprovado');
/* Records left by the removed Entrevista tab without approval stay in the history but out of the admission lists. */
const inAdmission=p=>!p.demo&&p.status==='CANDIDATO'&&!(p.interview&&p.interview.status!=='Aprovado para continuidade'&&!p.simple);

/* Five admission stages, derived from the records — never stored separately, so they cannot disagree. */
function stages(p){const s=[];const simpleOk=p.simple?.status==='ok',exam=admissionExams(p)[0],apto=isApto(p),complete=p.complete?.status==='concluido',active=p.status==='ATIVO'||p.status==='INATIVO',v2=isFlow2(p),tr=trialInfo(p);
 const LABELS=[['simple','Cadastro Simples'],['exam','Exame Admissional'],['trial','Período de Teste'],['complete','Cadastro Completo'],['active','Colaborador Cadastrado']];
 if(p.demo)return LABELS.map(([k,l],i)=>({key:k,label:l,state:i===4?'done':'legacy',text:i===4?(p.status==='ATIVO'?'Ativo':'Inativo'):'Cadastro anterior (demonstração)'}));
 s.push({key:'simple',label:'Cadastro Simples',...(!p.simple?{state:'pending',text:'Cadastro pendente'}:!simpleOk?{state:'progress',text:'Cadastro em andamento'}:{state:'done',text:'Cadastro OK'})});
 s.push({key:'exam',label:'Exame Admissional',...(!examReady(p)?{state:'blocked',text:'Bloqueada: Cadastro Simples não está OK'}:apto?{state:'done',text:'APTO'}:!exam?{state:'pending',text:'Pendente: agendar exame'}:exam.result==='NÃO APTO'?{state:'failed',text:'NÃO APTO · acompanhamento do DP'}:{state:'progress',text:exam.scheduleStatus+(exam.date?' · '+dateBR(exam.date)+(exam.time?' '+exam.time:''):'')+' · aguardando resultado'})});
 s.push({key:'trial',label:'Período de Teste',...(!v2?{state:'legacy',text:'Não registrado (cadastro anterior)'}:tr?.kind==='approved'?{state:'done',text:tr.text}:!trialReady(p)?{state:'blocked',text:'Bloqueada: exame admissional sem resultado APTO'}:!tr?{state:'pending',text:'Pendente: registrar início e fim'}:tr.kind==='rejected'||tr.kind==='cancelled'?{state:'failed',text:tr.text}:tr.kind==='ended'||tr.kind==='today'?{state:'attention',text:tr.text}:{state:'progress',text:tr.text})});
 s.push({key:'complete',label:'Cadastro Completo',...(!completeReady(p)?{state:'blocked',text:!apto?'Bloqueada: exame admissional sem resultado APTO':'Bloqueada: Período de Teste sem aprovação'}:complete?{state:'done',text:'Concluído em '+dateBR(p.complete.savedAt?.slice(0,10))}:p.complete?.token?{state:'progress',text:'Link gerado · aguardando preenchimento'}:{state:'pending',text:'Pendente: gerar link'})});
 s.push({key:'active',label:'Colaborador Cadastrado',...(active?{state:'done',text:p.status==='ATIVO'?'Ativo desde '+dateBR(p.activatedAt?.slice(0,10)):'Inativo'}:!complete?{state:'blocked',text:'Ainda não ativado'}:{state:'pending',text:'Aguardando ativação pelo DP'})});
 return s}
function nextStep(p){const s=stages(p),cur=s.find(x=>x.state!=='done'&&x.state!=='legacy');if(!cur)return 'Fluxo de admissão concluído.';const tr=trialInfo(p);return ({trial:cur.state==='failed'?'Período de Teste '+tr.text.toLowerCase()+': registro mantido, sem liberar o Cadastro Completo.':cur.state==='attention'?tr.alert:tr?'Acompanhe o Período de Teste e registre a decisão do DP ao final.':'Registre o Período de Teste.',simple:p.simple?'Revise o Cadastro Simples e marque como OK.':'Preencha e salve o Cadastro Simples.',exam:cur.state==='failed'?'Resultado NÃO APTO registrado: o DP decide o acompanhamento; o fluxo não avança automaticamente.':cur.state==='progress'?'Registre o resultado do exame quando recebido; com APTO, o candidato segue para o Período de Teste.':'Agende o Exame Admissional.',complete:p.complete?.token?'Abra o link e conclua o Cadastro Completo.':'Gere o link do Cadastro Completo.',active:'Confira os dados e ative o colaborador.'})[cur.key]}
const STATE_LABEL={pending:'Pendente',progress:'Em andamento',done:'Concluída',blocked:'Bloqueada',failed:'Não aprovado',attention:'Atenção',legacy:'Anterior'};
/* Candidates whose Período de Teste needs the DP's attention today. */
function trialAlerts(){return data.people.filter(p=>p.status==='CANDIDATO'&&isFlow2(p)).map(p=>({p,info:trialInfo(p)})).filter(x=>x.info&&(x.info.kind==='ended'||x.info.kind==='today'))}
function stepper(p){const ss=stages(p),now=ss.findIndex(s=>s.state!=='done'&&s.state!=='legacy');return window.CicluzStepper.create({layout:'timeline',label:'Etapas de admissão',steps:ss.map(s=>({label:s.label,state:s.state,status:STATE_LABEL[s.state],text:s.text})),current:now}).el}

/* Demonstration link: a random token tied to the person; no CPF/RG in the URL. Works only inside this browser. */
const linkFor=p=>p.complete?.token?location.origin+location.pathname+'#cadastro-completo/'+p.complete.token:'';
function generateLink(id){const p=byId(id);if(!p||!completeReady(p))return null;if(p.complete?.token)return linkFor(p);transact(d=>{const x=d.people.find(y=>y.id===id);x.complete={...(x.complete||{}),token:newId(),linkAt:new Date().toISOString(),status:x.complete?.status||'pendente'};log(x,'Link do Cadastro Completo gerado (demonstração local).')});return linkFor(byId(id))}
async function copyLink(id){const link=linkFor(byId(id));if(!link)return false;try{await navigator.clipboard.writeText(link);return true}catch{const t=el('textarea');t.value=link;document.body.append(t);t.select();const ok=document.execCommand('copy');t.remove();return ok}}
function activate(id){const p=byId(id);if(!p||p.complete?.status!=='concluido'||!completeReady(p)||p.status==='ATIVO')return 'Para ativar, o exame admissional deve estar APTO, o Período de Teste aprovado e o Cadastro Completo concluído.';{const acesso=window.CicluzHierarquia?.acessoDe(id);if(acesso&&!acesso.ok)return 'Para começar a usar o sistema, o colaborador precisa de permissões. '+acesso.motivo}return mudarSituacao(id,'ativo').then(e=>e||(transact(d=>{const x=d.people.find(y=>y.id===id);if(x){x.activatedAt=new Date().toISOString();log(x,'Colaborador ativado pelo DP.')}})?null:'Ativado no servidor; o histórico deste aparelho não foi salvo.'))}
/* Desligamento: the collaborator stays ATIVO while it is in progress; only the DP's confirmation makes it INATIVO. Nothing is deleted. */
const inDismissal=p=>p?.status==='ATIVO'&&p.dismissal?.status==='andamento';
const dismissalExams=p=>data.exams.filter(e=>e.personId===p.id&&e.type==='DEMISSIONAL'&&e.scheduleStatus!=='Cancelado'&&(!p.dismissal?.startedAt||String(e.createdAt)>=p.dismissal.startedAt)).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
function startDismissal(id){const p=byId(id);if(!p||p.status!=='ATIVO')return 'Somente colaboradores ativos podem iniciar o desligamento.';if(inDismissal(p))return null;
 return transact(d=>{const x=d.people.find(y=>y.id===id);if(x.dismissal)(x.pastDismissals=x.pastDismissals||[]).push(x.dismissal);x.dismissal={status:'andamento',startedAt:new Date().toISOString()};log(x,'Desligamento iniciado: em andamento, encaminhado ao Exame Demissional.')})?null:'Não foi possível salvar neste navegador.'}
function concludeDismissal(id,{date,notes}){const p=byId(id);if(!inDismissal(p))return 'Este colaborador não tem desligamento em andamento.';const exam=dismissalExams(p)[0];
 return mudarSituacao(id,'inativo').then(e=>e||(transact(d=>{const x=d.people.find(y=>y.id===id),now=new Date().toISOString();x.dismissal={...x.dismissal,status:'concluido',date,notes:notes||'',examId:exam?.id||null,examResult:exam?exam.result:null,concludedAt:now};log(x,'Desligamento concluído pelo DP em '+dateBR(date)+'; colaborador marcado como inativo. Exame demissional: '+(exam?exam.result+' ('+exam.scheduleStatus+')':'não registrado')+'.')})?null:'Inativado no servidor; o histórico deste aparelho não foi salvo.'))}
function cancelDismissal(id){const p=byId(id);if(!inDismissal(p))return null;return transact(d=>{const x=d.people.find(y=>y.id===id);x.dismissal={...x.dismissal,status:'cancelado',cancelledAt:new Date().toISOString()};log(x,'Desligamento cancelado pelo DP; colaborador segue ativo.')})?null:'Não foi possível salvar neste navegador.'}
function setInactive(id,inactive){return mudarSituacao(id,inactive?'inativo':'ativo').then(e=>e||(transact(d=>{const x=d.people.find(y=>y.id===id);if(x)log(x,inactive?'Colaborador marcado como inativo.':'Colaborador reativado.')})?null:'Gravado no servidor; o histórico deste aparelho não foi salvo.'))}

/* ---------- Etapa 3: Cadastro Completo bound to one person ---------- */
const completeView=document.getElementById('cadastro-completo'),steps=document.getElementById('form-steps');let boundId=null;
const fieldsOf=()=>[...steps.querySelectorAll('input,select,textarea')].filter(x=>x.type!=='file'&&!x.dataset.dateDisplay&&!x.dataset.datePicker);
const textOf=node=>{const l=node.closest('label');return l?[...l.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').replace(/\s*\*\s*$/,'').trim():''};
const banner=el('div','form-note people-complete-banner');
let syncPick=null;
if(completeView&&steps){completeView.querySelector('.form-note').after(banner);
 /* Primeiro campo do Cadastro Completo: escolher a pessoa do Cadastro Simples (só quem já pode seguir para o Completo). O vínculo é pelo ID e os dados vêm do Simples. Opcional: sem escolher, o Completo funciona como antes. */
 const pick=U.enumField('Colaborador do Cadastro Simples (opcional)','Buscar colaborador por nome ou CPF','people-complete-pick');
 const pickBox=el('div','people-complete-pickbox');pickBox.append(pick.label,el('p','profiles-note','Só aparecem as pessoas com Exame Admissional APTO (e Período de Teste aprovado). Ao escolher, nome, CPF, nascimento e contato vêm do Cadastro Simples.'));banner.after(pickBox);
 function pickOptions(cur=pick.select.value){load();const q=fold(pick.search.value),digits=pick.search.value.replace(/D/g,'');pick.select.replaceChildren(new Option('Selecione o colaborador',''));
  for(const p of data.people.filter(x=>inAdmission(x)&&completeReady(x)).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')))if(p.id===cur||!q||fold(p.name).includes(q)||(digits&&String(p.cpf||'').includes(digits)))pick.select.add(new Option(p.name+(p.cpf?' · '+maskCpf(p.cpf):''),p.id));pick.select.value=cur||''}
 const typedData=()=>fieldsOf().some(x=>x.tagName!=='SELECT'&&!['checkbox','radio','hidden'].includes(x.type)&&x.value);
 pick.search.addEventListener('input',()=>pickOptions());pick.select.addEventListener('focus',()=>{if(!pick.select.value)pickOptions('')});
 pick.select.addEventListener('change',()=>{const id=pick.select.value;if(!id){bindComplete(null);return}
  if(!boundId&&typedData()){confirmDialog('Substituir os dados digitados?','Os dados já digitados neste formulário serão trocados pelos do Cadastro Simples.','Substituir',()=>{bindComplete(id,true);return null},()=>{pickOptions(boundId||'')});return}
  bindComplete(id,true)});

 syncPick=pickOptions;pickOptions('');
 document.addEventListener('click',e=>{if(e.target.closest('.section-card[data-target=form]'))bindComplete(null)},true);
 document.addEventListener('cicluz-registration-save',()=>{if(!boundId)return;const invalid=fieldsOf().find(x=>!x.disabled&&!x.checkValidity());if(invalid)return;const p=byId(boundId);if(!p)return;
  const summary=[],deps=[];const value=x=>x.type==='checkbox'||x.type==='radio'?(x.checked?'Sim':''):x.tagName==='SELECT'?(x.value?x.selectedOptions[0].text:''):x.dataset.dateNative?dateBR(x.value).replace('—',''):x.value;
  for(const x of fieldsOf()){if(x.closest('.dep-card'))continue;const v=value(x);if(v)summary.push([textOf(x),v])}
  steps.querySelectorAll('.dep-card').forEach(card=>{const rows=[];card.querySelectorAll('input,select,textarea').forEach(x=>{if(x.type==='file'||x.dataset.dateDisplay)return;const v=value(x);const l=x.type==='checkbox'?x.closest('label')?.textContent.trim():textOf(x);if(v&&l)rows.push([l,x.type==='checkbox'?'Informado':v])});deps.push(rows)});
  const now=new Date().toISOString(),birth=fieldsOf().find(x=>x.dataset.dateNative&&/nascimento/i.test(textOf(x))&&!x.closest('.dep-card'));
  const ok=transact(d=>{const x=d.people.find(y=>y.id===boundId);const first=x.complete?.status!=='concluido';x.complete={...(x.complete||{}),status:'concluido',savedAt:now,dependents:deps.length,fields:fieldsOf().map(f=>({type:f.dataset.dateNative?'date':f.type,value:f.value,checked:f.checked})),summary,deps};if(birth?.value)x.birthDate=birth.value;log(x,first?'Cadastro Completo concluído ('+deps.length+' dependente(s)); aguardando ativação pelo DP.':'Cadastro Completo atualizado.')});
  const status=completeView.querySelector('.registration-status');if(status)status.textContent=ok?'Cadastro Completo concluído para '+p.name+'. Próximo passo: ativação pelo DP em Colaboradores Cadastrados.':'Não foi possível salvar o vínculo com o candidato neste navegador.';renderBanner()});
 window.addEventListener('hashchange',openFromHash);setTimeout(openFromHash,0);
 /* Tabela de entrada (mesmo padrão de VND - Clientes). O formulário em etapas e o vínculo com o Cadastro Simples seguem como estavam. */
 {const ct=completeView.querySelector('.content'),fb=el('div','gp-form');[...ct.children].forEach(c=>{if(c.id!=='back-forms')fb.append(c)});ct.append(fb)}
 let entradaC=null;
 const abrirFormCompleto=id=>{completeView.dataset.entrada='form-lista';completeView.classList.remove('gp-lista');bindComplete(id||null,!!id);completeView.querySelector('.content').scrollTo({top:0})};
 const renderCompleteList=()=>{load();const G=window.CicluzGPEntrada;if(!G||!window.CicluzComprasUI)return;
  if(!entradaC){entradaC=G.criar({grade:'grade-colab-c',titulo:'Colaboradores',rotuloNovo:'Novo Colaborador',dicaNovo:'Cadastrar colaborador',preferencia:'cicluz-colab-completo-colunas',
   colunas:[{chave:'nome',rotulo:'Colaborador'},{chave:'cpf',rotulo:'CPF',ocultavel:true},{chave:'funcao',rotulo:'Função',ocultavel:true},{chave:'estado',rotulo:'Cadastro completo'}],
   nota:'Terceira etapa da admissão: dados pessoais, endereço, documentos e dependentes. Use a seta da linha para abrir o cadastro do colaborador.',
   contagem:n=>n+(n===1?' cadastro completo':' cadastros completos'),vazio:{titulo:'Nenhum colaborador no Cadastro Completo.',dica:'Aparecem aqui as pessoas com Exame Admissional APTO. Use "Novo Colaborador" para preencher sem vínculo.'},aoNovo:()=>abrirFormCompleto(null),
   itens:()=>{load();return data.people.filter(p=>p.complete||(inAdmission(p)&&completeReady(p))).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(p=>({id:p.id,nome:p.name,icone:'<path d="'+ICON.user+'"/>',rotuloIcone:'Colaborador',celulas:{cpf:maskCpf(p.cpf),funcao:p.jobName||'—'},estado:p.complete?.status==='concluido'?'Concluído':'Pendente',aoAbrir:()=>abrirFormCompleto(p.id),
     extras:[{rotulo:'Ver acompanhamento',caminho:ICON.eye,aoClicar:()=>window.showCollaborators?.({tab:'tracking',personId:p.id})}]}))}});
   completeView.querySelector('.content').append(entradaC.no)}
  entradaC.desenhar()};
 const modoCompleto=modo=>{completeView.classList.toggle('gp-lista',modo==='lista');if(modo==='lista')renderCompleteList()};
 {const voltar=document.getElementById('back-forms'),original=voltar.onclick;
  voltar.onclick=e=>{if(completeView.dataset.entrada!=='form-lista'){original&&original.call(voltar,e);return}delete completeView.dataset.entrada;modoCompleto('lista')}}
 new MutationObserver(()=>{if(completeView.classList.contains('show')&&!completeView.dataset.peopleShown){completeView.dataset.peopleShown='1';modoCompleto(completeView.dataset.entrada?'form':'lista')}else if(!completeView.classList.contains('show')){delete completeView.dataset.peopleShown;delete completeView.dataset.entrada}}).observe(completeView,{attributes:true,attributeFilter:['class']});
 document.addEventListener('cicluz-registration-save',()=>queueMicrotask(()=>{if(completeView.classList.contains('gp-lista'))return;if(entradaC)renderCompleteList()}))}
function renderBanner(){banner.replaceChildren();const p=boundId&&byId(boundId);if(!p){banner.append(el('span',null,'Sem candidato vinculado. Para vincular, gere o link após o Exame Admissional APTO (Colaboradores Cadastrados → Acompanhamento ou Exame Admissional).'));return}
 banner.append(el('b',null,'Cadastro de '+p.name),el('span',null,' · link demonstrativo: funciona somente neste navegador; nada é enviado a outro dispositivo. '+(p.complete?.status==='concluido'?'Cadastro concluído.':'Preencha as etapas e conclua.')));
 const tools=el('div','people-banner-tools');tools.append(button('Concluir Cadastro',()=>document.dispatchEvent(new Event('cicluz-registration-save')),'btn'),button('Ver acompanhamento',()=>window.showCollaborators?.({tab:'tracking',personId:p.id})));banner.append(tools)}
/* A pasted link lands on the form itself: the start-up menu covering the screen is closed. */
function openFromHash(){const m=/^#cadastro-completo\/([\w-]+)$/.exec(location.hash);if(!m)return;load();const p=data.people.find(x=>x.complete?.token===m[1]);completeView.dataset.entrada='form';completeView.classList.remove('gp-lista');openView('cadastro-completo',menuCrumb(2,'Cadastros Geral Colaboradores','DES - Completo Colaborador C/Dependente'));document.dispatchEvent(new Event('cicluz-close-menu'));if(!p){bindComplete(null);banner.replaceChildren(el('b',null,'Link não encontrado neste navegador. '),el('span',null,'Links demonstrativos só existem no navegador em que foram gerados.'));return}bindComplete(p.id,true)}
function bindComplete(id,fill){boundId=id;renderBanner();syncPick?.(id||'');document.dispatchEvent(new CustomEvent('cicluz-complete-bound',{detail:{id}}));if(!id||!fill)return;const p=byId(id);
 steps.querySelectorAll('.dep-card').forEach(c=>c.remove());const saved=p.complete?.fields;
 if(saved){while(steps.querySelectorAll('.dep-card').length<(p.complete.dependents||0))document.getElementById('add-dependent').click();fieldsOf().forEach((x,i)=>{const s=saved[i];if(!s||s.type!==(x.dataset.dateNative?'date':x.type))return;if(['checkbox','radio'].includes(x.type))x.checked=!!s.checked;else x.value=s.value||''})}
 else{fieldsOf().forEach(x=>{if(['checkbox','radio'].includes(x.type))x.checked=false;else x.value=''});const set=(re,v)=>{const x=fieldsOf().find(f=>re.test(textOf(f))&&!f.closest('.dep-card')&&(f.dataset.dateNative||f.tagName!=='INPUT'||f.type!=='hidden'));if(x&&v)x.value=v};set(/^Nome completo/,p.name);set(/^CPF/,p.cpf?F.cpfMask(p.cpf):'');set(/^Data de nascimento/,p.birthDate);set(/^Telefone/,p.whatsapp?PH.mask(p.whatsapp):'');set(/^E-?mail/,p.email)}
 try{showStep(0)}catch{}const status=completeView.querySelector('.registration-status');if(status)status.textContent=saved?'Cadastro de '+p.name+' recuperado deste navegador.':'Dados já cadastrados de '+p.name+' preenchidos. Complete as demais informações.'}
function openComplete(id){const p=byId(id);if(!p?.complete?.token)return false;if(location.hash==='#cadastro-completo/'+p.complete.token)openFromHash();else location.hash='cadastro-completo/'+p.complete.token;return true}
function openView(id,crumb){document.querySelectorAll('.view').forEach(x=>x.classList.remove('show'));document.getElementById(id).classList.add('show');const c=document.getElementById('crumb');if(c)c.textContent=crumb}

window.CicluzPeople={load,transact,get:()=>data,failed:()=>loadError,byId,selectable,stages,nextStep,stepper,isApto,admissionExams,maskCpf,log,isFlow2,examReady,trialReady,completeReady,inAdmission,trialInfo,trialDays,trialAlerts,dayDiff,linkFor,generateLink,copyLink,openComplete,activate,setInactive,inDismissal,dismissalExams,startDismissal,concludeDismissal,cancelDismissal,editSimple:abrirCadastroSimples,sincronizar,vincularPosto,openView};
})();
