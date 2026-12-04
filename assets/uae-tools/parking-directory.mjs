const $=id=>document.getElementById(id),cards=[...document.querySelectorAll('[data-parking-place]')];
function filter(){
 const words=$('parking-search').value.trim().toLocaleLowerCase('en').split(/\s+/).filter(Boolean),emirate=$('parking-emirate').value,type=$('parking-type').value;
 let visible=0;
 for(const card of cards){const match=(!emirate||card.dataset.emirate===emirate)&&(!type||card.dataset.placeType===type)&&words.every(word=>card.dataset.search.includes(word));card.hidden=!match;if(match)visible++;}
 $('parking-count').textContent=`${visible} of ${cards.length} places${visible?'':' — try another name or clear a filter'}`;
}
for(const id of ['parking-search','parking-emirate','parking-type'])$(id).addEventListener('input',filter);
$('parking-clear').addEventListener('click',()=>{for(const id of ['parking-search','parking-emirate','parking-type'])$(id).value='';filter();});
const hash=decodeURIComponent(location.hash.slice(1)),selected=cards.find(card=>card.id===hash);
if(selected){selected.open=true;$('parking-search').value=selected.dataset.name;filter();}
filter();
