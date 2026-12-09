// Real Wikimedia Commons photograph catalog for Raipur venues and dishes (zero cartoon SVGs)

export interface CatalogPhoto {
  name: string;
  url: string;
}

export const VENUE_PHOTOS: CatalogPhoto[] = [
  {
    name: "Subway",
    url: "https://upload.wikimedia.org/wikipedia/commons/9/9d/Counter_and_customers%2C_new-style_Subway_restaurant.jpg",
  },
  {
    name: "Pizza Hut",
    url: "https://upload.wikimedia.org/wikipedia/commons/2/22/Pizza_Hut%2C_India.jpg",
  },
  {
    name: "Madrasi Restaurant",
    url: "https://upload.wikimedia.org/wikipedia/commons/b/ba/Interior_of_a_cafe_in_Abu_Dhabi.jpg",
  },
  {
    name: "Pind Balluchi Restaurant & Bar",
    url: "https://upload.wikimedia.org/wikipedia/commons/3/3b/Interior_of_a_restaurant_%28Unsplash%29.jpg",
  },
  {
    name: "Raasta Raipur",
    url: "https://upload.wikimedia.org/wikipedia/commons/3/38/Cafe_Interior_with_Coffee.jpg",
  },
  {
    name: "Tao Asian Kitchen",
    url: "https://upload.wikimedia.org/wikipedia/commons/e/ef/Dining_room_and_stage.jpg",
  },
  {
    name: "Babylon Inn",
    url: "https://upload.wikimedia.org/wikipedia/commons/7/76/Buffet_line_in_a_restaurant%2C_Colombia.jpg",
  },
  {
    name: "Freddie's Diner",
    url: "https://commons.wikimedia.org/wiki/Special:FilePath/Empire_Diner_Interior_(50538852931).jpg?width=640",
  },
  {
    name: "Barbeque Nation",
    url: "https://upload.wikimedia.org/wikipedia/commons/7/76/Buffet_line_in_a_restaurant%2C_Colombia.jpg",
  },
  {
    name: "Pizza Dining",
    url: "https://upload.wikimedia.org/wikipedia/commons/9/94/Pizza_Hut_restaurant_in_Foz_%282%29.jpg",
  },
  {
    name: "Pizza Storefront",
    url: "https://upload.wikimedia.org/wikipedia/commons/8/81/Pizza_Hut_restaurant_in_Foz_%281%29.jpg",
  },
  {
    name: "Subway Storefront",
    url: "https://upload.wikimedia.org/wikipedia/commons/0/05/Subway_restaurant_st.petersburg.jpg",
  },
];

export const DISH_PHOTOS: CatalogPhoto[] = [
  {
    name: "Hyderabadi Chicken Dum Biryani",
    url: "https://upload.wikimedia.org/wikipedia/commons/7/7c/Hyderabadi_Chicken_Biryani.jpg",
  },
  {
    name: "Subz Veg Dum Biryani",
    url: "https://upload.wikimedia.org/wikipedia/commons/d/d1/Hyderabadi_Biryani.jpg",
  },
  {
    name: "Chicken Biryani",
    url: "https://upload.wikimedia.org/wikipedia/commons/f/fe/Chicken_Biryani.jpg",
  },
  {
    name: "Biryani Home",
    url: "https://upload.wikimedia.org/wikipedia/commons/3/35/Biryani_Home.jpg",
  },
  {
    name: "Butter Chicken",
    url: "https://upload.wikimedia.org/wikipedia/commons/2/23/Indian_Butter_Chicken.jpg",
  },
  {
    name: "Chicken Makhani",
    url: "https://upload.wikimedia.org/wikipedia/commons/3/3c/Chicken_makhani.jpg",
  },
  {
    name: "Paneer Tikka Masala",
    url: "https://upload.wikimedia.org/wikipedia/commons/3/36/Panir_Paneer_Indian_cheese_fresh.jpg",
  },
  {
    name: "Palak Paneer",
    url: "https://upload.wikimedia.org/wikipedia/commons/8/8d/Palak_Paneer_%28Cottage_cheese_in_spinach_gravy%29.jpg",
  },
  {
    name: "Dal Makhani",
    url: "https://upload.wikimedia.org/wikipedia/commons/f/f8/Dal_Makhani.jpg",
  },
  {
    name: "Garlic Butter Naan",
    url: "https://upload.wikimedia.org/wikipedia/commons/0/0d/Garlic_Naan.JPG",
  },
  {
    name: "Veg North Indian Thali",
    url: "https://upload.wikimedia.org/wikipedia/commons/3/38/A_Tipical_Veg_North_Indian_Thali.jpg",
  },
  {
    name: "Pizza Dosa",
    url: "https://upload.wikimedia.org/wikipedia/commons/5/54/Pizza_Dosa_India.jpg",
  },
  {
    name: "Masala Dosa",
    url: "https://upload.wikimedia.org/wikipedia/commons/a/a4/Dosai_Chutney_Hotel_Saravana_Bhavan.jpg",
  },
  {
    name: "Masala Dosa Stand",
    url: "https://upload.wikimedia.org/wikipedia/commons/1/1f/MasalaDosaStand.JPG",
  },
  {
    name: "Chole Bhature",
    url: "https://upload.wikimedia.org/wikipedia/commons/9/9f/Chola_bhatura.jpg",
  },
  {
    name: "Gulab Jamun",
    url: "https://upload.wikimedia.org/wikipedia/commons/5/5a/Gulab_Jamun_Mithai_Sweets_of_India.jpg",
  },
  {
    name: "Samosa Chutney",
    url: "https://upload.wikimedia.org/wikipedia/commons/c/cb/Samosachutney.jpg",
  },
  {
    name: "Samosa Usal",
    url: "https://upload.wikimedia.org/wikipedia/commons/6/64/Samosa_Usal.jpg",
  },
];

function hashName(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickFromPool(pool: CatalogPhoto[], query: string, used?: Set<string>): string {
  const q = query.trim().toLowerCase();
  const tokens = q.split(/[^a-z0-9]+/).filter((t) => t.length >= 3);

  const exact = pool.find((p) => {
    const pn = p.name.toLowerCase();
    return (pn === q || pn.includes(q) || q.includes(pn)) && (!used || !used.has(p.url));
  });
  if (exact) {
    used?.add(exact.url);
    return exact.url;
  }

  let bestScore = 0;
  let bestItem: CatalogPhoto | null = null;
  for (const p of pool) {
    if (used?.has(p.url)) continue;
    const pn = p.name.toLowerCase();
    let score = 0;
    for (const t of tokens) {
      if (pn.includes(t)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestItem = p;
    }
  }
  if (bestItem && bestScore > 0) {
    used?.add(bestItem.url);
    return bestItem.url;
  }

  const start = hashName(q || "default") % pool.length;
  for (let i = 0; i < pool.length; i++) {
    const candidate = pool[(start + i) % pool.length];
    if (!used || !used.has(candidate.url)) {
      used?.add(candidate.url);
      return candidate.url;
    }
  }
  return pool[start].url;
}

export function pickVenuePhoto(name: string, used?: Set<string>): string {
  return pickFromPool(VENUE_PHOTOS, name, used);
}

export function pickDishPhoto(name: string, used?: Set<string>): string {
  return pickFromPool(DISH_PHOTOS, name, used);
}
