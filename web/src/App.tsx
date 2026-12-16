import { useEffect, useState } from "react";
import { Chat } from "./components/Chat.tsx";
import { ProductDetail } from "./components/ProductDetail.tsx";
import { ProductGrid } from "./components/ProductGrid.tsx";
import { fetchProducts } from "./lib/products.ts";
import type { Product } from "./lib/products.ts";
import "./App.css";

const STORE_NAME = import.meta.env.VITE_STORE_NAME ?? "Your store";

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loadError, setLoadError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  // On a phone the chat is hidden until opened. On a wide screen it is always shown.
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    fetchProducts()
      .then(setProducts)
      .catch(() => setLoadError("Can't load products. Is the API running?"));
  }, []);

  const open = products.find((p) => p.id === openId);

  return (
    <div className={chatOpen ? "layout chat-open" : "layout"}>
      <main className="store">
        <header className="store-head">
          <h1>{STORE_NAME}</h1>
          <p>Skincare, haircare and sun care, with an assistant that only recommends what is on this shelf</p>
        </header>

        {loadError && <p className="error">{loadError}</p>}
        {open ? (
          <ProductDetail product={open} onBack={() => setOpenId(null)} />
        ) : (
          <ProductGrid products={products} onOpen={setOpenId} />
        )}
      </main>

      {/* Chat stays mounted, so the conversation survives opening and closing it. */}
      <Chat onClose={() => setChatOpen(false)} />

      <button type="button" className="launcher" onClick={() => setChatOpen(true)}>
        Ask the assistant
      </button>
    </div>
  );
}
