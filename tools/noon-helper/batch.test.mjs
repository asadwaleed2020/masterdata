import test from 'node:test';import assert from 'node:assert/strict';import {parseBatch,productKey,compareRedirect} from './batch.mjs';
const url='https://www.noon.com/uae-en/item/Z123/p/?o=abc&store=ST1';
test('valid batch',()=>assert.equal(parseBatch(JSON.stringify([{name:'Test item',destination:url}])).length,1));
test('duplicate variant rejected even with marketing query',()=>assert.throws(()=>parseBatch(JSON.stringify([{name:'One',destination:url},{name:'Two',destination:url+'&utm_source=x'}]))));
test('duplicate name rejected',()=>assert.throws(()=>parseBatch(JSON.stringify([{name:'One',destination:url},{name:'one',destination:url.replace('Z123','Z124')}]))));
test('offer variants remain distinct',()=>assert.notEqual(productKey(url),productKey(url.replace('abc','def'))));
test('redirect checks correct campaign and product',()=>{const r=compareRedirect(url,url+'&utm_medium=AFF8ae891f8dcf1&utm_campaign=CMP2ce0b63a6a1anoon&utm_source=C1000264L');assert.ok(Object.values(r).every(Boolean));});
test('wrong offer rejected',()=>assert.equal(compareRedirect(url,url.replace('abc','def')).offerMatch,false));
