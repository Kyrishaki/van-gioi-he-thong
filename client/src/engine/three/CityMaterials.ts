import * as THREE from 'three';

type Surface = 'ashlar' | 'slate' | 'paving' | 'oak' | 'glass' | 'rose' | 'shade';
const cache = new Map<Surface, THREE.CanvasTexture>();

export function clearCityTextures() {
  cache.forEach(texture => texture.dispose());
  cache.clear();
}

// Bake mortar, edge wear and mineral variation once. Every district shares these maps.
export function cityTexture(kind: Surface) {
  const existing = cache.get(kind);
  if (existing) return existing;
  const canvas = document.createElement('canvas');
  const n = canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d')!;
  let seed = 2418;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  if (kind === 'shade') {
    const g = c.createRadialGradient(256,256,35,256,256,256);
    g.addColorStop(0,'#080505ed');
    g.addColorStop(.57,'#080505a8');
    g.addColorStop(1,'#08050500');
    c.fillStyle = g;
    c.fillRect(0,0,n,n);
  } else if (kind === 'rose' || kind === 'glass') {
    c.fillStyle = '#160f0a';
    c.fillRect(0,0,n,n);
    c.strokeStyle = '#190f0c';
    c.lineWidth = 6;
    const jewels = ['#ffc776','#d98a49','#efad52','#ffecae','#893f28','#efc287','#638597'];
    if (kind === 'rose') {
      c.translate(256,256);
      for (let i=0; i<12; i++) {
        c.rotate(Math.PI/6);
        for (const [r,w,h] of [[165,41,76],[87,20,47],[213,12,15]]) {
          c.fillStyle = jewels[Math.floor(rand()*jewels.length)];
          c.beginPath(); c.ellipse(0,r,w,h,0,0,Math.PI*2); c.fill(); c.stroke();
        }
      }
      c.fillStyle = '#fff4ac';
      c.beginPath(); c.arc(0,0,36,0,Math.PI*2); c.fill();
    } else {
      for (let y=0;y<10;y++) for (let x=0;x<4;x++) {
        c.fillStyle = jewels[Math.floor(rand()*4)];
        c.fillRect(x*128+8,y*51+3,112,46);
      }
      c.fillStyle = '#281e17';
      for (const y of [102,307,410]) c.fillRect(0,y,512,10);
      c.fillRect(240,0,32,n);
      c.lineWidth = 20;
      for (const x of [128,384]) {
        c.beginPath(); c.arc(x,130,121,Math.PI,Math.PI*2); c.stroke();
      }
    }
  } else {
    const slate = kind === 'slate', wood = kind === 'oak', paving = kind === 'paving';
    const rows = wood ? 1 : slate ? 24 : paving ? 16 : 12;
    c.fillStyle = '#453e37'; c.fillRect(0,0,n,n);
    for (let row=0;row<rows;row++) {
      const h=n/rows, y=row*h;
      const count = wood ? 9 : slate ? 16 : paving ? 11 : 6+Math.floor(rand()*3);
      const widths = Array.from({length:count},()=>1+(rand()-.5)*(slate?.08:.65));
      const total = widths.reduce((a,b)=>a+b);
      let x = row%2 ? -n/count/2 : 0;
      for (const width of widths) {
        const w=n*width/total;
        const light = (slate?60:wood?47:paving?57:68)+rand()*16;
        for (const dx of [x,x+n]) {
          if (dx>=n) continue;
          const gradient = c.createLinearGradient(dx,y,wood?dx+w:dx,wood?y:y+h);
          const tone = (v:number) => 'hsl(34,'+(wood?22:slate?2:9)+'%,'+v+'%)';
          gradient.addColorStop(0,tone(slate?light-30:light+12));
          gradient.addColorStop(.15,tone(slate?light-10:light));
          gradient.addColorStop(.94,tone(light-5));
          gradient.addColorStop(1,tone(light-23));
          c.fillStyle = gradient;
          c.beginPath(); c.roundRect(dx+.75,y+.7,w-1.5,h-1.4,slate?1:2+rand()*3); c.fill();
          if (wood) {
            for(let i=0;i<35;i++) {
              c.fillStyle='rgba(30,19,13,0.13)';
              c.fillRect(dx+rand()*w,rand()*n,rand()*3,rand()*360);
            }
          }
        }
        x+=w;
      }
    }
    // Periodic noise keeps the material continuous at the UV boundaries.
    const data=c.getImageData(0,0,n,n);
    for (const frequency of [4,16,64,256,512]) {
      const noise=Float32Array.from({length:frequency**2},()=>rand()-.5);
      const sample=(x:number,y:number)=>noise[(y%frequency)*frequency+(x%frequency)];
      for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
        const u=x*frequency/n,v=y*frequency/n,a=Math.floor(u),b=Math.floor(v);
        const f=u-a,g=v-b;
        const d=((sample(a,b)*(1-f)+sample(a+1,b)*f)*(1-g)
          +(sample(a,b+1)*(1-f)+sample(a+1,b+1)*f)*g)*(frequency===512?34:22);
        const p=(y*n+x)*4;
        for(let k=0;k<3;k++) data.data[p+k]+=d;
      }
    }
    c.putImageData(data,0,0);
  }
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.anisotropy=4;
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  cache.set(kind,tex);
  return tex;
}

export function masonry(kind: 'ashlar'|'paving'|'slate'|'oak', color=0xffffff) {
  const map=cityTexture(kind);
  const mat=new THREE.MeshStandardMaterial({color,map,bumpMap:map,
    bumpScale:kind==='paving'?0.72:0.42,roughness:kind==='slate'?0.56:0.88});
  // World-space projection keeps masonry courses at the same height on every instance.
  if (kind==='ashlar' || kind==='paving') {
    const projection=kind==='paving' ? 'wp.xz / 105.0' :
      '(abs(normal.y) > 0.7 ? wp.xz : vec2(abs(normal.x)>0.7 ? wp.z : wp.x,wp.y)) / 67.0';
    mat.customProgramCacheKey=()=>kind;
    mat.onBeforeCompile = shader => {
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>', `
        #include <uv_vertex>
        vec4 pCity = vec4(position,1.0);
        #ifdef USE_INSTANCING
          pCity = instanceMatrix * pCity;
        #endif
        vec3 wp = (modelMatrix * pCity).xyz;
        vMapUv = ${projection};
        vBumpMapUv = vMapUv;
      `);
    };
  }
  return mat;
}
