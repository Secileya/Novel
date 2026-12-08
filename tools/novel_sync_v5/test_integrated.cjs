'use strict';
const crypto=require('node:crypto'),I=require('./integrated_acceptance.js');
const names=['policy_core.js','checkpoint_store.js','control_state.js','git_inventory.js','source_worker.js','git_private.js','project_resolution.js','project_archive.js','raw_create_intent.js','publication_storage.gs','provenance.js','project_registration.js','work_queue.js','resolution_lane.js','reading.js'];
const keys=['V','S','C','G','P','Q','R','A','T','J','Z','H','W','L','Reading'];
const mods=Object.fromEntries(keys.map((k,i)=>[k,require('./'+names[i])]));
const enc=s=>Array.from(Buffer.from(s,'utf8'),b=>b>127?b-256:b),dec=b=>Buffer.from(b).toString('utf8'),db=b=>crypto.createHash('sha256').update(Buffer.from(b)).digest('hex');
console.log(JSON.stringify(I.run(mods,s=>db(enc(s)),enc,dec,db),null,2));
