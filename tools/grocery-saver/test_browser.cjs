const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const page=await browser.newPage({viewport});const errors=[];
 page.on("pageerror",e=>errors.push(String(e)));
 await page.goto("file://"+process.cwd()+"/grocery-saver/index.html");
 assert.equal(await page.locator("#moet-product option").count(),11);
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
 console.log("PASS",viewport);
 await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
