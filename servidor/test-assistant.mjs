import assert from 'node:assert/strict';
import {applyEdits,chat,propose,publish,status} from './assistant.mjs';
process.env.OPENAI_API_KEY='mock-key';process.env.GITHUB_TOKEN='mock-token';process.env.GITHUB_REPO='test/agenda';delete process.env.OPENAI_MODEL;delete process.env.OPENAI_REASONING;
const files={'index.html':'<p>Agenda</p>','style.css':'body { color: black; }','app.js':'const name = "Agenda";'};
assert.equal(status().effort,'max');
assert.throws(()=>applyEdits(files,[{file:'server.mjs',before:'a',after:'b'}]));
assert.throws(()=>applyEdits(files,[{file:'app.js',before:'not found',after:'b'}]));
assert.throws(()=>applyEdits({...files,'app.js':'foo foo'},[{file:'app.js',before:'foo',after:'b'}]));
assert.equal(applyEdits(files,[{file:'app.js',before:'"Agenda"',after:'"Agenda 5"'}]).next['app.js'],'const name = "Agenda 5";');
let calls=[],stale=false,invalid=false;const base='a'.repeat(40);
globalThis.fetch=async (url,options)=>{let b=options.body?JSON.parse(options.body):null;calls.push({url,method:options.method,body:b});let r;
 if(url.includes('api.openai.com')){assert.equal(b.model,'gpt-6.3-astra');assert.equal(b.reasoning.effort,'max');let payload=b.text.format.name==='agenda_chat'?{reply:'Hola',items:[]}:{reply:'Cambio de nombre',edits:[{file:'app.js',before:files['app.js'],after:invalid?'const = invalid;':'const name = "Agenda 5";'}]};r={status:'completed',model:'gpt-6.3-astra',output:[{content:[{type:'output_text',text:JSON.stringify(payload)}]}]};}
 else if(url.includes('/branches/'))r={commit:{sha:stale?'b'.repeat(40):base}};
 else if(url.includes('/contents/')){let f=url.split('/contents/')[1].split('?')[0];r={type:'file',encoding:'base64',size:files[f].length,content:Buffer.from(files[f]).toString('base64')}}
 else if(url.includes('/git/commits/'))r={tree:{sha:'tree-original'}};
 else if(url.endsWith('/git/blobs'))r={sha:'blob'};
 else if(url.endsWith('/git/trees'))r={sha:'tree-new'};
 else if(url.endsWith('/git/commits'))r={sha:'commit-new'};
 else if(url.endsWith('/git/refs')){assert.ok(b.ref.startsWith('refs/heads/agenda-ia/'));r={ref:b.ref};}
 else if(url.endsWith('/pulls'))r={html_url:'https://github.com/test/agenda/pull/1'};
 else throw Error('Unexpected mocked URL: '+url);
 return new Response(JSON.stringify(r),{status:200});};
let msg={messages:[{role:'user',text:'Hola'}]};assert.equal((await chat(msg)).result.reply,'Hola');
let p=await propose(msg);assert.ok(p.id);assert.equal(p.changes.length,1);assert.equal(calls.filter(x=>x.method==='POST'&&x.url.includes('api.github.com')).length,0);
stale=true;await assert.rejects(publish({id:p.id}),/base ha cambiado/);stale=false;
assert.equal((await publish({id:p.id})).url,'https://github.com/test/agenda/pull/1');await assert.rejects(publish({id:p.id}),/caducada/);
invalid=true;await assert.rejects(propose(msg),/sintaxis/);console.log('OK: chat simulado, edición exacta, lista permitida, validación JS, aprobación, rama/PR simuladas, base obsoleta y propuesta de un solo uso.');
