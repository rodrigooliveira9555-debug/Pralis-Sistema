/* Desenvolvimento e Migração (Washington, 03/12/2026): menu novo, no padrão do sistema (menu → grupo → cartões → tela).
   Menu: Desenvolvimento e Migração. Grupo: Quadro de Tarefas. Telas (cartões): Quadro de Tarefas e Processo de Desenvolvimento.
   As telas são o protótipo visual (dist/prototipo-quadro/), sem salvar nada, numa moldura que ocupa a altura livre da janela: a rolagem é a do
   próprio quadro, sem segunda barra (a moldura desconta a barra de baixo do sistema). */
(()=>{
const MENU='Desenvolvimento e Migração',GRUPO='Quadro de Tarefas',COR='#7c3aed';
/* Versão da moldura: o navegador que guardou a resposta antiga (com X-Frame-Options DENY) a reaproveita depois de revalidar, porque o 304 não repete os cabeçalhos. Mudar este valor muda a URL e força a resposta nova. */
const VERSAO='20261207';
/* o grupo tem página de cartões (sem isto o sistema trata o grupo como "em definição") */
try{menuTree[7]={[GRUPO]:[]}}catch(e){}
const TELAS={quadro:{nome:'Quadro de Tarefas',desc:'Menus, grupos e telas em seis fases',painel:'quadro',icone:'<path d="M9 6h11M9 12h11M9 18h11M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5L7.5 11M3.5 18l1.5 1.5L7.5 17"/>'},processo:{nome:'Processo de Desenvolvimento',desc:'Dashboard: percentual de conclusão por fase e geral',painel:'dev',icone:'<path d="M12 14l4-4"/><path d="M3.5 18a9 9 0 1 1 17 0"/>'}};
const main=document.querySelector('main');if(!main)return;
const v=document.createElement('section');v.className='view';v.id='quadro-tarefas-view';
v.innerHTML='<div class="panel"><div class="head"><div><h2></h2><p></p></div></div><div class="content"><iframe class="quadro-moldura"></iframe></div></div>';
main.append(v);
/* Voltar e Fechar no cabeçalho, como nas outras telas: voltam à página de cartões do grupo */
if(typeof addShortcuts==='function')addShortcuts(v.id,()=>{if(typeof openSection==='function')openSection(MENU,GRUPO,'tree',COR)});
if(typeof normalizeHeaderActions==='function')normalizeHeaderActions(v);
const frame=v.querySelector('iframe');frame.style.cssText='display:block;width:100%;border:0';
function ajustar(){const topo=frame.getBoundingClientRect().top;frame.style.height=Math.max(480,window.innerHeight-topo-90)+'px'}
window.addEventListener('resize',()=>{if(v.classList.contains('show'))ajustar()});
window.CicluzDesenvolvimento={
 icone:(id)=>TELAS[id]?TELAS[id].icone:'',
 cards:(secao)=>secao===GRUPO?Object.entries(TELAS).map(([id,t])=>[t.nome,t.desc,'desenvolvimento:'+id]):[],
 abrir:(id)=>{
  const t=TELAS[id];if(!t)return;
  document.querySelectorAll('.view').forEach(x=>x.classList.remove('show'));v.classList.add('show');
  v.querySelector('.panel').style.setProperty('--panel-color',COR);v.querySelector('.panel').style.setProperty('--panel-text','#5520ad');
  const cab=v.querySelector('.head');let marca=cab.querySelector('.sector-icon');if(!marca){marca=document.createElement('span');marca.className='sector-icon';cab.prepend(marca)}marca.innerHTML='<svg viewBox="0 0 24 24">'+t.icone+'</svg>';
  v.querySelector('h2').textContent=t.nome;v.querySelector('p').textContent=MENU+' · '+GRUPO;
  const c=document.getElementById('crumb');if(c)c.textContent=MENU+' / '+GRUPO+' / '+t.nome;
  const ti=document.getElementById('title');if(ti)ti.textContent=t.nome;
  frame.title=t.nome+' (protótipo visual)';
  frame.src='prototipo-quadro/index.html?embutido=1&painel='+t.painel+'&tema='+(document.body.classList.contains('dark-theme')?'escuro':'claro')+'&v='+VERSAO;
  ajustar();
 }
};
})();
