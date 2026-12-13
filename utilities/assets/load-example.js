document.querySelectorAll('[data-bill]').forEach(button=>button.addEventListener('click',()=>{
 const values=JSON.parse(button.dataset.bill);
 const form=button.closest('section').querySelector('form');
 const provider=form.querySelector('#provider');
 provider.value=values.provider;
 provider.dispatchEvent(new Event('change',{bubbles:true}));
 for(const [id,value] of Object.entries(values))form.querySelector('#'+id).value=value;
 form.dispatchEvent(new Event('input',{bubbles:true}));
}));
