/* Ocorrências — a lista de categorias e subcategorias do DP (os nomes; 4 categorias principais de saída) e o fluxo da análise disciplinar.
   DES - Tipos de Ocorrência (occurrence-catalog.js) cria e reativa categorias aqui; as Avaliações e a tela de Ocorrências leem os nomes.
   Desde 16/12/2026 os campos do lançamento (categoria, subcategoria, documento, apoio à decisão, histórico, áudio e prévia do documento)
   são React (servidor/telas-site/src/telas/ocorrencias/Categoria.tsx e matriz.ts). Nada aqui aplica penalidade.
   `cicluz-ocorrencias-matriz-v1`. */
(()=>{
'use strict';
const U=window.CicluzUniformUI;if(!U)return;
const {fold,newId}=U;
const KEY='cicluz-ocorrencias-matriz-v1';
const SEED=[
 ['Cumprimento de Horários e Disciplina',['Atraso','Saída antecipada','Descumprimento de intervalo','Falta injustificada','Falta justificada','Ausência de comunicação de atraso','Ausência de comunicação de falta','Descumprimento de escala']],
 ['Apresentação e Higiene Pessoal',['Uniforme incompleto','Uniforme inadequado','Ausência de crachá','Descumprimento de protocolo de apresentação','Descumprimento de protocolo de higiene','Uso de adereços incompatíveis com a atividade']],
 ['Cumprimento de Atividades e Rotinas',['Atividade não realizada','Descumprimento de procedimento','Falta de organização','Falta de limpeza','Falta de reposição','Descumprimento de rotina operacional']],
 ['Respeito, Comunicação e Relacionamento',['Desrespeito a colegas','Desrespeito a clientes','Desrespeito a fornecedores','Desrespeito à liderança','Comunicação inadequada','Conduta incompatível com normas internas']]];
/* Estados do fluxo de análise disciplinar (advertência, suspensão e justa causa). */
const FLOW=[['Rascunho',''],['Registrado','p-yellow'],['Aguardando análise do DP','p-yellow'],['Aguardando análise jurídica','p-yellow'],['Aprovado para formalização','p-yellow'],['Documento emitido','p-yellow'],['Aguardando ciência ou assinatura','p-yellow'],['Concluído','p-green'],['Cancelado','p-red']];
const DISCIPLINARY=['ADVERTÊNCIA','SUSPENSÃO','JUSTA CAUSA'];
const CONFIRMED=['Documento emitido','Aguardando ciência ou assinatura','Concluído'];
const isDisciplinary=t=>DISCIPLINARY.includes(t);
const isCancelled=s=>/^Cancelad/.test(s||'');
/* Registro confirmado como penalidade aplicada: cancelados e não confirmados não contam. */
const counts=r=>isCancelled(r.status)?false:isDisciplinary(r.type)?CONFIRMED.includes(r.status):!['Rascunho','Pendente','Em análise'].includes(r.status);

/* ---------- Dados ---------- */
let data={version:1,seeded:false,categories:[]},loadError=false;
const nowIso=()=>new Date().toISOString();
const mkSub=n=>({id:newId(),name:n,active:true,severity:'',guidance:'',needsDP:false,needsLegal:false,lookbackDays:null,alertRecurrences:null,priority:false});
function load(){try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s){if(s.version!==1||!Array.isArray(s.categories))throw Error('format');data=s}loadError=false}catch{loadError=true}
 if(!loadError&&!data.seeded){data.seeded=true;for(const [n,subs] of SEED)data.categories.push({id:newId(),name:n,active:true,subs:subs.map(mkSub)});try{localStorage.setItem(KEY,JSON.stringify(data))}catch{}}}
function transact(change){const before=structuredClone(data);try{if(loadError)throw Error('read');change(data);localStorage.setItem(KEY,JSON.stringify(data));return true}catch{data=before;return false}}
load();
const catById=id=>data.categories.find(c=>c.id===id)||null;
const subById=(cid,sid)=>catById(cid)?.subs.find(s=>s.id===sid)||null;
const label=(cid,sid)=>{const c=catById(cid),s=subById(cid,sid);return c?c.name+(s?' · '+s.name:''):''};
const activeCats=()=>{load();return data.categories.filter(c=>c.active)};

/* ---------- Listas de categorias e subcategorias (mantidas em DES - Tipos de Ocorrência) ---------- */
function addCategory(name){load();const n=String(name||'').trim();if(!n||loadError)return null;const ex=data.categories.find(c=>fold(c.name)===fold(n));if(ex){if(!ex.active)transact(d=>{d.categories.find(c=>c.id===ex.id).active=true});return ex.id}const id=newId();return transact(d=>d.categories.push({id,name:n,active:true,subs:[]}))?id:null}
function addSub(catId,name){load();const n=String(name||'').trim(),c=catById(catId);if(!n||!c||loadError)return null;const ex=c.subs.find(s=>fold(s.name)===fold(n));if(ex){if(!ex.active)transact(d=>{d.categories.find(x=>x.id===catId).subs.find(s=>s.id===ex.id).active=true});return ex.id}const sub=mkSub(n);return transact(d=>d.categories.find(x=>x.id===catId).subs.push(sub))?sub.id:null}

window.CicluzMatrix={addCategory,addSub,FLOW,DISCIPLINARY,isDisciplinary,isCancelled,counts,catById,subById,label,load,activeCats};
})();
