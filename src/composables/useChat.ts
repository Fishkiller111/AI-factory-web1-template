import { ref, computed } from 'vue';
import { v4 as uuidv4 } from 'uuid';
import type { Message, Conversation, AIModel } from '@/types/chat';
import { useContent } from './useContent';

// Dify API Configuration
const DIFY_BASE_URL = 'https://api.dify.ai/v1';

interface DifyFileUploadResponse {
  id: string;
  name: string;
  size: number;
  extension: string;
  mime_type: string;
  created_by: string;
  created_at: number;
}



// 流式响应事件接口
interface DifyStreamEvent {
  event: 'message' | 'agent_message' | 'agent_thought' | 'message_file' | 'message_end' | 'error' | 'ping';
  conversation_id: string;
  message_id: string;
  task_id?: string;
  answer?: string;
  created_at: number;
  thought?: string;
  tool?: string;
  position?: string;
  type?: string;
  url?: string;
  belongs_to?: string;
  // 其他可能的字段
  [key: string]: any;
}

export function useChat() {
  const conversations = ref<Conversation[]>([]);
  const currentConversationId = ref<string | null>(null);
  const isLoading = ref(false);
  const isLoadingConversations = ref(false);
  
  // 流式传输控制
  const activeStreams = new Map<string, AbortController>(); // 记录活跃的流式请求

  const { getContent, getDifyAPIKey } = useContent();

  // 获取API密钥
  const getAPIKey = (): string => {
    return getDifyAPIKey() || import.meta.env.VITE_DIFY_API_KEY;
  };

  // 按更新时间对会话列表进行排序（最新的在前面）
  const sortConversationsByUpdatedTime = () => {
    conversations.value.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  };

  const availableModels = computed((): AIModel[] => [
    {
      id: 'dify-chat',
      name: getContent('model_name', 'Your AI GIFT'),
      description: getContent('model_description', 'AI chat with AI GIFT'),
      provider: getContent('model_name', 'GIFT'),
      icon: 'mdi:gift-outline', 
      isAvailable: true,
    },
  ]);

  const currentConversation = computed(() => {
    const found = conversations.value.find(conv => conv.id === currentConversationId.value);
    console.log('🔍 currentConversation computed 执行:', {
      currentConversationId: currentConversationId.value,
      foundConversation: found ? {
        id: found.id,
        messagesLength: found.messages.length,
        title: found.title,
        lastMessage: found.messages.length > 0 ? {
          content: found.messages[found.messages.length - 1].content.slice(0, 50) + '...',
          role: found.messages[found.messages.length - 1].role,
          isTyping: found.messages[found.messages.length - 1].isTyping
        } : null
      } : null,
      totalConversations: conversations.value.length
    });
    return found;
  });
  
  // 调试函数：检查当前会话状态
  const debugCurrentConversation = () => {
    const conv = currentConversation.value;
    if (conv) {
      console.log('🐛 调试当前会话:', {
        id: conv.id,
        title: conv.title,
        messagesCount: conv.messages.length,
        messages: conv.messages.map((msg, index) => ({
          index,
          id: msg.id,
          role: msg.role,
          content: msg.content.slice(0, 100) + '...',
          contentLength: msg.content.length,
          isTyping: msg.isTyping,
          isError: msg.isError,
          timestamp: msg.timestamp.toISOString()
        }))
      });
    } else {
      console.log('🐛 当前没有选中的会话');
    }
  };

  // 强制重新渲染函数
  const forceRerender = () => {
    console.log('🔄 强制重新渲染所有会话...');
    // 创建完全新的引用
    conversations.value = JSON.parse(JSON.stringify(conversations.value));
    console.log('✅ 强制重新渲染完成');
  };

  // Dify API Functions
  
  // 获取会话列表
  const loadConversations = async (limit: number = 20): Promise<void> => {
    // 防止重复调用
    if (isLoadingConversations.value) {
      console.log('⏸️ 正在加载会话列表，跳过重复请求');
      return;
    }

    try {
      isLoadingConversations.value = true;
      console.log('📚 开始加载会话列表...');
      
      const user = getUserId();
      const response = await fetch(`${DIFY_BASE_URL}/conversations?user=${encodeURIComponent(user)}&limit=${limit}&sort_by=-updated_at`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${getAPIKey()}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ 获取会话列表失败:', response.status, errorText);
        return;
      }

      const data = await response.json();
      console.log('📋 获取到会话列表:', data);
      
      if (data.data && Array.isArray(data.data)) {
        // 清空现有会话
        conversations.value = [];
        
        // 为每个会话加载消息历史
        for (const difyConv of data.data) {
          try {
            const messages = await loadConversationMessages(difyConv.id, user);
            
            const conversation: Conversation = {
              id: difyConv.id,
              title: difyConv.name || 'New Chat',
              messages: messages,
              model: 'dify-chat',
              createdAt: new Date(difyConv.created_at * 1000),
              updatedAt: new Date(difyConv.updated_at * 1000),
            };
            
            conversations.value.push(conversation);
            console.log('✅ 添加会话:', conversation.title);
          } catch (error) {
            console.error('❌ 加载会话消息失败:', difyConv.id, error);
          }
        }
        
        // 按更新时间排序
        conversations.value.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
        console.log('📚 会话列表加载完成，共', conversations.value.length, '条会话');
      }
    } catch (error) {
      console.error('❌ 加载会话列表异常:', error);
    } finally {
      isLoadingConversations.value = false;
    }
  };

  // 获取会话的消息历史
  const loadConversationMessages = async (conversationId: string, user: string): Promise<Message[]> => {
    try {
      const response = await fetch(`${DIFY_BASE_URL}/messages?conversation_id=${conversationId}&user=${encodeURIComponent(user)}&limit=50`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${getAPIKey()}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        console.error('❌ 获取会话消息失败:', response.status);
        return [];
      }

      const data = await response.json();
      const messages: Message[] = [];
      
      if (data.data && Array.isArray(data.data)) {
        // 消息是按时间倒序返回的，需要反转
        const reversedMessages = [...data.data].reverse();
        
        for (const msg of reversedMessages) {
          // 添加用户消息
          const userMessage: Message = {
            id: uuidv4(),
            content: msg.query,
            role: 'user',
            timestamp: new Date(msg.created_at * 1000),
          };
          
          // 如果有文件，转换文件格式
          if (msg.message_files && msg.message_files.length > 0) {
            const userFiles = msg.message_files.filter((f: any) => f.belongs_to === 'user');
            if (userFiles.length > 0) {
              // 注意：我们无法重建原始File对象，这里只是记录文件信息
              userMessage.files = userFiles.map((f: any) => ({
                name: f.id,
                size: 0,
                type: f.type === 'image' ? 'image/jpeg' : 'application/octet-stream'
              } as File));
            }
          }
          
          messages.push(userMessage);
          
          // 添加AI回复消息
          if (msg.answer) {
            const assistantMessage: Message = {
              id: msg.id,
              content: msg.answer,
              role: 'assistant',
              timestamp: new Date(msg.created_at * 1000),
            };
            
            // 如果有AI生成的文件
            if (msg.message_files && msg.message_files.length > 0) {
              const assistantFiles = msg.message_files.filter((f: any) => f.belongs_to === 'assistant');
              if (assistantFiles.length > 0) {
                // 这里可以添加文件显示逻辑
                console.log('🖼️ AI生成的文件:', assistantFiles);
              }
            }
            
            messages.push(assistantMessage);
          }
        }
      }
      
      return messages;
    } catch (error) {
      console.error('❌ 获取会话消息异常:', conversationId, error);
      return [];
    }
  };

  // 生成用户ID
  const getUserId = (): string => {
    let userId = localStorage.getItem('dify_user_id');
    if (!userId) {
      userId = `user-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      localStorage.setItem('dify_user_id', userId);
    }
    return userId;
  };

  // 上传文件到Dify
  const uploadFileToDify = async (
    file: File, 
    onProgress?: (progress: number) => void
  ): Promise<string | null> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('user', getUserId());

    try {
      console.log('📤 开始上传文件到Dify:', {
        name: file.name,
        size: `${(file.size / 1024 / 1024).toFixed(2)}MB`,
        type: file.type
      });
      
      onProgress?.(0);
      
      const response = await fetch(`${DIFY_BASE_URL}/files/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${getAPIKey()}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ 文件上传失败:', {
          status: response.status,
          statusText: response.statusText,
          error: errorText
        });
        
        // 根据错误状态码提供更友好的错误信息
        if (response.status === 413) {
          throw new Error('文件过大，请选择小于10MB的文件');
        } else if (response.status === 415) {
          throw new Error('不支持的文件格式，请选择PNG、JPG、JPEG、WebP或GIF格式的图片');
        } else if (response.status === 400) {
          throw new Error('文件上传参数错误');
        } else {
          throw new Error(`文件上传失败: ${response.statusText}`);
        }
      }

      onProgress?.(100);
      
      const result: DifyFileUploadResponse = await response.json();
      console.log('✅ 文件上传成功:', {
        id: result.id,
        name: result.name,
        size: `${(result.size / 1024 / 1024).toFixed(2)}MB`,
        extension: result.extension
      });
      
      return result.id;
    } catch (error) {
      console.error('❌ 文件上传异常:', error);
      onProgress?.(-1); // 用-1表示上传失败
      throw error;
    }
  };

  // 发送聊天消息
  const sendChatMessage = async (
    query: string,
    conversationId: string | null,
    files: File[] | undefined,
    onStreamMessage: (content: string) => void,
    onError: (error: string) => void,
    onComplete: (conversationId: string, messageId: string) => void
  ): Promise<void> => {
    console.log('🚀 开始发送Dify Chat消息:', { query: query.slice(0, 50), conversationId, filesCount: files?.length });
    
    try {
      const user = getUserId();
      
      // 处理文件上传
      const uploadedFiles: Array<{
        type: string;
        transfer_method: 'local_file';
        upload_file_id: string;
      }> = [];

      if (files && files.length > 0) {
        console.log('📎 准备上传文件:', files.length);
        
        for (const file of files) {
          try {
            const fileId = await uploadFileToDify(file, (progress) => {
              console.log(`📊 文件上传进度 ${file.name}: ${progress}%`);
            });
            
            if (fileId) {
              uploadedFiles.push({
                type: file.type.startsWith('image/') ? 'image' : 'document',
                transfer_method: 'local_file',
                upload_file_id: fileId,
              });
              console.log('✅ 文件上传完成:', file.name, '-> ID:', fileId);
            }
          } catch (uploadError) {
            console.error('❌ 文件上传失败:', file.name, uploadError);
            // 如果有文件上传失败，抛出错误停止整个发送流程
            throw new Error(`文件上传失败: ${file.name} - ${uploadError instanceof Error ? uploadError.message : '未知错误'}`);
          }
        }
        
        console.log('📁 所有文件上传完成，共', uploadedFiles.length, '个文件');
      }

      // 构建 JSON 请求体
      const requestBody = {
        inputs: {},
        query: query,
        response_mode: 'streaming',
        user: user,
        auto_generate_name: true,
        ...(conversationId && { conversation_id: conversationId }),
        ...(uploadedFiles.length > 0 && { files: uploadedFiles }),
      };

      // 创建AbortController用于取消请求
      const abortController = new AbortController();
      const streamId = conversationId || `temp-${Date.now()}`;
      activeStreams.set(streamId, abortController);

      console.log('📡 发送流式请求到Dify API...', requestBody);
      
      // 发起流式请求
      const response = await fetch(`${DIFY_BASE_URL}/chat-messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${getAPIKey()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
        signal: abortController.signal,
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Dify API响应错误:', response.status, response.statusText, errorText);
        throw new Error(`API request failed: ${response.status} ${response.statusText}`);
      }

      if (!response.body) {
        throw new Error('Response body is null');
      }

      console.log('✅ 开始处理流式响应...');
      
      // 处理流式响应
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finalConversationId = conversationId;
      let finalMessageId = '';
      let hasReceivedContent = false;

      try {
        while (true) {
          const { done, value } = await reader.read();
          
          if (done) {
            console.log('📦 流式响应完成');
            break;
          }

          // 解码数据块
          const chunk = decoder.decode(value, { stream: true });
          buffer += chunk;

          // 按行分割处理
          const lines = buffer.split('\n');
          buffer = lines.pop() || ''; // 保留不完整的行

          for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine || !trimmedLine.startsWith('data: ')) {
              continue;
            }

            const dataStr = trimmedLine.substring(6); // 移除 'data: ' 前缀
            if (dataStr === '[DONE]') {
              console.log('🎯 收到完成信号');
              continue;
            }

            try {
              const eventData: DifyStreamEvent = JSON.parse(dataStr);
              console.log('📥 接收事件:', eventData.event, eventData);

              // 更新会话ID和消息ID
              if (eventData.conversation_id) {
                finalConversationId = eventData.conversation_id;
              }
              if (eventData.message_id) {
                finalMessageId = eventData.message_id;
              }

              // 处理不同类型的事件
              switch (eventData.event) {
                case 'message':
                case 'agent_message':
                  if (eventData.answer) {
                    console.log('🤖 Agent消息片段:', {
                      chunk: eventData.answer.slice(0, 50) + '...',
                      totalLength: (hasReceivedContent ? 'appending' : 'first')
                    });
                    
                    onStreamMessage(eventData.answer);
                    hasReceivedContent = true;
                  }
                  break;
                  
                case 'agent_thought':
                  if (eventData.thought) {
                    console.log('🧠 Agent思考:', {
                      thought: eventData.thought.slice(0, 100) + '...',
                      tool: eventData.tool || 'none',
                      position: eventData.position || 0
                    });
                    // 可以选择在UI中显示思考过程
                  }
                  break;
                  
                case 'message_end':
                  console.log('🎯 消息完成');
                  break;
                  
                case 'error':
                  console.error('❌ 流式传输错误:', eventData);
                  throw new Error(eventData.answer || 'Stream error occurred');
                  
                default:
                  console.log('ℹ️ 其他事件:', eventData.event, eventData);
              }
            } catch (parseError) {
              console.warn('⚠️ 解析事件数据失败:', parseError, 'Data:', dataStr);
            }
          }
        }

        // 流式传输完成
        console.log('✅ Dify Chat消息完成:', { 
          conversationId: finalConversationId, 
          messageId: finalMessageId,
          hasContent: hasReceivedContent
        });

        if (finalConversationId && finalMessageId) {
          onComplete(finalConversationId, finalMessageId);
        } else {
          throw new Error('Missing conversation ID or message ID');
        }

      } catch (streamError) {
        console.error('❌ 流式处理错误:', streamError);
        throw streamError;
      } finally {
        reader.releaseLock();
        activeStreams.delete(streamId);
      }

    } catch (error) {
      console.error('❌ Dify Chat请求异常:', error);
      
      // 清理活跃流
      const streamId = conversationId || `temp-${Date.now()}`;
      activeStreams.delete(streamId);
      
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          onError('Request was cancelled');
        } else {
          onError(error.message);
        }
      } else {
        onError('Unknown error occurred');
      }
    }
  };

  const createNewConversation = (model: string = 'dify-chat') => {
    // 为本地新会话生成临时ID
    const tempId = `local-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    const newConversation: Conversation = {
      id: tempId, // 使用临时ID，在第一次发送消息时由Dify生成真实ID
      title: 'New Chat',
      messages: [],
      model,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    conversations.value.unshift(newConversation);
    currentConversationId.value = tempId;
    
    // 确保会话列表按更新时间排序
    sortConversationsByUpdatedTime();
    
    console.log('✨ 创建新会话，临时ID:', tempId);
  };

  const switchConversation = (conversationId: string) => {
    currentConversationId.value = conversationId;
    console.log('🔄 切换到会话:', conversationId);
  };

  const deleteConversation = async (conversationId: string) => {
    try {
      console.log('🗑️ 删除会话:', conversationId);
      
      // 检查是否为本地临时会话
      const isLocalConversation = conversationId.startsWith('local-');
      
      if (!isLocalConversation) {
        // 只有服务器会话才调用Dify删除会话API
        console.log('📡 调用服务器删除API...');
        const response = await fetch(`${DIFY_BASE_URL}/conversations/${conversationId}`, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${getAPIKey()}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            user: getUserId(),
          }),
        });

        if (!response.ok) {
          console.error('❌ 删除会话失败:', response.status);
          // 即使API失败，也从本地移除
        } else {
          console.log('✅ 服务器会话删除成功');
        }
      } else {
        console.log('🏠 删除本地临时会话，无需调用API');
      }

      // 从本地移除会话
      const index = conversations.value.findIndex(conv => conv.id === conversationId);
      if (index > -1) {
        conversations.value.splice(index, 1);
        
        // 如果删除的是当前会话，切换到第一个会话
        if (currentConversationId.value === conversationId) {
          currentConversationId.value = conversations.value.length > 0 ? conversations.value[0].id : null;
        }
        
        console.log('✅ 会话已从本地移除');
      } else {
        console.warn('⚠️ 未找到要删除的会话:', conversationId);
      }
      
      console.log('✅ 会话删除完成');
    } catch (error) {
      console.error('❌ 删除会话异常:', error);
      
      // 即使出错，也尝试从本地移除
      const index = conversations.value.findIndex(conv => conv.id === conversationId);
      if (index > -1) {
        conversations.value.splice(index, 1);
        
        // 如果删除的是当前会话，切换到第一个会话
        if (currentConversationId.value === conversationId) {
          currentConversationId.value = conversations.value.length > 0 ? conversations.value[0].id : null;
        }
        
        console.log('✅ 强制从本地移除会话');
      }
    }
  };

  const addMessage = (content: string, role: 'user' | 'assistant', files?: File[]): Message | null => {
    const conversation = conversations.value.find(conv => conv.id === currentConversationId.value);
    if (!conversation) {
      console.error('❌ addMessage: 找不到当前会话', currentConversationId.value);
      return null;
    }

    const message: Message = {
      id: uuidv4(),
      content,
      role,
      timestamp: new Date(),
      files,
      isTyping: role === 'assistant' && content === '🤖 正在思考...',
    };

    console.log('📝 添加消息到会话:', {
      conversationId: conversation.id,
      messageRole: role,
      contentPreview: content.slice(0, 50) + '...',
      messageCount: conversation.messages.length + 1
    });

    conversation.messages.push(message);
    conversation.updatedAt = new Date();
    
    // 重新排序会话列表，确保最新更新的会话在最前面
    sortConversationsByUpdatedTime();
    
    return message;
  };

  const sendMessage = async (content: string, files?: File[], selectedModel?: string) => {
    console.log('📨 准备发送消息:', { content: content.slice(0, 50), filesCount: files?.length, model: selectedModel });
    
    // Create new conversation if none exists or current conversation is empty
    if (!currentConversationId.value || !currentConversation.value) {
      createNewConversation(selectedModel || 'dify-chat');
    }

    const conversation = currentConversation.value;
    if (!conversation) return;

    console.log('当前对话模型:', conversation.model);

    // Add user message
    addMessage(content, 'user', files);
    
    // Check if using Dify chat
    const useDifyChat = selectedModel === 'dify-chat' || conversation.model === 'dify-chat';
    console.log('是否使用Dify Chat:', useDifyChat);
    
    if (useDifyChat) {
      console.log('🚀 开始调用Dify Chat API...');
      isLoading.value = true;
      
      try {
        // Add streaming response message
        const responseMessage = addMessage('🤖 正在思考...', 'assistant');
        if (!responseMessage) return;
        
        // 记录流式响应的累积内容，用于更精确的重复检测
        let accumulatedContent = '';

        // Send chat message with streaming
        await sendChatMessage(
          content,
          conversation.id.startsWith('local-') ? null : conversation.id, // 如果是新会话（临时ID），传null
          files,
          (streamContent: string) => {
            // Handle streaming content - 使用强制响应式更新
            console.log('🔄 收到流式内容:', {
              streamContent: streamContent.slice(0, 20) + '...',
              prevContent: responseMessage.content.slice(0, 20) + '...',
              isThinking: responseMessage.content === '🤖 正在思考...'
            });
            
            // 更智能的流式内容处理
            if (responseMessage.content === '🤖 正在思考...') {
              // 如果是思考状态，初始化累积内容
              accumulatedContent = streamContent;
              responseMessage.content = streamContent;
              responseMessage.isTyping = false;
              console.log('💫 初始化流式内容');
            } else {
          
              // 如果新内容不会导致重复，则追加
              if (!accumulatedContent.endsWith(streamContent) && 
                  !accumulatedContent.includes(streamContent)) {
                accumulatedContent += streamContent;
                responseMessage.content = accumulatedContent;
                console.log('✅ 追加新的流式内容');
              } else {
                console.log('⚠️ 检测到重复内容，跳过追加:', {
                  newContent: streamContent.slice(0, 20) + '...',
                  alreadyExists: accumulatedContent.includes(streamContent)
                });
              }
            }
            
            // 强制触发响应式更新 - 使用深拷贝确保Vue检测到变化
            const updatedConversations = conversations.value.map(conv => {
              if (conv.id === conversation.id) {
                return {
                  ...conv,
                  messages: conv.messages.map(msg => {
                    if (msg.id === responseMessage.id) {
                      return {
                        ...msg,
                        content: responseMessage.content,
                        isTyping: responseMessage.isTyping
                      };
                    }
                    return msg;
                  }),
                  updatedAt: new Date()
                };
              }
              return conv;
            });
            
            conversations.value = updatedConversations;
            
            // 重新排序会话列表，确保最新更新的会话在最前面
            sortConversationsByUpdatedTime();
            
            console.log('🔄 流式更新完成:', {
              totalLength: responseMessage.content.length,
              isTyping: responseMessage.isTyping,
              conversationId: conversation.id
            });
          },
          (error: string) => {
            console.error('❌ Dify Chat错误:', error);
            
            // 直接更新消息内容
            accumulatedContent = `Error: ${error}`;
            responseMessage.content = accumulatedContent;
            responseMessage.isError = true;
            responseMessage.isTyping = false;
            
            // 强制触发响应式更新 - 深拷贝
            const updatedConversations = conversations.value.map(conv => {
              if (conv.id === conversation.id) {
                return {
                  ...conv,
                  messages: conv.messages.map(msg => {
                    if (msg.id === responseMessage.id) {
                      return {
                        ...msg,
                        content: responseMessage.content,
                        isError: responseMessage.isError,
                        isTyping: responseMessage.isTyping
                      };
                    }
                    return msg;
                  }),
                  updatedAt: new Date()
                };
              }
              return conv;
            });
            
            conversations.value = updatedConversations;
            
            // 重新排序会话列表，确保最新更新的会话在最前面
            sortConversationsByUpdatedTime();
            
            isLoading.value = false;
          },
          (conversationId: string, messageId: string) => {
            // Message completed successfully
            console.log('✅ Dify Chat消息完成:', { 
              conversationId, 
              messageId,
              finalContent: responseMessage.content.slice(0, 100) + '...'
            });
            
            // Update conversation ID if it's a new conversation (has temporary ID)
            const isNewConversation = conversation.id.startsWith('local-');
            const originalConversationId = conversation.id; // 保存原始ID用于匹配
            
            if (isNewConversation) {
              console.log('🆔 更新会话ID:', originalConversationId, '->', conversationId);
              currentConversationId.value = conversationId;
            }
            
            // 直接更新消息属性
            responseMessage.id = messageId;
            responseMessage.isTyping = false;
            responseMessage.timestamp = new Date();
            
            // 确保有内容
            if (!responseMessage.content.trim() || responseMessage.content === '🤖 正在思考...') {
              accumulatedContent = 'I have processed your request. How can I help you further?';
              responseMessage.content = accumulatedContent;
            } else {
              // 确保最终内容与累积内容一致
              responseMessage.content = accumulatedContent;
            }
            
            // 最终响应式更新 - 深拷贝确保Vue检测变化
            const finalConversations = conversations.value.map(conv => {
              if (conv.id === originalConversationId) { // 使用原始ID匹配
                return {
                  ...conv,
                  id: isNewConversation ? conversationId : conv.id, // 更新会话ID
                  messages: conv.messages.map(msg => {
                    if (msg.id === responseMessage.id) {
                      return {
                        ...msg,
                        id: messageId,
                        content: responseMessage.content,
                        isTyping: false,
                        timestamp: new Date()
                      };
                    }
                    return msg;
                  }),
                  updatedAt: new Date()
                };
              }
              return conv;
            });
            
            conversations.value = finalConversations;
            
            // 重新排序会话列表，确保最新更新的会话在最前面
            sortConversationsByUpdatedTime();
            console.log('✅ 完整消息已更新，内容长度:', responseMessage.content.length);
            console.log('🆔 最终会话状态:', {
              conversationId: isNewConversation ? conversationId : originalConversationId,
              messagesCount: finalConversations.find(c => c.id === (isNewConversation ? conversationId : originalConversationId))?.messages.length,
              currentConversationId: currentConversationId.value
            });
            
            isLoading.value = false;
          }
        );

      } catch (error) {
        console.error('❌ Dify Chat异常:', error);
        addMessage(`Error: ${error instanceof Error ? error.message : 'Unknown error occurred'}`, 'assistant');
        isLoading.value = false;
      }
    } else {
      console.log('🔄 使用模拟响应...');
      // Use fallback simulation for other models
      const typingMessage: Message = {
        id: uuidv4(),
        content: '',
        role: 'assistant',
        timestamp: new Date(),
        isTyping: true,
      };
      
      conversation.messages.push(typingMessage);
      isLoading.value = true;
      
      // Simulate AI response
      setTimeout(() => {
        // Remove typing indicator
        const typingIndex = conversation.messages.findIndex(msg => msg.isTyping);
        if (typingIndex > -1) {
          conversation.messages.splice(typingIndex, 1);
        }
        
        // Add AI response
        const responses = [
          'I understand your question. Let me provide you with a detailed answer...',
          'That\'s a great question. Based on my analysis, I think...',
          'Thank you for your question. Let me answer this from multiple perspectives...',
          'Let me help you analyze the various aspects of this question...',
          'Based on the information you provided, my recommendation is...',
        ];
        
        const randomResponse = responses[Math.floor(Math.random() * responses.length)];
        addMessage(randomResponse, 'assistant');
        isLoading.value = false;
        
        // 确保会话列表按更新时间排序
        sortConversationsByUpdatedTime();
      }, 1000 + Math.random() * 2000);
    }
  };

  // 清理函数
  const cleanup = () => {
    // 取消所有活跃的流式请求
    activeStreams.forEach((controller, streamId) => {
      console.log('🛑 取消活跃流:', streamId);
      controller.abort();
    });
    activeStreams.clear();
    console.log('🧹 useChat cleanup完成');
  };

  return {
    conversations,
    currentConversation,
    currentConversationId,
    isLoading,
    isLoadingConversations,
    availableModels,
    createNewConversation,
    switchConversation,
    deleteConversation,
    sendMessage,
    loadConversations,
    debugCurrentConversation,
    forceRerender,
    cleanup,
    // 为了向后兼容，保留这些别名
    refreshHistory: () => loadConversations(20),
    clearHistory: () => {
      conversations.value = [];
      currentConversationId.value = null;
      console.log('🗑️ 历史记录已清除');
    },
  };
}