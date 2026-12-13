import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { petPosition, type TownPet } from '../ProceduralMap';
import { cityTexture, masonry } from './CityMaterials';
import { roofGeometry } from './CitySkyline';

// Bake stationary details into one mesh per material per yard.
export function yardBuilder() {
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  function put(geo: THREE.BufferGeometry, mat: THREE.Material, x:number,y:number,z:number, pitch=0) {
    geo.rotateX(pitch).translate(x,y,z);
    if (!batches.has(mat)) batches.set(mat,[]);
    batches.get(mat)!.push(geo);
  }
  function box(mat:THREE.Material,x:number,y:number,z:number,w:number,h:number,d:number,pitch=0) {
    put(new THREE.BoxGeometry(w,h,d),mat,x,y,z,pitch);
  }
  function finish() {
    const group = new THREE.Group();
    for(const [mat,geos] of batches) {
      const mesh = new THREE.Mesh(mergeGeometries(geos),mat);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
  return {put,box,finish};
}

export function yardFence(width:number, depth:number, opening:number) {
  const {box,finish}=yardBuilder();
  const oak=masonry('oak',0x996f4a);
  const beam=masonry('oak',0xb28b62);
  const iron=new THREE.MeshStandardMaterial({color:0x463c33,metalness:.55,roughness:.6});
  function section(x:number,z:number,length:number,side=false) {
    const spans=Math.ceil(length/27);
    for(let i=0;i<=spans;i++) {
      if (side && (i===0||i===spans)) continue;
      const px=x+(side?0:i*length/spans),pz=z+(side?i*length/spans:0);
      box(oak,px,10,pz,3.6,20,3.6);
      box(iron,px,18,pz,4,1.6,4);
    }
    for(const y of [7,14]) box(beam,x+(side?0:length/2),y,z+(side?length/2:0),
      side?2:length,3,side?length:2);
  }
  section(-width/2,-depth/2,width);
  for(const side of [-1,1]) {
    section(side*width/2,-depth/2,depth,true);
    section(side<0?-width/2:opening/2,depth/2,(width-opening)/2);
  }
  return finish();
}

export function courtyardInn() {
  const {box,put,finish}=yardBuilder();
  const walls=masonry('ashlar',0xd8c4a6);
  const oak=masonry('oak',0x714b32);
  const boards=masonry('oak',0xbb8b5b);
  const roof=masonry('slate',0x834637);
  const cloth=new THREE.MeshStandardMaterial({color:0x982f24,roughness:.95});
  const linen=new THREE.MeshStandardMaterial({color:0xf0d5a1,roughness:.94});
  const glass=new THREE.MeshStandardMaterial({map:cityTexture('glass'),emissive:0xffa638,
    emissiveMap:cityTexture('glass'),emissiveIntensity:1.3});
  box(walls,0,24,-30,124,48,62);
  box(oak,0,47,-30,130,4,69);
  put(roofGeometry().scale(139,35,79),roof,0,65,-30);
  box(oak,0,83,-30,93,3,4);
  box(walls,-39,75,-36,14,43,14);
  box(oak,-39,97,-36,17,4,17);
  box(oak,0,19,2,22,38,3);
  box(boards,0,4,6,30,6,10);
  for(const side of [-1,1]) {
    for(const dx of [14,39,60]) box(oak,side*dx,23,2,3.2,47,4);
    for(const dx of [26,49]) box(glass,side*dx,21,2,14,18,2);
    box(oak,side*57,18,26,3,36,3);
    box(oak,side*57,31,27,10,2,10);
    put(new THREE.CylinderGeometry(3.6,3.6,9,8),glass,side*57,25,27);
  }
  for(let i=-5;i<=5;i++) {
    const fabric=i%2?cloth:linen;
    box(fabric,i*11,40,14,11,1.6,34,.31);
    box(fabric,i*11,32,30,11,6,1.5);
  }
  // Benches leave a path down the centre of the terrace.
  for(const side of [-1,1]) {
    const x=side*42;
    for(const offset of [-14,0,14]) {
      const y=offset===0?14:8;
      box(boards,x,y,52+offset,35,2,offset===0?15:6);
      for(const leg of [-12,12]) box(oak,x+leg,y/2,52+offset,3,y,4);
    }
    for(const dx of [-9,9]) {
      put(new THREE.CylinderGeometry(3.5,2,2.5,12),linen,x+dx,16,52);
      put(new THREE.CylinderGeometry(1.5,1.6,4,8),boards,x+dx+4,17,48);
    }
    for(const depth of [12,31]) {
      put(new THREE.CylinderGeometry(7,7,16,12),boards,side*73,8,depth);
      for(const y of [4,13]) put(new THREE.CylinderGeometry(7.4,7.4,1.6,12),oak,side*73,y,depth);
    }
  }
  const foliage=new THREE.MeshStandardMaterial({color:0x507139});
  const terra=new THREE.MeshStandardMaterial({color:0xa05333});
  const soup=new THREE.MeshStandardMaterial({color:0xd97224});
  for(const side of [-1,1]) {
    for (const offset of [-9,9]) {
      put(new THREE.CylinderGeometry(2.85,2.85,.45,12),soup,side*42+offset,17.35,52);
      box(foliage,side*42+offset,17.8,52,1.6,.6,1.5);
    }
    for(const z of [53,69]) {
      const x=side*73;
      put(new THREE.CylinderGeometry(7,4.5,10,10),terra,x,6,z);
      for(let j=0;j<7;j++) {
        const a=j*Math.PI*2/7;
        const leaf=new THREE.SphereGeometry(1,6,5).scale(1.9,7,2.6).rotateZ(.65).rotateY(a);
        put(leaf,foliage,x-4*Math.cos(a),15,z+4*Math.sin(a));
        put(new THREE.SphereGeometry(1.8,6,5),j%2?cloth:linen,x-4*Math.cos(a),21+j%3,z+4*Math.sin(a));
      }
    }
  }
  const group=finish();
  group.add(yardFence(172,158,46));
  return group;
}

export function createTownPet(pet:TownPet) {
  const cat=pet.kind==='cat';
  const root=new THREE.Group();
  const coat=new THREE.MeshStandardMaterial({color:cat?0xc87838:0xd5ad78,roughness:1});
  const cream=new THREE.MeshStandardMaterial({color:0xffe5c3,roughness:1});
  const dark=new THREE.MeshStandardMaterial({color:0x30211e,roughness:.78});
  const sphere=new THREE.SphereGeometry(1,10,7);
  function part(parent:THREE.Object3D,mat:THREE.Material,x:number,y:number,z:number,
    w:number,h:number,d:number) {
    const mesh=new THREE.Mesh(sphere,mat);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
    mesh.castShadow=true;parent.add(mesh);
    return mesh;
  }
  part(root,coat,0,8,0,4.6,4.9,8.3);
  part(root,cream,0,8,5,4.2,4.7,3.7);
  if(!cat) part(root,dark,1.2,9,-2,3.9,4.3,4.9);
  const head=new THREE.Group();
  head.position.set(0,13,6);root.add(head);
  part(head,coat,0,0,1,4.8,4.4,4.3);
  part(head,cream,0,-1,4,3,2.1,cat?1.6:3.2);
  part(head,dark,0,-.2,cat?5.4:6.9,1,.75,.75);
  const legs:THREE.Mesh[]=[];
  for(const side of [-1,1]) {
    part(head,dark,side*2.25,.9,4.6,.62,.77,.5);
    if(cat) {
      const ear=new THREE.Mesh(new THREE.ConeGeometry(2.1,4.8,4),coat);
      ear.position.set(side*3,4,1);ear.rotation.z=-side*.23;head.add(ear);
    } else part(head,dark,side*4.4,-.3,0,1.8,4,2.4).rotation.z=side*.27;
    for(const end of [-1,1]) legs.push(part(root,cream,side*2.6,4.1,end*4.6,1.5,4.2,1.7));
  }
  const tail=new THREE.Group();
  tail.position.set(0,9,-6.4);root.add(tail);
  part(tail,coat,0,3,-3,1.55,1.55,5.2).rotation.x=.78;
  part(tail,cat?dark:cream,0,7,-6,1.45,3.1,1.5);
  const collar=new THREE.Mesh(new THREE.TorusGeometry(3.8,.68,6,14),
    new THREE.MeshStandardMaterial({color:cat?0xaa2531:0x20687c}));
  collar.position.set(0,11,5.6);
  collar.rotation.x=1.02;
  root.add(collar);
  root.scale.setScalar(cat ? .86 : 1.08);
  function update(now:number) {
    const p=petPosition(pet,now);
    const happy=pet.happyUntil>now;
    const gait=Math.sin(now*.015)*p.stride;
    root.position.set(p.x,2+Math.abs(gait)*.75+(happy?Math.abs(Math.sin(now*.011))*3:0),p.y);
    root.rotation.y=p.yaw;
    head.rotation.z=happy ? .28 : Math.sin(now*.002)*.08;
    tail.rotation.z=Math.sin(now*(happy ? .023 : .006))*(happy ? .95 : .42);
    legs.forEach((leg,i)=>leg.rotation.x=gait*(i===0||i===3 ? .62 : -.62));
  }
  update(Date.now());
  return {root,update};
}
