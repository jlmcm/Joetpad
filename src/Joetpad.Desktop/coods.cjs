const {BrowserWindow,screen,Menu,dialog,shell,safeStorage}=require('electron');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {Plugins}=require('./plugins.cjs');
const {Vault}=require('./coods-auth.cjs');
const {Providers}=require('./coods-models.cjs');

class Companion {
  constructor(root,windows){
    this.windows=windows;
    this.plugins=new Plugins(root);
    this.providers=new Providers(new Vault(path.join(root,'coods.dat'),safeStorage));
    this.pending=new Map();
    this.active=null;
  }
  attach(record,handle,base,partition){
    const win=record.win;
    Object.assign(record,{base,partition});
    handle('plugins',async(action,value)=>{
      if(action==='list') return this.plugins.state();
      if(action==='chat') {await this.openChat(record,value);return this.plugins.state();}
      if(action==='install'){
        const choice=await dialog.showOpenDialog(win,{title:'Install a Joetpad plugin',properties:['openFile'],
          filters:[{name:'Joetpad plugin',extensions:['json']}]});
        if(choice.canceled) return this.plugins.state();
        const file=choice.filePaths[0];
        if(fs.statSync(file).size>65536) throw Error('Choose a plugin under 64 KB.');
        value=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
      }
      this.plugins.update(action,value);
      if(['enable','cat','reset'].includes(action)) this.showPet();
      return this.plugins.state();
    });
    handle('editor-reply',(id,result)=>{
      const call=this.pending.get(id);
      if(call?.record===record) call.done(result);
    });
    win.once('closed',()=>{
      if(this.owner===record) this.closeChat();
      if(!this.windows.items.size) {this.pet?.destroy();this.pet=null;}
    });
    win.once('ready-to-show',()=>{if(!this.pet && this.windows.items.size) this.showPet();});
  }
  message(record,action,payload) {
    if(!record?.ready || record.win.isDestroyed()) throw Error('Select an editor tab first.');
    const id=randomUUID();
    return new Promise((resolve,reject)=>{
      const done=value=>{
        this.pending.delete(id);
        clearTimeout(timeout);
        if(value?.error) reject(Error(value.error));
        else resolve(value);
      };
      const timeout=setTimeout(()=>done({error:'The editor is not responding.'}),8000);
      this.pending.set(id,{record,done});
      record.win.webContents.send('editor-request',id,action,payload);
    });
  }
  current(){return [...this.windows.items].at(-1);}
  showPet() {
    this.pet?.destroy();
    this.pet=null;
    const config=this.plugins.pet;
    if(!config.enabled){this.closeChat();return;}
    const area=screen.getPrimaryDisplay().workArea;
    const size=config.size;
    const x=config.x??area.x+area.width-size-22,y=config.y??area.y+area.height-size-16;
    const pet=this.pet=new BrowserWindow({
      ...this.limit(x,y,size),show:false,frame:false,transparent:true,hasShadow:false,
      resizable:false,skipTaskbar:true,alwaysOnTop:true,fullscreenable:false,backgroundColor:'#00000000',
      webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,
        partition:'coods-pet',preload:path.join(__dirname,'pet-preload.cjs'),additionalArguments:['--cat='+config.cat]},
    });
    let start;
    const web=pet.webContents;
    web.setWindowOpenHandler(()=>({action:'deny'}));
    web.on('will-navigate',e=>e.preventDefault());
    web.ipc.on('pet',(e,action,dx,dy)=>{
      if(e.senderFrame!==web.mainFrame || pet!==this.pet) return;
      if(action==='start') start=pet.getBounds();
      if(action==='end'){
        const {x,y,width}=pet.getBounds();
        Object.assign(config,{x,y,size:width});
        this.plugins.save();
        start=null;
      }
      if(start&&Number.isFinite(dx)&&Number.isFinite(dy)) {
        if(action==='move') pet.setBounds(this.limit(start.x+dx,start.y+dy,start.width));
        if(action==='resize') pet.setBounds(this.limit(start.x,start.y,start.width+(Math.abs(dx)>Math.abs(dy)?dx:dy)));
      }
      if(action==='toggle'){
        if(this.chat?.isVisible()&&!this.chat.isMinimized()) this.chat.hide();
        else void this.openChat(this.current());
      }
      if(action==='menu'){
        Menu.buildFromTemplate([
          {label:'Choose cat and plugins',click:()=>{const win=this.current()?.win;win?.show();win?.webContents.send('action','plugins');}},
          {label:'Reset position',click:()=>{this.plugins.update('reset');this.showPet();}},
          {label:'Hide Coods',click:()=>{this.plugins.update('enable',false);this.showPet();}},
        ]).popup({window:pet});
      }
    });
    pet.once('ready-to-show',()=>pet.showInactive());
    pet.on('closed',()=>{if(this.pet===pet)this.pet=null;});
    void pet.loadFile(path.join(__dirname,'coods','pet.html'));
  }
  limit(x,y,size) {
    const a=screen.getDisplayNearestPoint({x:Math.round(x),y:Math.round(y)}).workArea;
    const width=Math.round(Math.max(72,Math.min(size,350)));
    return {x:Math.round(Math.max(a.x,Math.min(x,a.x+a.width-width))),
      y:Math.round(Math.max(a.y,Math.min(y,a.y+a.height-width))),width,height:width};
  }
  closeChat() {
    this.active?.abort();
    this.chat?.destroy();this.chat=null;this.owner=null;this.proposal=null;
  }
  async openChat(record,draft=''){
    if(!record || !this.pet) return;
    if(this.chat && this.owner!==record) this.closeChat();
    if(this.chat) {
      this.chat.show(); this.chat.focus();
      if(draft) this.chat.webContents.send('draft',draft);
      return;
    }
    this.owner=record;
    const pet=this.pet.getBounds(),area=screen.getDisplayMatching(pet).workArea;
    const width=434,height=Math.min(650,area.height-40);
    const left=pet.x-area.x>width+12 ? pet.x-width-10 : pet.x+pet.width+10;
    const chat=this.chat=new BrowserWindow({
      width,height,minWidth:370,minHeight:420,
      x:Math.min(area.x+area.width-width,Math.max(area.x,left)),
      y:Math.min(area.y+area.height-height,Math.max(area.y,pet.y+pet.height-height)),
      title:'Coods',show:false,autoHideMenuBar:true,icon:path.join(__dirname,'joetpad.ico'),
      webPreferences:{partition:record.partition,preload:path.join(__dirname,'chat-preload.cjs'),sandbox:true,nodeIntegration:false,contextIsolation:true},
    });
    const web=chat.webContents;
    const url=record.base+'/?coods';
    web.setWindowOpenHandler(()=>({action:'deny'}));
    web.on('will-navigate',e=>e.preventDefault());
    web.ipc.handle('coods',async(event,action,arg)=>{
      if(event.senderFrame!==web.mainFrame || event.senderFrame.url!==url || this.chat!==chat)
        throw Error('Chat unavailable.');
      if(action==='init') {
        const initial=draft;draft='';
        return {config:this.providers.state(),draft:initial,cat:this.plugins.pet.cat};
      }
      if(action==='target') return this.message(this.current(),'title');
      if(action==='cancel'){this.active?.abort();return;}
      if(action==='apply') {
        const proposal=this.proposal;
        if(!proposal||proposal.id!==arg || this.current()!==proposal.record) throw Error('Return to the original document and try again.');
        await this.message(proposal.record,'apply',{note:proposal.note,text:proposal.text});
        this.proposal=null;
        proposal.record.win.show();
        return;
      }
      if(this.active) throw Error('Wait for the current request to finish.');
      const controller=this.active=new AbortController();
      try {
        if(action==='configure'){
          this.proposal=null;
          return await this.providers.configure(arg,value=>shell.openExternal(value),async()=>{
            const {filePaths}=await dialog.showOpenDialog(chat,{title:'Google Desktop OAuth client JSON',properties:['openFile'],
              filters:[{name:'Google desktop OAuth client',extensions:['json']}]});
            if(!filePaths.length) throw Error('Sign-in cancelled.');
            return JSON.parse(fs.readFileSync(filePaths[0],'utf8')).installed;
          });
        }
        if(action==='models') return await this.providers.models();
        if(action==='ask'){
          this.proposal=null;
          const target=this.current();
          const note=arg.edit||arg.attach ? await this.message(target,'read') : undefined;
          if(note && (note.id!==arg.target || note.name!==arg.name))
            throw Error('Active document changed. Review the document name and send again.');
          const text=await this.providers.ask(arg,note,controller.signal);
          if(controller.signal.aborted||chat.isDestroyed()) throw Error('Request cancelled.');
          if(arg.edit) this.proposal={id:randomUUID(),record:target,note,text};
          return {text,id:this.proposal?.id,before:arg.edit?note.text:undefined,name:note?.name};
        }
        throw Error('Unsupported command.');
      } finally { if(this.active===controller)this.active=null; }
    });
    chat.on('closed',()=>{if(this.chat===chat){this.chat=null;this.active?.abort();this.proposal=null;}});
    chat.once('ready-to-show',()=>{chat.show();chat.focus();});
    await chat.loadURL(url);
  }
}
module.exports={Companion};
