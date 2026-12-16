import { readFileSync } from "node:fs";

export type Product = {
  id: string;
  name: string;
  brand: string;
  category: string;
  skin_types: string[];
  price: number; // rupees
  size: string;
  form?: "tube" | "dropper" | "jar" | "pump" | "bottle" | "stick"; // how the pack is drawn
  stock: number;
  fragrance_free: boolean;
  key_ingredients: string[];
  description: string;
};

// Read once when the server starts. Restart the server after editing catalogue.json.
const file = new URL("../data/catalogue.json", import.meta.url);
export const PRODUCTS: Product[] = JSON.parse(readFileSync(file, "utf8"));

export function findProduct(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}
