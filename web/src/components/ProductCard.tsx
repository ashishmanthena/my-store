import type { Product } from "../lib/products.ts";
import { formatPrice, stockLabel } from "../lib/products.ts";
import { Pack } from "./Pack.tsx";

type Props = { product: Product; onOpen: (id: string) => void };

export function ProductCard({ product, onOpen }: Props) {
  const stock = stockLabel(product.stock);
  return (
    <button type="button" className="card" onClick={() => onOpen(product.id)}>
      <div className="shelf">
        <Pack product={product} />
      </div>
      <span className="brand">{product.brand}</span>
      <span className="name">{product.name}</span>
      <span className="label">{product.key_ingredients.join(" · ")}</span>
      <span className="price-row">
        <span className="price">{formatPrice(product.price)}</span>
        <span className="label">{product.size}</span>
        {stock && <span className={product.stock === 0 ? "stock out" : "stock low"}>{stock}</span>}
      </span>
    </button>
  );
}
