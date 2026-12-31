import type { RankTier } from './ranks';

export interface DungeonDef {
  rank: RankTier;
  name: string;
  minLevel: number;
  waves: number;
  enemyHpMult: number;
  enemyAtkMult: number;
  bossSpeciesId: string;
  bossNameOverride?: string;
  mobSpeciesIds: string[];
  rewardGold: number;
  rewardExp: number;
  chestRank: RankTier;
  bonusChestRank: RankTier;
  statPointBonus?: number;
  accentColor: string;
  bgColor: string;
}

export const DUNGEONS: DungeonDef[] = [
  {
    rank: 'F',
    name: 'Hang Động Slime',
    minLevel: 10,
    waves: 3,
    enemyHpMult: 0.9,
    enemyAtkMult: 0.85,
    bossSpeciesId: 'slime_linh_khi',
    bossNameOverride: 'Vua Slime (Boss)',
    mobSpeciesIds: ['slime_linh_khi', 'hoa_tinh_linh'],
    rewardGold: 120,
    rewardExp: 110,
    chestRank: 'F',
    bonusChestRank: 'D',
    accentColor: '#94a3b8',
    bgColor: '#0b1815',
  },
  {
    rank: 'D',
    name: 'Hầm Mộ Yêu Lang',
    minLevel: 25,
    waves: 3,
    enemyHpMult: 1.3,
    enemyAtkMult: 1.2,
    bossSpeciesId: 'moc_yeu_lang',
    bossNameOverride: 'Lang Vương Huyết Nguyệt (Boss)',
    mobSpeciesIds: ['moc_yeu_lang', 'hoa_tieu_quy'],
    rewardGold: 220,
    rewardExp: 210,
    chestRank: 'D',
    bonusChestRank: 'C',
    accentColor: '#22c55e',
    bgColor: '#0a1c17',
  },
  {
    rank: 'C',
    name: 'Phế Tích Cổ Thụ',
    minLevel: 45,
    waves: 3,
    enemyHpMult: 1.8,
    enemyAtkMult: 1.55,
    bossSpeciesId: 'boss_co_thu_vuong',
    bossNameOverride: 'Cổ Thụ Ma Thần (Boss)',
    mobSpeciesIds: ['moc_yeu_lang', 'hoa_tinh_linh', 'huyen_hoa_su_tu'],
    rewardGold: 380,
    rewardExp: 360,
    chestRank: 'C',
    bonusChestRank: 'B',
    accentColor: '#38bdf8',
    bgColor: '#0c1d24',
  },
  {
    rank: 'B',
    name: 'Lò Luyện Dung Nham',
    minLevel: 70,
    waves: 3,
    enemyHpMult: 2.5,
    enemyAtkMult: 2.0,
    bossSpeciesId: 'boss_hoa_long',
    mobSpeciesIds: ['hoa_tieu_quy', 'bao_viem_giap_trung', 'huyen_hoa_su_tu'],
    rewardGold: 620,
    rewardExp: 600,
    chestRank: 'B',
    bonusChestRank: 'A',
    accentColor: '#a855f7',
    bgColor: '#210c0c',
  },
  {
    rank: 'A',
    name: 'Băng Cung Vĩnh Hằng',
    minLevel: 100,
    waves: 3,
    enemyHpMult: 3.4,
    enemyAtkMult: 2.6,
    bossSpeciesId: 'boss_bang_hoang',
    mobSpeciesIds: ['bang_tinh_linh', 'tuyet_nhai_cu_hung', 'kiem_linh_co_han'],
    rewardGold: 980,
    rewardExp: 920,
    chestRank: 'A',
    bonusChestRank: 'S',
    accentColor: '#f59e0b',
    bgColor: '#071828',
  },
  {
    rank: 'S',
    name: 'Khe Nứt Hư Không',
    minLevel: 135,
    waves: 3,
    enemyHpMult: 4.8,
    enemyAtkMult: 3.4,
    bossSpeciesId: 'boss_hon_don_chi_chu',
    mobSpeciesIds: ['hu_khong_hanh_gia', 'hon_don_nhan_ma', 'thien_dao_khoi_loi'],
    rewardGold: 1600,
    rewardExp: 1450,
    chestRank: 'S',
    bonusChestRank: 'SSS',
    accentColor: '#f43f5e',
    bgColor: '#170a24',
  },
  {
    rank: 'SSS',
    name: 'Thánh Địa Hồng Mông',
    minLevel: 180,
    waves: 3,
    enemyHpMult: 7.0,
    enemyAtkMult: 4.6,
    bossSpeciesId: 'boss_hon_don_chi_chu',
    bossNameOverride: 'Hồng Mông Cổ Đế (Boss SSS)',
    mobSpeciesIds: ['thien_dao_khoi_loi', 'kiem_linh_co_han', 'thao_moc_tinh'],
    rewardGold: 2800,
    rewardExp: 2500,
    chestRank: 'SSS',
    bonusChestRank: 'SSS',
    statPointBonus: 2,
    accentColor: '#fde047',
    bgColor: '#1f0b1c',
  },
];

export const DUNGEON_MAP: Record<RankTier, DungeonDef> = Object.fromEntries(
  DUNGEONS.map((d) => [d.rank, d])
) as Record<RankTier, DungeonDef>;
