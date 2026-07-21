const fs = require('fs');

let content = fs.readFileSync('src/pages/Admin.tsx', 'utf8');

// Replace Product import to include Category
content = content.replace('import { Product } from "../types";', 'import { Product, Category } from "../types";');

// Add Tags icon to lucide imports
content = content.replace('LayoutDashboard, Settings', 'LayoutDashboard, Settings, Tags');

// Replace activeTab type
content = content.replace("useState<'products' | 'settings'>('products');", "useState<'products' | 'settings' | 'categories'>('products');");

// Add categories state
content = content.replace(
  "const [products, setProducts] = useState<Product[]>([]);",
  "const [products, setProducts] = useState<Product[]>([]);\n  const [categories, setCategories] = useState<Category[]>([]);"
);

// Update useEffect to fetch categories
content = content.replace(
  "fetchProducts();\n    fetchWebhook();",
  "fetchProducts();\n    fetchCategories();\n    fetchWebhook();"
);

// Add fetchCategories function
const fetchProductsFunc = `  async function fetchProducts() {
    setLoading(true);
    try {
      const res = await fetch("/api/products");
      if (res.ok) setProducts(await res.json());
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  }`;

const categoryFunctions = `  async function fetchCategories() {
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
      await fetch(\`/api/categories/\${id}\`, { method: "DELETE" });
      setCategories(categories.filter(c => c.id !== id));
    } catch (err) {
      console.error(err);
    }
  }`;

content = content.replace(fetchProductsFunc, fetchProductsFunc + '\n\n' + categoryFunctions);

// Add categories menu button
const settingsMenuButton = `<button
              onClick={() => setActiveTab('settings')}`;
const categoriesMenuButton = `<button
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
              onClick={() => setActiveTab('settings')}`;

content = content.replace(settingsMenuButton, categoriesMenuButton);

// Add categories section
const settingsSectionMatch = `{activeTab === 'settings' && (`;
const categoriesSection = `{activeTab === 'categories' && (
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

        {activeTab === 'settings' && (`;

content = content.replace(settingsSectionMatch, categoriesSection);

// Update ProductFormRow usage in Admin to pass categories
content = content.replace(/<ProductFormRow/g, "<ProductFormRow categories={categories}");

// Update ProductFormRow definition
const formRowOldParams = `function ProductFormRow({ formData, setFormData, onSave, onCancel }: { 
  formData: Partial<Product>, 
  setFormData: (v: any) => void, 
  onSave: () => void, 
  onCancel: () => void 
})`;

const formRowNewParams = `function ProductFormRow({ formData, setFormData, onSave, onCancel, categories = [] }: { 
  formData: Partial<Product>, 
  setFormData: (v: any) => void, 
  onSave: () => void, 
  onCancel: () => void,
  categories?: Category[]
})`;

content = content.replace(formRowOldParams, formRowNewParams);

// Replace category input with select or input if no categories
const categoryInputMatch = `<input 
          className="w-full px-3 py-2 border border-neutral-700 rounded-md shadow-sm focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500 text-sm bg-black text-white"
          placeholder="Categoria"
          value={formData.categoria || ''}
          onChange={e => setFormData({ ...formData, categoria: e.target.value })}
        />`;

const categorySelect = `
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
        )}`;

content = content.replace(categoryInputMatch, categorySelect);

fs.writeFileSync('src/pages/Admin.tsx', content);
