import type {
  NearbyInteractionState,
  NearbyServiceSource,
  OnlinePlayerPresence,
  ProfessionId,
  WorldServiceId,
  ZoneId,
} from './types';
import { PROFESSION_MAP } from './professions';

export interface WorldServiceMeta {
  id: WorldServiceId;
  label: string;
  npcLabel: string;
  matchingProfessions: ProfessionId[];
  lockedHint: string;
}

export const WORLD_SERVICE_META: Record<WorldServiceId, WorldServiceMeta> = {
  craft: {
    id: 'craft',
    label: 'Lò Rèn & Đan Đỉnh',
    npcLabel: 'NPC Lò Rèn & Đan Đỉnh [F]',
    matchingProfessions: ['blacksmith', 'alchemist'],
    lockedHint:
      'Hãy lại gần NPC Lò Rèn & Đan Đỉnh [F] trong Thành Trì hoặc đứng cạnh Người Chơi nghề Thợ Rèn / Dược Sư!',
  },
  market: {
    id: 'market',
    label: 'Thương Hội & Chợ',
    npcLabel: 'NPC Thương Hội Vạn Giới [F]',
    matchingProfessions: ['merchant'],
    lockedHint:
      'Hãy lại gần NPC Thương Hội Vạn Giới [F] trong Thành Trì hoặc đứng cạnh Người Chơi nghề Thương Gia!',
  },
  guild: {
    id: 'guild',
    label: 'Công Hội Mạo Hiểm Giả',
    npcLabel: 'NPC Công Hội Mạo Hiểm Giả [F]',
    matchingProfessions: [],
    lockedHint: 'Hãy lại gần Bảng Công Hội Mạo Hiểm Giả [F] trong Thành Trì để nhận & trả nhiệm vụ!',
  },
  farm: {
    id: 'farm',
    label: 'Linh Điền Canh Tác',
    npcLabel: 'Khu Linh Điền [F]',
    matchingProfessions: ['botanist'],
    lockedHint:
      'Hãy lại gần Khu Linh Điền [F] trong Thành Trì hoặc đứng cạnh Người Chơi nghề Linh Nông Thảo Sư!',
  },
  mentor: {
    id: 'mentor',
    label: 'Sư Phụ Võ Đạo & Nghề',
    npcLabel: 'NPC Sư Phụ Võ Đạo [F]',
    matchingProfessions: ['blacksmith', 'alchemist', 'tamer', 'merchant', 'botanist', 'angler'],
    lockedHint:
      'Hãy lại gần NPC 🧙 Sư Phụ Võ Đạo [F] trong Thành Trì hoặc Người Chơi chức nghiệp tương ứng (hoặc Cao Thủ Lv≥10) để học chiêu, nâng Cây Kỹ Năng & chuyển chức!',
  },
  pvp: {
    id: 'pvp',
    label: 'Đài Luận Võ PvP',
    npcLabel: 'NPC Đài Luận Võ [F]',
    matchingProfessions: [],
    lockedHint: 'Hãy tới Đài Luận Võ PvP [F] tại Thành Chính để ghép trận so tài!',
  },
  faction: {
    id: 'faction',
    label: 'Bang Hội & Thành Trì',
    npcLabel: 'NPC Quản Lý Bang & Thành Trì [F]',
    matchingProfessions: [],
    lockedHint: 'Hãy lại gần Công Trình Bang Hội / Thành Trì [F] để quản lý bang hội hoặc chợ thành!',
  },
  rift: {
    id: 'rift',
    label: 'Cổng Truyền Tống Thế Giới',
    npcLabel: 'Cổng Thế Giới / Bí Cảnh [F]',
    matchingProfessions: [],
    lockedHint: 'Hãy đứng cạnh Cổng Dịch Chuyển [F] trong Thành Trì để sang map khác hoặc mở Bí Cảnh!',
  },
  tamer_service: {
    id: 'tamer_service',
    label: 'Thuần Hóa & Tiến Hóa Linh Thú',
    npcLabel: 'NPC Sư Phụ / Công Hội [F]',
    matchingProfessions: ['tamer'],
    lockedHint:
      'Hãy lại gần NPC 🧙 Sư Phụ / Công Hội [F] trong Thành Trì hoặc Người Chơi nghề Ngự Thú Sư để tiến hóa Linh Thú!',
  },
  angler_service: {
    id: 'angler_service',
    label: 'Nâng Cấp Cần Câu',
    npcLabel: 'NPC Lò Rèn / Thương Hội [F]',
    matchingProfessions: ['angler', 'blacksmith'],
    lockedHint:
      'Hãy lại gần NPC Lò Rèn / Thương Hội [F] hoặc đứng cạnh Người Chơi nghề Ngư Ông / Thợ Rèn để nâng cấp cần câu!',
  },
};

export const PROXIMITY_GATED_MODALS = new Set<string>([
  'craft',
  'market',
  'guild',
  'farm',
  'pvp',
  'faction',
  'rift',
]);

export interface StationCoord {
  id: string;
  label: string;
  x: number;
  y: number;
  radius: number;
}

export interface CityCoord {
  name: string;
  zone: string;
  x: number;
  y: number;
  walls?: number;
}

export function evaluateNearbyServices(params: {
  playerX: number;
  playerY: number;
  zone: ZoneId;
  selfCharId: string;
  stations: StationCoord[];
  playerCities?: CityCoord[];
  onlinePlayers: OnlinePlayerPresence[];
}): NearbyInteractionState {
  const services: Partial<Record<WorldServiceId, NearbyServiceSource>> = {};
  const nearbyProfSet = new Set<ProfessionId>();

  const registerNpc = (service: WorldServiceId, name: string) => {
    if (!services[service]) {
      services[service] = { service, sourceKind: 'npc', sourceName: name };
    }
  };

  for (const st of params.stations) {
    if (Math.hypot(params.playerX - st.x, params.playerY - st.y) > st.radius + 75) continue;
    const cleanName = st.label.replace(/\s*\[[A-Z0-9]+\]\s*$/i, '').trim();
    if (st.id === 'craft') {
      registerNpc('craft', cleanName);
      registerNpc('angler_service', cleanName);
    } else if (st.id === 'market') {
      registerNpc('market', cleanName);
      registerNpc('angler_service', cleanName);
    } else if (st.id === 'guild') {
      registerNpc('guild', cleanName);
      registerNpc('tamer_service', cleanName);
    } else if (st.id === 'farm') {
      registerNpc('farm', cleanName);
    } else if (st.id === 'mentor') {
      registerNpc('mentor', cleanName);
      registerNpc('tamer_service', cleanName);
      registerNpc('angler_service', cleanName);
    } else if (st.id === 'pvp') {
      registerNpc('pvp', cleanName);
    } else if (st.id === 'faction') {
      registerNpc('faction', cleanName);
    } else if (st.id === 'rift') {
      registerNpc('rift', cleanName);
    }
  }

  for (const city of params.playerCities ?? []) {
    if (city.zone !== params.zone) continue;
    const rad = 220 + (city.walls ?? 1) * 24;
    if (Math.hypot(params.playerX - city.x, params.playerY - city.y) <= rad) {
      registerNpc('faction', city.name);
      registerNpc('market', `Chợ ${city.name}`);
    }
  }

  for (const peer of params.onlinePlayers) {
    if (peer.charId === params.selfCharId || peer.zone !== params.zone) continue;
    if (Math.hypot(params.playerX - peer.x, params.playerY - peer.y) > 125) continue;

    const profs = peer.unlockedProfessions ?? [];
    for (const pid of profs) {
      nearbyProfSet.add(pid);
      const pName = PROFESSION_MAP[pid]?.name ?? pid;
      const label = `${peer.name} (${pName})`;
      if (pid === 'blacksmith' || pid === 'alchemist') {
        if (!services.craft) services.craft = { service: 'craft', sourceKind: 'player', sourceName: label, professionId: pid };
        if (!services.angler_service && pid === 'blacksmith') {
          services.angler_service = { service: 'angler_service', sourceKind: 'player', sourceName: label, professionId: pid };
        }
      } else if (pid === 'merchant') {
        if (!services.market) services.market = { service: 'market', sourceKind: 'player', sourceName: label, professionId: pid };
      } else if (pid === 'botanist') {
        if (!services.farm) services.farm = { service: 'farm', sourceKind: 'player', sourceName: label, professionId: pid };
      } else if (pid === 'tamer') {
        if (!services.tamer_service) services.tamer_service = { service: 'tamer_service', sourceKind: 'player', sourceName: label, professionId: pid };
      } else if (pid === 'angler') {
        if (!services.angler_service) services.angler_service = { service: 'angler_service', sourceKind: 'player', sourceName: label, professionId: pid };
      }
      if (!services.mentor) {
        services.mentor = { service: 'mentor', sourceKind: 'player', sourceName: label, professionId: pid };
      }
    }

    if (peer.level >= 10 && !services.mentor) {
      services.mentor = { service: 'mentor', sourceKind: 'player', sourceName: `${peer.name} (Cao Thủ Lv.${peer.level})` };
    }
  }

  return {
    services,
    nearbyProfessions: Array.from(nearbyProfSet),
  };
}

export function canAccessWorldService(
  service: WorldServiceId,
  nearby: NearbyInteractionState | undefined,
  bypassAll = false,
  specificProfession?: ProfessionId
): { allowed: boolean; sourceLabel?: string; reason?: string } {
  if (bypassAll) {
    return { allowed: true, sourceLabel: 'Admin God Mode' };
  }

  const src = nearby?.services?.[service];
  if (specificProfession) {
    const npcPresent = src?.sourceKind === 'npc';
    const matchingPeerNearby = nearby?.nearbyProfessions?.includes(specificProfession);
    if (npcPresent || matchingPeerNearby) {
      const pName = PROFESSION_MAP[specificProfession]?.name ?? specificProfession;
      return {
        allowed: true,
        sourceLabel: npcPresent ? src!.sourceName : `Người chơi chức nghiệp ${pName}`,
      };
    }
    return {
      allowed: false,
      reason: `Cần đứng gần NPC 🧙 Sư Phụ Võ Đạo [F] trong Thành Trì hoặc Người Chơi đã có nghề ${PROFESSION_MAP[specificProfession]?.name ?? specificProfession}!`,
    };
  }

  if (src) {
    return {
      allowed: true,
      sourceLabel: src.sourceKind === 'player' ? `Người chơi: ${src.sourceName}` : src.sourceName,
    };
  }

  return {
    allowed: false,
    reason: WORLD_SERVICE_META[service].lockedHint,
  };
}
