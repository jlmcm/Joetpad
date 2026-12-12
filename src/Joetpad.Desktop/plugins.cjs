const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');

function saveJson(file,value) {
  const temp=file+'.'+randomUUID()+'.tmp';
  try {
    fs.writeFileSync(temp,JSON.stringify(value),{flag:'wx',flush:true});
    fs.renameSync(temp,file);
  } finally { fs.rmSync(temp,{force:true}); }
}

function manifest(input) {
  if (!input || input.apiVersion!==1 || !/^[a-z][a-z0-9.-]{1,47}$/.test(input.id) ||
      typeof input.id!=='string' || input.id==='coods' || typeof input.name!=='string' ||
      !input.name.trim() || input.name.length>60 || !Array.isArray(input.commands) ||
      !input.commands.length || input.commands.length>24) throw Error('Invalid Joetpad plugin manifest.');
  const commands=input.commands.map(({label,action,text})=>{
    if (!['insert','wrap','uppercase','lowercase','sortLines','uniqueLines','prompt'].includes(action) ||
        typeof label!=='string' || !label.trim() || label.length>60 ||
        (['insert','wrap','prompt'].includes(action) && (typeof text!=='string'||!text||text.length>8000)))
      throw Error('Unsupported plugin command.');
    return {label,action,text:typeof text==='string'?text:''};
  });
  return {apiVersion:1,id:input.id,name:input.name,commands,enabled:input.enabled!==false};
}

class Plugins {
  constructor(directory) {
    this.file=path.join(directory,'plugins.json');
    this.items=[];
    this.pet={enabled:true,cat:4,size:126};
    if (fs.existsSync(this.file)) {
      const data=JSON.parse(fs.readFileSync(this.file,'utf8'));
      this.items=data.items.map(manifest);
      this.pet=data.pet;
    }
  }
  state(){return {items:this.items,pet:this.pet};}
  save(){saveJson(this.file,this.state());}
  update(action,value) {
    if (action==='install') {
      const item=manifest(value);
      if (this.items.some(p=>p.id===item.id)) throw Error('Remove the installed version before replacing it.');
      this.items.push(item);
    } else if (action==='remove') this.items=this.items.filter(p=>p.id!==value);
    else if(action==='toggle') {
      const plugin=this.items.find(p=>p.id===value);
      if (plugin) plugin.enabled=!plugin.enabled;
    } else if (action==='enable') this.pet.enabled=!!value;
    else if (action==='cat' && Number.isInteger(value) && value>=0 && value<9) this.pet.cat=value;
    else if (action==='reset') this.pet={enabled:true,cat:this.pet.cat,size:126};
    this.save();
    return this.state();
  }
}
module.exports={manifest,Plugins,saveJson};
