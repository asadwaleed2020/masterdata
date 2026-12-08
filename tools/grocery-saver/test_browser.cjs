const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const page=await browser.newPage({viewport});const errors=[];
 page.on("pageerror",e=>errors.push(String(e)));
 await page.goto("file://"+process.cwd()+"/grocery-saver/index.html");
 assert.equal(await page.locator("#catalog article").count(),200);
 assert.equal(await page.locator("#category option").count(),13);
 assert.equal(await page.locator("#moet-product option").count(),18);
 await page.selectOption("#moet-product",{label:"Powdered milk"});
 assert.equal(await page.locator("#moet-results tr").count(),11);
 await page.selectOption("#moet-product",{label:"Red lentils (dry and canned)"});
 assert.match(await page.locator("#moet-summary").innerText(),/Mixed product types/);
 await page.selectOption("#moet-product",{label:"White bread slices"});
 assert.equal(await page.locator("#moet-results tr").count(),11);
 await page.selectOption("#moet-pack","0.6");
 assert.equal(await page.locator("#moet-results tr").count(),7);
 await page.selectOption("#moet-sort","pack");
 assert.match(await page.locator("#moet-summary").innerText(),/Nesto/);
 await page.fill("#q","rice");
 assert.ok((await page.locator("#catalog").innerText()).includes("Basmati rice"));
 assert.equal(await page.locator("#area option").count(),7);
 assert.equal(await page.locator("#catalog button:not([disabled])").count(),0);
 assert.equal(await page.locator('meta[name="robots"]').getAttribute("content"),"noindex,nofollow");
 assert.deepEqual(errors,[]);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Page overflow");
 
 // Synthetic observations exercise the importer and basket arithmetic, never production data.
 await page.fill("#q","");
 const day=new Date(Date.now()-86400000).toISOString().slice(0,10);
 const stale=new Date(Date.now()-10*86400000).toISOString().slice(0,10);
 const record=(groupId,productName,retailer,price,observedAt=day)=>({groupId,productId:groupId+"--synthetic-test",productName,retailer,emirate:"Dubai",branch:"Synthetic branch",price,observedAt,sourceUrl:"https://example.com/test-fixture",rights:"own-observation",rightsEvidence:"Synthetic fixture, no publication"});
 const fixture=[record("milk-2-l","Test milk 2 L","Test A",10),record("milk-2-l","Test milk 2 L","Test B",12),record("milk-2-l","Test milk 2 L","Test C",1),record("milk-2-l","Test milk 2 L","Test D",1,stale),record("eggs-30-pcs","Test eggs 30 pcs","Test A",15),record("eggs-30-pcs","Test eggs 30 pcs","Test B",20),record("eggs-30-pcs","Test eggs 30 pcs","Test D",1,stale)];
 await page.locator("#file").setInputFiles({name:"fixture.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(fixture))});
 await page.waitForFunction(()=>document.getElementById("importmsg").textContent.includes("Loaded 7"));
 await page.selectOption("#area","Dubai");
 await page.locator("#catalog article").filter({hasText:"Test milk 2 L"}).getByRole("button",{name:"Add to basket"}).click();
 await page.locator("#catalog article").filter({hasText:"Test eggs 30 pcs"}).getByRole("button",{name:"Add to basket"}).click();
 const totals=await page.locator("#totals").innerText();
 assert.match(totals,/Test A[^\n]*Lowest observed/);
 assert.match(totals,/25\.00/);
 assert.match(totals,/32\.00/);
 assert.match(totals,/7\.00/);
 assert.match(totals,/Test C[^\n]*1\/2 items, incomplete/);
 assert.doesNotMatch(totals,/Test D/);
 assert.deepEqual(errors,[]);

 console.log("PASS",viewport);
 await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
