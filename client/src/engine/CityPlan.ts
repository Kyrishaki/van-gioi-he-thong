type Lot = { x: number; y: number; radius: number; id: string };

// Use the same seeded building sites for rendering, prompts and interaction.
export function planDistrict(cx: number, cz: number, radius: number, lots: Lot[], hub = false) {
  const sites = [];
  const s = hub ? 1.55 : radius / 1520;
  const north = hub ? -460 : -radius * 0.175;
  const span = hub ? 2740 : radius * 0.94;
  const depth = hub ? 1960 : span;
  let seed = 3907;
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296);
  for (let row=-Math.floor(depth/137);row<=Math.floor(depth/137);row++) {
    for (let col=-Math.floor(span/134);col<=Math.floor(span/134);col++) {
      if (!row || !col || (hub && (row % 5 === 0 || col % 6 === 0))) continue;
      const x=col*134+random()*24-12, z=row*137+random()*24-12;
      const r=Math.hypot(x,z);
      if (!hub && (r > span || Math.abs(r - radius*0.58)<104)) continue;
      if (Math.abs(x)<220*s+44 && Math.abs(z-north)<135*s+48) continue;
      if (r < (hub ? 345 : 188)) continue;
      if (hub && Math.hypot(x,z-1480)<465) continue;
      if (lots.some(l => Math.hypot(l.x-cx-x,l.y-cz-z) < l.radius+61)) continue;
      if (random()<0.08) { sites.push({x,z,w:33+random()*16,h:88+random()*70,d:0,paint:0,tile:0}); continue; }
      const w=52+random()*32, d=48+random()*22, h=36+Math.floor(random()*3)*17;
      sites.push({x,z,w,h,d,paint:Math.floor(random()*5),tile:Math.floor(random()*5)});
    }
  }
  return sites;
}

export function districtDoors(cx: number, cz: number, radius: number, lots: Lot[], hub = false) {
  return planDistrict(cx, cz, radius, lots, hub)
    .filter(site => site.d > 0)
    .map(site => ({x:cx+site.x, y:cz+site.z+site.d/2}));
}
