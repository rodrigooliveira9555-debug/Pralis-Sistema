/* DES - Completo Colaborador C/Dependente (DP bloco 04b): a tela de sempre (4 etapas, index.html) grava no servidor, cifrado.
   Este arquivo só traduz a tela para o contrato da API (servidor/shared/src/dp/completo.ts), pelo rótulo de cada campo, e conversa
   com a API. Quem decide quando gravar e com quem é o people.js (Etapa 3). Nada do Completo fica guardado no aparelho. */
(()=>{
'use strict';
const ROTULOS={
 pessoais:{'Nome completo':'nomeCompleto','CPF':'cpf','Data de nascimento':'nascimento','Sexo':'sexo','Estado civil':'estadoCivil','Raça/cor':'racaCor','Nacionalidade':'nacionalidade','Qual é sua nacionalidade?':'qualNacionalidade','Naturalidade':'naturalidade','UF onde nasceu':'ufNascimento','Escolaridade':'escolaridade','Primeiro emprego com carteira assinada?':'primeiroEmprego','Está recebendo seguro-desemprego?':'seguroDesemprego','Nome da mãe':'nomeMae','Nome do pai':'nomePai','Nome social':'nomeSocial'},
 endereco:{'CEP':'cep','Logradouro':'logradouro','Número':'numero','Complemento':'complemento','Bairro':'bairro','Município':'municipio','UF':'uf','Telefone':'telefone','E-mail':'email'},
 dependente:{'Nome completo':'nome','Data de nascimento':'nascimento','Parentesco':'parentesco','Sexo':'sexo','Estado civil':'estadoCivil','Escolaridade':'escolaridade','Nacionalidade':'nacionalidade','CPF':'cpf'},
 marcas:{'Imposto de renda':'impostoRenda','Salário-família':'salarioFamilia','Plano de saúde':'planoSaude','Auxílio-creche':'auxilioCreche'}
};
/* O rótulo é o texto do <label>; o padrão de campos do site (compras-ui) o embrulha depois em span.compras-rotulo. */
const rotulo=x=>{const l=x.closest('label');if(!l)return'';const r=l.querySelector('.compras-rotulo');return(r?r.textContent:[...l.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('')).replace(/\s*\*\s*$/,'').trim()};
const campos=raiz=>raiz?[...raiz.querySelectorAll('input,select,textarea')].filter(x=>x.type!=='file'&&!x.dataset.dateDisplay&&!x.dataset.datePicker):[];
const quadro=(steps,nome)=>steps.querySelector('[data-quadro="'+nome+'"]');
function lerQuadro(raiz,mapa,destino){for(const x of campos(raiz)){const k=mapa[rotulo(x)];if(k)destino[k]=x.value.trim()}return destino}
/* CPF volta com a máscara da tela (000.000.000-00): o field-validation.js exige esse formato para salvar. */
function escreverQuadro(raiz,mapa,origem){for(const x of campos(raiz)){const k=mapa[rotulo(x)];if(k&&k in origem)x.value=k==='cpf'?cpfBR(origem[k]??''):origem[k]??''}}

/* Tela → dados do contrato. */
function coletar(steps){
 const deps=[...steps.querySelectorAll('.dep-card')].map(card=>{const d=lerQuadro(card.querySelector('.form-fields'),ROTULOS.dependente,{});
  for(const x of card.querySelectorAll('input[type=checkbox]')){const k=ROTULOS.marcas[rotulo(x)];if(k)d[k]=x.checked}for(const k of Object.values(ROTULOS.marcas))d[k]=!!d[k];return d});
 const tem=quadro(steps,'Dependentes')?.querySelector('select');
 return {pessoais:lerQuadro(quadro(steps,'Dados pessoais'),ROTULOS.pessoais,{}),endereco:lerQuadro(quadro(steps,'Endereço e contato'),ROTULOS.endereco,{}),temDependentes:tem?tem.value:'',dependentes:deps};
}
/* Dados gravados → tela (os cartões de dependente são os da própria tela, pelo botão de sempre). */
function preencher(steps,dados){
 steps.querySelectorAll('.dep-card').forEach(c=>c.remove());
 for(const x of campos(steps))if(['checkbox','radio'].includes(x.type))x.checked=false;else x.value='';
 if(!dados)return;
 escreverQuadro(quadro(steps,'Dados pessoais'),ROTULOS.pessoais,dados.pessoais||{});
 escreverQuadro(quadro(steps,'Endereço e contato'),ROTULOS.endereco,dados.endereco||{});
 const tem=quadro(steps,'Dependentes')?.querySelector('select');if(tem)tem.value=dados.temDependentes||'';
 for(const d of dados.dependentes||[]){document.getElementById('add-dependent').click();const card=[...steps.querySelectorAll('.dep-card')].pop();
  escreverQuadro(card.querySelector('.form-fields'),ROTULOS.dependente,d);for(const x of card.querySelectorAll('input[type=checkbox]')){const k=ROTULOS.marcas[rotulo(x)];if(k)x.checked=!!d[k]}card.querySelector('select')?.dispatchEvent(new Event('change'))}
}
/* Para a ficha do colaborador: [rótulo, valor] na ordem da tela, só o que foi preenchido. */
const dataBR=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'')?v.slice(8,10)+'/'+v.slice(5,7)+'/'+v.slice(0,4):v;
const cpfBR=v=>/^\d{11}$/.test(v||'')?v.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/,'$1.$2.$3-$4'):v;
const fone=v=>/^\d{10,11}$/.test(v||'')?'('+v.slice(0,2)+') '+v.slice(2,-4)+'-'+v.slice(-4):v;
const cep=v=>/^\d{8}$/.test(v||'')?v.slice(0,5)+'-'+v.slice(5):v;
const FORMATO={cpf:cpfBR,nascimento:dataBR,telefone:fone,cep};
function linhasDe(mapa,origem){const out=[];for(const [r,k] of Object.entries(mapa)){const v=origem?.[k];if(v)out.push([r,(FORMATO[k]||String)(v)])}return out}
function linhas(dados){
 if(!dados)return {resumo:[],dependentes:[]};
 const resumo=[...linhasDe(ROTULOS.pessoais,dados.pessoais),...linhasDe(ROTULOS.endereco,dados.endereco)];if(dados.temDependentes)resumo.push(['Você tem dependentes?',dados.temDependentes]);
 return {resumo,dependentes:(dados.dependentes||[]).map(d=>[...linhasDe(ROTULOS.dependente,d),...Object.entries(ROTULOS.marcas).filter(([,k])=>d[k]).map(([r])=>[r,'Informado'])])};
}

/* API: devolve {ok,data} ou {ok:false,erro,codigo,detalhes}. */
async function pedir(metodo,caminho,corpo){try{const r=await fetch('/api/dp/colaboradores/'+caminho,{method:metodo,credentials:'same-origin',headers:{'content-type':'application/json'},...(corpo?{body:JSON.stringify(corpo)}:{})});let j=null;try{j=await r.json()}catch{}
 if(r.ok)return {ok:true,data:j&&j.data};return {ok:false,codigo:j&&j.code||'',detalhes:j&&j.details||null,erro:(j&&j.title)||'Não foi possível falar com o servidor. Confira a internet e tente de novo.'}}
 catch{return {ok:false,codigo:'',detalhes:null,erro:'Sem conexão com o servidor. Nada foi gravado.'}}}
const ler=id=>pedir('GET',encodeURIComponent(id)+'/completo');
const gravar=(id,dados,versao)=>pedir('PUT',encodeURIComponent(id)+'/completo',{dados,versao:versao??null});
const gravarSemVinculo=dados=>pedir('POST','completo',{dados});

window.CicluzCadastroCompleto={coletar,preencher,linhas,ler,gravar,gravarSemVinculo};
})();
