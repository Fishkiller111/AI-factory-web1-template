import { ref, computed } from 'vue';
import { contentApi, type ContentResponse } from '@/services/api';

const contentList = ref<ContentResponse[]>([]);
const isLoading = ref(false);
const error = ref<string | null>(null);

export function useContent() {
  // 创建文案映射对象，便于快速查找
  const contentMap = computed(() => {
    const map: Record<string, ContentResponse> = {};
    contentList.value.forEach(item => {
      map[item.key] = item;
    });
    return map;
  });

  // 获取所有文案
  const loadAllContent = async (language: string = 'zh-CN') => {
    isLoading.value = true;
    error.value = null;

    try {
      const response = await contentApi.getAllContent({ language });
      contentList.value = response;
    } catch (err) {
      error.value = err instanceof Error ? err.message : '获取文案失败';
      console.error('获取文案失败:', err);
    } finally {
      isLoading.value = false;
    }
  };

  // 根据key获取文案值，如果没有找到则返回fallback
  const getContent = (key: string, fallback?: string): string => {
    const content = contentMap.value[key];
    return content?.value || fallback || key;
  };

  // 根据分类获取文案
  const getContentByCategory = (category: string) => {
    return contentList.value.filter(item => item.category === category);
  };

  // 检查是否有特定的文案
  const hasContent = (key: string): boolean => {
    return !!contentMap.value[key];
  };

  return {
    contentList,
    contentMap,
    isLoading,
    error,
    loadAllContent,
    getContent,
    getContentByCategory,
    hasContent
  };
} 