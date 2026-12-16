import type { Product } from "../lib/products.ts";
import { formatPrice, stockLabel } from "../lib/products.ts";
import { Pack } from "./Pack.tsx";

type Props = { product: Product; onBack: () => void };

export function ProductDetail({ product, onBack }: Props) {
  const stock = stockLabel(product.stock);
  return (
    <article className="detail">
      <button type="button" className="back" onClick={onBack}>← All products</button>
      <div className="detail-body">
        <div className="shelf large">
          <Pack product={product} size="large" />
        </div>
        <div>
          <p className="brand">{product.brand} · {product.category}</p>
          <h2>{product.name}</h2>
          <div className="price-row">
            <span className="price">{formatPrice(product.price)}</span>
            <span className="label">{product.size}</span>
            {stock && <span className={product.stock === 0 ? "stock out" : "stock low"}>{stock}</span>}
          </div>
          <p>{product.description}</p>
          <dl className="facts">
            <div>
              <dt>Good for</dt>
              <dd>{product.skin_types.join(", ")}</dd>
            </div>
            <div>
              <dt>Key ingredients</dt>
              <dd>{product.key_ingredients.join(", ")}</dd>
            </div>
            <div>
              <dt>Fragrance</dt>
              <dd>{product.fragrance_free ? "Fragrance-free" : "Contains fragrance"}</dd>
            </div>
          </dl>
        </div>
      </div>
    </article>
  );
}
