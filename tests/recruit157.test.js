import test from 'node:test';
import assert from 'node:assert/strict';
import {DISPLAY_ROSTER} from '../dist/client/data.js?v=176';
import {resetRecruitFilters,recruitSlots,toggleRecruitSelection,selectedRecruitSlots,recruitCard} from '../dist/client/recruit-selection.js?v=176';
import {setupScreen} from '../dist/client/screens.js';
test('Selection fills the leftmost vacancy without moving the chief; solo and multiplayer are independent',()=>{
 for(const mode of ['solo','multi']){
  resetRecruitFilters(mode);let ids=[];
  for(const id of ['p0','p12','p13','p14'])ids=toggleRecruitSelection(ids,id,mode);
  ids=toggleRecruitSelection(ids,'p12',mode);
  assert.deepEqual(recruitSlots(ids,mode),['p0',null,'p13','p14']);
  ids=toggleRecruitSelection(ids,'p26',mode);
  assert.deepEqual(ids,['p0','p26','p13','p14']);
  assert.deepEqual(toggleRecruitSelection(ids,'p25',mode),ids);
  ids=toggleRecruitSelection(ids,'p0',mode);
  assert.deepEqual(recruitSlots(ids,mode),[null,'p26','p13','p14']);
  ids=toggleRecruitSelection(ids,'p25',mode);
  assert.deepEqual(ids,['p25','p26','p13','p14']);
  const slots=selectedRecruitSlots(ids,mode);
  assert.equal((slots.match(/class="selected-recruit-slot /g)||[]).length,4);
  assert.equal((slots.match(/class="recruit-chief"/g)||[]).length,1);
  resetRecruitFilters(mode);
 }
});
test('The catalogue keeps one full-body view with separate select and dossier controls',()=>{
 resetRecruitFilters('solo');resetRecruitFilters('multi');
 const ids=['p0','p12','p13','p14'],snapshot=JSON.stringify(DISPLAY_ROSTER);
 for(const mode of ['solo','multi']){
  const html=setupScreen('FR',ids,false,mode==='multi'?{}:null);
  assert.ok(html.indexOf('selected-recruits')<html.indexOf('recruit-controls'));
  assert.ok(!html.includes('PROTOCOLE D’ACTIVATION'));
  assert.ok(!html.includes('2040. Six puissances.'));
  const card=recruitCard(DISPLAY_ROSTER[0],ids,mode);
  assert.doesNotMatch(html,/data-cmd="recruit-view"/);
  assert.doesNotMatch(card,/recruit-flip|recruit-back/);
  assert.equal((card.match(/data-cmd="recruit-details"/g)||[]).length,1);
  assert.equal((card.match(/class="full-body/g)||[]).length,1);
  assert.ok(card.includes(mode==='multi'?'data-cmd="mp-select"':'data-cmd="select-recruit"'));
  assert.ok(card.includes(DISPLAY_ROSTER[0].role));
  assert.match(card,/recruit-stat-tiles/);
  assert.match(card,/recruit-talent-grid/);
 }
 assert.deepEqual(ids,['p0','p12','p13','p14']);assert.equal(JSON.stringify(DISPLAY_ROSTER),snapshot);
 resetRecruitFilters('solo');resetRecruitFilters('multi');
});
