import { Chat } from "./components/Chat.tsx";
import "./App.css";

export default function App() {
  return (
    <div className="layout">
      <main className="store">
        <h1>Your store</h1>
        <p className="muted">Tuesday: the product grid goes here.</p>
      </main>
      <Chat />
    </div>
  );
}
