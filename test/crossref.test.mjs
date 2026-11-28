import test from 'node:test';
import assert from 'node:assert/strict';
import { lookupDoi } from '../crossref.mjs';

test('maps public DOI metadata and leaves absent fields blank',async()=>{
  const fetchFixture=async(url)=>{
    assert.equal(url.origin,'https://api.crossref.org');
    assert.equal(url.pathname,'/works/10.1234%2Fexample');
    return new Response(JSON.stringify({message:{title:['Artículo de prueba'],published:{'date-parts':[[2025,3]]},author:[{given:'Alicia',family:'Ficticia'}]}}));
  };
  const result=await lookupDoi('https://doi.org/10.1234/Example','',fetchFixture);
  assert.equal(result.year,'2025');
  assert.equal(result.published,'2025-03');
  assert.equal(result.authors,'Alicia Ficticia');
  assert.equal(result.journal,'');
});
test('reports a missing DOI with a distinct status and validates before sending',async()=>{
  await assert.rejects(lookupDoi('10.1234/test','',async()=>new Response(null,{status:404})),{status:404});
  await assert.rejects(lookupDoi('not-a-doi','',async()=>assert.fail('Unexpected call')),{status:400});
});