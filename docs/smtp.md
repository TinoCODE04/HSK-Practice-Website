# SMTP 邮件配置与验证

[文档导航](README.md) · [账号流程](google-oauth.md) · [环境变量](configuration.md)

## SMTP 在本项目中的作用

SMTP 是应用将邮件交给发件服务的方式。本项目用 Nodemailer 发送注册邮箱验证、改邮箱确认/验证、设置密码及找回密码邮件。它不负责接收用户邮件，也不是 Google OAuth 登录。

| 字段/角色   | 含义                                       |
| ----------- | ------------------------------------------ |
| `SMTP_USER` | 网站使用的发件服务认证账号                 |
| `SMTP_PASS` | 该发件账号的 SMTP 凭据                     |
| `MAIL_FROM` | 收件人看到的发件地址，必须是服务允许的地址 |
| 注册邮箱    | 用户自己填写并拥有的收件地址               |

管理员可以使用自己的 Gmail 作为网站发件账号，但其他用户的验证邮件会寄到**各自注册时填写的邮箱**。用户不需要登录管理员邮箱，也不应把自己的邮箱密码交给网站。服务器的 `to` 使用认证流程提供的目标用户地址。

## Gmail 配置步骤

本项目当前的邮件认证实现是 SMTP 用户名/密码。Gmail 如允许使用应用专用密码，可按以下方式配置；受组织政策限制的账号可改用其他支持相同 SMTP 认证方式的服务。

1. 为用于发件的 Google 账号开启两步验证。
2. 打开 [Google 应用专用密码](https://myaccount.google.com/apppasswords)，创建用于本网站的专用密码。
3. 在本地环境文件或 Vercel 私密配置中保存，去除展示时的分组空格。不要使用普通 Google 登录密码。
4. 填入下面五项变量。

```dotenv
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your-sender@gmail.com
SMTP_PASS=YOUR_GOOGLE_APP_PASSWORD
MAIL_FROM=your-sender@gmail.com
```

这里的地址是示例，替换为你自己的实际发件账号。使用相同发件地址最容易避免未授权发件人问题；如使用别名或独立发件域名，应先按服务要求验证。

Google 的应用专用密码需要开启两步验证，部分组织账号、仅安全密钥验证或高级保护账号可能不提供该入口；修改 Google 普通密码后可能需要重新生成应用专用密码。以 [Google 官方说明](https://support.google.com/accounts/answer/185833?hl=zh-Hans)为准。

## 支持的端口

| `SMTP_PORT` | 当前代码行为                      |
| ----------- | --------------------------------- |
| `465`       | 从连接开始使用 TLS，`secure=true` |
| `587`       | STARTTLS，`requireTLS=true`       |

本项目仅接受这两个端口，不需要另设 `SMTP_SECURE` 或 `SMTP_USE`。Google Client Secret、`BETTER_AUTH_SECRET` 与 `SMTP_PASS` 用途不同，不能互相替代。

如果使用其他 SMTP 供应商，替换其 host、端口、用户名、凭据和已获授权的发件地址。当前 `lib/auth-mail.ts` 没有实现邮件供应商 HTTP API 或 SMTP OAuth2；不能只填一个 API Key 就假定兼容。

## 本地与 Vercel

本地：将五项变量加入 `.env.local`，保存后重启网站。

线上：在 Vercel 当前项目的 Environment Variables 中添加五项，选择实际运行所需的 Production/Preview 环境，再创建新部署。不要将正式站 `BETTER_AUTH_URL` 改为本机地址；邮件验证链接的域名来自当前应用环境。

Google OAuth 登录与 SMTP 独立。没有 SMTP 时，Google 可以正常登录；本项目邮箱密码功能会显示不可用。`/api/account/config` 中的 `email=true` 仅表示五项配置存在，不等于已测试投递。

## 验证方法

1. 使用自己能访问收件箱的真实邮箱，在 HSK 注册一个测试账号。
2. 检查应用日志中是否出现 SMTP/DNS/认证错误。
3. 到该注册邮箱查看收件箱及垃圾邮件，确认发件人、收件人、链接域名都正确。
4. 点击验证链接并登录。
5. 再测试 Forgot password，确认重置邮件和链接可用。

本地发出的 `127.0.0.1` 链接应在运行网站的同一台电脑打开。正式用户收到的链接应指向正式 HTTPS 网站，不应是管理员电脑地址。

发信服务接受邮件不等于最终进入收件箱。注册返回成功也可能伴随后台发送错误；应以真实收信与验证完成为准。

## 常见故障

| 报错/现象                                        | 排查顺序                                                                       |
| ------------------------------------------------ | ------------------------------------------------------------------------------ |
| `DNS lookup ... timed out` / `EDNS` / `ETIMEOUT` | 检查 SMTP_HOST、网络 DNS、代理/防火墙和端口可达性；重启应用后重新申请邮件      |
| `EAUTH` / 535                                    | 检查完整发件账号、应用专用密码是否正确或已撤销；确认没有填普通登录密码         |
| 没收到邮件                                       | 查注册邮箱是否真实、垃圾邮件、应用后台错误和服务投递记录                       |
| 所有人似乎都收到管理员邮箱                       | 检查注册时是否一直填写管理员地址；`MAIL_FROM` 是发件人，不能拿它当注册收件地址 |
| 链接打开后还是旧邮箱                             | 改邮箱流程有旧邮箱确认和新邮箱验证两个步骤，按页面提示继续                     |
| 线上链接指向 `127.0.0.1`                         | 修正 Production 的 `BETTER_AUTH_URL` 并重新部署，重新申请邮件                  |

可以只检查网络连接，不发送邮件：

```powershell
Resolve-DnsName smtp.gmail.com
Test-NetConnection smtp.gmail.com -Port 465
```

网络测试成功不证明凭据或投递有效。不要在排错输出中打印 `.env.local`、应用专用密码或完整验证链接。

## 发件服务选择

Gmail 适合当前少量测试和个人使用，但受其发信政策和额度约束。用户量增长时可切换专门的事务邮件 SMTP 服务，配置已验证的发件域名及服务要求的 DNS 记录。额度、价格和可用政策以供应商当前说明为准。

参考：[Google 应用专用密码](https://support.google.com/accounts/answer/185833?hl=zh-Hans)、[Gmail SMTP 连接](https://developers.google.com/workspace/gmail/imap/imap-smtp)。
