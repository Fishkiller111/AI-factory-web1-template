export interface ContentResponse {
  id: number;
  key: string;
  value: string;
  category: string;
  language: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ContentApiOptions {
  category?: string;
  language?: string;
}

export interface APIKeyResponse {
  id: number;
  website_id: number;
  website: {
    id: number;
    name: string;
    domain: string;
    description: string;
    status: string;
    is_active: boolean;
    created_at: string;
    updated_at: string;
  };
  name: string;
  provider: string;
  api_key: string;
  description: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface APIKeyListResponse {
  api_keys: APIKeyResponse[];
  total: number;
}

class ContentApi {
  private baseUrl: string;

  constructor() {
    this.baseUrl = import.meta.env.VITE_API_URL || 'http://45.192.107.37:5310';
  }

  async getAllContent(options: ContentApiOptions = {}): Promise<ContentResponse[]> {
    const url = new URL('/api/content/all', this.baseUrl);
    
    if (options.category) {
      url.searchParams.append('category', options.category);
    }
    
    if (options.language) {
      url.searchParams.append('language', options.language);
    }
    
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`获取文案失败: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  async getAPIKeys(): Promise<APIKeyListResponse> {
    const url = new URL('/api/api-keys', this.baseUrl);
    
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`获取API密钥失败: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }
}

export const contentApi = new ContentApi(); 