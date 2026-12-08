/* Exame Admissional (and other occupational exams), following the AcessaMed+ Trabalho referral form. Since DP bloco 05a (06/12/2026) they are saved on the server (dist/dp/admissao-api.js), never on the device. */
(()=>{
'use strict';
const P=window.CicluzPeople,U=window.CicluzUniformUI,DB=window.CicluzDateBR,PH=window.CicluzPhoneBR,F=window.CicluzFieldRules;if(!P||!U||!DB||!PH||!F)return;
const {el,button,iconButton,svg,ICON,fold,newId,dateBR,today,enumField,dialog,confirmDialog}=U;
const ACCENT='var(--section-accent,#ef4444)',PATH=menuCrumb(2,'Lançamentos Colaboradores','DES - Exames Ocupacionais'),STETHO=telaIcone.exame;
/* Tipos para novos exames (Medicina do Trabalho). 'MUDANÇA DE FUNÇÃO' continua sendo o valor guardado, mostrado como Mudança de riscos ocupacionais; 'PORTADOR DE DEFICIÊNCIA' só aparece em registros antigos. */
const TYPES=['ADMISSIONAL','PERIÓDICO','RETORNO AO TRABALHO','MUDANÇA DE FUNÇÃO','DEMISSIONAL'];
const TYPE_LABEL={'MUDANÇA DE FUNÇÃO':'MUDANÇA DE RISCOS OCUPACIONAIS'};const typeLabel=t=>TYPE_LABEL[t]||t;
/* Prestador e endereço: cadastro DES - Prestadores de Serviços. A chave guardada é "prestador|endereço"; registros antigos (CENTRO/BENFICA) são resolvidos pelo endereço de origem. */
const unitInfo=k=>{const r=window.CicluzProviders?.resolve(k);return r?{label:r.address.label,address:r.address.street,city:r.address.city,clinic:{name:r.provider.name,phone:r.provider.phone||'',mobile:r.provider.mobile||'',site:r.provider.site||'',hours:r.provider.hours||'',payment:r.provider.notes||''}}:null};
const UNITS=new Proxy({},{get:(_,k)=>typeof k==='string'?unitInfo(k):undefined});
const SCHEDULE=['Pendente','Agendado','Realizado','Cancelado'],RESULTS=['Aguardando resultado','APTO','NÃO APTO'];
const RESULT_PILL={'Aguardando resultado':'p-yellow',APTO:'p-green','NÃO APTO':'p-red'},SCHEDULE_PILL={Pendente:'p-yellow',Agendado:'p-yellow',Realizado:'p-green',Cancelado:'p-red'};
const CHAT='M4 20l1.5-4A8 8 0 1 1 8 18.5zM9 9.5c0 3 2.5 5.5 5.5 5.5',ASO_ICON='M9 4h6v3H9zM7 5H5v16h14V5h-2M9 14l2 2 4-4';
const nice=t=>{t=typeLabel(t);return t.charAt(0)+t.slice(1).toLocaleLowerCase('pt-BR')};
const data=()=>P.get();
/* Signatures are drawn for demonstration only and kept in memory, never in storage. */
const signatures=new Map();

const cnpjDigits=v=>String(v||'').replace(/\D/g,'').slice(0,14);
const cnpjMask=v=>{const d=cnpjDigits(v);return d.slice(0,2)+(d.length>2?'.'+d.slice(2,5):'')+(d.length>5?'.'+d.slice(5,8):'')+(d.length>8?'/'+d.slice(8,12):'')+(d.length>12?'-'+d.slice(12):'')};
function cnpjValid(v){const d=cnpjDigits(v);if(d.length!==14||/^(\d)\1+$/.test(d))return false;const calc=n=>{let s=0,w=n-7;for(let i=0;i<n;i++){s+=+d[i]*w--;if(w<2)w=9}const r=s%11;return r<2?0:11-r};return calc(12)===+d[12]&&calc(13)===+d[13]}
const timeMask=v=>{const d=String(v||'').replace(/\D/g,'').slice(0,4);return d.slice(0,2)+(d.length>2?':'+d.slice(2):'')};
const timeValid=v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v||'');
window.CicluzTimeBR={mask:timeMask,valid:timeValid};
function catalog(){try{return jobsCurrent().map(e=>({name:e.j.nome,cbo:e.j.cbo||''}))}catch{return []}}

const view=el('section','view');view.id='exams-view';view.style.setProperty('--menu-accent',ACCENT);
const panel=el('div','panel form-demo uniforms-panel');panel.style.setProperty('--panel-color',ACCENT);panel.style.setProperty('--panel-text','var(--section-text,#9c1c1c)');
const head=el('div','head'),badge=el('span','origin-icon');badge.innerHTML=svg(STETHO);const heading=el('div');heading.append(el('h2',null,'DES - Exames Ocupacionais'),el('p',null,PATH));head.append(heading);
const body=el('div','content uniforms-content');panel.append(head,body);view.append(panel);document.querySelector('main').append(view);
addShortcuts(view.id,()=>menuBack(2,'Lançamentos Colaboradores')());
const addButton=button('',()=>novoExame(),'shortcut-circle');addButton.title='Novo exame';addButton.setAttribute('aria-label','Novo exame');addButton.innerHTML=svg(ICON.plus);head.querySelector('.shortcut-actions').append(addButton);
body.append(el('div','form-note','Guia de encaminhamento de exames. Demonstração local: registros neste navegador; a assinatura desenhada fica só na memória e não tem validade jurídica. Nenhuma mensagem é enviada automaticamente.'));

/* ---------- Formulário (guia) ---------- */
const form=el('form','form-fields uniforms-form');form.noValidate=true;
const formTitle=el('h3','uniforms-wide uniforms-heading','Novo encaminhamento');
const section=t=>el('h3','uniforms-wide uniforms-heading exams-section',t);
const lbl=(name,node,cls)=>{const l=el('label',cls,name);node.setAttribute('aria-label',name.replace(/\s*\*$/,''));l.append(node);return l};
const text=(max=120)=>{const i=el('input');i.type='text';i.maxLength=max;return i};
const keep=n=>{n.addEventListener('focusout',e=>e.stopPropagation());return n};
/* Companies defined by the user; the CNPJ comes from the chosen company and is not typed. */
const COMPANIES=[{name:'Comercial tudinupao LTDA',cnpj:'08351168000153'},{name:'Comercial Lisboa Alimentos LTDA',cnpj:'34055795000157'}];
const company=el('select');company.add(new Option('Selecione a empresa',''));COMPANIES.forEach(c=>company.add(new Option(c.name,c.name)));
const cnpj=keep(text(18));cnpj.readOnly=true;cnpj.tabIndex=-1;cnpj.placeholder='Preenchido pela empresa selecionada';
const authorizer=text(),authorizerList=el('datalist');authorizerList.id='exams-authorizer-options';authorizer.setAttribute('list',authorizerList.id);
const authPhone=el('input');authPhone.type='tel';authPhone.inputMode='tel';authPhone.placeholder='(32) 99999-9999';authPhone.maxLength=15;authPhone.addEventListener('input',()=>{authPhone.value=PH.mask(authPhone.value)});
const person=enumField('Nome do colaborador *','Buscar colaborador');
const birth=DB.field('Data de nascimento');const cpf=text(14);cpf.inputMode='numeric';const rg=keep(text(20));const sector=text(80);const job=text(120);const admission=DB.field('Data de admissão');
const whats=el('input');whats.type='tel';whats.inputMode='tel';whats.placeholder='(32) 99999-9999';whats.maxLength=15;whats.addEventListener('input',()=>{whats.value=PH.mask(whats.value)});
const newSector=text(80);const newJob=el('select');const cbo=keep(text(10));cbo.placeholder='Preenchido pelo cadastro de Cargos';
const type=el('select');type.add(new Option('Selecione',''));TYPES.forEach(t=>type.add(new Option(typeLabel(t),t)));
const complementary=el('select');complementary.add(new Option('Selecione',''));['SIM','NÃO','NÃO SABE'].forEach(t=>complementary.add(new Option(t,t)));
/* Lista configurável de exames complementares. A indicação segue o PCMSO e a orientação profissional; desde o bloco 06 o cargo só SUGERE
   (seção Exames por cargo, dist/dp/exames-cargo.js): a guia nova já vem com a sugestão marcada e o DP muda o que quiser. */
const COMP_KEY='cicluz-exames-complementares-v1',COMP_DEFAULT=['Audiometria','Acuidade visual','Espirometria','Eletrocardiograma','Eletroencefalograma','Hemograma','Glicemia','Outros'];
const compOptions=()=>{try{const l=JSON.parse(localStorage.getItem(COMP_KEY));if(Array.isArray(l)&&l.length)return l}catch{}return COMP_DEFAULT.slice()};
const compBox=el('fieldset','uniforms-wide exam-complementary');compBox.hidden=true;const compLegend=el('legend',null,'Quais exames complementares?'),compList=el('div','exam-comp-list'),compAdd=el('input'),compAddBtn=el('button','btn','Adicionar opção');compAdd.setAttribute('aria-label','Nova opção de exame complementar');compAdd.placeholder='Nova opção (ex.: Raio-X de tórax)';compAdd.dataset.textoLivre='';compAddBtn.type='button';
const compChecked=()=>[...compList.querySelectorAll('input:checked')].map(i=>i.value);
function compPaint(sel){const marked=new Set(sel||compChecked());compList.replaceChildren();for(const o of compOptions()){const l=el('label','exam-comp-item'),c=el('input');c.type='checkbox';c.value=o;c.checked=marked.has(o);l.append(c,el('span',null,o));compList.append(l)}for(const o of marked)if(!compOptions().includes(o)){const l=el('label','exam-comp-item'),c=el('input');c.type='checkbox';c.value=o;c.checked=true;l.append(c,el('span',null,o+' (registro anterior)'));compList.append(l)}}
function compReset(){compPaint([]);compBox.hidden=true}
function compSet(list){compPaint(list);compBox.hidden=complementary.value!=='SIM'}
compAddBtn.onclick=()=>{const v=compAdd.value.trim();if(!v)return;const cur=compOptions();if(!cur.some(o=>o.toLocaleLowerCase('pt-BR')===v.toLocaleLowerCase('pt-BR'))){cur.push(v);try{localStorage.setItem(COMP_KEY,JSON.stringify(cur))}catch{}}compPaint([...compChecked(),v]);compAdd.value=''};
compBox.append(compLegend,compList,el('div','exam-comp-add',null),el('p','profiles-note','A indicação dos exames complementares segue o PCMSO e a orientação profissional.'));compBox.querySelector('.exam-comp-add').append(compAdd,compAddBtn);
complementary.addEventListener('change',()=>{compBox.hidden=complementary.value!=='SIM'});compPaint([]);
const provider=el('select'),unit=el('select');const providerHint=el('p','uniforms-wide profiles-note');
/* Prestadores ativos do tipo Medicina do Trabalho (e o do exame sendo editado); o endereço depende do prestador escolhido. */
function fillProviders(cur=''){const PR=window.CicluzProviders,r0=cur&&PR?.resolve(cur),keep=r0?r0.provider.id:provider.value;provider.replaceChildren(new Option('Selecione o prestador',''));const list=PR?PR.list({service:'Medicina do Trabalho'}):[];const have=new Set();for(const p of list){provider.add(new Option(p.name,p.id));have.add(p.id)}
 const r=cur&&PR?.resolve(cur);if(r&&!have.has(r.provider.id))provider.add(new Option(r.provider.name+(r.provider.active?'':' (inativo)'),r.provider.id));if(keep&&[...provider.options].some(o=>o.value===keep))provider.value=keep;fillAddresses(cur)}
function fillAddresses(cur=''){const PR=window.CicluzProviders,p=provider.value&&PR?.byId(provider.value);unit.replaceChildren(new Option(p?'Selecione o endereço':'Escolha o prestador primeiro',''));if(p)for(const a of p.addresses)if(a.active!==false||(cur&&cur.split('|')[1]===a.id))unit.add(new Option(a.label+' — '+a.street+', '+a.city,p.id+'|'+a.id));
 if(cur&&[...unit.options].some(o=>o.value===cur))unit.value=cur;else if(cur){const r=PR?.resolve(cur);if(r){const v=r.provider.id+'|'+r.address.id;if(![...unit.options].some(o=>o.value===v))unit.add(new Option(r.address.label+' — '+r.address.street+', '+r.address.city,v));unit.value=v}}
 providerHint.textContent=!PR?'Cadastro de prestadores indisponível.':!(PR.list({service:'Medicina do Trabalho'}).length)?'Nenhum prestador de Medicina do Trabalho ativo. O cadastro de prestadores saiu do menu (18/11/2026): fale com quem administra o sistema para incluir um.':p&&!p.addresses.some(a=>a.active!==false)?'Este prestador não tem endereço ativo.':'';renderUnit()}
provider.addEventListener('change',()=>{fillAddresses('');renderPreview()});
/* One maps address per unit, shared by the Ver localização button and the WhatsApp message. */
const mapsUrl=u=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(u.clinic.name+', '+u.address+', '+u.city);
const unitAddress=el('div','uniforms-wide exams-address');const mapBtn=button('Ver localização',()=>{const u=UNITS[unit.value];if(u)U.openExternal(mapsUrl(u))});
const day=DB.field('Agendado para — Dia');const hour=el('input');hour.type='text';hour.inputMode='numeric';hour.placeholder='HH:MM';hour.maxLength=5;hour.addEventListener('input',()=>{hour.value=timeMask(hour.value)});
const scheduleStatus=el('select');SCHEDULE.forEach(s=>scheduleStatus.add(new Option(s,s)));
const referrer=text();const referDate=DB.field('Data de encaminhamento');
const hoursNote=el('p','uniforms-wide profiles-note');const sigBox=el('div','uniforms-wide exams-signature');const sig=el('canvas');sig.width=600;sig.height=160;sig.setAttribute('aria-label','Assinatura desenhada do responsável (demonstração)');sig.setAttribute('role','img');let sigDirty=false;
sigBox.append(el('span','uniforms-enum-label','Assinatura do responsável (desenho demonstrativo, sem validade jurídica)'),sig,button('Limpar assinatura',()=>{clearSig();renderPreview()}));
(()=>{const g=sig.getContext('2d');let drawing=false;const at=e=>{const r=sig.getBoundingClientRect();return [(e.clientX-r.left)*sig.width/r.width,(e.clientY-r.top)*sig.height/r.height]};
 sig.addEventListener('pointerdown',e=>{drawing=true;sig.setPointerCapture(e.pointerId);g.lineWidth=2.4;g.lineCap='round';g.strokeStyle='#27272a';g.beginPath();g.moveTo(...at(e))});
 sig.addEventListener('pointermove',e=>{if(!drawing)return;g.lineTo(...at(e));g.stroke();sigDirty=true});
 const end=()=>{if(drawing){drawing=false;renderPreview()}};sig.addEventListener('pointerup',end);sig.addEventListener('pointercancel',end)})();
function clearSig(){sig.getContext('2d').clearRect(0,0,sig.width,sig.height);sigDirty=false}
const preview=el('div','uniforms-wide exams-guide');preview.setAttribute('aria-label','Pré-visualização da guia');
const msgBox=el('div','uniforms-wide exams-message');const msgText=el('pre','exams-message-text');const msgHint=el('small','profiles-note');msgBox.append(el('span','uniforms-enum-label','Mensagem para o colaborador'),msgText,msgHint);
const formError=el('p','uniforms-wide profiles-error');formError.setAttribute('role','alert');const formStatus=el('p','uniforms-wide profiles-note');formStatus.setAttribute('role','status');
const actions=el('div','uniforms-wide actions exam-actions');const G=window.CicluzGP;let sendNext='';
/* Salvar (check) e Enviar (avião de papel, abre menu E-mail/WhatsApp/SMS); nada é enviado sozinho: o aplicativo abre e a pessoa confirma. */
const ICO_PLANE='M22 2 11 13M22 2l-7 20-4-9-9-4z',ICO_MAIL='M3 5h18v14H3zM3 6l9 7 9-7',ICO_SMS='M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2zM8 9h8M8 13h5';
const save=el('button','btn','Salvar'),cancelBtn=el('button','btn ghost','Cancelar'); /* Cancelar · Salvar por extenso, como nas outras janelas; o Enviar continua redondo ao lado */save.addEventListener('click',()=>{sendNext=''});cancelBtn.type='button';cancelBtn.addEventListener('click',()=>{resetForm();formStatus.textContent='Encaminhamento descartado.'});
const sendWrap=el('div','exam-send'),sendMenu=el('div','exam-send-menu');sendMenu.hidden=true;sendMenu.setAttribute('role','menu');
const sendBtn=G.roundButton('Enviar',ICO_PLANE,()=>{sendMenu.hidden=!sendMenu.hidden;sendBtn.setAttribute('aria-expanded',String(!sendMenu.hidden))});sendBtn.setAttribute('aria-haspopup','menu');sendBtn.setAttribute('aria-expanded','false');
for(const [l,path,ch] of [['E-mail',ICO_MAIL,'email'],['WhatsApp',CHAT,'whatsapp'],['SMS',ICO_SMS,'sms']]){const o=G.roundButton(l,path,()=>{sendMenu.hidden=true;sendBtn.setAttribute('aria-expanded','false');sendNext=ch;form.requestSubmit()});o.setAttribute('role','menuitem');sendMenu.append(o)}
sendWrap.append(sendBtn,sendMenu);
document.addEventListener('click',ev=>{if(!sendWrap.contains(ev.target)){sendMenu.hidden=true;sendBtn.setAttribute('aria-expanded','false')}});
sendWrap.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&!sendMenu.hidden){sendMenu.hidden=true;sendBtn.setAttribute('aria-expanded','false');sendBtn.focus();ev.stopPropagation()}});
save.type='submit';actions.append(cancelBtn,save,sendWrap);
/* Type first; cargo before setor; the change block only for MUDANÇA DE FUNÇÃO (or when it already holds values). */
const companyNote=el('p','uniforms-wide profiles-note');
const authHelp=el('p','uniforms-wide profiles-note','Pessoa da empresa que autorizou este encaminhamento. Aparece nos detalhes do exame como "Autorizado por"; nomes e telefones já usados ficam sugeridos para a mesma empresa.');
const sectorList=el('datalist');sectorList.id='exam-new-sector-options';newSector.setAttribute('list',sectorList.id);const sectorHint=el('p','uniforms-wide profiles-note');sectorHint.setAttribute('aria-live','polite');
/* Pessoa não cadastrada: abre DES - Simples Colaborador (tela nova), que volta para cá ao terminar. */
const simpleLink=el('div','uniforms-wide people-banner-tools');
simpleLink.append(button('Pessoa não cadastrada? Abrir Cadastro Simples',()=>P.editSimple(null)));
const changeNodes=[section('Se trocar de função e setor'),lbl('Novo cargo',newJob),lbl('Novo setor',newSector),sectorList,sectorHint,lbl('CBO',cbo)];
form.append(formTitle,
 section('Exame'),lbl('Tipo de exame clínico *',type),lbl('Possui exames complementares?',complementary),compBox,
 section('Informações da empresa'),lbl('Empresa',company),lbl('CNPJ',cnpj),companyNote,lbl('Nome da pessoa que autorizou os exames',authorizer),authHelp,authorizerList,lbl('Telefone da pessoa que autorizou os exames',authPhone),
 section('Informações do colaborador'),person.label,simpleLink,lbl('WhatsApp do colaborador',whats),birth.label,lbl('CPF',cpf),lbl('RG',rg),lbl('Cargo atual',job),lbl('Setor atual',sector),admission.label,
 ...changeNodes,
 section('Prestador e endereço de atendimento'),lbl('Prestador *',provider),providerHint,lbl('Endereço de atendimento *',unit),unitAddress,
 section('Data e horário do exame'),day.label,lbl('Hora',hour),hoursNote,lbl('Status do agendamento',scheduleStatus),
 section('Responsável pelo encaminhamento'),lbl('Nome do responsável pelo encaminhamento',referrer),referDate.label,sigBox,
 section('Pré-visualização da guia'),preview,section('Envio por WhatsApp'),msgBox,formError,formStatus,actions);
const history=el('div','uniforms-history');body.append(form,history);U.soJanela(form,'Guia de encaminhamento',formTitle);
function novoExame(){resetForm();formStatus.textContent='';U.openEditor(form,'Novo encaminhamento de exame',resetForm)}

let draft={editingId:null};
function personOptions(){const q=fold(person.search.value),cur=person.select.value;person.select.replaceChildren(new Option('Selecione o colaborador',''));for(const p of data().people)if(p.id===cur||fold(p.name).includes(q))person.select.add(new Option(p.name+(({CANDIDATO:' (candidato)',INATIVO:' (inativo)'})[p.status]||''),p.id));person.select.value=cur}
person.search.addEventListener('input',personOptions);
/* Selecting a person fills what the registry already knows; the exam keeps its own copy, so the registry is never overwritten here. */
function fillPerson(){const p=P.byId(person.select.value);if(!p)return;birth.set(p.birthDate||'');cpf.value=p.cpf?F.cpfMask(p.cpf):'';rg.value=p.rg||'';sector.value=p.sector||'';job.value=p.jobName||'';admission.set(p.admissionDate||'');whats.value=p.whatsapp?PH.mask(p.whatsapp):'';if(!type.value&&p.status==='CANDIDATO')type.value='ADMISSIONAL';
 /* Guia nova sem complementares escolhidos: vem a sugestão do cargo da pessoa (bloco 06). */
 const sug=!draft.editingId&&!compChecked().length&&window.CicluzExamesCargo?.sugestao(p.jobKey);if(sug&&sug.length){complementary.value='SIM';compSet(sug)}
 queueMicrotask(paintType);renderPreview()}
person.select.addEventListener('change',fillPerson);
function fillJobs(){const cur=newJob.value;newJob.replaceChildren(new Option('Sem troca de cargo',''));for(const j of catalog())if(![...newJob.options].some(o=>o.value===j.name))newJob.add(new Option(j.name+(j.cbo?' · CBO '+j.cbo:''),j.name));if(cur&&![...newJob.options].some(o=>o.value===cur))newJob.add(new Option(cur,cur));newJob.value=cur}
newJob.addEventListener('change',()=>{const j=catalog().find(x=>x.name===newJob.value);cbo.value=j?.cbo||'';renderPreview()});
function fillCompanies(){const c=data().companies.find(x=>fold(x.name)===fold(company.value));authorizerList.replaceChildren(...(c?.authorizers||[]).map(a=>new Option(a.phone?PH.mask(a.phone):'',a.name)))}
function companyCnpj(name){return COMPANIES.find(c=>c.name===name)?.cnpj||data().companies.find(x=>x.name===name)?.cnpj||''}
type.addEventListener('change',paintType);newJob.addEventListener('change',paintSectors);company.addEventListener('change',()=>{const d=companyCnpj(company.value);cnpj.value=d?cnpjMask(d):'';fillCompanies();renderPreview()});
authorizer.addEventListener('input',()=>{const c=data().companies.find(x=>fold(x.name)===fold(company.value));const a=c?.authorizers?.find(x=>fold(x.name)===fold(authorizer.value));if(a?.phone)authPhone.value=PH.mask(a.phone)});
function renderUnit(){const u=UNITS[unit.value];unitAddress.replaceChildren();if(!u){unitAddress.append(el('span','profiles-note','Selecione o prestador e o endereço de atendimento.'));hoursNote.textContent='';return}hoursNote.textContent=u.clinic.hours;unitAddress.append(el('b',null,u.clinic.name+' — Unidade '+u.label),el('span',null,u.address+' · '+u.city),mapBtn)}
unit.addEventListener('change',()=>{renderUnit();renderPreview()});

function currentDraft(){const p=P.byId(person.select.value);return {personId:person.select.value,personName:p?.name||'',company:{name:company.value.trim(),cnpj:cnpjDigits(cnpj.value),authorizer:authorizer.value.trim(),authorizerPhone:PH.digits(authPhone.value)},snapshot:{birthDate:birth.iso(),cpf:cpf.value.replace(/\D/g,''),rg:rg.value.trim(),sector:sector.value.trim(),jobName:job.value.trim(),admissionDate:admission.iso()},change:{sector:newSector.value.trim(),jobName:newJob.value,cbo:cbo.value.trim()},whatsapp:PH.digits(whats.value),type:type.value,complementary:complementary.value,complementaryList:complementary.value==='SIM'?compChecked():[],unit:unit.value,date:day.iso(),time:hour.value,scheduleStatus:scheduleStatus.value,referrer:{name:referrer.value.trim(),date:referDate.iso()}}}
const asoLine=()=>{const n=window.CicluzGP?.officialWhatsapp?.();return n?'\n\nApós o exame, envie o ASO para o WhatsApp da Gestão de Pessoas: '+n+'.':''};
function message(e){if(!e.type||!e.unit||!e.date||!timeValid(e.time))return null;const u=UNITS[e.unit];
 /* Demissional: same units, addresses and maps link; the text names the exam and the company. No CPF/RG. */
 if(e.type==='DEMISSIONAL'){const name=e.personName||P.byId(e.personId)?.name||'';return 'Olá'+(name?', '+name:'')+'!\n\nSeu Exame Demissional foi agendado.\n\n'+(e.company?.name?'Empresa: '+e.company.name+'\n':'')+'Clínica: '+u.clinic.name+'\nUnidade: '+u.label+'\nData: '+dateBR(e.date)+'\nHorário: '+e.time+'\nEndereço: '+u.address+' — '+u.city+'\nLocalização (Google Maps): '+mapsUrl(u)+'\n\nPor favor, compareça na data e no horário informados.'+asoLine()}
 return 'Olá! Seu exame ocupacional foi agendado.\n\nTipo de exame: '+nice(e.type)+'\nData: '+dateBR(e.date)+'\nHorário: '+e.time+'\nClínica: '+u.clinic.name+'\nUnidade: '+u.label+'\nEndereço: '+u.address+' — '+u.city+'\nComo chegar (Google Maps): '+mapsUrl(u)+'\n\nPor favor, compareça na data e horário informados.'+asoLine()}
function sendVia(e,ch,p){const m=message(e);if(!m)return;const n=e.whatsapp,pp=p||P.byId(e.personId);if(ch==='email')U.openExternal(G.mailLink(pp?.email||'','Exame ocupacional',m));else if(ch==='sms')U.openExternal(G.smsLink(n&&PH.valid(n)?'55'+n:'',m));else U.openExternal('https://wa.me/'+(n&&PH.valid(n)?'55'+n:'')+'?text='+encodeURIComponent(m));if(e.id&&window.CicluzExamFlow?.markPrepared(e.id))renderHistory()}
function sendWhatsapp(e){const m=message(e);if(!m)return;const n=e.whatsapp;U.openExternal('https://wa.me/'+(n&&PH.valid(n)?'55'+n:'')+'?text='+encodeURIComponent(m));if(e.id&&window.CicluzExamFlow?.markPrepared(e.id))renderHistory()}
function guide(e,signatureUrl){const g=el('article','exams-guide-sheet');const row=(k,v)=>{const d=el('div','exams-guide-row');d.append(el('span',null,k),el('b',null,v||'—'));return d};const p=P.byId(e.personId);const u=UNITS[e.unit];
 const top=el('header','exams-guide-top');top.append(el('b',null,u?.clinic.name||'Prestador não informado'),el('span',null,'Guia de encaminhamento de exames'));g.append(top);
 const block=(t,rows)=>{const s=el('section','exams-guide-block');s.append(el('h4',null,t),...rows);g.append(s)};
 block('Empresa',[row('Empresa',e.company.name),row('CNPJ',e.company.cnpj?cnpjMask(e.company.cnpj):''),row('Autorizado por',e.company.authorizer),row('Telefone',e.company.authorizerPhone?PH.mask(e.company.authorizerPhone):'')]);
 const stamp=el('div','exams-stamp');if(e.company.name||e.company.cnpj){stamp.append(el('b',null,e.company.name||'Empresa não informada'),el('span',null,e.company.cnpj?'CNPJ '+cnpjMask(e.company.cnpj):'CNPJ não informado'))}else stamp.append(el('span',null,'Área do carimbo e número do CNPJ'));stamp.append(el('small',null,'Representação visual para pré-visualização — não é carimbo oficial.'));g.append(stamp);
 block('Colaborador',[row('Nome',e.personName||p?.name),row('Nascimento',dateBR(e.snapshot.birthDate)),row('CPF',e.snapshot.cpf?F.cpfMask(e.snapshot.cpf):''),row('RG',e.snapshot.rg),row('Setor atual',e.snapshot.sector),row('Cargo atual',e.snapshot.jobName),row('Admissão',dateBR(e.snapshot.admissionDate))]);
 if(e.change.sector||e.change.jobName)block('Se trocar de função e setor',[row('Novo setor',e.change.sector),row('Novo cargo',e.change.jobName),row('CBO',e.change.cbo)]);
 block('Exame',[row('Tipo de exame clínico',e.type),row('Exames complementares',e.complementary+(e.complementaryList?.length?': '+e.complementaryList.join(', '):'')),row('Unidade',u?u.label+' — '+u.address+', '+u.city:''),row('Agendado para',e.date?dateBR(e.date)+(e.time?' às '+e.time:''):''),row('Status',e.scheduleStatus)]);
 const sigEl=el('div','exams-guide-sign');if(signatureUrl){const i=el('img');i.src=signatureUrl;i.alt='Assinatura desenhada (demonstração)';sigEl.append(i)}sigEl.append(el('span',null,(e.referrer.name||'Responsável pelo encaminhamento')+(e.referrer.date?' · '+dateBR(e.referrer.date):'')));block('Responsável pelo encaminhamento',[sigEl]);
 const foot=el('footer','exams-guide-foot');foot.append(el('p',null,u?.clinic.hours||''),el('p',null,u?.clinic.payment?'Condições: '+u.clinic.payment:''),el('p',null,[u?.clinic.phone&&'Telefone: '+u.clinic.phone,u?.clinic.mobile&&'Celular: '+u.clinic.mobile,u?.clinic.site&&'Site: '+u.clinic.site].filter(Boolean).join(' · ')));g.append(foot);return g}
function renderPreview(){const e=currentDraft();preview.replaceChildren(guide(e,sigDirty?sig.toDataURL():null));const m=message(e);msgText.textContent=m||'Preencha tipo de exame, unidade, dia e hora (HH:MM) para montar a mensagem.';msgHint.textContent=m?(e.whatsapp&&PH.valid(e.whatsapp)?'Salvar e Enviar por WhatsApp salva o exame e abre o WhatsApp para '+PH.mask(e.whatsapp)+' com a mensagem pronta; o envio é confirmado por você. CPF e RG não são incluídos.':'Sem WhatsApp válido do colaborador: Salvar e Enviar por WhatsApp abre o WhatsApp para você escolher o contato. CPF e RG não são incluídos.'):''}
form.addEventListener('input',renderPreview);form.addEventListener('change',renderPreview);

/* Setores do novo cargo: only the areas where the Ficha de Cargos already lists this cargo; nothing is invented. */
function jobAreas(name){try{const d=JSON.parse(localStorage.getItem('cicluz-job-profiles-v1')||'null');const card=name&&window.CicluzJobCards?.forJobName(name)?.card;const fromCard=card?.unitIds?.length?window.CicluzOrg?.namesOf(card.unitIds,2)||[]:[];return [...new Set([...fromCard,...(d?.roles||[]).filter(r=>name&&fold(r.jobName)===fold(name)).map(r=>r.areaName).filter(Boolean)])].sort((a,b)=>a.localeCompare(b,'pt-BR'))}catch{return []}}
function paintSectors(){const areas=jobAreas(newJob.value);sectorList.replaceChildren(...areas.map(a=>new Option(a,a)));sectorHint.textContent=!newJob.value?'Escolha o novo cargo para ver os setores vinculados a ele.':areas.length?'Setores vinculados a este cargo na Ficha de Cargos: '+areas.join(', ')+'.':'Nenhum setor vinculado a este cargo na Ficha de Cargos. Vincule em Cadastros Geral Colaboradores → DES - Ficha de Cargos ou informe o setor.'}
function paintType(){const show=type.value==='MUDANÇA DE FUNÇÃO'||!!(newJob.value||newSector.value||cbo.value);for(const n of changeNodes)n.hidden=!show;paintSectors()}
/* Empresa pela sessão: the login gives the company name (no CNPJ). An exact match with a registered company fills it; otherwise the choice stays manual. */
const sessionCompany=()=>{try{return JSON.parse(sessionStorage.getItem('cicluz-sync-aba')||'null')?.perfil?.empresa?.nome||''}catch{return ''}};
/* Empresa pela sessão: o login informa o nome (sem CNPJ). Se bater com uma empresa cadastrada, já vem selecionada e o CNPJ é preenchido; caso contrário a escolha é manual
   (hoje há duas empresas, TNP e Lisboa; quando cada uma tiver o seu login, a sessão passa a decidir). Escolher a empresa preenche o CNPJ. */
function applySessionCompany(){const n=sessionCompany(),opt=n&&[...company.options].find(o=>o.value&&fold(o.value)===fold(n));
 company.disabled=false;
 if(opt){company.value=opt.value;company.dispatchEvent(new Event('change'));companyNote.textContent='Empresa preenchida pela sessão ('+opt.value+'). Altere somente se o colaborador for de outra empresa do grupo.'}
 else companyNote.textContent=n?'A empresa da sessão ("'+n+'") não está cadastrada nesta tela: selecione a empresa e o CNPJ será preenchido.':'A sessão não informa a empresa: selecione a empresa e o CNPJ será preenchido.'}
function resetForm(){U.closeEditor(form);draft={editingId:null};formTitle.textContent='Novo encaminhamento';for(const n of [company,cnpj,authorizer,authPhone,cpf,rg,sector,job,whats,newSector,cbo,referrer,hour,person.search])n.value='';person.select.value='';personOptions();birth.set('');admission.set('');day.set('');referDate.set(today());type.value='';complementary.value='';compReset();provider.value='';fillProviders('');scheduleStatus.value='Pendente';fillJobs();newJob.value='';clearSig();fillCompanies();applySessionCompany();renderUnit();formError.textContent='';paintType();renderPreview()}
form.onsubmit=ev=>{ev.preventDefault();formError.textContent='';formStatus.textContent='';const sendNow=sendNext;sendNext='';const e=currentDraft(),errors=[],p=P.byId(e.personId),own=draft.editingId&&data().exams.find(x=>x.id===draft.editingId);
 if(!p)errors.push('Selecione o colaborador.');if(!e.type)errors.push('Selecione o tipo de exame clínico.');if(!e.unit)errors.push('Selecione o prestador e o endereço de atendimento.');
 if(cnpj.value&&!cnpjValid(cnpj.value))errors.push('CNPJ inválido.');if(authPhone.value&&!PH.valid(authPhone.value))errors.push('Telefone de quem autorizou inválido.');if(whats.value&&!PH.valid(whats.value))errors.push('WhatsApp do colaborador inválido.');if(cpf.value&&!F.cpfValid(cpf.value))errors.push('CPF inválido.');
 for(const [f,name] of [[birth,'Data de nascimento'],[admission,'Data de admissão'],[day,'Dia do agendamento'],[referDate,'Data de encaminhamento']])if(f.node.value&&!f.iso())errors.push(name+' inválida (DD/MM/AAAA).');
 if(hour.value&&!timeValid(hour.value))errors.push('Hora inválida (HH:MM).');if(e.scheduleStatus==='Agendado'&&(!e.date||!timeValid(e.time)))errors.push('Para marcar como Agendado, informe dia e hora.');
 if(p&&e.type==='ADMISSIONAL'){if(p.demo||p.status!=='CANDIDATO')errors.push('Exame ADMISSIONAL é para candidatos em admissão; use outro tipo para colaboradores já cadastrados.');else if(p.simple?.status!=='ok')errors.push('O Cadastro Simples de '+p.name+' ainda não está OK.');else if(!P.examReady(p))errors.push('O Cadastro Simples de '+p.name+' ainda não está OK.');else if(P.isApto(p)&&!(own&&own.result==='APTO'))errors.push(p.name+' já possui exame admissional APTO.')}
 if(errors.length){formError.textContent=errors.join(' ');return}
 if(!own&&e.scheduleStatus==='Pendente'&&e.date&&timeValid(e.time))e.scheduleStatus='Agendado';
 /* Bloco 05a: o exame grava no servidor (o id e a versão vêm de lá); a lista de empresas e autorizadores continua neste aparelho. */
 const exam={...(own||{}),...e,result:own?.result||'Aguardando resultado'};const botoes=[...form.querySelectorAll('button')];botoes.forEach(b=>b.disabled=true);formStatus.textContent='Gravando no servidor…';
 P.salvarExame(exam).then(r=>{botoes.forEach(b=>b.disabled=false);formStatus.textContent='';if(r.erro){formError.textContent=r.erro;return}
  guardarEmpresa(e.company);P.anotar(e.personId,(own?'Exame '+nice(e.type).toLowerCase()+' atualizado':'Exame '+nice(e.type).toLowerCase()+' encaminhado')+' · '+(UNITS[e.unit]?.label||'')+(e.date?' · '+dateBR(e.date)+(e.time?' '+e.time:''):'')+' · '+e.scheduleStatus+'.');
  if(sigDirty)signatures.set(r.id,sig.toDataURL());const salvo=data().exams.find(x=>x.id===r.id)||{...exam,id:r.id};
  let msg=(own?'Exame atualizado':'Exame registrado')+': '+typeLabel(e.type)+' · '+p.name+' · '+e.scheduleStatus+'. Registre o resultado no histórico quando recebido.';
  if(sendNow){if(message(salvo)){const nome={email:'E-mail',whatsapp:'WhatsApp',sms:'SMS'}[sendNow];sendVia(salvo,sendNow,p);msg+=' '+nome+' aberto com a mensagem: confirme o envio no aplicativo (abrir o aplicativo não garante que foi entregue).'}else msg+=' A mensagem não foi preparada: informe unidade, dia e hora para enviar.'}
  resetForm();renderHistory();formStatus.textContent=msg})};
function guardarEmpresa(c){if(!c.name)return;P.transact(d=>{let x=d.companies.find(y=>fold(y.name)===fold(c.name));if(!x){x={name:c.name,cnpj:'',authorizers:[]};d.companies.push(x)}if(c.cnpj)x.cnpj=c.cnpj;if(c.authorizer&&!x.authorizers.some(a=>fold(a.name)===fold(c.authorizer)))x.authorizers.push({name:c.authorizer,phone:c.authorizerPhone})})}
function editExam(x){draft={editingId:x.id};formTitle.textContent='Editar encaminhamento de '+x.personName;if(x.company.name&&![...company.options].some(o=>o.value===x.company.name))company.add(new Option(x.company.name+' (registro anterior)',x.company.name));company.value=x.company.name;cnpj.value=x.company.cnpj?cnpjMask(x.company.cnpj):'';authorizer.value=x.company.authorizer;authPhone.value=x.company.authorizerPhone?PH.mask(x.company.authorizerPhone):'';person.search.value='';person.select.value=x.personId;personOptions();
 birth.set(x.snapshot.birthDate);cpf.value=x.snapshot.cpf?F.cpfMask(x.snapshot.cpf):'';rg.value=x.snapshot.rg;sector.value=x.snapshot.sector;job.value=x.snapshot.jobName;admission.set(x.snapshot.admissionDate);whats.value=x.whatsapp?PH.mask(x.whatsapp):'';newSector.value=x.change.sector;fillJobs();if(x.change.jobName&&![...newJob.options].some(o=>o.value===x.change.jobName))newJob.add(new Option(x.change.jobName,x.change.jobName));newJob.value=x.change.jobName;cbo.value=x.change.cbo;
 if(x.type&&![...type.options].some(o=>o.value===x.type))type.add(new Option(typeLabel(x.type)+' (registro anterior)',x.type));type.value=x.type;queueMicrotask(paintType);complementary.value=x.complementary;compSet(x.complementaryList||[]);fillProviders(x.unit);day.set(x.date);hour.value=x.time;scheduleStatus.value=x.scheduleStatus;referrer.value=x.referrer.name;referDate.set(x.referrer.date);clearSig();const s=signatures.get(x.id);if(s){const img=new Image();img.onload=()=>{sig.getContext('2d').drawImage(img,0,0);sigDirty=true;renderPreview()};img.src=s}
 formError.textContent='';formStatus.textContent='Editando o encaminhamento. O resultado é registrado pelo botão Registrar Resultado no histórico.';renderPreview();U.openEditor(form,formTitle.textContent,resetForm)}

/* ---------- Resultado ---------- */
function registerResult(x){dialog('Registrar resultado — '+x.personName,f=>{const st=f('Status do agendamento',el('select'));SCHEDULE.forEach(s=>st.add(new Option(s,s)));st.value=x.scheduleStatus;const rs=f('Resultado do exame',el('select'));RESULTS.forEach(s=>rs.add(new Option(s,s)));rs.value=x.result;
 const note=el('p','profiles-note','Informe o resultado conforme o documento ou a informação oficial recebida. A aptidão nunca é determinada pelo sistema.');st.closest('form').append(note);return {st,rs}},({st,rs})=>{
 if(rs.value!=='Aguardando resultado'&&st.value!=='Realizado')return 'Para registrar APTO ou NÃO APTO, o status do agendamento deve ser Realizado.';
 const person=P.byId(x.personId);if(x.type==='ADMISSIONAL'&&x.result==='APTO'&&rs.value!=='APTO'&&(person?.trial||person?.complete?.token||person?.status==='ATIVO'))return 'Este APTO já liberou as próximas etapas de '+x.personName+'; não é possível alterá-lo nesta demonstração.';
 const atual=data().exams.find(y=>y.id===x.id)||x,changed=atual.result!==rs.value||atual.scheduleStatus!==st.value;
 return P.salvarExame({...atual,scheduleStatus:st.value,result:rs.value}).then(r=>{if(r.erro)return r.erro;const pp=P.byId(x.personId);
  if(changed)P.anotar(x.personId,'Resultado do exame '+nice(x.type).toLowerCase()+': '+rs.value+' ('+st.value+').'+(x.type==='ADMISSIONAL'&&rs.value==='APTO'?(P.isFlow2(pp)?' Período de Teste liberado.':' Cadastro Completo liberado.'):x.type==='ADMISSIONAL'&&rs.value==='NÃO APTO'?' Fluxo de admissão não avança automaticamente.':''));
  formStatus.textContent='Resultado registrado: '+x.personName+' · '+rs.value+'.'+(x.type==='ADMISSIONAL'&&rs.value==='APTO'?(P.isFlow2(pp)?' Use Dar Continuidade para seguir ao Período de Teste.':' Use Gerar Link para liberar o Cadastro Completo.'):x.type==='DEMISSIONAL'&&P.inDismissal(pp)?' O desligamento não é concluído automaticamente: conclua em DES - Demissão / Desligamento quando o DP decidir.':'');return null})},'Registrar Resultado',renderHistory)}
function linkDialog(personId){const link=P.generateLink(personId);if(!link)return;renderHistory();const p=P.byId(personId);dialog('Link do Cadastro Completo — '+p.name,(f,form)=>{const input=f('Link individual (demonstração)',el('input'));input.readOnly=true;input.value=link;const status=el('p','profiles-note');status.setAttribute('role','status');
 form.append(el('p','profiles-note','Este link abre o Cadastro Completo vinculado a '+p.name+' somente neste navegador. Sem servidor, ele não funciona em outro dispositivo e nenhum dado é recebido remotamente. Não contém CPF, RG ou outros dados pessoais.'),status);
 const tools=el('div','people-banner-tools');const G=window.CicluzGP,first=(p.name||'').split(' ')[0],official=G?.officialWhatsapp?.(),text='Olá, '+first+'! Segue o link individual para você preencher o seu Cadastro Completo: '+link+(official?'\n\nDúvidas? Fale com a Gestão de Pessoas pelo WhatsApp '+official+'.':''),opened=(how)=>{status.textContent=how+' aberto com a mensagem e o link. Abrir o aplicativo não garante que a mensagem foi enviada: confirme o envio nele.'};
 const RB=G.roundButton,ICO={link:'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1',wa:CHAT,mail:'M3 6h18v12H3zM3 7l9 6 9-6',sms:'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',open:'M14 4h6v6M20 4l-9 9M10 6H5v13h13v-5'};
 tools.className='share-actions';
 tools.append(RB('Copiar Link',ICO.link,async()=>{status.textContent=await P.copyLink(personId)?'Link copiado.':'Não foi possível copiar; selecione o texto do campo.'}),
  RB('Enviar por WhatsApp',ICO.wa,()=>{if(!p.whatsapp)status.textContent='Sem WhatsApp cadastrado: a conversa abre sem destinatário.';G?.openWhatsApp(p.whatsapp,text);opened('WhatsApp')}),
  RB('Enviar por e-mail',ICO.mail,()=>{if(!p.email){status.textContent='Sem e-mail cadastrado: o aplicativo de e-mail abre sem destinatário.'}G?.openLink(G.mailLink(p.email,'Cadastro Completo — '+(p.name||''),text));opened('Aplicativo de e-mail')}),
  RB('Enviar por SMS',ICO.sms,()=>{if(!p.whatsapp)status.textContent='Sem telefone cadastrado: o SMS abre sem destinatário.';G?.openLink(G.smsLink(p.whatsapp,text));opened('Aplicativo de SMS')}),
  RB('Abrir Cadastro Completo',ICO.open,()=>{form.closest('dialog').close();P.openComplete(personId)}));form.append(tools)})}
window.CicluzExams={linkDialog,complementares:compOptions};

/* ---------- Histórico ---------- */
const hStatus=el('p','profiles-note');hStatus.setAttribute('role','status');const hTable=el('div','uniforms-table-wrap');const pintarQuadro=U.quadroHistorico(history,'Lançamento de Exame Ocupacional','Novo encaminhamento de exame ocupacional',()=>novoExame(),[hStatus,hTable]);
function renderHistory(){P.load();hTable.replaceChildren();
 /* Bloco 02: sem a permissão de saúde o servidor não manda exame nenhum; a tela diz por quê em vez de mostrar a lista vazia. */
 if(!P.podeVerSaude()){hTable.append(el('p','people-alert','Seu acesso não inclui dado de saúde (exames e ASO). Peça a quem cuida das permissões para ligar \"Dado de saúde\" na sua conta, em Configurações › Usuários › Pessoas com Acesso.'));hStatus.textContent='';pintarQuadro(0);return}const all=data().exams;const list=[...all].sort((a,b)=>String(b.date||b.createdAt).localeCompare(String(a.date||a.createdAt)));
 hStatus.textContent=all.length?all.length+' exame(s), do agendamento mais recente ao mais antigo.':'Nenhum exame registrado.';pintarQuadro(all.length);if(!list.length)return;
 const table=el('table','uniforms-table'),hr=el('tr');for(const h of ['Agendado para','Colaborador','Tipo','Unidade','Status','Resultado','Ações'])hr.append(el('th',null,h));const thead=el('thead');thead.append(hr);const tbody=el('tbody');
 for(const x of list){const tr=el('tr');if(x.scheduleStatus==='Cancelado')tr.classList.add('is-cancelled');const pill=(t,c)=>{const td=el('td');td.append(el('span','pill '+c,t));return td};
  tr.append(el('td',null,x.date?dateBR(x.date)+(x.time?' '+x.time:''):'—'),el('td',null,x.personName),el('td',null,typeLabel(x.type)),el('td',null,UNITS[x.unit]?.label||'—'),pill(...(window.CicluzExamFlow?window.CicluzExamFlow.statusOf(x):[x.scheduleStatus,SCHEDULE_PILL[x.scheduleStatus]])),pill(x.result,RESULT_PILL[x.result]));
  const a=el('td','uniforms-row-actions'),p=P.byId(x.personId);a.append(iconButton('Visualizar detalhes',ICON.eye,()=>showDetails(x)),iconButton('Registrar Resultado',ICON.ok,()=>registerResult(x),'is-accent'),iconButton('Editar exame',ICON.edit,()=>editExam(x),'is-accent'));
  if(message(x))a.append(iconButton('Enviar Agendamento por WhatsApp',CHAT,()=>sendWhatsapp(x)));
  if(window.CicluzExamFlow&&x.scheduleStatus!=='Cancelado'){if(!x.aso||!x.aso.checkedAt)a.append(iconButton(x.aso?'Atualizar recebimento do ASO':'Receber ASO',ASO_ICON,()=>window.CicluzExamFlow.openAso(x,renderHistory),'is-accent'));if(x.aso&&!x.aso.checkedAt)a.append(iconButton('Conferir ASO',ICON.ok,()=>window.CicluzExamFlow.conferAso(x,renderHistory),'is-accent'));if(x.aso?.file)a.append(iconButton('Ver arquivo do ASO',ICON.eye,()=>window.CicluzGP?.viewFile('ASO — '+x.personName,x.aso.file)))}
  /* APTO hands the candidate to the Período de Teste; the Cadastro Completo link only after the DP approves that period. */
  if(x.type==='ADMISSIONAL'&&x.result==='APTO'&&p&&p.status==='CANDIDATO'){if(P.trialReady(p)&&!p.trial?.decision)a.append(iconButton('Dar Continuidade — Período de Teste',ICON.ok,()=>window.showTrial?.({personId:p.id}),'is-accent'));if(P.completeReady(p))a.append(iconButton(p.complete?.token?'Ver link do Cadastro Completo':'Gerar Link de Cadastro Completo',ICON.link,()=>linkDialog(p.id),'is-accent'))}
  /* O resultado nunca conclui o desligamento: o DP conclui em DES - Demissão / Desligamento (bloco 05c); daqui só se abre aquela tela. */
  if(x.type==='DEMISSIONAL'&&P.inDismissal(p)&&P.dismissalExams(p)[0]?.id===x.id)a.append(iconButton('Abrir desligamento de '+p.name,ICON.power,()=>window.showDismissal?.({personId:p.id}),'is-accent'));
  a.append(iconButton('Excluir exame',ICON.trash,()=>deleteExam(x),'is-danger'));tr.append(a);tbody.append(tr)}table.append(thead,tbody);hTable.append(table)}
function deleteExam(x){const p=P.byId(x.personId);if(x.type==='ADMISSIONAL'&&x.result==='APTO'&&(p?.trial||p?.complete?.token||p?.status==='ATIVO')){dialog('Exclusão não permitida',(f,form)=>form.append(el('p','uniforms-confirm-text','Este exame APTO já liberou as próximas etapas de '+x.personName+'. Para preservar o histórico da admissão, ele não pode ser excluído.')));return}
 confirmDialog('Excluir exame?','O exame '+x.type+' de '+x.personName+(x.date?' ('+dateBR(x.date)+')':'')+' será removido do histórico. Esta ação não pode ser desfeita.','Confirmar exclusão',()=>P.excluirExame(data().exams.find(y=>y.id===x.id)||x).then(e=>e||(P.anotar(x.personId,'Exame '+nice(x.type).toLowerCase()+' excluído do histórico.'),signatures.delete(x.id),formStatus.textContent='Exame excluído.',null)),()=>{if(draft.editingId===x.id)resetForm();renderHistory()})}
function showDetails(x){dialog('Guia — '+x.personName,(f,form)=>{form.append(guide(x,signatures.get(x.id)||null));const m=message(x);if(m)form.append(el('pre','exams-message-text',m))})}

function showExams(opts={}){document.querySelectorAll('.view').forEach(v=>v.classList.remove('show'));view.classList.add('show');document.getElementById('crumb').textContent=PATH;const t=document.getElementById('title');if(t)t.textContent='Exame Admissional';P.load();resetForm();formStatus.textContent='';if(opts.personId){person.select.value='';personOptions();person.select.value=opts.personId;fillPerson()}if(opts.type)type.value=opts.type;queueMicrotask(paintType);
 /* Demissional opened from the dismissal: company and CNPJ come from the collaborator's latest exam, when one exists. */
 if(opts.type==='DEMISSIONAL'&&opts.personId){const last=data().exams.filter(x=>x.personId===opts.personId&&x.company?.name).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)))[0];if(last){if(![...company.options].some(o=>o.value===last.company.name))company.add(new Option(last.company.name+' (registro anterior)',last.company.name));company.value=last.company.name;const d=companyCnpj(last.company.name)||last.company.cnpj;cnpj.value=d?cnpjMask(d):'';fillCompanies();authorizer.value=last.company.authorizer||'';authPhone.value=last.company.authorizerPhone?PH.mask(last.company.authorizerPhone):''}renderUnit();
  const p=P.byId(opts.personId);if(P.inDismissal(p))formStatus.textContent='Desligamento em andamento de '+p.name+': dados do colaborador preenchidos'+(last?', empresa do último exame':'')+'. Informe unidade, dia e hora e salve o agendamento.'}
 renderPreview();renderHistory();window.CicluzExamesCargo?.mostrar();normalizeHeaderActions(view);if(opts.personId||opts.type)U.openEditor(form,'Novo encaminhamento de exame',resetForm)}
window.showExams=showExams;
/* Bloco 05a: a cada leitura do servidor (gravação daqui ou de outro aparelho) o histórico se refaz. */
window.addEventListener('cicluz-pessoas-atualizadas',()=>{if(view.classList.contains('show'))renderHistory()});
})();
