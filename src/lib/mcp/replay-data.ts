import type {
  DietaryTag,
  MenuCategory,
  DietType,
} from "@/types/squadtreat";

export interface ReplayDish {
  name: string;
  diet: DietaryTag;
  priceInr: number;
}

export interface ReplayDineoutRestaurant {
  restaurantId: string;
  name: string;
  locality: string;
  cuisines: string[];
  rating: number;
  costForTwoInr: number;
  prebookDiscount: number;
  vibeTags: string[];
  signatureDishes: ReplayDish[];
  slots: string[];
}

export interface ReplayFoodMenuItem {
  menuItemId: string;
  variationId: string;
  groupId: string;
  name: string;
  category: MenuCategory;
  diet: DietType;
  priceInr: number;
  rating: number;
}

export interface ReplayFoodRestaurant {
  restaurantId: string;
  name: string;
  locality: string;
  rating: number;
  etaMinutes: number;
  items: ReplayFoodMenuItem[];
}

export interface ReplayAddress {
  addressId: string;
  label: string;
  line: string;
}

export interface ReplayCoupon {
  code: string;
  label: string;
  percentOff?: number;
  flatOffInr?: number;
  maxDiscountInr?: number;
  minOrderInr: number;
}

/**
 * Recorded Raipur snapshot vault. Shaped exactly like the structuredContent
 * payloads returned by the Swiggy Food + Dineout MCP servers, so swapping in
 * the live transport does not change any downstream code.
 */
export const REPLAY_ADDRESSES: ReplayAddress[] = [
  {
    addressId: "addr_nit_gate1",
    label: "NIT Raipur Gate 1",
    line: "GE Road, Samta Colony, Raipur",
  },
  {
    addressId: "addr_samta_pg",
    label: "Samta Colony PG Lane",
    line: "Near NIT Raipur, Raipur",
  },
  {
    addressId: "addr_kota_chowk",
    label: "Kota Chowk",
    line: "Kota, Raipur",
  },
];

export const REPLAY_DINEOUT_RESTAURANTS: ReplayDineoutRestaurant[] = [
  {
    restaurantId: "dineout_saffron_greens",
    name: "Saffron Greens",
    locality: "Civil Lines",
    cuisines: ["North Indian", "Mughlai"],
    rating: 4.5,
    costForTwoInr: 1200,
    prebookDiscount: 0.15,
    vibeTags: ["celebration", "family", "north-indian"],
    signatureDishes: [
      { name: "Paneer Tikka", diet: "VEG", priceInr: 320 },
      { name: "Murgh Malai Kebab", diet: "NON_VEG", priceInr: 420 },
      { name: "Dal Makhani", diet: "VEG", priceInr: 280 },
      { name: "Butter Chicken", diet: "NON_VEG", priceInr: 480 },
      { name: "Assorted Breads Basket", diet: "SHARED", priceInr: 180 },
      { name: "Gulab Jamun Platter", diet: "SHARED", priceInr: 160 },
    ],
    slots: ["19:30", "20:00", "20:30"],
  },
  {
    restaurantId: "dineout_tandoori_nights",
    name: "Tandoori Nights",
    locality: "Samta Colony",
    cuisines: ["North Indian", "Biryani"],
    rating: 4.3,
    costForTwoInr: 1000,
    prebookDiscount: 0.12,
    vibeTags: ["biryani", "group-seating", "north-indian"],
    signatureDishes: [
      { name: "Shahi Paneer", diet: "VEG", priceInr: 280 },
      { name: "Chicken Tikka", diet: "NON_VEG", priceInr: 380 },
      { name: "Veg Biryani", diet: "VEG", priceInr: 240 },
      { name: "Chicken Dum Biryani", diet: "NON_VEG", priceInr: 450 },
      { name: "Butter Naan Basket", diet: "SHARED", priceInr: 150 },
      { name: "Rasmalai", diet: "SHARED", priceInr: 140 },
    ],
    slots: ["19:30", "20:00", "20:30", "21:00"],
  },
  {
    restaurantId: "dineout_barbeque_nation",
    name: "Barbeque Nation",
    locality: "Telibandha",
    cuisines: ["Buffet", "BBQ", "North Indian"],
    rating: 4.6,
    costForTwoInr: 1600,
    prebookDiscount: 0.18,
    vibeTags: ["celebration", "big-group", "buffet"],
    signatureDishes: [
      { name: "Veg BBQ Platter", diet: "VEG", priceInr: 700 },
      { name: "Non-Veg BBQ Platter", diet: "NON_VEG", priceInr: 850 },
      { name: "Live Counter Desserts", diet: "SHARED", priceInr: 250 },
    ],
    slots: ["19:30", "20:30"],
  },
  {
    restaurantId: "dineout_hotel_babylon",
    name: "Hotel Babylon",
    locality: "GE Road",
    cuisines: ["Multi-cuisine", "North Indian"],
    rating: 4.2,
    costForTwoInr: 900,
    prebookDiscount: 0.1,
    vibeTags: ["family", "group-seating"],
    signatureDishes: [
      { name: "Paneer Butter Masala", diet: "VEG", priceInr: 260 },
      { name: "Butter Chicken", diet: "NON_VEG", priceInr: 340 },
      { name: "Veg Biryani", diet: "VEG", priceInr: 220 },
      { name: "Chicken Biryani", diet: "NON_VEG", priceInr: 310 },
      { name: "Tandoori Roti Basket", diet: "SHARED", priceInr: 120 },
      { name: "Gulab Jamun", diet: "SHARED", priceInr: 120 },
    ],
    slots: ["19:00", "20:00", "21:00"],
  },
  {
    restaurantId: "dineout_biryani_junction",
    name: "Biryani Junction",
    locality: "Devendra Nagar",
    cuisines: ["Biryani", "Hyderabadi"],
    rating: 4.4,
    costForTwoInr: 800,
    prebookDiscount: 0.08,
    vibeTags: ["biryani", "value", "late-night"],
    signatureDishes: [
      { name: "Veg Dum Biryani", diet: "VEG", priceInr: 220 },
      { name: "Chicken Dum Biryani", diet: "NON_VEG", priceInr: 290 },
      { name: "Mutton Biryani", diet: "NON_VEG", priceInr: 360 },
      { name: "Raita & Salan", diet: "SHARED", priceInr: 60 },
      { name: "Double Ka Meetha", diet: "SHARED", priceInr: 120 },
    ],
    slots: ["19:30", "20:00", "20:30", "21:00"],
  },
  {
    restaurantId: "dineout_spice_route",
    name: "Spice Route",
    locality: "Kota Chowk",
    cuisines: ["North Indian", "Chinese"],
    rating: 4.1,
    costForTwoInr: 700,
    prebookDiscount: 0.05,
    vibeTags: ["value", "student-friendly"],
    signatureDishes: [
      { name: "Paneer Chilli", diet: "VEG", priceInr: 230 },
      { name: "Chicken 65", diet: "NON_VEG", priceInr: 300 },
      { name: "Veg Fried Rice", diet: "VEG", priceInr: 190 },
      { name: "Chicken Fried Rice", diet: "NON_VEG", priceInr: 250 },
      { name: "Butter Naan", diet: "SHARED", priceInr: 90 },
      { name: "Rasmalai", diet: "SHARED", priceInr: 110 },
    ],
    slots: ["19:30", "20:00", "20:30"],
  },
  {
    restaurantId: "dineout_the_courtyard",
    name: "The Courtyard",
    locality: "Pandri",
    cuisines: ["Continental", "North Indian"],
    rating: 4.5,
    costForTwoInr: 1400,
    prebookDiscount: 0.15,
    vibeTags: ["celebration", "premium"],
    signatureDishes: [
      { name: "Penne Alfredo", diet: "VEG", priceInr: 380 },
      { name: "Grilled Chicken Steak", diet: "NON_VEG", priceInr: 520 },
      { name: "Garlic Bread", diet: "SHARED", priceInr: 160 },
      { name: "Chocolate Brownie", diet: "SHARED", priceInr: 180 },
    ],
    slots: ["20:00", "20:30"],
  },
];

export const REPLAY_FOOD_RESTAURANTS: ReplayFoodRestaurant[] = [
  {
    restaurantId: "food_biryani_bhavan",
    name: "Biryani Bhavan",
    locality: "Devendra Nagar",
    rating: 4.4,
    etaMinutes: 28,
    items: [
      {
        menuItemId: "bb_veg_biryani",
        variationId: "var_bb_veg_biryani",
        groupId: "grp_bb_biryani",
        name: "Veg Dum Biryani",
        category: "MAIN",
        diet: "VEG",
        priceInr: 219,
        rating: 4.3,
      },
      {
        menuItemId: "bb_chicken_biryani",
        variationId: "var_bb_chicken_biryani",
        groupId: "grp_bb_biryani",
        name: "Chicken Dum Biryani",
        category: "MAIN",
        diet: "NON_VEG",
        priceInr: 289,
        rating: 4.5,
      },
      {
        menuItemId: "bb_paneer_tikka",
        variationId: "var_bb_paneer_tikka",
        groupId: "grp_bb_starters",
        name: "Paneer Tikka",
        category: "STARTER",
        diet: "VEG",
        priceInr: 249,
        rating: 4.2,
      },
      {
        menuItemId: "bb_chicken_tikka",
        variationId: "var_bb_chicken_tikka",
        groupId: "grp_bb_starters",
        name: "Chicken Tikka",
        category: "STARTER",
        diet: "NON_VEG",
        priceInr: 279,
        rating: 4.3,
      },
      {
        menuItemId: "bb_butter_naan",
        variationId: "var_bb_butter_naan",
        groupId: "grp_bb_breads",
        name: "Butter Naan",
        category: "BREAD_SIDE",
        diet: "VEG",
        priceInr: 45,
        rating: 4.4,
      },
      {
        menuItemId: "bb_boondi_raita",
        variationId: "var_bb_boondi_raita",
        groupId: "grp_bb_sides",
        name: "Boondi Raita",
        category: "BREAD_SIDE",
        diet: "VEG",
        priceInr: 40,
        rating: 4.1,
      },
      {
        menuItemId: "bb_gulab_jamun",
        variationId: "var_bb_gulab_jamun",
        groupId: "grp_bb_desserts",
        name: "Gulab Jamun (2 pc)",
        category: "DESSERT",
        diet: "VEG",
        priceInr: 80,
        rating: 4.5,
      },
    ],
  },
  {
    restaurantId: "food_punjabi_dhaba",
    name: "Punjabi Dhaba",
    locality: "GE Road",
    rating: 4.2,
    etaMinutes: 32,
    items: [
      {
        menuItemId: "pd_dal_makhani",
        variationId: "var_pd_dal",
        groupId: "grp_pd_mains",
        name: "Dal Makhani",
        category: "MAIN",
        diet: "VEG",
        priceInr: 220,
        rating: 4.3,
      },
      {
        menuItemId: "pd_paneer_butter_masala",
        variationId: "var_pd_pbm",
        groupId: "grp_pd_mains",
        name: "Paneer Butter Masala",
        category: "MAIN",
        diet: "VEG",
        priceInr: 260,
        rating: 4.4,
      },
      {
        menuItemId: "pd_butter_chicken",
        variationId: "var_pd_bc",
        groupId: "grp_pd_mains",
        name: "Butter Chicken",
        category: "MAIN",
        diet: "NON_VEG",
        priceInr: 320,
        rating: 4.5,
      },
      {
        menuItemId: "pd_tandoori_chicken",
        variationId: "var_pd_tc",
        groupId: "grp_pd_mains",
        name: "Tandoori Chicken (Half)",
        category: "MAIN",
        diet: "NON_VEG",
        priceInr: 340,
        rating: 4.4,
      },
      {
        menuItemId: "pd_butter_naan",
        variationId: "var_pd_naan",
        groupId: "grp_pd_breads",
        name: "Butter Naan",
        category: "BREAD_SIDE",
        diet: "VEG",
        priceInr: 50,
        rating: 4.2,
      },
      {
        menuItemId: "pd_jeera_rice",
        variationId: "var_pd_rice",
        groupId: "grp_pd_breads",
        name: "Jeera Rice",
        category: "BREAD_SIDE",
        diet: "VEG",
        priceInr: 160,
        rating: 4.1,
      },
      {
        menuItemId: "pd_gulab_jamun",
        variationId: "var_pd_gj",
        groupId: "grp_pd_desserts",
        name: "Gulab Jamun (2 pc)",
        category: "DESSERT",
        diet: "VEG",
        priceInr: 70,
        rating: 4.3,
      },
    ],
  },
  {
    restaurantId: "food_campus_canteen",
    name: "Campus Canteen Express",
    locality: "Kota Chowk",
    rating: 4.1,
    etaMinutes: 22,
    items: [
      {
        menuItemId: "cc_veg_fried_rice",
        variationId: "var_cc_vfr",
        groupId: "grp_cc_mains",
        name: "Veg Fried Rice",
        category: "MAIN",
        diet: "VEG",
        priceInr: 149,
        rating: 4.1,
      },
      {
        menuItemId: "cc_paneer_chilli",
        variationId: "var_cc_pc",
        groupId: "grp_cc_mains",
        name: "Paneer Chilli",
        category: "MAIN",
        diet: "VEG",
        priceInr: 179,
        rating: 4.2,
      },
      {
        menuItemId: "cc_chicken_fried_rice",
        variationId: "var_cc_cfr",
        groupId: "grp_cc_mains",
        name: "Chicken Fried Rice",
        category: "MAIN",
        diet: "NON_VEG",
        priceInr: 189,
        rating: 4.2,
      },
      {
        menuItemId: "cc_chicken_65",
        variationId: "var_cc_c65",
        groupId: "grp_cc_mains",
        name: "Chicken 65",
        category: "MAIN",
        diet: "NON_VEG",
        priceInr: 199,
        rating: 4.3,
      },
      {
        menuItemId: "cc_veg_manchurian",
        variationId: "var_cc_vm",
        groupId: "grp_cc_starters",
        name: "Veg Manchurian",
        category: "STARTER",
        diet: "VEG",
        priceInr: 119,
        rating: 4.0,
      },
      {
        menuItemId: "cc_chicken_lollipop",
        variationId: "var_cc_cl",
        groupId: "grp_cc_starters",
        name: "Chicken Lollipop",
        category: "STARTER",
        diet: "NON_VEG",
        priceInr: 149,
        rating: 4.2,
      },
      {
        menuItemId: "cc_butter_naan",
        variationId: "var_cc_naan",
        groupId: "grp_cc_breads",
        name: "Butter Naan",
        category: "BREAD_SIDE",
        diet: "VEG",
        priceInr: 35,
        rating: 4.0,
      },
      {
        menuItemId: "cc_rasmalai",
        variationId: "var_cc_rasmalai",
        groupId: "grp_cc_desserts",
        name: "Rasmalai",
        category: "DESSERT",
        diet: "VEG",
        priceInr: 60,
        rating: 4.1,
      },
    ],
  },
  {
    restaurantId: "food_madras_cafe",
    name: "Madras Cafe",
    locality: "Civil Lines",
    rating: 4.3,
    etaMinutes: 30,
    items: [
      {
        menuItemId: "mc_veg_biryani",
        variationId: "var_mc_vb",
        groupId: "grp_mc_mains",
        name: "Veg Biryani",
        category: "MAIN",
        diet: "VEG",
        priceInr: 179,
        rating: 4.1,
      },
      {
        menuItemId: "mc_ghee_podi_dosa",
        variationId: "var_mc_gpd",
        groupId: "grp_mc_mains",
        name: "Ghee Podi Dosa",
        category: "MAIN",
        diet: "VEG",
        priceInr: 149,
        rating: 4.4,
      },
      {
        menuItemId: "mc_chicken_chettinad",
        variationId: "var_mc_cc",
        groupId: "grp_mc_mains",
        name: "Chicken Chettinad",
        category: "MAIN",
        diet: "NON_VEG",
        priceInr: 279,
        rating: 4.5,
      },
      {
        menuItemId: "mc_chicken_biryani",
        variationId: "var_mc_cb",
        groupId: "grp_mc_mains",
        name: "Chicken Biryani",
        category: "MAIN",
        diet: "NON_VEG",
        priceInr: 269,
        rating: 4.4,
      },
      {
        menuItemId: "mc_mini_idli",
        variationId: "var_mc_mi",
        groupId: "grp_mc_starters",
        name: "Mini Idli Sambar",
        category: "STARTER",
        diet: "VEG",
        priceInr: 129,
        rating: 4.3,
      },
      {
        menuItemId: "mc_chicken_65",
        variationId: "var_mc_c65",
        groupId: "grp_mc_starters",
        name: "Chicken 65",
        category: "STARTER",
        diet: "NON_VEG",
        priceInr: 229,
        rating: 4.4,
      },
      {
        menuItemId: "mc_curd_rice",
        variationId: "var_mc_cr",
        groupId: "grp_mc_sides",
        name: "Curd Rice",
        category: "BREAD_SIDE",
        diet: "VEG",
        priceInr: 119,
        rating: 4.2,
      },
      {
        menuItemId: "mc_payasam",
        variationId: "var_mc_payasam",
        groupId: "grp_mc_desserts",
        name: "Payasam",
        category: "DESSERT",
        diet: "VEG",
        priceInr: 79,
        rating: 4.3,
      },
    ],
  },
];

export const REPLAY_COUPONS: ReplayCoupon[] = [
  {
    code: "SQUAD20",
    label: "20% off up to ₹150",
    percentOff: 0.2,
    maxDiscountInr: 150,
    minOrderInr: 499,
  },
  {
    code: "NIT150",
    label: "Flat ₹150 off",
    flatOffInr: 150,
    minOrderInr: 799,
  },
  {
    code: "STUDENT25",
    label: "25% off up to ₹200",
    percentOff: 0.25,
    maxDiscountInr: 200,
    minOrderInr: 999,
  },
  {
    code: "HOSTEL99",
    label: "Flat ₹99 off",
    flatOffInr: 99,
    minOrderInr: 399,
  },
];
