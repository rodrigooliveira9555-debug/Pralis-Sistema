/* DES - Tipos de Ocorrência — cadastro único: tipo de ocorrência + grupo (A–E) + categoria + subcategoria + nível + tipo de documento +
   status, com a revisão do DP e a jurídica e a orientação dentro do próprio cadastro. O cadastro alimenta o Lançamento de Ocorrências
   (tipo → categorias → subcategorias → documento). Os tipos continuam fixos na tela de Ocorrências (servidor/telas-site/src/telas/ocorrencias/regras.ts) porque definem os campos do formulário.
   Categorias e subcategorias são listas do DP (CicluzMatrix guarda só os nomes). O documento é escolhido entre os modelos que já existem
   em Documentações: nada é duplicado. Nada aqui aplica penalidade: a escada por reincidência (painel recolhível) só sugere.
   Desde o bloco 08c (08/12/2026) o cadastro e a escada moram no servidor (dist/dp/ocorrencias-catalogo-api.js); o que estava no aparelho
   (cicluz-ocorrencias-catalogo-v1) vai ao servidor uma vez, pelo administrador. As regras por categoria (quantas advertências → suspensão)
   e os "dias de suspensão permitidos" deram lugar à escada da especificação (Leve, Médio, Grave). */
(()=>{
'use strict';
const U=window.CicluzUniformUI,DB=window.CicluzDateBR;if(!U||!DB)return;
const {el,button,ICON,dialog,confirmDialog}=U;
const ACCENT='var(--section-accent,#ef4444)',TITLE='DES - Tipos de Ocorrência',GROUP='Cadastros';
const types=()=>window.CicluzOccurrences?.types||[];
const MX=()=>window.CicluzMatrix,API=()=>window.CicluzOcorrenciasCatalogoApi,K=()=>window.CicluzOcorrenciasCatalogo,RG=()=>window.CicluzOcorrenciasRegras;

/* Cópia em memória do servidor: as telas leem na hora; quem abre a tela (ou o lançamento) dispara a leitura. */
const linhas=()=>API()?.estado()?.linhas||[];
let aviso={ok:'',erro:''};
function carregar(){const a=API();if(!a||!K()||!RG())return Promise.resolve({erro:'A tela não carregou por completo. Recarregue a página.'});return a.carregar()}
const catById=id=>linhas().find(c=>c.id===id);
const catsOf=(type,all)=>linhas().filter(c=>c.type===type&&(all||c.active)).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')||(a.subcategory||'').localeCompare(b.subcategory||'','pt-BR'));
const catText=c=>c?c.name+(c.subcategory?' · '+c.subcategory:''):'—';
const docs=()=>window.CicluzDocuments?.CATS||[];
const docName=c=>{if(!c)return '';if(c.docCatId==='none')return 'Sem documento associado';return docs().find(d=>d.id===c.docCatId)?.name||'Documento não encontrado'};
/* Documento associado: modelo em Documentações (quando a empresa já enviou o PDF). */
function docInfo(c){const D=window.CicluzDocuments;if(!c||!c.docCatId||c.docCatId==='none')return null;const m=D?.MODELS?.[c.docCatId];return {name:docName(c),url:m?new URL('modelos/'+m.pdf,document.baseURI).href:null,note:m?'':'Sem modelo da empresa em Documentações: anexe o documento assinado.'}}
const grupoText=c=>c?.grupo?K().GRUPO_ROTULO[c.grupo]:'—';
const nivelText=c=>c?.nivel?K().NIVEL_ROTULO[c.nivel]:'Não definido';

/* ---------- Tela ---------- */
const view=el('section','view');view.id='occurrence-catalog-view';view.style.setProperty('--menu-accent',ACCENT);
const panel=el('div','panel form-demo uniforms-panel');panel.style.setProperty('--panel-color',ACCENT);panel.style.setProperty('--panel-text','var(--section-text,#9c1c1c)');
const head=el('div','head'),heading=el('div');heading.append(el('h2',null,TITLE),el('p',null,menuCrumb(MENU_PESSOAS,GROUP,TITLE)));head.append(heading);
const body=el('div','content uniforms-content');panel.append(head,body);view.append(panel);document.querySelector('main').append(view);
addShortcuts(view.id,()=>menuBack(MENU_PESSOAS,GROUP)());
/* Tela inicial enxuta (18/11/2026, Rodrigo): uma nota curta, como nas outras listas, e sem o filtro por tipo — as colunas da lista e a busca do rodapé fazem esse papel. */
body.append(el('p','profiles-note','Cada linha liga um tipo de ocorrência a um grupo, uma categoria, uma subcategoria, um nível e um documento. Nada é aplicado automaticamente.'));
/* Painel do alto (10/12/2026, pedido do Marco): como funciona, resumo e catálogo por grupo A–E com a escada, em React
   (servidor/telas-site/src/telas/tipos-ocorrencia); só lê o catálogo. A lista abaixo continua sendo onde se cadastra e edita. */
const painel=el('div','dp-painel');body.append(painel);
const warn=el('p','people-alert');warn.setAttribute('role','alert');warn.hidden=true;const okNote=el('p','profiles-note');okNote.setAttribute('role','status');okNote.hidden=true;body.append(warn,okNote);

/* Parte superior: tabela */
const tableBox=el('div'),flash=el('p','profiles-note');flash.setAttribute('role','status');
body.append(flash,tableBox);
/* Escada por reincidência: painel recolhido por padrão, abaixo da tabela; abre e fecha na vertical (o painel das Regras Disciplinares de antes) */
const escalaBox=el('div');
const rulesPanel=el('section','rules-panel'),rulesToggle=el('button','tree-toggle rules-toggle'),rulesBody=el('div','rules-panel-body'),rulesInner=el('div','rules-panel-inner');
rulesToggle.type='button';rulesToggle.id='rules-toggle';rulesBody.id='rules-body';rulesToggle.setAttribute('aria-controls','rules-body');rulesToggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
rulesToggle.append(el('span','tree-name','Escada por reincidência'));
function setRules(on){rulesToggle.setAttribute('aria-expanded',String(on));rulesPanel.classList.toggle('is-open',on);rulesInner.inert=!on}
rulesToggle.onclick=()=>setRules(rulesToggle.getAttribute('aria-expanded')!=='true');setRules(false);
rulesInner.append(el('p','profiles-note','Por nível, a sequência de medidas que o lançamento sugere conforme as medidas anteriores da pessoa. A suspensão ou a justa causa nunca são aplicadas automaticamente: a decisão é humana, conforme as normas aplicáveis.'),escalaBox);rulesBody.append(rulesInner);rulesPanel.append(rulesToggle,rulesBody);
/* Parâmetros do aviso de ausência e da reincidência (15/12/2026: ficam aqui, onde valem; antes na tela DES - Parâmetros do DP). */
const parametrosBox=el('div');body.append(parametrosBox,rulesPanel);
const pintarEscala=()=>window.CicluzOcorrenciasEscalaTela?.pintar(escalaBox,render);

/* Parte inferior: formulário linha por linha (padrão da Nova Transferência, 27/11/2026, Washington): grupos com o título acima e quadro de linhas de 52 px
   (nome à esquerda, valor à direita). As peças vêm de CicluzTransferencias.pecas, que carrega depois deste arquivo: as linhas só são montadas ao abrir (montar). */
const form=el('form','uniforms-form transferencia-tela transferencia-corpo');form.noValidate=true;form.hidden=true;
const fType=el('select'),fGrupo=el('select'),fCat=el('select'),fCatNew=el('input'),fSub=el('select'),fSubNew=el('input'),fDoc=el('select'),mNivel=el('select'),mGuide=el('input');
fCatNew.maxLength=80;fSubNew.maxLength=80;mGuide.maxLength=1000;mGuide.addEventListener('focusout',e=>e.stopPropagation()); /* texto livre: a regra global de nomes não mexe nas letras */
let ativo=true,needsDP=false,needsLegal=false,guideOrig='',editing=null,salvando=false;
const umaLinha=t=>String(t||'').replace(/\s*[\r\n]+\s*/g,' ').trim(); /* a orientação é um campo de uma linha: cadastro antigo com quebras aparece em uma linha e, se ninguém mexer no texto, grava como estava */
const fe=el('p','uniforms-wide profiles-error');fe.setAttribute('role','alert');
const act=el('div','uniforms-wide actions'),save=el('button','btn','Salvar');save.type='submit';act.append(button('Cancelar',()=>closeForm(),'btn ghost'),save); /* padrão: Cancelar · Salvar por extenso, à direita, fora do quadro */
let lCat,lCatNew,lSub,lSubNew,lSit,lDP,lLegal,montado=false;
/* Linha que aparece e some ENTRA E SAI do quadro (a linha tem display:flex: o atributo hidden não a esconde). */
const mostra=(no,depoisDe,sim)=>{if(sim){if(!no.isConnected)depoisDe.after(no)}else no.remove()};
/* As chaves (situação e Sim/Não) nascem a cada abertura, com o valor do cadastro aberto, e trocam a anterior dentro da mesma linha. */
const trocaChave=(l,no)=>{l.querySelector('.account-status-row')?.remove();l.append(no)};
function pintarChaves(){const {chave}=window.CicluzTransferencias.pecas;
 trocaChave(lSit,chave('Situação do cadastro',ativo,['Ativo','Inativo'],v=>{ativo=v}));
 trocaChave(lDP,chave('Exige revisão pelo DP',needsDP,['Sim','Não'],v=>{needsDP=v}));
 trocaChave(lLegal,chave('Exige revisão jurídica',needsLegal,['Sim','Não'],v=>{needsLegal=v}))}
function montar(){if(montado)return true;const P=window.CicluzTransferencias?.pecas;if(!P)return false;const {linha,linhaDe,quadro,secao}=P;
 lCat=linhaDe('Nome da categoria *',fCat);lCatNew=linhaDe('Nome da nova categoria *',fCatNew);lSub=linhaDe('Subcategoria *',fSub);lSubNew=linhaDe('Nome da nova subcategoria *',fSubNew);
 lSit=linha('Situação do cadastro');lDP=linha('Exige revisão pelo DP');lLegal=linha('Exige revisão jurídica');
 const secConfig=secao('Configurações adicionais',quadro(linhaDe('Nível',mNivel),lDP,lLegal,linhaDe('Orientação recomendada',mGuide)),el('p','profiles-note','Leve, Médio e Grave escolhem a escada por reincidência (só sugere a próxima medida). Registro e Positiva são do grupo E, sem punição. Nada aqui define prazo jurídico.'));
 form.append(secao('Dados do tipo de ocorrência',quadro(linhaDe('Tipo de ocorrência *',fType),linhaDe('Grupo *',fGrupo),lCat,lSub,linhaDe('Tipo de documento *',fDoc),lSit),el('p','profiles-note','Cadastro inativo continua guardado. O grupo E (registros sem punição) aceita declaração, falta justificada, férias, afastamento, retorno de afastamento, licença, falta legal e reconhecimento; os seis últimos só existem nele.')),secConfig,fe,act);
 window.CicluzComprasUI&&CicluzComprasUI.iconarLinhas(form);montado=true;return true}
body.append(form);

/* listas dependentes */
const NEW='__new__';
function fillTypeSel(cur){fType.replaceChildren(new Option('Selecione o tipo',''));for(const t of types())fType.add(new Option(t,t));fType.value=cur||''}
function fillGrupoSel(cur){fGrupo.replaceChildren(new Option('Selecione o grupo',''));for(const g of K().GRUPOS)fGrupo.add(new Option(K().GRUPO_ROTULO[g],g));fGrupo.value=cur||'';fillNivelSel(mNivel.value)}
/* Nível conforme o grupo: A–D com Leve/Médio/Grave; E com Registro/Positiva. */
function fillNivelSel(cur){const e=fGrupo.value==='E',lista=e?K().NIVEIS_SEM_PUNICAO:K().NIVEIS_COM_PUNICAO;mNivel.replaceChildren(new Option('Não definido',''));for(const n of lista)mNivel.add(new Option(K().NIVEL_ROTULO[n],n));mNivel.value=[...mNivel.options].some(o=>o.value===cur)?cur:''}
function fillCatSel(cur){const list=MX()?.activeCats()||[],own=cur&&!list.some(c=>c.id===cur)&&MX()?.catById(cur);fCat.replaceChildren(new Option('Selecione a categoria',''));for(const c of [...list,...(own?[own]:[])])fCat.add(new Option(c.name+(c.active?'':' (inativa)'),c.id));fCat.add(new Option('+ Cadastrar nova categoria',NEW));fCat.value=[...fCat.options].some(o=>o.value===cur)?cur:'';mostra(lCatNew,lCat,fCat.value===NEW);fillSubSel('')}
function fillSubSel(cur){const c=MX()?.catById(fCat.value);fSub.replaceChildren(new Option(c?'Selecione a subcategoria':fCat.value===NEW?'Cadastre a subcategoria abaixo':'Escolha a categoria primeiro',''));
 if(c){const own=cur&&!c.subs.some(s=>s.id===cur&&s.active)&&c.subs.find(s=>s.id===cur);for(const s of [...c.subs.filter(x=>x.active),...(own?[own]:[])])fSub.add(new Option(s.name+(s.active?'':' (inativa)'),s.id))}
 if(c||fCat.value===NEW)fSub.add(new Option('+ Cadastrar nova subcategoria',NEW));fSub.value=[...fSub.options].some(o=>o.value===cur)?cur:(fCat.value===NEW?NEW:'');mostra(lSubNew,lSub,fSub.value===NEW)}
function fillDocSel(cur){fDoc.replaceChildren(new Option('Selecione o documento',''));for(const d of docs())fDoc.add(new Option(d.name,d.id));fDoc.add(new Option('Sem documento associado (anexar o assinado)','none'));fDoc.value=[...fDoc.options].some(o=>o.value===cur)?cur:''}
/* Grupo sugerido (só preenche se estiver vazio): as 4 categorias da matriz viram A–D; declaração e falta justificada, E. Os tipos que só
   existem no grupo E (bloco 08d: férias, afastamento, retorno, licença, falta legal, reconhecimento) passam o grupo para E. */
function sugerirGrupo(){const t=RG().tipoDoRotulo(fType.value);if(t&&K().TIPOS_SO_GRUPO_E.includes(t)&&fGrupo.value!=='E'){fGrupo.value='E';fillNivelSel('');return}if(t&&!K().TIPOS_GRUPO_E.includes(t)&&fGrupo.value==='E'){fGrupo.value='';fillNivelSel('')}if(fGrupo.value)return;const c=MX()?.catById(fCat.value),g=t&&K().grupoSugerido(t,c?c.name:'');if(g){fGrupo.value=g;fillNivelSel('')}}
fCat.addEventListener('change',()=>{mostra(lCatNew,lCat,fCat.value===NEW);fillSubSel('');sugerirGrupo()});fSub.addEventListener('change',()=>{mostra(lSubNew,lSub,fSub.value===NEW)});
fType.addEventListener('change',sugerirGrupo);fGrupo.addEventListener('change',()=>fillNivelSel(mNivel.value));

function podeEditar(){if(API()?.estado()?.podeEditar)return true;flash.textContent='Cadastrar e alterar tipos de ocorrência é de quem tem a permissão de editar pessoas.';return false}
function openForm(c){if(!podeEditar())return;if(!montar()){flash.textContent='A tela não carregou por completo. Recarregue a página.';return}
 editing=c?c.id:null;fillTypeSel(c?.type);fillGrupoSel(c?.grupo);fillNivelSel(c?.nivel||'');fillCatSel(c?.catId);fillSubSel(c?.subId);fillDocSel(c?c.docCatId:'');ativo=c?!!c.active:true;fCatNew.value=fSubNew.value='';
 const cf=c?.config||{};needsDP=!!cf.needsDP;needsLegal=!!cf.needsLegal;guideOrig=cf.guidance||'';mGuide.value=umaLinha(guideOrig);pintarChaves();
 fe.textContent='';form.hidden=false;U.openEditor(form,c?'Editar cadastro: '+catText(c):'Novo cadastro',closeForm)}
function closeForm(){U.closeEditor(form);editing=null;form.hidden=true;fe.textContent=''}

form.onsubmit=async e=>{e.preventDefault();if(salvando)return;fe.textContent='';const M=MX(),errs=[],type=fType.value;
 if(!type)errs.push('Selecione o tipo de ocorrência.');if(!fGrupo.value)errs.push('Selecione o grupo.');if(!fCat.value)errs.push('Selecione ou cadastre a categoria.');if(fCat.value===NEW&&!fCatNew.value.trim())errs.push('Informe o nome da nova categoria.');
 if(!fSub.value)errs.push('Selecione ou cadastre a subcategoria.');if(fSub.value===NEW&&!fSubNew.value.trim())errs.push('Informe o nome da nova subcategoria.');if(!fDoc.value)errs.push('Selecione o tipo de documento (ou "Sem documento associado").');
 if(fGrupo.value&&type&&!errs.length)errs.push(...K().errosDaLinha({tipo:RG().tipoDoRotulo(type)||'',grupo:fGrupo.value,nivel:mNivel.value||null,categoriaId:'x',categoriaNome:'x',orientacao:null}));
 if(errs.length){fe.textContent=errs[0];return}
 const catId=fCat.value===NEW?M.addCategory(fCatNew.value):fCat.value;if(!catId){fe.textContent='Não foi possível cadastrar a categoria.';return}
 const subId=fSub.value===NEW?M.addSub(catId,fSubNew.value):fSub.value;if(!subId){fe.textContent='Não foi possível cadastrar a subcategoria.';return}
 const cat=M.catById(catId),sub=M.subById(catId,subId),own=editing?catById(editing):null;
 if(ativo&&linhas().some(c=>c.id!==editing&&c.active&&c.type===type&&c.catId===catId&&c.subId===subId)){fe.textContent='Já existe um cadastro ativo de '+type+' para esta categoria e subcategoria. Edite o existente.';return}
 const f={type,grupo:fGrupo.value,nivel:mNivel.value||null,catId,name:cat.name,subId,subcategory:sub.name,docCatId:fDoc.value,active:ativo,needsDP,needsLegal,guidance:mGuide.value.trim()===umaLinha(guideOrig)?guideOrig.trim():mGuide.value.trim(),versao:own?.versao??null};
 salvando=true;save.disabled=true;let r;try{r=await API().gravar(editing,f)}finally{salvando=false;save.disabled=false}
 if(r.erro){fe.textContent=r.erro;if(r.codigo==='CATALOGO_VERSAO'){await API().ler();render()}return}
 const wasEditing=!!editing;closeForm();render();announce((wasEditing?'Cadastro atualizado: ':'Cadastro salvo: ')+type+' · '+catText({name:cat.name,subcategory:sub.name})+'.',r.id)};
function announce(text,id){flash.replaceChildren(document.createTextNode(text+' '));const c=catById(id);if(c){flash.append(button('Visualizar',()=>viewRow(c),'btn secondary'),button('Editar',()=>openForm(c),'btn secondary'))}}
async function toggleRow(c){if(!podeEditar())return;const run=async()=>{const f={...c,needsDP:c.config.needsDP,needsLegal:c.config.needsLegal,guidance:c.config.guidance,active:!c.active};
  const r=await API().gravar(c.id,f);if(r.erro){if(r.codigo==='CATALOGO_VERSAO'){await API().ler();render()}return r.erro}
  render();announce((c.active?'Desativado: ':'Ativado: ')+catText(c)+'.',r.id);return null};
 if(c.active)confirmDialog('Desativar cadastro?',catText(c)+' ('+c.type+') deixa de aparecer em novos lançamentos. Ocorrências já registradas e o histórico continuam como estão.','Desativar',run,()=>{});else{const m=await run();if(m)flash.textContent=m}}
function viewRow(c){c=catById(c.id)||c;const cf=c.config||{},di=docInfo(c);
 dialog('Tipo de ocorrência — '+catText(c),(f,form)=>{const dl=el('dl','profiles-info');for(const [k,v] of [['Tipo de ocorrência',c.type],['Grupo',grupoText(c)],['Categoria',c.name],['Subcategoria',c.subcategory||'—'],['Tipo de documento',docName(c)||'—'],['Status',c.active?'Ativo':'Inativo'],['Nível',nivelText(c)],['Revisão pelo DP',cf.needsDP?'Sim':'Não'],['Revisão jurídica',cf.needsLegal?'Sim':'Não'],['Orientação recomendada',cf.guidance||'—']])dl.append(el('dt',null,k),el('dd',null,v));form.append(dl);
  if(di?.url)form.append(button('Ver modelo do documento',()=>window.open(di.url,'_blank','noopener'),'btn secondary'))})}

const CU=()=>window.CicluzComprasUI,DOC_ICON='M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6';
function leafRow(c,lista){const stack=t=>t.map(x=>el('span',null,x));
 const row=CU().linhaLista({icones:[{icone:'<path d="'+DOC_ICON+'"/>',rotulo:c.type}],grade:'grade-ocorrencia',
  colunas:[{chave:'nome',conteudo:typeof formatSystemName==='function'?formatSystemName(c.type):c.type},{chave:'categoria',conteudo:c.name},{chave:'subcategoria',conteudo:c.subcategory||'—'},{chave:'tipodoc',conteudo:docName(c)||'—'},{chave:'regra',conteudo:stack([grupoText(c),nivelText(c)])}],
  estado:c.active?'Ativo':'Inativo',
  acoes:{rotulo:catText(c),lista,aoEditar:()=>openForm(c),aoExcluir:()=>toggleRow(c)}});
 if(!c.active)row.classList.add('inativo');
 /* tocar na linha mostra os detalhes; a seta revela o lápis (editar) e o botão de ativar/desativar (não há exclusão de cadastro: o histórico depende dele) */
 const arrow=row.querySelector('.account-action-toggle'),drawer=row.querySelector('.account-row-actions'),off=[...drawer.children].find(b=>/^Excluir/.test(b.getAttribute('aria-label')||'')),label=(c.active?'Desativar ':'Ativar ')+catText(c);
 off.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(c.active?ICON.ban:ICON.ok)+'"/></svg>';off.title=label;off.setAttribute('aria-label',label);
 row.onclick=e=>{if(e.target.closest('button'))return;if(!drawer.hidden){drawer.hidden=true;arrow.setAttribute('aria-expanded','false');return}viewRow(c)};
 row.onkeydown=e=>{if(e.target===row&&e.key==='Enter'){e.preventDefault();viewRow(c)}};
 row.setAttribute('aria-label','Visualizar '+catText(c));return row}
function renderTable(){tableBox.replaceChildren();const est=API()?.estado();
 const cu=CU();if(!cu){tableBox.append(el('p','profiles-note','Não foi possível carregar a lista padrão do sistema. Recarregue a página.'));return}
 if(!est){tableBox.append(el('p','profiles-note',API()?.lendo()?'Carregando tipos de ocorrência…':'Lista indisponível: o servidor não respondeu.'));return}
 const list=[...est.linhas].sort((a,b)=>a.type.localeCompare(b.type,'pt-BR')||a.name.localeCompare(b.name,'pt-BR')||(a.subcategory||'').localeCompare(b.subcategory||'','pt-BR'));
 const ativos=list.filter(c=>c.active).length,ponta=cu.pontaDaLista(ativos,ativos+(ativos===1?' cadastro ativo':' cadastros ativos'));
 const sec=cu.secao('Tipos de Ocorrência',undefined,ponta),lista=el('div','compras-lista compras-lista-grade');cu.arrastarParaRolar(lista);
 if(est.podeEditar)sec.querySelector('.compras-secao-cab h3').replaceChildren(cu.botaoTitulo('Novo Cadastro','Novo cadastro de tipo de ocorrência',()=>openForm(null)));
 sec.append(lista);
 if(!list.length){lista.append(cu.vazio('Nenhum cadastro ainda.','Use "Novo Cadastro" para ligar um tipo de ocorrência a um grupo, uma categoria, uma subcategoria e um documento.'));if(est.podeEditar)lista.append(button('Criar a carga inicial',cargaInicial,'btn secondary'))}
 else{const cab=cu.cabecalhoColunas('grade-ocorrencia',[{chave:'nome',rotulo:'Tipo de ocorrência'},{chave:'categoria',rotulo:'Categoria',ocultavel:true},{chave:'subcategoria',rotulo:'Subcategoria',ocultavel:true},{chave:'tipodoc',rotulo:'Tipo de documento',ocultavel:true},{chave:'regra',rotulo:'Grupo e nível',ocultavel:true},{chave:'estado',rotulo:'Status'}],{lista,preferencia:'cicluz-ocorrencias-colunas'});
  lista.append(cab);ponta.append(cab.botaoGeral);for(const c of list)lista.append(leafRow(c,lista))}
 tableBox.append(sec)}
const conta=(n,um,varios)=>n+' '+(n===1?um:varios);
function paintAviso(){warn.textContent=aviso.erro;warn.hidden=!aviso.erro;okNote.textContent=aviso.ok;okNote.hidden=!aviso.ok}
function render(){paintAviso();renderTable();pintarEscala()}
/* Ao abrir: transfere o que estiver neste navegador (uma vez, só o administrador) e lê o servidor. */
async function abrir(){aviso={ok:'',erro:''};render();const r=await carregar();const t=r.transferencia;
 if(r.erro)aviso.erro=r.erro;else if(t?.erro)aviso.erro=t.erro;
 else if(t?.estado)aviso.ok='Tipos de ocorrência que estavam neste navegador foram transferidos ao servidor: '+t.recebidos+'.'+(t.jaExistiam?' '+conta(t.jaExistiam,'já estava lá.','já estavam lá.'):'')+' As regras antigas por categoria e os dias permitidos deram lugar à escada por reincidência: confira o grupo e o nível de cada cadastro.';
 /* O que não entrou é contado pelo motivo certo; o original inteiro fica na cópia de segurança deste navegador. */
 const fora=[t?.semGrupo?conta(t.semGrupo,'sem grupo conhecido (categoria criada pela empresa)','sem grupo conhecido (categorias criadas pela empresa)'):'',t?.recusados?conta(t.recusados,'recusado pelo servidor (já existe cadastro ativo igual ou dado inválido)','recusados pelo servidor (já existe cadastro ativo igual ou dado inválido)'):''].filter(Boolean);
 if(fora.length)aviso.erro='Cadastros deste navegador que não entraram no servidor: '+fora.join('; ')+'. O original ficou guardado neste navegador como cópia de segurança: cadastre de novo pela tela o que faltar, escolhendo o grupo.';
 if(view.classList.contains('show'))render()}
/* Carga inicial: só por clique, com o catálogo vazio no servidor (automática, num aparelho sem o catálogo, tomaria o lugar do de verdade). */
function cargaInicial(){confirmDialog('Criar a carga inicial?','Cria Advertência, Suspensão e Justa causa para cada subcategoria ativa da matriz, mais as duas faltas, sem nível e sem documento. Se o catálogo estava guardado em outro aparelho, abra esta tela nele primeiro com o administrador: a transferência leva o que está lá.','Criar',async()=>{const r=await API().criarCargaInicial();if(r.erro)return r.erro;aviso={ok:'Carga inicial criada: '+conta(r.recebidos,'cadastro','cadastros')+'. Defina o grupo e o nível de cada um.',erro:''};render();return null},()=>{})}
function show(){document.querySelectorAll('.view').forEach(x=>x.classList.remove('show'));view.classList.add('show');document.getElementById('crumb').textContent=menuCrumb(MENU_PESSOAS,GROUP,TITLE);const t=document.getElementById('title');if(t)t.textContent=TITLE;closeForm();flash.textContent='';abrir();window.CicluzPaineisDp?.tipos(painel);window.CicluzParametrosDp?.montar(parametrosBox,['aviso','reincidencia']);window.CicluzParametrosDp?.atualizar();normalizeHeaderActions(view)}
window.showOccurrenceCatalog=show;
/* Um parâmetro mudou (aqui ou em outra tela): relê o catálogo, que traz os períodos da escada e os prazos do aviso. */
window.addEventListener('cicluz-parametros-dp',()=>{if(view.classList.contains('show'))abrir()});
/* abrirEscada: o painel do alto leva ao painel "Escada por reincidência" (abre e rola até ele). */
function abrirEscada(){setRules(true);rulesPanel.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});rulesToggle.focus({preventScroll:true})}
window.CicluzOccurrenceCatalog={carregar,estado:()=>API()?.estado()||null,catsOf,byId:catById,catText,docInfo,docName,grupoText,nivelText,abrirEscada};
})();
