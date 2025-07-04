<template>
  <div class="model-selector">
    <h3 class="text-base md:text-lg font-semibold mb-3 md:mb-4 text-gray-200">{{ getContent('select_ai_model', 'Select AI Model') }}</h3>
    <div class="grid grid-cols-1 gap-2 md:gap-3">
      <div
        v-for="model in availableModels"
        :key="model.id"
        :class="['model-option', { selected: selectedModel === model.id }]"
        @click="$emit('select', model.id)"
      >
        <div class="flex items-center space-x-2 md:space-x-3">
          <Icon :icon="model.icon" class="w-5 h-5 md:w-6 md:h-6 text-primary-400 flex-shrink-0" />
          <div class="flex-1 min-w-0">
            <h4 class="font-medium text-white text-sm md:text-base">{{ model.name }}</h4>
            <p class="text-xs md:text-sm text-gray-400 truncate">{{ model.description }}</p>
            <span class="text-xs text-primary-400">{{ model.provider }}</span>
          </div>
          <div
            v-if="selectedModel === model.id"
            class="w-2 h-2 md:w-3 md:h-3 bg-primary-500 rounded-full flex-shrink-0"
          ></div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue';
import type { AIModel } from '@/types/chat';
import { useContent } from '@/composables/useContent';

defineProps<{
  availableModels: AIModel[];
  selectedModel: string;
}>();

defineEmits<{
  select: [modelId: string];
}>();

const { getContent } = useContent();
</script>