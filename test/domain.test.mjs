import test from 'node:test';
import assert from 'node:assert/strict';
import { completion, years, coverage, candidates, directory, seed, doi, validOrcid } from '../domain.mjs';

test('fixture sizes, normalized DOI and ORCID checksum',()=>{
  const d=seed();
  assert.deepEqual([d.profiles.length,d.catalog.length,d.projects.length],[30,40,15]);
  assert.equal(d.profiles.flatMap(p=>p.records.publications).length,60);
  assert.equal(d.profiles.flatMap(p=>p.records.training).length,50);
  assert.equal(doi(' HTTPS://DOI.ORG/10.1234/AbC '),'10.1234/abc');
  assert.equal(validOrcid('0000-0002-1825-0097'),true);
  assert.equal(validOrcid('0000-0002-1825-0098'),false);
});
test('completion excludes categories marked not applicable',()=>{
  const [p]=seed().profiles;
  const original=completion(p);
  p.na=['orcid','documents'];
  assert.ok(original.missing.includes('orcid'));
  assert.equal(completion(p).percent,100);
});
test('simultaneous assignments count once',()=>{
  const p={records:{experience:[{start:'2016-01-01',end:'2020-01-01'},{start:'2018-01-01',end:'2022-01-01'},{start:'2024-01-01',current:true}]}};
  assert.equal(years(p,'2025-01-02'),7);
});
test('search combines accent-insensitive text, crop and experience',()=>{
  const d=seed(), [p]=d.profiles;
  const filter={q:'fitopatologia',crop:'Papa',experience:'5',language:'espanol'};
  const matches=directory(d.profiles,filter);
  assert.ok(matches.some(x=>x.id===p.id));
  assert.ok(matches.every(x=>x.crops.includes('Papa')&&x.records.skills.some(r=>r.title==='Fitopatología')));
  assert.equal(directory(d.profiles,{...filter,experience:'60'}).length,0);
});
test('coverage distinguishes verified records and highlights missing skills',()=>{
  const {profiles}=seed();
  const requirements=['Fitopatología','Criopreservación avanzada','Manejo de suelos'];
  const result=coverage(requirements,profiles.slice(0,1));
  assert.equal(result.percent,67);
  assert.equal(result.supported,33);
  assert.equal(result.rows[1].people.length,0);
  const ranked=candidates({requirements,mandatory:['Fitopatología'],minimumYears:0,crop:'Papa'},profiles);
  assert.ok(ranked[0].skills.includes('Fitopatología'));
  assert.equal(ranked[0].pending.length,0);
});