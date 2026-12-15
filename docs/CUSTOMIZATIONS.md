# 图床定制与接口约定

## 页面与上传

| 模块 | 行为 | 主要实现 |
| --- | --- | --- |
| 个人展示 | 标题 lfdou的图床，所有者 lfdou，简体中文，Logo 和标题指向个人仓库，保留个人主页配置，默认隐藏页脚 | functions/utils/custom/branding.js、functions/api/manage/sysConfig/page.js、frontend 中的入口、登录和上传页 |
| 背景 | 沿用新版默认值。升级时不导入旧的 Bing 背景和 30 秒轮播项 | 网页设置 |
| 上传 | 默认返回数组。src 默认相对，returnFormat=full 时绝对。url 为当前站绝对地址。可选 publicUrl 和 expiresAt 由原逻辑决定 | functions/upload/uploadTools.js、index.js、chunkUpload.js、huggingface/commitUpload.js |
| 预览 | IMGBED_PREVIEW_KV=1 配合预览域名检查，img_url 指向独立 KV。模拟对象使用 manage@preview@objects@ 前缀，不出现在文件列表 | functions/_middleware.js、functions/utils/previewKV.js |

个人信息默认值可通过 USER_CONFIG 和管理员网页设置覆盖。预览不继承生产 urlPrefix。升级前检查现有网页设置中显式覆盖的项目。

## 智能设置与图片试运行

进入 /systemConfig#ai 可切换「功能设置」「模型与服务」「高级设置」。跨页签共享一份草稿，点击保存后生效。上传请求数按当前草稿中的自动命名、自动打标和模型设置估算，适用于符合条件的单张图片。

- 首次配置先添加供应商和视觉模型，将模型设为默认，或在两项功能中分别指定。已有配置中显式的 modelId 保留。空 modelId 跟随 defaultVisionModelId，失效时不会切换到其他供应商。修改服务地址需重新输入密钥。
- 连接测试使用文本请求。图片试运行 POST /api/manage/ai/test?type=image 需要管理员权限，可以在保存或启用前单独测试命名、标签或两者。试运行明确选择两项时，即使关闭了上传自动打标，也会测试两项。仅发送浏览器生成的 JPEG 预览图和当前草稿，不创建文件记录、不修改配置或版本号。供应商可能计费。
- 高级设置共用 imageInput.maxEdge（256–1024）和 quality（20–90）。命名单次超时和尝试次数只保存一份。界面显示秒，服务端使用毫秒。管理端试运行和文件建议的 JPEG 预览上限为 256 KiB，必要时降低质量。

配置保存在 manage@sysConfig@ai 的 image.name 和 image.tags 能力下。供应商、视觉模型、连接测试、API Key 加密和超时控制共用新版实现。只向上传页公开 aiNamingAvailable、aiAutoNameOnUpload 和 aiAutoTagOnUpload 三个布尔值。旧 others.aiNaming 不参与推理，保存其他设置时保留原始记录，避免破坏回退。

- 网页设置和上传弹窗仅保留 default、index、origin、short。旧网页配置与浏览器偏好中的 ai 按 default 读取。网页单文件上传附加 `namingPolicy=auto`，开启 image.name.autoNameOnUpload 后自动命名，关闭、文件不支持或生成失败时使用网页选定的普通命名规则。
- 兼容旧 API。未带新参数时，未指定命名或指定 default 继续跟随自动开关，显式 `uploadNameType=ai` 可在自动命名关闭时请求已启用的智能命名，旧 fallbackNameType 继续生效。origin（含 WebDAV PUT）、index 和 short 沿用原规则。
- JPEG、PNG、WebP 限 12 MiB 和 1200 万像素，预览另受 2 MiB 限制。默认使用最大边 512 像素、质量 40 的 JPEG 缩略图。尺寸未知、非图片、模型不可用、超时或输出无效会走备用命名。
- 语言支持自动、中文和英文。名称主体上限 8 至 80 个字符，默认 48。扩展名取自上传文件，目录、重名编号沿用上游。FileName 为最终名称，OriginalFileName 保存原始文件名。KV 元数据较长时优先保留文件定位字段，可能省略原名并减少标签。
- 同一模型、启用上传自动标签和联合生成时发一个请求。合法空标签也是成功结果。无效标签保留名称。联合请求超时或失败时按备用规则命名，跳过后台补标和重试，避免重复调用。不同模型各自执行。独立自动打标与命名共用缩略图规则。无法生成时默认跳过自动打标。仅在手动开启 imageInput.allowOriginalFallback 后，允许独立打标回退到不超过 20 MiB 的原图，包括 GIF 和 AVIF。
- 管理端 POST /api/manage/ai/tags?capability=name 复用原来的鉴权、文件检查、预览图和批次上限。返回建议名称主体，前端补扩展名。仅显式保存时更新 FileName，保持文件 ID 和 URL。取消和切换文件时终止请求。

## 自定义 API

| GET 路径 | 调用方式 | 行为 |
| --- | --- | --- |
| /api/cpolar、/api/test | 管理员会话，服务端配置 CPOLAR_NAME 与 CPOLAR_PWD | 共用 Pages HTMLRewriter 解析器和单次请求的 Cookie。返回包含 name、region、localAddress、createdAt、url 的 JSON 数组。未登录 401，旧查询凭据 dou/n/p 返回 400，未配置 503，上游异常 502。旧匿名脚本需要调整 |
| /api/vpn | sub 为数字，默认 0。type=v2ray 返回 txt，其余为 yaml | 固定上游，按 UTC 当日拼接年份和日期。参数非法 400，外部源不可用沿用空正文。未验证第三方内容，使用前自行核对 |

预览没有导入生产凭据。测试使用本地示例响应，未验证真实供应商可用性或 Cpolar 网页结构的后续变化。
