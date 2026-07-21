import { useEffect, useState } from "react";
import { ShoppingCart, X, Plus, Minus, CreditCard, Loader2 } from "lucide-react";
import { CartState } from "../types";

export default function Cart({ sessionId }: { sessionId: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [cart, setCart] = useState<CartState | null>(null);
  const [loading, setLoading] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);

  useEffect(() => {
    fetchCart();
    // Custom event to trigger cart refresh from other components
    const handleCartUpdate = () => fetchCart();
    window.addEventListener("cartUpdated", handleCartUpdate);
    return () => window.removeEventListener("cartUpdated", handleCartUpdate);
  }, [sessionId]);

  async function fetchCart() {
    try {
      const res = await fetch(`/api/cart/${sessionId}`);
      if (res.ok) {
        const data = await res.json();
        setCart(data);
      }
    } catch (err) {
      console.error(err);
    }
  }

  async function updateQty(produtoId: string, quantidade: number) {
    if (quantidade <= 0) {
      await fetch(`/api/cart/${sessionId}/remover/${produtoId}`, { method: "DELETE" });
    } else {
      await fetch(`/api/cart/${sessionId}/atualizar-quantidade`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ produto_id: produtoId, quantidade }),
      });
    }
    fetchCart();
  }

  async function handleCheckout() {
    if (!cart || cart.produtos?.length === 0) return;
    
    const email = window.prompt("Por favor, informe seu e-mail para receber o comprovante de pagamento:", "cliente@email.com");
    if (!email) return;

    setCheckoutLoading(true);
    try {
      const res = await fetch(`/api/checkout/${sessionId}/gerar-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.sucesso && data.link_pagamento) {
          window.location.href = data.link_pagamento;
        } else {
          alert("Erro ao gerar link de pagamento.");
        }
      }
    } catch (err) {
      console.error(err);
      alert("Erro na requisição de pagamento.");
    } finally {
      setCheckoutLoading(false);
    }
  }

  const itemsCount = cart?.produtos?.reduce((acc, item) => acc + item.quantidade, 0) || 0;

  return (
    <>
      <button 
        onClick={() => setIsOpen(true)}
        className="relative text-white hover:text-yellow-500 transition-colors"
      >
        <ShoppingCart className="w-6 h-6" />
        {itemsCount > 0 && (
          <span className="absolute -top-2 -right-2 bg-yellow-500 text-black text-[10px] font-black w-5 h-5 flex items-center justify-center rounded-full border-2 border-black">
            {itemsCount}
          </span>
        )}
      </button>

      {/* Slide-over Cart */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={() => setIsOpen(false)} />
          
          <div className="relative w-full max-w-md bg-[#111] text-white shadow-2xl border-l border-gray-800 flex flex-col h-full animate-in slide-in-from-right duration-300">
            <div className="flex items-center justify-between p-4 border-b border-gray-800 bg-black">
              <h2 className="text-xl font-black italic tracking-wide flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-yellow-500" />
                SEU CARRINHO
              </h2>
              <button onClick={() => setIsOpen(false)} className="p-2 text-gray-400 hover:text-white rounded-full hover:bg-gray-800 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {!cart || !cart.produtos || cart.produtos.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-gray-500 space-y-4">
                  <ShoppingCart className="w-16 h-16 opacity-20" />
                  <p className="uppercase tracking-widest font-bold text-sm">Carrinho Vazio</p>
                </div>
              ) : (
                cart.produtos.map(item => (
                  <div key={item.id} className="flex gap-4 p-4 bg-[#1a1a1a] rounded-xl border border-gray-800">
                    <div className="flex-1">
                      <h3 className="font-bold uppercase text-gray-200">{item.titulo}</h3>
                      <p className="text-yellow-500 font-black mt-1">
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(item.preco)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end justify-between">
                      <div className="flex items-center gap-2 bg-[#222] rounded-lg border border-gray-700 p-1">
                        <button onClick={() => updateQty(item.id, item.quantidade - 1)} className="p-1 text-gray-400 hover:text-white">
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-6 text-center text-sm font-bold">{item.quantidade}</span>
                        <button onClick={() => updateQty(item.id, item.quantidade + 1)} className="p-1 text-gray-400 hover:text-white">
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart && cart.produtos && cart.produtos.length > 0 && (
              <div className="border-t border-gray-800 p-6 bg-black space-y-4">
                <div className="flex justify-between items-center text-lg font-bold">
                  <span className="uppercase text-gray-400">Total</span>
                  <span className="text-2xl text-yellow-500 font-black">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cart.total || 0)}</span>
                </div>
                
                <button 
                  onClick={handleCheckout}
                  disabled={checkoutLoading}
                  className="w-full bg-yellow-500 text-black py-4 rounded-md font-black italic uppercase text-lg hover:bg-yellow-400 transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {checkoutLoading ? (
                    <Loader2 className="w-6 h-6 animate-spin" />
                  ) : (
                    <>
                      <CreditCard className="w-6 h-6" />
                      FINALIZAR COMPRA
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
