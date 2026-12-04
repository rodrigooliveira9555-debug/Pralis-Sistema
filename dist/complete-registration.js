/* Final-step actions of the Cadastro Completo: status line, "Avançar etapa" in the header and the required-field check on Salvar.
   Saving is in people.js (Etapa 3), on the server, encrypted (DP bloco 04b). The old browser-only draft is gone. */
(()=>{
 const view=document.getElementById('cadastro-completo'),steps=document.getElementById('form-steps');
 if(!view||!steps)return;
 /* Rascunho antigo, só deste navegador, com CPF e dados pessoais: sai do aparelho (bloco 04b). */
 try{localStorage.removeItem('cicluz-cadastro-completo-v1')}catch{}
 const fields=()=>[...steps.querySelectorAll('input,select,textarea')].filter(el=>el.type!=='file'&&!el.dataset.dateDisplay&&!el.dataset.datePicker);
 const status=document.createElement('p');status.className='registration-status';status.setAttribute('role','status');view.querySelector('.form-actions').after(status);
 const next=document.createElement('button');next.type='button';next.className='shortcut-circle registration-next';next.setAttribute('aria-label','Avançar etapa');next.title='Avançar etapa';next.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';next.onclick=()=>document.getElementById('next-step').click();view.querySelector('.head .shortcut-actions').append(next);
 function sync(){next.hidden=!!steps.querySelector('.form-step:last-child.active');view.querySelectorAll('[data-step]').forEach(button=>{if(button.classList.contains('active'))button.setAttribute('aria-current','step');else button.removeAttribute('aria-current')})}
 document.addEventListener('cicluz-registration-step',sync);sync();
 document.addEventListener('cicluz-registration-save',()=>{
  const invalid=fields().find(el=>!el.disabled&&!el.checkValidity());
  if(invalid){const step=[...steps.querySelectorAll('.form-step')].indexOf(invalid.closest('.form-step'));if(step>=0)showStep(step);invalid.reportValidity();invalid.focus();status.textContent='Confira os campos obrigatórios antes de salvar.';return}
 });
})();
