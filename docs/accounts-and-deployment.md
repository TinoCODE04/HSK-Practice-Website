# 账号与部署文档入口

原综合说明已按主题整理，保留本文件以兼容已有链接。请使用以下文档，避免将早期实施日志中的配置状态当作当前运行状态。

| 主题                                   | 当前文档                              |
| -------------------------------------- | ------------------------------------- |
| 项目总览、技术栈与快速开始             | [README](../README.md)                |
| 启动、停止、重启与端口释放             | [本地开发](local-development.md)      |
| 全部环境变量与本地/云端隔离            | [配置说明](configuration.md)          |
| 邮箱账号、Google OAuth、绑定与解绑     | [账号与 Google 登录](google-oauth.md) |
| SMTP、Gmail 应用专用密码和验证邮件     | [SMTP 配置](smtp.md)                  |
| Neon 建表、首次导入与增量迁移          | [数据库维护](neon-database.md)        |
| GitHub 推送、Vercel 环境及上线顺序     | [Vercel 部署](vercel-deployment.md)   |
| 头像上传、Private Blob、命名及历史保留 | [头像存储](avatar-storage.md)         |
| 内容维护、测试、备份和排错             | [维护指南](maintenance.md)            |

本项目认证为 Next.js 中的 Better Auth + PostgreSQL；线上使用 Neon，图片使用 Vercel Private Blob。旧匿名浏览器记录不自动导入账号；本地与线上数据库也不会自动互相同步。

前往[文档中心](README.md)按使用场景选择阅读顺序。
