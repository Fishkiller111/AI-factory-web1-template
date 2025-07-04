<template>
  <div class="conversation-list h-full flex flex-col">
    <!-- Header -->
    <div class="flex items-center justify-between p-3 md:p-4 border-b border-dark-700/50">
      <h2 class="text-base md:text-lg font-semibold text-white">{{ getContent('chat_history', 'Chat History') }}</h2>
      <div class="flex items-center space-x-2">
        <button
          @click="$emit('refreshHistory')"
          :disabled="props.isLoadingConversations"
          :class="[
            'p-2 rounded-lg transition-all duration-200 touch-manipulation min-w-[44px] min-h-[44px] flex items-center justify-center',
            props.isLoadingConversations 
              ? 'text-gray-500 cursor-not-allowed' 
              : 'text-gray-400 hover:text-green-400 hover:bg-dark-700/50'
          ]"
          :title="getContent('refresh_history', 'Refresh History')"
        >
          <Icon 
            icon="material-symbols:refresh" 
            :class="[
              'w-4 h-4 md:w-5 md:h-5',
              props.isLoadingConversations ? 'animate-spin' : ''
            ]" 
          />
        </button>
        <button
          @click="$emit('createNew')"
          class="p-2 text-gray-400 hover:text-primary-400 hover:bg-dark-700/50 rounded-lg transition-all duration-200 touch-manipulation min-w-[44px] min-h-[44px] flex items-center justify-center"
          :title="getContent('new_chat', 'New Chat')"
        >
          <Icon icon="material-symbols:add" class="w-4 h-4 md:w-5 md:h-5" />
        </button>
      </div>
    </div>
    
    <!-- Conversation List -->
    <div class="flex-1 overflow-y-auto scrollbar-hide p-2 space-y-1 md:space-y-2">
      <div
        v-for="conversation in conversations"
        :key="conversation.id"
        :class="[
          'sidebar-item relative group',
          currentConversationId === conversation.id ? 'bg-tech-gradient' : 'hover:bg-dark-700/50'
        ]"
        @click="$emit('switchConversation', conversation.id)"
      >
        <div class="flex items-start space-x-2 md:space-x-3">
          <div class="flex-shrink-0 mt-1">
            <Icon 
              :icon="getModelIcon(conversation.model)" 
              class="w-3 h-3 md:w-4 md:h-4 text-primary-400" 
            />
          </div>
          
          <div class="flex-1 min-w-0">
            <h3 class="text-xs md:text-sm font-medium text-white truncate mb-1">
              {{ conversation.title }}
            </h3>
            <!-- 只显示AI输出的简略内容 -->
            <div v-if="getOutputMessage(conversation)" 
                 class="text-xs text-gray-400 line-clamp-2">
              {{ getOutputMessage(conversation) }}
            </div>
            <div v-else class="text-xs text-gray-500 italic">
              {{ getContent('no_response_yet', 'No response yet') }}
            </div>
          </div>
          
          <button
            @click.stop="$emit('deleteConversation', conversation.id)"
            class="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-red-400 transition-all duration-200 touch-manipulation min-w-[32px] min-h-[32px] flex items-center justify-center"
            :title="getContent('delete_chat', 'Delete Chat')"
          >
            <Icon icon="material-symbols:delete" class="w-3 h-3 md:w-4 md:h-4" />
          </button>
        </div>
      </div>
      
      <div v-if="conversations.length === 0" class="text-center py-6 md:py-8">
        <Icon icon="material-symbols:chat-bubble-outline" class="w-10 h-10 md:w-12 md:h-12 text-gray-600 mx-auto mb-3 md:mb-4" />
        <p class="text-sm md:text-base text-gray-500">{{ getContent('no_conversations', '暂无对话记录') }}</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue';
import type { Conversation } from '@/types/chat';
import { useContent } from '@/composables/useContent';

const props = defineProps<{
  conversations: Conversation[];
  currentConversationId: string | null;
  isLoadingConversations: boolean;
}>();

defineEmits<{
  createNew: [];
  switchConversation: [id: string];
  deleteConversation: [id: string];
  refreshHistory: [];
}>();

const { getContent } = useContent();

const getModelIcon = (_modelId: string) => {
  return 'simple-icons:n8n';
};

// 获取对话中的AI输出消息
const getOutputMessage = (conversation: Conversation) => {
  const assistantMessage = conversation.messages.find(msg => msg.role === 'assistant');
  return assistantMessage?.content || '';
};
</script>

<style scoped>
.line-clamp-2 {
  display: -webkit-box;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>