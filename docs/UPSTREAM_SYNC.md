# 升级、验证与回退

## 当前基线

后端来自 MarSeventh/CloudFlare-ImgBed v2.7.9，前端来自 MarSeventh/Sanyue-ImgHub v2.7.9。imgFront 维护前端源码，imgBed 的 frontend 子树供 Pages 构建。两边的前端 Git 树须一致。生产分支为 main。

## 后续升级

1. 记录两个仓库、线上部署与环境绑定版本。在新候选分支引入相同版本的上游前后端，对照 [定制与接口](CUSTOMIZATIONS.md) 逐项接入。保留本项目构建方式和工作流。不得把生产密钥、登录口令、文件元数据写入 Git。
2. 在前端执行 npm ci、npm test、npm run build。同步 frontend 子树，核实树哈希。后端根目录执行 npm ci、npm test、node --test test/preview-custom.test.mjs、npm run test:server、npx wrangler pages functions build 和 npm run build。
3. 预览绑定独立 KV、登录密钥和 AI_CONFIG_SECRET，确认与生产 namespace ID 不同。预览分支启用 IMGBED_PREVIEW_KV=1。检查用户及管理员登录、频道隔离、上传及超限、范围读取、删除、联合命名和回退。桌面、手机分别检查登录、上传设置、智能设置和保存按钮。
4. 升级生产前单独确认 568 条历史 Telegram 记录的旧站可读性与渠道归属。核对 WebDAV、访问控制、缓存、上传脚本和实际存储渠道。生产继续沿用原有域名与文件 ID。先备份配置及索引，移除旧配置中指定的背景覆盖项，逐项审核其他显式覆盖。使用独立生产加密密钥重新配置 AI。确认 Cpolar 调用方已适配登录要求。
5. 经站点所有者检查预览并批准后再安排生产切换。生产不得开启预览模拟器。先在副本上验证旧版能读取新版写入的记录。切换后抽查原链接、登录、上传、下载和 WebDAV。出现回归暂停写入并回退到记录的旧部署，核对切换期间新增文件和索引，再按需恢复配置。避免用旧 KV 快照覆盖切换后新增数据。

本次只交付隔离预览，以上生产操作均未执行。
