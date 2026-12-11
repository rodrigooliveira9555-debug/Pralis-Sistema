/* Gestão de Pessoas — one registry for candidates and collaborators, keyed by id. Every tab reads it; names are never used as links. */
(()=>{
'use strict';
const D=window.CicluzUniformData,U=window.CicluzUniformUI,F=window.CicluzFieldRules,PH=window.CicluzPhoneBR,A=window.CicluzAdmissaoApi;if(!D||!U||!F||!PH||!A)return;
const {el,button,iconButton,svg,ICON,fold,newId,dateBR,confirmDialog}=U;
const KEY='cicluz-pessoas-v1',ACCENT='var(--section-accent,#ef4444)';

/* ---------- Registry ---------- */
/* Desde 03/12/2026 (DP bloco 04a) o cadastro (nome, CPF, contato, posto e situação) mora no servidor, com CPF cifrado
   (GET /api/dp/colaboradores), e só muda em DES - Simples Colaborador ou pelas ações daqui que chamam a API.
   Desde 06/12/2026 (bloco 05a) exame, período de teste, Cadastro Completo e ativação também vêm do servidor (dist/dp/admissao-api.js);
   os exames ficam só na memória (CPF, RG e aptidão não vão para o aparelho). Este aparelho guarda o desligamento até o 05c, o
   histórico de anotações e uma cópia do cadastro para abrir sem internet: a cada leitura do servidor a cópia é refeita. */
let examesServidor=[];
let data={version:1,people:[],exams:examesServidor,companies:[]},loadError=false;
const SITUACAO={candidato:'CANDIDATO',ativo:'ATIVO',inativo:'INATIVO',cancelado:'CANCELADO'};
function load(){try{const saved=JSON.parse(localStorage.getItem(KEY)||'null');if(saved){if(saved.version!==1||!Array.isArray(saved.people))throw Error('format');saved.exams=examesServidor;saved.companies=Array.isArray(saved.companies)?saved.companies:[];saved.people=saved.people.filter(p=>!p.demo);data=saved}loadError=false}catch{loadError=true}data.exams=examesServidor}
function transact(change){const before=structuredClone(data);try{if(loadError)throw Error('read');change(data);localStorage.setItem(KEY,JSON.stringify({...data,exams:[]}));return true}catch{data=before;return false}}
/* O que vem do servidor por cima do que o aparelho tem da admissão. CPF inteiro só para quem edita pessoas; os outros veem o mascarado. */
function doServidor(c,antes={}){const pt=c.posto&&c.posto.posto,ct=c.contato||{};return {...antes,id:c.id,name:c.nome,status:SITUACAO[c.situacao]||'CANDIDATO',cpf:c.cpf||ct.cpfMascarado||'',whatsapp:ct.whatsapp||'',email:ct.email||'',birthDate:ct.nascimento||antes.birthDate||'',shift:c.turno||'',postoId:c.posto?c.posto.postoId:'',jobKey:pt?pt.cargoId:'',jobName:pt?(pt.cargoNome||''):'',orgUnitIds:pt?[pt.localId]:[],sector:(c.posto&&c.posto.localNome)||'',versao:c.versao,createdAt:antes.createdAt||c.criadoEm,flow:antes.flow||2,simple:antes.simple&&antes.simple.status==='ok'?antes.simple:{status:'ok',savedAt:c.criadoEm,okAt:c.criadoEm},history:antes.history||[],...etapasDoServidor(c.admissao,antes.complete)}}
/* Etapas da admissão (bloco 05a): o servidor diz se há Cadastro Completo, período de teste e ativação; o aparelho só guarda o link demonstrativo.
   Desligamento (bloco 05c): o último do servidor; cancelado não conta. O que o aparelho guardava antes do 05c é descartado. */
const diaLocal=iso=>{const d=new Date(iso);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function etapasDoServidor(ad,complete){const e=complete?(({fields,summary,deps,...x})=>x)(complete):{},dl=ad&&ad.desligamento;
 return {complete:ad&&ad.completoEm?{...e,status:'concluido',savedAt:ad.completoEm}:e.token?{token:e.token,linkAt:e.linkAt,status:'pendente'}:undefined,trial:ad&&ad.periodoTeste?A.periodoDoServidor(ad.periodoTeste,U.today()):undefined,experience:ad&&ad.experiencia?A.experienciaDoServidor(ad.experiencia):undefined,activatedAt:(ad&&ad.ativadoEm)||undefined,
  dismissal:dl&&dl.situacao!=='cancelado'?{status:dl.situacao,startedAt:dl.iniciadoEm,startedDay:diaLocal(dl.iniciadoEm),date:dl.dataDesligamento||'',notes:dl.observacoes||'',examId:dl.exameId||null,concludedAt:dl.concluidoEm||null,versao:dl.versao}:undefined,pastDismissals:undefined}}
let lendo=null,lidoEm=0,permissoes={podeVer:false,podeEditar:false,podeVerSaude:false},avisoExperiencia=10;
const podeEditar=()=>permissoes.podeEditar;
/* Lê o cadastro do servidor, refaz a cópia e avisa as telas abertas (evento cicluz-pessoas-atualizadas). Sem internet, fica a cópia. */
function sincronizar(){if(lendo)return lendo;lendo=(async()=>{try{const r=await fetch('/api/dp/colaboradores',{credentials:'same-origin',headers:{'X-Cicluz-Automatico':'1'}});const j=r.ok?await r.json():null;const lista=j&&j.data&&j.data.colaboradores;if(!Array.isArray(lista))return false;permissoes={podeVer:!!j.data.podeVer,podeEditar:!!j.data.podeEditar,podeVerSaude:!!j.data.podeVerSaude};if(Number.isInteger(j.data.avisoExperienciaDias))avisoExperiencia=j.data.avisoExperienciaDias;
 /* Exames (bloco 05a): dado de saúde — só quem edita pessoas e tem a permissão de saúde lê (bloco 02); ficam só na memória. */
 const exames=permissoes.podeVerSaude?await A.lerExames():[];if(exames){const nomes=new Map(lista.map(c=>[c.id,c.nome]));examesServidor=exames.map(x=>A.exameDoServidor(x,nomes.get(x.colaboradorId)))}
 load();if(loadError)return false;const antes=new Map(data.people.map(p=>[p.id,p]));const ok=transact(d=>{d.people=lista.map(c=>doServidor(c,antes.get(c.id)))});lidoEm=Date.now();if(ok)window.dispatchEvent(new Event('cicluz-pessoas-atualizadas'));return ok}catch{return false}finally{lendo=null}})();return lendo}
/* Depois de gravar: espera a leitura em andamento (que pode ter começado antes da gravação) e lê de novo. */
async function reler(){if(lendo)await lendo;return sincronizar()}
/* Muda no servidor e relê; devolve a mensagem de erro (ou null), como as ações daqui sempre devolveram. */
async function gravarNoServidor(caminho,corpo){try{const r=await fetch('/api/dp/colaboradores/'+caminho,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(corpo)});if(!r.ok){let m='';try{m=(await r.json()).title||''}catch{}return m||'Não foi possível gravar no servidor. Confira a internet e tente de novo.'}await reler();return null}catch{return 'Sem conexão com o servidor. Nada foi alterado.'}}
/* Chamada do Cadastro Simples: devolve {ok,data} ou {ok:false,erro,repetido} (repetido = id de quem já tem o CPF). */
async function chamarServidor(metodo,caminho,corpo){try{const r=await fetch('/api/dp/colaboradores'+(caminho?'/'+caminho:''),{method:metodo,credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(corpo)});let j=null;try{j=await r.json()}catch{}
 if(r.ok)return {ok:true,data:j&&j.data};const versao=j&&j.code==='COLABORADOR_VERSAO';return {ok:false,repetido:j&&j.code==='COLABORADOR_CPF_REPETIDO'&&j.details?j.details.id:null,erro:versao?'Outro aparelho mudou este cadastro agora. Feche e abra de novo antes de gravar.':(j&&j.title)||'Não foi possível gravar no servidor. Confira a internet e tente de novo.'}}
 catch{return {ok:false,erro:'Sem conexão com o servidor. Nada foi gravado.'}}}
const mudarSituacao=(id,situacao)=>{const p=byId(id);return gravarNoServidor(encodeURIComponent(id)+'/situacao',{situacao,versao:p&&p.versao})};
/* Posto da pessoa (um por vez, P-62), a partir de hoje; postoId nulo tira do posto. Usado pelo Organograma Multifuncional. */
const vincularPosto=(id,postoId)=>{const p=byId(id);return gravarNoServidor(encodeURIComponent(id)+'/posto',{postoId,inicio:U.today(),versao:p&&p.versao})};
load();sincronizar();
window.addEventListener('focus',()=>{if(Date.now()-lidoEm>30000)sincronizar()});
const byId=id=>data.people.find(p=>p.id===id);
const log=(p,text)=>{(p.history=p.history||[]).push({at:new Date().toISOString(),text})};
const maskCpf=v=>{if(String(v||'').includes('•'))return String(v);const d=String(v||'').replace(/\D/g,'');return d.length===11?'•••.'+d.slice(3,6)+'.'+d.slice(6,9)+'-••':'—'};
const admissionExams=p=>data.exams.filter(e=>e.personId===p.id&&e.type==='ADMISSIONAL'&&e.scheduleStatus!=='Cancelado').sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
const isApto=p=>admissionExams(p).some(e=>e.result==='APTO');
/* Who appears in uniforms and occurrences: registered collaborators, not candidates. */
/* aceita (opcional): quem entra na lista; padrão = ativos e inativos. Os Uniformes passam a regra deles (candidato no período de teste). */
function selectable(aceita){load();return data.people.filter(aceita||(p=>p.status==='ATIVO'||p.status==='INATIVO')).map(p=>({id:p.id,name:p.name,jobName:p.jobName||'',jobKey:p.jobKey||'',orgUnitIds:p.orgUnitIds||[],postoId:p.postoId||'',active:p.status==='ATIVO',status:p.status,trial:p.trial}))}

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
function activate(id){const p=byId(id);if(!p||p.complete?.status!=='concluido'||!completeReady(p)||p.status==='ATIVO')return 'Para ativar, o exame admissional deve estar APTO, o Período de Teste aprovado e o Cadastro Completo concluído.';{const acesso=window.CicluzHierarquia?.acessoDe(id);if(acesso&&!acesso.ok)return 'Para começar a usar o sistema, o colaborador precisa de permissões. '+acesso.motivo}return mudarSituacao(id,'ativo').then(e=>e||(anotar(id,'Colaborador ativado pelo DP.')?null:'Ativado no servidor; o histórico deste aparelho não foi salvo.'))}
/* Admissão no servidor (bloco 05a): grava, relê pessoas e exames e devolve o resultado ({erro} ou o que a tela precisa). */
const anotar=(id,text)=>transact(d=>{const x=d.people.find(y=>y.id===id);if(x)log(x,text)});
async function salvarExame(e){const r=await A.gravarExame(e);if(!r.erro)await reler();return r}
async function excluirExame(e){const r=await A.excluirExame(e);if(r.erro)return r.erro;await reler();return null}
async function salvarPeriodo(id,p){const r=await A.gravarPeriodo(id,p);if(!r.erro)await reler();return r}
/* Contrato de experiência (0074, P-88): grava no servidor e relê; o aviso de vencimento é o parâmetro do DP aviso_experiencia_dias. */
async function salvarExperiencia(id,x){const r=await A.gravarExperiencia(id,x);if(!r.erro)await reler();return r}
async function decidirPeriodo(id,aprovado){const t=byId(id)?.trial;const r=await A.decidirPeriodo(id,aprovado?'aprovado':'reprovado',t&&t.versao);if(r.erro)return r.erro;await reler();return null}
/* Desligamento: the collaborator stays ATIVO while it is in progress; only the DP's confirmation makes it INATIVO. Nothing is deleted. */
const inDismissal=p=>p?.status==='ATIVO'&&p.dismissal?.status==='andamento';
const dismissalExams=p=>data.exams.filter(e=>e.personId===p.id&&e.type==='DEMISSIONAL'&&e.scheduleStatus!=='Cancelado'&&(!p.dismissal?.startedAt||String(e.createdAt)>=p.dismissal.startedAt)).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
/* Desligamento no servidor (bloco 05c): iniciar, concluir (inativa a pessoa e tira o acesso) e cancelar. O histórico do aparelho só anota. */
const caminhoDesligamento=(id,ato)=>encodeURIComponent(id)+'/desligamento'+(ato?'/'+ato:'');
function startDismissal(id){const p=byId(id);if(!p||p.status!=='ATIVO')return 'Somente colaboradores ativos podem iniciar o desligamento.';if(inDismissal(p))return null;
 return gravarNoServidor(caminhoDesligamento(id),{}).then(e=>e||(anotar(id,'Desligamento iniciado: em andamento, encaminhado ao Exame Demissional.'),null))}
function concludeDismissal(id,{date,notes,ciente}){const p=byId(id);if(!inDismissal(p))return 'Este colaborador não tem desligamento em andamento.';const exam=dismissalExams(p)[0];
 return gravarNoServidor(caminhoDesligamento(id,'concluir'),{versao:p.dismissal.versao,dataDesligamento:date,observacoes:notes||'',ciente:!!ciente}).then(e=>e||(anotar(id,'Desligamento concluído pelo DP em '+dateBR(date)+'; colaborador marcado como inativo. Exame demissional: '+(exam?exam.result+' ('+exam.scheduleStatus+')':'não registrado')+'.'),null))}
function cancelDismissal(id){const p=byId(id);if(!inDismissal(p))return null;
 return gravarNoServidor(caminhoDesligamento(id,'cancelar'),{versao:p.dismissal.versao}).then(e=>e||(anotar(id,'Desligamento cancelado pelo DP; colaborador segue ativo.'),null))}
function setInactive(id,inactive){return mudarSituacao(id,inactive?'inativo':'ativo').then(e=>e||(transact(d=>{const x=d.people.find(y=>y.id===id);if(x)log(x,inactive?'Colaborador marcado como inativo.':'Colaborador reativado.')})?null:'Gravado no servidor; o histórico deste aparelho não foi salvo.'))}


/* ---------- Etapa 1: Cadastro Simples — the admission starts here ---------- */
/* Desde 04/12/2026 (DP bloco 04a) a tela continua a mesma, mas grava no servidor (POST/PUT /api/dp/colaboradores, CPF cifrado) e relê.
   "Função" e "Áreas e setores" viraram o POSTO (cargo com horário num lugar do Organograma Multifuncional; um por pessoa, P-62). */
const simpleView=document.getElementById('cadastro-simples'),simpleFields=simpleView?.querySelector('.form-fields');
if(simpleView&&simpleFields){
 const DB=window.CicluzDateBR;
 /* Turno keeps the options the platform form already offered; the static demo inputs are replaced. */
 const shiftOptions=[...simpleFields.querySelectorAll('select')].find(s=>/Turno/.test(s.closest('label')?.textContent||''))?.querySelectorAll('option');
 const SHIFTS=shiftOptions?[...shiftOptions].map(o=>o.textContent.trim()).filter(t=>t&&t!=='Selecione'):['Manhã','Tarde','Integral'];
 simpleFields.replaceChildren();
 simpleView.querySelector('.form-note').textContent='Primeira etapa da admissão. Salvar Cadastro salva os dados, conclui a etapa (cadastro OK) e libera o Exame Admissional.';
 [...simpleView.querySelectorAll('.content > p')].forEach(p=>{if(/Endereço, dependentes/.test(p.textContent))p.remove()});
 const lbl=(name,node)=>{const l=el('label',null,name);node.setAttribute('aria-label',name.replace(/\s*\*$/,''));l.append(node);return l};
 const nameIn=el('input');nameIn.type='text';nameIn.maxLength=120;nameIn.autocomplete='off';nameIn.placeholder='Nome completo do candidato';
 /* The shared CPF rule (label "CPF") masks and checks the digits. */
 const cpfIn=el('input');cpfIn.type='text';cpfIn.inputMode='numeric';cpfIn.maxLength=14;cpfIn.placeholder='000.000.000-00';cpfIn.autocomplete='off';
 const phone=el('input');phone.type='tel';phone.inputMode='tel';phone.placeholder='(32) 99999-9999';phone.maxLength=15;phone.autocomplete='tel';phone.addEventListener('input',()=>{phone.value=PH.mask(phone.value)});
 /* Text input with e-mail keyboard: format is checked here, so the browser bubble never pre-empts the message. */
 const email=el('input');email.type='text';email.inputMode='email';email.autocomplete='email';email.maxLength=120;email.placeholder='nome@exemplo.com';email.addEventListener('focusout',e=>e.stopPropagation());
 const birth=DB.field('Data de nascimento *');
 const job=U.enumField('Posto','Buscar cargo ou lugar');
 const shift=el('select');shift.add(new Option('Selecione',''));SHIFTS.forEach(s=>shift.add(new Option(s,s)));
 const dup=el('div');
 /* Postos do Organograma Multifuncional (GET /api/dp/postos): cargo · horário · lugar. Vazio = banco de reservas. */
 let dp={lugares:[],postos:[]};
 function caminhoDo(id){const por=new Map(dp.lugares.map(l=>[l.id,l]));const nomes=[];let l=por.get(id);while(l){nomes.unshift(l.nome);l=l.paiId?por.get(l.paiId):null}return nomes.join(' › ')}
 const rotuloPosto=p=>[p.cargoNome||'Cargo sem nome',p.horarioNome,caminhoDo(p.localId)].filter(Boolean).join(' · ');
 function lerPostos(){return fetch('/api/dp/postos',{credentials:'same-origin',headers:{'X-Cicluz-Automatico':'1'}}).then(r=>r.ok?r.json():null).then(j=>{if(j&&j.data&&Array.isArray(j.data.postos)){dp=j.data;jobOptions()}}).catch(()=>{})}
simpleFields.append(lbl('Nome completo *',nameIn),lbl('CPF *',cpfIn),lbl('WhatsApp *',phone),lbl('E-mail',email),birth.label,job.label,lbl('Turno *',shift));
 const err=el('p','profiles-error');err.setAttribute('role','alert');const msg=el('p','profiles-note');msg.setAttribute('role','status');
 const title=el('h3','uniforms-heading','Cadastro simples');simpleFields.before(title);
 /* Foto do documento: o aparelho lê nome, CPF e data de nascimento (nada sai do navegador) e só preenche os campos; a imagem não é guardada aqui, ela vai depois para a pasta do colaborador em Documentos. */
 const scanBox=CicluzDocCapture.create('Foto do documento','Fotografe ou selecione o RG, o CPF ou a CNH: o nome, o CPF e a data de nascimento são preenchidos abaixo. WhatsApp e e-mail são digitados.',{tipos:['RG','CPF','CNH'],frenteVerso:true});
 let lido={};
 scanBox.addEventListener('doc-capture',async e=>{const {file,block,side}=e.detail,kind=CicluzDocCapture.tipo(block);CicluzDocCapture.estado(block,{texto:'Lendo o '+kind+'…',ativo:false});
  try{const text=(await window.CicluzOccurrenceReader.read(file,p=>CicluzDocCapture.estado(block,{texto:'Lendo o '+kind+'… '+p+'%',ativo:false}))).text,extraido=window.CicluzIdentityReader.extract(text),done=[];if(side!=='verso')lido={};for(const k of Object.keys(extraido))if(!lido[k])lido[k]=extraido[k];const found=lido;
   if(found.name){nameIn.value=found.name;done.push('nome')}if(found.cpf){cpfIn.value=F.cpfMask(found.cpf);done.push('CPF')}if(found.birth){birth.set(found.birth);done.push('data de nascimento')}
   for(const x of [nameIn,cpfIn])x.dispatchEvent(new Event('input',{bubbles:true}));
   CicluzDocCapture.estado(block,{texto:done.length?'Preenchido: '+done.join(', ')+'. Confira antes de salvar.':'Não consegui ler este documento. Tire outra foto, de frente, com boa luz e sem reflexo.'})}
  catch{CicluzDocCapture.estado(block,{texto:'Não foi possível ler a foto neste aparelho. Preencha os campos à mão.'})}
  finally{CicluzDocCapture.estado(block,{ativo:true})}});
 title.after(scanBox);
 const actions=el('div','actions people-simple-actions');const saveBtn=button('Salvar Cadastro',()=>saveSimple(true),'btn');actions.append(button('Cancelar',cancelSimple),saveBtn);
 simpleFields.after(dup,err,msg,actions);
 let editing=null,dirty=false,busy=false;
 const locked=()=>!!(editing&&byId(editing)?.status!=='CANDIDATO');
 function jobOptions(cur=job.select.value){const q=fold(job.search.value),lista=dp.postos.map(p=>[p.id,rotuloPosto(p)]).sort((x,y)=>x[1].localeCompare(y[1],'pt-BR'));job.select.replaceChildren(new Option('Sem posto (banco de reservas)',''));for(const [id,t] of lista)if(id===cur||fold(t).includes(q))job.select.add(new Option(t,id));if(cur&&!lista.some(x=>x[0]===cur)){const p=editing&&byId(editing);job.select.add(new Option((p&&p.jobName)||'Posto fora do organograma',cur))}job.select.value=cur}
 job.search.addEventListener('input',()=>jobOptions());
 /* One person per CPF: an existing record is opened instead of creating another. */
 function duplicateOf(){const cpf=cpfIn.value.replace(/\D/g,'');if(cpf.length!==11)return null;return data.people.find(p=>p.cpf===cpf&&p.id!==editing)||null}
 function checkDuplicate(){dup.replaceChildren();const other=duplicateOf();if(!other)return null;const box=el('p','people-alert');box.append(el('span',null,'Já existe cadastro com este CPF: '+other.name+' ('+({ATIVO:'colaborador ativo',INATIVO:'colaborador inativo',CANDIDATO:'candidato em admissão'})[other.status]+'). '));
  box.append(other.status==='CANDIDATO'?button('Abrir cadastro existente',()=>{dirty=false;selectCandidate(other.id)},'btn'):button('Ver em Colaboradores Cadastrados',()=>window.showCollaborators?.({personId:other.id}),'btn'));dup.append(box);return other}
 cpfIn.addEventListener('input',()=>queueMicrotask(checkDuplicate));
 function paintButtons(){saveBtn.disabled=busy||loadError||!podeEditar();const locked=!!(editing&&byId(editing)?.status!=='CANDIDATO');cpfIn.readOnly=locked;cpfIn.tabIndex=locked?-1:0;cpfIn.title=locked?'O CPF só muda enquanto a pessoa é candidata.':''}
 function fill(p){editing=p?.id||null;nameIn.value=p?.name||'';cpfIn.value=p?.cpf?F.cpfMask(p.cpf):'';phone.value=p?.whatsapp?PH.mask(p.whatsapp):'';email.value=p?.email||'';birth.set(p?.birthDate||'');jobOptions(p?.postoId||'');shift.value=p?.shift||'';title.textContent=p?'Cadastro simples de '+p.name:'Cadastro simples';dirty=false;err.textContent='';dup.replaceChildren();paintButtons()}
 function selectCandidate(id){if(dirty&&editing!==id){confirmDialog('Descartar alterações?','As alterações não salvas serão descartadas.','Descartar',()=>{loadCandidate(id);return null},()=>{});return}loadCandidate(id)}
 function loadCandidate(id){load();fill(id?byId(id):null);msg.textContent=id?(byId(id).simple?.status==='ok'?'Cadastro já marcado como OK; alterações salvas continuam válidas.':'Complete os campos e salve.'):''}
 /* Any correction clears the previous message, so it never contradicts the browser's own field warning. */
 for(const n of [nameIn,cpfIn,phone,email,birth.node,shift])n.addEventListener('input',()=>{dirty=true;err.textContent=''});shift.addEventListener('change',()=>{dirty=true});job.select.addEventListener('change',()=>{dirty=true});
 function resetSimple(){fill(null)}
 function cancelSimple(){if(!dirty){resetSimple();msg.textContent='Nenhuma alteração pendente.';return}confirmDialog('Cancelar edição?','As alterações não salvas serão descartadas. Nenhum cadastro salvo é excluído e o status do candidato não muda.','Descartar alterações',()=>{const id=editing;resetSimple();if(id)loadCandidate(id);msg.textContent='Alterações descartadas.';return null},()=>{})}
 function validateSimple(){load();const errors=[],b=birth.iso(),cpf=cpfIn.value.replace(/\D/g,'');
  if(!nameIn.value.trim())errors.push('Informe o nome completo.');
  if(!F.cpfValid(cpf))errors.push(cpf?'CPF inválido.':'Informe o CPF.');else if(checkDuplicate())errors.push('CPF já cadastrado: abra o registro existente em vez de criar outro.');
  if(!PH.valid(phone.value))errors.push(phone.value?'WhatsApp inválido. Use DDD + número, ex.: (32) 99999-9999.':'Informe o WhatsApp.');
  if(email.value.trim()&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim()))errors.push('E-mail em formato inválido.');
  if(!birth.node.value)errors.push('Informe a data de nascimento.');else if(!b)errors.push('Data de nascimento inválida (DD/MM/AAAA).');else if(b>U.today())errors.push('A data de nascimento não pode ser futura.');
  if(!shift.value)errors.push('Selecione o turno.');return errors}
 /* Salvar keeps the stage in progress; Marcar como OK is the official conclusion, confirmed once. */
 function saveSimple(markOk){if(busy)return;err.textContent='';msg.textContent='';const errors=validateSimple();if(errors.length){err.textContent=errors.join(' ');return}
  const name=nameIn.value.trim(),cur=editing&&byId(editing);
  const commit=async()=>{busy=true;paintButtons();const campos={nome:name,cpf:cpfIn.value.replace(/\D/g,''),whatsapp:PH.digits(phone.value),email:email.value.trim(),nascimento:birth.iso(),turno:shift.value},postoId=job.select.value||null;let id=editing;
   let r;if(!cur){r=await chamarServidor('POST','',{...campos,postoId});if(r.ok)id=r.data.id}
   else{const mudou=cur.name!==name||cur.whatsapp!==campos.whatsapp||(cur.email||'')!==campos.email.toLowerCase()||cur.birthDate!==campos.nascimento||cur.shift!==campos.turno||(!locked()&&cur.cpf!==campos.cpf);let versao=cur.versao;
    r={ok:true};if(mudou){r=await chamarServidor('PUT',encodeURIComponent(id),{...campos,versao});if(r.ok)versao=(r.data.colaboradores.find(x=>x.id===id)||{}).versao||versao+1}
    if(r.ok&&(cur.postoId||'')!==(postoId||''))r=await chamarServidor('POST',encodeURIComponent(id)+'/posto',{postoId,inicio:U.today(),versao})}
   busy=false;if(!r.ok){paintButtons();err.textContent=r.erro;if(r.repetido){const box=el('p','people-alert');box.append(el('span',null,r.erro+' '),button('Abrir cadastro existente',()=>{dirty=false;dup.replaceChildren();selectCandidate(r.repetido)},'btn'));dup.replaceChildren(box);err.textContent=''}return null}
   await sincronizar();const x=byId(id);if(x)transact(d=>{const y=d.people.find(z=>z.id===id);if(y)log(y,cur?'Cadastro Simples alterado.':'Candidato incluído pelo Cadastro Simples.')});fill(byId(id));renderSimpleList();
   msg.textContent=cur?'Cadastro salvo: '+name+'.':'Cadastro Simples concluído: '+name+' está disponível no Exame Admissional.';return null};
  if(markOk&&!cur)confirmDialog('Salvar Cadastro?','O Cadastro Simples de '+name+' será salvo e concluído (OK), e o candidato ficará disponível no Exame Admissional.','Salvar Cadastro',commit,()=>{});else commit()}
 /* Tabela de entrada (mesmo padrão de VND - Clientes). O formulário abaixo continua o mesmo; ele aparece ao tocar em Novo Colaborador ou numa linha. */
 let entradaS=null;
 const etapaDe=p=>{const all=stages(p),cur=all.find(s=>s.state!=='done'&&s.state!=='legacy')||all[all.length-1];return cur.label+': '+cur.text};
 function abrirFormSimples(id){simpleView.dataset.entrada='form-lista';simpleView.classList.remove('gp-lista');if(id)selectCandidate(id);else{fill(null);msg.textContent='';err.textContent=''}simpleView.querySelector('.content').scrollTo({top:0})}
 function renderSimpleList(){load();const G=window.CicluzGPEntrada;if(!G||!window.CicluzComprasUI)return;
  if(!entradaS){entradaS=G.criar({grade:'grade-colab-s',titulo:'Candidatos',rotuloNovo:'Novo Colaborador',dicaNovo:'Cadastrar colaborador',preferencia:'cicluz-colab-simples-colunas',
   colunas:[{chave:'nome',rotulo:'Colaborador'},{chave:'cpf',rotulo:'CPF',ocultavel:true},{chave:'funcao',rotulo:'Função',ocultavel:true},{chave:'turno',rotulo:'Turno',ocultavel:true},{chave:'estado',rotulo:'Etapa atual'}],
   nota:'Primeira etapa da admissão. Colaboradores ativados aparecem em Colaboradores Cadastrados. Use a seta da linha para abrir o cadastro ou seguir para a próxima etapa.',
   contagem:n=>n+(n===1?' candidato em admissão':' candidatos em admissão'),vazio:{titulo:'Nenhum candidato em admissão.',dica:'Use "Novo Colaborador" para iniciar o Cadastro Simples.'},aoNovo:()=>abrirFormSimples(null),topo:()=>window.CicluzDPTopo?.simples(),
   itens:()=>{load();return data.people.filter(inAdmission).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).map(p=>({id:p.id,nome:p.name,icone:'<path d="'+ICON.user+'"/>',rotuloIcone:'Candidato',celulas:{cpf:maskCpf(p.cpf),funcao:p.jobName||'—',turno:p.shift||'—'},estado:etapaDe(p),aoAbrir:()=>abrirFormSimples(p.id),
     extras:[...(p.simple?.status==='ok'&&!isApto(p)?[{rotulo:'Exame Admissional',caminho:ICON.calendar,aoClicar:()=>window.showExams?.({personId:p.id,type:'ADMISSIONAL'})}]:trialReady(p)&&p.trial?.decision!=='aprovado'?[{rotulo:'Período de Teste',caminho:ICON.calendar,aoClicar:()=>window.showTrial?.({personId:p.id})}]:[]),
      {rotulo:'Ver acompanhamento',caminho:ICON.eye,aoClicar:()=>window.showCollaborators?.({tab:'tracking',personId:p.id})}]}))}});
   simpleView.querySelector('.content').append(entradaS.no)}
  entradaS.desenhar()}
 const modoSimples=modo=>{simpleView.classList.toggle('gp-lista',modo==='lista');if(modo==='lista')renderSimpleList()};
 {const voltar=document.getElementById('back-simple'),original=voltar.onclick;
  voltar.onclick=e=>{if(simpleView.dataset.entrada!=='form-lista'){original&&original.call(voltar,e);return}
   const sair=()=>{dirty=false;delete simpleView.dataset.entrada;resetSimple();msg.textContent='';err.textContent='';modoSimples('lista')};
   if(dirty)confirmDialog('Descartar alterações?','As alterações não salvas serão descartadas. Nenhum cadastro salvo é excluído.','Descartar',()=>{sair();return null},()=>{});else sair()}}
 new MutationObserver(()=>{if(simpleView.classList.contains('show')&&!simpleView.dataset.peopleShown){simpleView.dataset.peopleShown='1';load();if(editing&&!byId(editing))fill(null);jobOptions();lerPostos();sincronizar().then(()=>{if(!simpleView.dataset.entrada)renderSimpleList()});modoSimples(simpleView.dataset.entrada?'form':'lista')}else if(!simpleView.classList.contains('show')){delete simpleView.dataset.peopleShown;delete simpleView.dataset.entrada}}).observe(simpleView,{attributes:true,attributeFilter:['class']});
 {const ct=simpleView.querySelector('.content'),fb=el('div','gp-form');[...ct.children].forEach(c=>{if(c.id!=='back-simple')fb.append(c)});ct.append(fb)}
 resetSimple();
 window.CicluzSimpleForm={edit:id=>{simpleView.dataset.entrada='form';simpleView.classList.remove('gp-lista');openView('cadastro-simples',menuCrumb(2,'Cadastros Geral Colaboradores','DES - Simples Colaborador'));loadCandidate(id)}};
}

/* ---------- Etapa 3: Cadastro Completo bound to one person ---------- */
const completeView=document.getElementById('cadastro-completo'),steps=document.getElementById('form-steps');let boundId=null,versaoCompleto=null;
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
 /* Bloco 04b: o Completo grava no servidor, cifrado. Sem pessoa escolhida, o CPF acha o cadastro (pergunta se completa esse) ou cria o candidato. */
 document.addEventListener('cicluz-registration-save',()=>{if(fieldsOf().some(x=>!x.disabled&&!x.checkValidity()))return;gravarCompleto()});
 const statusCompleto=t=>{const s=completeView.querySelector('.registration-status');if(s)s.textContent=t};
 function marcarConcluido(id,c){transact(d=>{const x=d.people.find(y=>y.id===id);if(!x)return;const first=x.complete?.status!=='concluido';x.complete={...(({fields,summary,deps,...etapa})=>etapa)(x.complete||{}),status:'concluido',savedAt:c?.atualizadoEm||new Date().toISOString(),dependents:c?.dependentes??0};log(x,first?'Cadastro Completo concluído ('+(c?.dependentes??0)+' dependente(s)); aguardando ativação pelo DP.':'Cadastro Completo atualizado.')});if(entradaC)renderCompleteList()}
 function concluido(id,c){versaoCompleto=c?.versao??null;boundId=id;marcarConcluido(id,c);renderBanner();syncPick?.(id);statusCompleto('Cadastro Completo gravado no servidor para '+(byId(id)?.name||'o colaborador')+'. Próximo passo: ativação pelo DP em Colaboradores Cadastrados.')}
 async function gravarCompleto(){const CC=window.CicluzCadastroCompleto;if(!CC)return;const dados=CC.coletar(steps);statusCompleto('Gravando no servidor…');
  if(boundId){const id=boundId,r=await CC.gravar(id,dados,versaoCompleto);if(!r.ok){statusCompleto(r.erro);return}await sincronizar();concluido(id,r.data.completo);return}
  const r=await CC.gravarSemVinculo(dados);if(r.ok){await sincronizar();concluido(r.data.id,r.data.completo);return}
  if(r.codigo!=='COLABORADOR_CPF_REPETIDO'||!r.detalhes?.id){statusCompleto(r.erro);return}
  const id=r.detalhes.id,nome=r.detalhes.nome||'esta pessoa',atual=await CC.ler(id);if(!atual.ok){statusCompleto(atual.erro);return}const ja=atual.data.completo;
  statusCompleto('Nada foi gravado: este CPF já tem cadastro. Confirme para completar o cadastro de '+nome+'.');
  confirmDialog('Já existe cadastro com este CPF','O CPF é de '+nome+'. '+(ja?'Esse cadastro já tem Cadastro Completo, que será trocado por estes dados. ':'')+'Completar o cadastro de '+nome+' com estes dados?','Completar',async()=>{const g=await CC.gravar(id,dados,ja?.versao??null);if(!g.ok)return g.erro;await sincronizar();concluido(id,g.data.completo);return null},()=>{})}
 window.addEventListener('hashchange',openFromHash);setTimeout(openFromHash,0);
 /* Tabela de entrada (mesmo padrão de VND - Clientes). O formulário em etapas e o vínculo com o Cadastro Simples seguem como estavam. */
 {const ct=completeView.querySelector('.content'),fb=el('div','gp-form');[...ct.children].forEach(c=>{if(c.id!=='back-forms')fb.append(c)});ct.append(fb)}
 let entradaC=null;
 const abrirFormCompleto=id=>{completeView.dataset.entrada='form-lista';completeView.classList.remove('gp-lista');if(!id){window.CicluzCadastroCompleto?.preencher(steps,null);statusCompleto('');try{showStep(0)}catch{}}bindComplete(id||null,!!id);completeView.querySelector('.content').scrollTo({top:0})};
 const renderCompleteList=()=>{load();const G=window.CicluzGPEntrada;if(!G||!window.CicluzComprasUI)return;
  if(!entradaC){entradaC=G.criar({grade:'grade-colab-c',titulo:'Colaboradores',rotuloNovo:'Novo Colaborador',dicaNovo:'Cadastrar colaborador',preferencia:'cicluz-colab-completo-colunas',
   colunas:[{chave:'nome',rotulo:'Colaborador'},{chave:'cpf',rotulo:'CPF',ocultavel:true},{chave:'funcao',rotulo:'Função',ocultavel:true},{chave:'estado',rotulo:'Cadastro completo'}],
   nota:'Terceira etapa da admissão: dados pessoais, endereço, documentos e dependentes. Use a seta da linha para abrir o cadastro do colaborador.',
   contagem:n=>n+(n===1?' cadastro completo':' cadastros completos'),vazio:{titulo:'Nenhum colaborador no Cadastro Completo.',dica:'Aparecem aqui as pessoas com Exame Admissional APTO e Período de Teste aprovado. Use "Novo Colaborador" para preencher sem vínculo.'},aoNovo:()=>abrirFormCompleto(null),topo:()=>window.CicluzDPTopo?.completo(),
   itens:()=>{load();return data.people.filter(p=>p.complete||(inAdmission(p)&&completeReady(p))).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(p=>({id:p.id,nome:p.name,icone:'<path d="'+ICON.user+'"/>',rotuloIcone:'Colaborador',celulas:{cpf:maskCpf(p.cpf),funcao:p.jobName||'—'},estado:p.complete?.status==='concluido'?'Concluído':'Pendente',aoAbrir:()=>abrirFormCompleto(p.id),
     extras:[{rotulo:'Ver acompanhamento',caminho:ICON.eye,aoClicar:()=>window.showCollaborators?.({tab:'tracking',personId:p.id})}]}))}});
   completeView.querySelector('.content').append(entradaC.no)}
  entradaC.desenhar()};
 const modoCompleto=modo=>{completeView.classList.toggle('gp-lista',modo==='lista');if(modo==='lista')renderCompleteList()};
 {const voltar=document.getElementById('back-forms'),original=voltar.onclick;
  voltar.onclick=e=>{if(completeView.dataset.entrada!=='form-lista'){original&&original.call(voltar,e);return}delete completeView.dataset.entrada;modoCompleto('lista')}}
 new MutationObserver(()=>{if(completeView.classList.contains('show')&&!completeView.dataset.peopleShown){completeView.dataset.peopleShown='1';modoCompleto(completeView.dataset.entrada?'form':'lista')}else if(!completeView.classList.contains('show')){delete completeView.dataset.peopleShown;delete completeView.dataset.entrada}}).observe(completeView,{attributes:true,attributeFilter:['class']});
 }
function renderBanner(){banner.replaceChildren();const p=boundId&&byId(boundId);if(!p){banner.append(el('span',null,'Sem candidato vinculado. Para vincular, gere o link após o Exame Admissional APTO (Colaboradores Cadastrados → Acompanhamento ou Exame Admissional).'));return}
 banner.append(el('b',null,'Cadastro de '+p.name),el('span',null,' · link demonstrativo: funciona somente neste navegador; nada é enviado a outro dispositivo. '+(p.complete?.status==='concluido'?'Cadastro concluído.':'Preencha as etapas e conclua.')));
 const tools=el('div','people-banner-tools');tools.append(button('Concluir Cadastro',()=>document.dispatchEvent(new Event('cicluz-registration-save')),'btn'),button('Ver acompanhamento',()=>window.showCollaborators?.({tab:'tracking',personId:p.id})));banner.append(tools)}
/* A pasted link lands on the form itself: the start-up menu covering the screen is closed. */
function openFromHash(){const m=/^#cadastro-completo\/([\w-]+)$/.exec(location.hash);if(!m)return;load();const p=data.people.find(x=>x.complete?.token===m[1]);completeView.dataset.entrada='form';completeView.classList.remove('gp-lista');openView('cadastro-completo',menuCrumb(2,'Cadastros Geral Colaboradores','DES - Completo Colaborador C/Dependente'));document.dispatchEvent(new Event('cicluz-close-menu'));if(!p){bindComplete(null);banner.replaceChildren(el('b',null,'Link não encontrado neste navegador. '),el('span',null,'Links demonstrativos só existem no navegador em que foram gerados.'));return}bindComplete(p.id,true)}
function bindComplete(id,fill){boundId=id;versaoCompleto=null;renderBanner();syncPick?.(id||'');document.dispatchEvent(new CustomEvent('cicluz-complete-bound',{detail:{id}}));if(!id||!fill)return;const p=byId(id),CC=window.CicluzCadastroCompleto;
 CC.preencher(steps,null);const set=(re,v)=>{const x=fieldsOf().find(f=>re.test(textOf(f))&&!f.closest('.dep-card')&&(f.dataset.dateNative||f.tagName!=='INPUT'||f.type!=='hidden'));if(x&&v)x.value=v};set(/^Nome completo/,p.name);set(/^CPF/,p.cpf&&!String(p.cpf).includes('•')?F.cpfMask(p.cpf):'');set(/^Data de nascimento/,p.birthDate);set(/^Telefone/,p.whatsapp?PH.mask(p.whatsapp):'');set(/^E-?mail/,p.email);
 try{showStep(0)}catch{}const status=t=>{const s=completeView.querySelector('.registration-status');if(s)s.textContent=t};status('Buscando o Cadastro Completo de '+p.name+' no servidor…');
 CC.ler(id).then(r=>{if(boundId!==id)return;if(!r.ok){status(r.erro);return}const c=r.data.completo;if(!c){status('Dados já cadastrados de '+p.name+' preenchidos. Complete as demais informações.');return}CC.preencher(steps,c.dados);versaoCompleto=c.versao;status('Cadastro Completo de '+p.name+' aberto do servidor.')})}
function openComplete(id){const p=byId(id);if(!p?.complete?.token)return false;if(location.hash==='#cadastro-completo/'+p.complete.token)openFromHash();else location.hash='cadastro-completo/'+p.complete.token;return true}
function openView(id,crumb){document.querySelectorAll('.view').forEach(x=>x.classList.remove('show'));document.getElementById(id).classList.add('show');const c=document.getElementById('crumb');if(c)c.textContent=crumb}

window.CicluzPeople={load,transact,get:()=>data,failed:()=>loadError,byId,selectable,stages,nextStep,stepper,isApto,admissionExams,maskCpf,log,isFlow2,examReady,trialReady,completeReady,inAdmission,trialInfo,trialDays,trialAlerts,dayDiff,linkFor,generateLink,copyLink,openComplete,activate,setInactive,inDismissal,dismissalExams,startDismissal,concludeDismissal,cancelDismissal,editSimple:id=>window.CicluzSimpleForm?.edit(id),sincronizar,vincularPosto,openView,anotar,salvarExame,excluirExame,salvarPeriodo,decidirPeriodo,salvarExperiencia,avisoExperiencia:()=>avisoExperiencia,podeEditar,podeVerSaude:()=>permissoes.podeVerSaude};
})();
