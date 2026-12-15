# lfdou 的图床 · v2.7.9 预览

预览分支为 `upgrade/v2.7.9-preview`，集成的 frontend 对应 [imgFront aed13a5](https://github.com/doulongfei/imgFront/commit/aed13a5bb0ee1172c3cfa7a0d3ad14b516baf4fc)。Pages 从 frontend 构建到根目录 dist。生产分支保持 main。

1. 使用独立的上传口令进入首页。右侧云朵按钮可打开上传设置。每个文件最多 2 MiB，界面的 R2 对应独立 KV 模拟存储。使用可公开的测试图片，完成后可到文件管理中删除。
2. 通过 /adminLogin 登录管理端。进入 /systemConfig#ai 检查功能设置、模型与服务、图片试运行和高级设置。模拟上传方式可观察预计请求次数，不改变真实的上传选择。预览初始没有 AI 供应商，上传页的 AI 选项会禁用。可使用独立测试供应商和支持图片的模型，开启 AI 总开关和命名后保存。仅测试命名时可以关闭标签识别。
3. 选择 AI 上传图片，检查文件名、重复编号和链接。在 /dashboard 的文件详情中点编辑，AI 建议名称只修改草稿。保存仅更改显示名。上传自动标签与命名选择相同模型并开启联合生成后，两项可共用一次推理。
4. /api/cpolar 与 /api/test 需要管理员会话，未配置单独账户时返回 503。/api/vpn 的内容取决于外部源当天是否可用。

预览不接入生产 Telegram、生产模型或真实存储。分片、大文件和历史数据迁移不在模拟范围内。详情见 [定制与接口](docs/CUSTOMIZATIONS.md) 和 [后续升级与回退](docs/UPSTREAM_SYNC.md)。
