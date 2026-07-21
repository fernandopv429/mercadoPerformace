import "dotenv/config";
import express from "express";
import path from "path";
import { Pool } from "pg";
import { createServer as createViteServer } from "vite";

// Setup database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://postgres:al7VNCiGRgNEH3QjpQMTiCWrBNKG69vTMhwhUeCz7rHHl7dg31YfOIzFoaiiEamY@85.31.63.37:5432/postgres'
});

async function initDB() {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS categories (
          id SERIAL PRIMARY KEY,
          nome VARCHAR(255) NOT NULL UNIQUE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS products (
          id SERIAL PRIMARY KEY,
          titulo VARCHAR(255) NOT NULL,
          descricao TEXT,
          preco NUMERIC(10, 2) NOT NULL,
          estoque INTEGER NOT NULL DEFAULT 0,
          categoria VARCHAR(100),
          imagem_url TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Seed default categories if table is empty
    const { rowCount } = await client.query("SELECT id FROM categories LIMIT 1");
    if (rowCount === 0) {
      await client.query(`
        INSERT INTO categories (nome) VALUES 
        ('Eletrônicos'),
        ('Roupas'),
        ('Acessórios'),
        ('Livros'),
        ('Casa'),
        ('Beleza')
        ON CONFLICT DO NOTHING;
      `);
      console.log("Default categories seeded.");
    }

    console.log("Database initialized.");
  } catch (err) {
    console.error("Failed to initialize database:", err);
  } finally {
    client.release();
  }
}

async function startServer() {
  await initDB();

  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // === MERCADO PAGO API PROXY ===
  const MP_API_BASE = "https://mercadopago.nexusdevhub.com/api";
  const getHeaders = () => ({
    'Content-Type': 'application/json',
    'X-API-Key': process.env.API_KEY || "SUA_CHAVE_SECRETA"
  });

  // === WEBHOOK HELPER ===
  async function fireWebhook(event: string, payload: any) {
    let webhookUrl = process.env.WEBHOOK_URL;
    
    // Fallback to fetch from Nexus API if no local URL is set
    if (!webhookUrl) {
      try {
        const fetchCall = globalThis.fetch || (await import('node-fetch')).default;
        const destRes = await fetchCall(`${MP_API_BASE}/pagamento/webhook-destino`, {
          headers: getHeaders()
        });
        if (destRes.ok) {
          const destData = await destRes.json();
          if (destData && destData.url) {
            webhookUrl = destData.url;
          }
        }
      } catch (err) {
        console.error("Could not fetch webhook dest:", err);
      }
    }

    if (!webhookUrl) return;

    try {
      const fetchCall = globalThis.fetch || (await import('node-fetch')).default;
      await fetchCall(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event, timestamp: new Date().toISOString(), payload })
      });
    } catch (err) {
      console.error(`Failed to fire webhook for event ${event}:`, err);
    }
  }

  // === CATEGORY CRUD ENDPOINTS ===
  app.get("/api/categories", async (req, res) => {
    try {
      const result = await pool.query("SELECT * FROM categories ORDER BY nome ASC");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch categories" });
    }
  });

  app.post("/api/categories", async (req, res) => {
    const { nome } = req.body;
    if (!nome) return res.status(400).json({ error: "Nome da categoria é obrigatório" });
    try {
      const result = await pool.query(
        "INSERT INTO categories (nome) VALUES ($1) RETURNING *",
        [nome]
      );
      res.status(201).json(result.rows[0]);
    } catch (err) {
      res.status(500).json({ error: "Failed to add category" });
    }
  });

  app.delete("/api/categories/:id", async (req, res) => {
    const { id } = req.params;
    try {
      await pool.query("DELETE FROM categories WHERE id = $1", [id]);
      res.status(204).send();
    } catch (err) {
      res.status(500).json({ error: "Failed to delete category" });
    }
  });

  // === PRODUCT CRUD ENDPOINTS (Connected to our PostgreSQL) ===
  app.get("/api/products", async (req, res) => {
    try {
      const result = await pool.query("SELECT * FROM products ORDER BY id ASC");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch products" });
    }
  });

  app.post("/api/products", async (req, res) => {
    const { titulo, descricao, preco, estoque, categoria, imagem_url } = req.body;
    try {
      const result = await pool.query(
        "INSERT INTO products (titulo, descricao, preco, estoque, categoria, imagem_url) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *",
        [titulo, descricao, preco, estoque, categoria, imagem_url]
      );
      
      const newProduct = result.rows[0];
      fireWebhook('admin.product_created', { product: newProduct });
      
      res.status(201).json(newProduct);
    } catch (err) {
      res.status(500).json({ error: "Failed to add product" });
    }
  });

  app.put("/api/products/:id", async (req, res) => {
    const { id } = req.params;
    const { titulo, descricao, preco, estoque, categoria, imagem_url } = req.body;
    try {
      const result = await pool.query(
        "UPDATE products SET titulo = $1, descricao = $2, preco = $3, estoque = $4, categoria = $5, imagem_url = $6 WHERE id = $7 RETURNING *",
        [titulo, descricao, preco, estoque, categoria, imagem_url, id]
      );
      
      const updatedProduct = result.rows[0];
      fireWebhook('admin.product_updated', { product: updatedProduct });
      
      res.json(updatedProduct);
    } catch (err) {
      res.status(500).json({ error: "Failed to update product" });
    }
  });

  app.delete("/api/products/:id", async (req, res) => {
    const { id } = req.params;
    try {
      await pool.query("DELETE FROM products WHERE id = $1", [id]);
      
      fireWebhook('admin.product_deleted', { productId: id });
      
      res.status(204).send();
    } catch (err) {
      res.status(500).json({ error: "Failed to delete product" });
    }
  });

  // === EXTERNAL API FOR CATALOG MANAGEMENT (REQUIRES API KEY) ===
  const requireApiKey = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const apiKey = req.headers['x-api-key'];
    if (!apiKey || apiKey !== process.env.ADMIN_API_KEY) {
      return res.status(401).json({ error: "Não autorizado. Forneça uma API Key válida no header X-API-Key." });
    }
    next();
  };

  app.get("/api/v1/categories", requireApiKey, async (req, res) => {
    try {
      const result = await pool.query("SELECT * FROM categories ORDER BY nome ASC");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch categories" });
    }
  });

  app.post("/api/v1/categories", requireApiKey, async (req, res) => {
    const { nome } = req.body;
    if (!nome) return res.status(400).json({ error: "Nome da categoria é obrigatório" });
    try {
      const result = await pool.query(
        "INSERT INTO categories (nome) VALUES ($1) RETURNING *",
        [nome]
      );
      res.status(201).json(result.rows[0]);
    } catch (err) {
      res.status(500).json({ error: "Failed to add category" });
    }
  });

  app.delete("/api/v1/categories/:id", requireApiKey, async (req, res) => {
    const { id } = req.params;
    try {
      await pool.query("DELETE FROM categories WHERE id = $1", [id]);
      res.status(200).json({ sucesso: true, mensagem: "Categoria deletada com sucesso" });
    } catch (err) {
      res.status(500).json({ error: "Failed to delete category" });
    }
  });

  app.get("/api/v1/products", requireApiKey, async (req, res) => {
    try {
      const result = await pool.query("SELECT * FROM products ORDER BY id ASC");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch products" });
    }
  });

  app.post("/api/v1/products", requireApiKey, async (req, res) => {
    const { titulo, descricao, preco, estoque, categoria, imagem_url } = req.body;
    try {
      const result = await pool.query(
        "INSERT INTO products (titulo, descricao, preco, estoque, categoria, imagem_url) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *",
        [titulo, descricao, preco, estoque, categoria, imagem_url]
      );
      
      const newProduct = result.rows[0];
      fireWebhook('admin.product_created', { product: newProduct });
      
      res.status(201).json(newProduct);
    } catch (err) {
      res.status(500).json({ error: "Failed to add product" });
    }
  });

  app.put("/api/v1/products/:id", requireApiKey, async (req, res) => {
    const { id } = req.params;
    const { titulo, descricao, preco, estoque, categoria, imagem_url } = req.body;
    try {
      const result = await pool.query(
        "UPDATE products SET titulo = $1, descricao = $2, preco = $3, estoque = $4, categoria = $5, imagem_url = $6 WHERE id = $7 RETURNING *",
        [titulo, descricao, preco, estoque, categoria, imagem_url, id]
      );
      
      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Product not found" });
      }
      
      const updatedProduct = result.rows[0];
      fireWebhook('admin.product_updated', { product: updatedProduct });
      
      res.json(updatedProduct);
    } catch (err) {
      res.status(500).json({ error: "Failed to update product" });
    }
  });

  app.delete("/api/v1/products/:id", requireApiKey, async (req, res) => {
    const { id } = req.params;
    try {
      const result = await pool.query("DELETE FROM products WHERE id = $1 RETURNING *", [id]);
      
      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Product not found" });
      }
      
      fireWebhook('admin.product_deleted', { productId: id });
      
      res.status(200).json({ sucesso: true, mensagem: "Produto deletado com sucesso" });
    } catch (err) {
      res.status(500).json({ error: "Failed to delete product" });
    }
  });

  // === MERCADO PAGO CART API PROXY ===

  app.all("/api/cart/*", async (req, res) => {
    const url = req.url.replace('/api/cart', '/carrinho');
    const targetUrl = MP_API_BASE + url;
    
    try {
      // Use dynamic import for node-fetch to avoid ESM issues or just global fetch
      const fetchCall = globalThis.fetch || (await import('node-fetch')).default;
      const response = await fetchCall(targetUrl, {
        method: req.method,
        headers: getHeaders(),
        body: req.method !== 'GET' && req.method !== 'HEAD' ? JSON.stringify(req.body) : undefined
      });
      const data = await response.json();
      
      if (response.ok && data.sucesso) {
        // We only proxy the cart API, no local webhooks for cart events
      }
      
      res.status(response.status).json(data);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Proxy to cart API failed" });
    }
  });

  app.all("/api/checkout/*", async (req, res) => {
    const url = req.url.replace('/api/checkout', '/pagamento');
    const targetUrl = MP_API_BASE + url;
    
    try {
      const fetchCall = globalThis.fetch || (await import('node-fetch')).default;
      
      let reqBody = req.body;
      if (req.method === 'POST') {
         // Fix proxy to use 'x-forwarded-proto' / 'x-forwarded-host' if behind a proxy
         const proto = req.headers['x-forwarded-proto'] || req.protocol;
         const host = req.headers['x-forwarded-host'] || req.get('host');
         const hostUrl = `${proto}://${host}`;
         reqBody = { ...req.body, notificacao_url: hostUrl + '/api/pagamento/webhook' };
      }

      const response = await fetchCall(targetUrl, {
        method: req.method,
        headers: getHeaders(),
        body: req.method !== 'GET' && req.method !== 'HEAD' ? JSON.stringify(reqBody) : undefined
      });
      const data = await response.json();
      
      if (response.ok && data.sucesso) {
        // We only proxy the checkout API, no local webhooks for checkout events
      }
      
      res.status(response.status).json(data);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Proxy to checkout API failed" });
    }
  });

  app.post("/api/pagamento/webhook", async (req, res) => {
    const payload = req.body;
    console.log("Webhook received:", payload);
    
    // Update when a payment is approved (clear the cart)
    if (payload.tipo === "pagamento.aprovado" || payload.status === "approved") {
       const sessionId = payload.referencia_externa;
       if (sessionId) {
           try {
               const fetchCall = globalThis.fetch || (await import('node-fetch')).default;
               await fetchCall(`${MP_API_BASE}/carrinho/${sessionId}/limpar`, {
                  method: 'DELETE',
                  headers: getHeaders()
               });
               console.log(`Cart cleared for session ${sessionId} after payment.`);
           } catch (err) {
               console.error("Failed to clear cart:", err);
           }
       }
    }
    
    // Forward the exact payload to the user's webhook destination
    let webhookUrl = process.env.WEBHOOK_URL;
    if (!webhookUrl) {
      try {
        const fetchCall = globalThis.fetch || (await import('node-fetch')).default;
        const destRes = await fetchCall(`${MP_API_BASE}/pagamento/webhook-destino`, { headers: getHeaders() });
        if (destRes.ok) {
           const destData = await destRes.json();
           if (destData && destData.url) webhookUrl = destData.url;
        }
      } catch (e) {}
    }
    
    if (webhookUrl) {
       try {
           const fetchCall = globalThis.fetch || (await import('node-fetch')).default;
           await fetchCall(webhookUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
           });
       } catch(e) {
           console.error("Failed to forward webhook to user URL", e);
       }
    }
    
    res.status(200).json({ recebido: true });
  });

  app.all("/api/webhook-destino*", async (req, res) => {
    const url = req.url.replace('/api/webhook-destino', '/pagamento/webhook-destino');
    const targetUrl = MP_API_BASE + url;
    
    try {
      const fetchCall = globalThis.fetch || (await import('node-fetch')).default;
      const response = await fetchCall(targetUrl, {
        method: req.method,
        headers: getHeaders(),
        body: req.method !== 'GET' && req.method !== 'HEAD' ? JSON.stringify(req.body) : undefined
      });
      const data = await response.json().catch(() => ({}));
      res.status(response.status).json(data);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Proxy to webhook-destino failed" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
