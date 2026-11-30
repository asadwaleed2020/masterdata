import test from 'node:test';import assert from 'node:assert/strict';import {validateLink} from './validation.mjs';
test('valid UAE product',()=>assert.equal(validateLink('https://www.noon.com/uae-en/test/N123/p/','product'),'https://www.noon.com/uae-en/test/N123/p/'));
test('reject category and wrong country',()=>{for(const u of ['https://www.noon.com/uae-en/luggage/','https://www.noon.com/saudi-en/test/N123/p/'])assert.throws(()=>validateLink(u,'product'));});
test('reject unsafe or misleading host',()=>{for(const u of ['http://noon.com/a','https://noon.com.evil.example/a','https://user:pass@noon.com/a'])assert.throws(()=>validateLink(u,'affiliate'));});
test('accept supported affiliate host without claiming tracking verified',()=>assert.equal(validateLink('https://noon.link/example','affiliate'),'https://noon.link/example'));
