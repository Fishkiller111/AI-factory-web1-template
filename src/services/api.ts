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
}

export const contentApi = new ContentApi(); 