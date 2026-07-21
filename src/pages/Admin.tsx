import { useState, useEffect } from "react";
import { Product, Category } from "../types";
import { Plus, Trash2, Edit2, Loader2, Save, X, Webhook, Check, Package, LayoutDashboard, Settings, Tags } from "lucide-react";
import { cn } from "../lib/utils";

export default function Admin() {
  const [activeTab, setActiveTab] = useState<'products' | 'settings' | 'categories'>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [formData, setFormData] = useState<Partial<Product>>({});
  
  // Webhook settings state
  const [webhookUrl, setWebhookUrl] = useState<string>("");
  const [webhookLoading, setWebhookLoading] = useState(false);
  const [webhookSaved, setWebhookSaved] = useState(false);

  useEffect(() => {
    fetchProducts();
    fetchCategories();
    fetchWebhook();
  }, []);

  async function fetchWebhook() {
    try {
      const res = await fetch("/api/webhook-destino");
      if (res.ok) {
        const data = await res.json();
        if (data.url) setWebhookUrl(data.url);
      }
    } catch (err) {
      console.error("Failed to fetch webhook", err);
    }
  }

  async function saveWebhook() {
    setWebhookLoading(true);
    setWebhookSaved(false);
    try {
      if (!webhookUrl) {
        await fetch("/api/webhook-destino", { method: "DELETE" });
      } else {
        await fetch("/api/webhook-destino", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: webhookUrl })
        });
      }
      setWebhookSaved(true);
      setTimeout(() => setWebhookSaved(false), 3000);
    } catch (err) {
      console.error("Failed to save webhook", err);
      alert("Erro ao salvar webhook");
    } finally {
      setWebhookLoading(false);
    }
  }

  async function testWebhook() {
    try {
      const res = await fetch("/api/webhook-destino/testar", { method: "POST" });
      if (res.ok) {
        alert("Evento de teste enviado com sucesso!");
      } else {
        alert("Falha ao enviar evento de teste.");
      }
    } catch (err) {
      alert("Erro ao testar webhook.");
    }
  }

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

  async function fetchCategories() {
    try {
      const res = await fetch("/api/categories");
      if (res.ok) setCategories(await res.json());
    } catch (err) {
      console.error(err);
    }
  }

  async function handleAddCategory(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const nome = formData.get('nome');
    if (!nome) return;
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome }),
      });
      if (res.ok) {
        setCategories([...categories, await res.json()]);
        (e.target as HTMLFormElement).reset();
      }
    } catch (err) {
      console.error(err);
    }
  }

  async function handleDeleteCategory(id: number) {
    if (!confirm("Tem certeza que deseja remover esta categoria?")) return;
    try {
      await fetch(`/api/categories/${id}`, { method: "DELETE" });
      setCategories(categories.filter(c => c.id !== id));
    } catch (err) {
      console.error(err);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Tem certeza que deseja remover este produto?")) return;
    try {
      await fetch(`/api/products/${id}`, { method: "DELETE" });
      setProducts(products.filter(p => p.id !== id));
    } catch (err) {
      console.error(err);
    }
  }

  async function handleSave() {
    try {
      if (editingId) {
        const res = await fetch(`/api/products/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        });
        if (res.ok) {
          const updated = await res.json();
          setProducts(products.map(p => (p.id === editingId ? updated : p)));
        }
      } else {
        const res = await fetch(`/api/products`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        });
        if (res.ok) {
          const added = await res.json();
          setProducts([...products, added]);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setEditingId(null);
      setIsAdding(false);
      setFormData({});
    }
  }

  function startEdit(p: Product) {
    setEditingId(p.id);
    setIsAdding(false);
    setFormData(p);
  }

  function startAdd() {
    setEditingId(null);
    setIsAdding(true);
    setFormData({ titulo: "", descricao: "", preco: 0, estoque: 0, categoria: "", imagem_url: "" });
  }

  function cancelEdit() {
    setEditingId(null);
    setIsAdding(false);
    setFormData({});
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="flex flex-col md:flex-row gap-6 min-h-[calc(100vh-8rem)]">
      {/* Sidebar */}
      <aside className="w-full md:w-64 shrink-0">
        <div className="bg-neutral-900 rounded-xl shadow-sm border border-neutral-800 overflow-hidden flex flex-col p-4">
          <h2 className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-4 px-3">Painel de Controle</h2>
          <nav className="space-y-1">
            <button
              onClick={() => setActiveTab('products')}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                activeTab === 'products' ? "bg-yellow-500/10 text-yellow-500" : "text-neutral-400 hover:bg-neutral-800 hover:text-white"
              )}
            >
              <Package className="w-5 h-5" />
              Produtos
            </button>
            <button
              onClick={() => setActiveTab('categories')}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                activeTab === 'categories' ? "bg-yellow-500/10 text-yellow-500" : "text-neutral-400 hover:bg-neutral-800 hover:text-white"
              )}
            >
              <Tags className="w-5 h-5" />
              Categorias
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                activeTab === 'settings' ? "bg-yellow-500/10 text-yellow-500" : "text-neutral-400 hover:bg-neutral-800 hover:text-white"
              )}
            >
              <Settings className="w-5 h-5" />
              Configurações
            </button>
          </nav>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1">
        {activeTab === 'categories' && (
          <section className="space-y-6">
            <div className="flex items-center justify-between bg-neutral-900 p-4 rounded-xl shadow-sm border border-neutral-800">
              <div>
                <h1 className="text-xl font-bold tracking-tight text-white">Categorias</h1>
                <p className="text-sm text-neutral-400">Gerencie as categorias de produtos.</p>
              </div>
            </div>

            <div className="bg-neutral-900 p-6 rounded-xl shadow-sm border border-neutral-800 space-y-4">
              <form onSubmit={handleAddCategory} className="flex gap-2">
                <input 
                  name="nome"
                  className="flex-1 px-3 py-2 border border-neutral-700 rounded-md shadow-sm focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500 text-sm bg-black text-white"
                  placeholder="Nova categoria..."
                />
                <button type="submit" className="bg-yellow-500 text-black px-4 py-2 rounded-lg hover:bg-yellow-400 font-medium">Adicionar</button>
              </form>

              <div className="space-y-2 mt-4">
                {categories.map(cat => (
                  <div key={cat.id} className="flex items-center justify-between p-3 bg-neutral-800/50 rounded-lg border border-neutral-700">
                    <span className="text-white">{cat.nome}</span>
                    <button onClick={() => handleDeleteCategory(cat.id)} className="p-2 text-neutral-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {categories.length === 0 && (
                  <p className="text-neutral-500 text-center py-4">Nenhuma categoria cadastrada.</p>
                )}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'settings' && (
          <section className="bg-neutral-900 rounded-xl shadow-sm border border-neutral-800 p-6">
            <div className="flex items-center gap-2 mb-4">
              <Webhook className="w-5 h-5 text-yellow-500" />
              <h2 className="text-xl font-bold text-white">Configuração de Webhooks</h2>
            </div>
            <p className="text-sm text-neutral-400 mb-6">
              Cadastre uma URL para receber eventos em tempo real do sistema (produtos) e do Mercado Pago (pagamentos).
            </p>
            <div className="max-w-xl space-y-4">
              <div>
                <label className="block text-sm font-medium text-neutral-300 mb-1">Webhook URL</label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input 
                    type="url"
                    placeholder="https://seu-sistema.com/webhook"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    className="flex-1 px-4 py-2 border border-neutral-700 bg-black text-white rounded-lg shadow-sm focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500 sm:text-sm"
                  />
                  <button 
                    onClick={saveWebhook}
                    disabled={webhookLoading}
                    className="flex items-center justify-center gap-2 bg-yellow-500 text-black px-6 py-2 rounded-lg hover:bg-yellow-400 transition-colors shadow-sm font-medium disabled:opacity-50"
                  >
                    {webhookLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : (webhookSaved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />)}
                    {webhookSaved ? 'Salvo' : 'Salvar'}
                  </button>
                </div>
              </div>
              <div className="pt-4 border-t border-neutral-800">
                <button 
                  onClick={testWebhook}
                  className="flex items-center justify-center gap-2 bg-neutral-800 text-neutral-300 px-4 py-2 rounded-lg hover:bg-neutral-700 transition-colors font-medium border border-neutral-700"
                >
                  <Webhook className="w-4 h-4" />
                  Testar Evento
                </button>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'products' && (
          <section className="space-y-6">
            <div className="flex items-center justify-between bg-neutral-900 p-4 rounded-xl shadow-sm border border-neutral-800">
              <div>
                <h1 className="text-xl font-bold tracking-tight text-white">Catálogo de Produtos</h1>
                <p className="text-sm text-neutral-400">Gerencie os itens disponíveis na loja.</p>
              </div>
              <button
                onClick={startAdd}
                className="flex items-center gap-2 bg-yellow-500 text-black px-4 py-2 rounded-lg hover:bg-yellow-400 transition-colors shadow-sm font-medium text-sm"
              >
                <Plus className="w-4 h-4" />
                Adicionar
              </button>
            </div>

            <div className="bg-neutral-900 rounded-xl shadow-sm border border-neutral-800 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm whitespace-nowrap">
                  <thead className="bg-neutral-800/50 border-b border-neutral-800 text-neutral-400">
                    <tr>
                      <th className="px-6 py-4 font-semibold">Título</th>
                      <th className="px-6 py-4 font-semibold">Categoria</th>
                      <th className="px-6 py-4 font-semibold">Preço</th>
                      <th className="px-6 py-4 font-semibold">Estoque</th>
                      <th className="px-6 py-4 font-semibold text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800">
                    {isAdding && (
                      <ProductFormRow categories={categories} 
                        formData={formData} 
                        setFormData={setFormData} 
                        onSave={handleSave} 
                        onCancel={cancelEdit} 
                      />
                    )}
                    {products.map(product => (
                      editingId === product.id ? (
                        <ProductFormRow categories={categories} 
                          key={product.id}
                          formData={formData} 
                          setFormData={setFormData} 
                          onSave={handleSave} 
                          onCancel={cancelEdit} 
                        />
                      ) : (
                        <tr key={product.id} className="hover:bg-neutral-800/50 transition-colors">
                          <td className="px-6 py-4 font-medium text-white">{product.titulo}</td>
                          <td className="px-6 py-4 text-neutral-400">{product.categoria}</td>
                          <td className="px-6 py-4 text-white">
                            {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(product.preco)}
                          </td>
                          <td className="px-6 py-4">
                            <span className={cn(
                              "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium",
                              product.estoque > 0 ? "bg-green-500/10 text-green-400" : "bg-red-500/10 text-red-400"
                            )}>
                              {product.estoque > 0 ? `${product.estoque} unid.` : 'Esgotado'}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right space-x-2">
                            <button onClick={() => startEdit(product)} className="p-2 text-neutral-500 hover:text-yellow-500 hover:bg-yellow-500/10 rounded-lg transition-colors">
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleDelete(product.id)} className="p-2 text-neutral-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      )
                    ))}
                    {products.length === 0 && !isAdding && (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-neutral-500">
                          <Package className="w-12 h-12 text-neutral-700 mx-auto mb-3" />
                          <p>Nenhum produto cadastrado no momento.</p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function ProductFormRow({ formData, setFormData, onSave, onCancel, categories = [] }: { 
  formData: Partial<Product>, 
  setFormData: (v: any) => void, 
  onSave: () => void, 
  onCancel: () => void,
  categories?: Category[]
}) {
  return (
    <tr className="bg-neutral-800/50">
      <td className="px-6 py-3">
        <input 
          autoFocus
          className="w-full px-3 py-2 border border-neutral-700 rounded-md shadow-sm focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500 text-sm bg-black text-white"
          placeholder="Título do produto"
          value={formData.titulo || ''}
          onChange={e => setFormData({ ...formData, titulo: e.target.value })}
        />
      </td>
      <td className="px-6 py-3">
        
        {categories && categories.length > 0 ? (
          <select
            className="w-full px-3 py-2 border border-neutral-700 rounded-md shadow-sm focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500 text-sm bg-black text-white"
            value={formData.categoria || ''}
            onChange={e => setFormData({ ...formData, categoria: e.target.value })}
          >
            <option value="">Selecione...</option>
            {categories.map(c => (
              <option key={c.id} value={c.nome}>{c.nome}</option>
            ))}
          </select>
        ) : (
          <input 
            className="w-full px-3 py-2 border border-neutral-700 rounded-md shadow-sm focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500 text-sm bg-black text-white"
            placeholder="Categoria"
            value={formData.categoria || ''}
            onChange={e => setFormData({ ...formData, categoria: e.target.value })}
          />
        )}
      </td>
      <td className="px-6 py-3">
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 text-sm">R$</span>
          <input 
            type="number"
            step="0.01"
            className="w-full pl-8 pr-3 py-2 border border-neutral-700 rounded-md shadow-sm focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500 text-sm bg-black text-white"
            placeholder="0.00"
            value={formData.preco || ''}
            onChange={e => setFormData({ ...formData, preco: parseFloat(e.target.value) || 0 })}
          />
        </div>
      </td>
      <td className="px-6 py-3">
        <input 
          type="number"
          className="w-24 px-3 py-2 border border-neutral-700 rounded-md shadow-sm focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500 text-sm bg-black text-white"
          placeholder="Qtd."
          value={formData.estoque || ''}
          onChange={e => setFormData({ ...formData, estoque: parseInt(e.target.value) || 0 })}
        />
      </td>
      <td className="px-6 py-3 text-right">
        <div className="flex justify-end gap-2">
          <button onClick={onCancel} className="inline-flex items-center justify-center p-2 rounded-lg bg-neutral-800 border border-neutral-700 text-neutral-300 hover:bg-neutral-700 transition-colors shadow-sm">
            <X className="w-4 h-4" />
          </button>
          <button onClick={onSave} className="inline-flex items-center justify-center p-2 rounded-lg bg-yellow-500 text-black hover:bg-yellow-400 transition-colors shadow-sm">
            <Save className="w-4 h-4" />
          </button>
        </div>
      </td>
    </tr>
  );
}
