/* Uniformes: movements and stock in one view. Desde o DP bloco 07a (07/12/2026) tudo mora no servidor (/api/dp/uniformes, via
   dist/dp/uniformes-api.js): esta tela guarda só a cópia em memória da última leitura. Lançamento não se exclui: só se cancela. */
(()=>{
'use strict';
const D=window.CicluzUniformData,S=window.CicluzUniformStock;if(!D||!S)return;
const ACCENT='var(--section-accent,#ef4444)',PATH=menuCrumb(MENU_PESSOAS,'Lançamentos','DES - Uniformes Entrega (-) Recebimento (+)');
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const button=(text,fn,cls='btn secondary')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
const svg=path=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
const ICON={ok:'m5 12 4 4L19 6',calendar:'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',link:'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',copy:'M8 8h12v12H8zM4 16V4h12',user:telaIcone.colaborador,power:'M12 3v9M6.3 6.3a8 8 0 1 0 11.4 0',shirt:telaIcone.uniformes,plus:'M12 5v14M5 12h14',eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',edit:'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',ban:'M5.6 5.6l12.8 12.8M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',trash:'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6'};
/* The legacy inline script declares a global open(t) that shadows window.open with the old modal; links open through an anchor instead. */
function openExternal(url){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';document.body.append(a);a.click();a.remove()}
const iconButton=(label,path,fn,cls='')=>{const b=button('',fn,'uniforms-icon-action'+(cls?' '+cls:''));b.dataset.tip=label;b.setAttribute('aria-label',label);b.innerHTML=svg(path);return b};
const fold=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLocaleLowerCase('pt-BR');
const newId=()=>crypto.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const money=c=>Number.isInteger(c)?(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'—';
const moneyInput=c=>Number.isInteger(c)&&c>0&&window.CicluzFieldRules?CicluzFieldRules.moneyMask(String(c)):'';
/* The shared money mask treats typed digits as cents; read them the same way, even before the mask repaints. */
const cents=v=>{const d=String(v||'').replace(/\D/g,'').slice(0,15);const n=d?Number(d):0;return n>0?n:null};
const dateBR=iso=>/^\d{4}-\d{2}-\d{2}$/.test(iso||'')?iso.slice(8,10)+'/'+iso.slice(5,7)+'/'+iso.slice(0,4):'—';
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const uniformById={get:id=>D.uniforms.find(u=>u.id===id),has:id=>D.uniforms.some(u=>u.id===id)},uniformName=id=>uniformById.get(id)?.name||'Uniforme removido ('+id+')';
const typeLabel=t=>D.types.find(x=>x.id===t)?.id||t;
const STATUS={ATIVO:['Registrado','p-green'],CORRIGIDO:['Corrigido','p-yellow'],CANCELADO:['Cancelado','p-red']};

/* Servidor (bloco 07a): data é a cópia em memória da última leitura; toda gravação devolve o estado inteiro, que substitui a cópia.
   load() só pede ao servidor na primeira vez (as outras telas leem a cópia); carregar() relê. Na primeira leitura, o que ficou no
   navegador (cicluz-uniformes-v1) vai ao servidor uma vez (só o administrador consegue). Ao chegar, avisa as outras telas. */
const API=()=>window.CicluzUniformesApi,EPI=()=>window.CicluzUniformEpiTela;/* EPI com CA: bloco 07d (dist/dp/uniformes-epi-tela.js). */
let data=S.emptyState(),loadError=false,carregado=false,lendo=null,avisoCarga='';
function aplicar(estado){data=estado;loadError=false;carregado=true;window.dispatchEvent(new CustomEvent('cicluz-uniformes-atualizados'))}
function carregar(){if(lendo)return lendo;if(!API()){loadError=true;avisoCarga='A tela não carregou por completo. Recarregue a página.';return Promise.resolve()}
 lendo=(async()=>{const t=await API().transferirDoAparelho();if(t?.estado){aplicar(t.estado);avisoCarga='Uniformes que estavam neste navegador foram transferidos ao servidor: '+t.recebidos.movimentos+' lançamento(s), '+t.recebidos.compras+' compra(s).'+(t.semColaborador?' '+t.semColaborador+' de pessoa que não está no cadastro ficaram pelo nome.':'')}else if(t?.erro)avisoCarga=t.erro;
  const r=await API().ler();if(r.estado)aplicar(r.estado);else{loadError=!carregado;avisoCarga=r.erro}})().finally(()=>{lendo=null;if(view.classList.contains('show'))renderTab()});return lendo}
function load(){if(!carregado&&!lendo)carregar();return lendo||Promise.resolve()}

/* Sources the database will replace: collaborators and the Cargos catalog. */
/* Gestão de Pessoas registry when present; demo list only as a fallback. */
/* Quem aparece nos Uniformes (Marco, 07/12/2026): ativos, inativos e candidatos com período de teste (regra no shared). */
const naLista=p=>window.CicluzUniformCargo.situacaoNosUniformes({situacao:String(p.status||'').toLowerCase(),periodo:p.trial?{cancelado:p.trial.status==='Cancelado',decisao:p.trial.decision||null}:null});
function collaborators(){return (window.CicluzPeople?.selectable(p=>!!naLista(p))||[]).map(c=>{const s=naLista(c);return {...c,active:s.ativo,situacaoTexto:s.texto}})}
function collaboratorById(id){return collaborators().find(c=>c.id===id)}
function jobCatalog(){try{return jobsCurrent().map(e=>({key:e.key.startsWith('ref:')?e.key:'custom:'+JSON.stringify([e.j.nome,e.j.cbo||'']),name:e.j.nomeReduzido||e.j.nome,full:e.j.nome,cbo:e.j.cbo||''}))}catch{return []}}
function jobFor(collab){if(!collab?.jobName)return null;const target=fold(collab.jobName);return jobCatalog().find(j=>fold(j.full)===target||fold(j.name)===target)||null}

/* View shell, same structure as the other internal views. */
const view=el('section','view');view.id='uniforms-view';view.style.setProperty('--menu-accent',ACCENT);
const panel=el('div','panel form-demo uniforms-panel');panel.style.setProperty('--panel-color',ACCENT);panel.style.setProperty('--panel-text','var(--section-text,#9c1c1c)');
const head=el('div','head'),badge=el('span','origin-icon');badge.innerHTML=svg(ICON.shirt);const heading=el('div'),title=el('h2',null,'DES - Uniformes Entrega (-) Recebimento (+)'),subtitle=el('p',null,PATH);heading.append(title,subtitle);head.append(heading);
const body=el('div','content uniforms-content');panel.append(head,body);view.append(panel);document.querySelector('main').append(view);
addShortcuts(view.id,()=>menuBack(TELAS[activeTab].menu,TELAS[activeTab].grupo)());
const addButton=button('',()=>{selectTab('launch');novoLancamento()},'shortcut-circle');addButton.title='Novo lançamento';addButton.setAttribute('aria-label','Novo lançamento');addButton.innerHTML=svg(ICON.plus);head.querySelector('.shortcut-actions').append(addButton);

/* Sem abas (19/11/2026, Rodrigo): a tela de lançamento mostra só o lançamento de uniforme. As outras duas partes continuam nesta mesma
   estrutura, cada uma aberta pelo seu cartão do menu: o controle de estoque em Estoque → DES - Uniformes e a referência por cargo em
   o vínculo com o cargo, que mora dentro de DES - Tipos de Uniforme. */
const TELAS={launch:{titulo:'DES - Uniformes Entrega (-) Recebimento (+)',menu:MENU_PESSOAS,grupo:'Lançamentos'},stock:{titulo:'DES - Uniformes',menu:2,grupo:'Estoque'}},tabPanels={};
for(const key of Object.keys(TELAS)){const p=el('div','uniforms-section');p.id='uniforms-panel-'+key;tabPanels[key]=p}
const loadNote=el('p','profiles-error');loadNote.setAttribute('role','alert');
body.append(loadNote,...Object.values(tabPanels));
let activeTab='launch';
function selectTab(key){activeTab=key;const T=TELAS[key],caminho=menuCrumb(T.menu,T.grupo,T.titulo);for(const k of Object.keys(tabPanels))tabPanels[k].hidden=k!==key;title.textContent=T.titulo;subtitle.textContent=caminho;const c=document.getElementById('crumb');if(c)c.textContent=caminho;const t=document.getElementById('title');if(t)t.textContent=T.titulo;addButton.hidden=key!=='launch';renderTab()}
function renderTab(){loadNote.textContent=loadError?(avisoCarga||'Não foi possível ler os uniformes do servidor.')+' Recarregue a página antes de alterar.':!carregado?'Lendo os uniformes do servidor…':'';loadNote.setAttribute('role',loadError?'alert':'status');if(activeTab==='launch'){renderForm();renderHistory();if(avisoCarga&&!loadError){formStatus.textContent=avisoCarga;avisoCarga=''}}else renderStock()}

/* Botões de formulário circulares: Salvar (check) e Cancelar/Fechar (X), com o nome em dica; o texto passa a ser rótulo acessível. */
const ICO_CHECK='m5 12 4 4L19 6',ICO_CLOSE='M6 6l12 12M18 6 6 18';
function iconize(b,label,path){b.classList.remove('btn','secondary','shortcut-circle');b.classList.add('round-action');b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';b.setAttribute('aria-label',label);b.dataset.tip=label;Object.defineProperty(b,'textContent',{configurable:true,get(){return ''},set(v){b.setAttribute('aria-label',v);b.dataset.tip=v}});return b}
function iconizeActions(box){for(const b of box.querySelectorAll(':scope>button')){const t=(b.getAttribute('aria-label')||b.textContent||'').trim();if(b.type==='submit')iconize(b,t||'Salvar',ICO_CHECK);else if(/^(Cancelar|Fechar)$/.test(t))iconize(b,t,ICO_CLOSE)}return box}
function dialog(titleText,build,onSave,saveLabel='Salvar',after=renderTab){const d=el('dialog','location-dialog profiles-dialog uniforms-dialog');d.style.setProperty('--menu-accent',ACCENT);const h=el('h2',null,titleText),form=el('form','account-editor'),err=el('p','profiles-error');err.setAttribute('role','alert');form.noValidate=true;const field=(name,node)=>{const l=el('label',null,name);node.setAttribute('aria-label',name);l.append(node);form.append(l);return node};const result=build(field,form);const actions=el('div','actions');if(onSave){const save=el('button','btn',saveLabel);save.type='submit';actions.append(button('Cancelar',()=>d.close()),save)}else actions.append(button('Fechar',()=>d.close()));iconizeActions(actions);form.append(err,actions);form.onsubmit=e=>{e.preventDefault();if(!onSave)return d.close();const fim=message=>{if(message){err.textContent=message;return}d.close();after()};const message=onSave(result);/* Gravação no servidor (DP bloco 04a): o botão espera a resposta. */if(message&&typeof message.then==='function'){const b=form.querySelector('button[type=submit]');if(b)b.disabled=true;message.then(m=>{if(b)b.disabled=false;fim(m)},()=>{if(b)b.disabled=false;fim('Não foi possível gravar. Tente de novo.')});return}fim(message)};d.append(h,form);document.body.append(d);d.onclose=()=>d.remove();d.showModal();form.querySelector('input,select,textarea')?.focus();return d}
/* Painel de edição único: o formulário existente abre em janela própria (sem rolar a página) e volta ao lugar ao fechar. */
function openEditor(form,titleText,onCancel){if(form._ed)return;if(form.dataset.soJanela)padronizarCampos(form);window.CicluzComprasUI&&CicluzComprasUI.iconarLinhas(form);const d=el('dialog','location-dialog profiles-dialog uniforms-dialog edit-panel');d.style.setProperty('--menu-accent',ACCENT);const host=form.closest('.view')||document.body,home=document.createComment('editor');form.before(home);form.hidden=false;d.append(el('h2',null,titleText),form);host.append(d);form._ed={d,home,onCancel};d.addEventListener('close',()=>{const e=form._ed;/* o close chega depois (tarefa): se a janela já foi fechada por closeEditor e outra abriu, não mexe na nova */if(!e||e.d!==d)return;form._ed=null;e.home.replaceWith(form);if(form.dataset.soJanela)form.hidden=true;e.d.remove();e.onCancel?.()});d.showModal();d.querySelector('input:not([type=hidden]),select,textarea')?.focus({preventScroll:true})}
/* Padrão do sistema nas janelas antigas (19/11/2026, Rodrigo). padronizarCampos: os rótulos ganham o formato dos cadastros novos (.compras-campo > .compras-rotulo), para o aviso de campo obrigatório vazio (CicluzComprasUI.sinalizarObrigatorios) funcionar; faz uma vez só por formulário. campoSituacao: o seletor Ativo/Inativo continua guardando o valor, mas quem aparece é o interruptor padrão; chame .pintar() depois de mudar o valor do seletor. */
function padronizarCampos(form){if(form.dataset.camposPadrao)return;form.dataset.camposPadrao='1';for(const l of form.querySelectorAll(':scope>label,:scope>.job-identity>label,:scope>.compras-etapa>fieldset>label')){const t=[...l.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(!t)continue;const r=el('span','compras-rotulo',t.textContent.trim());t.replaceWith(r);l.classList.add('compras-campo')}
 /* Campos compostos (busca + lista, áudio, anexos): o título deles é um span próprio; ganha o mesmo rótulo dos outros campos. */
 for(const t of form.querySelectorAll('.uniforms-enum-label')){t.classList.add('compras-rotulo');if(t.parentElement.tagName==='LABEL')t.parentElement.classList.add('compras-campo')}}
function campoSituacao(select,titulo,dica,feminino){const slot=el('div','uniforms-wide');slot.pintar=()=>{const cu=window.CicluzComprasUI;if(!cu){const l=el('label',null,titulo);l.append(select);slot.replaceChildren(l);return}const q=cu.quadroSituacao(titulo,select.value==='1',{dica,feminino:!!feminino,aoMudar:()=>{select.value=q.ativo?'1':'0'}});slot.replaceChildren(q)};return slot}
/* Áreas e setores: no cadastro fica o botão com o resumo; a árvore (a mesma da tela DES - Área / Setor) abre em janela (location-tree.js, campoDeLocais). Usado no cargo e no Horário / Escala. */
function unitPicker(selected,legend){const campo=window.CicluzLocationTree.campo({titulo:legend,selecionados:selected});return {box:campo.box,chosen:campo.chosen}}
function closeEditor(form){if(form.dataset.soJanela)form.hidden=true;const e=form._ed;if(!e)return;form._ed=null;e.home.replaceWith(form);e.d.close();e.d.remove()}
/* IDENTIDADE DO CADASTRO (padrão único, 19/11/2026, Rodrigo). É o desenho do cadastro de grupo (groups.js): um quadro com o nome e, logo
   abaixo, "Ícone do …" com seis quadradinhos e o resto em "Mais ícones"; o escolhido não muda de cor — quem mostra a escolha é o cartão
   de prévia (ícone + nome) no fim da janela. Todo cadastro novo que tiver ícone usa estas três peças, e não um desenho próprio.
   blocoIcone({rotulo, opcoes:[{id,label,desenho}], escolhido, aoMudar}) → {box, valor, definir(id), pintar(opcoes)}
   previaIcone() → {box, pintar(desenho, nome)} */
const svgIcone=d=>/^\s*<svg/.test(d)?d:'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>';
function blocoIcone({rotulo,opcoes,escolhido,aoMudar,visiveis=6}){const pick=el('div','identity-pick'),grupo=el('div','account-field-group',rotulo),linha=el('div','account-icon-options'),mais=el('details','identity-advanced'),extra=el('div','account-icon-options');
 mais.dataset.libraryManager='yes';mais.append(el('summary',null,'Mais ícones'),extra);grupo.append(linha);pick.append(grupo);let atual=escolhido==null?'':escolhido;const botoes=[];
 function marcar(){for(const b of botoes){const s=b.dataset.id===String(atual);b.classList.toggle('selected',s);b.setAttribute('aria-pressed',String(s))}}
 function pintar(lista){linha.replaceChildren();extra.replaceChildren();botoes.length=0;lista.forEach((o,i)=>{const b=button('',()=>{atual=o.id;marcar();if(aoMudar)aoMudar(atual)},'account-icon-dot'),s=el('span','icone-do-quadradinho');b.title=o.label;b.setAttribute('aria-label',o.label);b.dataset.id=String(o.id);s.innerHTML=svgIcone(o.desenho);b.append(s);botoes.push(b);(i<visiveis?linha:extra).append(b)});if(lista.length>visiveis)linha.append(mais);marcar()}
 pintar(opcoes);return {box:pick,get valor(){return atual},definir(v){atual=v==null?'':v;marcar()},pintar}}
function previaIcone(){const p=el('div','uniforms-wide icon-live-preview'),marca=el('span','icon-live-badge'),nome=el('b');marca.style.setProperty('--icon-accent',ACCENT);p.append(marca,nome);return {box:p,pintar(desenho,texto){marca.innerHTML=svgIcone(desenho);nome.textContent=texto}}}
/* Lista no padrão do sistema: na seta da linha, o botão de excluir vira Desativar ou Reativar (cadastro que não é apagado). */
function botaoSituacao(row,ativo,nome){const drawer=row.querySelector('.account-row-actions'),off=drawer&&[...drawer.children].find(b=>/^Excluir/.test(b.getAttribute('aria-label')||''));if(!off)return;const r=(ativo?'Desativar ':'Reativar ')+nome;off.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(ativo?'M5.6 5.6l12.8 12.8M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z':'m5 12 4 4L19 6')+'"/></svg>';off.title=r;off.setAttribute('aria-label',r)}
/* Telas de lançamento (19/11/2026, Rodrigo): a primeira tela é o histórico; o lançamento abre em janela pelo botão do título do quadro.
   soJanela: o formulário deixa de aparecer na página (só dentro da janela), ganha o quadro e esconde o título interno.
   quadroHistorico: devolve pintar(total), que monta o quadro do histórico com o botão "+ Lançamento de …" e o contador. */
function soJanela(form,quadro,tituloInterno){form.dataset.soJanela='1';form.dataset.quadro=quadro;form.hidden=true;if(tituloInterno)tituloInterno.hidden=true}
function quadroHistorico(host,rotulo,dica,aoNovo,corpo){let sec=null;return total=>{const cu=window.CicluzComprasUI;if(!cu){if(!sec){sec=el('div');host.append(sec)}sec.replaceChildren(button(rotulo,aoNovo,'btn'),...corpo);return}
 const nova=cu.secao(rotulo,undefined,cu.pontaDaLista(total,total+(total===1?' lançamento':' lançamentos')));nova.querySelector('.compras-secao-cab h3').replaceChildren(cu.botaoTitulo(rotulo,dica,aoNovo));nova.append(...corpo);if(sec)sec.replaceWith(nova);else host.append(nova);sec=nova}}
function confirmDialog(titleText,text,confirmLabel,onConfirm,after){return dialog(titleText,(field,form)=>{form.append(el('p','uniforms-confirm-text',text))},()=>onConfirm(),confirmLabel,after)}

/* ---------- Seção 1: formulário de lançamento ---------- */
const launch=tabPanels.launch;
/* Desde 16/12/2026 (Marco: "trabalhar por etapa"; o molde de DES - Exames Ocupacionais) o lançamento abre em 3 etapas com o anel, no
   padrão do Novo cliente (compras-form): Quem e o quê · Peças · Revisar e salvar. Os campos e as regras são os mesmos de antes. */
const form=el('form','compras-form uniforms-form uniformes-guia');form.noValidate=true;
const formTitle=el('h3','uniforms-wide uniforms-heading','Novo lançamento');
const field=(name,node,cls)=>{const l=el('label',cls,name);node.setAttribute('aria-label',name.replace(/\s*\*$/,''));l.append(node);return {label:l,node}};
/* Searchable ENUM: one label holds the search field (collapsed to the shared magnifier) and the select it filters. */
function enumField(name,searchHint,cls){const l=el('label','uniforms-enum'+(cls?' '+cls:'')),search=el('input'),select=el('select');search.type='search';search.placeholder='Buscar…';search.setAttribute('aria-label',searchHint);select.setAttribute('aria-label',name.replace(/\s*\*$/,''));l.append(el('span','uniforms-enum-label',name),search,select);return {label:l,search,select}}
const date=field('Data *',el('input'));const dateInput=date.node;dateInput.type='date';dateInput.required=true;dateInput.addEventListener('change',()=>pintarAvisosEpi());
const collabEnum=enumField('Colaborador *','Buscar colaborador'),collabSearch={node:collabEnum.search},collab={label:collabEnum.label,node:collabEnum.select};collab.node.required=true;
const jobField=field('Cargo',el('input'));jobField.node.readOnly=true;jobField.node.placeholder='Selecione o colaborador';
const statusField=field('Situação do colaborador',el('input'));statusField.node.readOnly=true;statusField.node.placeholder='—';
const typeField=field('Tipo *',el('select'));typeField.node.required=true;typeField.node.add(new Option('Selecione',''));D.types.forEach(t=>typeField.node.add(new Option(t.id,t.id)));
const origin=field('Movimentação de origem',el('select'));
const picker=el('div','uniforms-wide uniforms-picker');const pickerSearch=field('Uniformes * — buscar e selecionar',el('input'));pickerSearch.node.type='search';pickerSearch.node.placeholder='Buscar uniforme…';const pickerList=el('div','uniforms-options');pickerList.setAttribute('role','group');pickerList.setAttribute('aria-label','Uniformes disponíveis');const pickerNote=el('p','profiles-note uniforms-picker-note'),showAllWrap=el('label','profiles-choice uniforms-showall'),showAll=el('input');showAll.type='checkbox';showAllWrap.append(showAll,el('span',null,'Mostrar todos os uniformes (entrega fora da referência do cargo)'));showAll.onchange=()=>renderPicker();
picker.append(pickerSearch.label,pickerNote,showAllWrap,pickerList);
const reference=el('div','uniforms-wide uniforms-reference');
const items=el('div','uniforms-wide uniforms-items');
/* Bloco 07b: entrega acima do máximo do cargo — só o administrador grava, com o motivo (fica no lançamento e na auditoria). */
const excecao=el('div','uniforms-wide uniforms-excecao'),excecaoTexto=el('p','profiles-note'),excecaoCampo=field('Motivo da entrega acima do máximo *',el('textarea'));excecao.hidden=true;excecaoCampo.node.maxLength=500;excecaoCampo.node.dataset.textoLivre='1';excecao.append(excecaoTexto,excecaoCampo.label);
function paintExcecao(){const lista=excessosDoRascunho();excecao.hidden=!lista.length;excecaoCampo.label.hidden=!data.podeAutorizarExcecao;if(!lista.length)return;
 excecaoTexto.textContent=lista.map(e=>e.message).join(' ')+(data.podeAutorizarExcecao?' Como administrador, você pode autorizar: informe o motivo.':' Só um administrador autoriza entrega acima do máximo. Ajuste a quantidade ou peça a um administrador.')}
const formError=el('p','uniforms-wide profiles-error');formError.setAttribute('role','alert');const formStatus=el('p','uniforms-wide profiles-note');formStatus.setAttribute('role','status');
const cancelEdit=button('Cancelar',()=>{resetForm();formStatus.textContent='Lançamento descartado.'},'btn secondary footer-cancel-accent');const saveButton=el('button','btn','Salvar');saveButton.type='submit';
/* As etapas: cada uma é um quadro do padrão; a revisão é refeita ao entrar nela. O anel (CicluzStepper) nasce na primeira abertura. */
const ETAPAS=['Quem e o quê','Peças','Revisar e salvar'];
const quadroEtapa=(titulo,...nos)=>{const f=el('fieldset','compras-fieldset compras-largo');f.append(el('legend',null,titulo),...nos);return f};
const etapaQuem=el('div','compras-etapa'),etapaPecas=el('div','compras-etapa'),etapaRevisao=el('div','compras-etapa');
etapaQuem.append(quadroEtapa('Quem e o quê',date.label,collab.label,jobField.label,statusField.label,typeField.label,origin.label));
etapaPecas.append(quadroEtapa('Peças',reference,picker,items,excecao));
const etapasDoForm=[etapaQuem,etapaPecas,etapaRevisao];etapasDoForm.forEach((e,k)=>{e.setAttribute('role','group');e.setAttribute('aria-label','Etapa '+(k+1)+' de 3: '+ETAPAS[k])});
const caixaDoAnel=el('div','compras-largo stepper-caixa'),navEtapas=el('div','compras-form-rodape compras-etapas-nav');
const voltarEtapa=button('Voltar',()=>irEtapa(etapaAtual-1),'btn secondary footer-cancel-accent form-back-action');voltarEtapa.insertAdjacentHTML('beforeend','<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>');
const avancarEtapa=button('Avançar',()=>{const falta=errosDaEtapa(etapaAtual);if(falta){formError.textContent=falta;window.CicluzComprasUI?.sinalizarObrigatorios?.(etapasDoForm[etapaAtual]);return}irEtapa(etapaAtual+1)},'btn form-next-action');
let etapaAtual=0,anel=null;
form.append(formTitle,caixaDoAnel,etapaQuem,etapaPecas,etapaRevisao,formError,formStatus,navEtapas);
/* O que faltava some assim que a pessoa mexe no lançamento (o Avançar confere de novo). */
form.addEventListener('change',()=>{formError.textContent=''});
/* Cada erro na etapa em que se corrige: data, colaborador e tipo na 1ª; as peças (quantidade, valor, devolução e o máximo do cargo) na 2ª. */
const ETAPA_DO_CAMPO={date:0,collaborator:0,type:0};
function errosPorEtapa(){const erros=S.validateMovement(lerMovimento(),data,D.uniforms).map(x=>({etapa:ETAPA_DO_CAMPO[x.field]??1,texto:x.message}));
 const acima=excessosDoRascunho();if(acima.length){if(!data.podeAutorizarExcecao)erros.push({etapa:1,texto:acima.map(x=>x.message).join(' ')+' Só um administrador autoriza entrega acima do máximo.'});else if(excecaoCampo.node.value.trim().length<10)erros.push({etapa:1,texto:'Informe o motivo da entrega acima do máximo (pelo menos 10 letras).'})}return erros}
const errosDaEtapa=k=>errosPorEtapa().filter(x=>x.etapa===k).map(x=>x.texto).join(' ');
function irEtapa(i){etapaAtual=Math.max(0,Math.min(ETAPAS.length-1,i));const ultima=etapaAtual===ETAPAS.length-1;if(ultima)pintarRevisao();
 etapasDoForm.forEach((e,k)=>{e.style.display=k===etapaAtual?'':'none'});anel?.update(ETAPAS.map(label=>({label})),etapaAtual);formError.textContent='';
 /* Voltar a partir da 2ª; Salvar na última (e em qualquer uma, editando); Avançar até a penúltima. */
 navEtapas.replaceChildren(...[etapaAtual>0&&voltarEtapa,cancelEdit,(ultima||draft.editingId)&&saveButton,!ultima&&avancarEtapa].filter(Boolean));
 if(form._ed){window.CicluzComprasUI?.subirAoTopo?.(caixaDoAnel,form);etapasDoForm[etapaAtual].querySelector('input:not([type=checkbox]):not([readonly]),select')?.focus({preventScroll:true})}}
function pintarRevisao(){const U=window.CicluzComprasUI;if(!U)return;const m=lerMovimento(),venda=m.type==='VENDIDO';
 const pecas=m.items.map(i=>[uniformName(i.uniformId),i.quantity+' un.'+(venda&&i.unitPrice?' × '+money(i.unitPrice)+' = '+money(i.unitPrice*i.quantity):'')]);
 if(venda)pecas.push(['Valor total da venda',money(S.saleTotal(m))]);if(excecaoCampo.node.value.trim()&&!excecao.hidden)pecas.push(['Motivo da entrega acima do máximo',excecaoCampo.node.value.trim()]);
 /* O colaborador vem de um seletor com busca, que a leitura genérica da etapa não entende: os dois blocos são montados aqui. */
 const texto=s=>s.node.selectedOptions?.[0]?.value?s.node.selectedOptions[0].text:'';
 const quem=[['Data',m.date?dateBR(m.date):''],['Colaborador',texto(collab)],['Cargo',jobField.node.value],['Situação do colaborador',statusField.node.value],['Tipo',texto(typeField)],...(m.type==='DEVOLVIDO'?[['Movimentação de origem',texto(origin)]]:[])];
 const bloco=(n,titulo,linhas,vazio)=>{const q=el('fieldset','compras-fieldset compras-revisao');q.append(el('legend',null,n+' · '+titulo),U.listaDaRevisao(linhas,vazio));return U.quadroComEditar(q,titulo,()=>irEtapa(n-1))};
 etapaRevisao.replaceChildren(el('p','profiles-note','Confira o lançamento antes de salvar. Para corrigir, toque em Editar no bloco.'),bloco(1,ETAPAS[0],quem.filter(x=>x[1])),bloco(2,ETAPAS[1],pecas,'Nenhuma peça escolhida'))}
/* A janela do lançamento no padrão de referência: o cabeçalho na cor da tela, o cartão de etapas com o anel por cima dele. */
function abrirGuia(titulo,etapa){avisoSalvo.hidden=true;openEditor(form,titulo,resetForm);form._ed?.d.classList.add('compras-dialog','largo','compras-form-padrao');
 if(!anel&&window.CicluzStepper){anel=window.CicluzStepper.create({layout:'anel',steps:ETAPAS.map(label=>({label})),current:etapa,label:'Etapas do lançamento de uniforme',podeIr:i=>!!draft.editingId||i<=etapaAtual||errosPorEtapa().every(x=>x.etapa>=i),vigiar:form,onSelect:i=>irEtapa(i)});caixaDoAnel.replaceChildren(anel.el)}
 window.CicluzComprasUI?.topoDoCartao?.(form);irEtapa(etapa)}
/* O aviso do que foi salvo fica na página (a janela fecha ao salvar), acima do histórico. */
const avisoSalvo=el('p','profiles-note uniformes-aviso-salvo');avisoSalvo.setAttribute('role','status');avisoSalvo.hidden=true;
const history=el('div','uniforms-history');launch.append(form,avisoSalvo,history);soJanela(form,'Dados do lançamento',formTitle);
function novoLancamento(){resetForm();abrirGuia('Novo lançamento de uniforme',0)}

/* Draft: selected uniforms keep their own quantity and price text while typing. */
let draft={editingId:null,items:new Map()};
function resetForm(){closeEditor(form);draft={editingId:null,items:new Map()};formTitle.textContent='Novo lançamento';dateInput.value=today();collabSearch.node.value='';collab.node.value='';typeField.node.value='';origin.node.value='';pickerSearch.node.value='';excecaoCampo.node.value='';formError.textContent='';renderForm();irEtapa(0)}
function editingMovement(){return draft.editingId?data.movements.find(m=>m.id===draft.editingId):null}
function currentTotals(){return S.totals(data,D.uniforms.map(u=>u.id))}
/* Balance available to the draft: an edited outflow gives its own quantity back. */
function available(uniformId,t=currentTotals()){const own=editingMovement();let n=t[uniformId].balance;if(own&&own.status!=='CANCELADO')for(const i of own.items)if(i.uniformId===uniformId)n+=own.type==='DEVOLVIDO'?-i.quantity:i.quantity;return n}
function returnLimit(uniformId){const c=collab.node.value;return origin.node.value?S.returnable(data.movements,origin.node.value,uniformId,draft.editingId):S.held(data.movements,c,uniformId,draft.editingId)}

function renderCollaborators(){const q=fold(collabSearch.node.value),selected=collab.node.value;collab.node.replaceChildren(new Option('Selecione o colaborador',''));for(const c of collaborators()){if(c.id!==selected&&!fold(c.name+' '+c.jobName).includes(q))continue;collab.node.add(new Option(c.name+(c.status==='ATIVO'?'':' ('+c.situacaoTexto.toLowerCase()+')'),c.id))}
 /* An edited movement may reference a collaborator no longer in the list; keep it selectable. */
 const own=editingMovement();if(own&&!collaboratorById(own.collaboratorId)&&own.collaboratorId===selected)collab.node.add(new Option(own.collaboratorName+' (preservado)',own.collaboratorId));collab.node.value=selected}
function renderCollaboratorInfo(){const c=collaboratorById(collab.node.value),own=editingMovement();const job=c?jobFor(c):null;jobField.node.value=c?(job?.name||c.jobName||'Não informado'):own&&own.collaboratorId===collab.node.value?own.jobName||'':'';const active=c?c.active:own&&own.collaboratorId===collab.node.value?own.collaboratorActive:null;statusField.node.value=active===null?'':c?c.situacaoTexto:active?'Ativo':'Inativo';statusField.label.classList.toggle('is-inactive',active===false)}
function renderOrigins(){const isReturn=typeField.node.value==='DEVOLVIDO';origin.label.hidden=!isReturn;if(!isReturn){origin.node.value='';return}const selected=origin.node.value,list=collab.node.value?S.returnOrigins(data.movements,collab.node.value,draft.editingId):[];origin.node.replaceChildren(new Option(list.length?'Sem vínculo — limitar ao total retirado pelo colaborador':'Nenhuma retirada anterior deste colaborador',''));for(const m of list.sort((a,b)=>b.date.localeCompare(a.date)))origin.node.add(new Option(dateBR(m.date)+' · '+m.type+' · '+m.items.map(i=>uniformName(i.uniformId).split(' - ').pop()+' ×'+i.quantity).join(', '),m.id));origin.node.value=list.some(m=>m.id===selected)?selected:''}
function allowedUniforms(){if(typeField.node.value==='DEVOLVIDO'&&origin.node.value){const m=data.movements.find(x=>x.id===origin.node.value);return new Set(m?m.items.map(i=>i.uniformId):[])}return null}
/* Bloco 07b: peça sem tamanho e vínculo do cargo pelas regras do servidor (dist/dp/uniformes-cargo-regras.js). */
const RC=window.CicluzUniformCargo,piece=n=>RC.semTamanho(n);
function vinculoDe(c){if(!c)return null;const job=jobFor(c);/* O kit da vaga (ficha da vaga, 0071) substitui o do cargo para quem está no posto, como na trava do servidor. */return RC.vinculoDaPessoa(data.references,data.vacancyReferences||{},c.postoId||null,c.jobKey||job?.key||null,job?.full||c.jobName||null)}
function excessosDoRascunho(){const c=collaboratorById(collab.node.value),type=typeField.node.value;if(!c||type!=='ENTREGUE'||!draft.items.size)return [];
 const mov={id:draft.editingId||'rascunho',date:dateInput.value,collaboratorId:c.id,type,status:'ATIVO',items:[...draft.items].map(([uniformId,v])=>({uniformId,quantity:Number(v.quantity)||0}))};
 return RC.excessos(mov,data.movements,vinculoDe(c),D.uniforms,editingMovement())}
/* Referenced pieces of the selected collaborator's cargo; null when there is no reference (nothing is invented) or for returns. */
function jobPieces(){if(typeField.node.value==='DEVOLVIDO')return null;const v=vinculoDe(collaboratorById(collab.node.value));return v?new Set(v.items.map(r=>piece(uniformName(r.uniformId)))):null}
function renderPicker(){const q=fold(pickerSearch.node.value),allowed=allowedUniforms(),t=currentTotals();pickerList.replaceChildren();let shown=0;const jp=jobPieces(),c=collaboratorById(collab.node.value);
 showAllWrap.hidden=!jp;const filter=jp&&!showAll.checked?jp:null;
 pickerNote.textContent=!c?'Selecione o colaborador para ver as peças do cargo.':typeField.node.value==='DEVOLVIDO'?'Devolução: todos os uniformes, limitados ao que o colaborador retirou.':jp?(filter?'Mostrando as peças previstas para o cargo '+(vinculoDe(c)?.jobName||'')+' (todos os tamanhos).':'Mostrando todos os uniformes, inclusive fora da referência do cargo.'):'Sem referência de uniformes para este cargo: todos os uniformes são exibidos. Vincule em Gestão de Pessoas › Cadastros → DES - Tipos de Uniforme (Vínculo com cargo).';
 for(const u of D.uniforms){if(u.active===false&&!draft.items.has(u.id))continue;if(allowed&&!allowed.has(u.id)&&!draft.items.has(u.id))continue;if(filter&&!filter.has(piece(u.name))&&!draft.items.has(u.id))continue;if(q&&!fold(u.name+' '+u.category).includes(q))continue;
  /* Mesma linha do cadastro DES - Tipos de Uniforme (ícone da peça, nome, categoria · grupo), com a caixa de marcar à esquerda do ícone (19/11/2026, Rodrigo). */
  const check=el('input');check.type='checkbox';check.className='compras-hier-caixa';check.value=u.id;check.checked=draft.items.has(u.id);check.setAttribute('aria-label','Selecionar '+u.name);check.onclick=e=>e.stopPropagation();check.onchange=()=>{if(check.checked)draft.items.set(u.id,{quantity:'1',price:moneyInput(data.stock[u.id]?.price)});else draft.items.delete(u.id);renderItems()};
  const info=t[u.id].configured||t[u.id].balance!==0?'Saldo '+available(u.id,t):'Estoque não configurado',cu=window.CicluzComprasUI,desenho=window.CicluzUniformTypes?.iconeDaPeca(u)||ICON.shirt;
  const row=cu?cu.linhaLista({icone:desenho,titulo:u.name,detalhe:u.category+' · grupo '+u.family,direita:el('span','account-list-state',info),aoClicar:()=>check.click()}):el('label','compras-linha');if(!cu)row.append(el('span',null,u.name));row.classList.add('uniforms-escolha');row.prepend(check);pickerList.append(row);shown++}
 if(!shown)pickerList.append(el('p','profiles-note',allowed?'Nenhum uniforme desta movimentação corresponde à busca.':'Nenhum uniforme encontrado.'))}
/* Bloco 07b: o boneco (dist/dp/uniformes-boneco.js) ocupa o lugar da lista "Referência do cargo": previsto × com o colaborador,
   % entregue, última entrega, e escolher a peça, o tamanho e o número preenche a lista abaixo (nada grava antes do Salvar). */
function renderReference(){reference.replaceChildren();const c=collaboratorById(collab.node.value);if(!c||!window.CicluzUniformBoneco)return;const job=jobFor(c),tipo=typeField.node.value;
 reference.append(window.CicluzUniformBoneco.painel({pessoaId:c.id,cargoNome:job?.name||c.jobName||'',vinculo:vinculoDe(c),movements:data.movements,pecas:D.uniforms,skipId:draft.editingId,selecao:draft.items,
  podeEntregar:!!data.podeEditar&&tipo!=='DEVOLVIDO'&&tipo!=='DESCARTADO',podeAutorizar:!!data.podeAutorizarExcecao,icone:u=>(u&&window.CicluzUniformTypes?.iconeDaPeca(u))||ICON.shirt,
  aoEscolher:mudancas=>{for(const {id,quantidade} of mudancas){if(!quantidade)draft.items.delete(id);else draft.items.set(id,{quantity:String(quantidade),price:draft.items.get(id)?.price??moneyInput(data.stock[id]?.price)})}
   if(!typeField.node.value)typeField.node.value='ENTREGUE';renderOrigins();renderPicker();renderReference();renderItems()}}))}
function renderItems(){paintExcecao();items.replaceChildren();const type=typeField.node.value,priced=type==='VENDIDO',isReturn=type==='DEVOLVIDO';
 if(!draft.items.size){items.append(el('p','profiles-note','Nenhum uniforme selecionado. Cada uniforme escolhido recebe sua própria quantidade.'));return}
 const wrap=el('div','uniforms-table-wrap'),table=el('table','uniforms-table uniforms-items-table'),thead=el('thead'),hr=el('tr');for(const h of ['Uniforme',isReturn?'Limite de devolução':'Saldo disponível','Quantidade',...(priced?['Valor unitário','Subtotal']:[]),''])hr.append(el('th',null,h));thead.append(hr);table.append(thead);const tbody=el('tbody'),t=currentTotals();
 const total=el('output','uniforms-total');
 function refreshTotal(){let sum=0,missing=false;for(const [,v] of draft.items){const p=cents(v.price),q=Number(v.quantity);if(p&&Number.isInteger(q)&&q>0)sum+=p*q;else missing=true}total.textContent='Valor total da venda: '+money(sum)+(missing?' (itens sem valor ou quantidade)':'')}
 for(const [id,v] of draft.items){const tr=el('tr');tr.append(el('td',null,uniformName(id)));const limit=isReturn?(collab.node.value?returnLimit(id):0):available(id,t);tr.append(el('td',null,isReturn?String(Math.max(limit,0)):t[id].configured||limit>0?String(Math.max(limit,0)):'Não configurado'));
  const qtd=el('input');qtd.type='number';qtd.min='1';qtd.step='1';qtd.inputMode='numeric';qtd.value=v.quantity;qtd.setAttribute('aria-label','Quantidade de '+uniformName(id));qtd.addEventListener('keydown',e=>{if(['e','E','+','-','.',','].includes(e.key))e.preventDefault()});const qCell=el('td'),stepper=el('div','uniforms-stepper');const max=isReturn?Math.max(limit,0):t[id].configured?Math.max(limit,0):Infinity;
  const minus=iconButton('Diminuir quantidade de '+uniformName(id),'M5 12h14',()=>step(-1)),plus=iconButton('Aumentar quantidade de '+uniformName(id),ICON.plus,()=>step(1));
  const dev=isReturn?linhaDevolucao(id,v,hr.children.length):null;
  function paintSteps(){const n=parseInt(qtd.value,10)||0;minus.disabled=n<=1;plus.disabled=n>=max;dev?.atualizar()}
  function step(d){const n=Math.max(1,Math.min(max===Infinity?Number.MAX_SAFE_INTEGER:Math.max(max,1),(parseInt(qtd.value,10)||0)+d));qtd.value=String(n);v.quantity=qtd.value;paintSub();paintSteps();paintRef();paintExcecao();renderReference()}
  stepper.append(minus,qtd,plus);qCell.append(stepper);tr.append(qCell);
  const refNote=el('small','uniforms-ref-note');tr.firstChild.append(refNote);
  function paintRef(){refNote.textContent='';if(type!=='ENTREGUE')return;const v=vinculoDe(collaboratorById(collab.node.value));if(!v)return;const g=piece(uniformName(id)),e=excessosDoRascunho().find(x=>x.grupo===g);
   if(e)refNote.textContent=e.maximo?'Acima do máximo do cargo ('+e.maximo+').':'Fora do vínculo do cargo.'}
  let sub;if(priced){const price=el('input');price.type='text';price.inputMode='numeric';price.dataset.money='true';price.placeholder='R$ 0,00';price.value=v.price;price.setAttribute('aria-label','Valor unitário de '+uniformName(id));const pCell=el('td');pCell.append(price);tr.append(pCell);sub=el('td','uniforms-num');tr.append(sub);price.addEventListener('input',()=>{v.price=price.value;paintSub()})}
  function paintSub(){if(!sub)return;const p=cents(v.price),q=Number(v.quantity);sub.textContent=p&&Number.isInteger(q)&&q>0?money(p*q):'—';refreshTotal()}
  qtd.addEventListener('input',()=>{v.quantity=qtd.value;paintSub();paintSteps();paintRef();paintExcecao();renderReference()});paintSub();paintSteps();paintRef();
  const rm=el('td');rm.append(iconButton('Remover '+uniformName(id),ICON.trash,()=>{draft.items.delete(id);renderPicker();renderItems()},'is-danger'));tr.append(rm);tbody.append(tr);if(dev)tbody.append(dev)}
 {const heads=[...hr.children].map(h=>h.textContent);for(const r of tbody.rows)if(!r.classList.contains('uniformes-devolucao-linha'))[...r.cells].forEach((c,i)=>{if(heads[i])c.dataset.label=heads[i]})}table.append(tbody);wrap.append(table);items.append(wrap,avisosEpi);pintarAvisosEpi();if(priced){refreshTotal();items.append(total);if([...draft.items.keys()].some(id=>!Number.isInteger(data.stock[id]?.price)))items.append(el('p','profiles-note','Valores unitários sem cadastro podem ser informados aqui; configure o preço padrão em Controle de Estoque.'))}}
/* Bloco 07d: na entrega e na venda, aviso por peça EPI sem CA, com CA vencido ou vencendo na data. Só avisa (Marco, 08/12/2026). */
const avisosEpi=el('div','uniformes-epi-avisos-lugar');avisosEpi.setAttribute('role','status');
function pintarAvisosEpi(){const q=EPI()?.quadroDeAvisos(EPI().avisos(typeField.node.value,[...draft.items.keys()],dateInput.value,uniformById.get,id=>data.stock[id]?.ca));avisosEpi.replaceChildren(...(q?[q]:[]))}
/* Bloco 07c: na devolução, cada peça ganha o estado, o destino, o motivo e a contestação (dist/dp/uniformes-devolucao-tela.js). */
const originMovement=()=>origin.node.value?data.movements.find(m=>m.id===origin.node.value)||null:null;
function linhaDevolucao(id,v,colunas){const tr=el('tr','uniformes-devolucao-linha'),td=el('td');td.colSpan=colunas;const salvo=editingMovement()?.items.find(i=>i.uniformId===id&&i.estado)||null;
 const campos=window.CicluzUniformDevolucaoTela.campos({item:v,nome:uniformName(id),origem:originMovement(),salvo,aoMudar:()=>{formError.textContent=''}});td.append(campos);tr.append(td);tr.atualizar=campos.atualizar;return tr}
function renderForm(){if(!dateInput.value)dateInput.value=today();renderCollaborators();renderCollaboratorInfo();renderOrigins();renderPicker();renderReference();renderItems();saveButton.disabled=loadError}
collabSearch.node.addEventListener('input',renderCollaborators);
collab.node.addEventListener('change',()=>{renderCollaboratorInfo();renderOrigins();renderPicker();renderReference();renderItems()});
typeField.node.addEventListener('change',()=>{renderOrigins();renderPicker();renderReference();renderItems()});
origin.node.addEventListener('change',()=>{const allowed=allowedUniforms();if(allowed)for(const id of [...draft.items.keys()])if(!allowed.has(id))draft.items.delete(id);renderPicker();renderItems()});
pickerSearch.node.addEventListener('input',renderPicker);

/* O lançamento como vai ao servidor, lido do formulário (o Salvar e a conferência de cada etapa). */
function lerMovimento(){const own=editingMovement(),type=typeField.node.value;
 return {id:own?.id||newId(),...(own?{versao:own.versao}:{}),date:dateInput.value,collaboratorId:collab.node.value,type,returnOf:type==='DEVOLVIDO'&&origin.node.value?origin.node.value:null,status:own?'CORRIGIDO':'ATIVO',
  items:[...draft.items].map(([uniformId,v])=>({uniformId,quantity:Number(v.quantity),...(type==='VENDIDO'?{unitPrice:cents(v.price)}:{}),...(type==='DEVOLVIDO'&&origin.node.value?{returnOf:origin.node.value}:{}),
   ...(type==='DEVOLVIDO'?{estado:v.estado||null,destino:v.estado==='nao_devolvido'?null:v.destino||null,motivo:String(v.motivo||'').trim()||null,contestacao:String(v.contestacao||'').trim()||null}:{})}))}}
form.onsubmit=async e=>{e.preventDefault();formError.textContent='';formStatus.textContent='';
 const own=editingMovement(),movement=lerMovimento();
 /* As mesmas regras do servidor, antes de enviar: o erro aparece com o nome da peça e sem esperar a rede. Com erro, o lançamento volta
    à primeira etapa que tem erro e mostra o que falta nela. */
 const erros=errosPorEtapa();if(erros.length){const k=Math.min(...erros.map(x=>x.etapa));irEtapa(k);formError.textContent=erros.filter(x=>x.etapa===k).map(x=>x.texto).join(' ');return}
 if(excessosDoRascunho().length)movement.excecaoMotivo=excecaoCampo.node.value.trim();
 saveButton.disabled=true;const r=await API().gravarMovimento(movement);saveButton.disabled=false;
 if(r.erro){formError.textContent=r.erro+' O formulário foi mantido.';return}aplicar(r.estado);const salvo=data.movements.find(m=>m.id===r.id)||movement;
 const message=(own?'Lançamento corrigido':'Lançamento salvo')+': '+salvo.type+' · '+salvo.items.map(i=>uniformName(i.uniformId)+' ×'+i.quantity).join(', ')+'.';resetForm();renderHistory();avisoSalvo.textContent=message;avisoSalvo.hidden=false;if(RECEIPT_TYPES.has(salvo.type))avisoSalvo.append(' ',button('Ver comprovante',()=>receiptDialog(salvo),'btn'))};

function editMovement(m){if(m.status==='CANCELADO')return;selectTab('launch');draft={editingId:m.id,items:new Map(m.items.map(i=>[i.uniformId,{quantity:String(i.quantity),price:moneyInput(i.unitPrice),estado:i.estado||null,destino:i.destino||null,motivo:i.motivo||null,contestacao:i.contestacao||null}]))};formTitle.textContent='Editar lançamento de '+dateBR(m.date);dateInput.value=m.date;collabSearch.node.value='';collab.node.value='';renderCollaborators();collab.node.value=m.collaboratorId;if(collab.node.value!==m.collaboratorId){collab.node.add(new Option(m.collaboratorName+' (preservado)',m.collaboratorId));collab.node.value=m.collaboratorId}typeField.node.value=m.type;excecaoCampo.node.value=m.excecaoMotivo||'';renderForm();if(m.type==='DEVOLVIDO'){origin.node.value=m.returnOf||'';renderPicker();renderItems()}formError.textContent='';formStatus.textContent='Editando: ao salvar, o lançamento fica marcado como corrigido e a versão anterior é preservada nos detalhes.';/* Editando, abre na revisão: tudo à vista, o anel leva a qualquer etapa. */abrirGuia(formTitle.textContent,2)}

/* ---------- Seção 1: histórico ---------- */
/* Desde 10/12/2026 (telas do DP mais ricas, pedido do Marco) o resumo, o colaborador em destaque (bonequinho e histórico da pessoa) e
   o histórico com filtros são React (servidor/telas-site, src/telas/uniformes/Entrega.tsx, dentro de .uniforms-history); as janelas
   (lançamento, detalhes, comprovante e cancelar) continuam daqui, publicadas em window.CicluzUniformLancamento. */
function collaboratorActive(m){const c=collaboratorById(m.collaboratorId);return c?c.active:m.collaboratorActive!==false}
const RECEIPT_TYPES=new Set(['ENTREGUE','VENDIDO','DEVOLVIDO']),RECEIPT_ICON='M7 3h10v18l-2.5-1.5L12 21l-2.5-1.5L7 21zM10 8h4M10 12h4';
/* Bloco 07b: a entrega vira termo de responsabilidade (ESP §3 e §4.3): peças, quantidades, valor de venda e a autorização de desconto.
   Cláusula: rascunho do bloco 07b (Marco, 07/12/2026) — confirmar com o contador antes de colher assinaturas. */
const TERMO_CLAUSULA='Declaro que recebi as peças acima, em perfeito estado, para uso exclusivo no trabalho, e que devo devolvê-las ao fim do contrato ou quando a empresa pedir. Autorizo, nos termos do art. 462, §1º, da CLT, o desconto em folha ou na rescisão do valor de venda informado acima, de acordo com o regimento interno, em caso de peça não devolvida ou devolvida danificada por mau uso.';
function termoLines(m){const venda=id=>data.stock[id]?.price;let total=0,falta=false;
 const linhas=m.items.flatMap(i=>{const p=venda(i.uniformId);if(Number.isInteger(p))total+=p*i.quantity;else falta=true;return ['• '+uniformName(i.uniformId)+' — '+i.quantity+' un.'+(Number.isInteger(p)?' × '+money(p)+' = '+money(p*i.quantity):' (valor de venda não cadastrado)'),...epiLinhas(i)]});
 return ['Termo de responsabilidade — entrega de uniforme'+(m.status==='CANCELADO'?' (LANÇAMENTO CANCELADO)':''),'Colaborador: '+m.collaboratorName,'Cargo: '+(m.jobName||'—'),'Data da entrega: '+dateBR(m.date),'Peças e valor de venda:',...linhas,'Valor de venda total: '+money(total)+(falta?' (sem as peças sem valor cadastrado)':''),
  ...(m.excecaoMotivo?['Entrega acima do máximo do cargo, autorizada por um administrador: '+m.excecaoMotivo]:[]),TERMO_CLAUSULA,m.termoAssinadoEm?'Termo assinado em '+dateBR(m.termoAssinadoEm):'Termo ainda não assinado','Lançamento: '+m.id.slice(0,8)]}
/* Bloco 07c: estado, destino, motivo, contestação e o valor sugerido de cada peça devolvida (a antiga, sem estado, não tem). */
/* Bloco 07d: abaixo da peça EPI, o nº do CA (o do cadastro da peça hoje). */
const epiLinhas=i=>EPI()?EPI().linhas(uniformById.get(i.uniformId),data.stock[i.uniformId]?.ca):[];
const devolucaoLinhas=(m,i)=>m.type==='DEVOLVIDO'&&window.CicluzUniformDevolucaoTela?CicluzUniformDevolucaoTela.linhas(i,m.returnOf?data.movements.find(x=>x.id===m.returnOf)||null:null,money):[];
function receiptLines(m){if(m.type==='ENTREGUE')return termoLines(m);return ['Comprovante de '+({ENTREGUE:'entrega',VENDIDO:'venda',DEVOLVIDO:'devolução'})[m.type]+' de uniforme'+(m.status==='CANCELADO'?' (LANÇAMENTO CANCELADO)':''),'Colaborador: '+m.collaboratorName,'Cargo: '+(m.jobName||'—'),'Data: '+dateBR(m.date),'Peças:',...m.items.flatMap(i=>['• '+uniformName(i.uniformId)+' — '+i.quantity+' un.',...(m.type==='VENDIDO'?epiLinhas(i):[]),...devolucaoLinhas(m,i)]),...(m.type==='VENDIDO'?['Valor total: '+money(S.saleTotal(m))]:[]),'Lançamento: '+m.id.slice(0,8)]}
function printReceipt(m){const fr=el('iframe');fr.title='Impressão do comprovante';fr.className='uniforms-print-frame';const esc=x=>String(x).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
 fr.srcdoc='<!doctype html><meta charset="utf-8"><title>Comprovante</title><body style="font:14px Arial;margin:32px">'+receiptLines(m).map(l=>'<p>'+esc(l)+'</p>').join('')+'<p style="margin-top:48px">Assinatura do colaborador: ______________________________</p></body>';
 fr.onload=()=>{try{fr.contentWindow.print()}finally{setTimeout(()=>fr.remove(),60000)}};document.body.append(fr)}
function receiptDialog(m){dialog('Comprovante — '+m.collaboratorName,(f,form)=>{const box=el('div','uniforms-receipt');for(const l of receiptLines(m))box.append(el('p',null,l));
  form.append(box,el('p','profiles-note',m.type==='ENTREGUE'?'Imprima, colha a assinatura do colaborador e marque abaixo a data em que ele assinou. O termo assinado em PDF na pasta do colaborador entra quando o armazenamento de arquivos estiver pronto. Fica disponível também na ficha do colaborador e em Documentações.':'Comprovante gerado a partir do lançamento; para valer como recibo, imprima e colha a assinatura. Fica disponível também na ficha do colaborador e em Documentações.'));
  if(m.type==='ENTREGUE'&&m.status!=='CANCELADO'&&data.podeEditar)form.append(termoAssinado(m,box));
  const p=window.CicluzPeople?.byId(m.collaboratorId),tools=el('div','people-banner-tools');tools.append(button('Imprimir',()=>printReceipt(m)),button('Compartilhar no WhatsApp',()=>openExternal('https://wa.me/'+(p?.whatsapp?'55'+p.whatsapp:'')+'?text='+encodeURIComponent(receiptLines(m).join('\n'))),'btn'));form.append(tools)},null)}
/* Data em que o colaborador assinou o termo (vai ao servidor; sem ela, nenhum desconto de uniforme vale). */
function termoAssinado(m,box){const area=el('div','uniforms-termo'),aviso=el('p','profiles-error');aviso.setAttribute('role','alert');
 const pintar=atual=>{area.replaceChildren();if(atual.termoAssinadoEm){area.append(el('p','profiles-note','Termo assinado em '+dateBR(atual.termoAssinadoEm)+'.'),button('Desfazer marcação',()=>enviar(atual,null)),aviso);return}
  const campo=el('input');campo.type='date';campo.value=today();campo.min=atual.date;campo.max=today();campo.setAttribute('aria-label','Data em que o termo foi assinado');const rot=el('label',null,'Data da assinatura');rot.append(campo);
  area.append(rot,button('Marcar termo assinado',()=>enviar(atual,campo.value),'btn'),aviso)};
 async function enviar(atual,dataAssinatura){aviso.textContent='';const r=await API().marcarTermo(atual,dataAssinatura);if(r.erro){aviso.textContent=r.erro;return}aplicar(r.estado);renderHistory();
  const novo=data.movements.find(x=>x.id===atual.id)||atual;box.replaceChildren(...receiptLines(novo).map(l=>el('p',null,l)));pintar(novo)}
 pintar(m);return area}
function renderHistory(){const t=window.CicluzUniformesTelas;if(!t){loadNote.textContent='A tela não carregou por completo. Recarregue a página.';return}t.entrega()}
function describe(m){return dateBR(m.date)+' · '+m.collaboratorName+' · '+m.type+' · '+m.items.map(i=>uniformName(i.uniformId)+' ×'+i.quantity).join(', ')}
/* Lançamento não se exclui (bloco 07a): cancelar mantém o registro no histórico e o servidor guarda quem cancelou e quando. */
function cancelMovement(m){confirmDialog('Cancelar lançamento?','O lançamento '+describe(m)+' continuará no histórico como cancelado e deixará de afetar o estoque.','Confirmar cancelamento',async()=>{const r=await API().cancelarMovimento(m);if(r.erro)return r.erro;aplicar(r.estado);if(draft.editingId===m.id)resetForm();formStatus.textContent='Lançamento cancelado; estoque recalculado.';return null})}
function showDetails(m){dialog('Detalhes do lançamento',(f,form)=>{const dl=el('dl','profiles-info');const [statusText]=STATUS[m.status]||[m.status];const origin=m.returnOf?data.movements.find(x=>x.id===m.returnOf):null;
 for(const [k,v] of [['Data',dateBR(m.date)],['Colaborador',m.collaboratorName],['Situação do colaborador',collaboratorById(m.collaboratorId)?.situacaoTexto||(collaboratorActive(m)?'Ativo':'Inativo')],['Cargo',m.jobName||'Não informado'],['Tipo',m.type],['Status',statusText],...(m.type==='DEVOLVIDO'?[['Origem',origin?describe(origin):m.returnOf?'Movimentação removida':'Sem vínculo']]:[]),['Registrado em',new Date(m.createdAt).toLocaleString('pt-BR')],['Última alteração',new Date(m.updatedAt).toLocaleString('pt-BR')]])dl.append(el('dt',null,k),el('dd',null,v));form.append(dl);
 const wrap=el('div','uniforms-table-wrap'),table=el('table','uniforms-table'),hr=el('tr');for(const h of ['Uniforme','Quantidade',...(m.type==='VENDIDO'?['Valor unitário','Subtotal']:[])])hr.append(el('th',null,h));const thead=el('thead');thead.append(hr);const tbody=el('tbody');for(const i of m.items){const tr=el('tr');tr.append(el('td',null,uniformName(i.uniformId)),el('td','uniforms-num',String(i.quantity)));if(m.type==='VENDIDO')tr.append(el('td','uniforms-num',money(i.unitPrice)),el('td','uniforms-num',money(i.unitPrice*i.quantity)));tbody.append(tr)}table.append(thead,tbody);wrap.append(table);form.append(wrap);
 if(m.type==='DEVOLVIDO')for(const i of m.items){const l=devolucaoLinhas(m,i);if(!l.length)continue;const b=el('div','uniformes-devolucao-detalhe');b.append(el('b',null,uniformName(i.uniformId)),...l.map(x=>el('p',null,x.trim())));form.append(b)}
 if(m.type==='VENDIDO')form.append(el('p','uniforms-total','Valor total da venda: '+money(S.saleTotal(m))));
 form.append(el('p','profiles-note','Cada correção e cancelamento fica registrado no servidor, com quem fez e quando.'))})}

/* ---------- Seção 2: controle de estoque ----------
   Desde 10/12/2026 (telas do DP mais ricas, pedido do Marco) o resumo, os filtros e a tabela são React (servidor/telas-site,
   src/telas/uniformes/Estoque.tsx, dentro de #uniforms-panel-stock); aqui fica só a janela "Configurar" da peça. A tela React
   publica window.CicluzUniformesTelas.estoque(aviso), que esta tela chama para redesenhar. */

function renderStock(aviso){const t=window.CicluzUniformesTelas;if(!t){loadNote.textContent='A tela não carregou por completo. Recarregue a página.';return}t.estoque(aviso||'')}
/* Por peça (bloco 07a): estoque inicial, custo unitário (custo da peça para a empresa, CONV L623) e valor unitário de venda (base do
   desconto, ESP §2.7). Grava no servidor, que confere se o novo estoque inicial não deixa o saldo negativo. */
function configureStock(u){dialog('Configurar '+u.name,f=>{const current=data.stock[u.id]||{};const initial=f('Estoque inicial',el('input'));initial.type='number';initial.min='0';initial.step='1';initial.inputMode='numeric';initial.placeholder='Não configurado';initial.value=Number.isInteger(current.initial)?String(current.initial):'';
 const cost=f('Custo unitário',el('input'));cost.type='text';cost.inputMode='numeric';cost.dataset.money='true';cost.placeholder='Não configurado';cost.value=moneyInput(current.cost);
 const price=f('Valor unitário de venda',el('input'));price.type='text';price.inputMode='numeric';price.dataset.money='true';price.placeholder='Não configurado';price.value=moneyInput(current.price);
 const minimo=f('Estoque mínimo',el('input'));minimo.type='number';minimo.min='0';minimo.step='1';minimo.inputMode='numeric';minimo.placeholder='Sem mínimo';minimo.value=Number.isInteger(current.minimo)?String(current.minimo):'';const notaMin=el('small','uniforms-ref-note','Com o saldo atual igual ou abaixo deste número, o estoque avisa Estoque baixo. Vazio: sem mínimo, sem aviso.');notaMin.id='uniformes-minimo-nota-'+String(u.id).replace(/\W/g,'');minimo.setAttribute('aria-describedby',notaMin.id);(minimo.closest('label')||minimo).after(notaMin);return {initial,cost,price,minimo,ca:EPI()?.campos(f,u,current.ca)||null}},async({initial,cost,price,minimo,ca})=>{
 const raw=initial.value.trim();if(raw!==''&&!/^\d+$/.test(raw))return 'Estoque inicial deve ser um número inteiro a partir de 0, ou vazio para não configurado.';const value=raw===''?null:Number(raw),custo=cost.value.trim()?cents(cost.value):null,unit=price.value.trim()?cents(price.value):null;
 if(cost.value.trim()&&!custo)return 'Informe um custo unitário maior que zero, ou deixe vazio.';if(price.value.trim()&&!unit)return 'Informe um valor unitário maior que zero, ou deixe vazio.';
 const rawMin=minimo.value.trim();if(rawMin!==''&&!/^\d+$/.test(rawMin))return 'Estoque mínimo deve ser um número inteiro a partir de 0, ou vazio para sem mínimo.';
 const lido=ca?EPI().ler(ca):{ca:undefined};if(lido.erro)return lido.erro;
 const r=await API().gravarPeca(u.id,{initial:value,cost:custo,price:unit,minimo:rawMin===''?null:Number(rawMin),ca:lido.ca,versao:data.stock[u.id]?.versao});if(r.erro)return r.erro;aplicar(r.estado);renderStock('Estoque de '+u.name+' atualizado.');return null},'Salvar',()=>{})}

/* Cargos para o vínculo cargo × peça (DES - Tipos de Uniforme): os do cadastro e os que só existem no vínculo ("cargo preservado"). */
function jobsWithStored(){const list=jobCatalog();for(const [key,ref] of Object.entries(data.references))if(!list.some(j=>j.key===key))list.push({key,name:(ref.jobName||key)+' (cargo preservado)',full:ref.jobName||'',cbo:''});return list}

/* ---------- Entrada ---------- */
function showUniforms(tab='launch',opts={}){D.recarregar();document.querySelectorAll('.view').forEach(x=>x.classList.remove('show'));view.classList.add('show');document.getElementById('crumb').textContent=PATH;const t=document.getElementById('title');if(t)t.textContent='Uniformes';carregar();resetForm();selectTab(tabPanels[tab]?tab:'launch');if(opts.collaboratorId){collab.node.value=opts.collaboratorId;collab.node.dispatchEvent(new Event('change'));abrirGuia('Novo lançamento de uniforme',0)}normalizeHeaderActions(view)}
window.showUniforms=showUniforms;
/* Shared with Compras de Uniformes: one store, one set of components. */
/* Bloco 05b: quanto do previsto para o cargo a pessoa já tem (por peça, somando os tamanhos), para o checklist de admissão. Só lê. */
function previstoDoColaborador(personId){load();const c=collaborators().find(x=>x.id===personId),v=vinculoDe(c);if(!v)return {referencia:false,previsto:0,entregue:0};
 const s=RC.situacaoDoCargo(data.movements,c.id,v,D.uniforms);return {referencia:true,previsto:s.previsto,entregue:s.atendido}}
/* Bloco 05c: quantas peças ainda estão com a pessoa (todas as peças e tamanhos), para o checklist da demissão. Só lê. */
function pecasComColaborador(personId){load();return D.uniforms.reduce((a,u)=>a+Math.max(S.held(data.movements,personId,u.id),0),0)}
/* A ficha do colaborador, os comprovantes e os checklists leem a cópia em memória: ela é pedida assim que o cadastro de pessoas
   chega (sessão aberta), para já estar pronta quando essas telas abrirem. */
window.addEventListener('cicluz-pessoas-atualizadas',()=>{if(!carregado)load()});
window.CicluzUniformStore={load,carregar,aplicar,get:()=>data,failed:()=>loadError,carregado:()=>carregado,podeEditar:()=>!!data.podeEditar,jobs:()=>jobsWithStored(),previstoDoColaborador,pecasComColaborador,configurarPeca:id=>{const u=uniformById.get(id);if(u)configureStock(u)}}
window.CicluzUniformReceipt={types:RECEIPT_TYPES,lines:m=>receiptLines(m),open:id=>{load();const m=data.movements.find(x=>x.id===id);if(m)receiptDialog(m)}};;
/* Para a parte React da Entrega (src/telas/uniformes): as ações de cada linha do histórico e o bonequinho só para ver (sem entregar). */
function bonecoDe(personId){load();const c=collaboratorById(personId);if(!c||!window.CicluzUniformBoneco)return null;const job=jobFor(c);
 return window.CicluzUniformBoneco.painel({pessoaId:c.id,cargoNome:job?.name||c.jobName||'',vinculo:vinculoDe(c),movements:data.movements,pecas:D.uniforms,skipId:null,selecao:new Map(),podeEntregar:false,podeAutorizar:false,icone:u=>window.CicluzUniformTypes?.iconeDaPeca(u)||ICON.shirt,aoEscolher:()=>{}})}
const doId=id=>data.movements.find(x=>x.id===id);
window.CicluzUniformLancamento={novo:()=>{selectTab('launch');novoLancamento()},novoPara:id=>showUniforms('launch',{collaboratorId:id}),colaboradores:()=>collaborators(),ativo:m=>collaboratorActive(m),boneco:bonecoDe,
 detalhes:id=>{const m=doId(id);if(m)showDetails(m)},comprovante:id=>{const m=doId(id);if(m)receiptDialog(m)},temComprovante:t=>RECEIPT_TYPES.has(t),editar:id=>{const m=doId(id);if(m)editMovement(m)},cancelar:id=>{const m=doId(id);if(m)cancelMovement(m)}};
window.CicluzUniformUI={openExternal,el,button,iconButton,svg,ICON,fold,newId,money,moneyInput,cents,dateBR,today,enumField,dialog,confirmDialog,openEditor,closeEditor,blocoIcone,previaIcone,botaoSituacao,soJanela,quadroHistorico,unitPicker,padronizarCampos,campoSituacao,iconize,iconizeActions,uniformName,STATUS};
})();
