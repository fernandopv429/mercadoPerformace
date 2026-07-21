export interface Category {
  id: number;
  nome: string;
  created_at?: string;
}

export interface Product {
  id: number;
  titulo: string;
  descricao: string;
  preco: number;
  estoque: number;
  categoria: string;
  imagem_url: string;
  created_at?: string;
}

export interface CartItem {
  id: string; // Mercado Pago API handles it as string
  titulo: string;
  preco: number;
  quantidade: number;
}

export interface CartState {
  sessao_id: string;
  produtos: CartItem[];
  quantidade_itens: number;
  total: number;
  vazio: boolean;
}
