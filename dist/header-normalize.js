(()=>{let queued=false;const viewStates=new WeakMap();const plus='<path d="M12 5v14M5 12h14"/>',documentIcon='<path d="M14 2H5v20h14V7zM14 2v5h5M8 12h8M8 16h8"/>';
function normalize(){document.querySelectorAll('.view>.panel>.head').forEach(head=>{const title=head.querySelector('h2');if(!title)return;let tools=head.querySelector(':scope>.shortcut-actions');if(!tools){tools=document.createElement('div');tools.className='shortcut-actions';head.append(tools)}let icon=head.querySelector('.sector-icon,.config-inherit-icon');if(icon&&icon.parentElement!==head)head.prepend(icon);if(!icon){icon=document.createElement('span');icon.className='sector-icon config-inherit-icon header-origin-icon';icon.setAttribute('aria-hidden','true');const view=head.closest('.view');const path=typeof icons!=='undefined'?(icons[view?.id]||icons.records||icons.settings):documentIcon;icon.innerHTML='<svg viewBox="0 0 24 24">'+path+'</svg>';head.prepend(icon)}for(const button of [...head.querySelectorAll(':scope>button:not(.header-identity-toggle),:scope>.shortcut-actions>.btn')]){const label=button.getAttribute('aria-label')||button.title||button.textContent.trim();button.title=label;button.setAttribute('aria-label',label);button.classList.remove('btn');button.classList.add('shortcut-circle');button.style.setProperty('border-radius','50%','important');button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+(/^(?:\+|Novo|Nova|Adicionar)/i.test(label)?plus:documentIcon)+'</svg>';tools.append(button)}const identity=[...head.children].find(el=>el!==tools&&el.contains(title));if(identity){identity.classList.add('header-identity');identity.style.minWidth='0'}head.dataset.headerStandard='yes';title.title=title.textContent;
const view=head.closest('.view'),visible=view.classList.contains('show'),signature=title.textContent+'|'+(identity?.querySelector('p')?.textContent||'');
const previous=viewStates.get(view);
if(visible&&(!previous?.visible||previous.signature!==signature))head.classList.remove('header-identity-collapsed');
viewStates.set(view,{visible,signature});
let toggle=head.querySelector(':scope>.header-identity-toggle');
if(!toggle){
 toggle=document.createElement('button');toggle.type='button';toggle.className='header-identity-toggle';
 toggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 15 7-7 7 7"/></svg>';
 const identityId='header-identity-'+head.closest('.view').id;
 if(identity){identity.id=identity.id||identityId;toggle.setAttribute('aria-controls',identity.id)}
 const update=()=>{const collapsed=head.classList.contains('header-identity-collapsed');toggle.setAttribute('aria-expanded',String(!collapsed));toggle.setAttribute('aria-label',collapsed?'Expandir título':'Recolher título');toggle.title=collapsed?'Expandir título':'Recolher título';if(identity)identity.inert=collapsed};
 toggle.onclick=()=>{head.classList.toggle('header-identity-collapsed');update()};head.append(toggle);toggle.refreshTitleState=update;
}
toggle.refreshTitleState?.();})}
window.addEventListener('DOMContentLoaded',()=>{normalize();
new MutationObserver(records=>{if(records.some(r=>r.target.matches?.('.view')))normalize()}).observe(document.querySelector('main'),{attributes:true,subtree:true,attributeFilter:['class']});
document.addEventListener('cicluz-menu-visibility',()=>{if(document.body.classList.contains('mobile-menu-visible'))return;document.querySelectorAll('.view.show>.panel>.head').forEach(head=>{head.classList.remove('header-identity-collapsed');head.querySelector('.header-identity-toggle')?.refreshTitleState?.()})});
new MutationObserver(()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;normalize()})}).observe(document.body,{childList:true,subtree:true})});})();
