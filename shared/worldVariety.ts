// Independent streams keep cosmetic choices from moving roads or hunting spots.
export function rollFor(...parts: (string | number)[]) {
  let h = 2166136261;
  for (const c of parts.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let n = Math.imul(h ^ (h >>> 15), h | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(rng: () => number, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length)];
}

export function shuffle<T>(rng: () => number, list: readonly T[]) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export const festivals = [
  ['Hội hái thuốc','Thêm 1 dược liệu khi hái','herb'],
  ['Lửa lò rèn','Thêm 1 quặng khi khai thác','ore'],
  ['Suối đầu nguồn','Thêm 1 nước suối khi lấy','water'],
  ['Chuyến buôn lớn','Quái bãi săn cho thêm 15% linh thạch','gold'],
  ['Dấu chân lạ','Tăng 25% tỉ lệ rơi nguyên liệu ở bãi săn','drops'],
  ['Đêm hoa đăng','Nghỉ tại nhà hồi 35% HP và MP','rest'],
  ['Hội trà xuân','Mỗi chén trà hồi thêm 15 nước','tea'],
  ['Mùa thuần thú','Thêm 5 điểm % bắt quái ở bãi săn','capture'],
  ['Ngày tầm sư','Thêm 15% kinh nghiệm từ bãi săn','xp'],
  ['Hội thợ săn','Tinh anh và trùm ở bãi săn cho thêm 30% linh thạch','elite'],
  ['Ngày mùa','Thêm 1 tài nguyên ở mỗi điểm ngoài thành','harvest'],
  ['Chợ đêm','Thêm 25% linh thạch ở bãi săn ban đêm','night'],
] as const;

// Draw without replacement, including across the boundary between two decks.
export function festival(day = 1) {
  const index = Math.max(0, Math.floor(day) - 1);
  const cycle = Math.floor(index / festivals.length);
  const deck = (n:number) => shuffle(rollFor('calendar', n), festivals);
  const events = deck(cycle);
  if (cycle && events[0] === deck(cycle-1)[events.length-1])
    [events[0],events[1]] = [events[1],events[0]];
  const [name, hint, kind] = events[index % events.length];
  return {name,hint,kind};
}

const trades = [
  ['Thợ mộc','Gỗ mới đốn phải hong khô rồi mới đóng bàn.','wood'],
  ['Thầy thuốc','Lá thuốc mọc nhiều trong rừng và các vườn thảo dược.','herb'],
  ['Thợ dệt','Ta vừa nhuộm xong tấm vải cho phiên chợ tới.','cloth'],
  ['Học giả','Đừng quên xem lịch trước khi lên đường.','book'],
  ['Nông dân','Gặt xong vụ này ta sẽ mang thóc ra chợ.','grain'],
  ['Thợ gốm','Chén trà này vừa ra lò sáng nay đấy.','pot'],
  ['Người hái trà','Trà ngon phải pha với nước đầu nguồn.','herb'],
  ['Người chép bản đồ','Đi theo đường lớn sẽ dễ tìm được cổng thành.','book'],
] as const;
export function household(zone:string,x:number,y:number) {
  const rng=rollFor('home',zone,x,y);
  const [job,greeting,prop]=pick(rng,trades);
  const name=pick(rng,['An','Liên','Trúc','Vân','Minh','Lâm','Sơn','Tú','Chi','Tùng','Đào','Hạnh','Hà','Dương','Ngọc','Phúc']);
  return {job,name,greeting,prop, mirror:rng()<.5,
    rug:pick(rng,[0x852c26,0x285950,0x405683,0x844d22,0x64395c,0x516033]),
    cloak:pick(rng,['#527e72','#934a32','#575980','#865126','#76803e']),
    tea:pick(rng,['Trà sen','Trà gừng','Trà lài','Trà quế','Trà hoa cúc','Trà mận'])};
}

export const caches = [
  ['Túi thầy lang','pot_hp_small','mat_thao_duoc'],
  ['Hành trang phù thủy','pot_mp_small','mat_thao_duoc'],
  ['Thùng của phu mỏ','mat_huyen_thiet','water_flask'],
  ['Hòm của kiểm lâm','mat_linh_moc','food_ration'],
  ['Túi người thuần thú','orb_basic','food_ration'],
  ['Lương khô đoàn xe','food_ration','water_flask'],
  ['Bọc của thợ săn','mat_yeu_thu_nhuc','mat_quai_hach'],
  ['Giỏ người hái thuốc','mat_doc_thao','mat_thao_duoc'],
  ['Túi nước lữ khách','mat_nuoc_suoi','water_flask'],
  ['Hòm thợ thủ công','mat_linh_moc','mat_huyen_thiet'],
] as const;

export function cacheAt(seed:number,zone:string,id:string) {
  const rng=rollFor('cache',seed,zone,id);
  const [title,a,b]=pick(rng,caches);
  return {title,item:rng()<.5?a:b};
}

// Small trade-offs create different fights without stacking several bonuses.
export const traits = [
  ['Nhanh nhẹn',.90,1,1.15], ['Vạm vỡ',1.15,1,.88],
  ['Hung hăng',.88,1.12,1], ['Lì đòn',1.14,.89,1],
  ['Lanh lợi',1,.90,1.12], ['Nặng tay',1,1.10,.90],
] as const;
export function bonusGold(kind:ReturnType<typeof festival>['kind'],elite:boolean,night:boolean) {
  if(kind==='elite' && elite) return 1.3;
  if(kind==='night' && night) return 1.25;
  return kind==='gold'?1.15:1;
}
