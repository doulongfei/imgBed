# ImgBed v2.7.9 预览

前后端基线为 MarSeventh 发布的 v2.7.9。frontend 对应 doulongfei/imgFront 的 12fa806，使用自编译 dist。Pages 的生产分支保持 main，候选分支为 upgrade/v2.7.9-preview。

预览专用的 IMGBED_PREVIEW_KV=1 仅适用于本地和本项目的预览子域。单文件上限 2 MiB，使用独立 img_url KV 模拟对象存储。界面上的 R2 代表模拟适配器。不要在这个环境填入生产凭据。普通上传、读取、范围读取和删除可测试，分片、真实云渠道和存储迁移不属于该模拟器。仅上传可公开的测试内容。

进入 /systemConfig 设置视觉模型。AI 命名与标签独立开关，命名对 JPEG、PNG、WebP 生成最大边 512px 的 JPEG 缩略图。尺寸未知、超过 1200 万像素或 12 MiB、模型未配置及失败时使用备用命名。保留默认相对 src 和绝对 url。旧 others.aiNaming 保留在服务端，尚未导入真实凭据。

本地验证可执行 npm ci、npm run build、node --test test/preview-custom.test.mjs 和 npx wrangler pages functions build。前端在 frontend 中执行 npm test。生产前另行完成历史 Telegram 文件归属核查、旧配置迁移、WebDAV 及回滚演练。额外的 cpolar、test、vpn 接口留在原分支，不在预览中开放。
