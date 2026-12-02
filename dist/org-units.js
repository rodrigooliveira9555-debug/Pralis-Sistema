/* Estrutura organizacional (Área → Setor → Subsetor) — one source: the Área / Setor tree
   (cicluz-location-tree-v1). This file loads before location-tree.js: it merges the structure sent by the
   company (PRALIS-Areas-Setores-Subsetores.pdf, 06/11/2026) once, by name, without duplicating or removing
   anything, and gives the other screens a read-only view of the tree by id. */
(()=>{
'use strict';
const KEY='cicluz-location-tree-v1',SEED_KEY='cicluz-org-seed-v1';
const fold=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toLocaleLowerCase('pt-BR');
const uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const sigla=n=>Array.from(String(n).replace(/[^\p{L}\p{N}]/gu,'')).slice(0,3).join('');
/* Hierarchy from the PDF (7 áreas, 20 setores, 11 subsetores). */
const PDF=[
 ['Gestão','#7c3aed',[['Direção Geral'],['Gerência Geral']]],
 ['Comercial','#a16207',[['Compras'],['Marketing']]],
 ['Operação de Loja','#2563eb',[['Caixa',['Principal','Secundário']],['Atendimento',['Copa','Mesa','Chapa','Vitrines','Pães e Frios']],['Reposição'],['Limpeza']]],
 ['Operação de Produção','#c2410c',[['Panificação'],['Confeitaria'],['Sanduíches'],['Salgados'],['Almoço/Cozinha']]],
 ['Financeiro','#15803d',[['Tesouraria'],['Fiscal'],['Contas a Pagar e Receber']]],
 ['Gestão de Pessoas','#b91c1c',[['RH'],['Departamento Pessoal']]],
 ['Infraestrutura e Tecnologia','#7c2d12',[['Manutenção',['Estrutura Física','Hidráulica','Elétrica','Máquinas e Equipamentos']],['TI']]]];
function read(){try{const s=JSON.parse(localStorage.getItem(KEY)||'[]');return {tree:Array.isArray(s)?s:s.tree||[],history:Array.isArray(s.history)?s.history:[]}}catch{return null}}
function seed(){try{if(localStorage.getItem(SEED_KEY))return}catch{return}const st=read();if(!st)return;let added=0;
 const node=(name,color)=>({id:uid(),identityMode:'text',sigla:sigla(name),name,color,children:[]});
 const ensure=(pool,name,color)=>{let n=pool.find(x=>fold(x.name)===fold(name));if(!n){n=node(name,color);pool.push(n);added++}n.children=n.children||[];return n};
 for(const [area,color,sectors] of PDF){const a=ensure(st.tree,area,color);for(const [sector,subs] of sectors){const s=ensure(a.children,sector,a.color||color);for(const sub of subs||[])ensure(s.children,sub,a.color||color)}}
 try{localStorage.setItem(KEY,JSON.stringify({tree:st.tree,history:st.history}));localStorage.setItem(SEED_KEY,JSON.stringify({at:new Date().toISOString(),source:'PRALIS-Areas-Setores-Subsetores.pdf',added}))}catch{}}
seed();
const LEVELS=['Área','Setor','Subsetor','Subsetor'];
/* Nível do lugar pelo TIPO, não pela profundidade (Rodrigo, 01/12/2026 — PROJECT_BRAIN/11, P-72): área pode ficar dentro de área, sem limite;
   setor só dentro de área (Setor) ou de setor (Subsetor, até Setor › Subsetor › Subsetor). 1 = Área, 2 = Setor, 3 e 4 = Subsetor.
   nivelPai: 0 na raiz. Nó sem tipo (árvore antiga) segue a regra antiga: na raiz é área, embaixo de alguém é setor; embaixo de setor é sempre setor.
   Fonte única: location-tree.js, organograma e quem lê CicluzOrg usam esta conta. */
const nivelDoLugar=(n,nivelPai)=>nivelPai>=2?Math.min(nivelPai+1,4):(n&&n.tipo==='area')||(!(n&&n.tipo)&&!nivelPai)?1:2;
/* Flat list with level, parent, area and path; inactive nodes are flagged, never hidden from history. level = nível pelo tipo (nivelDoLugar);
   depth = profundidade na árvore; areaId = a área mais próxima acima (ou ele mesmo, se for área). */
function flat(){const st=read(),out=[];if(!st)return out;const walk=(pool,nivelPai,depth,parent,area,path,corCima)=>{for(const n of pool){const cor=corCima||n.color;const level=nivelDoLugar(n,nivelPai),p=path?path+' › '+n.name:n.name,a=level===1?n:area||n;out.push({id:n.id,name:n.name,level,depth,levelName:LEVELS[level-1],parentId:parent?.id||null,areaId:a.id,areaName:a.name,color:cor,path:p,inactive:!!n.inactive||!!parent?.inactiveChain,inactiveChain:!!n.inactive||!!parent?.inactiveChain});walk(n.children||[],level,depth+1,{id:n.id,inactiveChain:!!n.inactive||!!parent?.inactiveChain},a,p,cor)}};walk(st.tree,0,1,null,null,'',null);return out}
const byId=id=>flat().find(x=>x.id===id)||null;
/* Valid selection: every chosen setor/local must sit under a chosen área (and a local under a chosen setor). */
window.CicluzOrg={LEVELS,nivelDoLugar,flat,byId,areas:()=>flat().filter(x=>x.level===1),childrenOf:id=>flat().filter(x=>x.parentId===id),pathOf:id=>byId(id)?.path||'',namesOf:(ids,level)=>(ids||[]).map(byId).filter(x=>x&&(!level||x.level===level)).map(x=>x.name)};
})();
