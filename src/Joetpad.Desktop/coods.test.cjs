const {test}=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {manifest}=require('./plugins.cjs');
const {verifyIdentity,challenge}=require('./coods-auth.cjs');
const {prompt,localAddress,streamText}=require('./coods-models.cjs');

test('community plugins only contribute permitted data commands',()=>{
  const data={apiVersion:1,id:'example.first',name:'Tools',script:'unexpected',commands:[{label:'Sort',action:'sortLines'}]};
  assert.equal(manifest(data).script,undefined);
  assert.throws(()=>manifest({...data,id:'coods'}));
  assert.throws(()=>manifest({...data,commands:[{label:'Test',action:'script'}]}));
});
test('local inference cannot point to a remote server',()=>{
  assert.equal(localAddress('http://localhost:11434/v1/'),'http://localhost:11434/v1');
  for(const url of ['http://localhost.other.com/v1','http://192.168.0.3/v1','http://user@localhost:8000/v1']) assert.throws(()=>localAddress(url));
});
test('attachments are explicit and images are kept out of requests',()=>{
  const request={text:'Hello',history:[]};
  assert.equal(prompt(request).at(-1).content,'Hello');
  assert.match(prompt(request,{text:'draft'}).at(-1).content,/draft/);
  assert.throws(()=>prompt(request,{text:'data:image/png;base64,abc'}));
});
test('validate PKCE and signed identity, audience and nonce',()=>{
  assert.equal(challenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'),'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  const keys=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
  const pub={...keys.publicKey.export({format:'jwk'}),kid:'test'};
  const body=[{kid:'test',alg:'RS256'},{sub:'test',exp:Date.now()/1000+60,nonce:'nonce',aud:'client',iss:'https://auth.openai.com'}]
    .map(v=>Buffer.from(JSON.stringify(v)).toString('base64url')).join('.');
  const token=body+'.'+crypto.sign('RSA-SHA256',Buffer.from(body),keys.privateKey).toString('base64url');
  assert.equal(verifyIdentity(token,[pub],'client','nonce'),'test');
  assert.throws(()=>verifyIdentity(token,[pub],'other','nonce'));
  assert.throws(()=>verifyIdentity(token,[pub],'client','changed'));
});
test('require the entire response before an edit can be offered',async()=>{
  const data='data: {"type":"response.output_text.delta","delta":"New draft"}\n\n';
  await assert.rejects(streamText(new Response(data)));
  assert.equal(await streamText(new Response(data+'data: {"type":"response.completed"}\n\n')),'New draft');
});

test('install, disable, reload and remove a versioned community plugin',()=>{
  const fs=require('node:fs'),path=require('node:path');
  const {Plugins}=require('./plugins.cjs');
  const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'joetpad-test-'));
  try {
    const manager=new Plugins(root);
    const example=require('../../examples/writing-tools.joetpad.json');
    manager.update('install',example);
    assert.equal(manager.items[0].apiVersion,1);
    assert.throws(()=>manager.update('install',example),/Remove/);
    manager.update('toggle',example.id);
    const restored=new Plugins(root);
    assert.equal(restored.items[0].enabled,false);
    assert.equal(restored.items[0].commands[0].text,example.commands[0].text);
    restored.update('remove',example.id);
    assert.deepEqual(new Plugins(root).items,[]);
  } finally {
    fs.rmSync(path.join(root,'plugins.json'),{force:true});fs.rmdirSync(root);
  }
});
