<template>
  <div class="chat-input-container">
    <div class="flex items-end space-x-2 md:space-x-3">      
      <!-- Message Input -->
      <div class="flex-1 relative">
        <textarea
          v-model="inputMessage"
          @keydown="handleKeyDown"
          @input="adjustTextareaHeight"
          ref="textareaRef"
          :disabled="isLoading"
          :placeholder="showModelSelector ? getContent('enter_question', 'Enter your question...') : getContent('type_message', 'Type your message...')"
          :class="[
            'chat-input resize-none max-h-32 overflow-y-auto scrollbar-hide pr-20 md:pr-24',
            showModelSelector ? 'welcome-input pb-12 md:pb-12' : ''
          ]"
          rows="1"
        />
        
        <!-- Model Selector (positioned at bottom left) -->
        <div v-if="showModelSelector" class="absolute bottom-2 left-2 md:left-3">
          <div class="relative">
            <button
              @click="isModelSelectorOpen = !isModelSelectorOpen"
              class="flex items-center space-x-1 md:space-x-2 px-2 md:px-3 py-1.5 text-xs md:text-sm text-gray-400 hover:text-gray-300 transition-colors rounded-md hover:bg-dark-700/50 touch-manipulation"
            >
              <Icon icon="material-symbols:tune" class="w-3 h-3 md:w-4 md:h-4" />
              <span class="hidden sm:inline">{{ getCurrentModelName() }}</span>
              <span class="sm:hidden">{{ getCurrentModelName().split(' ')[0] }}</span>
              <Icon 
                icon="material-symbols:keyboard-arrow-down" 
                class="w-3 h-3 md:w-4 md:h-4 transition-transform"
                :class="{ 'rotate-180': isModelSelectorOpen }"
              />
            </button>
            
            <!-- Dropdown Menu -->
            <div
              v-if="isModelSelectorOpen"
              class="absolute bottom-full left-0 mb-2 w-56 md:w-64 bg-dark-800 rounded-lg border border-dark-700/50 shadow-lg z-10 max-h-60 overflow-y-auto"
            >
              <div
                v-for="model in availableModels"
                :key="model.id"
                class="flex items-center space-x-2 md:space-x-3 px-3 md:px-4 py-2 md:py-3 hover:bg-dark-700/50 cursor-pointer transition-colors touch-manipulation"
                :class="{ 'bg-dark-700/30': selectedModel === model.id }"
                @click="handleModelSelect(model.id)"
              >
                <Icon :icon="model.icon" class="w-4 h-4 md:w-5 md:h-5 text-primary-400 flex-shrink-0" />
                <div class="flex-1 min-w-0">
                  <div class="font-medium text-white text-xs md:text-sm">{{ model.name }}</div>
                  <div class="text-xs text-gray-400 truncate">{{ model.description }}</div>
                </div>
                <div
                  v-if="selectedModel === model.id"
                  class="w-2 h-2 bg-primary-500 rounded-full flex-shrink-0"
                ></div>
              </div>
            </div>
          </div>
        </div>
        
        <!-- File Upload & Send Button Container -->
        <div class="absolute right-2 bottom-2 flex items-center space-x-1">
          <!-- File Upload -->
          <div class="relative">
            <FileUpload 
              ref="fileUploadRef"
              @files-selected="handleFilesSelected"
              class="flex-shrink-0"
            />
            <!-- File count indicator -->
            <div 
              v-if="selectedFiles.length > 0"
              class="absolute -top-1 -right-1 w-5 h-5 bg-primary-500 text-white text-xs rounded-full flex items-center justify-center font-medium"
            >
              {{ selectedFiles.length }}
            </div>
          </div>
          
          <!-- Send Button -->
          <button
            @click="handleSend"
            :disabled="isLoading || (!inputMessage.trim() && selectedFiles.length === 0)"
            class="p-2 rounded-lg transition-all duration-200 touch-manipulation min-w-[44px] min-h-[44px] flex items-center justify-center"
            :class="[
              isLoading || (!inputMessage.trim() && selectedFiles.length === 0)
                ? 'text-gray-500 cursor-not-allowed'
                : 'text-primary-400 hover:text-primary-300 hover:bg-primary-500/10'
            ]"
          >
            <Icon 
              v-if="isLoading"
              icon="material-symbols:more-horiz"
              class="w-5 h-5 animate-pulse"
            />
            <Icon 
              v-else
              icon="material-symbols:send"
              class="w-5 h-5"
            />
          </button>
        </div>
      </div>
    </div>
    
    <!-- File Preview -->
    <div v-if="selectedFiles.length > 0" class="mt-2 md:mt-3">
      <div class="flex flex-wrap gap-2">
        <div
          v-for="(file, index) in selectedFiles"
          :key="index"
          class="flex items-center space-x-2 px-3 py-2 bg-dark-800/50 rounded-lg border border-dark-700/50 text-sm max-w-full min-w-0 hover:bg-dark-700/50 transition-colors"
        >
          <Icon icon="material-symbols:image" class="w-4 h-4 text-primary-400 flex-shrink-0" />
          <div class="flex-1 min-w-0">
            <div class="text-sm text-gray-300 truncate">{{ file.name }}</div>
            <div class="text-xs text-gray-500">{{ formatFileSize(file.size) }}</div>
          </div>
          <button
            @click="removeFile(index)"
            class="text-gray-400 hover:text-red-400 transition-colors p-1 touch-manipulation flex-shrink-0 rounded hover:bg-red-500/10"
          >
            <Icon icon="material-symbols:close" class="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick, onMounted, onUnmounted } from 'vue';
import { Icon } from '@iconify/vue';
import FileUpload from './FileUpload.vue';
import type { AIModel } from '@/types/chat';
import { useContent } from '@/composables/useContent';

const props = defineProps<{
  isLoading: boolean;
  showModelSelector?: boolean;
  selectedModel?: string;
  availableModels?: AIModel[];
}>();

const emit = defineEmits<{
  sendMessage: [content: string, files?: File[]];
  modelSelect: [modelId: string];
}>();

const { getContent } = useContent();

const inputMessage = ref('');
const selectedFiles = ref<File[]>([]);
const textareaRef = ref<HTMLTextAreaElement>();
const fileUploadRef = ref();
const isModelSelectorOpen = ref(false);

const handleFilesSelected = (files: File[]) => {
  // 追加新文件到现有列表
  selectedFiles.value = [...selectedFiles.value, ...files];
  // 清空之前的错误
  if (fileUploadRef.value) {
    fileUploadRef.value.errorMessage = '';
  }
};

const removeFile = (index: number) => {
  selectedFiles.value.splice(index, 1);
};

const adjustTextareaHeight = () => {
  nextTick(() => {
    if (textareaRef.value) {
      textareaRef.value.style.height = 'auto';
      textareaRef.value.style.height = textareaRef.value.scrollHeight + 'px';
    }
  });
};

const handleKeyDown = (event: KeyboardEvent) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    handleSend();
  }
};

const handleSend = () => {
  if (inputMessage.value.trim() || selectedFiles.value.length > 0) {
    emit('sendMessage', inputMessage.value, selectedFiles.value.length > 0 ? selectedFiles.value : undefined);
    inputMessage.value = '';
    selectedFiles.value = [];
    fileUploadRef.value?.clearFiles();
    
    // Reset textarea height
    nextTick(() => {
      if (textareaRef.value) {
        textareaRef.value.style.height = 'auto';
      }
    });
  }
};

const handleModelSelect = (modelId: string) => {
  emit('modelSelect', modelId);
  isModelSelectorOpen.value = false;
};

const getCurrentModelName = () => {
  if (!props.availableModels || !props.selectedModel) return 'GPT-4';
  const model = props.availableModels.find(m => m.id === props.selectedModel);
  return model?.name || 'GPT-4';
};

const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

// Close dropdown when clicking outside
const handleClickOutside = (event: Event) => {
  const target = event.target as HTMLElement;
  if (!target.closest('.chat-input-container')) {
    isModelSelectorOpen.value = false;
  }
};

onMounted(() => {
  document.addEventListener('click', handleClickOutside);
});

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside);
});
</script>

<style scoped>
.chat-input-container {
  @apply w-full;
}
</style>