import {COUNTER_EXPOSURE_THRESHOLD,exposureLevel,exposureLabel,exposurePenalty} from './exposure.js?v=248';
import {agentReadingLabel,esc,levelBars} from './ui.js?v=248';

const signed=value=>value<0?'−'+Math.abs(value):value>0?'+'+value:String(value);
const energyTiers=[
 {tone:'green',label:'51–100 · Aucun malus'},
 {tone:'yellow',label:'26–50 · −10 points'},
 {tone:'red',label:'0–25 · −20 points'},
];

export function agentReading(kind,value,{tone='',help='',label='',level}={}){
 const number=`<strong class="agent-reading-value${tone?' reading-'+tone:''}">${value}</strong>`;
 return `<span class="agent-reading"${help?' data-rich-tooltip':''}${label?` aria-label="${esc(label)}"`:''}>
  ${agentReadingLabel(kind)}
  ${level===undefined?number:`<span class="agent-reading-with-bars reading-${tone}">${levelBars(level)}${number}</span>`}${help?`<template>${help}</template>`:''}
 </span>`;
}

export function readingChange(kind,value){
 return `<b class="reading-${value===0?'neutral':(kind==='energy'?value>0:value<0)?'green':'red'}">${signed(value)}</b>`;
}

export function changedAgentReadings(report){
 return [['energy',-report.fatigue],['exposure',report.exposure]]
  .filter(([,value])=>Number.isFinite(value)&&value!==0)
  .map(([kind,value])=>agentReading(kind,readingChange(kind,value))).join('');
}

export function agentReadings(agent,{compact=false,exposureOnly=false,help=true}={}){
 const exposure=agent.exposure,level=exposureLevel(agent);
 const sensitive=exposurePenalty(agent),inquiry=exposurePenalty(agent,'collect');
 const exposureEffect=exposure>=COUNTER_EXPOSURE_THRESHOLD
  ?'Une opération de contre-espionnage réussie par une superpuissance adverse peut révéler la dernière position de l’agent pendant deux tours.'
  :'Aucun malus';
 const exposureHelp=help?`<strong>Exposition · ${exposureLabel(agent)}</strong>
  <p>${exposureEffect}</p>
  ${sensitive?`<p>Actions sensibles : −${sensitive} points de réussite.</p>`:''}
  ${inquiry?`<p>Collecte, localisation, préparation et intrusion : −${inquiry} points.</p>`:''}`:'';
 let energyReading='';
 if(!exposureOnly){
  const energy=100-agent.fatigue;
  const currentTier=energyTiers[agent.fatigue>=75?2:agent.fatigue>=50?1:0];
  const energyHelp=help?`<strong>Énergie</strong>
   <ul>${energyTiers.map(tier=>tier===currentTier
    ?`<li aria-current="true"><strong>${tier.label}</strong></li>`
    :`<li>${tier.label}</li>`).join('')}</ul>
   <p>Les malus de fatigue s’appliquent aux actions avec jet de réussite.</p>`:'';
  energyReading=agentReading('energy',energy,{tone:currentTier.tone,label:`Énergie : ${energy}`,help:energyHelp});
 }
 return `<span class="floating-agent-readings${compact?' readings-compact':''}${exposureOnly?' readings-single':''}" aria-label="État de l’agent">
  ${energyReading}
  ${agentReading('exposure',exposure,{level,tone:['green','blue','yellow','orange','red'][level],label:`Exposition : ${exposure}`,help:exposureHelp})}
 </span>`;
}
