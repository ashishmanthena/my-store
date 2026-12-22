// Fills the database with the catalogue and 10 made-up orders. Run it with: npm run seed
// Safe to run again: a row whose id is already there is left as it is.
import { readFileSync } from "node:fs";
import pg from "pg";
import { PRODUCTS } from "./catalogue.ts";

type Order = { id: string; customer_email: string; product_id: string; status: string; created_at: string };
const ORDERS: Order[] = JSON.parse(readFileSync(new URL("../data/orders.json", import.meta.url), "utf8"));

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is missing. Copy the line from .env.example into .env.");
  process.exit(1);
}
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

try {
  await db.query("begin"); // all of it is saved, or none of it
  let products = 0;
  let orders = 0;

  // The values travel separately from the SQL ($1, $2...), so a value can never act as a command.
  for (const p of PRODUCTS) {
    const result = await db.query(
      `insert into products
         (id, name, brand, category, skin_types, price, size, form, stock, fragrance_free, key_ingredients, description)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       on conflict (id) do nothing`,
      [p.id, p.name, p.brand, p.category, p.skin_types, p.price, p.size, p.form ?? null, p.stock,
        p.fragrance_free, p.key_ingredients, p.description],
    );
    products += result.rowCount ?? 0;
  }

  // Orders come second, because each one points at a product.
  for (const o of ORDERS) {
    const result = await db.query(
      `insert into orders (id, customer_email, product_id, status, created_at)
       values ($1, $2, $3, $4, $5)
       on conflict (id) do nothing`,
      [o.id, o.customer_email, o.product_id, o.status, o.created_at],
    );
    orders += result.rowCount ?? 0;
  }

  await db.query("commit");
  console.log(`Added ${products} products and ${orders} orders.`);
} catch (err) {
  await db.query("rollback");
  throw err;
} finally {
  await db.end();
}
