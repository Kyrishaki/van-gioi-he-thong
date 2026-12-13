import * as THREE from 'three';
import { planDistrict } from '../CityPlan';
import { getSoftGlowTexture } from './AlbionMaterials';
import { cityTexture, masonry } from './CityMaterials';

type Lot = { x: number; y: number; radius: number; id: string };

function lancet() {
  const path = new THREE.Shape();
  path.moveTo(-0.5,-0.5);
  path.lineTo(0.5,-0.5);
  path.lineTo(0.5,0.16);
  path.quadraticCurveTo(0.47,0.36,0,0.5);
  path.quadraticCurveTo(-0.47,0.36,-0.5,0.16);
  path.closePath();
  const geo = new THREE.ShapeGeometry(path,8);

  const uv = geo.getAttribute('uv');
  for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)+0.5,uv.getY(i)+0.5);
  return geo;
}

// Hipped roof with a long ridge, independent UVs for each pitched face.
export function roofGeometry() {
  const geo = new THREE.BufferGeometry();
  const a=[-.5,-.5,.5], b=[.5,-.5,.5], c=[.5,-.5,-.5], d=[-.5,-.5,-.5];
  const l=[-.32,.5,0], r=[.32,.5,0];
  geo.setAttribute('position',new THREE.Float32BufferAttribute(
    [a,b,r, a,r,l, b,c,r, c,d,l, c,l,r, d,a,l].flat(),3));
  const slope=[0,0,1,0,.82,1,0,0,.82,1,.18,1,0,0,1,0,.5,1];
  geo.setAttribute('uv',new THREE.Float32BufferAttribute([...slope,...slope],2));
  geo.computeVertexNormals();
  return geo;
}

export function buildSkyline(cx: number, cz: number, radius: number, lots: Lot[],
  windows: THREE.Material, nightGlowMats: THREE.MeshStandardMaterial[], hub = false) {
  const group = new THREE.Group();
  group.position.set(cx,0,cz);
  const glass = new THREE.MeshStandardMaterial({
    color:0x856d59, map:cityTexture('glass'), emissiveMap:cityTexture('glass'), emissive:0xffc786,
    emissiveIntensity:1.25, roughness:0.32,
  });
  const rose = glass.clone();
  rose.color.setHex(0xc1ac98);
  rose.map=rose.emissiveMap=cityTexture('rose');
  nightGlowMats.push(glass,rose);
  const pieces = {
    leaves: [new THREE.IcosahedronGeometry(.5,1),new THREE.MeshStandardMaterial({roughness:.95,flatShading:true})],
    flag: [new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({roughness:.96})],
    ring: [new THREE.RingGeometry(.47,.5,72).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({roughness:.64})],
    wall: [new THREE.BoxGeometry(),masonry('ashlar')],
    pier: [new THREE.CylinderGeometry(.49,.52,1,12),masonry('ashlar')],
    band: [new THREE.CylinderGeometry(.5,.5,1,12),new THREE.MeshStandardMaterial({roughness:.74})],
    cap: [new THREE.ConeGeometry(.5,1,12),masonry('slate')],
    roof: [roofGeometry(),masonry('slate')],
    beam: [new THREE.BoxGeometry(),masonry('oak')],
    trim: [new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({roughness:.68})],
    brass: [new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({metalness:.68,roughness:.38})],
    arch: [lancet(),masonry('ashlar')],
    door: [lancet(),masonry('oak')],
    light: [lancet(),glass],
    rose: [new THREE.CircleGeometry(.5,48),rose],
    rim: [new THREE.TorusGeometry(.47,.03,6,48),new THREE.MeshStandardMaterial({roughness:.56})],
    lamp: [new THREE.BoxGeometry(),windows],
    glow: [new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial({
      map:getSoftGlowTexture(), transparent:true, opacity:.36, color:0xffad50,
      blending:THREE.AdditiveBlending, depthWrite:false,
    })],
    shade: [new THREE.PlaneGeometry().rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({
      map:cityTexture('shade'),transparent:true,opacity:.76,depthWrite:false,
    })],
  } as const;
  type Part = keyof typeof pieces;
  const batches = new Map<Part, Array<[THREE.Matrix4,number]>>();
  let scale = hub ? 1.55 : radius / 1520;
  let origin = hub ? -460 : -radius*.175;
  const stone=0xbeb3a2, pale=0xd2c2a9, base=0x766e68, shadow=0x282422;
  const slate=0x435466, gold=0xc59b60, wood=0x694734;
  function add(part:Part,x:number,y:number,z:number,w:number,h:number,d:number,
               color=0xffffff,yaw=0,roll=0) {
    const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0,yaw,roll,'YXZ'));
    matrix.scale(new THREE.Vector3(w*scale,h*scale,d*scale));
    matrix.setPosition(x*scale,y*scale,origin+z*scale);
    if(!batches.has(part)) batches.set(part,[]);
    batches.get(part)!.push([matrix,color]);
  }
  function windowBay(x:number,y:number,z:number,w:number,h:number,a=0) {
    const dx=Math.sin(a), dz=Math.cos(a);
    add('arch',x,y,z,w+5,h+6,1,pale,a);
    add('arch',x+dx*.3,y,z+dz*.3,w+2,h+3,1,shadow,a);
    add('light',x+dx*.6,y,z+dz*.6,w,h,1,0xffffff,a);
    add('trim',x,y-h/2-1,z,w+7,2.7,5,stone,a);
  }
  function tower(x:number,z:number,w:number,h:number,grand=false) {
    add('pier',x,h/2,z,w,h,w,stone);
    add('pier',x,h*.13,z,w*1.14,h*.26,w*1.14,base);
    for(const f of [.26,.62,.92,.98,1]) {
      const width=w*(f>.9?1.16:1.08);
      add('band',x,h*f,z,width,f===.98?2:4,width,f===.98?gold:pale);
    }
    for(let i=0;i<12;i++) {
      const a=(i+.5)*Math.PI/6;
      const dx=Math.sin(a),dz=Math.cos(a);
      if(i%2===0 || grand) {
        windowBay(x+dx*w*.488,h*.775,z+dz*w*.488,w*.10,h*.19,a);
      }
      if (grand) {
        add('trim',x+Math.sin(a-.262)*w*.5,h*.57,z+Math.cos(a-.262)*w*.5,3,h*.69,4,stone,a-.262);
        add('trim',x+dx*w*.525,h+4,z+dz*w*.525,w*.14,9,5,pale,a);
      }
    }
    add('cap',x,h+w*.22,z,w*1.24,w*.51,w*1.24,slate);
    add('cap',x,h+w*.95,z,w*.89,w*1.63,w*.89,slate);
    for(const f of [.25,.55,1.34]) {
      const width=w*(1.8-f)*.55;
      add('band',x,h+w*f,z,width,1.7,width,f===1.34?gold:base);
    }
    add('brass',x,h+w*1.84,z,1.6,w*.44,1.6,gold);
    add('band',x,h+w*1.71,z,4,5,4,gold);
    add('shade',x,2.4/scale,z,w*2.5,1,w*2.5);
  }

  // Foundation, transepts and recessed side aisles.
  add('shade',0,2.45/scale,0,580,1,410);
  add('wall',0,14,0,364,28,204,base);
  add('wall',0,29,0,370,6,208,pale);
  add('wall',0,72,-7,282,84,152,stone);
  add('trim',0,112,-7,288,6,159,pale);
  add('roof',0,136,-7,300,49,172,slate);
  add('wall',0,110,-22,149,164,132,stone);
  add('trim',0,192,-22,156,7,139,pale);
  add('roof',0,222,-22,167,58,148,slate);
  tower(0,-60,64,272,true);
  for(const side of [-1,1]) {
    tower(side*140,-55,53,195,true);
    tower(side*76,-48,40,236,true);
    tower(side*146,69,45,130,true);
    for(let j=0;j<4;j++) {
      const x=side*(61+j*21);
      add('wall',x-9*side,68,74,6,82,15,pale);
      add('wall',x-9*side,53,84,8,55,9,base);
      add('cap',x-9*side,93,78,10,26,10,slate);
      windowBay(x,74,69.8,10,43);
    }
    for(let j=0;j<3;j++) windowBay(side*(17+j*21),165,44.6,11,31);
  }

  // Main gate with layered archivolts, a wheel window and flanking pinnacles.
  add('wall',0,91,69,87,124,54,stone);
  add('trim',0,151,69,91,5,59,pale);
  add('roof',0,175,69,98,45,68,slate);
  for(const side of [-1,1]) {
    tower(side*44,91,24,149);
    add('wall',side*29,70,98,8,87,15,pale);
    add('cap',side*29,125,98,11,32,11,slate);
  }
  for(let layer=0;layer<5;layer++) {
    const height=80-layer*5;
    add('arch',0,31+height/2,97+layer*.55,58-layer*5,height,1,[base,pale,base,stone,shadow][layer]);
  }
  add('door',0,59,100,34,56,1,wood);
  add('trim',0,59,100.5,1,55,1,shadow);
  for(const side of [-1,1]) {
    for(const y of [39,55,71]) add('brass',side*9,y,101,14,1.8,1,0x835e37);
    add('brass',side*3,52,102,1.5,5,1,gold);
    add('lamp',side*26,58,108,3,8,3);
    add('glow',side*26,58,111,58,66,1);
  }
  add('rose',0,129,97,32,32,1);
  add('rim',0,129,98,36,36,28,pale);
  add('rim',0,129,99,30,30,20,gold);
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    add('trim',Math.sin(a)*8,129+Math.cos(a)*8,98,0.85,15,1,shadow,0,-a);
  }
  add('glow',0,129,102,65,65,1);
  for(let i=0;i<15;i++) {
    const h=32-2*i;
    add('wall',0,h/2,105+i*3.8,72+i*1.5,h,4.2,stone);
    add('trim',0,h,105+i*3.8,73+i*1.5,.66,4.4,pale);
    if (i%5===0) for(const side of [-1,1]) {
      const x=side*(38+i*.75),z=105+i*3.8;
      add('wall',x,h/2+6,z,8,h+12,8,base);
      add('brass',x,h+13,z,8,3,8,gold);
      add('lamp',x,h+17,z,4,6,4);
      add('glow',x,h+17,z+3,38,44,1);
    }
  }

  // Raised planting beds and banners flank the ceremonial stair.
  for(const side of [-1,1]) {
    const x=side*94;
    add('wall',x,7,128,76,14,44,base);
    add('trim',x,15,128,78,3,46,stone);
    add('trim',x,17,128,71,2,39,0x43392e);
    add('shade',x,2.3/scale,128,135,1,86);
    for(let i=-2;i<=2;i++) {
      const px=x+i*13;
      const height=i===0?49:19+5*Math.cos(i);
      for(let j=0;j<5;j++) {
        add('leaves',px+Math.sin(j*7)*4,18+height*(.22+j*.12),128+Math.cos(j*6.8)*6,
          15-j, height*.69,17-j,[0x364733,0x455337,0x3e5b36,0x617444,0x657546][j]);
      }
    }
    const fx=side*68;
    add('brass',fx,57,111,1.8,100,1.8,gold);
    add('brass',fx,103,111,23,1.5,1.5,gold);
    add('flag',fx,81,112,18,42,1,0x742330);
    for(const edge of [-1,1]) add('flag',fx+edge*8,81,112.7,1,42,.5,gold);
    add('brass',fx,83,113,7,7,1,gold,0,Math.PI/4);
    add('brass',fx,83,113,2,21,1,gold);
    add('brass',fx,62,113,18,2,.5,gold);
  }

  scale=1;
  origin=0;
  if (!hub) {
    // Compass inlay is flush with the crossing, below character selection markers.
    for(const r of [43,50,89,97]) add('ring',0,1.96,0,r*2,1,r*2,r===89?gold:base);
    for(let i=0;i<16;i++) {
      const a=i*Math.PI/8;
      const length=i%2?32:58;
      const r=length/2+22;
      add('trim',Math.sin(a)*r,1.91,Math.cos(a)*r,3,.12,length,i%2?gold:base,a);
      add('trim',Math.sin(a)*81,1.91,Math.cos(a)*81,6,.12,6,gold,a+Math.PI/4);
    }
    for(const dx of [-1,1]) for(const dz of [-1,1]) {
      const x=dx*81,z=dz*81;
      add('shade',x,2.18,z,60,1,60);
      add('band',x,4,z,21,7,21,base);
      add('band',x,9,z,15,5,15,stone);
      add('brass',x,28,z,3,37,3,0x3b3330);
      add('band',x,44,z,10,3,10,gold);
      add('lamp',x,50,z,6,9,6);
      add('cap',x,58,z,14,9,14,slate);
      add('glow',x,50,z+5,46,54,1);
    }
  }
  const paint=[0xcbb399,0xaf9380,0xafa396,0xcdb892,0x998974];
  const tile=[0x4f6473,0x8b5140,0x486068,0x525060,0x704b3e];
  for(const site of planDistrict(cx,cz,radius,lots,hub)) {
    const {x,z,w,h,d}=site;
    if (!d) { tower(x,z,w,h); continue; }
    const front=z+d/2, roof=tile[site.tile];
    add('shade',x,2.34,z,w*2,1,d*2);
    add('wall',x,h/2,z,w,h,d,paint[site.paint]);
    add('wall',x,6,z,w+3,12,d+3,base);
    add('beam',x,h-2,z,w+6,5,d+6,wood);
    add('roof',x,h+14,z,w+13,31,d+14,roof);
    add('trim',x,h+29,z,w*.70,3,4,roof);
    add('wall',x+w*.27,h+19,z-7,9,39,10,base);
    add('trim',x+w*.27,h+39,z-7,12,3,13,stone);
    add('door',x,14,front+1.7,15,25,1,wood);
    add('trim',x,3,front+4,19,4,8,base);
    for(const side of [-1,1]) {
      add('beam',x+side*(w/2-2),h/2,front,3,h,4,wood);
      add('light',x+side*w*.27,h-14,front+.6,9,15,1);
      add('trim',x+side*w*.27,h-22,front+1,13,2,4,pale);
      add('light',x+side*(w/2+.5),h-15,z,10,16,1,0xffffff,side*Math.PI/2);
      if (site.paint % 2 === 0) {
        // Timber shutters & rain hoods add residential facade relief inside existing instanced batches
        add('beam',x+side*w*.27+side*6.2,h-14,front+1.2,2.8,14,1.6,wood);
        add('trim',x+side*w*.27,h-5,front+2.4,13,2.2,5.5,roof);
      }
    }
    if (h>40) {
      add('beam',x,h-26,z,w+3,3,d+3,wood);
      add('light',x,h-14,front+.5,8,14,1);
      for(const side of [-1,1]) add('beam',x+side*w*.12,h-14,front,2,24,3,wood);
      // Hanging brass shop sign bracket on taller commercial buildings
      add('brass',x+w*.38,24,front+7,1.4,1.4,14,gold);
      add('flag',x+w*.38,18,front+11,1.2,9,10,site.tile%2?0x8a392b:0x2f5f72);
    }
    if(site.tile%2===0) {
      add('wall',x,h+10,z+d*.24,16,18,18,stone);
      add('roof',x,h+23,z+d*.24,22,12,24,roof);
      add('light',x,h+12,z+d*.24+9.5,8,11,1);
    }
    if(site.paint%2) add('glow',x,h-14,front+2,w,35,1);
  }

  // Split large districts into blocks for camera and shadow frustum culling.
  for(const [key,items] of batches) {
    const [geo,mat]=pieces[key];
    const blocks=new Map<number,typeof items>();
    for(const item of items) {
      const pos=item[0].elements;
      const block=Math.round(pos[12]/1000)*32+Math.round(pos[14]/1000);
      if(!blocks.has(block)) blocks.set(block,[]);
      blocks.get(block)!.push(item);
    }
    for(const block of blocks.values()) {
      const mesh=new THREE.InstancedMesh(geo,mat,block.length);
      block.forEach(([matrix,color],i)=>{
        mesh.setMatrixAt(i,matrix);
        if(color!==0xffffff || mesh.instanceColor) mesh.setColorAt(i,new THREE.Color(color));
      });
      mesh.castShadow=['wall','roof','pier','cap','beam','leaves','flag'].includes(key);
      mesh.receiveShadow=!['glow','shade','lamp','light','rose'].includes(key);
      group.add(mesh);
    }
  }
  return group;
}
