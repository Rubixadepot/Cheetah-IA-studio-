import type { Category, Game, Product, PublicSettings } from '../types/index.ts';

export const OFFICIAL_BRAND = {
  businessName: 'CHEETAH XPRESS',
  slogan: 'VITÈS & KONFYANS',
  recipientName: 'John Rubens',
  natcashNumber: '+509 3551-4145',
  moncashNumber: '+509 4490-3997',
  whatsappNumber: '+509 3551-4145',
  whatsappClean: '50935514145',
  supportEmail: 'johnstorebusiness01@gmail.com',
  ownerAdminEmail: 'johnstorebusiness01@gmail.com',
  currency: 'HTG' as const,
};

export const BRAND_ASSETS = {
  heroBanner: '/src/assets/images/hero_cheetah_xpress_1796804532980.jpg',
  logoEmblem: '/src/assets/images/cheetah_logo_emblem_1796804532655.jpg',
  battleRoyaleArt: '/src/assets/images/game_battle_royale_1796804535679.jpg',
  tacticalOpsArt: '/src/assets/images/game_tactical_ops_1796804534417.jpg',
  mobaArenaArt: '/src/assets/images/game_moba_arena_1796804535161.jpg',
  footballStadiumArt: '/src/assets/images/game_football_stadium_1796804535467.jpg',
};

export const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  scope: 'public',
  businessName: OFFICIAL_BRAND.businessName,
  slogan: OFFICIAL_BRAND.slogan,
  recipientName: OFFICIAL_BRAND.recipientName,
  natcashNumber: OFFICIAL_BRAND.natcashNumber,
  moncashNumber: OFFICIAL_BRAND.moncashNumber,
  whatsappNumber: OFFICIAL_BRAND.whatsappNumber,
  supportEmail: OFFICIAL_BRAND.supportEmail,
};

export const OFFICIAL_CATEGORIES: Category[] = [
  {
    id: 'cat_games',
    slug: 'games',
    type: 'game',
    name: 'Digital Game Top-Ups',
    description: 'Official mobile game diamonds, UC, CP, coins, gold, and passes in HTG.',
    sortOrder: 1,
    isActive: true,
  },
  {
    id: 'cat_shopping',
    slug: 'shopping',
    type: 'shopping',
    name: 'Shopping',
    description: 'Physical accessories, gear, and curated products delivered in Haiti.',
    sortOrder: 2,
    isActive: true,
  },
];

export const OFFICIAL_GAMES: Game[] = [
  {
    id: 'free-fire',
    slug: 'free-fire',
    name: 'Free Fire',
    currencyLabel: 'Diamonds',
    tagline: 'Instant UID Diamonds, Memberships & Booyah Pass',
    artworkUrl: BRAND_ASSETS.battleRoyaleArt,
    accentStyle: 'amber',
    requiresServer: false,
    uidLabel: 'Free Fire Player ID (UID)',
    uidPlaceholder: 'Ex: 2489104572',
    sortOrder: 1,
    isActive: true,
  },
  {
    id: 'pubg-mobile',
    slug: 'pubg-mobile',
    name: 'PUBG Mobile',
    currencyLabel: 'UC',
    tagline: 'Direct Unknown Cash (UC) Recharge by Character ID',
    artworkUrl: '',
    accentStyle: 'gold-tactical',
    requiresServer: false,
    uidLabel: 'PUBG Mobile Character ID',
    uidPlaceholder: 'Ex: 5148920341',
    sortOrder: 2,
    isActive: true,
  },
  {
    id: 'dream-league-soccer',
    slug: 'dream-league-soccer',
    name: 'Dream League Soccer',
    currencyLabel: 'Google Play Visa Cards',
    tagline: 'Official DLS Promo Packs, Coins & Gem Chests',
    artworkUrl: BRAND_ASSETS.footballStadiumArt,
    accentStyle: 'emerald',
    requiresServer: false,
    uidLabel: 'Player Email / DLS Account ID',
    uidPlaceholder: 'Ex: player@gmail.com',
    sortOrder: 3,
    isActive: true,
  },
  {
    id: 'delta-force',
    slug: 'delta-force',
    name: 'Delta Force',
    currencyLabel: 'Coins',
    tagline: 'Delta Force Coins & Warfare / Operations Season Passes',
    artworkUrl: BRAND_ASSETS.tacticalOpsArt,
    accentStyle: 'navy-ops',
    requiresServer: true,
    uidLabel: 'Delta Force Player ID',
    uidPlaceholder: 'Ex: DF-8841209',
    serverLabel: 'Server / Region',
    sortOrder: 4,
    isActive: true,
  },
  {
    id: 'mobile-legends',
    slug: 'mobile-legends',
    name: 'Mobile Legends',
    currencyLabel: 'Diamonds',
    tagline: 'MLBB Diamonds, Weekly Diamond Pass & Twilight Pass',
    artworkUrl: BRAND_ASSETS.mobaArenaArt,
    accentStyle: 'violet',
    requiresServer: true,
    uidLabel: 'User ID',
    uidPlaceholder: 'Ex: 192847561',
    serverLabel: 'Zone ID (Server)',
    sortOrder: 5,
    isActive: true,
  },
  {
    id: 'blood-strike',
    slug: 'blood-strike',
    name: 'Blood Strike',
    currencyLabel: 'Gold',
    tagline: 'Blood Strike Gold, Strike Passes & Lucky Bag Week',
    artworkUrl: '',
    accentStyle: 'crimson-steel',
    requiresServer: true,
    uidLabel: 'Blood Strike User ID',
    uidPlaceholder: 'Ex: 749201843',
    serverLabel: 'Server / Region',
    sortOrder: 6,
    isActive: true,
  },
  {
    id: 'call-of-duty-mobile',
    slug: 'call-of-duty-mobile',
    name: 'Call of Duty Mobile',
    currencyLabel: 'CP',
    tagline: 'Official COD Points (CP) Fast Top-Up',
    artworkUrl: '',
    accentStyle: 'obsidian-gold',
    requiresServer: false,
    uidLabel: 'COD Mobile Player UID',
    uidPlaceholder: 'Ex: 6812947501829374',
    sortOrder: 7,
    isActive: true,
  },
];

// Exact 56 products & HTG prices from Master Development Specification — zero additions
export const OFFICIAL_PRODUCTS: Product[] = [
  // FREE FIRE — Diamonds (9)
  { id: 'ff_110_diamonds', gameId: 'free-fire', categoryId: 'cat_games', productType: 'digital', name: '110 Diamonds', priceHtg: 150, availabilityStatus: 'available', isFeatured: true, isActive: true, sortOrder: 1 },
  { id: 'ff_341_diamonds', gameId: 'free-fire', categoryId: 'cat_games', productType: 'digital', name: '341 Diamonds', priceHtg: 440, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 2 },
  { id: 'ff_572_diamonds', gameId: 'free-fire', categoryId: 'cat_games', productType: 'digital', name: '572 Diamonds', priceHtg: 730, availabilityStatus: 'available', isFeatured: true, isActive: true, sortOrder: 3 },
  { id: 'ff_1166_diamonds', gameId: 'free-fire', categoryId: 'cat_games', productType: 'digital', name: '1166 Diamonds', priceHtg: 1450, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 4 },
  { id: 'ff_2398_diamonds', gameId: 'free-fire', categoryId: 'cat_games', productType: 'digital', name: '2398 Diamonds', priceHtg: 2800, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 5 },
  { id: 'ff_6160_diamonds', gameId: 'free-fire', categoryId: 'cat_games', productType: 'digital', name: '6160 Diamonds', priceHtg: 6500, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 6 },
  { id: 'ff_weekly_membership', gameId: 'free-fire', categoryId: 'cat_games', productType: 'digital', name: 'Weekly Membership', priceHtg: 370, availabilityStatus: 'available', isFeatured: true, isActive: true, sortOrder: 7 },
  { id: 'ff_monthly_membership', gameId: 'free-fire', categoryId: 'cat_games', productType: 'digital', name: 'Monthly Membership', priceHtg: 1850, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 8 },
  { id: 'ff_booyah_pass', gameId: 'free-fire', categoryId: 'cat_games', productType: 'digital', name: 'Booyah Pass', priceHtg: 640, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 9 },

  // PUBG MOBILE — UC (6)
  { id: 'pubg_60_uc', gameId: 'pubg-mobile', categoryId: 'cat_games', productType: 'digital', name: '60 UC', priceHtg: 185, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 10 },
  { id: 'pubg_325_uc', gameId: 'pubg-mobile', categoryId: 'cat_games', productType: 'digital', name: '325 UC', priceHtg: 925, availabilityStatus: 'available', isFeatured: true, isActive: true, sortOrder: 11 },
  { id: 'pubg_660_uc', gameId: 'pubg-mobile', categoryId: 'cat_games', productType: 'digital', name: '660 UC', priceHtg: 1850, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 12 },
  { id: 'pubg_1800_uc', gameId: 'pubg-mobile', categoryId: 'cat_games', productType: 'digital', name: '1800 UC', priceHtg: 4615, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 13 },
  { id: 'pubg_3850_uc', gameId: 'pubg-mobile', categoryId: 'cat_games', productType: 'digital', name: '3850 UC', priceHtg: 9225, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 14 },
  { id: 'pubg_8100_uc', gameId: 'pubg-mobile', categoryId: 'cat_games', productType: 'digital', name: '8100 UC', priceHtg: 18450, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 15 },

  // DREAM LEAGUE SOCCER — Google Play Visa Cards (4)
  { id: 'dls_pack_promo_5', gameId: 'dream-league-soccer', categoryId: 'cat_games', productType: 'digital', name: 'Pack Promo $5', priceHtg: 1055, availabilityStatus: 'available', isFeatured: true, isActive: true, sortOrder: 16 },
  { id: 'dls_offre_speciale_5', gameId: 'dream-league-soccer', categoryId: 'cat_games', productType: 'digital', name: 'Offre Spéciale $5', priceHtg: 1055, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 17 },
  { id: 'dls_coupe_pieces_10', gameId: 'dream-league-soccer', categoryId: 'cat_games', productType: 'digital', name: 'Coupe de pièces $10', priceHtg: 2125, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 18 },
  { id: 'dls_coffre_gemmes_15', gameId: 'dream-league-soccer', categoryId: 'cat_games', productType: 'digital', name: 'Coffre de Gemmes $15', priceHtg: 3180, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 19 },

  // DELTA FORCE — Coins (15)
  { id: 'df_18_coins', gameId: 'delta-force', categoryId: 'cat_games', productType: 'digital', name: '18 Coins', priceHtg: 45, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 20 },
  { id: 'df_30_coins', gameId: 'delta-force', categoryId: 'cat_games', productType: 'digital', name: '30 Coins', priceHtg: 75, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 21 },
  { id: 'df_60_coins', gameId: 'delta-force', categoryId: 'cat_games', productType: 'digital', name: '60 Coins', priceHtg: 150, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 22 },
  { id: 'df_320_coins', gameId: 'delta-force', categoryId: 'cat_games', productType: 'digital', name: '320 Coins', priceHtg: 735, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 23 },
  { id: 'df_460_coins', gameId: 'delta-force', categoryId: 'cat_games', productType: 'digital', name: '460 Coins', priceHtg: 1065, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 24 },
  { id: 'df_750_coins', gameId: 'delta-force', categoryId: 'cat_games', productType: 'digital', name: '750 Coins', priceHtg: 1465, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 25 },
  { id: 'df_1480_coins', gameId: 'delta-force', categoryId: 'cat_games', productType: 'digital', name: '1480 Coins', priceHtg: 2930, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 26 },
  { id: 'df_1980_coins', gameId: 'delta-force', categoryId: 'cat_games', productType: 'digital', name: '1980 Coins', priceHtg: 3660, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 27 },
  { id: 'df_3950_coins', gameId: 'delta-force', categoryId: 'cat_games', productType: 'digital', name: '3950 Coins', priceHtg: 7320, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 28 },
  { id: 'df_8100_coins', gameId: 'delta-force', categoryId: 'cat_games', productType: 'digital', name: '8100 Coins', priceHtg: 14640, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 29 },
  { id: 'df_16200_coins', gameId: 'delta-force', categoryId: 'cat_games', productType: 'digital', name: '16200 Coins', priceHtg: 29270, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 30 },
  { id: 'df_24300_coins', gameId: 'delta-force', categoryId: 'cat_games', productType: 'digital', name: '24300 Coins', priceHtg: 43905, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 31 },
  { id: 'df_season_pass_warfare', gameId: 'delta-force', categoryId: 'cat_games', productType: 'digital', name: 'Season Pass Warfare', priceHtg: 795, availabilityStatus: 'available', isFeatured: true, isActive: true, sortOrder: 32 },
  { id: 'df_season_pass_operations', gameId: 'delta-force', categoryId: 'cat_games', productType: 'digital', name: 'Season Pass Operations', priceHtg: 795, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 33 },
  { id: 'df_season_pass_deluxe', gameId: 'delta-force', categoryId: 'cat_games', productType: 'digital', name: 'Season Pass Deluxe', priceHtg: 1100, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 34 },

  // MOBILE LEGENDS — Diamonds (6)
  { id: 'ml_85_diamonds', gameId: 'mobile-legends', categoryId: 'cat_games', productType: 'digital', name: '85 Diamonds', priceHtg: 275, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 35 },
  { id: 'ml_170_diamonds', gameId: 'mobile-legends', categoryId: 'cat_games', productType: 'digital', name: '170 Diamonds', priceHtg: 550, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 36 },
  { id: 'ml_240_diamonds', gameId: 'mobile-legends', categoryId: 'cat_games', productType: 'digital', name: '240 Diamonds', priceHtg: 775, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 37 },
  { id: 'ml_568_diamonds', gameId: 'mobile-legends', categoryId: 'cat_games', productType: 'digital', name: '568 Diamonds', priceHtg: 1795, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 38 },
  { id: 'ml_weekly_diamond_pass', gameId: 'mobile-legends', categoryId: 'cat_games', productType: 'digital', name: 'Weekly Diamond Pass', priceHtg: 345, availabilityStatus: 'available', isFeatured: true, isActive: true, sortOrder: 39 },
  { id: 'ml_twilight_pass', gameId: 'mobile-legends', categoryId: 'cat_games', productType: 'digital', name: 'Twilight Pass', priceHtg: 1785, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 40 },

  // BLOOD STRIKE — Gold (11)
  { id: 'bs_51_gold', gameId: 'blood-strike', categoryId: 'cat_games', productType: 'digital', name: '51 Gold', priceHtg: 80, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 41 },
  { id: 'bs_105_gold', gameId: 'blood-strike', categoryId: 'cat_games', productType: 'digital', name: '105 Gold', priceHtg: 160, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 42 },
  { id: 'bs_320_gold', gameId: 'blood-strike', categoryId: 'cat_games', productType: 'digital', name: '320 Gold', priceHtg: 480, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 43 },
  { id: 'bs_540_gold', gameId: 'blood-strike', categoryId: 'cat_games', productType: 'digital', name: '540 Gold', priceHtg: 800, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 44 },
  { id: 'bs_1100_gold', gameId: 'blood-strike', categoryId: 'cat_games', productType: 'digital', name: '1100 Gold', priceHtg: 1600, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 45 },
  { id: 'bs_2260_gold', gameId: 'blood-strike', categoryId: 'cat_games', productType: 'digital', name: '2260 Gold', priceHtg: 3200, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 46 },
  { id: 'bs_5800_gold', gameId: 'blood-strike', categoryId: 'cat_games', productType: 'digital', name: '5800 Gold', priceHtg: 8005, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 47 },
  { id: 'bs_strike_pass_elite', gameId: 'blood-strike', categoryId: 'cat_games', productType: 'digital', name: 'Strike Pass Elite', priceHtg: 640, availabilityStatus: 'available', isFeatured: true, isActive: true, sortOrder: 48 },
  { id: 'bs_strike_pass_premium', gameId: 'blood-strike', categoryId: 'cat_games', productType: 'digital', name: 'Strike Pass Premium', priceHtg: 1445, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 49 },
  { id: 'bs_lucky_bag_week', gameId: 'blood-strike', categoryId: 'cat_games', productType: 'digital', name: 'Lucky Bag Week', priceHtg: 160, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 50 },
  { id: 'bs_level_up_pass', gameId: 'blood-strike', categoryId: 'cat_games', productType: 'digital', name: 'Level Up Pass', priceHtg: 320, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 51 },

  // CALL OF DUTY MOBILE — CP (5)
  { id: 'codm_88_cp', gameId: 'call-of-duty-mobile', categoryId: 'cat_games', productType: 'digital', name: '88 CP', priceHtg: 200, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 52 },
  { id: 'codm_460_cp', gameId: 'call-of-duty-mobile', categoryId: 'cat_games', productType: 'digital', name: '460 CP', priceHtg: 1105, availabilityStatus: 'available', isFeatured: true, isActive: true, sortOrder: 53 },
  { id: 'codm_960_cp', gameId: 'call-of-duty-mobile', categoryId: 'cat_games', productType: 'digital', name: '960 CP', priceHtg: 2050, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 54 },
  { id: 'codm_2600_cp', gameId: 'call-of-duty-mobile', categoryId: 'cat_games', productType: 'digital', name: '2600 CP', priceHtg: 5520, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 55 },
  { id: 'codm_5400_cp', gameId: 'call-of-duty-mobile', categoryId: 'cat_games', productType: 'digital', name: '5400 CP', priceHtg: 11045, availabilityStatus: 'available', isFeatured: false, isActive: true, sortOrder: 56 },
];

export function formatHtg(amount: number): string {
  return `${Math.round(amount).toLocaleString('en-US')} HTG`;
}

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${OFFICIAL_BRAND.whatsappClean}?text=${encodeURIComponent(message)}`;
}
