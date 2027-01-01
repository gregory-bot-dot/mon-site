
/* Original lightweight articulated 3D busts, created procedurally in the browser.
 * No external avatar assets, ML models or paid services. Not a VRM exporter.
 */
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const choose=(v,allowed,def)=>allowed.includes(v)?v:def;
const color=(v,def)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:def;
export const PRESETS={
  human:{name:'Alex',type:'human',skin:'#c58b69',hair:'#34251f',iris:'#416e87',outfit:'#263855',hairStyle:'swept',face:'oval',beard:false,glasses:false,clothing:'jacket'},
  explorer:{name:'Roch',type:'human',skin:'#ad7453',hair:'#473224',iris:'#597449',outfit:'#496751',hairStyle:'short',face:'square',beard:true,glasses:false,clothing:'explorer'},
  alien:{name:'Astra',type:'alien',skin:'#78b5a2',hair:'#233d49',iris:'#c2db88',outfit:'#45477c',hairStyle:'bald',face:'oval',beard:false,glasses:false,clothing:'space'},
  robot:{name:'NOVA',type:'robot',skin:'#b9c9d6',hair:'#3b4a60',iris:'#40cde6',outfit:'#385a83',hairStyle:'bald',face:'square',beard:false,glasses:false,clothing:'space'}
};
export function normalizeAvatar(v={}){
  if(!v||typeof v!=='object')v={};
  const d=PRESETS.human;
  return {name:typeof v.name==='string'?v.name.trim().slice(0,40)||d.name:d.name,
    type:choose(v.type,['human','alien','robot'],d.type),
    skin:color(v.skin,d.skin),hair:color(v.hair,d.hair),iris:color(v.iris,d.iris),outfit:color(v.outfit,d.outfit),
    hairStyle:choose(v.hairStyle,['swept','short','long','bald'],d.hairStyle),
    face:choose(v.face,['oval','round','square'],d.face),
    clothing:choose(v.clothing,['jacket','explorer','space'],d.clothing),
    beard:v.beard===true,glasses:v.glasses===true};
}
export function buildCustomAvatar(T,raw){
  const cfg=normalizeAvatar(raw),root=new T.Group(),torso=new T.Group(),head=new T.Group();
  root.add(torso);root.add(head);head.position.set(0,1.58,0); // pivot at neck
  const robot=cfg.type==='robot',alien=cfg.type==='alien';
  const skin=new T.MeshStandardMaterial({color:cfg.skin,roughness:robot?.36:.75,metalness:robot?.58:0});
  const dark=new T.MeshStandardMaterial({color:0x252229,roughness:.7});
  const hair=new T.MeshStandardMaterial({color:cfg.hair,roughness:.65});
  const iris=new T.MeshStandardMaterial({color:cfg.iris,roughness:.35,metalness:0,emissive:robot?cfg.iris:0x000000,emissiveIntensity:robot?.5:0});
  const white=new T.MeshStandardMaterial({color:robot?0xd4e7ef:0xfaf5e9,roughness:.4});
  const black=new T.MeshStandardMaterial({color:0x15151c,roughness:.42});
  const accent=new T.MeshStandardMaterial({color:cfg.clothing==='space'?0x71d2e7:0xd9c4a6,roughness:.45,metalness:.2});
  const cloth=new T.MeshStandardMaterial({color:cfg.outfit,roughness:.85});
  const clothDark=new T.MeshStandardMaterial({color:new T.Color(cfg.outfit).multiplyScalar(.56),roughness:.76});
  const lip=new T.MeshStandardMaterial({color:new T.Color(cfg.skin).lerp(new T.Color(robot?0x4a6179:0x97464a),robot?.6:.47),roughness:.72});
  const tongue=new T.MeshStandardMaterial({color:0x9c515a,roughness:.76});
  const geometry=new T.SphereGeometry(1,28,20);
  function ell(parent,mat,x,y,z,sx,sy,sz){
    const m=new T.Mesh(geometry,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;
  }
  function box(parent,mat,x,y,z,w,h,d){
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);parent.add(m);return m;
  }
  function tube(parent,mat,pts,r=.017){
    const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
    const m=new T.Mesh(new T.TubeGeometry(curve,16,r,6,false),mat);parent.add(m);return m;
  }
  // Clothing silhouette, neck, shoulder seams and lapels.
  ell(torso,cloth,0,.62,0,.62,.65,.29);
  for(const sign of [-1,1]){
    ell(torso,cloth,sign*.46,.89,0,.31,.31,.27);
    ell(torso,cloth,sign*.57,.56,-.01,.22,.44,.22);
    const seam=tube(torso,clothDark,[[sign*.26,1.04,.24],[sign*.40,.94,.27],[sign*.55,.80,.23]],.012);
  }
  ell(torso,skin,0,1.40,0,.145,.32,.13);
  if(cfg.clothing==='space'){
    ell(torso,clothDark,0,1.18,.025,.28,.105,.23);
    ell(torso,accent,0,1.19,.08,.23,.05,.22);
    box(torso,accent,0,.83,.293,.17,.045,.02);
    for(const sign of [-1,1])box(torso,clothDark,sign*.43,.93,.12,.19,.12,.22);
  }else{
    for(const sign of [-1,1]){
      const lapel=box(torso,clothDark,sign*.14,.96,.234,.16,.41,.068);lapel.rotation.z=sign*.41;
      if(cfg.clothing==='explorer'){box(torso,accent,sign*.29,.97,.26,.14,.035,.02);box(torso,clothDark,sign*.29,.74,.28,.18,.12,.025);}
    }
    for(let i=0;i<3;i++)ell(torso,accent,0,.88-i*.14,.29,.020,.020,.012);
  }
  // Head shape: an actual 3D surface with a shaped jaw, cheekbones and forehead.
  const faceGeo=new T.SphereGeometry(1,40,30),pos=faceGeo.attributes.position;
  const fw=alien?.40:cfg.face==='round'?.40:cfg.face==='square'?.375:.355;
  const fh=alien?.445:cfg.face==='round'?.37:.43,fd=robot?.305:.335;
  for(let i=0;i<pos.count;i++){
    let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const jaw=1-(cfg.face==='square'?.03:.16)*Math.max(0,-y);
    const cheek=1+.09*Math.exp(-((y+.05)**2)/.09)*(z>0?1:0);
    if(cfg.face==='square'){x=Math.sign(x)*Math.pow(Math.abs(x),.87);z=Math.sign(z)*Math.pow(Math.abs(z),.92);}
    pos.setXYZ(i,x*fw*jaw*cheek,y*fh+.31,z*fd);
  }
  faceGeo.computeVertexNormals();const face=new T.Mesh(faceGeo,skin);head.add(face);
  // Visible three-dimensional ears and nose.
  for(const sign of [-1,1]){
    ell(head,skin,sign*(fw-.014),.31,-.004,alien?.105:.080,alien?.12:.105,.044);
    if(robot)ell(head,accent,sign*(fw+.045),.31,.005,.044,.058,.035);
  }
  ell(head,skin,0,.30,.306,alien?.045:.062,.10,.079);
  ell(head,skin,0,.251,.357,alien?.055:.073,.049,.048);
  for(const sign of [-1,1])ell(head,skin,sign*.041,.244,.335,.043,.027,.039);
  // Independent modeled eyes and lids. They contract vertically on a blink.
  const eyes=[],brows=[],eyeX=alien?.158:.146,eyeY=.386,eyeZ=.287;
  for(const sign of [-1,1]){
    const anchor=new T.Group();anchor.position.set(sign*eyeX,eyeY,eyeZ);anchor.rotation.y=sign*.17;head.add(anchor);
    const eyeball=new T.Group();anchor.add(eyeball);
    ell(eyeball,dark,0,0,-.006,alien?.119:.109,.077,.042);
    ell(eyeball,white,0,0,.004,alien?.103:.094,.061,.041);
    ell(eyeball,iris,0,0,.038,alien?.048:.043,.048,.014);
    ell(eyeball,black,0,0,.050,.022,.028,.007);
    ell(eyeball,white,-.012,.020,.057,.010,.011,.004);
    const closed=tube(anchor,lip,[[-.086,0,.034],[0,-.014,.052],[.086,0,.034]],.008);closed.visible=false;
    const brow=new T.Group();brow.position.set(sign*eyeX,.492,.275);brow.rotation.y=sign*.18;head.add(brow);
    tube(brow,hair,[[-.092,-.005,0],[-.045,.017,.024],[.024,.018,.025],[.091,-.009,0]],robot?.014:.016);
    eyes.push({eyeball,closed});brows.push(brow);
  }
  // Upper and lower lips, a dark inner mouth, teeth, tongue and articulated jaw.
  const mouth=new T.Group();mouth.position.set(0,.154,.300);head.add(mouth);
  const cavity=ell(mouth,dark,0,0,.013,.103,.015,.022);
  const teeth=ell(mouth,white,0,0,.030,.076,.010,.009);
  const lowerTeeth=ell(mouth,white,0,0,.026,.067,.006,.007);
  const tongueMesh=ell(mouth,tongue,0,0,.031,.061,.012,.008);
  const upperLip=ell(mouth,lip,0,.014,.028,.113,.015,.021);
  const jaw=new T.Group();jaw.position.set(0,-.018,0);mouth.add(jaw);
  const lowerLip=ell(jaw,lip,0,0,.027,.106,.017,.022);
  const corners=[-1,1].map(sign=>ell(mouth,lip,sign*.101,0,.023,.020,.014,.013));
  if(cfg.beard&&!alien&&!robot){
    ell(head,hair,0,.034,.188,.186,.111,.103);
    for(const sign of [-1,1]){const cheek=ell(head,hair,sign*.203,.115,.159,.073,.14,.084);cheek.rotation.z=sign*.23;}
  }
  // Hair is created from original geometric shapes, with selectable silhouettes.
  if(cfg.hairStyle!=='bald'&&!robot){
    const cap=new T.Mesh(new T.SphereGeometry(1,34,20,0,Math.PI*2,0,cfg.hairStyle==='long'?1.72:1.24),hair);
    cap.position.set(0,.36,-.015);cap.scale.set(fw*1.065,fh*1.08,fd*1.07);head.add(cap);
    if(cfg.hairStyle==='swept'){
      for(let i=0;i<5;i++){const m=ell(head,hair,-.205+i*.09,.645+Math.sin(i*.68)*.055,.129,.143,.066,.235);m.rotation.z=-.42+i*.08;m.rotation.y=-.23;}
    }
    if(cfg.hairStyle==='short'){
      for(let i=0;i<6;i++)ell(head,hair,-.23+i*.092,.63+Math.sin(i*.6)*.055,.132,.075,.075,.16);
    }
    if(cfg.hairStyle==='long'){
      for(const sign of [-1,1]){const m=ell(head,hair,sign*.31,.22,-.084,.15,.44,.19);m.rotation.z=sign*.14;}
    }
  }
  if(robot){
    box(head,clothDark,0,.64,-.02,.52,.085,.38);box(head,accent,0,.643,.18,.20,.028,.025);
    for(const sign of [-1,1])tube(head,clothDark,[[sign*.29,.51,.08],[sign*.29,.35,.17],[sign*.24,.19,.22]],.014);
  }
  if(cfg.glasses){
    const frames=new T.MeshStandardMaterial({color:0x252729,roughness:.4,metalness:.25});
    for(const sign of [-1,1]){const rim=new T.Mesh(new T.TorusGeometry(.117,.012,8,36),frames);rim.position.set(sign*eyeX,eyeY,.348);rim.scale.y=.74;head.add(rim);}
    tube(head,frames,[[-.036,eyeY,.349],[0,eyeY+.019,.365],[.036,eyeY,.349]],.010);
    for(const sign of [-1,1])tube(head,frames,[[sign*.257,eyeY,.322],[sign*.32,eyeY,.22],[sign*.36,eyeY,-.018]],.009);
  }
  function update(p,options={}){
    const val=k=>clamp(Number(p[k])||0,0,1);
    const jawOpen=clamp(val('jaw')*1.4,0,1),smile=clamp(val('smile')*(options.smileGain||1),0,1),round=val('round');
    const browRaised=options.advanced?Math.max(val('brow'),val('surprise')):0,anger=options.advanced?val('anger'):0;
    head.rotation.set(clamp(Number(p.pitch)||0,-.65,.65),clamp(Number(p.yaw)||0,-.85,.85),clamp(Number(p.roll)||0,-.65,.65),'YXZ');
    // Shoulder movement is secondary, not body tracking.
    torso.rotation.y=clamp((Number(p.yaw)||0)*.10,-.1,.1);
    const width=1+smile*.34-round*.26,gap=.008+jawOpen*.073+smile*.014;
    cavity.scale.set(.107*width,gap,.025);cavity.position.y=-gap*.55;
    upperLip.scale.x=.113*width;upperLip.position.y=.011+smile*.009;
    jaw.position.y=-gap*1.40;lowerLip.scale.x=.106*width;
    for(let i=0;i<2;i++){corners[i].position.x=(i===0?-1:1)*.101*width;corners[i].position.y=smile*.027-jawOpen*.008}
    teeth.visible=jawOpen>.10||smile>.32;teeth.scale.x=.077*width;teeth.position.y=-gap*.12;
    lowerTeeth.visible=jawOpen>.28;lowerTeeth.scale.x=.066*width;lowerTeeth.position.y=-gap*1.31;
    tongueMesh.visible=jawOpen>.48;tongueMesh.position.y=-gap*1.02;
    for(let i=0;i<eyes.length;i++){
      const blink=val(i===0?'blinkR':'blinkL'),eye=eyes[i];
      eye.eyeball.scale.y=Math.max(.035,(1-blink*.965)*(1+browRaised*.14));
      eye.eyeball.visible=blink<.97;eye.closed.visible=blink>.87;
      brows[i].position.y=.492+browRaised*.063-anger*.021;
      brows[i].rotation.z=(i===0?-1:1)*(anger*.27-browRaised*.07);
    }
  }
  update({},{advanced:true,smileGain:1});
  return {root,head,update,config:cfg};
}
