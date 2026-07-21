import { BrowserRouter as Router, Routes, Route, Link } from "react-router-dom";
import Store from "./pages/Store";
import Admin from "./pages/Admin";
import { Search, User } from "lucide-react";
import { useState, useEffect } from "react";
import { v4 as uuidv4 } from "uuid";
import Cart from "./components/Cart";

export default function App() {
  const [sessionId, setSessionId] = useState<string>("");

  useEffect(() => {
    // Generate or retrieve a session ID for the cart
    let currentSession = localStorage.getItem("cart_session_id");
    if (!currentSession) {
      currentSession = uuidv4();
      localStorage.setItem("cart_session_id", currentSession);
    }
    setSessionId(currentSession);
  }, []);

  if (!sessionId) return null;

  return (
    <Router>
      <div className="min-h-screen bg-[#111111] text-white flex flex-col font-sans">
        <header className="bg-black border-b border-gray-800 sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
            <Link to="/" className="flex flex-col items-start text-2xl font-black italic tracking-wider text-white">
              PERFORMANCE RUN
              <div className="h-1 w-full bg-yellow-500 mt-1"></div>
            </Link>
            
            <nav className="hidden md:flex items-center gap-8">
              <Link to="/" className="text-sm font-bold uppercase text-white hover:text-yellow-500 transition-colors border-b-2 border-yellow-500 pb-1">Home</Link>
              <Link to="/admin" className="text-sm font-bold uppercase text-gray-300 hover:text-white transition-colors">Admin</Link>
            </nav>

            <div className="flex items-center gap-6">
              <button className="text-white hover:text-yellow-500 transition-colors">
                <Search className="w-6 h-6" />
              </button>
              <button className="text-white hover:text-yellow-500 transition-colors">
                <User className="w-6 h-6" />
              </button>
              {/* The Cart component will render its own trigger icon in the header context now */}
              <Cart sessionId={sessionId} />
            </div>
          </div>
        </header>

        <main className="flex-1 w-full">
          <Routes>
            <Route path="/" element={<Store sessionId={sessionId} />} />
            <Route path="/admin" element={<Admin />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}
