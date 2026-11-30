import test from 'node:test';import assert from 'node:assert/strict';import {buildResult} from './exchange.mjs';
const destination='https://www.noon.com/uae-en/item/Z123/p/?o=abc',affiliateUrl='https://s.noon.com/test';
const batch=[{name:'Correct name',destination}],rows=[{name:'Old name',destination,affiliateUrl,variantConfirmedByOperator:true}];
const report=[{destination,affiliateUrl,redirectVerified:true,status:200,checkedAt:new Date().toISOString(),finalUrl:destination+'&utm_medium=AFF8ae891f8dcf1&utm_campaign=CMP2ce0b63a6a1anoon&utm_source=C1000264L'}];
test('exports only matching verified data with batch name',()=>{const x=buildResult(batch,rows,report);assert.equal(x.verified[0].name,'Correct name');assert.equal(x.verified[0].commissionVerified,false);assert.equal(x.pending.length,0);assert.equal('finalUrl' in x.verified[0],false);});
test('unverified links withheld',()=>assert.equal(buildResult(batch,rows,[]).verified.length,0));
test('wrong tracking withheld',()=>assert.equal(buildResult(batch,rows,[{...report[0],finalUrl:destination}]).verified.length,0));
test('stale report withheld',()=>assert.equal(buildResult(batch,rows,[{...report[0],checkedAt:'2020-01-01T00:00:00Z'}]).verified.length,0));
test('duplicate local rows withheld',()=>assert.equal(buildResult(batch,[...rows,...rows],report).verified.length,0));
