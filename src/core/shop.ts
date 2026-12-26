export interface ShopItem {
  id: "removeAds" | "starter" | "pouch" | "chest" | "vault";
  title: string;
  priceLabel: string;
  detail: string;
  coins?: number;
}

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: "removeAds",
    title: "Remove Ads",
    priceLabel: "TEST $2.99",
    detail: "Simulated purchase. Hides shop ads banners. Rewarded test ads stay optional.",
  },
  {
    id: "starter",
    title: "Starter Pack",
    priceLabel: "TEST $3.99",
    detail: "800 coins, +2 Slingshot, +1 Income. One-time simulated pack.",
  },
  {
    id: "pouch",
    title: "Coin Pouch",
    priceLabel: "TEST $0.99",
    detail: "500 coins",
    coins: 500,
  },
  {
    id: "chest",
    title: "Coin Chest",
    priceLabel: "TEST $2.99",
    detail: "2,000 coins",
    coins: 2000,
  },
  {
    id: "vault",
    title: "Coin Vault",
    priceLabel: "TEST $4.99",
    detail: "6,000 coins",
    coins: 6000,
  },
];
