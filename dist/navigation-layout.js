(()=>{
 const side=document.querySelector('.side'),main=document.querySelector('.main'),top=document.querySelector('.top');
 if(!side||!main||!top)return;
 const footer=document.createElement('footer');footer.className='sidebar-footer';
 const controls=top.querySelector('.side-controls');if(controls){side.insertBefore(controls,side.querySelector('.nav'));const toggle=document.getElementById('toggleMenu');if(toggle){toggle.classList.add('menu-layout-toggle');side.prepend(toggle)}}
 const divider=document.createElement('div');divider.className='menu-top-divider';divider.setAttribute('aria-hidden','true');side.insertBefore(divider,controls||side.querySelector('.nav'));
 const menuToggle=document.getElementById('toggleMenu');if(controls&&menuToggle)controls.append(menuToggle);
 const session=window.CicluzSessao,userName=session?.perfil?.nome||'';const user=document.createElement('div');user.className='sidebar-user';user.setAttribute('role','group');user.setAttribute('aria-label','Usuário: '+userName);
 const avatar=top.querySelector('.avatar');if(avatar)user.append(avatar);
 const name=document.createElement(session?'a':'span');name.className='sidebar-user-name';name.textContent=userName;if(session){name.href='#/configuracoes/senhas/acessos-senhas';name.title='Minha senha'}user.append(name);if(avatar)avatar.textContent=userName.split(/\s+/).filter(Boolean).slice(0,2).map(p=>p[0].toUpperCase()).join('');if(session){const logout=document.createElement('button');logout.type='button';logout.className='sidebar-user-sair';logout.title='Sair';logout.setAttribute('aria-label','Sair do sistema');logout.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2"/><path d="M9 12h12l-3-3m0 6 3-3"/></svg>';logout.onclick=async()=>{logout.disabled=true;if(!await session.sair())logout.disabled=false};user.append(logout)}footer.append(user);side.append(footer);
 /* Rodapé do menu (Rodrigo, 17/12/2026): tudo na barra de vidro das telas, com a logomarca no meio; o usuário é o primeiro botão redondo. */
 if(controls){footer.append(controls);controls.setAttribute('role','toolbar');controls.setAttribute('aria-label','Controles do menu');const sair=user.querySelector('.sidebar-user-sair');if(sair)controls.append(sair);controls.prepend(user);const atalho=(cls,rotulo,desenho,abrir)=>{const b=document.createElement('button');b.type='button';b.className='menu-vidro-atalho '+cls;b.title=rotulo;b.setAttribute('aria-label',rotulo);b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+desenho+'</svg>';b.onclick=()=>{abrir();document.dispatchEvent(new Event('cicluz-close-menu'))};return b};/* Conversas: abre a aba Mensagens da Agenda (grupos e chats dos compromissos), que já existe. */controls.append(atalho('menu-vidro-agenda','Agenda','<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 11h18"/>',()=>window.CicluzAgenda?.abrir('')),atalho('menu-vidro-conversas','Conversas','<path d="M21 14l-3-3h-7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v10"/><path d="M14 15v2a1 1 0 0 1-1 1H6l-3 3V11a1 1 0 0 1 1-1h2"/>',()=>{const ag=window.CicluzAgenda;if(!ag)return;ag.estado.visao='mensagens';ag.abrir('')}));user.title=userName;if(name.tagName==='A')user.addEventListener('click',e=>{if(e.target!==name)name.click()});const marca=document.createElement('button');marca.type='button';marca.className='menu-vidro-marca';marca.title='Lançar';marca.setAttribute('aria-label','Lançar');marca.setAttribute('aria-expanded','false');marca.setAttribute('aria-controls','menu-vidro-lancar');controls.append(marca)}
 const brand=side.querySelector('.brand');
 const fullLogo=brand?.querySelector('.brand-logo-wrap');
 // A linha e a marca compartilham o motor de luz (marca-luz.js): mesmo perfil, espessura, relógio e velocidade.
 const {svgNS,addBeam,FITA}=window.CicluzLuz;
 if(fullLogo){
  fullLogo.querySelectorAll('.logo-path-light,.logo-color-light').forEach(el=>el.remove());
  fullLogo.insertAdjacentHTML('beforeend','<svg class="logo-color-light" viewBox="0 0 220 64" aria-hidden="true"><defs><mask id="logo-ribbon-alpha-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="220" height="64" style="mask-type:alpha"><image href="cicluz-gestao-padaria-logo.png" width="177.6" height="64" preserveAspectRatio="none"/></mask></defs></svg>');
  addBeam(fullLogo.querySelector('.logo-color-light'),FITA,'url(#logo-ribbon-alpha-mask)');
 }
 const lineSvg=document.createElementNS(svgNS,'svg');lineSvg.classList.add('divider-beam');lineSvg.setAttribute('aria-hidden','true');divider.append(lineSvg);
 const lineTrack=addBeam(lineSvg,'M 0 1.5 H 100');
 const resizeBeam=()=>{const width=divider.clientWidth;lineSvg.setAttribute('viewBox','0 0 '+width+' 3');lineTrack.layers.forEach(({path})=>path.setAttribute('d','M 0 1.5 H '+width));lineTrack.length=width;};
 new ResizeObserver(resizeBeam).observe(divider);resizeBeam();
 let outlineId=0;
 window.CicluzBeam={attachOutline(host){
  const svg=document.createElementNS(svgNS,'svg'),id='cicluz-search-outline-'+(++outlineId);
  svg.setAttribute('class','people-search-outline');svg.setAttribute('aria-hidden','true');
  svg.innerHTML='<defs><linearGradient id="'+id+'"><stop offset="0%" stop-color="#ff0000"/><stop offset="13.043%" stop-color="#ff0000"/><stop offset="17.391%" stop-color="#ff8000"/><stop offset="30.435%" stop-color="#ff8000"/><stop offset="34.783%" stop-color="#f2d000"/><stop offset="47.826%" stop-color="#f2d000"/><stop offset="52.174%" stop-color="#00e833"/><stop offset="65.217%" stop-color="#00e833"/><stop offset="69.565%" stop-color="#0055ff"/><stop offset="82.609%" stop-color="#0055ff"/><stop offset="86.957%" stop-color="#8000ff"/><stop offset="100%" stop-color="#8000ff"/></linearGradient><mask id="'+id+'-mask" style="mask-type:alpha"><path fill="none" stroke="white" stroke-width="2"/></mask></defs><path class="outline-color" fill="none" stroke="url(#'+id+')" stroke-width="2"/>';
  host.append(svg);const track=addBeam(svg,'M 0 0 H 1','url(#'+id+'-mask)');
  const resize=()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;const raio=parseFloat(getComputedStyle(host).getPropertyValue('--contorno-raio'))||8;/* canto do contorno vem do CSS (busca em pílula no padrão, Rodrigo 13/12/2026) */const r=Math.min(raio,h/2-1,w/2-1),x=w-1,y=h-1;
   const d='M '+(1+r)+' 1 H '+(x-r)+' A '+r+' '+r+' 0 0 1 '+x+' '+(1+r)+' V '+(y-r)+' A '+r+' '+r+' 0 0 1 '+(x-r)+' '+y+' H '+(1+r)+' A '+r+' '+r+' 0 0 1 1 '+(y-r)+' V '+(1+r)+' A '+r+' '+r+' 0 0 1 '+(1+r)+' 1 Z';
   svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.querySelectorAll('path').forEach(p=>p.setAttribute('d',d));track.length=track.layers[0].path.getTotalLength();};new ResizeObserver(resize).observe(host);resize();
 },attachSymbol(host,maskId='footer-logo-alpha'){
  const original=fullLogo?.querySelector('.logo-color-light');if(!original)return;
  const svg=original.cloneNode(true),id=maskId;
  svg.setAttribute('viewBox','10.96 8.23 41.68 41.68'); /* símbolo no centro, com 36 de altura no botão de 36 (Rodrigo, 12/12/2026); era 10 6 42 44, que deixava o desenho 1 acima e à esquerda */svg.setAttribute('class','people-footer-symbol');
  svg.querySelector('mask').id=id;
  svg.querySelectorAll(':scope>g').forEach(el=>el.remove());
  const art=document.createElementNS(svgNS,'image');art.setAttribute('href','cicluz-gestao-padaria-logo.png');art.setAttribute('width','177.6');art.setAttribute('height','64');art.setAttribute('preserveAspectRatio','none');svg.append(art);
  host.append(svg);addBeam(svg,original.querySelector('g>path').getAttribute('d'),'url(#'+id+')');
 }};
 const marcaMenu=controls?.querySelector('.menu-vidro-marca');if(marcaMenu){window.CicluzBeam.attachSymbol(marcaMenu,'menu-logo-alpha');
  /* Botão do meio = Lançar (Rodrigo, 17/12/2026): sobe um painel de vidro com os quadradinhos de lançar de cada origem;
     cada um aciona o mesmo "Criar / Lançar" do menu (um caminho só). */
  const ORIGENS=[['Entradas','Venda'],['Transferências','Transferência'],['Saídas · Despesas','Despesa'],['Saídas · Mercadorias','Mercadoria'],['Saídas · Retiradas','Retirada']];
  const painel=document.createElement('div');painel.className='menu-vidro-lancar';painel.id='menu-vidro-lancar';painel.setAttribute('role','group');painel.setAttribute('aria-label','Lançar');painel.hidden=true;
  for(const [prefixo,nome] of ORIGENS){const menu=[...side.querySelectorAll('.nav-tree details[data-menu-name]')].find(d=>d.dataset.menuName.startsWith(prefixo));const alvo=menu?.querySelector(':scope>.children>button[data-secao="Lançamentos"]');if(!alvo)continue;
   const b=document.createElement('button');b.type='button';b.className='menu-vidro-lancar-item';b.style.setProperty('--item-color',menu.style.getPropertyValue('--item-color'));const icone=menu.querySelector(':scope>summary>:first-child')?.cloneNode(true);if(icone){icone.removeAttribute('style');icone.setAttribute('aria-hidden','true');b.append(icone)}b.title='Lançar '+nome.toLowerCase();b.setAttribute('aria-label',b.title);
   b.onclick=()=>{fechar();menu.open=true;alvo.click()};painel.append(b)}
  const fechar=()=>{painel.hidden=true;marcaMenu.setAttribute('aria-expanded','false')};
  marcaMenu.onclick=()=>{const abrir=painel.hidden;painel.hidden=!abrir;marcaMenu.setAttribute('aria-expanded',String(abrir))};
  controls.before(painel);
  document.addEventListener('cicluz-menu-visibility',fechar);document.addEventListener('cicluz-close-menu',fechar);
  painel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();fechar();marcaMenu.focus()}});
 }
 if(brand){function brandState(){const compact=side.classList.contains('collapsed');if(compact){brand.setAttribute('role','button');brand.setAttribute('tabindex','0');brand.setAttribute('aria-label','Expandir menu principal')}else{brand.removeAttribute('role');brand.removeAttribute('tabindex');brand.removeAttribute('aria-label')}}brand.addEventListener('click',()=>{if(side.classList.contains('collapsed'))document.dispatchEvent(new Event('cicluz-open-menu'))});brand.addEventListener('keydown',e=>{if(side.classList.contains('collapsed')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();document.dispatchEvent(new Event('cicluz-open-menu'))}});new MutationObserver(brandState).observe(side,{attributes:true,attributeFilter:['class']});brandState()}
 const opener=document.querySelector('.mobile-menu-open');
 const dock=document.createElement('div');dock.className='mobile-menu-dock';main.prepend(dock);
 function place(){
  if(!opener)return;
  const head=main.querySelector('.view.show>.panel>.head');const actions=head?.querySelector('.shortcut-actions');
  const target=actions||dock;if(opener.parentElement!==target)target.prepend(opener);
  dock.hidden=!!actions;
 }
 let pending=false;new MutationObserver(()=>{if(pending)return;pending=true;queueMicrotask(()=>{pending=false;place()})}).observe(main,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});place();
})();

// Main-menu search is transient: it never survives leaving the menu.
(()=>{
 const side=document.querySelector('.side'),tree=side?.querySelector('.nav-tree'),controls=side?.querySelector('.side-controls');
 if(!tree||!controls)return;
 const button=document.createElement('button');button.type='button';button.className='tree-control menu-search-toggle';
 button.title='Buscar no menu';button.setAttribute('aria-label','Abrir busca no menu');button.setAttribute('aria-expanded','false');button.setAttribute('aria-pressed','false');
 button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>';
 const box=document.createElement('div');box.className='menu-search-box';box.id='main-menu-search';box.hidden=true;
 const input=document.createElement('input');input.type='search';input.className='shared-header-search';input.placeholder='Buscar…';input.setAttribute('aria-label','Buscar opções do menu');input.autocomplete='off';
 const status=document.createElement('p');status.className='menu-search-status';status.setAttribute('role','status');status.hidden=true;
 box.append(input,status);controls.append(button);controls.prepend(box);window.CicluzBeam?.attachOutline(box);/* busca no vidro de baixo, como a das telas: campo de 48, canto 24, brilho da CICLUZ no contorno (Rodrigo, 17/12/2026) */button.setAttribute('aria-controls',box.id);
 let original=null;
 const fold=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
 function restore(){if(!original)return;for(const [el,state]of original){el.hidden=state.hidden;if(el.tagName==='DETAILS')el.open=state.open;el.classList.toggle('sidebar-section-hidden',state.sectionHidden)}original=null;status.hidden=true;status.textContent=''}
 function filter(){const query=fold(input.value);if(!query){restore();return}
  const quadros=[...tree.querySelectorAll(':scope>.menu-quadro')],roots=quadros.flatMap(q=>[...q.children]),entries=[...tree.querySelectorAll('.children>button')];
  if(!original)original=new Map([...quadros,...roots,...entries].map(el=>[el,{hidden:el.hidden,open:el.open,sectionHidden:el.classList.contains('sidebar-section-hidden')}]));
  let count=0;
  for(const root of roots){if(root.classList.contains('sidebar-section-toggle'))continue;
   root.classList.remove('sidebar-section-hidden');
   if(root.tagName==='DETAILS'){
    const own=fold(root.querySelector('summary .menu-name')?.textContent||root.dataset.menuName).includes(query);
    const children=[...root.querySelectorAll(':scope>.children>button')];let matches=0;
    for(const child of children){const show=own||fold(child.textContent).includes(query);child.hidden=!show;if(show)matches++}
    root.hidden=!own&&!matches;if(!root.hidden){root.open=true;count+=matches||1}
   }else{root.hidden=!fold(root.textContent).includes(query);if(!root.hidden)count++}
  }
  for(const q of quadros)q.hidden=![...q.children].some(el=>!el.classList.contains('sidebar-section-toggle')&&!el.hidden);
  status.hidden=count>0;status.textContent=count?'':'Nenhuma opção encontrada.';
 }
 function close(){restore();input.value='';box.hidden=true;button.setAttribute('aria-expanded','false');button.setAttribute('aria-pressed','false');button.setAttribute('aria-label','Abrir busca no menu');button.title='Buscar no menu'}
 button.onclick=()=>{if(!box.hidden){close();return}box.hidden=false;button.setAttribute('aria-expanded','true');button.setAttribute('aria-pressed','true');button.setAttribute('aria-label','Recolher busca no menu');button.title='Recolher busca no menu';input.focus()};
 input.addEventListener('input',filter);input.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();button.focus()}});
 document.addEventListener('cicluz-menu-visibility',close);
})();

// Expansion and selection are independent: only the last menu destination is marked.
(()=>{
 const nav=document.querySelector('.nav-tree');if(!nav)return;
 nav.addEventListener('click',event=>{
  if(event.target.closest('.sidebar-section-toggle'))return;
  const target=event.target.closest('summary,button');if(!target||!nav.contains(target))return;
  nav.querySelectorAll('.menu-selected,.active,[aria-current]').forEach(item=>{
   item.classList.remove('menu-selected','active');item.removeAttribute('aria-current');
  });
  target.classList.add('menu-selected','active');target.setAttribute('aria-current','true');
 });
})();
