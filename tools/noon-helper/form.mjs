// Selectors taken from the operator's screenshot; actual DOM requires a local test.
export async function fillNoonForm(page,name,destination){
 if(new URL(page.url()).hostname!=='affiliates.noon.partners')throw Error('Open the Noon Partners dashboard first.');
 const input=page.getByPlaceholder('Enter Link Name',{exact:true});
 if(!await input.isVisible()){
  await page.getByRole('button',{name:'Generate Custom Link',exact:true}).click({timeout:10000});
 }
 await input.fill(name,{timeout:10000});
 await page.getByPlaceholder('Enter Page URL',{exact:true}).fill(destination,{timeout:10000});
}
export async function submitNoonForm(page){
 if(new URL(page.url()).hostname!=='affiliates.noon.partners')throw Error('Unexpected dashboard domain.');
 await page.getByRole('button',{name:'Generate Link',exact:true}).click({timeout:10000});
}
