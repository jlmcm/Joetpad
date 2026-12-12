const {spawn} = require('node:child_process');
const {createInterface} = require('node:readline');
const path = require('node:path');
const {randomBytes} = require('node:crypto');

function startApi(directory,data) {
  const key = randomBytes(32).toString('hex');
  const child = spawn(path.join(directory,'Joetpad.Api.exe'),[],{
    cwd:directory,windowsHide:true,stdio:['pipe','pipe','pipe'],
    env:{...process.env,JOETPAD_SESSION:key,JOETPAD_DATA:data,ASPNETCORE_ENVIRONMENT:'Production'},
  });
  child.stderr.on('data',data=>console.error(data.toString()));
  child.stdin.on('error',()=>{});
  const ready = new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('API startup timed out. Check the .NET 10 runtime.')),25000);
    child.once('error',reject);
    child.once('exit',code=>reject(Error('API exited during startup ('+code+'). Install the .NET 10 ASP.NET Core runtime.')));
    createInterface({input:child.stdout}).on('line',line=>{
      const match = /^JOETPAD_READY (http:\/\/127\.0\.0\.1:\d+)$/.exec(line);
      if (match) {
        clearTimeout(timeout);
        resolve(match[1]);
      }
    });
  });
  return {ready, key, stop:()=>child.stdin.end()};
}
module.exports={startApi};
