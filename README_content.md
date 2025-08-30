# 文案管理系统

## 概述

本系统实现了一个完整的文案管理解决方案，通过API获取所有文案内容，并在前端组件中动态显示。

## 系统架构

### 1. API服务 (`src/services/api.ts`)

- 提供获取文案的接口调用
- 支持按分类和语言过滤
- 统一的错误处理

### 2. 文案管理Composable (`src/composables/useContent.ts`)

- 管理文案的状态（加载中、错误、数据）
- 提供便捷的文案获取方法
- 支持文案映射和分类过滤

### 3. 组件集成

所有组件都已集成文案管理功能：

- App.vue
- ConversationList.vue
- ChatInput.vue
- ModelSelector.vue
- MessageList.vue
- FileUpload.vue

## 使用方法

### 1. 获取文案

```typescript
const { getContent } = useContent();

// 基本用法
const title = getContent('welcome_title', '默认标题');

// 带参数的文案
const fileCount = getContent('files_count', '共 {count} 个文件').replace('{count}', '3');
```

### 2. 文案键名规范

- 使用下划线分隔的小写字母
- 按功能模块分类
- 例如：`chat_history`、`new_chat`、`upload_image_files`

### 3. 已实现的文案键

- `app_title`: 应用标题
- `welcome_title`: 欢迎标题
- `chat_history`: 聊天历史
- `new_chat`: 新建聊天
- `delete_chat`: 删除聊天
- `refresh_history`: 刷新历史
- `no_conversations`: 暂无对话
- `start_new_conversation`: 开始新对话
- `no_response_yet`: 暂无回复
- `enter_question`: 输入问题提示
- `type_message`: 输入消息提示
- `select_ai_model`: 选择AI模型
- `scroll_to_bottom`: 回到底部
- `download_file`: 下载文件
- `files_count`: 文件数量
- `thinking`: 思考中
- `processing_failed`: 处理失败
- `upload_image_files`: 上传图片文件
- `unsupported_file_type`: 不支持的文件类型
- `file_too_large`: 文件过大
- `confirm_button`: 确认按钮
- `model_name`: 模型名称
- `model_description`: 模型描述
- `model_provider`: 模型提供商

## 初始化流程

1. 应用启动时会自动调用以下方法：
   - `loadAllContent()` - 加载所有文案数据
   - `loadAPIKeys()` - 加载API密钥列表
   - `loadConversations()` - 加载聊天历史记录
2. 从API获取所有文案数据和API密钥
3. 数据存储在全局状态中
4. 组件通过 `getContent()` 方法获取对应的文案
5. Dify API密钥动态获取，优先使用后端API获取的密钥

## 后端API要求

### 1. 文案接口

#### 接口地址

```
GET /api/content/all
```

#### 请求参数

- `category` (可选): 按分类过滤
- `language` (可选): 按语言过滤，默认为 `zh-CN`

#### 返回格式

```json
[
  {
    "id": 1,
    "key": "welcome_title",
    "value": "欢迎来到我们的网站",
    "category": "homepage",
    "language": "zh-CN",
    "is_active": true,
    "created_at": "2025-07-03T14:33:42.77489Z",
    "updated_at": "2025-07-03T14:33:44.088909Z"
  }
]
```

### 2. API密钥接口

#### 接口地址

```
GET /api/api-keys
```

#### 返回格式

```json
{
  "api_keys": [
    {
      "id": 1,
      "website_id": 1,
      "website": {
        "id": 1,
        "name": "默认网站",
        "domain": "localhost",
        "description": "系统默认网站，用于迁移现有内容",
        "status": "active",
        "is_active": true,
        "created_at": "2025-07-04T09:01:35.846062Z",
        "updated_at": "2025-07-04T09:01:35.846062Z"
      },
      "name": "AI-gify",
      "provider": "dify",
      "api_key": "app-Z9oLdXiuHVw1Vcy32EMmL28X",
      "description": "",
      "is_active": true,
      "created_at": "2025-07-04T10:33:37.00331Z",
      "updated_at": "2025-07-04T10:33:37.00331Z"
    }
  ],
  "total": 1
}
```

#### 说明

- 系统会自动获取 `provider` 为 `dify` 且 `is_active` 为 `true` 的API密钥
- 如果后端API获取失败，会使用环境变量 `VITE_DIFY_API_KEY` 作为备用

## 环境配置

确保在 `.env` 文件中配置了正确的API地址：

```
VITE_API_URL=http://45.192.107.37:5310
VITE_DIFY_API_KEY=app-Z9oLdXiuHVw1Vcy32EMmL28X  # 备用API密钥，当后端API获取失败时使用
```

**注意**:

- `VITE_API_URL`: 后端API服务地址，用于获取文案和API密钥
- `VITE_DIFY_API_KEY`: 仅作为备用，系统优先从后端API动态获取Dify密钥

## 错误处理

系统具有完善的错误处理机制：

- API调用失败时会显示错误信息
- 文案获取失败时会使用默认的fallback文案
- API密钥获取失败时会使用环境变量备用密钥
- 不会因为数据加载失败而影响应用正常运行

## Bug修复记录

### 聊天记录顺序错乱问题

**问题描述**: 进行新对话后，之前的聊天记录顺序会错乱**解决方案**: 在所有会话更新操作后统一按 `updatedAt` 时间戳重新排序，确保最新活跃的会话始终在列表顶部**修复位置**:

- 创建新会话时
- 添加消息时
- 流式更新过程中
- 错误处理时
- 消息完成时
- 模拟响应时

## 扩展指南

### 添加新的文案键

1. 在后端添加对应的文案记录
2. 在组件中使用 `getContent('new_key', '默认值')` 获取文案
3. 可选择性地添加到上述文案键列表中

### 多语言支持

系统已支持多语言，可通过修改 `loadAllContent()` 方法的language参数来切换语言：

```typescript
loadAllContent('en-US'); // 英文
loadAllContent('zh-CN'); // 中文
```

### API密钥管理

系统支持动态API密钥管理：

```typescript
const { getDifyAPIKey, loadAPIKeys } = useContent();

// 获取当前活跃的Dify API密钥
const apiKey = getDifyAPIKey();

// 重新加载API密钥
await loadAPIKeys();
```

**密钥获取优先级**：

1. 后端API获取的活跃Dify密钥
2. 环境变量 `VITE_DIFY_API_KEY`
3. 硬编码的默认密钥（最后备用）
