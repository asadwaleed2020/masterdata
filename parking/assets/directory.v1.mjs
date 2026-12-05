const $ = id => document.getElementById(id);
const cards = [...document.querySelectorAll('[data-parking-place]')];
const lower = value => value.trim().toLocaleLowerCase('en').replace(/\s+/g,' ');
function filter() {
  const query = lower($('parking-search').value), words = query.split(' ').filter(Boolean);
  const emirate = $('parking-emirate').value, type = $('parking-type').value;
  const eligible = card => (!emirate || card.dataset.emirate === emirate) && (!type || card.dataset.placeType === type);
  const exact = query && cards.some(card => eligible(card) && lower(card.dataset.name) === query);
  let visible = 0;
  for (const card of cards) {
    const match = eligible(card) && (exact ? lower(card.dataset.name) === query : words.every(word => card.dataset.search.includes(word)));
    card.hidden = !match;
    if (match) visible++;
  }
  $('parking-count').textContent = `${visible} of ${cards.length} places${visible ? '' : ' — try another name or clear a filter'}`;
}
const filters = ['parking-search','parking-emirate','parking-type'];
function clear() { for (const id of filters) $(id).value=''; filter(); }
for (const id of filters) $(id).addEventListener('input',filter);
$('parking-clear').addEventListener('click',clear);
function revealAnchor() {
  let hash = '';
  try { hash = decodeURIComponent(location.hash.slice(1)); } catch {}
  const selected = cards.find(card => card.id === hash);
  if (selected) { clear(); selected.open=true; selected.scrollIntoView({block:'start'}); }
}
filter();
revealAnchor();
window.addEventListener('hashchange',revealAnchor);
