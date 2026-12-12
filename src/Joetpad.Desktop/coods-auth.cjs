const crypto=require('node:crypto');
const http=require('node:http');
const fs=require('node:fs');
const {spawn}=require('node:child_process');
const {saveJson}=require('./plugins.cjs');
const resource='https://api.openai.com/v1';
const issuer='https://auth.openai.com';
const direct='chatgpt.tokens.use.direct';
const random=()=>crypto.randomBytes(32).toString('base64url');
const challenge=value=>crypto.createHash('sha256').update(value).digest('base64url');
const tokenEndpoint=google=>google?'https://oauth2.googleapis.com/token':issuer+'/api/accounts/oauth/token';

class Vault {
  constructor(file,storage) { this.file=file;this.storage=storage; }
  read() {
    if (!fs.existsSync(this.file)) return {};
    try {
      const encrypted=JSON.parse(fs.readFileSync(this.file,'utf8'));
      return JSON.parse(this.storage.decryptString(Buffer.from(encrypted,'base64')));
    } catch { throw Error('Windows could not unlock Coods credentials.'); }
  }
  write(data) {
    if (!this.storage.isEncryptionAvailable()) throw Error('Windows encryption is unavailable.');
    saveJson(this.file,this.storage.encryptString(JSON.stringify(data)).toString('base64'));
  }
}

async function json(url,options={}) {
  const response=await fetch(url,{signal:AbortSignal.timeout(30000),...options,redirect:'error'});
  if(!response.ok) throw Error('Provider returned HTTP '+response.status+'. Check your account, model and quota.');
  return response.json();
}
function verifyIdentity(token,keys,client,nonce,expected) {
  const parts=token.split('.');
  if(parts.length!==3) throw Error('Invalid identity token.');
  const [header,claims]=parts.slice(0,2).map(value=>JSON.parse(Buffer.from(value,'base64url').toString()));
  const key=keys.find(k=>k.kid===header.kid && k.kty==='RSA' && (!k.use||k.use==='sig'));
  if(header.alg!=='RS256'||!key||!crypto.verify('RSA-SHA256',Buffer.from(parts[0]+'.'+parts[1]),
      crypto.createPublicKey({key,format:'jwk'}),Buffer.from(parts[2],'base64url')) ||
      claims.iss!==issuer||![claims.aud].flat().includes(client)||!(claims.exp>Date.now()/1000)||
      claims.nonce!==nonce||!claims.sub||(expected&&expected!==claims.sub))
    throw Error('ChatGPT identity verification failed.');
  return claims.sub;
}
async function discovery() {
  const doc=await json(issuer+'/.well-known/openid-configuration');
  if (doc.issuer!==issuer || new URL(doc.jwks_uri).origin!==issuer) throw Error('Unexpected identity provider.');
  return doc;
}
function callback(open,parameters,google) {
  return new Promise((resolve,reject)=>{
    const server=http.createServer((req,res)=>{
      const url=new URL(req.url,'http://127.0.0.1');
      const query=url.searchParams;
      if(req.headers.host!=='127.0.0.1:'+server.address().port || url.pathname!=='/auth/callback'||
          query.get('state')!==parameters.state || req.method!=='GET') {
        res.writeHead(400); res.end(); return;
      }
      res.writeHead(200,{'Content-Type':'text/plain','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'"});
      res.end('Return to Joetpad to finish signing in. You can close this tab.');
      const client=parameters.client_id==='dynamic_agent_client'?query.get('client_id'):parameters.client_id;
      if(query.has('error')||!client||client==='dynamic_agent_client'||!query.get('code'))
        finish(Error('Sign-in was cancelled or permission was not granted.'));
      else finish(null,{client_id:client,code:query.get('code'),redirect_uri:parameters.redirect_uri});
    });
    function finish(error,result) {
      clearTimeout(timeout);
      server.close();
      if(error) reject(error); else resolve(result);
    }
    const timeout=setTimeout(()=>finish(Error('Sign-in timed out. Try again.')),180000);
    server.on('error',finish);
    server.listen(0,'127.0.0.1',()=>{
      parameters.redirect_uri='http://127.0.0.1:'+server.address().port+'/auth/callback';
      const base=google?'https://accounts.google.com/o/oauth2/v2/auth':issuer+'/api/accounts/authorize';
      open(base+'?'+new URLSearchParams(parameters)).catch(finish);
    });
  });
}
async function login(provider,previous,open,googleClient) {
  const google=provider==='gemini';
  if(google && (!googleClient?.client_id?.endsWith('.apps.googleusercontent.com') ||
      !googleClient.client_secret || !googleClient.project_id)) throw Error('Choose a Google Desktop app OAuth client JSON.');
  const verifier=random(),nonce=random();
  const host=previous?.host || 'urn:uuid:'+crypto.randomUUID();
  const params={state:random(),response_type:'code',code_challenge_method:'S256',code_challenge:challenge(verifier),
    ...(google?{client_id:googleClient.client_id,scope:'https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/generative-language.retriever',
      access_type:'offline',prompt:'consent'}:{
      client_id:previous?.client_id||'dynamic_agent_client',resource,nonce,ext_agent_host_id:host,
      scope:'openid profile email offline_access resource.invoke '+direct,
      ...(previous?.client_id ? (previous.id_token?{id_token_hint:previous.id_token}:{}) : {agent_name_hint:'Joetpad'})})};
  const auth=await callback(open,params,google);
  const fields=google?{client_secret:googleClient.client_secret}:{resource};
  const tokens=await json(tokenEndpoint(google),{method:'POST',body:new URLSearchParams({
    ...auth,code_verifier:verifier,grant_type:'authorization_code',...fields})});
  if(!tokens.access_token) throw Error('Sign-in did not return an access token.');
  const session={...tokens,client_id:auth.client_id,expires:Date.now()+1000*(tokens.expires_in||3600)};
  if(google) return {...session,...fields,project:googleClient.project_id};
  if(!tokens.scope?.split(' ').includes(direct)) throw Error('Allow ChatGPT plan usage to continue.');
  const jwks=await json((await discovery()).jwks_uri);
  return {...session,host,sub:verifyIdentity(tokens.id_token,jwks.keys,auth.client_id,nonce,previous?.sub)};
}

async function access(vault,provider) {
  const session=vault.read()[provider]?.session;
  if (!session?.access_token) throw Error('Sign in first.');
  if (session.expires>Date.now()+90000) return session;
  if (!session.refresh_token) throw Error('Please sign in again.');
  const google=provider==='gemini';
  const tokens=await json(tokenEndpoint(google),{method:'POST',body:new URLSearchParams({
    grant_type:'refresh_token',refresh_token:session.refresh_token,client_id:session.client_id,
    ...(google?{client_secret:session.client_secret}:{resource})})});
  if(!tokens.access_token || (!google && tokens.scope && !tokens.scope.split(' ').includes(direct)))
    throw Error('Please sign in again.');
  const data=vault.read();
  if (data[provider]?.session?.refresh_token!==session.refresh_token) throw Error('Account changed.');
  const next={...session,...tokens,expires:Date.now()+1000*(tokens.expires_in||3600)};
  data[provider].session=next;
  vault.write(data);
  return next;
}

// The official Claude Platform CLI owns the browser session. No Claude Code tokens are imported.
function anthropicCli(action,body) {
  return new Promise((resolve,reject)=>{
    const args=action==='login'?['auth','login']:['messages','create','--format','json'];
    const env={...process.env};
    for(const key of Object.keys(env)) if(/^ANTHROPIC_/i.test(key)) delete env[key];
    const child=spawn('ant.exe',args,{shell:false,windowsHide:true,env,timeout:180000});
    let out='';
    child.on('error',()=>reject(Error('Install the official Anthropic ant CLI to sign in, or use an API key.')));
    child.stdout.on('data',chunk=>{if(out.length<2000000) out+=chunk;});
    child.stderr.resume();
    child.stdin.on('error',()=>{});
    child.stdin.end(body?JSON.stringify(body):'');
    child.once('close',code=>{
      if(code!==0) return reject(Error('Claude CLI request failed. Check your sign-in and model.'));
      if(!body) return resolve();
      try {
        const result=JSON.parse(out);
        if(result.stop_reason==='max_tokens') throw Error();
        const text=result.content.filter(p=>p.type==='text').map(p=>p.text).join('\n');
        if(!text) throw Error();
        resolve(text);
      } catch {reject(Error('Claude returned an incomplete response.'));}
    });
  });
}
module.exports={Vault,json,verifyIdentity,login,access,anthropicCli,challenge};
