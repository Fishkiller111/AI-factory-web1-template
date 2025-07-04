<template>
  <div class="file-upload">
    <input
      ref="fileInput"
      type="file"
      multiple
      accept=".png,.jpg,.jpeg,.webp,.gif"
      @change="handleFileSelect"
      class="hidden"
    />
    
    <button
      @click="triggerFileSelect"
      :disabled="isUploading"
      class="p-2 text-gray-400 hover:text-primary-400 transition-colors duration-200 relative rounded-lg hover:bg-primary-500/10"
      :class="{ 'opacity-50 cursor-not-allowed': isUploading }"
      :title="getContent('upload_image_files', '上传图片文件 (PNG, JPG, JPEG, WebP, GIF)')"
    >
      <Icon 
        v-if="isUploading"
        icon="material-symbols:upload" 
        class="w-5 h-5 animate-pulse" 
      />
      <Icon 
        v-else
        icon="material-symbols:attach-file" 
        class="w-5 h-5" 
      />
    </button>
    
    <!-- Error messages -->
    <div v-if="errorMessage" class="absolute top-full left-0 mt-1 text-xs text-red-400 bg-red-500/10 px-2 py-1 rounded border border-red-500/20 whitespace-nowrap z-10">
      {{ errorMessage }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { Icon } from '@iconify/vue';
import { useContent } from '@/composables/useContent';

const fileInput = ref<HTMLInputElement>();
const isUploading = ref(false);
const errorMessage = ref('');

const emit = defineEmits<{
  filesSelected: [files: File[]];
}>();

const { getContent } = useContent();

// 文件大小限制 (10MB)
const MAX_FILE_SIZE = 10 * 1024 * 1024;
// 支持的文件类型
const SUPPORTED_TYPES = ['image/png', 'image/jpg', 'image/jpeg', 'image/webp', 'image/gif'];

const triggerFileSelect = () => {
  if (!isUploading.value) {
    fileInput.value?.click();
  }
};

const validateFile = (file: File): string | null => {
  if (!SUPPORTED_TYPES.includes(file.type)) {
    return getContent('unsupported_file_type', '不支持的文件类型: {fileName}。请选择 PNG, JPG, JPEG, WebP 或 GIF 格式的图片。')
      .replace('{fileName}', file.name);
  }
  
  if (file.size > MAX_FILE_SIZE) {
    return getContent('file_too_large', '文件过大: {fileName}。文件大小不能超过 10MB。')
      .replace('{fileName}', file.name);
  }
  
  return null;
};

const handleFileSelect = (event: Event) => {
  errorMessage.value = '';
  const target = event.target as HTMLInputElement;
  
  if (target.files) {
    const files = Array.from(target.files);
    const validFiles: File[] = [];
    
    for (const file of files) {
      const error = validateFile(file);
      if (error) {
        errorMessage.value = error;
        // 清空input，防止重复选择同一个无效文件
        target.value = '';
        return;
      }
      validFiles.push(file);
    }
    
    emit('filesSelected', validFiles);
    
    // 清空input，允许选择相同文件名的文件
    target.value = '';
  }
};

const clearFiles = () => {
  errorMessage.value = '';
};

defineExpose({ clearFiles, isUploading });
</script>