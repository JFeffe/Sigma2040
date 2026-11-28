import test from 'node:test';import assert from 'node:assert/strict';
import * as E from '../dist/client/engine.js';import {navigationAvailability,gameShell} from '../dist/client/shell.js';import {COUNTRIES} from '../dist/client/data.js';
const fresh=()=>E.createGame('FR',['p0','p12','p13','p14'],42);
test('Module indicator counts satellite and HQ capacity, including expiry and ended games',()=>{
 const s=fresh(),agent=E.team(s)[0];
 assert.equal(navigationAvailability(s).operations.badge,'3');
 agent.country='DE';E.assign(s,agent.id,'protect');assert.equal(navigationAvailability(s).operations.badge,'2');
 E.activateTech(s,'relay');assert.equal(navigationAvailability(s).operations.badge,'1');
 E.activateTech(s,'ai');assert.equal(navigationAvailability(s).operations,null);
 E.cancel(s,agent.id);s.turn=4;assert.equal(navigationAvailability(s).operations.badge,'3');
 s.factions.FR.budget=0;assert.ok(navigationAvailability(s).operations);
 s.ended='defeat';assert.deepEqual(navigationAvailability(s),{});
});
test('Government indicator follows actual eligibility: cost, cooldown and an available target or effect',()=>{const s=fresh(),f=s.factions.FR;assert.ok(navigationAvailability(s).government);f.confidence=4;assert.equal(navigationAvailability(s).government,null);f.confidence=20;f.lastFavor={type:'funding',turn:1};assert.equal(navigationAvailability(s).government,null);s.turn=3;assert.ok(navigationAvailability(s).government);f.budget=18;for(const c of COUNTRIES)f.cooperation[c.id]=4;assert.ok(navigationAvailability(s).government);f.confidence=14;assert.equal(navigationAvailability(s).government,null);f.confidence=30;E.team(s)[0].fatigue=1;assert.ok(navigationAvailability(s).government);E.team(s)[0].fatigue=0;f.cooperation.TR=3;assert.ok(navigationAvailability(s).government);const html=gameShell(s,'government','',false);assert.match(html,/nav-available nav-favors/);assert.match(html,/aria-label="Gouvernement · Au moins une faveur/);});
