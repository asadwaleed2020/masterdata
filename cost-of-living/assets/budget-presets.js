document.querySelectorAll('[data-budget]').forEach(button=>button.addEventListener('click',()=>{
 const form=button.closest('section').querySelector('form[data-mode="budget"]');
 const values=JSON.parse(button.dataset.budget);
 for(const [id,value] of Object.entries(values))form.querySelector('#'+id).value=value;
 form.dispatchEvent(new Event('input',{bubbles:true}));
}));
