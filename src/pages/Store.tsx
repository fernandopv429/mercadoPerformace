import { useState, useEffect } from "react";
import { Product } from "../types";
import { ShoppingBag, Loader2, Search, ShoppingCart } from "lucide-react";

export default function Store({ sessionId }: { sessionId: string }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [addingId, setAddingId] = useState<number | null>(null);

  useEffect(() => {
    fetchProducts();
  }, []);

  async function fetchProducts() {
    setLoading(true);
    try {
      const res = await fetch("/api/products");
      if (res.ok) setProducts(await res.json());
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  }

  async function addToCart(product: Product) {
    setAddingId(product.id);
    try {
      await fetch(`/api/cart/${sessionId}/adicionar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: product.id.toString(),
          titulo: product.titulo,
          preco: product.preco,
          quantidade: 1
        })
      });
      window.dispatchEvent(new Event("cartUpdated"));
    } catch (err) {
      console.error(err);
    }
    setAddingId(null);
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-[50vh]">
        <Loader2 className="w-8 h-8 animate-spin text-yellow-500" />
      </div>
    );
  }

  return (
    <div className="w-full pb-24">
      {/* Product Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12">
        {products.length === 0 ? (
          <div className="text-center py-24 bg-[#1a1a1a] rounded-xl border border-gray-800">
            <Search className="w-12 h-12 text-gray-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-white">Nenhum produto encontrado</h3>
            <p className="text-gray-500">Volte mais tarde ou adicione produtos na área administrativa.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {products.map(product => (
              <div key={product.id} className="bg-[#1a1a1a] rounded-lg overflow-hidden flex flex-col group border border-gray-800">
                <div className="aspect-[4/3] bg-[#222] relative p-4 flex items-center justify-center">
                  {product.imagem_url ? (
                    <img src={product.imagem_url} alt={product.titulo} className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-500" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-700">
                      <ShoppingBag className="w-16 h-16" />
                    </div>
                  )}
                  {product.estoque === 0 && (
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] flex items-center justify-center">
                      <span className="bg-red-600 text-white px-4 py-2 rounded-sm font-black text-sm tracking-widest uppercase">
                        ESGOTADO
                      </span>
                    </div>
                  )}
                </div>
                
                <div className="p-5 flex flex-col flex-1 items-center text-center">
                  <h3 className="font-bold text-gray-300 uppercase tracking-wide text-sm mb-2">{product.titulo}</h3>
                  <span className="text-2xl font-black text-yellow-500 mt-auto mb-4">
                    {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(product.preco)}
                  </span>
                </div>
                
                <button 
                  onClick={() => addToCart(product)}
                  disabled={product.estoque === 0 || addingId === product.id}
                  className="w-full bg-yellow-500 text-black py-4 font-black uppercase text-sm tracking-wider hover:bg-yellow-400 transition-colors disabled:opacity-50 disabled:bg-gray-700 disabled:text-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {addingId === product.id ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <ShoppingCart className="w-5 h-5" />
                      COMPRAR
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
