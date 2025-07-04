<template>
  <div 
    ref="messageContainer"
    class="message-list flex-1 overflow-y-auto scrollbar-hide p-2 md:p-4 space-y-3 md:space-y-4 relative"
    @scroll="handleScroll"
  >
    <!-- 回到底部按钮 -->
    <transition name="fade">
      <button
        v-if="showScrollToBottom"
        @click="scrollToBottom(true, true)"
        class="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-10 bg-primary-500 hover:bg-primary-600 text-white rounded-full p-2 md:p-3 shadow-lg transition-all duration-200 hover:scale-110"
        :title="getContent('scroll_to_bottom', '回到底部')"
      >
        <Icon icon="material-symbols:keyboard-arrow-down" class="w-6 h-6" />
      </button>
    </transition>

    <div
      v-for="message in messages"
      :key="message.id"
      class="animate-slide-up"
    >
      <div
        :class="[
          'message-bubble',
          message.role === 'user' ? 'message-user' : 'message-ai',
          message.isError ? 'message-error' : ''
        ]"
      >
        <div class="flex items-start space-x-2 md:space-x-3">
          <div class="flex-shrink-0">
            <div
              :class="[
                'w-6 h-6 md:w-8 md:h-8 rounded-full flex items-center justify-center',
                message.role === 'user' 
                  ? 'bg-white/20' 
                  : message.isError
                    ? 'bg-red-500/20'
                    : 'bg-primary-500/20'
              ]"
            >
              <Icon
                :icon="message.role === 'user' 
                  ? 'material-symbols:person' 
                  : message.isError 
                    ? 'material-symbols:error' 
                    : 'material-symbols:smart-toy'"
                :class="[
                  'w-3 h-3 md:w-4 md:h-4',
                  message.isError ? 'text-red-400' : ''
                ]"
              />
            </div>
          </div>
          
          <div class="flex-1 min-w-0">
            <!-- File attachments -->
            <div v-if="message.files?.length" class="mb-2 md:mb-3">
              <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div
                  v-for="(file, index) in message.files"
                  :key="index"
                  class="flex items-center space-x-2 p-2 md:p-3 bg-black/20 rounded-lg border border-white/10 hover:bg-black/30 transition-colors"
                >
                  <Icon 
                    :icon="getFileIcon(file)"
                    class="w-4 h-4 md:w-5 md:h-5 text-primary-400 flex-shrink-0" 
                  />
                  <div class="flex-1 min-w-0">
                    <div class="text-xs md:text-sm text-gray-200 truncate font-medium">{{ file.name }}</div>
                    <div class="text-xs text-gray-500">{{ formatFileSize(file.size) }}</div>
                  </div>
                  <Icon 
                    icon="material-symbols:file-download-outline"
                    class="w-3 h-3 md:w-4 md:h-4 text-gray-400 hover:text-primary-400 cursor-pointer flex-shrink-0"
                    :title="getContent('download_file', '下载文件')"
                  />
                </div>
              </div>
              <!-- 文件说明 -->
              <div class="text-xs text-gray-500 mt-1 flex items-center">
                <Icon icon="material-symbols:attach-file" class="w-3 h-3 mr-1" />
                {{ getContent('files_count', '共 {count} 个文件').replace('{count}', message.files.length.toString()) }}
              </div>
            </div>
            
            <!-- Message content -->
            <div v-if="message.isTyping || message.content === '🤖 正在思考...'" 
                 class="flex items-center space-x-3">
              <!-- Thinking animation with multiple elements -->
              <div class="thinking-container">
                <div class="thinking-dots">
                  <div class="thinking-dot"></div>
                  <div class="thinking-dot"></div>
                  <div class="thinking-dot"></div>
                </div>
                <div class="thinking-pulse"></div>
              </div>
              <div class="thinking-text">
                <span class="text-sm text-primary-400 font-medium">{{ getContent('thinking', 'thinking...') }}</span>
                <div class="thinking-particles">
                  <div class="particle"></div>
                  <div class="particle"></div>
                  <div class="particle"></div>
                </div>
              </div>
            </div>
            
            <div
              v-else
              :class="[
                'prose prose-invert max-w-none text-sm md:text-base',
                message.isError ? 'text-red-400' : ''
              ]"
              v-html="formatMessage(message.content)"
            ></div>
            
            <!-- Error indicator -->
            <div v-if="message.isError" class="mt-2 flex items-center space-x-2 text-red-400">
              <Icon icon="material-symbols:warning" class="w-4 h-4" />
              <span class="text-xs">{{ getContent('processing_failed', 'Processing failed') }}</span>
            </div>
            
            <div class="mt-1 md:mt-2 flex items-center justify-between">
              <div class="text-xs text-gray-500">
                {{ formatTime(message.timestamp) }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick, watch, onMounted } from 'vue';
import { Icon } from '@iconify/vue';
import type { Message } from '@/types/chat';
import { useContent } from '@/composables/useContent';

const props = defineProps<{
  messages: Message[];
}>();

const { getContent } = useContent();

const messageContainer = ref<HTMLElement>();
const showScrollToBottom = ref(false);

// 防抖函数
const debounce = (func: Function, wait: number) => {
  let timeout: NodeJS.Timeout;
  return function executedFunction(...args: any[]) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};

// 处理滚动事件（使用防抖优化性能）
const handleScroll = debounce(() => {
  if (messageContainer.value) {
    // 当用户不在底部附近时显示回到底部按钮
    showScrollToBottom.value = !isNearBottom();
  }
}, 100);

// 检查是否在底部附近（距离底部50px以内认为是在底部）
const isNearBottom = (): boolean => {
  if (!messageContainer.value) return true;
  
  const container = messageContainer.value;
  const threshold = 50;
  const isNear = container.scrollHeight - container.scrollTop - container.clientHeight <= threshold;
  
  return isNear;
};

// 滚动到底部的方法
const scrollToBottom = (smooth: boolean = true, force: boolean = false) => {
  nextTick(() => {
    if (messageContainer.value) {
      const container = messageContainer.value;
      const wasNearBottom = isNearBottom();
      
      // 如果不是强制滚动，且用户不在底部附近，则不自动滚动
      if (!force && !wasNearBottom) {
        console.log('📜 用户不在底部附近，跳过自动滚动', {
          scrollTop: container.scrollTop,
          scrollHeight: container.scrollHeight,
          clientHeight: container.clientHeight,
          distanceFromBottom: container.scrollHeight - container.scrollTop - container.clientHeight
        });
        return;
      }
      
      const scrollOptions: ScrollToOptions = {
        top: container.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto'
      };
      container.scrollTo(scrollOptions);
      
      console.log('📜 自动滚动到底部', {
        force,
        smooth,
        wasNearBottom,
        scrollHeight: container.scrollHeight,
        newScrollTop: container.scrollHeight
      });
    }
  });
};

// 监听消息变化，自动滚动到底部
watch(
  () => props.messages,
  (newMessages, oldMessages) => {
    console.log('📜 消息变化检测:', {
      newCount: newMessages.length,
      oldCount: oldMessages?.length || 0,
      hasMessages: newMessages.length > 0
    });
    
    // 当有新消息添加时强制滚动到底部
    if (newMessages.length > (oldMessages?.length || 0)) {
      console.log('📜 新消息添加，强制滚动到底部');
      scrollToBottom(true, true); // 强制滚动
    }
    // 当最后一条消息的内容发生变化时（流式更新），也滚动到底部
    else if (newMessages.length > 0 && oldMessages && oldMessages.length > 0) {
      const lastNewMessage = newMessages[newMessages.length - 1];
      const lastOldMessage = oldMessages[oldMessages.length - 1];
      
      // 检测内容变化或typing状态变化
      const contentChanged = lastNewMessage.content !== lastOldMessage.content;
      const typingChanged = lastNewMessage.isTyping !== lastOldMessage.isTyping;
      
      if (contentChanged || typingChanged) {
        console.log('📜 最后一条消息内容变化，流式滚动:', {
          contentChanged,
          typingChanged,
          lastRole: lastNewMessage.role,
          contentLength: lastNewMessage.content.length,
          isTyping: lastNewMessage.isTyping
        });
        
        // 对于AI消息的流式更新，如果用户在底部附近就自动滚动
        // 对于新的AI回复开始，强制滚动到底部
        if (lastNewMessage.role === 'assistant') {
          const shouldForceScroll = lastNewMessage.content === '🤖 正在思考...' || 
                                   (lastOldMessage.content === '🤖 正在思考...' && contentChanged);
          scrollToBottom(true, shouldForceScroll || isNearBottom());
        } else {
          // 用户消息总是强制滚动
          scrollToBottom(true, true);
        }
      }
    }
  },
  { deep: true, immediate: false, flush: 'post' }
);

// 专门监听最后一条消息的内容变化（流式传输优化）
watch(
  () => props.messages.length > 0 ? props.messages[props.messages.length - 1]?.content : '',
  (newContent, oldContent) => {
    if (newContent !== oldContent && props.messages.length > 0) {
      const lastMessage = props.messages[props.messages.length - 1];
      console.log('📜 最后一条消息内容直接变化检测:', {
        role: lastMessage.role,
        contentLength: newContent?.length || 0,
        isTyping: lastMessage.isTyping,
        contentPreview: newContent?.slice(0, 30) + '...'
      });
      
      // 如果是AI消息且内容在增长（流式传输），则滚动
      if (lastMessage.role === 'assistant' && newContent && oldContent) {
        if (newContent.length > oldContent.length || newContent !== oldContent) {
          console.log('📜 AI消息流式更新，触发滚动');
          const shouldForceScroll = newContent === '🤖 正在思考...' || oldContent === '🤖 正在思考...';
          scrollToBottom(true, shouldForceScroll || isNearBottom());
        }
      }
    }
  },
  { flush: 'post' }
);

// 组件挂载后滚动到底部
onMounted(() => {
  if (props.messages.length > 0) {
    // 首次加载时不使用平滑滚动，直接跳到底部，强制滚动
    scrollToBottom(false, true);
  }
  
  // 初始化时隐藏回到底部按钮
  showScrollToBottom.value = false;
});

const formatMessage = (content: string) => {
  // Enhanced message formatting with better line breaks, basic markdown support, and clickable links
  return content
    .replace(/\n/g, '<br>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`(.*?)`/g, '<code class="bg-black/30 px-1 rounded">$1</code>')
    // 检测并转换链接为可点击的<a>标签
    .replace(
      /(https?:\/\/[^\s<>"{}|\\^`\[\]]+)/g,
      '<a href="$1" target="_blank" rel="noopener noreferrer" class="text-primary-400 hover:text-primary-300 underline hover:no-underline transition-colors break-all">$1</a>'
    )
    // 检测并转换邮箱地址
    .replace(
      /\b([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/g,
      '<a href="mailto:$1" class="text-primary-400 hover:text-primary-300 underline hover:no-underline transition-colors">$1</a>'
    );
};

const formatTime = (timestamp: Date) => {
  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(timestamp);
};

const getFileIcon = (file: File) => {
  const type = file.type.toLowerCase();
  
  if (type.startsWith('image/')) return 'material-symbols:image';
  if (type.startsWith('video/')) return 'material-symbols:video-file';
  if (type.startsWith('audio/')) return 'material-symbols:audio-file';
  if (type.includes('pdf')) return 'material-symbols:picture-as-pdf';
  if (type.includes('document') || type.includes('word')) return 'material-symbols:description';
  if (type.includes('spreadsheet') || type.includes('excel')) return 'material-symbols:table-chart';
  if (type.includes('presentation') || type.includes('powerpoint')) return 'material-symbols:slideshow';
  
  return 'material-symbols:attach-file';
};

const formatFileSize = (bytes: number) => {
  if (bytes === 0) return '0 B';
  
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};
</script>

<style scoped>
.message-error {
  @apply border border-red-500/30 bg-red-500/5;
}

/* Thinking Animation Styles */
.thinking-container {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 20px;
}

.thinking-dots {
  display: flex;
  gap: 4px;
}

.thinking-dot {
  width: 6px;
  height: 6px;
  background: linear-gradient(45deg, #3b82f6, #06b6d4);
  border-radius: 50%;
  animation: thinkingBounce 1.4s infinite ease-in-out both;
}

.thinking-dot:nth-child(1) { animation-delay: -0.32s; }
.thinking-dot:nth-child(2) { animation-delay: -0.16s; }
.thinking-dot:nth-child(3) { animation-delay: 0s; }

.thinking-pulse {
  position: absolute;
  width: 30px;
  height: 30px;
  border: 2px solid #3b82f6;
  border-radius: 50%;
  opacity: 0.6;
  animation: thinkingPulse 2s infinite ease-in-out;
}

.thinking-text {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.thinking-particles {
  position: absolute;
  top: -5px;
  right: -10px;
  width: 20px;
  height: 20px;
}

.particle {
  position: absolute;
  width: 2px;
  height: 2px;
  background: #06b6d4;
  border-radius: 50%;
  animation: particleFloat 3s infinite ease-in-out;
}

.particle:nth-child(1) {
  top: 0;
  left: 0;
  animation-delay: 0s;
}

.particle:nth-child(2) {
  top: 5px;
  left: 8px;
  animation-delay: 1s;
}

.particle:nth-child(3) {
  top: 2px;
  left: 15px;
  animation-delay: 2s;
}

@keyframes thinkingBounce {
  0%, 80%, 100% {
    transform: scale(0.8);
    opacity: 0.5;
  }
  40% {
    transform: scale(1.2);
    opacity: 1;
  }
}

@keyframes thinkingPulse {
  0% {
    transform: scale(0.8);
    opacity: 0.8;
  }
  50% {
    transform: scale(1.2);
    opacity: 0.3;
  }
  100% {
    transform: scale(0.8);
    opacity: 0.8;
  }
}

@keyframes particleFloat {
  0%, 100% {
    transform: translateY(0) scale(0.8);
    opacity: 0.3;
  }
  50% {
    transform: translateY(-8px) scale(1.2);
    opacity: 1;
  }
}

/* Enhance existing animations */
.animate-slide-up {
  animation: slideUp 0.3s ease-out;
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 回到底部按钮的淡入淡出动画 */
.fade-enter-active, .fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from, .fade-leave-to {
  opacity: 0;
}
</style>