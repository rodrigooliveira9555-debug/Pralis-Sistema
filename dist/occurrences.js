/* Ocorrências. Desde o bloco 08a (08/12/2026) os registros moram no servidor (/api/dp/ocorrencias, via dist/dp/ocorrencias-api.js);
   dados médicos vão cifrados e só para quem vê saúde. Anexos ficam só na memória desta página e o áudio só neste aparelho (até o R2). */
(()=>{
'use strict';
const D=window.CicluzUniformData,U=window.CicluzUniformUI,DB=window.CicluzDateBR,R=window.CicluzOccurrenceReader;if(!D||!U||!DB||!R)return;
const {el,button,iconButton,svg,ICON,fold,newId,dateBR,today,enumField,dialog,confirmDialog}=U;
const API=()=>window.CicluzOcorrenciasApi,RG=()=>window.CicluzOcorrenciasRegras,ACCENT='var(--section-accent,#ef4444)',PATH=menuCrumb(2,'Lançamentos Colaboradores','DES - Ocorrências'),MAX=10*1024*1024;
const ACCEPT=['image/jpeg','image/png','application/pdf'],DOC_ICON=telaIcone.ocorrencias,SCAN='M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 12h10';
const TYPES=[
 ['DECLARAÇÃO',{medical:true,hint:'Priorize data, documento, clínica e identificação do profissional, quando aplicável.'}],
 ['FALTA INJUSTIFICADA',{days:true,hint:'Registre dias, motivo declarado, comunicação e status. Documento médico não é exigido.'}],
 ['FALTA JUSTIFICADA',{days:true,medical:true,hint:'Anexe o documento comprobatório e informe motivo, dias e dados médicos quando houver.'}],
 ['ADVERTÊNCIA',{hint:'Registre a ocorrência, o motivo, a comunicação e anexe a documentação.'}],
 ['SUSPENSÃO',{days:true,period:true,hint:'A quantidade de dias e o período correspondente ficam em destaque.'}],
 ['JUSTA CAUSA',{hint:'Registre o motivo e anexe os documentos relacionados.'}],
 /* Grupo E, registros sem punição (bloco 08d): o motivo (maternidade, luto, INSS…) é a categoria do tipo. */
 ['FÉRIAS',{days:true,hint:'Registre o primeiro dia e a quantidade de dias de férias.'}],
 ['AFASTAMENTO',{days:true,medical:true,hint:'Registre o primeiro dia, os dias de afastamento e, quando houver, os dados médicos e o documento.'}],
 ['RETORNO DE AFASTAMENTO',{hint:'Registre o dia da volta ao trabalho; o exame de retorno é lançado em DES - Exames Ocupacionais.'}],
 ['LICENÇA',{days:true,hint:'Escolha a categoria da licença (maternidade, paternidade…), o primeiro dia e a quantidade de dias.'}],
 ['FALTA LEGAL',{days:true,hint:'Ausência prevista em lei (CLT art. 473): escolha o motivo na categoria e anexe o comprovante.'}],
 ['RECONHECIMENTO',{hint:'Registre o reconhecimento e o motivo.'}]];
const typeConfig=t=>(TYPES.find(x=>x[0]===t)||[,{}])[1];
/* Rótulos e cores da tela; a regra (situações por tipo, fluxo, dias) vem de dist/dp/ocorrencias-regras.js. */
const FLOW=window.CicluzMatrix?.FLOW||[],isDisc=t=>!!window.CicluzMatrix?.isDisciplinary(t),isCancelled=s=>/^Cancelad/.test(s||'');
const STATUSES=[['Pendente','p-yellow'],['Em análise','p-yellow'],['Justificada','p-green'],['Não justificada','p-red'],['Concluída','p-green'],['Cancelada','p-red']];
const MEDICAL=[['clinic','Clínica / Posto / Hospital'],['cid','CID Nº'],['doctor','Nome Médico'],['crm','CRM']];

/* Servidor (bloco 08a): ao abrir, o que ainda estiver neste navegador (cicluz-ocorrencias-v1) vai ao servidor uma vez (só o
   administrador consegue) e a lista vem do servidor. As outras telas (ficha, avaliações, matriz) leem a mesma lista. */
let data={records:[],podeEditar:false,podeVerSaude:false,podeFormalizar:false},loadError=false,carregado=false,lendo=null,aviso={ok:'',erro:''};
const conta=(n,um,varios)=>n+' '+(n===1?um:varios);
function aplicar(estado){data=estado;loadError=false;carregado=true;window.dispatchEvent(new CustomEvent('cicluz-ocorrencias-atualizadas'))}
function carregar(){if(lendo)return lendo;if(!API()||!RG()){loadError=true;aviso.erro='A tela não carregou por completo. Recarregue a página.';return Promise.resolve()}
 /* O catálogo (DES - Tipos de Ocorrência, bloco 08c) é lido junto: tipos, categorias, níveis e a escada. */
 lendo=(async()=>{const catalogo=window.CicluzOccurrenceCatalog?.carregar();const t=await API().transferirDoAparelho();if(t?.estado){aplicar(t.estado);aviso.ok='Ocorrências que estavam neste navegador foram transferidas ao servidor: '+t.recebidos+'.'+(t.jaExistiam?' '+conta(t.jaExistiam,'já estava lá.','já estavam lá.'):'')}else if(t?.erro)aviso.erro=t.erro;
  /* O que não entrou fica guardado neste navegador (cópia de segurança), nunca some em silêncio. */
  if(t?.fora)aviso.erro=conta(t.fora,'ocorrência do navegador não entrou no servidor','ocorrências do navegador não entraram no servidor')+' (pessoa fora do cadastro ou dados incompletos). Ficaram guardadas neste navegador como cópia de segurança: lance de novo pela tela, se precisar.';
  const r=await API().ler();if(r.estado)aplicar(r.estado);else{loadError=!carregado;aviso.erro=r.erro+(r.status===403?'':' Recarregue a página antes de alterar.')}
  const rc=await catalogo;if(rc?.erro&&!aviso.erro)aviso.erro='Tipos de ocorrência: '+rc.erro})().finally(()=>{lendo=null;if(!carregado)window.dispatchEvent(new CustomEvent('cicluz-ocorrencias-falhou'));if(view.classList.contains('show')){paintLoad();renderHistory();if(!saving)save.disabled=loadError||!data.podeEditar;paintCatalog()}});return lendo}
function load(){if(!carregado&&!lendo)carregar();return lendo||Promise.resolve()}
/* Conflito de versão: relê a lista do servidor (fechar e abrir de novo passa a trazer a versão atual). */
function recarregar(){carregado=false;return carregar()}
/* Anexos: só na memória desta página (perdidos ao atualizar), até o armazenamento de arquivos. */
const sensitive=new Map();

/* Gestão de Pessoas registry when present; demo list only as a fallback. */
/* Quem recebe: ativo, inativo e o candidato em período de teste (Marco, 08/12/2026; regra em dist/dp/ocorrencias-regras.js). */
const recebe=p=>RG().recebeOcorrencia({situacao:String(p.status||'').toLowerCase(),periodo:p.trial?{cancelado:p.trial.status==='Cancelado',decisao:p.trial.decision||null}:null});
function collaborators(){return window.CicluzPeople?.selectable(recebe)||D.demoCollaborators}
const collaboratorById=id=>collaborators().find(c=>c.id===id);
const addDays=(iso,n)=>{const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const periodText=(iso,days)=>iso&&days?dateBR(iso)+' a '+dateBR(addDays(iso,days-1))+' ('+days+' dia'+(days>1?'s':'')+')':'';
const sizeText=n=>n<1024*1024?Math.max(1,Math.round(n/1024))+' KB':(n/1024/1024).toFixed(1).replace('.',',')+' MB';

const view=el('section','view');view.id='occurrences-view';view.style.setProperty('--menu-accent',ACCENT);
const panel=el('div','panel form-demo uniforms-panel');panel.style.setProperty('--panel-color',ACCENT);panel.style.setProperty('--panel-text','var(--section-text,#9c1c1c)');
const head=el('div','head'),badge=el('span','origin-icon');badge.innerHTML=svg(DOC_ICON);const heading=el('div');heading.append(el('h2',null,'DES - Ocorrências'),el('p',null,PATH));head.append(heading);
const body=el('div','content uniforms-content');panel.append(head,body);view.append(panel);document.querySelector('main').append(view);
addShortcuts(view.id,()=>menuBack(2,'Lançamentos Colaboradores')());
const addButton=button('',()=>novaOcorrencia(),'shortcut-circle');addButton.title='Nova ocorrência';addButton.setAttribute('aria-label','Nova ocorrência');addButton.innerHTML=svg(ICON.plus);head.querySelector('.shortcut-actions').append(addButton);
/* Dois avisos fixos: erro (alert) e informação (status); cada um some quando vazio e é mostrado uma vez. */
const loadNote=el('p','profiles-error');loadNote.setAttribute('role','alert');loadNote.hidden=true;
const okNote=el('p','profiles-note');okNote.setAttribute('role','status');okNote.hidden=true;
/* Painel do alto (10/12/2026, pedido do Marco): resumo do mês por nível, atestados pendentes, reincidência e histórico da pessoa, em
   React (servidor/telas-site/src/telas/ocorrencias-painel); só lê esta lista e o catálogo. */
const painel=el('div','dp-painel');
body.append(el('div','form-note','As ocorrências ficam no servidor. Dados médicos (clínica, CID, médico e CRM) ficam protegidos: só quem tem “Dado de saúde” vê. Anexos ficam só nesta página e o áudio só neste aparelho. Nenhuma penalidade, desconto ou desligamento é aplicado automaticamente.'),loadNote,okNote,painel);
function paintLoad(){const erro=aviso.erro||(loadError?'Não foi possível ler as ocorrências do servidor. Recarregue a página.':'');loadNote.textContent=erro;loadNote.hidden=!erro;okNote.textContent=aviso.ok;okNote.hidden=!aviso.ok;if(!loadError&&!lendo)aviso={ok:'',erro:''};addButton.hidden=!data.podeEditar}

/* ---------- Formulário ---------- */
const form=el('form','form-fields uniforms-form');form.noValidate=true;
const formTitle=el('h3','uniforms-wide uniforms-heading','Nova ocorrência');
const lbl=(name,node,cls)=>{const l=el('label',cls,name);node.setAttribute('aria-label',name.replace(/\s*\*$/,''));l.append(node);return l};
const collab=enumField('Colaborador *','Buscar colaborador');
const type=el('select');type.add(new Option('Selecione',''));const typeLabel=lbl('Tipo de ocorrência *',type);
const dateIn=DB.field('Data da ocorrência *');
const days=el('input');days.type='number';days.min='1';days.step='1';days.inputMode='numeric';days.placeholder='Ex.: 3';days.addEventListener('keydown',e=>{if(['e','E','+','-','.',','].includes(e.key))e.preventDefault()});const daysLabel=lbl('Quantidade de dias',days);
const status=el('select');STATUSES.forEach(([s])=>status.add(new Option(s,s)));const statusLabel=lbl('Status da ocorrência *',status);
/* Sim/Não obrigatório, sem resposta pronta: lista de escolha do padrão (42 px), como os outros campos da janela. Antes eram dois botões de rádio, que dentro da janela ficavam espremidos. */
const comm=el('select');for(const [v,t] of [['','Selecione'],['SIM','Sim'],['NÃO','Não']])comm.add(new Option(t,v));const commBox=lbl('Foi comunicado? *',comm);
/* Aviso de ausência da falta (bloco 09a): hora, canal, entrada prevista, prazo e exceção grave (dist/dp/ocorrencias-aviso.js). */
const AV=()=>window.CicluzOcorrenciasAvisoTela,avisoUI=AV()?.criar({id:()=>draft.editingId||'',tipo:()=>type.value,comunicado:()=>comm.value,data:()=>dateIn.iso(),pessoa:()=>collab.select.value,button,aoMudar:()=>paintSummary()}),ATT=()=>window.CicluzOcorrenciasAtestadoTela,atestadoUI=ATT()?.criar({id:()=>draft.editingId||'',tipo:()=>type.value,data:()=>dateIn.iso(),pessoa:()=>collab.select.value,button,aoMudar:()=>paintSummary()});
const period=el('div','uniforms-wide occurrences-period');period.setAttribute('aria-live','polite');
const hint=el('p','uniforms-wide profiles-note');
const reason=el('textarea');reason.rows=4;reason.maxLength=1000;const reasonLabel=lbl('Motivo declarado pelo colaborador',reason,'uniforms-wide');
const note=el('textarea');note.rows=3;note.maxLength=1000;note.dataset.textoLivre='1';const noteLabel=lbl('Observação',note,'uniforms-wide');
/* Resumo antes de salvar: o DP confere tudo sem sair da tela. */
const summaryBox=el('section','uniforms-wide profiles-section occurrences-summary');summaryBox.setAttribute('aria-live','polite');
/* Attachments */
const attachBox=el('div','uniforms-wide occurrences-attachments');
const pick=el('input');pick.type='file';pick.accept='.jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf';pick.multiple=true;pick.hidden=true;
const camera=el('input');camera.type='file';camera.accept='image/*';camera.setAttribute('capture','environment');camera.hidden=true;
const replace=el('input');replace.type='file';replace.accept=pick.accept;replace.hidden=true;let replacing=null;
const attachTools=el('div','occurrences-tools');const OTL=window.CicluzOccTools,pickBtn=window.CicluzGP.roundButton('Selecionar arquivo',OTL.ICON.clip,()=>pick.click());const camBtn=window.CicluzGP.roundButton('Usar câmera',OTL.ICON.camera,()=>OTL.camera(f=>addFiles([f]),()=>camera.click()));attachTools.append(pickBtn,camBtn);
const attachList=el('div','occurrences-files');const attachMsg=el('p','profiles-note');attachMsg.setAttribute('role','status');
attachBox.append(el('span','uniforms-enum-label','Foto ou documento da ocorrência'),attachTools,el('p','profiles-note','JPG, JPEG, PNG ou PDF, até 10 MB cada. Os arquivos não são enviados a servidores.'),attachList,attachMsg,pick,camera,replace);
/* Medical document data */
/* The four document fields sit right below the attachment area, in the form's own grid. */
const med={},medLabels=[];
for(const [k,name] of MEDICAL){const node=el('input');node.type='text';node.maxLength=k==='cid'?10:k==='crm'?20:160;node.placeholder=k==='cid'?'Somente se constar no documento':k==='crm'?'Ex.: 12345-MG':'';if(k==='crm')node.addEventListener('input',()=>{node.value=node.value.toUpperCase()});
 /* A value typed by the user is never replaced by a later reading without an explicit choice. */
 node.addEventListener('input',()=>{node.dataset.manual='1';delete node.dataset.read;paintMedNote()});med[k]=node;medLabels.push(lbl(name,node))}
const medNote=el('p','uniforms-wide profiles-note');medNote.setAttribute('role','status');
function paintMedNote(){if(!data.podeVerSaude){medNote.textContent='Clínica, CID, médico e CRM são dado de saúde: só quem edita pessoas e tem “Dado de saúde” liberado na conta vê e preenche. O que já estiver gravado é mantido.';return}const read=MEDICAL.filter(([k])=>med[k].dataset.read).map(m=>m[1]);medNote.textContent=read.length?'Preenchido pela leitura do documento: '+read.join(', ')+'. Confira e corrija antes de salvar.':'Clínica, CID, médico e CRM: preenchimento manual ou pela leitura do documento anexado. CID não é exigido quando não constar no documento.'}
paintMedNote();
/* Free text and document codes keep exactly what was typed: stop the platform's name capitalization on blur. */
for(const n of [reason,med.cid,med.crm])n.addEventListener('focusout',e=>e.stopPropagation());
const formError=el('p','uniforms-wide profiles-error');formError.setAttribute('role','alert');const formStatus=el('p','uniforms-wide profiles-note');formStatus.setAttribute('role','status');
const actions=el('div','uniforms-wide actions');const save=el('button','btn','Salvar Ocorrência');save.type='submit';actions.append(button('Cancelar',()=>{if(!dirty){resetForm();formStatus.textContent='Nada a descartar.';return}confirmDialog('Descartar alterações?','As alterações não salvas deste formulário serão descartadas. Ocorrências já salvas não são alteradas nem excluídas.','Descartar alterações',()=>{resetForm();formStatus.textContent='Alterações descartadas. Nenhuma ocorrência salva foi alterada.';return null},()=>{})},'btn ghost'),save); /* Cancelar · Salvar por extenso, à direita */
/* Catalog (DES - Tipos de Ocorrência): category of the type, its model, and the suspension conferência. */
const CAT=()=>window.CicluzOccurrenceCatalog;
function paintTypes(keepVal){const cur=keepVal===undefined?type.value:keepVal,C=CAT();type.replaceChildren(new Option('Selecione',''));for(const [t] of TYPES){const all=C?C.catsOf(t,true):[];if(!all.length||all.some(x=>x.active))type.add(new Option(t,t))}if(cur&&![...type.options].some(o=>o.value===cur))type.add(new Option(cur+' (sem cadastro ativo)',cur));type.value=[...type.options].some(o=>o.value===cur)?cur:''}
const catSel=el('select'),catLabel=lbl('Categoria do tipo (modelo e regras)',catSel),catNote=el('p','uniforms-wide profiles-note'),modelBox=el('div','uniforms-wide occurrences-model'),ruleBox=el('div','uniforms-wide people-alerts occurrences-rules');ruleBox.setAttribute('aria-live','polite');
const dayTools=el('div','uniforms-wide occurrences-day-tools'),dayMinus=iconButton('Diminuir quantidade de dias','M5 12h14',()=>stepDays(-1)),dayPlus=iconButton('Aumentar quantidade de dias',ICON.plus,()=>stepDays(1)),dayChips=el('div','occurrences-day-chips');dayTools.append(dayMinus,dayPlus,dayChips);
function stepDays(d){const n=Math.max(1,(parseInt(days.value,10)||0)+d);days.value=String(n);days.dispatchEvent(new Event('input',{bubbles:true}));paintDays()}
/* Atalhos de dias da suspensão: a faixa do passo sugerido pela escada (o valor continua editável). */
function paintDays(){dayMinus.disabled=(parseInt(days.value,10)||0)<=1;dayChips.replaceChildren();if(type.value!=='SUSPENSÃO')return;const p=sugestao?.passo,allowed=[];if(p&&p.diasMin!==null)for(let n=p.diasMin;n<=p.diasMax;n++)allowed.push(n);for(const n of allowed){const b=button(n+(n>1?' dias':' dia'),()=>{days.value=String(n);days.dispatchEvent(new Event('input',{bubbles:true}));paintDays()},'btn secondary'+(String(n)===days.value?' is-selected':''));b.setAttribute('aria-pressed',String(String(n)===days.value));dayChips.append(b)}}
function paintCatalog(){const cfg=typeConfig(type.value),C=CAT();
 {const cur=status.dataset.want||status.value,list=isDisc(type.value)&&FLOW.length?FLOW:STATUSES;status.replaceChildren();for(const [s] of list)status.add(new Option(s,s));if(status.dataset.want&&![...status.options].some(o=>o.value===cur))status.add(new Option(cur,cur));status.value=[...status.options].some(o=>o.value===cur)?cur:(isDisc(type.value)&&FLOW.length?'Registrado':'Pendente');delete status.dataset.want}for(const l of medLabels)l.hidden=!cfg.medical||!data.podeVerSaude;medNote.hidden=!cfg.medical;paintMedNote();daysLabel.hidden=dayTools.hidden=!cfg.days;
 const want=catSel.dataset.want||catSel.value;catSel.replaceChildren(new Option('Sem categoria',''));catLabel.hidden=true;
 if(type.value&&C){const list=C.catsOf(type.value);const own=want&&!list.some(c=>c.id===want)&&C.byId(want);for(const c of [...list,...(own?[own]:[])])catSel.add(new Option(C.catText(c)+(c.active?'':' (inativa)'),c.id));catSel.value=[...catSel.options].some(o=>o.value===want)?want:'';delete catSel.dataset.want;
  catNote.textContent=list.length?'':'Nenhuma categoria cadastrada para '+type.value+'. Cadastre em Cadastros Geral Colaboradores → DES - Tipos de Ocorrência.'}else catNote.textContent='';
 paintModel();paintRules();paintDays()}
function paintModel(){modelBox.replaceChildren();const C=CAT(),c=catSel.value&&C?.byId(catSel.value);if(!type.value)return;
 const di=c&&C?.docInfo(c);
 if(di){modelBox.append(el('span',null,'Documento associado: '+di.name+' '));if(di.url)modelBox.append(button('Ver modelo',()=>window.open(di.url,'_blank','noopener')));else modelBox.append(el('small','profiles-note',di.note))}
 else if(['ADVERTÊNCIA','SUSPENSÃO','JUSTA CAUSA'].includes(type.value))modelBox.append(el('p','profiles-note','Sem modelo cadastrado para '+(c?'esta categoria':'este tipo')+'. Anexe o documento assinado acima; a plataforma não gera o texto do documento.'))}
/* Escada por reincidência e avisos (bloco 08c): as mesmas regras do servidor (dist/dp/ocorrencias-catalogo-regras.js). A escada só SUGERE a
   próxima medida (mesma categoria e nível, dentro do período dos Parâmetros do DP); os avisos (abono, INSS, exame de retorno, imediatidade)
   só avisam. Nada é aplicado nem bloqueado. Antes: regras por categoria (quantas advertências → suspensão) e a conferência de advertências. */
const KC=()=>window.CicluzOcorrenciasCatalogo;let sugestao=null;
/* A linha do catálogo da ocorrência: pelo id e, se ele não estiver no servidor (ficou fora da transferência), pelo tipo + categoria +
   subcategoria (como a matriz faz ao reabrir), para a reincidência não contar a menos. */
const linhaDaOcorrencia=(C,r)=>C?.byId(r.categoryId)||(r.matrixCatId&&C?C.catsOf(r.type,true).find(x=>x.catId===r.matrixCatId&&(x.subId||'')===(r.matrixSubId||'')):null)||null;
function daPessoa(){const rg=RG(),C=CAT(),pid=collab.select.value;return data.records.filter(r=>r.collaboratorId===pid).map(r=>{const linha=linhaDaOcorrencia(C,r);return {id:r.id,tipo:rg.tipoDoRotulo(r.type)||'',data:r.date,dias:r.days||null,situacao:rg.situacaoDoRotulo(r.status)||'',comunicado:r.communicated==='SIM',categoriaId:linha?.catId||r.matrixCatId||null,nivel:linha?.nivel||null}})}
function paintRules(){ruleBox.replaceChildren();sugestao=null;const K=KC(),est=CAT()?.estado(),rg=RG(),iso=dateIn.iso();if(!K||!est||!rg||!collab.select.value||!iso||!type.value)return;
 const lista=daPessoa(),atual={id:draft.editingId||'',tipo:rg.tipoDoRotulo(type.value)||'',data:iso,dias:Number(days.value)||null,situacao:rg.situacaoDoRotulo(status.value)||'',comunicado:comm.value==='SIM'};
 let row=null;try{row=MX?MX.row():null}catch{}
 if(isDisc(type.value)&&row){if(!K.ehNivelComPunicao(row.nivel))ruleBox.append(el('p','profiles-note','Este cadastro não tem nível Leve, Médio ou Grave: defina em DES - Tipos de Ocorrência para ver a sugestão da escada.'));
  else{const meses=est.periodos[row.nivel];sugestao=K.sugestaoDaEscala({nivel:row.nivel,categoriaId:row.catId,data:iso,periodoMeses:meses,escala:est.escala[row.nivel].passos,anteriores:lista,ignorarId:draft.editingId});
   if(sugestao){const b=el('div','people-alert');b.append(el('b',null,'Sugestão da escada ('+K.NIVEL_ROTULO[row.nivel]+'): '+K.textoDoPasso(sugestao.passo)+'. '),el('span',null,(sugestao.contadas?conta(sugestao.contadas,'medida anterior','medidas anteriores')+' nesta categoria e nível':'Nenhuma medida anterior nesta categoria e nível')+' desde '+dateBR(sugestao.desde)+' ('+meses+' meses, Parâmetros de DES - Tipos de Ocorrência). Só sugere: a decisão é do DP e do jurídico; nada é aplicado automaticamente.'));ruleBox.append(b)}}}
 for(const t of K.avisos(lista,atual,est.hoje||today(),est.imediatidadeDias)){const b=el('div','people-alert');b.textContent=t;ruleBox.append(b)}}
const paintEscada=()=>{paintRules();paintDays()};
catSel.addEventListener('change',()=>{paintModel();paintEscada()});collab.select.addEventListener('change',paintEscada);dateIn.node.addEventListener('input',paintEscada);days.addEventListener('input',paintEscada);comm.addEventListener('change',paintRules);status.addEventListener('change',paintRules);
if(atestadoUI){type.addEventListener('change',atestadoUI.pintar);dateIn.node.addEventListener('input',atestadoUI.pintar);window.addEventListener('cicluz-ocorrencias-catalogo-atualizado',atestadoUI.pintar)}if(avisoUI){for(const n of [type,comm])n.addEventListener('change',avisoUI.pintar);dateIn.node.addEventListener('input',avisoUI.pintar);window.addEventListener('cicluz-ocorrencias-catalogo-atualizado',()=>{avisoUI.pintar();if(view.classList.contains('show'))renderHistory()})}
window.addEventListener('cicluz-ocorrencias-catalogo-atualizado',()=>{if(view.classList.contains('show')){paintTypes();paintCatalog()}});
let dirty=false;form.addEventListener('input',()=>{dirty=true;paintSummary()});form.addEventListener('change',()=>{dirty=true;paintSummary()});
function paintSummary(){summaryBox.replaceChildren(el('h4',null,'Resumo antes de salvar'));const sel=collab.select,cn=sel.options[sel.selectedIndex]?.textContent||'',iso=dateIn.iso(),mx=MX?MX.value():{matrixLabel:''},row=MX?MX.row():null,n=Number(days.value),dl=el('dl','profiles-info');
 const info=[];if(type.value==='SUSPENSÃO'&&n>=1&&iso)info.push(n+' dia(s) · '+periodText(iso,n));else if(n>=1)info.push(n+' dia(s)');const cm=comm.value;if(cm)info.push('comunicado: '+cm);info.push('situação: '+status.value);if(draft?.attachments?.length)info.push(draft.attachments.length+' anexo(s)');if(MX?.hasAudio())info.push('observação em áudio gravada');
 for(const [k,v] of [['Colaborador',sel.value?cn.replace(/ \(.*\)$/,''):'—'],['Data',iso?dateBR(iso):'—'],['Tipo de ocorrência',type.value||'—'],['Categoria',row?row.name:'—'],['Subcategoria',row?(row.subcategory||'—'):'—'],['Documento associado',MX?.docText()||'—'],['Motivo declarado',reason.value.trim()||'—'],['Observação',note.value.trim()||'—'],['Informações adicionais',info.join(' · ')||'—']])dl.append(el('dt',null,k),el('dd',null,v));summaryBox.append(dl)}
/* Order: data, tipo, colaborador, campos do tipo, documentos, confirmação. */
/* Medical fields stay right below the attachment they are read from (OCR), as decided for Ocorrências. */
/* Categoria e subcategoria vêm da matriz configurável; a categoria do tipo guarda só modelo e regras de suspensão. */
const MX=window.CicluzMatrix?.create({collab:()=>collab.select.value,date:()=>dateIn.iso(),type:()=>type.value,days:()=>Number(days.value)||0,reason:()=>reason.value.trim(),note:()=>note.value.trim(),records:()=>data.records,editingId:()=>draft?.editingId||null,modelName:()=>{const c=catSel.value&&CAT()?.byId(catSel.value);return c?CAT().docInfo(c)?.name||'':''},onRow:row=>{const C=CAT();if(row&&C&&![...catSel.options].some(o=>o.value===row.id))catSel.add(new Option(C.catText(row),row.id));catSel.value=row?row.id:'';catSel.dispatchEvent(new Event('change'))}});
catLabel.hidden=true;catNote.hidden=true;
type.addEventListener('change',()=>MX?.refresh());
const previewRow=el('div','uniforms-wide people-banner-tools');if(MX)previewRow.append(MX.previewBtn);
form.append(formTitle,collab.label,dateIn.label,typeLabel,hint,...(MX?MX.nodes:[]),modelBox,ruleBox,catLabel,catNote,daysLabel,dayTools,period,reasonLabel,noteLabel,...(MX?[MX.audioBox]:[]),attachBox,...medLabels,medNote,statusLabel,commBox,...(avisoUI?avisoUI.nodes:[]),...(atestadoUI?atestadoUI.nodes:[]),summaryBox,...(MX?[previewRow]:[]),formError,formStatus,actions);
const history=el('div','uniforms-history');body.append(form,history);U.soJanela(form,'Dados da ocorrência',formTitle);
function novaOcorrencia(){if(carregado&&!data.podeEditar){hStatus.textContent='Registrar ocorrência é de quem tem a permissão de editar pessoas.';return}resetForm();formStatus.textContent='';U.openEditor(form,'Nova ocorrência',resetForm)}
if(MX)collab.select.addEventListener('change',()=>MX.paintHistory());
if(MX)dateIn.node.addEventListener('input',()=>MX.paintHistory());

let draft={editingId:null,attachments:[]};
function renderCollaborators(select,search,cur,blank='Selecione o colaborador'){const q=fold(search.value);select.replaceChildren(new Option(blank,''));for(const c of collaborators())if(c.id===cur||fold(c.name).includes(q))select.add(new Option(c.name+(c.active?'':c.status==='CANDIDATO'?' (em período de teste)':' (inativo)'),c.id));const own=editing();if(select===collab.select&&own&&own.collaboratorId===cur&&!collaboratorById(cur))select.add(new Option(own.collaboratorName+' (preservado)',cur));select.value=cur}
collab.search.addEventListener('input',()=>renderCollaborators(collab.select,collab.search,collab.select.value));
function editing(){return draft.editingId?data.records.find(r=>r.id===draft.editingId):null}
/* The type adapts emphasis only; values already typed are never cleared. */
function renderType(){paintSummary();const cfg=typeConfig(type.value);hint.textContent=type.value?cfg.hint:'Selecione o tipo para ver as orientações do registro.';daysLabel.firstChild.textContent=cfg.days?'Quantidade de dias *':'Quantidade de dias';daysLabel.classList.toggle('is-emphasis',!!cfg.period);renderPeriod();if(typeof paintCatalog==='function')paintCatalog()}
function renderPeriod(){const iso=dateIn.iso(),n=Number(days.value),ok=/^\d+$/.test(days.value)&&n>=1;period.classList.toggle('is-emphasis',typeConfig(type.value).period===true);period.textContent=ok&&iso?'Período demonstrativo: '+periodText(iso,n):ok?'Informe uma data válida para calcular o período.':'Informe a quantidade de dias para ver o período.'}
type.addEventListener('change',renderType);days.addEventListener('input',renderPeriod);dateIn.node.addEventListener('input',renderPeriod);

function addFiles(files,at){const before=new Set(draft.attachments);attachMsg.textContent='';const rejected=[];for(const file of files){if(!ACCEPT.includes(file.type)){rejected.push(file.name+' (formato não aceito)');continue}if(file.size>MAX){rejected.push(file.name+' (acima de 10 MB)');continue}const item={id:newId(),file,name:file.name,type:file.type,size:file.size,url:URL.createObjectURL(file)};if(at!==undefined){const old=draft.attachments[at];draft.attachments.splice(at,1,item);release(old)}else draft.attachments.push(item)}if(rejected.length)attachMsg.textContent='Não anexado: '+rejected.join('; ')+'.';renderAttachments();
 /* Attaching a photo or PDF starts the local reading at once; the result is only applied after review. */
 const added=draft.attachments.filter(a=>!before.has(a));if(added[0]&&!reading)analyzeDocument(added[0])}
/* Object URLs are released only when no saved record still points to the file. */
function release(item){if(item&&![...sensitive.values()].some(s=>s.attachments.includes(item)))URL.revokeObjectURL(item.url)}
pick.onchange=()=>{addFiles([...pick.files]);pick.value=''};camera.onchange=()=>{addFiles([...camera.files]);camera.value=''};replace.onchange=()=>{if(replace.files[0]&&replacing!==null)addFiles([replace.files[0]],replacing);replacing=null;replace.value=''};
function preview(item){const box=el('div','occurrences-preview');if(item.type==='application/pdf'){const ic=el('span','occurrences-pdf');ic.innerHTML=svg(DOC_ICON);ic.append(el('b',null,'PDF'));box.append(ic)}else{const img=el('img');img.src=item.url;img.alt='Pré-visualização de '+item.name;box.append(img)}return box}
function renderAttachments(){attachList.replaceChildren();if(!draft.attachments.length){attachList.append(el('p','profiles-note','Nenhum arquivo anexado.'));return}
 draft.attachments.forEach((item,i)=>{const row=el('div','occurrences-file');const info=el('div','occurrences-file-info');info.append(el('b',null,item.name),el('small',null,(item.type==='application/pdf'?'PDF':'Imagem')+' · '+sizeText(item.size)));const tools=el('div','occurrences-file-tools');
  const analyze=button('Analisar Documento',()=>analyzeDocument(item),'btn');analyze.dataset.item=item.id;analyze.innerHTML='';analyze.append(el('span',null,'Analisar Documento'));
  tools.append(analyze,iconButton('Visualizar '+item.name,ICON.eye,()=>viewFiles([item])),iconButton('Substituir '+item.name,ICON.edit,()=>{replacing=i;replace.click()},'is-accent'),iconButton('Remover '+item.name,ICON.trash,()=>{draft.attachments.splice(i,1);release(item);renderAttachments()},'is-danger'));
  row.append(preview(item),info,tools);attachList.append(row)})}
function viewFiles(items){dialog(items.length>1?'Documentos da ocorrência':'Visualizar documento',(f,form)=>{for(const item of items){const fig=el('figure','occurrences-viewer');if(item.type==='application/pdf'){const frame=el('iframe');frame.src=item.url;frame.title=item.name;fig.append(frame)}else{const img=el('img');img.src=item.url;img.alt=item.name;fig.append(img)}fig.append(el('figcaption',null,item.name+' · '+sizeText(item.size)));form.append(fig)}})}

/* Local reading: suggestions only, reviewed before touching the form. */
let reading=false;
async function analyzeDocument(item){if(reading)return;const btn=attachList.querySelector('button[data-item="'+item.id+'"]');if(!btn)return;reading=true;const label=btn.querySelector('span');btn.disabled=true;btn.setAttribute('aria-busy','true');label.textContent='Lendo documento…';attachMsg.textContent='Leitura local em andamento. Na primeira vez, o leitor é carregado (pode levar alguns segundos).';
 try{const res=await R.read(item.file,p=>{label.textContent='Lendo documento… '+p+'%'});const found=R.extract(res.text);attachMsg.textContent='';reviewSuggestions(found,res,item)}
 catch{attachMsg.textContent='Não foi possível ler este documento neste navegador. O preenchimento manual continua disponível.'}
 finally{reading=false;const b=attachList.querySelector('button[data-item="'+item.id+'"]');if(b){b.disabled=false;b.removeAttribute('aria-busy');b.querySelector('span').textContent='Analisar Documento'}}}
function reviewSuggestions(found,res,item){const fields=[...(data.podeVerSaude?MEDICAL:[]),['date','Data do documento → Data da ocorrência'],['days','Dias de afastamento → Quantidade de dias']];const keys=fields.map(f=>f[0]).filter(k=>found[k]!==undefined);
 dialog('Conferir dados lidos do documento',(f,form)=>{form.append(el('p','profiles-note',(res.method==='pdf-text'?'Texto obtido do PDF.':res.method==='pdf-ocr'?'Primeira página do PDF lida por reconhecimento de texto.':'Imagem lida por reconhecimento de texto.')+' São sugestões: confira e corrija antes de aplicar. Nada foi preenchido ainda.'));
  const rows={};if(!keys.length)form.append(el('p','uniforms-confirm-text',(data.podeVerSaude?'Nenhum dado de clínica, CID, médico, CRM, data ou dias foi identificado em ':'Nenhuma data ou quantidade de dias foi identificada em ')+item.name+'. Preencha manualmente.'));
  for(const [k,name] of fields){if(found[k]===undefined)continue;const row=el('div','occurrences-suggestion'),check=el('input');check.type='checkbox';check.checked=k!=='date';check.setAttribute('aria-label','Aplicar '+name);const input=el('input');input.type='text';input.value=k==='date'?dateBR(found[k]):String(found[k]);input.setAttribute('aria-label',name);const l=el('label',null,name);l.append(input);row.append(check,l);
   const typed=med[k]?.dataset.manual&&med[k].value.trim();if(typed&&typed!==input.value.trim()){check.checked=false;l.append(el('small','profiles-note','Já preenchido manualmente: "'+typed+'". Marque para substituir.'))}form.append(row);rows[k]={check,input}}
  const missing=fields.filter(([k])=>found[k]===undefined).map(f=>f[1].split(' →')[0]);if(keys.length&&missing.length)form.append(el('p','profiles-note','Não identificado: '+missing.join(', ')+'.'));
  if(res.text.trim()&&data.podeVerSaude){const raw=el('details','occurrences-raw');raw.append(el('summary',null,'Ver texto lido'),el('pre',null,res.text.trim().slice(0,4000)));form.append(raw)}
  return rows},keys.length?rows=>{const applied=[];for(const [k,{check,input}] of Object.entries(rows)){if(!check.checked)continue;const v=input.value.trim();if(k==='date'){const iso=DB.parse(v);if(!iso)return 'Data do documento inválida. Use DD/MM/AAAA ou desmarque.';dateIn.set(iso)}else if(k==='days'){if(!/^\d+$/.test(v)||+v<1)return 'Dias devem ser um número inteiro a partir de 1, ou desmarque.';days.value=v}else{med[k].value=k==='crm'?v.toUpperCase():v;delete med[k].dataset.manual;if(v)med[k].dataset.read='1';else delete med[k].dataset.read}applied.push(fields.find(f=>f[0]===k)[1].split(' →')[0])}
   paintMedNote();renderPeriod();formStatus.textContent=applied.length?'Sugestões aplicadas: '+applied.join(', ')+'. Confira antes de salvar.':'Nenhuma sugestão aplicada.';return null}:null,'Aplicar ao formulário',()=>{})}

function resetForm(){U.closeEditor(form);dirty=false;catSel.dataset.want='';draft.attachments.forEach(release);draft={editingId:null,attachments:[]};formTitle.textContent='Nova ocorrência';collab.search.value='';renderCollaborators(collab.select,collab.search,'');paintTypes('');status.value='Pendente';MX?.fillRow('','','');MX?.clearAudio();dateIn.set(today());days.value='';reason.value='';note.value='';comm.value='';for(const n of Object.values(med)){n.value='';delete n.dataset.manual;delete n.dataset.read}paintMedNote();avisoUI?.limpar();atestadoUI?.limpar();formError.textContent='';attachMsg.textContent='';renderType();renderAttachments();save.disabled=loadError||!data.podeEditar}
let saving=false;form.onsubmit=async e=>{e.preventDefault();if(saving)return;saving=true;save.disabled=true;try{await submitForm()}finally{saving=false;save.disabled=loadError||!data.podeEditar}};
async function submitForm(){formError.textContent='';formStatus.textContent='';const errors=[],own=editing(),c=collaboratorById(collab.select.value),iso=dateIn.iso(),cfg=typeConfig(type.value);
 if(!collab.select.value)errors.push('Selecione o colaborador.');if(!type.value)errors.push('Selecione o tipo de ocorrência.');if(!iso)errors.push('Informe uma data da ocorrência válida (DD/MM/AAAA).');
 const n=days.value.trim()===''?null:Number(days.value);
 const communicated=comm.value;if(!communicated)errors.push('Indique se a ocorrência foi comunicada.');
 const mx=MX?MX.value():{matrixCatId:'',matrixSubId:'',matrixLabel:''},sub=MX?MX.sub():null;
 const hasRows=!!(CAT()&&CAT().catsOf(type.value).length),rowSel=MX?MX.row():null;
 if(MX&&(isDisc(type.value)||hasRows)&&!mx.rowId)errors.push('Selecione a categoria e a subcategoria cadastradas para este tipo (Cadastros Geral Colaboradores → DES - Tipos de Ocorrência).');
 if(rowSel&&(!rowSel.active||rowSel.type!==type.value)&&!(own&&own.categoryId===rowSel.id))errors.push('A combinação escolhida está inativa ou não pertence a este tipo: corrija em DES - Tipos de Ocorrência.');
 /* Dias, suspensão, justa causa e a revisão antes da formalização: as mesmas regras do servidor (dist/dp/ocorrencias-regras.js). */
 const rg=RG(),tipo=rg.tipoDoRotulo(type.value),sit=rg.situacaoDoRotulo(status.value);
 if(!data.podeFormalizar&&((tipo&&sit&&rg.ehFormalizacaoDoDp(tipo,sit))||(own&&rg.ehFormalizacaoDoDp(rg.tipoDoRotulo(own.type)||'',rg.situacaoDoRotulo(own.status)||''))))errors.push(rg.MENSAGEM_SO_DP);
 if(!data.podeFormalizar&&own&&rg.situacaoDoRotulo(own.status)==='cancelado'&&sit&&sit!=='cancelado'&&rg.foiFormalizadaPeloDp(rg.tipoDoRotulo(own.type)||'',(own.decisions||[]).map(d=>rg.situacaoDoRotulo(d.to)).filter(Boolean)))errors.push(rg.MENSAGEM_DESFAZER_SO_DP);
 if(!tipo||!sit){if(type.value&&status.value)errors.push('Tipo ou situação fora da lista: atualize a página e escolha de novo.')}else errors.push(...rg.errosDaOcorrencia({tipo,dias:n,situacao:sit,motivo:reason.value},{historico:(own?.decisions||[]).map(d=>rg.situacaoDoRotulo(d.to)).filter(Boolean),situacaoAtual:own?rg.situacaoDoRotulo(own.status):null,exigeDp:!!sub?.needsDP,exigeJuridico:!!sub?.needsLegal}));
 /* Aviso de ausência (09a): as mesmas regras do servidor (dist/dp/ocorrencias-aviso-regras.js). */
 const avisoF=avisoUI?.valor()||null;if(atestadoUI)errors.push(...atestadoUI.erros());const atestadoF=atestadoUI?.valor()||null;if(avisoUI){errors.push(...avisoUI.erros());if(avisoF&&tipo)errors.push(...window.CicluzOcorrenciasAviso.errosDoAviso({tipo,comunicado:communicated==='SIM',avisoEm:avisoF.em||null,avisoCanal:avisoF.canal||null,entradaPrevista:avisoF.entrada||null,excecaoGrave:avisoF.excecao,excecaoJustificativa:avisoF.justificativa||null}))}
 if(isDisc(type.value)&&!isCancelled(status.value)){const dup=data.records.find(r=>r.id!==own?.id&&isDisc(r.type)&&!isCancelled(r.status)&&r.collaboratorId===collab.select.value&&r.date===iso&&r.matrixSubId&&r.matrixSubId===mx.matrixSubId);if(dup)errors.push('Já existe '+dup.type.toLowerCase()+' ativa para este colaborador, nesta data e subcategoria: não se aplica duas penalidades ao mesmo fato. Cancele a anterior se for corrigir.')}
 if(errors.length){formError.textContent=errors.join(' ');return}

 let audio=own?.audio||null,novoAudio=false;if(MX?.hasAudio()){const sv=await MX.saveAudio();if(sv?.error){formError.textContent=sv.error;return}audio=sv.meta;novoAudio=true}
 /* Dado médico só de quem vê saúde (undefined = não manda e o servidor mantém o gravado); tipo sem dado médico apaga. */
 const medical=data.podeVerSaude?(cfg.medical?Object.fromEntries(MEDICAL.map(([k])=>[k,med[k].value.trim()])):null):undefined;
 const f={collaboratorId:collab.select.value,type:type.value,date:iso,days:n,rowId:mx.rowId||'',matrixCatId:mx.matrixCatId,matrixSubId:mx.matrixSubId,category:rowSel?.name||(mx.matrixLabel||'').split(' · ')[0]||'',subcategory:rowSel?.subcategory||'',document:MX?MX.docText():'',status:status.value,communicated,reason:reason.value,note:note.value,medical,exigeDp:!!sub?.needsDP,exigeJuridico:!!sub?.needsLegal,aviso:avisoF,atestado:atestadoF,versao:own?.versao??null};
 const res=await API().gravar(own?.id||null,f);if(res.erro){if(res.codigo==='OCORRENCIA_VERSAO'){formError.textContent=res.erro;recarregar()}else formError.textContent=res.erro+' O formulário foi mantido.';return}
 const rec=res.estado.records.find(r=>r.id===res.id);if(rec&&audio){if(novoAudio||!own)API().guardarAudio(res.id,audio);rec.audio=audio}aplicar(res.estado);
 const previous=sensitive.get(res.id);sensitive.set(res.id,{attachments:[...draft.attachments]});previous?.attachments.filter(a=>!draft.attachments.includes(a)).forEach(a=>{if(![...sensitive.values()].some(s=>s.attachments.includes(a)))URL.revokeObjectURL(a.url)});
 const anexos=draft.attachments.length;draft.attachments=[];MX?.clearAudio();const msg=(own?'Ocorrência atualizada':'Ocorrência salva')+': '+type.value+' · '+(rec?.collaboratorName||'')+' · '+dateBR(iso)+(n?' · '+periodText(iso,n):'')+'.'+(anexos?' Anexos não vão ao servidor: ficam só até atualizar a página.':'');resetForm();renderHistory();formStatus.textContent=msg}
/* Medida pela falta de aviso (09a): abre uma advertência nova com a mesma pessoa e data; categoria, escada e confirmação ficam com o DP. */
function lancarMedida(r){if(!data.podeEditar)return;resetForm();renderCollaborators(collab.select,collab.search,r.collaboratorId);paintTypes('ADVERTÊNCIA');dateIn.set(r.date);reason.value=window.CicluzOcorrenciasAviso.motivoDaMedida(r.date);renderType();MX?.refresh();collab.select.dispatchEvent(new Event('change'));U.openEditor(form,'Nova ocorrência',resetForm);formStatus.textContent='Medida pela falta de aviso de '+dateBR(r.date)+': escolha a categoria e confira antes de salvar. Nada foi gravado ainda.'}
function editRecord(r){draft.attachments.forEach(release);const mem=sensitive.get(r.id);draft={editingId:r.id,attachments:[...(mem?.attachments||[])]};formTitle.textContent='Editar ocorrência de '+dateBR(r.date);collab.search.value='';renderCollaborators(collab.select,collab.search,r.collaboratorId);paintTypes(r.type);catSel.dataset.want=r.categoryId||'';status.dataset.want=r.status;dateIn.set(r.date);days.value=r.days?String(r.days):'';reason.value=r.reason||'';note.value=r.note||'';comm.value=r.communicated==='SIM'||r.communicated==='NÃO'?r.communicated:'';for(const [k] of MEDICAL){const n=med[k];n.value=r.medical?.[k]||'';delete n.dataset.read;if(n.value)n.dataset.manual='1';else delete n.dataset.manual}paintMedNote();avisoUI?.preencher(r.aviso);atestadoUI?.preencher(r.atestado);renderType();MX?.fillRow(r.categoryId||'',r.matrixCatId||'',r.matrixSubId||'');renderAttachments();formError.textContent='';
 formStatus.textContent='Editando a ocorrência.'+(r.hasMedical&&!data.podeVerSaude?' Os dados médicos gravados ficam como estão.':'');U.openEditor(form,formTitle.textContent,resetForm)}

/* ---------- Histórico ---------- */
const hStatus=el('p','profiles-note');hStatus.setAttribute('role','status');const hTable=el('div','uniforms-table-wrap');
const pintarQuadro=U.quadroHistorico(history,'Lançamento de Ocorrência','Registrar nova ocorrência',()=>novaOcorrencia(),[hStatus,hTable]);
function docCell(r){const mem=sensitive.get(r.id);return mem?.attachments.length?mem.attachments.length+' anexo(s)':'—'}
function renderHistory(){hTable.replaceChildren();if(!carregado){hStatus.textContent=lendo?'Carregando ocorrências…':'Lista indisponível: o servidor não respondeu.';pintarQuadro(0);return}const all=data.records;const list=[...all].sort((a,b)=>b.date.localeCompare(a.date)||String(b.createdAt).localeCompare(String(a.createdAt)));
 hStatus.textContent=all.length?all.length+' ocorrência(s), da mais recente à mais antiga.':'Nenhuma ocorrência registrada.';pintarQuadro(all.length);
 if(!list.length)return;
 const table=el('table','uniforms-table'),hr=el('tr');for(const h of ['Data','Colaborador','Tipo de ocorrência','Categoria · subcategoria','Dias','Status','Foi comunicado?','Documento','Ações'])hr.append(el('th',null,h));const thead=el('thead');thead.append(hr);const tbody=el('tbody');
 for(const r of list){const tr=el('tr');if(isCancelled(r.status))tr.classList.add('is-cancelled');const st=el('td');st.append(el('span','pill '+((STATUSES.find(s=>s[0]===r.status)||FLOW.find(s=>s[0]===r.status)||[])[1]||''),r.status));
  tr.append(el('td',null,dateBR(r.date)),el('td',null,r.collaboratorName+(r.collaboratorActive===false?' (inativo)':'')),el('td',null,r.type),el('td',null,r.matrixLabel||'—'),el('td','uniforms-num',r.days?String(r.days):'—'),st,el('td',null,AV()?AV().rotuloComunicado(r):r.communicated),(()=>{const td=el('td',null,docCell(r)),t=ATT()?.rotulo(r);if(t)td.append(el('small',null,' · '+t));return td})());
  const a=el('td','uniforms-row-actions'),mem=sensitive.get(r.id);a.append(iconButton('Visualizar detalhes',ICON.eye,()=>showDetails(r)));if(mem?.attachments.length)a.append(iconButton('Visualizar documento',DOC_ICON,()=>viewFiles(mem.attachments)));if(data.podeEditar){a.append(iconButton('Editar ocorrência',ICON.edit,()=>editRecord(r),'is-accent'));if(!isCancelled(r.status))a.append(iconButton('Cancelar ocorrência',ICON.ban,()=>cancelRecord(r)));if(AV()?.cabeMedida(r,data.records))a.append(iconButton('Lançar medida pela falta de aviso',ICON.plus,()=>lancarMedida(r)))}tr.append(a);tbody.append(tr)}
 table.append(thead,tbody);hTable.append(table)}
const describe=r=>dateBR(r.date)+' · '+r.collaboratorName+' · '+r.type;
function afterChange(){if(draft.editingId&&!data.records.some(r=>r.id===draft.editingId))resetForm();renderHistory()}
function cancelRecord(r){confirmDialog('Cancelar ocorrência?','A ocorrência '+describe(r)+' continuará no histórico com o status '+(isDisc(r.type)?'Cancelado':'Cancelada')+'.','Confirmar cancelamento',async()=>{if(!data.podeFormalizar&&RG().ehFormalizacaoDoDp(RG().tipoDoRotulo(r.type)||'',RG().situacaoDoRotulo(r.status)||''))return RG().MENSAGEM_SO_DP;const res=await API().cancelar(r);if(res.erro){if(res.codigo==='OCORRENCIA_VERSAO')recarregar();return res.erro}aplicar(res.estado);formStatus.textContent='Ocorrência cancelada.';return null},afterChange)}
function showDetails(r){const mem=sensitive.get(r.id);dialog('Detalhes da ocorrência',(f,form)=>{const dl=el('dl','profiles-info');const rows=[['Colaborador',r.collaboratorName+(r.collaboratorActive===false?' (inativo)':'')],['Tipo de ocorrência',r.type],...(r.matrixLabel?[['Categoria · subcategoria',r.matrixLabel]]:[]),['Data da ocorrência',dateBR(r.date)],['Quantidade de dias',r.days?String(r.days):'Não informada'],...(r.days?[['Período demonstrativo',periodText(r.date,r.days)]]:[]),['Status',r.status],['Foi comunicado?',r.communicated],...(AV()?AV().linhasDetalhe(r):[]),...(ATT()?ATT().linhasDetalhe(r):[]),['Motivo declarado',r.reason||'Não informado'],['Observação',r.note||'Não informada'],...(r.documentName?[['Documento associado',r.documentName]]:[])];
 if(r.medical)for(const [k,name] of MEDICAL)rows.push([name,r.medical[k]||'Não informado']);else if(r.hasMedical)rows.push(['Dados médicos','Registrados; só quem edita pessoas e tem “Dado de saúde” liberado vê.']);
 {const rel=window.CicluzAvaliacoes?.relatedToOccurrence?.(r)||[];if(rel.length)rows.push(['Avaliações relacionadas',rel.map(x=>dateBR(x.date)+' · '+(x.mode==='individual'?'individual':'equipe')+(x.pct==null?'':' · '+String(x.pct).replace('.',',')+'%')+(x.bad.length?' · a melhorar: '+x.bad.join(', '):'')).join(' | ')])}
 if(r.audio)rows.push(['Observação em áudio',r.audio.seconds+' s (guardado só neste aparelho)']);if(r.decisions?.length)rows.push(['Histórico de decisões',r.decisions.map(d=>dateBR(d.at.slice(0,10))+': '+(d.from?d.from+' → ':'')+d.to+(d.by?' ('+d.by+')':'')).join(' | ')]);
 rows.push(['Documentos',mem?.attachments.length?mem.attachments.map(a=>a.name).join(', '):'Nenhum nesta página (anexos não vão ao servidor)'],['Registrada em',new Date(r.createdAt).toLocaleString('pt-BR')],['Última alteração',new Date(r.updatedAt).toLocaleString('pt-BR')]);
 for(const [k,v] of rows)dl.append(el('dt',null,k),el('dd',null,v));form.append(dl);{const printRows=rows.filter(([k])=>k!=='Dados médicos'&&k!=='Exceção grave'&&!MEDICAL.some(([,n])=>n===k));form.append(window.CicluzOccTools.docActions('Ocorrência — '+r.collaboratorName,printRows))}if(mem?.attachments.length)form.append(button('Visualizar documento',()=>{form.closest('dialog').close();viewFiles(mem.attachments)},'btn'));if(data.podeEditar&&AV()?.cabeMedida(r,data.records))form.append(button('Lançar medida pela falta de aviso',()=>{form.closest('dialog').close();lancarMedida(r)},'btn secondary'));if(data.podeEditar&&ATT()?.podeLembrar(r))form.append(...ATT().lembrete(r,button));if(r.audio&&window.CicluzMatrix)form.append(button('Ouvir áudio',async()=>{const u=await window.CicluzMatrix.playAudio(r.audio);if(u){const a=el('audio');a.controls=true;a.src=u;form.append(a);a.play().catch(()=>{})}},'btn secondary'));
 })}

function showOccurrences(opts={}){document.querySelectorAll('.view').forEach(x=>x.classList.remove('show'));view.classList.add('show');document.getElementById('crumb').textContent=PATH;const t=document.getElementById('title');if(t)t.textContent='Ocorrências';if(carregado)carregar();else load();paintLoad();resetForm();formStatus.textContent='';if(opts.collaboratorId){renderCollaborators(collab.select,collab.search,opts.collaboratorId)}renderHistory();window.CicluzPaineisDp?.ocorrencias(painel);if(opts.collaboratorId)U.openEditor(form,'Nova ocorrência',resetForm);normalizeHeaderActions(view)}
window.showOccurrences=showOccurrences;
/* Pré-carrega junto com Pessoas: a ficha e as avaliações leem a lista sem abrir esta tela. */
window.addEventListener('cicluz-pessoas-atualizadas',()=>{if(!carregado)load()});
/* Leitura para a ficha do colaborador, as avaliações e a matriz: a mesma lista do servidor (pede ao abrir pela primeira vez). */
window.CicluzOccurrences={types:TYPES.map(t=>t[0]),typeConfig,list:()=>{load();return data.records},carregar:load,attachments:id=>sensitive.get(id)?.attachments||[],show:showOccurrences,
 /* Para o painel do alto: os detalhes de uma ocorrência, se a lista já chegou e se quem vê pode lançar. */
 detalhes:id=>{const r=data.records.find(x=>x.id===id);if(r)showDetails(r)},pronto:()=>carregado,erro:()=>loadError&&!carregado,podeEditar:()=>data.podeEditar};
})();
