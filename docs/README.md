# 文档中心

[返回项目 README](../README.md)

本文档以当前仓库实现为准。所有 PowerShell 命令默认在 `HSK Website` 仓库根目录执行；环境变量示例均为占位值。平台界面可能调整，相关文档附有官方参考链接。

## 按目标阅读

| 目标                         | 阅读顺序                                                                                                                            |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 在已配置电脑上打开网站       | [本地开发：日常启动](local-development.md#日常启动)                                                                                 |
| 新电脑安装                   | [本地开发](local-development.md) → [环境变量](configuration.md) → 选择 Google 或 SMTP 登录                                          |
| 配置 Google 登录             | [账号与 Google OAuth](google-oauth.md)                                                                                              |
| 配置邮箱注册、验证、找回密码 | [SMTP](smtp.md) → [账号流程](google-oauth.md#邮箱密码账号流程)                                                                      |
| 第一次上线                   | [Neon](neon-database.md) → [Google](google-oauth.md) → [SMTP](smtp.md) → [Blob](avatar-storage.md) → [Vercel](vercel-deployment.md) |
| 已上线，只更新功能           | [Vercel：日常发布](vercel-deployment.md#日常发布)；仅数据库结构变更时补执行迁移                                                     |
| 找不到头像文件               | [Blob 文件与目录](avatar-storage.md#文件命名与查找)                                                                                 |
| 运行测试、更新内容或排错     | [维护指南](maintenance.md)                                                                                                          |

## 当前部署组成

| 服务                | 保存或负责的内容                                   |
| ------------------- | -------------------------------------------------- |
| GitHub              | 源码、依赖锁文件、公共资料 JSON、文档              |
| Vercel              | Next.js 网站和服务端接口、部署环境变量             |
| Neon PostgreSQL     | 账号、会话、学习记录、公共资料、头像元数据         |
| Google OAuth        | 用户同意使用 Google 身份登录的授权                 |
| SMTP 服务           | 由系统向用户邮箱发送验证、改邮箱确认和密码重置邮件 |
| Vercel Private Blob | 用户上传并压缩后的头像文件                         |

## 专题与维护资料

- [环境变量和环境边界](configuration.md)
- [学习概览与计时](learning-overview.md)
- [词汇交互说明](vocabulary-redesign.md)
- [语法覆盖](grammar-coverage.md)、[成语覆盖](idioms-content-coverage.md)
- [考试指南覆盖](exam-guide-coverage.md)、[练习覆盖](practice-coverage.md)
- [资料与版本](sources-and-version.md)、[内容缺项](content-coverage.md)

`superpowers/plans/`、早期设计与验证记录描述当时的实施过程，不作为当前部署命令的优先来源。早期 Netlify 文档保留作历史参考；当前主部署路径是 Vercel + Neon + Better Auth + Private Blob。
