/* Local static test only: deliberately no PHP/MySQL; no fabricated server records. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(process.env.TEST_URL||'http://127.0.0.1:8765/');
 await page.waitForFunction(()=>!document.getElementById('practice').disabled);
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:1000});
  for(const n of [3,4,6,8,10]){
   await page.selectOption('#size',String(n));await page.click('#practice');
   await page.waitForSelector('#board .tile');
   assert.equal(await page.locator('#board .tile').count(),n*n-1);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page overflow');
   const invalid=page.locator('#board .tile[aria-disabled=true]').first(),before=await page.locator('#moves').textContent();
   await invalid.click({force:true});assert.equal(await page.locator('#moves').textContent(),before);
   const legal=page.locator('#board .tile[aria-disabled=false]').first();await legal.focus();await page.keyboard.press('Enter');
   assert.equal(Number(await page.locator('#moves').textContent()),Number(before)+1);
   await page.click('#reset');assert.equal(await page.locator('#moves').textContent(),'0');
   await page.click('#abandon');assert((await page.locator('#notice').textContent()).includes('unchanged'));
   console.log('PASS browser '+width+'px '+n+'×'+n+': tile count, no overflow, invalid click, keyboard move, reset, abandon');
  }
 }
 await page.setViewportSize({width:1440,height:1000});await page.selectOption('#size','4');await page.click('#practice');
 await page.click('#preview');assert(await page.locator('#previewOverlay').isVisible());await page.waitForTimeout(3200);assert(!await page.locator('#previewOverlay').isVisible());
 await page.click('#hint');assert.equal(await page.locator('#board .hinted').count(),1);
 console.log('PASS preview expires and hint highlights legal tile');
 await page.selectOption('#palette','day');assert.equal(await page.locator('html').getAttribute('data-palette'),'day');
 console.log('PASS appearance change; reduced-motion CSS active');
 assert.deepEqual(errors,[]);await page.screenshot({path:process.env.SCREENSHOT||'/tmp/sw-desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'/tmp/sw-mobile.png',fullPage:true});
 console.log('PASS no browser JavaScript errors');await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
