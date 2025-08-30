<template>
  <div class="app min-h-screen bg-dark-gradient">
  
    <!-- Main Layout -->
    <div class="flex h-screen relative">
      <!-- Sidebar for conversations -->
      <div 
        :class="[
          'sidebar bg-dark-900/50 backdrop-blur-md border-r border-dark-700/50 transition-all duration-300 z-40',
          'fixed md:relative h-full',
          isSidebarOpen ? 'w-80 translate-x-0' : 'w-80 -translate-x-full md:w-0 md:translate-x-0 overflow-hidden'
        ]"
      >
        <ConversationList
          v-if="isSidebarOpen"
          :conversations="conversations"
          :current-conversation-id="currentConversationId"
          :is-loading-conversations="isLoadingConversations"
          @create-new="handleCreateNew"
          @switch-conversation="switchConversation"
          @delete-conversation="deleteConversation"
          @refresh-history="handleRefreshHistory"
        />
      </div>

      <!-- Backdrop for mobile -->
      <div 
        v-if="isSidebarOpen" 
        class="fixed inset-0 bg-black/50 z-30 md:hidden"
        @click="toggleSidebar"
      ></div>

      <!-- Main Chat Area -->
      <div class="flex-1 flex flex-col min-w-0">
        <!-- Header -->
        <header class="flex items-center justify-between p-3 md:p-4 border-b border-dark-700/50 bg-dark-900/30 backdrop-blur-sm">
          <div class="flex items-center space-x-2 md:space-x-4 min-w-0">
            <button
              @click="toggleSidebar"
              class="p-2 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-dark-700/50 touch-none"
            >
              <Icon icon="material-symbols:menu" class="w-5 h-5 md:w-6 md:h-6" />
            </button>
            
            <div v-if="currentConversation" class="flex items-center space-x-2 min-w-0">
              <Icon icon="majesticons:chat-2-line" class="w-4 h-4 md:w-5 md:h-5 text-primary-400 flex-shrink-0" />
              <h1 class="text-sm md:text-lg font-semibold text-white truncate">{{ currentConversation.title }}</h1>
            </div>
            <div v-else class="flex items-center space-x-2 min-w-0">
              <Icon icon="majesticons:chat-2-line" class="w-4 h-4 md:w-5 md:h-5 text-primary-400 flex-shrink-0" />
              <h1 class="text-sm md:text-lg font-semibold text-white truncate">{{ getContent('app_title', 'AI Chat Assistant') }}</h1>
            </div>
          </div>
        </header>

        <!-- Model Selector Modal -->
        <div 
          v-if="showModelSelector"
          class="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          @click="showModelSelector = false"
        >
          <div 
            class="bg-dark-800 rounded-2xl p-4 md:p-6 w-full max-w-sm md:max-w-2xl mx-auto border border-dark-700/50 max-h-[80vh] overflow-y-auto"
            @click.stop
          >
            <ModelSelector
              :available-models="availableModels"
              :selected-model="selectedModel"
              @select="handleModelSelect"
            />
            
            <div class="flex justify-end mt-4 md:mt-6">
              <button
                @click="showModelSelector = false"
                class="btn-primary w-full md:w-auto"
              >
                {{ getContent('confirm_button', 'Confirm') }}
              </button>
            </div>
          </div>
        </div>

        <!-- Chat Content -->
        <div class="flex-1 flex flex-col overflow-hidden">
          <!-- Welcome Screen or Messages -->
          <div v-if="!currentConversation || currentConversation.messages.length === 0" class="flex-1 flex flex-col items-center justify-center p-4 md:p-8">
            <div class="text-center w-full max-w-4xl">
              <!-- Main Title -->
              <h1 class="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-8 md:mb-12 px-4">
                {{ getContent('welcome_title', 'Your AI best friend') }}
              </h1>
              
              <!-- Chat Input Area -->
              <div class="w-full max-w-4xl mx-auto px-4">
                <div class="relative">
                  <ChatInput
                    :is-loading="isLoading"
                    :show-model-selector="true"
                    :selected-model="selectedModel"
                    :available-models="availableModels"
                    @send-message="sendMessage"
                    @model-select="handleModelSelect"
                  />
                </div>
              </div>
            </div>
          </div>

          <!-- Message List -->
          <MessageList
            v-else
            :messages="currentConversation.messages"
          />
        </div>

        <!-- Chat Input (only shown in conversation mode) -->
        <div v-if="currentConversation && currentConversation.messages.length > 0" class="border-t border-dark-700/50 bg-dark-900/30 backdrop-blur-sm p-3 md:p-4">
          <ChatInput
            :is-loading="isLoading"
            :show-model-selector="false"
            @send-message="sendMessage"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { Icon } from '@iconify/vue';
import { useChat } from '@/composables/useChat';
import { useContent } from '@/composables/useContent';
import MessageList from '@/components/MessageList.vue';
import ChatInput from '@/components/ChatInput.vue';
import ModelSelector from '@/components/ModelSelector.vue';
import ConversationList from '@/components/ConversationList.vue';


const {
  conversations,
  currentConversation,
  currentConversationId,
  isLoading,
  isLoadingConversations,
  availableModels,
  createNewConversation,
  switchConversation,
  deleteConversation,
  sendMessage: sendChatMessage,
  loadConversations,
  refreshHistory,
  debugCurrentConversation,
  forceRerender,
  cleanup,
} = useChat();

const {
  loadAllContent,
  getContent,
  loadAPIKeys
} = useContent();

// 开发环境下将调试函数暴露到全局
if (import.meta.env.DEV) {
  (window as any).debugChat = debugCurrentConversation;
  (window as any).forceRerender = forceRerender;
}

const isSidebarOpen = ref(false);
const showModelSelector = ref(false);
const selectedModel = ref('dify-chat');



const toggleSidebar = () => {
  isSidebarOpen.value = !isSidebarOpen.value;
};

const handleCreateNew = () => {
  createNewConversation(selectedModel.value);
  isSidebarOpen.value = false;
};

const handleModelSelect = (modelId: string) => {
  selectedModel.value = modelId;
  if (currentConversation.value && currentConversation.value.messages.length === 0) {
    currentConversation.value.model = modelId;
  }
};

const sendMessage = (content: string, files?: File[]) => {
  sendChatMessage(content, files, selectedModel.value);
};

// 应用启动时自动加载历史记录和文案数据
onMounted(async () => {
  try {
    console.log('🔄 自动加载历史记录、文案数据和API密钥...');
    // 并行加载历史记录、文案数据和API密钥
    await Promise.all([
      loadConversations(20), // 加载最近20条记录
      loadAllContent(), // 加载文案数据
      loadAPIKeys() // 加载API密钥
    ]);
    console.log('✅ 历史记录、文案数据和API密钥加载完成');
  } catch (error) {
    console.error('❌ 加载数据失败:', error);
  }
});

const handleRefreshHistory = async () => {
  try {
    console.log('🔄 手动刷新历史记录...');
    await refreshHistory();
    console.log('✅ 历史记录刷新完成');
  } catch (error) {
    console.error('❌ 刷新历史记录失败:', error);
  }
};

// 组件卸载时清理资源
onUnmounted(() => {
  cleanup();
});

</script>