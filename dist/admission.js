/* DES - Admissão / Contratação (DP bloco 05b, 06/12/2026): o checklist da admissão de cada pessoa, no cartão que estava vazio em
   Lançamentos Colaboradores. A situação de cada item sai da tela dele — Cadastro Simples, Exame, Período de Teste, Cadastro Completo e
   ativação (servidor); Documentos, Contrato e Uniformes (ainda no aparelho) — e nunca é copiada. O servidor guarda só o que é manual
   (GET /api/dp/checklist, PUT /api/dp/colaboradores/:id/checklist/admissao/:item): responsável, prazo, observação e a situação da
   Capacitação (sem tela própria) e do "não aplicável" do uniforme. "Admissão regularizada" é um estado à parte: não trava a ativação. */
(()=>{
'use strict';
const P=window.CicluzPeople,U=window.CicluzUniformUI,DB=window.CicluzDateBR,A=window.CicluzAdmissaoApi;if(!P||!U||!DB||!A)return;
const {el,iconButton,ICON,fold,dateBR,today,enumField,dialog}=U;
const ACCENT='var(--section-accent,#ef4444)',TITLE='DES - Admissão / Contratação',PATH=menuCrumb(2,'Lançamentos Colaboradores',TITLE);
/* A mesma lista de servidor/shared/src/dp/checklist.ts (o servidor recusa item fora dela). etapa = chave de P.stages. */
const ITENS=[
 {id:'cadastro',nome:'Cadastro Simples',etapa:'simple'},
 {id:'exame',nome:'Exame Admissional APTO',etapa:'exam',abrir:p=>window.showExams?.({personId:p.id,type:'ADMISSIONAL'})},
 {id:'periodo',nome:'Período de Teste aprovado',etapa:'trial',abrir:p=>window.showTrial?.({personId:p.id})},
 {id:'completo',nome:'Cadastro Completo',etapa:'complete'},
 {id:'documentos',nome:'Documentos assinados',abrir:()=>window.CicluzDocuments?.show()},
 {id:'contrato',nome:'Contrato de Trabalho assinado',abrir:p=>window.CicluzDocuments?.show({cat:'contrato',personId:p.id})},
 {id:'uniforme',nome:'Uniforme do cargo entregue',situacoes:['nao_aplicavel'],abrir:p=>window.showUniforms?.('launch',{collaboratorId:p.id})},
 {id:'capacitacao',nome:'Capacitação inicial',situacoes:['entregue','nao_aplicavel']},
 {id:'ativacao',nome:'Colaborador ativado',etapa:'active'}];
const PILL={feito:'p-green',na:'',andamento:'p-yellow',pendente:'p-yellow',atencao:'p-red',bloqueado:'p-red'};
const DA_ETAPA={done:'feito',legacy:'na',progress:'andamento',pending:'pendente',attention:'atencao',failed:'bloqueado',blocked:'bloqueado'};
const NOTA={etapa:'A situação vem da própria etapa da admissão; aqui ficam o responsável, o prazo e a observação.',tela:'A situação vem da tela de origem; aqui ficam o responsável, o prazo e a observação.'};
let manuais=new Map(),responsaveis=[],erroLeitura='',lendo=null;
const chave=(id,item)=>id+':'+item;
const manual=(id,item)=>manuais.get(chave(id,item))||null;
const nomeDe=id=>!id?'':(responsaveis.find(r=>r.id===id)?.nome||'Conta inativa');

/* ---------- Situação de cada item (lida da fonte a cada pintura) ---------- */
function documentos(p){const D=window.CicluzDocuments;if(!D)return {estado:'pendente',texto:'Tela de Documentos indisponível'};const cats=D.CATS.filter(c=>c.id!=='contrato');let feito=0,na=0,rev=0;
 for(const c of cats){const s=D.catState(p.id,c.id);if(s==='done')feito++;else if(s==='na')na++;else if(s==='review')rev++}const ap=cats.length-na;
 if(!ap)return {estado:'na',texto:'Nenhum se aplica'};const t=feito+' de '+ap+' conferidos';return feito===ap?{estado:'feito',texto:t}:{estado:rev?'andamento':'pendente',texto:t+(rev?' · '+rev+' aguardando conferência':'')}}
function contrato(p){const s=window.CicluzDocuments?.catState(p.id,'contrato');return ({done:{estado:'feito',texto:'Conferido pelo DP'},na:{estado:'na',texto:'Não aplicável'},review:{estado:'andamento',texto:'Aguardando conferência'}})[s]||{estado:'pendente',texto:'Pendente'}}
function uniforme(p,m){if(m?.situacao==='nao_aplicavel')return {estado:'na',texto:'Não aplicável'};const r=window.CicluzUniformStore?.previstoDoColaborador(p.id);
 if(!r?.referencia)return {estado:'pendente',texto:'Cargo sem referência de uniforme'};const t=r.entregue+' de '+r.previsto+' peça'+(r.previsto>1?'s':'');return r.entregue>=r.previsto?{estado:'feito',texto:t}:{estado:r.entregue?'andamento':'pendente',texto:t}}
function capacitacao(m){return m?.situacao==='entregue'?{estado:'feito',texto:'Feita em '+dateBR(m.concluidoEm)}:m?.situacao==='nao_aplicavel'?{estado:'na',texto:'Não aplicável'}:{estado:'pendente',texto:'Pendente'}}
function situacao(p,def){const m=manual(p.id,def.id);if(def.etapa){const s=P.stages(p).find(x=>x.key===def.etapa);return {estado:DA_ETAPA[s?.state]||'pendente',texto:s?.text||'—'}}
 return def.id==='documentos'?documentos(p):def.id==='contrato'?contrato(p):def.id==='uniforme'?uniforme(p,m):capacitacao(m)}
function resumo(p){const linhas=ITENS.map(def=>({def,m:manual(p.id,def.id),...situacao(p,def)})),abertos=linhas.filter(l=>l.estado!=='feito'&&l.estado!=='na');
 return {linhas,abertos,semDono:abertos.filter(l=>!l.m?.responsavelId),vencidos:abertos.filter(l=>l.m?.prazo&&l.m.prazo<today()),regularizada:!abertos.length}}
const pessoas=()=>P.get().people.filter(p=>!p.demo&&(p.status==='CANDIDATO'||p.status==='ATIVO'));

/* ---------- Tela ---------- */
const view=el('section','view');view.id='admission-view';view.style.setProperty('--menu-accent',ACCENT);
const panel=el('div','panel form-demo uniforms-panel');panel.style.setProperty('--panel-color',ACCENT);panel.style.setProperty('--panel-text','var(--section-text,#9c1c1c)');
const head=el('div','head'),heading=el('div');heading.append(el('h2',null,TITLE),el('p',null,PATH));head.append(heading);
const body=el('div','content uniforms-content');panel.append(head,body);view.append(panel);document.querySelector('main').append(view);
addShortcuts(view.id,()=>menuBack(2,'Lançamentos Colaboradores')());
const status=el('p','profiles-note');status.setAttribute('role','status');const aviso=el('p','profiles-error');aviso.setAttribute('role','alert');
body.append(el('div','form-note','Checklist da admissão de cada pessoa. A situação de cada item vem da tela dele; aqui o DP define quem responde pela pendência, o prazo e a observação. Admissão regularizada é diferente de Cadastro Completo e não trava a ativação.'),aviso,status);
const pick=enumField('Colaborador','Buscar candidato ou colaborador');const pickBox=el('div','form-fields uniforms-selector');pick.label.classList.add('uniforms-wide');pickBox.append(pick.label);
const resumoFicha=el('p','people-next'),ficha=el('div','uniforms-table-wrap'),lista=el('div','uniforms-table-wrap');
resumoFicha.setAttribute('aria-live','polite');body.append(pickBox,resumoFicha,ficha,el('h3','uniforms-heading','Admissões em aberto'),lista);
pick.search.addEventListener('input',()=>opcoes());pick.select.addEventListener('change',()=>pintarFicha());
function opcoes(cur=pick.select.value){const q=fold(pick.search.value);pick.select.replaceChildren(new Option('Selecione a pessoa',''));for(const p of pessoas())if(p.id===cur||fold(p.name).includes(q))pick.select.add(new Option(p.name+(p.status==='ATIVO'?' (ativo)':' (candidato)'),p.id));pick.select.value=cur}
const pill=(estado,texto)=>el('span','pill '+(PILL[estado]||''),texto);
function tabela(cab){const t=el('table','uniforms-table'),hr=el('tr');for(const h of cab)hr.append(el('th',null,h));const th=el('thead');th.append(hr);const tb=el('tbody');t.append(th,tb);return [t,tb]}
function pintarFicha(){ficha.replaceChildren();resumoFicha.textContent='';const p=P.byId(pick.select.value);ficha.hidden=!p;if(!p)return;const r=resumo(p);
 resumoFicha.textContent=(r.regularizada?'Admissão regularizada: todos os itens feitos ou não aplicáveis.':r.abertos.length+' item(ns) em aberto'+(r.semDono.length?' · '+r.semDono.length+' sem responsável':'')+(r.vencidos.length?' · '+r.vencidos.length+' com prazo vencido':'')+'.');
 const [t,tb]=tabela(['Item','Situação','Responsável','Prazo','Observação','Ações']);
 for(const l of r.linhas){const tr=el('tr'),aberto=l.estado!=='feito'&&l.estado!=='na',venc=aberto&&l.m?.prazo&&l.m.prazo<today();if(venc)tr.classList.add('is-attention');
  const st=el('td');st.append(pill(l.estado,l.texto));const dono=el('td');if(l.m?.responsavelId)dono.textContent=nomeDe(l.m.responsavelId);else if(aberto)dono.append(pill('atencao','Sem responsável'));else dono.textContent='—';
  const a=el('td','uniforms-row-actions');a.append(iconButton('Editar '+l.def.nome,ICON.edit,()=>editar(p,l.def),'is-accent'));if(l.def.abrir)a.append(iconButton('Abrir a tela de '+l.def.nome,ICON.eye,()=>l.def.abrir(p)));
  tr.append(el('td',null,l.def.nome),st,dono,el('td',null,l.m?.prazo?dateBR(l.m.prazo):'—'),el('td',null,l.m?.observacao||'—'),a);tb.append(tr)}ficha.append(t)}
function pintarLista(){lista.replaceChildren();const abertas=pessoas().map(p=>({p,r:resumo(p)})).filter(x=>x.p.status==='CANDIDATO'||!x.r.regularizada);
 if(!abertas.length){lista.append(el('p','profiles-empty','Nenhuma admissão em aberto.'));return}const [t,tb]=tabela(['Pessoa','Cargo','Itens feitos','Sem responsável','Situação','Ações']);
 for(const {p,r} of abertas){const tr=el('tr');if(r.vencidos.length)tr.classList.add('is-attention');const sd=el('td');sd.append(r.semDono.length?pill('atencao',String(r.semDono.length)):document.createTextNode('0'));const st=el('td');st.append(r.regularizada?pill('feito','Regularizada'):pill('pendente',r.abertos.length+' em aberto'));
  const a=el('td','uniforms-row-actions');a.append(iconButton('Ver checklist de '+p.name,ICON.eye,()=>{pick.search.value='';opcoes(p.id);pintarFicha();ficha.scrollIntoView({block:'nearest'})},'is-accent'));
  tr.append(el('td',null,p.name),el('td',null,p.jobName||'—'),el('td','uniforms-num',(ITENS.length-r.abertos.length)+' de '+ITENS.length),sd,st,a);tb.append(tr)}lista.append(t)}
function pintar(){P.load();opcoes();pintarFicha();pintarLista()}

/* ---------- Janela do item ---------- */
function editar(p,def){const m=manual(p.id,def.id)||{};dialog(def.nome+' — '+p.name,(f,form)=>{let sit=null,feitoEm=null;
 if(def.situacoes){sit=f('Situação',el('select'));sit.add(new Option(def.situacoes.includes('entregue')?'Pendente':'Segue os lançamentos de uniforme',''));if(def.situacoes.includes('entregue'))sit.add(new Option('Feita','entregue'));sit.add(new Option('Não aplicável','nao_aplicavel'));sit.value=m.situacao||'';
  feitoEm=DB.field('Data em que foi feita *');feitoEm.set(m.concluidoEm||'');form.append(feitoEm.label);const mostra=()=>{feitoEm.label.hidden=sit.value!=='entregue'};sit.addEventListener('change',mostra);mostra()}
 const resp=f('Responsável pela pendência',el('select'));resp.add(new Option('Sem responsável',''));for(const r of responsaveis)resp.add(new Option(r.nome,r.id));if(m.responsavelId&&!responsaveis.some(r=>r.id===m.responsavelId))resp.add(new Option('Conta inativa',m.responsavelId));resp.value=m.responsavelId||'';
 const prazo=DB.field('Prazo');prazo.set(m.prazo||'');form.append(prazo.label);
 const obs=f('Observação',el('textarea'));obs.rows=3;obs.maxLength=500;obs.value=m.observacao||'';obs.addEventListener('focusout',e=>e.stopPropagation());
 if(!def.situacoes||def.id==='uniforme')form.append(el('p','profiles-note',def.etapa?NOTA.etapa:NOTA.tela));return {sit,feitoEm,resp,prazo,obs}},
 ({sit,feitoEm,resp,prazo,obs})=>{const s=sit?.value||null,c=s==='entregue'?feitoEm.iso():null,o=obs.value.trim();
  if(s==='entregue'&&!c)return 'Informe a data em que foi feita (DD/MM/AAAA).';if(s==='nao_aplicavel'&&!o)return 'Diga na observação por que não se aplica.';
  return A.gravarItemChecklist(p.id,'admissao',def.id,{situacao:s,concluidoEm:c,responsavelId:resp.value||null,prazo:prazo.iso()||null,observacao:o,versao:m.versao??null}).then(r=>{if(r.erro)return r.erro;aplicar(r.dados);status.textContent=def.nome+' de '+p.name+' salvo.';return null})},
 'Salvar',()=>{opcoes(p.id);pintarFicha();pintarLista()})}

/* ---------- Servidor ---------- */
function aplicar(d){manuais=new Map(d.itens.map(i=>[chave(i.colaboradorId,i.item),i]));responsaveis=d.responsaveis}
function carregar(){if(lendo)return lendo;lendo=A.lerChecklist('admissao').then(d=>{if(d.erro){erroLeitura=d.erro;return}erroLeitura='';aplicar(d)}).finally(()=>{lendo=null});return lendo}
async function showAdmission(opts={}){document.querySelectorAll('.view').forEach(v=>v.classList.remove('show'));view.classList.add('show');document.getElementById('crumb').textContent=PATH;const t=document.getElementById('title');if(t)t.textContent='Admissão / Contratação';
 status.textContent='Lendo o checklist no servidor…';aviso.textContent='';pick.search.value='';opcoes(opts.personId||'');pintar();normalizeHeaderActions(view);await carregar();status.textContent='';aviso.textContent=erroLeitura;if(opts.personId)opcoes(opts.personId);pintar()}
window.showAdmission=showAdmission;
/* Gravação em outra tela (exame, período, documentos lidos de novo) refaz o checklist aberto. */
window.addEventListener('cicluz-pessoas-atualizadas',()=>{if(view.classList.contains('show'))pintar()});
})();
