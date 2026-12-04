import test from 'node:test';
import assert from 'node:assert/strict';
import {validateDailyCurrency, dailyConversion} from '../../assets/uae-tools/currency-core.mjs';
const now = Date.now(), update = Math.floor((now-3600000)/1000);
const feed = {result:'success',base_code:'AED',time_last_update_unix:update,time_next_update_unix:update+86400,rates:{AED:1,USD:.2723,EUR:.25,JPY:40,INR:23.5,PKR:76}};
test('one daily table supports foreign-to-foreign conversion and its inverse',()=>{
 const {rates}=validateDailyCurrency(feed,now);
 assert.ok(Math.abs(dailyConversion(100,'USD','JPY',rates).total-100*40/.2723)<1e-8);
 const forward=dailyConversion(100,'EUR','INR',rates);
 assert.ok(Math.abs(dailyConversion(forward.total,'INR','EUR',rates).total-100)<1e-10);
 assert.deepEqual(dailyConversion(0,'USD','EUR',rates),{total:0,rate:.25/.2723});
 assert.equal(dailyConversion(200,'JPY','JPY',rates).total,200);
 for(const [amount,from,to] of [[-1,'AED','USD'],[NaN,'AED','USD'],[1e13,'AED','USD'],[1,'BAD','AED'],[1,'constructor','AED']]) assert.equal(dailyConversion(amount,from,to,rates),null);
});
test('provider date governs freshness and expired data is rejected',()=>{
 assert.equal(validateDailyCurrency(feed,now).stale,false);
 assert.equal(validateDailyCurrency(feed,(update+86401)*1000).stale,true);
 assert.throws(()=>validateDailyCurrency(feed,(update+172801)*1000));
 assert.throws(()=>validateDailyCurrency({...feed,time_next_update_unix:update}));
 assert.throws(()=>validateDailyCurrency({...feed,time_last_update_unix:Math.floor(now/1000)+600}));
 assert.throws(()=>validateDailyCurrency({...feed,base_code:'USD'}));
 assert.throws(()=>validateDailyCurrency({...feed,result:'error'}));
});
test('bad rate values are excluded and an invalid base is rejected',()=>{
 const data=validateDailyCurrency({...feed,rates:{...feed.rates,BAD:-1,TXT:'2',NAN:NaN,INF:Infinity,bad:2}});
 for(const code of ['BAD','TXT','NAN','INF','bad']) assert.equal(Object.hasOwn(data.rates,code),false);
 assert.throws(()=>validateDailyCurrency({...feed,rates:{AED:2,USD:1}}));
});
