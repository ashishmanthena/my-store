import { useState } from "react";
import type { Product } from "../lib/products.ts";
import { ProductCard } from "./ProductCard.tsx";

type Props = { products: Product[]; onOpen: (id: string) => void };

export function ProductGrid({ products, onOpen }: Props) {
  // "" means no filter. (Not "All": a product's own skin type could be called "All".)
  const [category, setCategory] = useState("");
  const [skinType, setSkinType] = useState("");

  // The filter options come from the catalogue itself, so a new category just appears.
  const categories = [...new Set(products.map((p) => p.category))];
  const skinTypes = [...new Set(products.flatMap((p) => p.skin_types))].sort();

  // Derived from state on every render: no need to store the filtered list separately.
  const shown = products.filter(
    (p) =>
      (category === "" || p.category === category) &&
      (skinType === "" || p.skin_types.includes(skinType)),
  );

  return (
    <section aria-label="Products">
      <div className="filters">
        <div className="chips" role="group" aria-label="Category">
          <button type="button" className="chip" aria-pressed={category === ""} onClick={() => setCategory("")}>
            All
          </button>
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              className="chip"
              aria-pressed={c === category}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <label className="skin">
          Good for{" "}
          <select value={skinType} onChange={(e) => setSkinType(e.target.value)}>
            <option value="">Any</option>
            {skinTypes.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>

      <p className="count label">
        {shown.length === products.length ? `${products.length} products` : `${shown.length} of ${products.length} products`}
      </p>

      {shown.length === 0 ? (
        <p className="muted">Nothing on the shelf matches both filters</p>
      ) : (
        <div className="grid">
          {shown.map((p) => (
            <ProductCard key={p.id} product={p} onOpen={onOpen} />
          ))}
        </div>
      )}
    </section>
  );
}
