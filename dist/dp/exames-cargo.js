/* Exames por cargo (DP bloco 06, 06/12/2026): seção de DES - Exames Ocupacionais (decisão do Marco: dentro de Exames, sem cartão novo).
   Cada cargo guarda de quantos em quantos meses é o exame periódico e uma SUGESTÃO de complementares, que a guia nova traz marcada
   (o PCMSO e o médico decidem; o DP muda o que quiser). Mora no servidor: GET /api/dp/exames-cargo e PUT /api/dp/exames-cargo/:chave.
   Mudar a periodicidade recalcula, no servidor, o vencimento dos exames APTO de quem está no cargo e não tem data no ASO. A antecedência
   do aviso é o parâmetro do DP aviso_periodico_dias (DES - Parâmetros do DP). */
(()=>{
'use strict';
const U=window.CicluzUniformUI,A=window.CicluzAdmissaoApi;if(!U||!A)return;
const {el,iconButton,ICON,dateBR,dialog,fold}=U;
let porCargo=new Map(),avisoDias=null,lendo=null,erro='';

function aplicar(d){porCargo=new Map(d.cargos.map(c=>[c.cargoChave,c]));avisoDias=d.avisoDias}
function carregar(){if(lendo)return lendo;lendo=A.lerExamesCargo().then(d=>{if(d.erro){erro=d.erro;return}erro='';aplicar(d)}).finally(()=>{lendo=null});return lendo}
/* Cargos ativos como a tela de cargos mostra (jobsCurrent, index.html): a chave é a mesma do posto e do servidor. */
function cargos(){try{return jobsCurrent().map(e=>({chave:e.id,nome:e.j.nome})).sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'))}catch{return []}}
const meses=n=>n?n+(n===1?' mês':' meses'):'Sem periódico definido';

/* ---------- Seção na tela de exames ---------- */
const box=el('section','uniforms-history exams-cargo');
const status=el('p','profiles-note');status.setAttribute('role','status');const aviso=el('p','profiles-error');aviso.setAttribute('role','alert');
const filtro=el('input');filtro.type='search';filtro.placeholder='Buscar cargo';filtro.setAttribute('aria-label','Buscar cargo');
const tabela=el('div','uniforms-table-wrap');
const busca=el('div','form-fields uniforms-selector'),rot=el('label','uniforms-wide','Cargo');rot.append(filtro);busca.append(rot);
box.append(el('h3','uniforms-heading','Exames por cargo'),el('p','profiles-note','De quantos em quantos meses é o exame periódico de cada cargo e os exames complementares sugeridos na guia. Quem decide é o PCMSO e o médico: a sugestão vem marcada e o DP muda o que quiser. Sem periodicidade, o periódico só vence pela data escrita no ASO.'),aviso,status,busca,tabela);
filtro.addEventListener('input',()=>pintar());

function pintar(){tabela.replaceChildren();aviso.textContent=erro;const q=fold(filtro.value),lista=cargos().filter(c=>!q||fold(c.nome).includes(q));
 if(!lista.length){tabela.append(el('p','profiles-empty',q?'Nenhum cargo com esse nome.':'Nenhum cargo cadastrado.'));return}
 const t=el('table','uniforms-table'),hr=el('tr');for(const h of ['Cargo','Periódico a cada','Exames sugeridos','Observação','Ações'])hr.append(el('th',null,h));const th=el('thead');th.append(hr);const tb=el('tbody');
 for(const c of lista){const x=porCargo.get(c.chave),tr=el('tr'),a=el('td','uniforms-row-actions');a.append(iconButton('Editar exames de '+c.nome,ICON.edit,()=>editar(c),'is-accent'));
  const per=el('td');per.append(x?.periodicidadeMeses?document.createTextNode(meses(x.periodicidadeMeses)):el('span','pill p-yellow','Sem periódico definido'));
  tr.append(el('td',null,c.nome),per,el('td',null,x?.complementares.length?x.complementares.join(', '):'—'),el('td',null,x?.observacao||'—'),a);tb.append(tr)}
 t.append(th,tb);tabela.append(t)}

function editar(c){const x=porCargo.get(c.chave);dialog('Exames do cargo — '+c.nome,(f,form)=>{
  const per=f('Exame periódico a cada (meses)',el('input'));per.type='number';per.min='1';per.max='60';per.step='1';per.inputMode='numeric';per.value=x?.periodicidadeMeses??'';
  form.append(el('p','profiles-note','Vazio = sem periódico definido para o cargo. De 1 a 60 meses, conforme o PCMSO.'));
  const fs=el('fieldset','uniforms-wide exam-complementary'),lista=el('div','exam-comp-list');fs.append(el('legend',null,'Exames complementares sugeridos'),lista);
  const marcados=new Set(x?.complementares||[]),opcoes=[...(window.CicluzExams?.complementares()||[]).filter(o=>o!=='Outros')];for(const m of marcados)if(!opcoes.includes(m))opcoes.push(m);
  for(const o of opcoes){const l=el('label','exam-comp-item'),i=el('input');i.type='checkbox';i.value=o;i.checked=marcados.has(o);l.append(i,el('span',null,o));lista.append(l)}
  form.append(fs);const obs=f('Observação',el('textarea'));obs.rows=2;obs.maxLength=500;obs.value=x?.observacao||'';obs.addEventListener('focusout',e=>e.stopPropagation());
  return {per,lista,obs}},
 ({per,lista,obs})=>{const v=per.value.trim(),n=v===''?null:Number(v);if(n!==null&&!(Number.isInteger(n)&&n>=1&&n<=60))return 'Periodicidade: um número inteiro de 1 a 60 meses, ou vazio.';
  const comp=[...lista.querySelectorAll('input:checked')].map(i=>i.value);
  return A.gravarExamesCargo(c.chave,{periodicidadeMeses:n,complementares:comp,observacao:obs.value.trim(),versao:x?.versao??null}).then(r=>{if(r.erro)return r.erro;aplicar(r.dados);status.textContent='Exames de '+c.nome+' salvos.';
   window.CicluzPeople?.sincronizar?.();return null})},
 'Salvar',()=>pintar())}

async function mostrar(){const corpo=document.querySelector('#exams-view .uniforms-content');if(corpo&&box.parentNode!==corpo)corpo.append(box);status.textContent='Lendo os exames por cargo…';pintar();await carregar();status.textContent='';pintar()}

/* A guia e os alertas leem daqui; a primeira leitura vem com o cadastro (quem não edita pessoas recebe 403 e fica sem sugestão). */
window.addEventListener('cicluz-pessoas-atualizadas',()=>{if(avisoDias===null&&!erro)carregar()},{once:true});
window.CicluzExamesCargo={mostrar,carregar,sugestao:chave=>chave?porCargo.get(chave)?.complementares||[]:[],aviso:()=>avisoDias};
})();
