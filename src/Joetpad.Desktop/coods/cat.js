
'use strict';
const PI=Math.PI,TAU=2*PI,{abs,max,min,cos,sin,sqrt,hypot,pow,exp}=Math;
const clamp=(x,a,b)=>max(a,min(x,b)),sat=x=>clamp(x,0,1),mix=(a,b,f)=>a+(b-a)*f;
function smooth(a,b,x){let f=sat((x-a)/(b-a));return f*f*(3-2*f)}
const rgb=h=>[h>>16,h>>8&255,h&255],dye=(a,b,t)=>a.map((v,j)=>mix(v,b[j],t));
const norm=(a,b,c)=>{let f=1/(hypot(a,b,c)||1);return [a*f,b*f,c*f]};
const pupil=[6,6,10],shine=[255,255,255];
function cubic(p,t){let a=1-t;return [0,1,2].map(j=>a*a*a*p[0][j]+3*a*a*t*p[1][j]+3*a*t*t*p[2][j]+t*t*t*p[3][j])}
// Radius, height, fur, tail side, shoulder, ear and inner notch are measured separately.
const cats=[
  ['Pepper',187,416,0x13131b,-1,.79,.585,.235,'round eyes'],
  ['Berry',201,409,0xff007f,1,.752,.57,.25,'happy eyes'],
  ['Snow',178,471,0xf3f7ff,1,.726,.532,.24,'pleading eyes'],
  ['Honey',211,374,0xffb605,-1,.72,.62,.272,'sleepy eyes'],
  ['Mango',193,422,0xff6a04,-1,.761,.562,.249,'wink'],
  ['Truffle',201,449,0x502510,1,.705,.571,.268,'half-closed eyes'],
  ['Blue',191,473,0x1b51ad,-1,.681,.526,.277,'side glance'],
  ['Sunny',197,442,0xffd410,1,.76,.566,.235,'starry eyes'],
  ['Smudge',212,419,0x414146,1,.70,.541,.223,'gray tabby']
];
function shape(i){
  const [name,R,H,hex,side,shoulder,ear,notch]=cats[i],color=rgb(hex),tabby=i===8,black=i===0;
  const points=[],paint=[],index=[],band=[],blinks=[],gaze=[];
  let tag=0,blink=0,iris=0;
  // Sample the surface and its local normal before baking soft lighting for each vertex.
  function lattice(U,V,place,shade){
    const start=points.length/3,stride=U+1;
    for(let j=0;j<=V;j++)for(let k=0;k<=U;k++){
      points.push(...place(k/U,j/V));band.push(tag);blinks.push(blink);gaze.push(iris);
      if(j&&k){const q=start+j*stride+k;index.push(q-stride-1,q-stride,q,q-stride-1,q,q-1)}
    }
    for(let j=0;j<=V;j++)for(let k=0;k<=U;k++){
      const q=start+j*stride+k;
      const l=3*(q-(k>0)),r=3*(q+(k<U)),d=3*(q-stride*(j>0)),u=3*(q+stride*(j<V));
      const ax=points[r]-points[l],ay=points[r+1]-points[l+1],az=points[r+2]-points[l+2];
      const bx=points[u]-points[d],by=points[u+1]-points[d+1],bz=points[u+2]-points[d+2];
      const n=norm(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx);
      const c=shade(points[3*q],points[3*q+1],points[3*q+2],n,k/U,j/V);
      paint.push(...c.map(x=>sat(x/255)));
    }
  }
  function clay(c,[a,b,f],y,ao,tail=false){
    const direct=smooth(-.7,.96,-.474*a+.715*b+.514*f);
    const highlight=pow(max(0,-.283*a+.424*b+.86*f),18),edge=pow(1-sat(f),3);
    const warm=smooth(.13,.99,-.69*a+.73*b),ground=smooth(0,tail?82:117,y+(tail?16:0));
    const amount=(.691+.265*direct+.066*max(0,f)+.037*b)*mix(.865,1,ground)*ao;
    const gloss=(black?26:23)*highlight+(black?20:22)*warm+edge*(black?16:25);
    const bounce=(1-direct)*(.32+.68*max(0,a));
    return c.map((v,j)=>{
      const sheen=(gloss*(1-.75*v/255)+[2,4,12][j]*bounce+highlight*7)*(black?.73:i===2?.35:1);
      const rim=pow(sat(.79*a+.48*b-.18*f+.18),5);
      const value=(tail?.985:1)*(v*amount+ao*sheen*(.32+.68*ground))+rim*(i===2?8:27);
      return i===2?min(252,value*.94+[1,2,4][j]):value;
    });
  }
  // A stack of elliptical cross-sections runs from the broad base to the crown.
  const rings=[[.0001,0,0]];
  function arc(a,b,c,count){
    const controls=[rings.at(-1),a,b,c];
    for(let k=1;k<=count;k++)rings.push(cubic(controls,k/count));
  }
  const upper=i===3?.764:i===6?.738:i===5?.771:.745;
  const waist=[.33,.373,.323,.357,.368,.312,.289,.335,.345][i];
  arc([.59,0,0],[1,.048,.048],[1,waist,waist],16);
  if([5,6,8].includes(i)){
    const m=i===5?.842:i===6?.832:.827;
    arc([1,.43,.43],[m,.505,.505],[m,.564,.564],8);
    arc([m,.669,.669],[shoulder+.025,upper-.035,upper-.035],[shoulder,upper,upper],8);
  }else arc([1,waist+.172,waist+.172],[shoulder+.037,upper-.072,upper-.072],[shoulder,upper,upper],18);
  const ridge=i===3?.943:.928;
  arc([shoulder-.035,upper+.077,upper+.066],[ear+.111,1,.86],[ear,1,.876],10);
  arc([ear-.086,1,.89],[notch+.064,ridge-.006,ridge-.01],[notch,ridge-.006,ridge-.006],9);
  arc([notch-.049,ridge-.006,ridge-.006],[.153,ridge+.003,ridge+.003],[.0001,ridge+.003,ridge+.003],8);
  let base=rings.map(q=>[q[0]*R,q[1]*H,q[2]*H]);
  if(tabby){
    const raw=base;
    base=raw.flatMap((r,n)=>n===raw.length-1?[r]:[r,r.map((x,j)=>mix(x,raw[n+1][j],1/3)),r.map((x,j)=>mix(x,raw[n+1][j],2/3))]);
  }
  function front(x,y){
    let k=1;
    while(k<base.length-1&&base[k][2]<y)k++;
    const lo=base[k-1],hi=base[k],r=mix(lo[0],hi[0],sat((y-lo[2])/(hi[2]-lo[2]||.001)));
    return .83*sqrt(max(0,r*r-x*x));
  }
  function markings(x,y,z){
    if(!tabby)return color;
    const ax=abs(x),p=y/H;
    const width=142*sqrt(sat((y+4)/98))*(1-smooth(.38,.84,p))*(.93+.05*sin(y*.047)+.018*sin(.132*y));
    const bib=smooth(width+4,width-4,ax+8*sin(p*14))*smooth(-3,12,z);
    let fur=dye(color,[135,134,134],bib);
    const stripe=[26,25,27];
    for(let q=-1;q<=1;q++){
      const distance=abs(x-(q*34+(p-.84)*49)),w=(q===0?10:11)*smooth(.793,.85,p);
      if(p>.788)fur=dye(fur,stripe,smooth(w+2,w-2,distance)*smooth(.799,.825,p));
    }
    const b1=hypot((ax-194)/61,(y-150-(ax-194)*.45)/31);
    const b2=hypot((ax-200)/66,(y-266-(ax-194)*.45)/20);
    return dye(fur,stripe,smooth(1.08,.87,min(b1,b2)));
  }
  const radius=black?54:i===5?43:40;
  const tx=i===4?.347:i===5?.39:.475,ty=i===4?76:25;
  const tailPath=black?[[.79*R,89,-30],[.78*R,88,-69],[.61*R,74,-103],[.47*R,66,-115]]:[[tx*R,ty,front(tx*R,ty+7)+30],
     [.787*R,ty-2,front(.65*R,ty+21)+32],[1.022*R,ty+14,46],[.855*R,ty+63,-48]];
  const tailPoint=q=>cubic(tailPath,q);
  const occluders=Array.from({length:12},(_,j)=>tailPoint(j/11));
  const sockets=[[[85,279,48,49]],[],[[68,309,47,47]],[],[[86,277,47,49]],
    [[75,307,43,43]],[[71,326,42,30]],[[87,289,49,50]],[[79,282,45,45]]][i];
  lattice(tabby?192:88,base.length-1,(u,v)=>{
    const a=TAU*(u-.5),[r,out,mid]=base[Math.round(v*(base.length-1))];
    const h=mix(mid,out,pow(abs(sin(a)),9));
    return [r*sin(a),h,r*cos(a)*.83];
  },(x,y,z,n)=>{
    let ao=1;
    if(y<170&&x*side>0){
      let d=1e8;
      for(const [a,b,c] of occluders)d=min(d,(x*side-a)**2+(y-b)**2+(z-c)**2);
      ao*=1-.34*exp(-max(sqrt(d)-radius,0)/18);
    }
    if(z>0)for(const [xx,yy,rx,ry] of sockets){
      if(i===4&&x<0)continue;
      const d=hypot((abs(x)-xx)/rx,(y-yy+4)/ry);
      if(d<1.65)ao*=1-.135*exp(-max(0,d-.86)*6);
    }
    return clay(markings(x,y,z),n,y,ao);
  });
  // Sweep a rounded tube along a 3D curve that wraps around the belly.
  tag=1;
  lattice(tabby?64:40,tabby?86:42,(u,v)=>{
    const a=TAU*(u-.5),t=sat((v-.24)/.76);
    const [x,y,z]=tailPoint(t),l=tailPoint(max(0,t-.002)),h=tailPoint(min(1,t+.002));
    const [dx,dy,dz]=norm(h[0]-l[0],h[1]-l[1],h[2]-l[2]);
    const [sx,sy,sz]=norm(-dz,0,dx);
    const [ax,ay,az]=norm(-sz*dy,sz*dx-sx*dz,sx*dy);
    const cap=PI*.5*sat((.24-v)/.24);
    const rad=radius*(1+.11*t),along=-sin(cap)*rad*1.07,up=sin(a)*rad*cos(cap),fwd=cos(a)*rad*cos(cap);
    return [side*(x+sx*fwd+ax*up+dx*along),y+ay*up+dy*along,z+sz*fwd+az*up+dz*along];
  },(x,y,z,n,u,v)=>{
    if(side>0)n=n.map(e=>-e);
    const c=tabby&&cos(19*v+.36*sin(9*u))<-.06?[30,29,32]:color;
    return clay(c,n,y,1-.23*smooth(.77,.95,v),true);
  });


  tag=2;
  function eye(cx,cy,rx,ry,px,py,pr,ph,kind,slant=0){
    const s=Math.sign(cx);
    blink=cy;
    const limit=x=>kind==='sad'?cy+34-(x-cx)*s*.45:kind==='tired'?cy+3-(x-cx)*.05:kind==='side'?cy+1+(x-cx)*s*.04:1e6;
    function disk(x,y,w,h,offset,paintFn,depth,lean=0){
      lattice(64,12,(u,v)=>{
        const a=u*TAU,q=max(.00001,sin(.5*PI*v));
        const X=x+w*q*cos(a),Y=min(limit(X),y+h*q*sin(a)+lean*(X-x));
        return [X,Y,front(X,Y)+offset+depth*sqrt(max(0,1-q*q))];
      },(x,y,z,n,u,v)=>paintFn(sin(.5*PI*v),sin(u*TAU)));
    }
    disk(cx,cy,rx,ry,2,(r,up)=>{
      const shade=1-.115*r**4-.056*max(0,-up)*r;
      return [255*shade,255*shade,255*shade+7*r];
    },8,slant);
    iris=({side:.4,tired:.5,sad:.47,star:.31,wink:.7,tabby:.7})[kind]??1;
    disk(px,py,pr,ph,11,(r,up)=>dye(pupil,[175,180,216],(1-r**2)*max(0,up)*.09+r**5*.033),5,slant*.25);
    if(kind==='sad'||kind==='tabby'){
      disk(px-9,py+10,kind==='sad'?13:7,kind==='sad'?12:6,17,()=>shine,1,.09);
      if(kind==='sad')disk(px+13,py-19,5.6,5.6,17,()=>shine,1);
    }else if(kind==='star'){
      for(const [dx,dy,rad] of [[-12,14,17],[15,-13,10.4]]){
        lattice(48,3,(u,v)=>{
          const a=u*TAU,scale=rad*v/(1+.95*abs(sin(2*a)));
          const x=px+dx+scale*cos(a),y=py+dy+1.17*scale*sin(a);
          return [x,y,front(x,y)+18];
        },()=>shine);
      }
    }
    iris=0;blink=0;
  }
  function stroke(cx,cy,rad,curve,lean,thick){
    lattice(16,34,(u,v)=>{
      const t=clamp((v-.5)*2.68,-1,1),angle=TAU*u;
      const x=cx+rad*t,y=cy+curve*(1-t*t)+lean*t,[dx,dy]=norm(rad,lean-2*t*curve,0);
      const end=clamp((abs(v-.5)-.373)/.127,0,.99999)*PI*.5;
      const offset=thick*sin(end)*Math.sign(t),cross=thick*cos(end)*cos(angle);
      const xx=x+dx*offset-dy*cross,yy=y+dy*offset+dx*cross;
      return [xx,yy,front(xx,yy)+2+thick*sin(angle)*cos(end)];
    },(x,y,z,n,u)=>dye(pupil,[37,35,43],.48*max(0,cos(TAU*u))));
  }
  for(const s of [-1,1]){
    switch(i){
      case 0:eye(s*87,279,47,49,s*81,280,14,14,'round',-.103*s);break;
      case 1:stroke(s*77,270,32,24,-s*1,7.6);break;
      case 2:eye(s*70,306,46,46,s*65,315,36,39,'sad',-s*.16);break;
      case 3:stroke(s*77,237,29,1,-4*s,7.4);break;
      case 4:if(s<0)stroke(-80,277,32,15,-6,7.4);else eye(86,277,47,49,72,276,18,24,'wink',-.10);break;
      case 5:eye(s*75,310-s*3,43,45,s*71,314-s*3,27,31,'tired');break;
      case 6:eye(s*71,330+s*2,42,32,s*71+18,330+s*2,15.7,29,'side');break;
      case 7:eye(s*87,289,49,50,s*82,289,39,40.5,'star',-s*.02);break;
      case 8:eye(s*79,283-s*2,44.5,45,s*66,296-s*2,23.4,23,'tabby',-.16*s);break;
    }
  }
  const verts=Float32Array.from(points),colors=Float32Array.from(paint);
  const center=Float32Array.from(blinks),pupils=Float32Array.from(gaze);
  const weights=new Float32Array(band.length*5);
  for(let j=0;j<band.length;j++){
    const x=verts[3*j],y=verts[3*j+1],z=verts[3*j+2],h=sat(y/H),w=j*5;
    weights[w]=smooth(.025,.89,h);
    weights[w+1]=smooth(.7,1,h)*smooth(.17,.45,abs(x)/R);
    weights[w+2]=band[j]===1?smooth(0,110,z):0;
    weights[w+3]=sin(h*PI);weights[w+4]=smooth(0,.38,h);
  }
  const widths=Float32Array.from({length:H+1},(_,y)=>(front(0,y)/.83)**2);
  const shells=new Float32Array(band.length);
  for(let j=0;j<band.length;j++)if(center[j])shells[j]=verts[j*3+2]-front(verts[j*3],verts[j*3+1]);
  return {name,R,H,side,verts,colors,widths,shells,index:Uint16Array.from(index),center,pupils,weights,out:new Float32Array(verts.length)};
}

function spring(frequency,damping){
  return {x:0,v:0,step(target,dt){
    this.v+=((target-this.x)*frequency*frequency-this.v*damping)*dt;
    this.x+=this.v*dt;
  }};
}
function actor(id){
  const model=shape(id);
  const dx=spring(16,8.5),dy=spring(17,8.3),ear=spring(22,8),tail=spring(15,6.2),squish=spring(21,9);
  const lookX=spring(21,20),lookY=spring(21,20),lift=spring(16,9);
  const state={id,model,tx:0,ty:0,active:false,held:false,dx,dy,ear,tail,squish,lift,lookX,lookY,
    poke(power=1){
      squish.v-=power*3.4;dy.v-=power*.7;ear.v+=power*.52;tail.v+=power*.68;
    },
    fling(x,y){
      dx.v=clamp(dx.v+x,-9,9);dy.v=clamp(dy.v+y,-9,9);
      ear.v=clamp(ear.v+x*.72-y*.44,-12,12);tail.v=clamp(tail.v+x*.61+y*.47,-10,10);
      squish.v=clamp(squish.v+abs(y)*.17+abs(x)*.14,-3.8,3.8);
    },
    advance(dt,clock,quiet=false){
      const rate=quiet?.16:1,ax=state.active?state.tx:0,ay=state.active?state.ty:0;
      const frames=max(1,Math.ceil(dt*144));
      for(let k=0;k<frames;k++){
        const delta=dt/frames;
        dx.step(ax*rate,delta);dy.step(ay*rate,delta);
        lookX.step(ax,delta);lookY.step(ay,delta);
        ear.step(dx.x*.6+dx.v*.055-dy.v*.026,delta);
        tail.step(-.34*dx.x+.085*dy.v,delta);
        squish.step(state.held?-.135*rate:0,delta);
        lift.step(state.active&&!state.held?1*rate:0,delta);
      }
      const t=clock+id*4.83;
      const wobble=quiet?0:sin(2.58*t+.8*sin(.7*t))*.010;
      const next=quiet?1:abs((clock+id*3.323+2.1)%(5.42+.23*id)-.18);
      const blink=1-.945*smooth(.13,.025,next);
      state.blink=blink;
      deform(state,wobble,blink,quiet?0:sin(2.91*t)*.085);
    }
  };
  state.advance(0,0);return state;
}
function deform(st,breathe,blink,swish){
  const m=st.model,{verts,weights,out,R,H,center,pupils}=m;
  const dx=clamp(st.dx.x,-1.34,1.34),dy=clamp(st.dy.x,-1.32,1.32);
  const shear=dx*R*.183,leanY=dy*.079;
  const yaw=.197*dx,pitch=dy*.165;
  const ca=cos(yaw),sa=sin(yaw),cb=cos(pitch),sb=sin(pitch);
  const ear=clamp(st.ear.x,-1.05,1.05),tail=swish+clamp(st.tail.x,-1,1);
  const stretch=clamp(st.squish.x,-.25,.23)+breathe+.022*st.lift.x;
  const widen=1/sqrt(1+stretch+leanY*.55);
  const mx=clamp(st.lookX.x,-1,1)*10,my=clamp(st.lookY.x,-1,1)*9;
  const bump=max(0,stretch-.075)*R*.67;
  let peak=0;
  for(let j=0,p=0,w=0;p<verts.length;j++,p+=3,w+=5){
    let x=verts[p],y=verts[p+1],z=verts[p+2];
    const follow=weights[w],tip=weights[w+1],wrap=weights[w+2],belly=weights[w+3],above=weights[w+4];
    if(pupils[j]){x+=mx*pupils[j];y+=my*pupils[j]}
    if(center[j]){
      y=center[j]+(y-center[j])*blink;
      const l=y|0;
      z=.83*sqrt(max(0,mix(m.widths[l],m.widths[l+1],y-l)-x*x))+m.shells[j]*(.42+.58*blink);
    }
    const turned=x*ca+z*sa,depth=z*ca-x*sa;
    const shiftY=depth*sb+(y-H*.60)*(cb-1);
    const earFlex=tip*(ear-.56*dx);
    out[p]=(x+(turned-x)*above)*widen+shear*follow+24*earFlex+tail*wrap*19+dx*belly*6;
    out[p+1]=y*(1+stretch+leanY)+above*shiftY+bump-.065*x*dx*follow-earFlex*x*.113+tail*wrap*13;
    out[p+2]=z+above*(depth*cb-(y-H*.60)*sb-z);
    peak=max(peak,out[p+1]);
  }
  // Compress the rebound smoothly near the edge of a row.
  if(peak>496){
    const scale=(496+26*(1-exp(-(peak-496)/26)))/peak;
    for(let k=1;k<out.length;k+=3)out[k]*=scale;
  }
}


// Software depth buffer for browsers with 3D acceleration switched off.
function raster(model,scale,ox,oy,frame,zBuf){
  const {width:W,height:H,data}=frame,{out:q,colors:rgb,index:tri}=model;
  for(let i=0;i<tri.length;i+=3){
    const a=tri[i]*3,b=tri[i+1]*3,c=tri[i+2]*3;
    const x=ox+q[a]*scale,y=oy-q[a+1]*scale;
    const bx=ox+q[b]*scale,by=oy-q[b+1]*scale,cx=ox+q[c]*scale,cy=oy-q[c+1]*scale;
    const x0=max(0,Math.ceil(min(x,bx,cx))),x1=min(W-1,Math.floor(max(x,bx,cx)));
    const y0=max(0,Math.ceil(min(y,by,cy))),y1=min(H-1,Math.floor(max(y,by,cy)));
    if(x1<x0||y1<y0)continue;
    const det=(bx-x)*(cy-y)-(cx-x)*(by-y);
    if(abs(det)<.0001)continue;
    const u1=(cy-y)/det,u2=(x-cx)/det,v1=(y-by)/det,v2=(bx-x)/det;
    for(let row=y0;row<=y1;row++){
      let u=(x0-x)*u1+(row-y)*u2,v=(x0-x)*v1+(row-y)*v2,p=row*W+x0;
      for(let col=x0;col<=x1;col++,p++,u+=u1,v+=v1){
        if(u<-.0001||v<-.0001||u+v>1.0001)continue;
        const w=1-u-v,d=q[a+2]*w+q[b+2]*u+q[c+2]*v;
        if(d<zBuf[p])continue;
        zBuf[p]=d;
        const offset=p*4;
        for(let n=0;n<3;n++)data[offset+n]=255*(rgb[a+n]*w+rgb[b+n]*u+rgb[c+n]*v);
        data[offset+3]=255;
      }
    }
  }
}

// Display and input
function gpu(canvas,actors){
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,powerPreference:'low-power'});
  if(!gl)return null;
  function shader(kind,src){
    const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,`
    attribute vec3 position;
    attribute vec3 tint;
    uniform vec4 view;
    varying mediump vec3 color;
    void main(){
      gl_Position=vec4(view.xy+position.xy*view.zw,-position.z/520.0,1.0);
      color=tint;
    }`));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
    precision mediump float;
    varying mediump vec3 color;
    void main(){gl_FragColor=vec4(color,1.0);}`));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const pos=gl.getAttribLocation(program,'position'),color=gl.getAttribLocation(program,'tint');
  const view=gl.getUniformLocation(program,'view');
  gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(color);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
  function buffer(type,data,usage=gl.STATIC_DRAW){
    const b=gl.createBuffer();gl.bindBuffer(type,b);gl.bufferData(type,data,usage);return b;
  }
  const batches=actors.map(({model:m})=>({
    colors:buffer(gl.ARRAY_BUFFER,m.colors),elements:buffer(gl.ELEMENT_ARRAY_BUFFER,m.index),
    vertices:buffer(gl.ARRAY_BUFFER,m.out,gl.DYNAMIC_DRAW)
  }));
  return {
    resize(w,h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)},
    start(){gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)},
    draw(a,x,y,s){
      const b=batches[0];
      gl.uniform4f(view,x*2/canvas.width-1,1-y*2/canvas.height,2*s/canvas.width,2*s/canvas.height);
      gl.bindBuffer(gl.ARRAY_BUFFER,b.colors);gl.vertexAttribPointer(color,3,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ARRAY_BUFFER,b.vertices);gl.bufferSubData(gl.ARRAY_BUFFER,0,a.model.out);
      gl.vertexAttribPointer(pos,3,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b.elements);
      gl.drawElements(gl.TRIANGLES,a.model.index.length,gl.UNSIGNED_SHORT,0);
    }
  };
}
function software(canvas){
  const ctx=canvas.getContext('2d');
  let img,depth;
  return {
    slow:true,
    resize(w,h){
      canvas.width=w;canvas.height=h;
      img=ctx.createImageData(w,h);depth=new Float32Array(w*h);
    },
    start(){depth.fill(-1e6);img.data.fill(0)},
    draw(a,x,y,s){raster(a.model,s,x,y,img,depth)},
    end(){ctx.putImageData(img,0,0)}
  }
}
function launch(){
  const stage=document.querySelector('main');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const actors=[actor(window.pet.cat)];
  let canvas=stage.querySelector('canvas'),engine;
  let dpr=1,last=0,clock=0,awake=0,raf=0,isPressed=null;
  function fallback(){
    const fresh=document.createElement('canvas');
    fresh.setAttribute('aria-hidden','true');canvas.replaceWith(fresh);
    canvas=fresh;engine=software(fresh);
  }
  try{engine=gpu(canvas,actors)}catch{engine=null}
  if(!engine)fallback();
  else canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback();size()});
  function wake(){
    awake=performance.now()+1700;
    if(!raf&&!document.hidden)raf=requestAnimationFrame(tick);
  }
  function size(){
    const W=stage.clientWidth,H=stage.clientHeight;
    dpr=min(max(1,devicePixelRatio||1),2.5,(engine.slow?1100:2260)/max(W,H));
    const w=max(1,Math.round(W*dpr)),h=max(1,Math.round(H*dpr));
    engine.resize(w,h);
    const stepX=W,stepY=H,s=min(stepX/498,stepY/565);
    for(const a of actors){
      const {R,H:height}=a.model;
      a.x=W*.5;a.y=H*.905;
      a.s=s;
      const hit=a.hit.style;
      const width=min(stepX-1,s*(2*R+54)),length=min(stepY-2,s*(height+53));
      hit.left=a.x-width*.5+'px';hit.top=a.y+24*s-length+'px';
      hit.width=width+'px';hit.height=length+'px';
      const sh=a.shadow.style;
      sh.left=a.x+'px';sh.top=a.y+'px';sh.width=s*R*2.5+'px';sh.height=100*s+'px';
    }
    wake();
  }
  function aim(a,e){
    const rect=stage.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
    const now=e.timeStamp;
    const nx=clamp((x-a.x)/(a.s*a.model.R),-1,1);
    const ny=clamp((a.y-y)/(a.s*a.model.H)*2-1,-1,1);
    if(a.active&&now-a.moved<125&&!motion.matches){
      const vx=nx-a.tx,vy=ny-a.ty;
      const kick=clamp(150/(now-a.moved+12),1.1,7.2);
      a.fling(vx*kick,vy*kick);
    }
    if(!a.active&&!motion.matches)a.poke(.36);
    a.active=true;a.tx=nx;a.ty=ny;a.moved=now;
    wake();
  }
  function release(a){
    a.active=false;a.held=false;a.tx=a.ty=0;
    if(isPressed===a)isPressed=null;
    wake();
  }
  function reset(){actors.forEach(release)}
  for(const a of actors){
    const el=document.createElement('button'),shadow=document.createElement('span');
    a.hit=el;a.shadow=shadow;
    el.type='button';
    el.setAttribute('aria-label',a.model.name+', '+cats[a.id][8]+'. Press to bounce.');
    shadow.className='shadow';shadow.setAttribute('aria-hidden','true');
    stage.append(shadow,el);
    const follow=e=>{if(!isPressed||isPressed===a)aim(a,e)};
    el.addEventListener('pointerenter',follow);
    el.addEventListener('pointermove',follow);
    el.addEventListener('pointerleave',()=>{if(isPressed!==a)release(a)});
    el.addEventListener('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary)return;
      isPressed=a;el.setPointerCapture(e.pointerId);aim(a,e);a.held=true;
      a.poke(motion.matches?.13:.75);wake();
    });
    el.addEventListener('pointerup',e=>{
      if(isPressed!==a)return;
      isPressed=null;a.held=false;
      if(!motion.matches){a.squish.v=3.15;a.ear.v-=1.65;a.tail.v+=1.7}
      const r=el.getBoundingClientRect();
      if(e.pointerType!=='mouse'||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)release(a);
      wake();
    });
    el.addEventListener('pointercancel',()=>release(a));
    el.addEventListener('lostpointercapture',()=>{if(isPressed===a)release(a)});
    el.addEventListener('click',e=>{
      if(e.detail===0){a.poke(motion.matches?.15:1.27);wake()}
    });
    el.addEventListener('keydown',e=>{
      const dirs={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowRight:[1,0],ArrowLeft:[-1,0]};
      if(dirs[e.key]){
        e.preventDefault();a.active=true;[a.tx,a.ty]=dirs[e.key];wake();
      }
    });
    el.addEventListener('keyup',e=>{if(e.key.startsWith('Arrow'))release(a)});
    el.addEventListener('blur',()=>release(a));
  }
  function tick(now){
    raf=0;
    if(document.hidden)return;
    const period=engine.slow?32:now<awake?1000/60:1000/20;
    if(last&&now-last<period-.9){raf=requestAnimationFrame(tick);return}
    const dt=last?clamp((now-last)/1000,.001,.048):1/60;
    last=now;clock+=dt;
    engine.start();
    for(const a of actors){
      a.advance(dt,clock,motion.matches);
      engine.draw(a,a.x*dpr,a.y*dpr,a.s*dpr);
      const grow=clamp(a.squish.x,-.2,.2);
      a.shadow.style.transform='translate(-50%,-50%) translateX('+(a.dx.x*4*a.s).toFixed(2)+'px) scale('+(1-grow*.48).toFixed(3)+')';
    }
    if(engine.end)engine.end();
    if(!motion.matches||now<awake)raf=requestAnimationFrame(tick);
  }
  window.addEventListener('blur',reset);
  window.addEventListener('resize',size);
  document.addEventListener('visibilitychange',()=>{last=0;reset()});
  motion.addEventListener('change',reset);
  new ResizeObserver(size).observe(stage);
  size();
}
launch();
