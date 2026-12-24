(()=>{
const storage='cicluz-location-tree-v1';let tree=[],transferHistory=[];try{const saved=JSON.parse(localStorage.getItem(storage)||'[]');tree=Array.isArray(saved)?saved:saved.tree||[];transferHistory=Array.isArray(saved.history)?saved.history:[]}catch{}
const segments=value=>Array.from(new Intl.Segmenter('pt-BR',{granularity:'grapheme'}).segment(String(value||'').normalize('NFC')),x=>x.segment);const abbreviation=value=>segments(String(value||'').trim()).slice(0,3).join('').toLocaleUpperCase('pt-BR');const initials=node=>abbreviation(node?.sigla||node?.name)||'AR';const ink=hex=>{const c=hex.replace('#','');return (parseInt(c.slice(0,2),16)*299+parseInt(c.slice(2,4),16)*587+parseInt(c.slice(4,6),16)*114)/1000>150?'#171717':'#fff'};
const descendantCount=node=>(node.children||[]).reduce((total,child)=>total+1+descendantCount(child),0);const itemCountLabel=node=>{const total=descendantCount(node);return total+(total===1?' item':' itens')};
const levels=['Área','Setor','Subsetor','Subsetor'];const colors=['#7c3aed','#eab308','#ef4444','#f97316','#22c55e','#2563eb'];const paths=[icons.groups,icons.overview,icons.team,icons.records,icons.settings,...Object.entries(jobIcons).filter(([id])=>!id.startsWith('custom-')).map(([,svg])=>svg.replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'')),...Object.values(icons)];
const iconPath=id=>CicluzIconLibrary.custom.find(x=>x.id===id)?.path||paths[id]||paths[0];
/* Escolha de áreas e setores com o MESMO desenho da tela de cadastro (19/11/2026, Rodrigo): a mesma árvore, os mesmos quadros,
   ícones, cores e contagem, só para leitura, com uma caixa de marcar à esquerda do ícone. Marcar um item marca os níveis acima dele;
   desmarcar um item desmarca tudo o que está abaixo. Item inativo só aparece se já estava marcado.
   Opções: `conjunto` (Set de quem chama, usado no lugar de um novo), `permitidos` (Set de ids que podem aparecer, além dos já marcados)
   e `aoMudar` (chamado a cada marcação). `unico` (23/11/2026, Zé): escolhe UM item (área, setor ou subsetor), sem cascata. */
function seletorDeLocais(selecionados,{conjunto,permitidos,aoMudar,unico}={}){let arvore=[];try{const saved=JSON.parse(localStorage.getItem(storage)||'[]');arvore=Array.isArray(saved)?saved:saved.tree||[]}catch{}
 const botao=(label,fn,cls)=>{const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.onclick=fn;return b};
 const chosen=conjunto||new Set(selecionados||[]),abertos=new Set(),box=document.createElement('div');box.className='location-tree unidades-arvore';
 const abrirMarcados=(pool)=>pool.some(n=>{const dentro=abrirMarcados(n.children||[]);if(dentro)abertos.add(n.id);return dentro||chosen.has(n.id)});abrirMarcados(arvore);
 const desmarcar=n=>{chosen.delete(n.id);(n.children||[]).forEach(desmarcar)};
 /* Seleção em cascata (19/11/2026, Rodrigo, corrigida no mesmo dia): marcar um nível marca tudo o que está ABAIXO dele (o que estiver
    ativo e permitido) e nada acima. Marcar um nível de baixo fica só nele: o de cima não é marcado. Desmarcar um nível desmarca o que
    está abaixo e também os níveis acima (eles deixam de estar inteiros). */
 const marcarAbaixo=(n,inativoAcima)=>{for(const f of n.children||[]){const inativo=!!f.inactive||inativoAcima;if(inativo||(permitidos&&!permitidos.has(f.id)))continue;chosen.add(f.id);marcarAbaixo(f,inativo)}};
 const todosComFilhos=(pool,out=[])=>{for(const n of pool){if((n.children||[]).length){out.push(n.id);todosComFilhos(n.children,out)}}return out};
 /* Quem aparece: o que é permitido, o que já está marcado e os níveis de cima que levam até eles (esses sem caixa de marcar). */
 const visivel=n=>!permitidos||permitidos.has(n.id)||chosen.has(n.id)||(n.children||[]).some(visivel);
 /* Barra fixa no topo do quadro. Expandir / recolher tudo é UM botão só, o mesmo da barra de baixo das telas: redondo, na cor do
    cabeçalho, com a seta para cima e para baixo; um toque expande tudo, o seguinte recolhe. */
 const barra=document.createElement('div');barra.className='escolha-barra';const contagem=document.createElement('small');contagem.className='profiles-note';contagem.setAttribute('role','status');
 let tudoAberto=false;const alternarTudo=botao('',()=>{tudoAberto=!tudoAberto;abertos.clear();if(tudoAberto)todosComFilhos(arvore).forEach(id=>abertos.add(id));render()},'compras-redondo escolha-expandir');alternarTudo.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 9 7-6 7 6M5 15l7 6 7-6"/></svg>';
 const pintarAlternar=()=>{const r=tudoAberto?'Recolher tudo':'Expandir tudo';alternarTudo.title=r;alternarTudo.setAttribute('aria-label',r);alternarTudo.setAttribute('aria-expanded',String(tudoAberto))};
 barra.append(contagem,alternarTudo);
 function draw(pool,container,level,branchColor,pais,inativoAcima){for(const node of pool){const corNo=(level>1&&branchColor)||node.color||colors[0]; /* a cor é da área: setor e subsetor usam a dela (29/11/2026); local sem cor não quebra a janela */const inativo=!!node.inactive||inativoAcima;if(inativo&&!chosen.has(node.id))continue;if(!visivel(node))continue;const soCaminho=!!permitidos&&!permitidos.has(node.id)&&!chosen.has(node.id);
   const wrap=document.createElement('div');wrap.className='location-node'+(level===1?' location-area-frame':'')+(inativo?' is-inactive':'');wrap.dataset.level=level;wrap.style.setProperty('--branch-color',branchColor||corNo);wrap.style.setProperty('--node-color',corNo);wrap.dataset.open=String(abertos.has(node.id));
   const row=document.createElement('div');row.className='location-row';row.style.setProperty('--node-color',corNo);row.style.setProperty('--node-ink',ink(corNo));
   const temFilhos=(node.children||[]).some(visivel),alternar=()=>{abertos.has(node.id)?abertos.delete(node.id):abertos.add(node.id);render()};
   if(temFilhos){const expand=botao('',alternar,'location-expand');expand.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg>';expand.setAttribute('aria-label','Expandir ou recolher '+node.name);expand.setAttribute('aria-expanded',String(abertos.has(node.id)));row.append(expand)}else{const spacer=document.createElement('span');spacer.className='location-expand-spacer';spacer.setAttribute('aria-hidden','true');row.append(spacer)}
   const c=document.createElement('input');c.type='checkbox';c.className='compras-hier-caixa';c.checked=chosen.has(node.id);c.dataset.level=level;c.setAttribute('aria-label','Marcar '+node.name);c.style.setProperty('--menu-accent',branchColor||corNo);
   if(soCaminho){c.disabled=true;c.style.visibility='hidden'}
   c.onchange=()=>{if(unico){const sim=c.checked;chosen.clear();if(sim)chosen.add(node.id);render();if(aoMudar)aoMudar();return}if(c.checked){chosen.add(node.id);marcarAbaixo(node,inativo)}else{desmarcar(node);pais.forEach(p=>chosen.delete(p.id))}render();if(aoMudar)aoMudar()};
   const icon=document.createElement('span');icon.className='location-icon location-initials';if(node.identityMode==='icon')icon.innerHTML='<svg viewBox="0 0 24 24">'+iconPath(node.icon||0)+'</svg>';else icon.textContent=initials(node);/* área (1º da lista): cores invertidas, como no organograma — quadrado branco, letra e contorno na cor da área (30/11/2026) */if(level===1){icon.classList.add('location-icon-area');icon.style.background='#fff';icon.style.color=corNo}else{icon.style.background=corNo;icon.style.color=ink(corNo)}icon.style.setProperty('--node-ink',level===1?corNo:ink(corNo));icon.setAttribute('aria-hidden','true');
   const title=botao(node.name,temFilhos?alternar:()=>c.click(),'location-name'),copy=document.createElement('span');copy.className='location-copy';copy.append(title);
   if(inativo){const off=document.createElement('small');off.className='pill location-inactive-pill';off.textContent='Inativo';copy.append(off)}
   if(level<4){const count=document.createElement('small');count.className='financial-count location-count';count.textContent=itemCountLabel(node);copy.append(count)}
   row.append(c,icon,copy);wrap.append(row);
   if(temFilhos&&abertos.has(node.id)){const children=document.createElement('div');children.className='location-children';draw(node.children,children,level+1,branchColor||corNo,[...pais,node],inativo);wrap.append(children)}container.append(wrap)}}
 function render(){box.replaceChildren(barra);pintarAlternar();contagem.textContent=chosen.size===1?'1 selecionado':chosen.size+' selecionados';if(!arvore.length){const p=document.createElement('p');p.className='profiles-note';p.textContent='Nenhuma área cadastrada em DES - Área / Setor.';box.append(p)}draw(arvore,box,1,null,[],false)}
 render();return {box,chosen}}
/* CAMPO RECOLHIDO (19/11/2026, Rodrigo): dentro do cadastro fica só o botão "Áreas e setores" e o resumo do que está marcado; a
   árvore abre numa janela própria (a mesma seletorDeLocais), com Cancelar · Confirmar — igual ao Objeto do contrato. Nada muda no
   cadastro enquanto a janela não é confirmada. Opções: titulo (rótulo em cima do botão), selecionados ou conjunto, permitidos, aoMudar. */
function campoDeLocais({titulo='',selecionados,conjunto,permitidos,aoMudar}={}){const chosen=conjunto||new Set(selecionados||[]),cu=window.CicluzComprasUI;
 const box=document.createElement('div');box.className='uniforms-wide campo-de-locais';const resumo=document.createElement('div');resumo.className='campo-de-locais-resumo';resumo.setAttribute('role','status');
 const ler=()=>{try{const saved=JSON.parse(localStorage.getItem(storage)||'[]');return Array.isArray(saved)?saved:saved.tree||[]}catch{return []}};
 const nota=t=>{const p=document.createElement('small');p.className='profiles-note';p.textContent=t;return p};
 function pintar(){resumo.replaceChildren();const topos=(n,out=[])=>{for(const f of n.children||[]){if(chosen.has(f.id))out.push(f.name);else topos(f,out)}return out};
  for(const a of ler()){if(chosen.has(a.id)){resumo.append(nota(a.name+' (área inteira)'));continue}const d=topos(a);if(d.length)resumo.append(nota(a.name+': '+d.slice(0,6).join(', ')+(d.length>6?' e mais '+(d.length-6):'')))}
  if(!resumo.children.length)resumo.append(nota('Nenhuma área vinculada.'))}
 function abrir(){const temp=new Set(chosen);if(!cu)return;
  cu.dialogo({titulo:'Áreas e setores',largo:true,rotuloSalvar:'Confirmar',cor:'var(--section-accent,#ef4444)',corTexto:'var(--section-text,#9c1c1c)',quadro:'Áreas e setores',
   montar:form=>{const arv=seletorDeLocais(null,{conjunto:temp,permitidos});arv.box.classList.add('compras-largo');form.append(arv.box)},
   salvar:()=>{chosen.clear();temp.forEach(id=>chosen.add(id));pintar();if(aoMudar)aoMudar()}})}
 if(titulo){const r=document.createElement('span');r.className='compras-rotulo';r.textContent=titulo;box.append(r)}
 const b=cu?cu.botaoTitulo('Áreas e setores','Escolher áreas e setores',abrir):document.createElement('button');if(!cu){b.type='button';b.className='btn';b.textContent='Áreas e setores';b.onclick=abrir}
 box.append(b,resumo);pintar();return {box,chosen,pintar}}
/* ESCOLHA ÚNICA EM JANELA (23/11/2026, Zé): a mesma árvore, para campos que guardam UM local (setor de estoque do produto, local do
   estoque da produção). O campo é o U.campoArvore do Compras; aqui ficam a janela e o caminho do local ("Área › Setor › Subsetor"). */
function janelaUnica({titulo='Áreas e setores',atual='',aoEscolher,cor,corTexto}={}){const cu=window.CicluzComprasUI;if(!cu)return;const temp=new Set(atual?[atual]:[]);
 cu.dialogo({titulo,largo:true,rotuloSalvar:'Confirmar',quadro:'Áreas e setores',...(cor?{cor,corTexto}:{}),
  montar:form=>{const arv=seletorDeLocais(null,{conjunto:temp,unico:true});arv.box.classList.add('compras-largo');form.append(arv.box)},
  salvar:()=>aoEscolher([...temp][0]||'')})}
function caminhoDe(id){let raiz=[];try{const saved=JSON.parse(localStorage.getItem(storage)||'[]');raiz=Array.isArray(saved)?saved:saved.tree||[]}catch{}
 const achar=(pool,antes)=>{for(const n of pool){const c=[...antes,n.name];if(n.id===id)return c;const f=achar(n.children||[],c);if(f)return f}return null};const c=id?achar(raiz,[]):null;return c?c.join(' › '):''}
/* Nome ↔ nó (para campos que, por herança do S1, gravam o NOME do local: área do produto, filtros da contagem e do pedido).
   A busca pelo nome ignora maiúsculas, minúsculas e acentos e fica com o primeiro nó que casar. */
function nosPlanos(){let raiz=[];try{const saved=JSON.parse(localStorage.getItem(storage)||'[]');raiz=Array.isArray(saved)?saved:saved.tree||[]}catch{}const out=[];const andar=p=>p.forEach(n=>{out.push(n);andar(n.children||[])});andar(raiz);return out}
const dobrarNome=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleUpperCase('pt-BR');
function idPorNome(nome){const d=dobrarNome(nome);return d?(nosPlanos().find(n=>dobrarNome(n.name)===d)||{}).id||'':''}
function nomeDe(id){return (nosPlanos().find(n=>n.id===id)||{}).name||''}
/* Cargos da área (24/11/2026): cada área, setor ou subsetor guarda cargoIds (ids fixos dos cargos). É a única cópia do vínculo; o organograma e a tela de permissões leem daqui. */
function acharNoPorId(id,lista=tree){for(const n of lista){if(n.id===id)return n;const f=acharNoPorId(id,n.children||[]);if(f)return f}return null}
function cargosDaArea(id){return [...(acharNoPorId(id)?.cargoIds||[])]}
function gravarArvore(){try{localStorage.setItem(storage,JSON.stringify({tree,history:transferHistory}));return true}catch{return false}}
function definirCargosDaArea(id,ids){const n=acharNoPorId(id);if(!n)return false;const novos=[...new Set(ids.map(String))];
 /* No setor e subsetor o cargo é um posto (P-62): cargo novo vira posto sem horário; o que saiu da lista sai dos postos. */
 if(nivelDe(id)>1){const ps=(n.postos||[]).filter(p=>novos.includes(String(p.cargoId)));novos.forEach(c=>{if(!ps.some(p=>String(p.cargoId)===c))ps.push(postoNovo(c))});return definirPostos(id,ps)}
 const antes=n.cargoIds;n.cargoIds=novos;if(gravarArvore())return true;n.cargoIds=antes;return false}
/* POSTOS (Rodrigo, 29/11/2026 — Organograma Multifuncional real, PROJECT_BRAIN/11 P-62): no setor e subsetor (nunca na área) cada cargo ligado é um
   POSTO { id, cargoId, horarioId, contratacao, pagamento } — o cargo com UM horário / escala. Os postos são a fonte; cargoIds do lugar é refeito deles a cada gravação
   (o Acesso por Tela, a hierarquia e o servidor continuam lendo cargoIds). Na área os cargoIds antigos ficam guardados, sem posto (o organograma pede para mover a um setor).
   Conversão única (marca cicluz-organograma-real-v1; cópia inteira antes em cicluz-location-tree-v1-copia-antes-organograma-real): cada cargoId de setor, local
   ou sublocal vira um posto SEM horário no mesmo lugar. Nada é apagado. */
const FLAG_POSTOS='cicluz-organograma-real-v1';
function novoIdLugar(){return crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')}
const postoNovo=cargoId=>({id:'pt-'+novoIdLugar(),cargoId:String(cargoId),horarioId:'',contratacao:'clt',pagamento:'mensalista',vagas:1});
/* Vagas previstas do posto (DP bloco 03b, Marco 03/12/2026): inteiro de 0 a 99; posto gravado antes conta 1. */
const vagasDe=p=>Number.isInteger(p&&p.vagas)&&p.vagas>=0&&p.vagas<=99?p.vagas:1;
function nivelDe(id,lista=tree,nivel=1){for(const n of lista){if(n.id===id)return nivel;const f=nivelDe(id,n.children||[],nivel+1);if(f)return f}return 0}
function paiDe(id,lista=tree,pai=null){for(const n of lista){if(n.id===id)return pai;const f=paiDe(id,n.children||[],n);if(f!==undefined)return f}return undefined}
const cargoIdsDosPostos=postos=>[...new Set(postos.map(p=>String(p.cargoId)).filter(Boolean))];
function migrarPostos(){let feito=null;try{feito=localStorage.getItem(FLAG_POSTOS)}catch{return}if(feito)return;
 try{const atual=localStorage.getItem(storage);if(atual!==null&&localStorage.getItem(storage+'-copia-antes-organograma-real')===null)localStorage.setItem(storage+'-copia-antes-organograma-real',atual)}catch{return}
 let postos=0,naArea=0;const andar=(lista,nivel)=>lista.forEach(no=>{if(nivel===1)naArea+=(no.cargoIds||[]).length;else if(!Array.isArray(no.postos)){no.postos=(no.cargoIds||[]).map(postoNovo);postos+=no.postos.length}andar(no.children||[],nivel+1)});andar(tree,1);
 if(!gravarArvore())return;try{localStorage.setItem(FLAG_POSTOS,JSON.stringify({version:1,em:new Date().toISOString(),postos,cargosNaArea:naArea}))}catch{}}
migrarPostos();
/** Postos do lugar (cópia). */
function postosDe(id){return structuredClone(acharNoPorId(id)?.postos||[])}
/** Grava os postos do setor ou subsetor e refaz cargoIds. A área não recebe posto. */
function definirPostos(id,postos){const n=acharNoPorId(id);if(!n||nivelDe(id)<2)return false;const antes={postos:n.postos,cargoIds:n.cargoIds};n.postos=postos.map(p=>({id:p.id||'pt-'+novoIdLugar(),cargoId:String(p.cargoId),horarioId:p.horarioId||'',contratacao:p.contratacao||'clt',pagamento:p.pagamento||'mensalista',vagas:vagasDe(p)}));n.cargoIds=cargoIdsDosPostos(n.postos);if(gravarArvore())return true;Object.assign(n,antes);return false}
/** Lugares em lista (área, setor, subsetor), na ordem do cadastro, com nível, pai, cor e postos. */
function lugares(){const out=[];const andar=(lista,nivel,pai)=>lista.forEach(n=>{const x={id:n.id,nome:n.name,sigla:abbreviation(n.sigla||n.name)||'?',cor:(pai&&pai.cor)||n.color||colors[0],nivel,nivelNome:levels[nivel-1],paiId:pai?pai.id:null,inativo:!!n.inactive||!!(pai&&pai.inativo),fora:!!n.foraDoOrganograma,cargoIds:[...(n.cargoIds||[])],postos:structuredClone(n.postos||[])};out.push(x);andar(n.children||[],nivel+1,x)});andar(tree,1,null);return out}
/** Abre a janela do cadastro para criar (paiId = onde; sem paiId = área) ou editar (id) um lugar; aoSalvar recebe o id do lugar gravado. */
function editarLugar({id,paiId,aoSalvar,excluir}={}){if(id){const n=acharNoPorId(id);if(!n)return;const pai=paiDe(id)||null;editor(n,pai?pai.children:tree,nivelDe(id),pai,x=>aoSalvar&&aoSalvar(x.id),excluir);return}
 const pai=paiId?acharNoPorId(paiId):null;if(paiId&&!pai)return;const nivel=pai?nivelDe(paiId)+1:1;if(nivel>4)return;if(pai)pai.children=pai.children||[];editor(null,pai?pai.children:tree,nivel,pai,x=>aoSalvar&&aoSalvar(x.id))}
/** O lugar aparece ou não no organograma (Rodrigo, 29/11/2026: no tópico se escolhe o que já existe no cadastro). Tirar não apaga nada do cadastro. */
function definirNoOrganograma(id,mostrar){const n=acharNoPorId(id);if(!n)return false;const antes=n.foraDoOrganograma;if(mostrar)delete n.foraDoOrganograma;else n.foraDoOrganograma=true;if(gravarArvore())return true;if(antes)n.foraDoOrganograma=antes;else delete n.foraDoOrganograma;return false}
function areasComCargos(){const out=[];const andar=lista=>lista.forEach(n=>{out.push({id:n.id,name:n.name,cargoIds:[...(n.cargoIds||[])]});andar(n.children||[])});andar(tree);return out}
window.CicluzLocationTree={cargosDaArea,definirCargosDaArea,areasComCargos,postosDe,definirPostos,lugares,editarLugar,definirNoOrganograma,NIVEIS:levels,seletor:seletorDeLocais,campo:campoDeLocais,janelaUnica,caminhoDe,idPorNome,nomeDe,mesmoNome:(a,b)=>dobrarNome(a)===dobrarNome(b),
  // Para a tela React DES - Área / Setor: a árvore e o histórico vivos, gravar, desfazer uma gravação que falhou e o desenho do nó.
  arvore:()=>tree,transferencias:()=>transferHistory,gravar:gravarArvore,restaurar:(t,h)=>{tree=t;transferHistory=h},
  CORES:colors,iniciais:initials,tinta:ink,iconeDe:iconPath,contagem:itemCountLabel};
/* Editor de área, setor e subsetor no padrão do Novo cliente (antes linha por linha, 27/11/2026, Washington): janela do sistema (U.dialogo) com grupos de título pequeno
   acima e quadro de linhas de 52 px. Dados (nome e situação), Identificador e Ciclo do produto. Desde 24/12/2026 (Rodrigo: "pode passar") é a janela do padrão novo (a do Novo cliente e dos Grupos), com as peças de CicluzTransferencias.padrao, que
   carrega depois deste arquivo: são lidas só ao abrir. A cor da janela é a da origem; a cor do item aparece na prévia. Antes: janela própria com rótulo em cima, cabeçalho próprio e cartões. */
function editor(node,pool,level,parent,aoSalvar,excluir){const U=window.CicluzComprasUI,P=window.CicluzTransferencias?.padrao;
 if(!U||!P||!U.identificador){alert('A tela não carregou por completo. Recarregue a página.');return}
 const nivel=levels[level-1],fem=level===1,nomeNivel=nivel.toLocaleLowerCase('pt-BR'),tituloBase=(node?'Editar ':'Cadastrar ')+nivel;
 let selected=node?.icon||0,ativo=!node?.inactive,name,identifier,color,tituloJanela;
 /* A cor é da área (29/11/2026): só a área escolhe; setor e subsetor usam a da área onde estão e mostram de onde ela vem. */
 const area=level===1?null:(()=>{let a=parent;for(let p=a&&paiDe(a.id);p;p=paiDe(a.id))a=p;return a})();
 U.dialogo({titulo:tituloBase,subtitulo:document.querySelector('.view.show .head p')?.textContent||document.getElementById('crumb')?.textContent||'',largo:true,padrao:true,classe:'compras-form-padrao lancamento-tela',cor:'var(--section-accent,#ef4444)',corTexto:'var(--section-text,#9c1c1c)',
  montar:(form,d)=>{tituloJanela=d.querySelector('h2');
   name=document.createElement('input');name.required=true;name.maxLength=120;name.value=node?.name||'';
   const X=P;
   const linhaSit=X.chave('Situação '+(fem?'da área':level===2?'do setor':'do subsetor'),ativo,fem?['Ativa','Inativa']:['Ativo','Inativo'],v=>{ativo=v});
   const qDados=X.quadro('Dados '+(fem?'da ':'do ')+nomeNivel,X.campo('Nome '+(fem?'da ':'do ')+nomeNivel+' *',name),linhaSit);{const n=document.createElement('small');n.className='compras-nota-linha';n.textContent='Inativo não aparece para novos vínculos; o histórico é mantido.'+(level>1?' Cargos, patrimônio e produtos deste lugar se ligam no DES - Organograma Multifuncional.':'');linhaSit.classList.add('compras-linha-com-nota');linhaSit.append(n)}
   /* O Identificador (Rodrigo, 24/12/2026: "aplicar esse modelo em tudo"): a PEÇA ÚNICA (dist/compras/identificador.js), a mesma do Modelo de
      Lançamento e dos Grupos. A área escolhe a cor (a Cor e o Personalizar cor do modelo); setor e subsetor usam a da área (sem a Cor). Os dados
      gravados são os mesmos de antes (identityMode, sigla, icon e color). Antes: o Tipo, a prévia, a paleta, "Minhas cores" e a galeria com "Mais ícones". */
   const corDaArea=area?(area.color||colors[0]):null;
   const icones=[...paths.map((path,i)=>({id:i,path,label:window.CicluzBakeryIcons.find(x=>x.path===path)?.label||'Ícone '+(i+1)})),...CicluzIconLibrary.custom.map(x=>({id:x.id,path:x.path,label:x.label}))];
   identifier=U.identificador({icones,valor:{modo:node?.identityMode||'text',icone:selected,letras:node?(node.sigla||initials(node)):'',cor:corDaArea||node?.color||colors[0]},comCor:!area,nomeNaLinha:false,rotuloNome:'Nome '+(fem?'da ':'do ')+nomeNivel,compactar:abbreviation,gravar:true,aberto:!node,
    aoMudar:v=>{const cod=v.modo==='text'?abbreviation(v.letras):'';if(tituloJanela)tituloJanela.textContent=(cod?cod+' - ':'')+tituloBase}});
   const refresh=()=>identifier.definirNome(name.value);
   name.oninput=()=>{name.setCustomValidity('');refresh()};
   const body=document.createElement('div');body.className='compras-largo compras-etapa';body.append(qDados,identifier);
   /* Etapas do ciclo do produto (DP bloco 14a, Marco 09/12/2026: "na Estrutura"): a matriz das 11 etapas do lugar, gravada à parte (dist/dp/setor-etapas.js). */
   if(node&&window.CicluzSetorEtapas){const abrirEtapas=()=>window.CicluzSetorEtapas.abrir({localId:node.id,nome:node.name,aoGravar:t=>{resumo.textContent=t}});const et=X.linhaAdicionar('Etapas do ciclo do produto','Configurar',abrirEtapas,abrirEtapas);et.querySelectorAll('.lancamento-anexo-seta').forEach(s=>s.remove());et.botao.setAttribute('aria-label','Configurar as etapas do ciclo do produto');{const sv=et.botao.querySelector('svg');if(sv&&typeof icons!=='undefined'&&icons.settings)sv.innerHTML=icons.settings}const resumo=document.createElement('span');resumo.className='lancamento-linha-valor';et.querySelector('.lancamento-anexar-botoes')?.before(resumo);window.CicluzSetorEtapas.resumo(node.id).then(t=>{resumo.textContent=t});body.append(X.quadro('Ciclo do produto',et))}
   /* Aberta pelo Organograma Multifuncional (duplo clique): excluir dali tira o lugar do desenho com toda a hierarquia de baixo; o cadastro fica. */
   if(node&&excluir&&U.botaoRemover)body.append(X.quadro(excluir.legenda,X.linha(excluir.rotulo,U.botaoRemover(excluir.rotulo,()=>{d.close();excluir.acao()}))));
   form.append(body);
   refresh()},
  salvar:()=>{const value=name.value.trim();if(!value)return 'Informe o nome.';
   if(pool.some(n=>n!==node&&n.name.toLocaleLowerCase('pt-BR')===value.toLocaleLowerCase('pt-BR'))){const mensagem='Este nome já existe neste nível.';name.setCustomValidity(mensagem);name.reportValidity();return mensagem}
   if(!identifier.validar())return 'Preencha até 3 caracteres.';
   const lido=identifier.ler(),identidade={identityMode:lido.modo,sigla:abbreviation(lido.letras)};selected=lido.icone;color={value:lido.cor};
   const antes=structuredClone(tree);let salvo=node;
   const corGravada=area?{}:{color:color.value};if(node){Object.assign(node,{...identidade,icon:selected,name:value,...corGravada,inactive:!ativo});if(area)delete node.color}else{salvo={cargoIds:[],...(level>1?{postos:[]}:{}),id:novoIdLugar(),...identidade,icon:selected,name:value,...corGravada,inactive:!ativo,children:[]};pool.push(salvo)}
   if(!gravarArvore()){tree.splice(0,tree.length,...antes);return 'Não foi possível salvar neste navegador.'}
   if(!area)remember();if(aoSalvar)aoSalvar(salvo)}})}
/* A tela DES - Área / Setor (Gestão de Pessoas › Cadastros) é React desde 09/12/2026: servidor/telas-site/src/telas/area. Ela lê a árvore
   viva por arvore()/transferencias(), grava por gravar() e abre a janela de cadastro por editarLugar, como as outras telas. */
})();
