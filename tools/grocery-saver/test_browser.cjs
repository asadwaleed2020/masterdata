const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const preview="grocery-test-pack";
fs.mkdirSync(preview,{recursive:true});
fs.copyFileSync("grocery-saver/index.html",preview+"/index.html");
fs.copyFileSync("grocery-saver/product-images.js",preview+"/product-images.js");
if(fs.existsSync("grocery-saver/images"))fs.cpSync("grocery-saver/images",preview+"/images",{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const page=await browser.newPage({viewport});const errors=[];
 page.on("pageerror",e=>errors.push(String(e)));
 await page.goto("file://"+process.cwd()+"/grocery-saver/index.html");
 assert.equal(await page.locator("#catalog article").count(),200);
 const imageMap=await page.evaluate(()=>window.IONIC_GROCERY_IMAGES);
 assert.ok(imageMap&&typeof imageMap==="object");
 const values=[...new Set(Object.values(imageMap))];
 if(values.length){
  for(const slug of values){assert.match(slug,/^[a-z0-9]+(?:-[a-z0-9]+)*$/);const path="grocery-saver/images/"+slug+".webp";assert.ok(fs.existsSync(path),"Missing illustration: "+path);assert.ok(fs.statSync(path).size<20000,"Oversize illustration: "+path)}
  const thumbs=page.locator("#catalog .grocery-thumb");
  assert.ok(await thumbs.count()>0,"Mapped products must render thumbnails");
  const expectedThumbs=await thumbs.count();
  const dimensions=await thumbs.evaluateAll(async imgs=>Promise.all(imgs.map(async img=>{img.loading="eager";await img.decode();return [img.naturalWidth,img.naturalHeight]})));
  assert.equal(await thumbs.count(),expectedThumbs);
  assert.ok(dimensions.every(([w,h])=>w===256&&h===256),"Invalid thumbnail dimensions");
 }else assert.equal(await page.locator("#catalog .grocery-thumb").count(),0);
 assert.equal(await page.locator("#category option").count(),13);
 assert.equal(await page.locator("#moet-product option").count(),18);
 await page.selectOption("#moet-product",{label:"White eggs"});
 await page.selectOption("#moet-pack","30");
 assert.match(await page.locator("#moet-summary").innerText(),/Carrefour/);
 await page.screenshot({path:preview+"/ministry-"+viewport.width+".png",fullPage:false});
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
 fs.writeFileSync(preview+"/synthetic-test-basket.json",JSON.stringify(fixture,null,2)+"\n");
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
 await page.locator("#totals").scrollIntoViewIfNeeded();
 await page.screenshot({path:preview+"/basket-"+viewport.width+".png",fullPage:false});
 assert.deepEqual(errors,[]);

 fs.writeFileSync(preview+"/READ-ME.txt","GROCERY SAVER DEVELOPMENT TEST ONLY\nOpen index.html in your browser after unzipping.\nThe Ministry table contains historical commodity-level prices, not live store quotations.\nTo test the basket, import synthetic-test-basket.json, select Dubai, and add Test milk 2 L and Test eggs 30 pcs. Test A totals AED 25, Test B AED 32. Test C is incomplete; stale Test D must not rank. All test brands, stores and prices in the JSON are invented only for testing. The fixture expires after seven days under the freshness rule. Do not publish it.\n");
 console.log("PASS",viewport);
 await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
