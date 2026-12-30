import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
const p=await browser.newPage({viewport:{width:1360,height:880}});
p.on('pageerror',e=>console.error(e.message));p.setDefaultTimeout(2500);
await p.goto(new URL('./index.html',import.meta.url).href);
const read=s=>p.locator('#'+s).textContent();
assert.equal(await read('percent'),'76.8');
await p.screenshot({path:'preview.png'});
await p.selectOption('#devices',{index:1});assert.match(await read('status'),/高液位/);
await p.fill('#range','10');assert.match(await read('status'),/低液位/);
await p.click('#inspect');assert.match(await p.locator('pre').textContent(),/updateDataModel/);await p.click('#close');
await p.click('[data-time="6"]');await p.click('#reset');assert.equal(await read('percent'),'93.2');
await p.setViewportSize({width:370,height:820});assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));console.log('Passed');
}finally{await browser.close()}
