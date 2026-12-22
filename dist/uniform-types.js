/* DES - Tipos de Uniforme (19/11/2026, Rodrigo): cadastro das peças de uniforme, em Gestão de Pessoas › Cadastros.
   A lista nasce com as peças que já vinham no sistema (uniforms-data.js) e passa a ser guardada em cicluz-uniformes-tipos-v1 no
   primeiro salvamento. Os códigos (uni-01…) nunca mudam: lançamentos, compras, estoque e referência por cargo apontam para eles.
   Tipo não é apagado, só desativado: o inativo some das escolhas novas e continua aparecendo no histórico. */
(()=>{
'use strict';
const D=window.CicluzUniformData,U=window.CicluzUniformUI;if(!D||!U)return;
const {el,button,fold,confirmDialog}=U;
const ACCENT='var(--section-accent,#ef4444)',GRUPO='Cadastros',TITULO='DES - Tipos de Uniforme',PATH=menuCrumb(MENU_PESSOAS,GRUPO,TITULO);
/* Ícone de cada peça (19/11/2026, Rodrigo): segue o que está escrito no nome — boné, touca, camisa, calça, avental ou calçado. Traço
   simples, no mesmo peso dos outros ícones de linha. Peça que não é nenhuma dessas usa a camisa. */
const ICONES_PECA={
 camisa:'<path d="M8 3 3 7l3 4 2-1v10h8V10l2 1 3-4-5-4a4 4 0 0 1-8 0z"/>',
 calca:'<path d="M7 3h10l1.5 18H14l-2-11-2 11H5.5z"/><path d="M7 6.5h10"/>',
 bone:'<path d="M4 15a8 8 0 0 1 16 0"/><path d="M4 15h15.5c1.8 0 3 1.1 3 2.5H9.5"/><path d="M12 7V5.5"/>',
 touca:'<path d="M5 15.5V13a7 7 0 0 1 14 0v2.5"/><path d="M4 15.5h16V20H4z"/><path d="M9 15.5V20M15 15.5V20"/>',
 avental:'<path d="M9 5h6v3.5l3 2.5v10H6V11l3-2.5z"/><path d="M9 5c0-3 6-3 6 0"/><path d="M10 14.5h4v3h-4z"/>',
 calcado:'<path d="M3 9v8h18v-1.3c0-1.3-.9-2.3-2.2-2.6L15 12.5l-4-4-2.5 2z"/><path d="M3 20h18"/><path d="M12 12.5l1.5-1.5M14.5 14l1.5-1.5"/>'
};
const NOMES_PECA=[['camisa','Camisa'],['calca','Calça'],['bone','Boné'],['touca','Touca'],['avental','Avental'],['calcado','Calçado']];
/* O ícone escolhido no cadastro vale; sem escolha (automático), vale o que está escrito no nome. Ícone da biblioteca é guardado pelo id. */
function desenhoDe(id){return ICONES_PECA[id]||window.CicluzIconLibrary?.custom.find(x=>x.id===id)?.path||''}
function iconeDaPeca(u){const escolhido=u.icon&&desenhoDe(u.icon);if(escolhido)return escolhido;const p=fold(u.name.split(' - ').pop());if(p.startsWith('bone'))return ICONES_PECA.bone;if(p.startsWith('touca'))return ICONES_PECA.touca;if(p.startsWith('calcado'))return ICONES_PECA.calcado;if(p.startsWith('calca'))return ICONES_PECA.calca;if(p.startsWith('avental'))return ICONES_PECA.avental;return ICONES_PECA.camisa}

const view=el('section','view');view.id='uniform-types-view';view.style.setProperty('--menu-accent',ACCENT);
const panel=el('div','panel form-demo uniforms-panel');panel.style.setProperty('--panel-color',ACCENT);panel.style.setProperty('--panel-text','var(--section-text,#9c1c1c)');
const head=el('div','head'),heading=el('div');heading.append(el('h2',null,TITULO),el('p',null,PATH));head.append(heading);
const body=el('div','content uniforms-content');panel.append(head,body);view.append(panel);document.querySelector('main').append(view);
addShortcuts(view.id,()=>menuBack(MENU_PESSOAS,GRUPO)());
body.append(el('p','profiles-note','Peças de uniforme usadas em Uniformes Entrega (-) Recebimento (+), no controle de estoque e na referência por cargo. O grupo junta as peças na hora de escolher.'));
const aviso=el('p','profiles-error');aviso.setAttribute('role','alert');

/* Cadastro em janela */
const form=el('form','uniforms-form transferencia-tela transferencia-corpo');form.noValidate=true;form.hidden=true;
const nome=el('input'),grupo=el('input'),categoria=el('select'),grupos=el('datalist');let ativa=true;
nome.maxLength=80;nome.placeholder='Ex.: LOJA/ATENDIMENTO - CAMISA M';grupo.maxLength=60;grupo.placeholder='Ex.: LOJA/ATENDIMENTO';grupos.id='uniform-types-grupos';grupo.setAttribute('list',grupos.id);
categoria.add(new Option('Selecione',''));for(const c of [...D.categories,'Outro'])categoria.add(new Option(c,c));
const erro=el('p','uniforms-wide profiles-error');erro.setAttribute('role','alert');
/* Identidade no padrão único do sistema (U.blocoIcone / U.previaIcone, o desenho do cadastro de grupo): "Automático"
   segue o nome; depois as seis peças e os ícones importados na biblioteca do sistema. O cartão de prévia mostra o ícone que vai valer. */
const opcoesDeIcone=()=>[{id:'',label:'Automático (pelo nome)',desenho:iconeDaPeca({name:nome.value||''})},...NOMES_PECA.map(([id,n])=>({id,label:n,desenho:ICONES_PECA[id]})),...(window.CicluzIconLibrary?.custom||[]).filter(x=>x.path).map(x=>({id:x.id,label:x.label||x.name||'Ícone da biblioteca',desenho:x.path}))];
const previa=U.previaIcone(),icone=U.blocoIcone({rotulo:'Ícone do tipo de uniforme',opcoes:opcoesDeIcone(),escolhido:'',aoMudar:()=>pintarPrevia()});
function repintarIcones(){const v=icone.valor;icone.pintar(opcoesDeIcone());icone.definir(v)}
function pintarPrevia(){previa.pintar(iconeDaPeca({name:nome.value||'',icon:icone.valor}),nome.value.trim().toLocaleUpperCase('pt-BR')||'Nome do uniforme')}
nome.addEventListener('input',()=>{if(!icone.valor)repintarIcones();pintarPrevia()});
/* O vínculo da peça com o cargo (e do EPI, do risco e do exame) fica em DES - Vinculação Rápida (22/12/2026). */
const cargosDoTipo=id=>Object.values(window.CicluzUniformStore?.get().references||{}).filter(r=>(r.items||[]).some(i=>i.uniformId===id)).length;
const acoes=el('div','uniforms-wide actions'),salvar=el('button','btn','Salvar');salvar.type='submit';acoes.append(button('Cancelar',()=>reset(),'btn ghost'),salvar);
/* Formulário linha por linha (padrão da Nova Transferência, 27/11/2026, Washington): grupos com o título acima e quadro de linhas de 52 px. Dados do tipo de uniforme
   (nome, grupo, categoria e a situação com a chave) e Identificador (a escolha do ícone e, fechando o grupo, a prévia). As peças vêm de CicluzTransferencias.pecas,
   que carrega depois deste arquivo: as linhas só são montadas na primeira vez que a janela abre. Antes: quadro de identidade com rótulos em cima e cartão de situação. */
let linhaSit=null,montado=false;
function montar(){if(montado)return true;const P=window.CicluzTransferencias?.pecas;if(!P)return false;const {linha,linhaDe,quadro,secao}=P;
 linhaSit=linha('Situação do tipo de uniforme');const bIcone=el('div','transferencia-bloco'),bPrevia=el('div','transferencia-bloco');bIcone.append(icone.box);bPrevia.append(previa.box);
 form.append(secao('Dados do tipo de uniforme',quadro(linhaDe('Nome do uniforme (peça e tamanho) *',nome),linhaDe('Grupo *',grupo),linhaDe('Categoria *',categoria),linhaSit)),secao('Identificador',quadro(bPrevia,bIcone)),grupos,erro,acoes);
 montado=true;return true}
/* A chave nasce a cada abertura, com a situação do tipo aberto, e troca a anterior dentro da mesma linha. */
function pintarSituacao(){linhaSit.querySelector('.account-status-row')?.remove();linhaSit.append(window.CicluzTransferencias.pecas.chave('Situação do tipo de uniforme',ativa,['Ativo','Inativo'],v=>{ativa=v}))}
const resumo=el('div','uniform-types-resumo'),wrap=el('div'),kits=el('div','uniform-types-kits'),parametrosBox=el('div');body.append(aviso,form,resumo,wrap,kits,parametrosBox);/* parametrosBox: descontos de uniforme danificado e não devolvido (15/12/2026, antes em DES - Parâmetros do DP). *//* resumo e kits: React (src/telas/uniformes/Tipos.tsx, 10/12/2026). */
let editando=null;
function reset(){U.closeEditor(form);form.hidden=true;editando=null;nome.value='';grupo.value='';categoria.value='';ativa=true;icone.definir('');erro.textContent=''}
function abrir(titulo){if(!montar()){aviso.textContent='A tela não carregou por completo. Recarregue a página.';return}grupos.replaceChildren(...[...new Set(D.uniforms.map(u=>u.family))].map(f=>new Option(f)));pintarSituacao();repintarIcones();pintarPrevia();erro.textContent='';U.openEditor(form,titulo,reset)}
function novo(){reset();abrir('Novo tipo de uniforme')}
function editar(u){reset();editando=u.id;nome.value=u.name;grupo.value=u.family;categoria.value=u.category;ativa=u.active!==false;icone.definir(u.icon&&desenhoDe(u.icon)?u.icon:'');abrir('Editar tipo de uniforme: '+u.name)}
function gravar(mudar){if(D.falhou()){erro.textContent='Não foi possível ler os tipos de uniforme salvos. Nada foi gravado para não sobrescrever os dados.';return false}
 const tipos=D.uniforms.map(u=>({id:u.id,name:u.name,category:u.category,family:u.family,active:u.active!==false,...(u.icon?{icon:u.icon}:{})}));mudar(tipos);try{D.gravarTipos(tipos);return true}catch{erro.textContent='Não foi possível salvar neste navegador.';return false}}
form.onsubmit=e=>{e.preventDefault();erro.textContent='';const n=nome.value.trim().toLocaleUpperCase('pt-BR'),g=grupo.value.trim().toLocaleUpperCase('pt-BR'),c=categoria.value,errs=[];
 if(!n)errs.push('Informe o nome do uniforme.');if(!g)errs.push('Informe o grupo.');if(!c)errs.push('Selecione a categoria.');
 if(n&&D.uniforms.some(u=>u.id!==editando&&fold(u.name)===fold(n)))errs.push('Já existe um tipo de uniforme com este nome.');
 if(errs.length){erro.textContent=errs[0];return}
 const era=editando,escolhido=icone.valor,ok=gravar(tipos=>{if(era){const t=tipos.find(u=>u.id===era);Object.assign(t,{name:n,family:g,category:c,active:ativa});if(escolhido)t.icon=escolhido;else delete t.icon}
  else{const maior=tipos.reduce((m,u)=>{const x=/^uni-(\d+)$/.exec(u.id);return x?Math.max(m,+x[1]):m},0);tipos.push({id:'uni-'+String(maior+1).padStart(2,'0'),name:n,family:g,category:c,active:ativa,...(escolhido?{icon:escolhido}:{})})}});
 if(!ok)return;reset();render();window.CicluzComprasUI?.avisar((era?'Tipo de uniforme atualizado: ':'Tipo de uniforme cadastrado: ')+n+'.')};
function alternar(u){const rodar=()=>{if(gravar(tipos=>{const x=tipos.find(y=>y.id===u.id);x.active=u.active===false}))render();return null};
 if(u.active!==false)confirmDialog('Desativar tipo de uniforme?','"'+u.name+'" deixa de aparecer em novos lançamentos, compras e referências. O estoque e o histórico continuam como estão.','Desativar',rodar,()=>{});else rodar()}

function render(){const cu=window.CicluzComprasUI;wrap.replaceChildren();aviso.textContent=D.falhou()?'Não foi possível ler os tipos de uniforme salvos neste navegador. Nada será gravado para não sobrescrever os dados.':'';if(!cu)return;
 const lista=D.uniforms,sec=cu.secao('Tipos de Uniforme',undefined,cu.pontaDaLista(lista.length,lista.length+(lista.length===1?' tipo cadastrado':' tipos cadastrados'))),linhas=el('div','compras-lista');
 sec.querySelector('.compras-secao-cab h3').replaceChildren(cu.botaoTitulo('Novo Tipo de Uniforme','Cadastrar peça de uniforme',novo));
 if(!lista.length)linhas.append(cu.vazio('Nenhum tipo de uniforme cadastrado.','Use "Novo Tipo de Uniforme" para cadastrar.'));
 for(const u of lista){const on=u.active!==false,row=cu.linhaLista({icone:iconeDaPeca(u),titulo:u.name,detalhe:u.category+' · grupo '+u.family+' · '+(q=>q===1?'1 cargo':q+' cargos')(cargosDoTipo(u.id)),direita:el('span','account-list-state',on?'Ativo':'Inativo'),acoes:{rotulo:u.name,lista:linhas,aoEditar:()=>editar(u),aoExcluir:()=>alternar(u)}});
  U.botaoSituacao(row,on,u.name);if(!on)row.classList.add('inativo');linhas.append(row)}
 sec.append(linhas);wrap.append(sec);window.CicluzUniformesTelas?.tipos?.()}

window.CicluzUniformTypes={ICONES_PECA,NOMES_PECA,iconeDaPeca};
window.showUniformTypes=()=>{document.querySelectorAll('.view').forEach(x=>x.classList.remove('show'));view.classList.add('show');document.getElementById('crumb').textContent=PATH;const t=document.getElementById('title');if(t)t.textContent=TITULO;D.recarregar();reset();render();window.CicluzParametrosDp?.montar(parametrosBox,['uniforme']);window.CicluzParametrosDp?.atualizar();window.CicluzUniformStore?.carregar().then(()=>{if(view.classList.contains('show'))render()});normalizeHeaderActions(view)};
})();
