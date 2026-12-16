import { API_URL } from "./streamChat.ts";

// The same shape as api-node/src/catalogue.ts. Keep the two in step.
export type Product = {
  id: string;
  name: string;
  brand: string;
  category: string;
  skin_types: string[];
  price: number;
  size: string;
  form?: "tube" | "dropper" | "jar" | "pump" | "bottle" | "stick"; // how the pack is drawn
  stock: number;
  fragrance_free: boolean;
  key_ingredients: string[];
  description: string;
};

export async function fetchProducts(): Promise<Product[]> {
  const res = await fetch(`${API_URL}/products`);
  if (!res.ok) throw new Error(`Products failed to load (${res.status}).`);
  const data: { products: Product[] } = await res.json();
  return data.products;
}

export const formatPrice = (rupees: number) => `₹${rupees.toLocaleString("en-IN")}`;

export function stockLabel(stock: number): string | null {
  if (stock === 0) return "Out of stock";
  if (stock < 10) return `Only ${stock} left`;
  return null;
}
