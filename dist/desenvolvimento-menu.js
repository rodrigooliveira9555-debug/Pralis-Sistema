/* Desenvolvimento e Migração (Washington, 03/12/2026): menu novo, no padrão do sistema (menu → grupo → cartões → tela).
   Menu: Desenvolvimento e Migração. Um grupo só: Quadro de Tarefas, com três cartões:
   - Quadro de Tarefas e Processo de Desenvolvimento: o protótipo visual (dist/prototipo-quadro/), sem salvar nada, numa moldura que ocupa
     a altura livre da janela (a rolagem é a do próprio quadro, sem segunda barra; a moldura desconta a barra de baixo do sistema);
   - Documentação Técnica (pedido do Zé, 08/12/2026: "um tópico dentro do Quadro de Tarefas"): abre a lista dos documentos do Rodrigo
     (dist/documentacao/), e cada um abre a tela de leitura, desenhada aqui sem moldura. O Voltar do documento volta à lista. */
(()=>{
const MENU='Desenvolvimento e Migração',GRUPO_QUADRO='Quadro de Tarefas',COR='#7c3aed';
/* Versão da moldura: o navegador que guardou a resposta antiga (com X-Frame-Options DENY) a reaproveita depois de revalidar, porque o 304 não repete os cabeçalhos. Mudar este valor muda a URL e força a resposta nova. */
const VERSAO='20261207';
const TOPICO_DOC='documentacao',NOME_DOC='Documentação Técnica';
/* páginas de cartões (sem isto o sistema trata como "em definição"): a do grupo Quadro de Tarefas e a da Documentação Técnica, que abre
   de dentro dele (não aparece no menu lateral; o menu lateral lista só o Quadro de Tarefas, no index) */
try{menuTree[7]={[GRUPO_QUADRO]:[],[NOME_DOC]:[]}}catch(e){}
const TELAS={
 quadro:{grupo:GRUPO_QUADRO,nome:'Quadro de Tarefas',desc:'Menus, grupos e telas em seis fases',painel:'quadro',icone:'<path d="M9 6h11M9 12h11M9 18h11M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5L7.5 11M3.5 18l1.5 1.5L7.5 17"/>'},
 processo:{grupo:GRUPO_QUADRO,nome:'Processo de Desenvolvimento',desc:'Dashboard: percentual de conclusão por fase e geral',painel:'dev',icone:'<path d="M12 14l4-4"/><path d="M3.5 18a9 9 0 1 1 17 0"/>'},
 [TOPICO_DOC]:{grupo:GRUPO_QUADRO,nome:NOME_DOC,desc:'Arquitetura, padrões de desenvolvimento e o quadro de migração',indice:true,icone:'<path d="M12 6.5C10.5 5 8 4.5 4 4.5v13c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-13c-4 0-6.5.5-8 2zM12 6.5v13"/>'},
 arquitetura:{topico:TOPICO_DOC,nome:'Arquitetura Técnica',desc:'Sistema da Padaria (S2) e Plataforma Cicluz',doc:'arquitetura',icone:'<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M9 13h6M9 17h6"/>'},
 padroes:{topico:TOPICO_DOC,nome:'Padrões de Desenvolvimento',desc:'CLAUDE.md do S2 e da Cicluz: linguagem, tecnologias e regras',doc:'padroes',icone:'<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/>'},
 migracao:{topico:TOPICO_DOC,nome:'Quadro de Tarefas – Migração de Saldos',desc:'Etapas, fases, check duplo e o código do painel',doc:'quadroTarefas',icone:'<path d="M4 4h16v16H4zM4 9h16M9 9v11"/>'},
 designsystem:{topico:TOPICO_DOC,nome:'Design System',desc:'Padrão do cadastro de cliente: cores, letras, quadros, espaços, datas, escolhas e botões',doc:'designSystem',icone:'<path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.4-4-7.8-9-7.8z"/><circle cx="7.5" cy="10.5" r="1"/><circle cx="10.5" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>'}
};
const main=document.querySelector('main');if(!main)return;
const painel='<div class="panel"><div class="head"><div><h2></h2><p></p></div></div><div class="content"></div></div>';
const v=document.createElement('section');v.className='view';v.id='quadro-tarefas-view';v.innerHTML=painel;
const d=document.createElement('section');d.className='view';d.id='documentacao-view';d.innerHTML=painel;
main.append(v,d);
/* Voltar e Fechar no cabeçalho, como nas outras telas: o documento volta à lista da Documentação Técnica; o resto, aos cartões do grupo */
const paraOGrupo=()=>{if(typeof openSection==='function')openSection(MENU,GRUPO_QUADRO,'tree',COR)};
let voltar=paraOGrupo;
for(const vista of [v,d]){
 if(typeof addShortcuts==='function')addShortcuts(vista.id,()=>voltar());
 if(typeof normalizeHeaderActions==='function')normalizeHeaderActions(vista);
}
const frame=document.createElement('iframe');frame.className='quadro-moldura';frame.style.cssText='display:block;width:100%;border:0';v.querySelector('.content').append(frame);
function ajustar(){const topo=frame.getBoundingClientRect().top;frame.style.height=Math.max(480,window.innerHeight-topo-90)+'px'}
window.addEventListener('resize',()=>{if(v.classList.contains('show'))ajustar()});
/* texto do documento: tudo entra por textContent (nada de HTML montado com texto) */
function el(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e}
function desenharDoc(alvo,doc){
 alvo.replaceChildren();
 if(!doc){alvo.append(el('p','form-note','Documento indisponível.'));return}
 const a=el('article','doc');
 a.append(el('p','doc-titulo',doc.titulo),el('p','doc-fonte',doc.fonte));
 for(const b of doc.blocos){
  if(b.t==='h2')a.append(el('h2',null,b.x));
  else if(b.t==='h3')a.append(el('h3',null,b.x));
  else if(b.t==='rotulo')a.append(el('p','doc-rotulo',b.x));
  else if(b.t==='p')a.append(el('p',null,b.x));
  else if(b.t==='ul'||b.t==='ol'){const l=el(b.t);for(const i of b.x)l.append(el('li',null,i));a.append(l)}
  else if(b.t==='codigo'){const f=el('figure','doc-codigo');if(b.rotulo)f.append(el('figcaption',null,b.rotulo));const pre=el('pre');pre.append(el('code',null,b.x.join('\n')));f.append(pre);a.append(f)}
  else if(b.t==='tabela'){const w=el('div','doc-tabela'),t=el('table'),cab=el('tr');for(const c of b.cab)cab.append(el('th',null,c));const corpo=el('tbody');for(const linha of b.linhas){const tr=el('tr');for(const c of linha)tr.append(el('td',null,c));corpo.append(tr)}const cabeca=el('thead');cabeca.append(cab);t.append(cabeca,corpo);w.append(t);a.append(w)}
 }
 alvo.append(a);
}
window.CicluzDesenvolvimento={
 icone:(id)=>TELAS[id]?TELAS[id].icone:'',
 cards:(secao)=>Object.entries(TELAS).filter(([,t])=>(secao===NOME_DOC?t.topico===TOPICO_DOC:t.grupo===secao)).map(([id,t])=>[t.nome,t.desc,'desenvolvimento:'+id]),
 abrir:(id)=>{
  const t=TELAS[id];if(!t)return;
  // A Documentação Técnica é a página de cartões padrão do sistema (o mesmo visual dos grupos), dentro do Quadro de Tarefas.
  if(t.indice){
   if(typeof openSection!=='function')return;
   openSection(MENU,t.nome,'tree',COR);
   if(typeof setSectorBack==='function')setSectorBack(paraOGrupo);
   const caminho=[MENU,GRUPO_QUADRO,t.nome].join(' / ');
   for(const alvo of ['sector-path','crumb']){const e=document.getElementById(alvo);if(e)e.textContent=caminho}
   return;
  }
  const vista=t.doc?d:v;
  // caminho até a tela: o documento fica dentro da Documentação Técnica, que fica dentro do Quadro de Tarefas
  const caminho=[GRUPO_QUADRO,...(t.topico?[TELAS[t.topico].nome]:[])];
  voltar=t.topico?()=>window.CicluzDesenvolvimento.abrir(t.topico):paraOGrupo;
  document.querySelectorAll('.view').forEach(x=>x.classList.remove('show'));vista.classList.add('show');
  const painelEl=vista.querySelector('.panel');painelEl.style.setProperty('--panel-color',COR);painelEl.style.setProperty('--panel-text','#5520ad');
  const cab=vista.querySelector('.head');let marca=cab.querySelector('.sector-icon');if(!marca){marca=document.createElement('span');marca.className='sector-icon';cab.prepend(marca)}marca.innerHTML='<svg viewBox="0 0 24 24">'+t.icone+'</svg>';
  vista.querySelector('h2').textContent=t.nome;vista.querySelector('p').textContent=[MENU,...caminho].join(' · ');
  const c=document.getElementById('crumb');if(c)c.textContent=[MENU,...caminho,t.nome].join(' / ');
  const ti=document.getElementById('title');if(ti)ti.textContent=t.nome;
  if(t.doc){desenharDoc(vista.querySelector('.content'),window.CicluzDocs&&window.CicluzDocs[t.doc]);window.scrollTo(0,0);return}
  frame.title=t.nome+' (protótipo visual)';
  frame.src='prototipo-quadro/index.html?embutido=1&painel='+t.painel+'&tema='+(document.body.classList.contains('dark-theme')?'escuro':'claro')+'&v='+VERSAO;
  ajustar();
 }
};
})();
