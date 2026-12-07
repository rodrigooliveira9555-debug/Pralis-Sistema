/* Tela de checklist do DP (blocos 05b e 05c): a mesma para DES - Admissão / Contratação (admission.js) e DES - Demissão /
   Desligamento (dismissal.js). Cada uma diz os itens, de onde vem a situação de cada um e quem aparece; aqui ficam a tabela, a lista
   "em aberto", a janela do item (responsável, prazo, observação e a situação manual) e a leitura/gravação no servidor
   (GET /api/dp/checklist, PUT /api/dp/colaboradores/:id/checklist/:processo/:item). A situação que tem fonte nunca é copiada. */
(()=>{
'use strict';
const P=window.CicluzPeople,U=window.CicluzUniformUI,DB=window.CicluzDateBR,A=window.CicluzAdmissaoApi;if(!P||!U||!DB||!A)return;
const {el,iconButton,ICON,fold,dateBR,today,enumField,dialog}=U;
const ACCENT='var(--section-accent,#ef4444)';
const PILL={feito:'p-green',na:'',andamento:'p-yellow',pendente:'p-yellow',atencao:'p-red',bloqueado:'p-red'};
const NOTA={etapa:'A situação vem da própria etapa; aqui ficam o responsável, o prazo e a observação.',tela:'A situação vem da tela de origem; aqui ficam o responsável, o prazo e a observação.'};
/* Item sem tela própria: o DP marca feito (com a data) ou não aplicável. */
const manualFeito=m=>m?.situacao==='entregue'?{estado:'feito',texto:'Feito em '+dateBR(m.concluidoEm)}:m?.situacao==='nao_aplicavel'?{estado:'na',texto:'Não aplicável'}:{estado:'pendente',texto:'Pendente'};
const aberto=l=>l.estado!=='feito'&&l.estado!=='na';
const pill=(estado,texto)=>el('span','pill '+(PILL[estado]||''),texto);
function tabela(cab){const t=el('table','uniforms-table'),hr=el('tr');for(const h of cab)hr.append(el('th',null,h));const th=el('thead');th.append(hr);const tb=el('tbody');t.append(th,tb);return [t,tb]}

function criar(cfg){
 let manuais=new Map(),responsaveis=[],erroLeitura='',lendo=null;
 const chave=(id,item)=>id+':'+item,manual=(id,item)=>manuais.get(chave(id,item))||null;
 const nomeDe=id=>!id?'':(responsaveis.find(r=>r.id===id)?.nome||'Conta inativa');
 function resumo(p){const linhas=cfg.itens.map(def=>{const m=manual(p.id,def.id);return {def,m,...cfg.situacao(p,def,m)}}),abertos=linhas.filter(aberto);
  return {linhas,abertos,semDono:abertos.filter(l=>!l.m?.responsavelId),vencidos:abertos.filter(l=>l.m?.prazo&&l.m.prazo<today()),completo:!abertos.length}}

 const PATH=menuCrumb(2,'Lançamentos Colaboradores',cfg.titulo);
 const view=el('section','view');view.id=cfg.viewId;view.style.setProperty('--menu-accent',ACCENT);
 const panel=el('div','panel form-demo uniforms-panel');panel.style.setProperty('--panel-color',ACCENT);panel.style.setProperty('--panel-text','var(--section-text,#9c1c1c)');
 const head=el('div','head'),heading=el('div');heading.append(el('h2',null,cfg.titulo),el('p',null,PATH));head.append(heading);
 const body=el('div','content uniforms-content');panel.append(head,body);view.append(panel);document.querySelector('main').append(view);
 addShortcuts(view.id,()=>menuBack(2,'Lançamentos Colaboradores')());
 const status=el('p','profiles-note');status.setAttribute('role','status');const aviso=el('p','profiles-error');aviso.setAttribute('role','alert');
 body.append(el('div','form-note',cfg.nota),aviso,status);
 const pick=enumField('Colaborador','Buscar colaborador');const pickBox=el('div','form-fields uniforms-selector');pick.label.classList.add('uniforms-wide');pickBox.append(pick.label);
 const topo=el('div','people-track'),resumoFicha=el('p','people-next'),ficha=el('div','uniforms-table-wrap'),lista=el('div','uniforms-table-wrap');
 resumoFicha.setAttribute('aria-live','polite');body.append(pickBox,topo,resumoFicha,ficha,el('h3','uniforms-heading',cfg.tituloLista),lista);
 pick.search.addEventListener('input',()=>opcoes());pick.select.addEventListener('change',()=>pintarFicha());
 function opcoes(cur=pick.select.value){const q=fold(pick.search.value);pick.select.replaceChildren(new Option('Selecione a pessoa',''));for(const p of cfg.pessoas())if(p.id===cur||fold(p.name).includes(q))pick.select.add(new Option(cfg.rotulo(p),p.id));pick.select.value=cur}
 function pintarFicha(){ficha.replaceChildren();topo.replaceChildren();resumoFicha.textContent='';const p=P.byId(pick.select.value);ficha.hidden=!p;topo.hidden=!p||!cfg.topo;if(!p)return;if(cfg.topo)cfg.topo(p,topo);const r=resumo(p);
  resumoFicha.textContent=r.completo?cfg.textoCompleto:r.abertos.length+' item(ns) em aberto'+(r.semDono.length?' · '+r.semDono.length+' sem responsável':'')+(r.vencidos.length?' · '+r.vencidos.length+' com prazo vencido':'')+'.';
  const [t,tb]=tabela(['Item','Situação','Responsável','Prazo','Observação','Ações']);
  for(const l of r.linhas){const tr=el('tr'),ab=aberto(l);if(ab&&l.m?.prazo&&l.m.prazo<today())tr.classList.add('is-attention');
   const st=el('td');st.append(pill(l.estado,l.texto));const dono=el('td');if(l.m?.responsavelId)dono.textContent=nomeDe(l.m.responsavelId);else if(ab)dono.append(pill('atencao','Sem responsável'));else dono.textContent='—';
   const a=el('td','uniforms-row-actions');if(cfg.podeEditar(p))a.append(iconButton('Editar '+l.def.nome,ICON.edit,()=>editar(p,l.def),'is-accent'));if(l.def.abrir)a.append(iconButton('Abrir a tela de '+l.def.nome,ICON.eye,()=>l.def.abrir(p)));
   tr.append(el('td',null,l.def.nome),st,dono,el('td',null,l.m?.prazo?dateBR(l.m.prazo):'—'),el('td',null,l.m?.observacao||'—'),a);tb.append(tr)}ficha.append(t)}
 function pintarLista(){lista.replaceChildren();const abertas=cfg.pessoas().map(p=>({p,r:resumo(p)})).filter(x=>cfg.emAberto(x.p,x.r));
  if(!abertas.length){lista.append(el('p','profiles-empty',cfg.vazio));return}const [t,tb]=tabela(['Pessoa','Cargo','Itens feitos','Sem responsável','Situação','Ações']);
  for(const {p,r} of abertas){const tr=el('tr');if(r.vencidos.length)tr.classList.add('is-attention');const sd=el('td');sd.append(r.semDono.length?pill('atencao',String(r.semDono.length)):document.createTextNode('0'));const st=el('td');st.append(r.completo?pill('feito',cfg.rotuloCompleto):pill('pendente',r.abertos.length+' em aberto'));
   const a=el('td','uniforms-row-actions');a.append(iconButton('Ver checklist de '+p.name,ICON.eye,()=>{pick.search.value='';opcoes(p.id);pintarFicha();ficha.scrollIntoView({block:'nearest'})},'is-accent'));
   tr.append(el('td',null,p.name),el('td',null,p.jobName||'—'),el('td','uniforms-num',(cfg.itens.length-r.abertos.length)+' de '+cfg.itens.length),sd,st,a);tb.append(tr)}lista.append(t)}
 function pintar(){P.load();opcoes();pintarFicha();pintarLista()}

 function editar(p,def){const m=manual(p.id,def.id)||{},feito=def.situacoes?.includes('entregue');dialog(def.nome+' — '+p.name,(f,form)=>{let sit=null,feitoEm=null;
  if(def.situacoes){sit=f('Situação',el('select'));sit.add(new Option(feito?'Pendente':def.segue||'Segue a tela de origem',''));if(feito)sit.add(new Option('Feito','entregue'));sit.add(new Option('Não aplicável','nao_aplicavel'));sit.value=m.situacao||'';
   feitoEm=DB.field('Data em que foi feito *');feitoEm.set(m.concluidoEm||'');form.append(feitoEm.label);const mostra=()=>{feitoEm.label.hidden=sit.value!=='entregue'};sit.addEventListener('change',mostra);mostra()}
  const resp=f('Responsável pela pendência',el('select'));resp.add(new Option('Sem responsável',''));for(const r of responsaveis)resp.add(new Option(r.nome,r.id));if(m.responsavelId&&!responsaveis.some(r=>r.id===m.responsavelId))resp.add(new Option('Conta inativa',m.responsavelId));resp.value=m.responsavelId||'';
  const prazo=DB.field('Prazo');prazo.set(m.prazo||'');form.append(prazo.label);
  const obs=f('Observação',el('textarea'));obs.rows=3;obs.maxLength=500;obs.value=m.observacao||'';obs.addEventListener('focusout',e=>e.stopPropagation());
  if(!feito)form.append(el('p','profiles-note',def.etapa?NOTA.etapa:NOTA.tela));return {sit,feitoEm,resp,prazo,obs}},
  ({sit,feitoEm,resp,prazo,obs})=>{const s=sit?.value||null,c=s==='entregue'?feitoEm.iso():null,o=obs.value.trim();
   if(s==='entregue'&&!c)return 'Informe a data em que foi feito (DD/MM/AAAA).';if(s==='nao_aplicavel'&&!o)return 'Diga na observação por que não se aplica.';
   return A.gravarItemChecklist(p.id,cfg.processo,def.id,{situacao:s,concluidoEm:c,responsavelId:resp.value||null,prazo:prazo.iso()||null,observacao:o,versao:m.versao??null}).then(r=>{if(r.erro)return r.erro;aplicar(r.dados);status.textContent=def.nome+' de '+p.name+' salvo.';return null})},
  'Salvar',()=>{opcoes(p.id);pintarFicha();pintarLista()})}

 function aplicar(d){manuais=new Map(d.itens.map(i=>[chave(i.colaboradorId,i.item),i]));responsaveis=d.responsaveis}
 function carregar(){if(lendo)return lendo;lendo=A.lerChecklist(cfg.processo).then(d=>{if(d.erro){erroLeitura=d.erro;return}erroLeitura='';aplicar(d)}).finally(()=>{lendo=null});return lendo}
 async function show(opts={}){document.querySelectorAll('.view').forEach(v=>v.classList.remove('show'));view.classList.add('show');document.getElementById('crumb').textContent=PATH;const t=document.getElementById('title');if(t)t.textContent=cfg.tituloCurto;
  status.textContent='Lendo o checklist no servidor…';aviso.textContent='';pick.search.value='';opcoes(opts.personId||'');pintar();normalizeHeaderActions(view);await carregar();status.textContent='';aviso.textContent=erroLeitura;if(opts.personId)opcoes(opts.personId);pintar()}
 /* Gravação em outra tela (exame, período, desligamento, documentos lidos de novo) refaz o checklist aberto. */
 window.addEventListener('cicluz-pessoas-atualizadas',()=>{if(view.classList.contains('show'))pintar()});
 /* Bloco 07a: o item do uniforme lê o que a pessoa tem no servidor; repinta quando a leitura chega. */
 window.addEventListener('cicluz-uniformes-atualizados',()=>{if(view.classList.contains('show'))pintar()});
 return {show,pintar,resumo,status,visivel:()=>view.classList.contains('show')}}

window.CicluzChecklistTela={criar,manualFeito};
})();
