# 账号流程与 Google OAuth

[文档导航](README.md) · [SMTP](smtp.md) · [环境变量](configuration.md) · [上线](vercel-deployment.md)

## 先理解账号关系

本项目的 **Better Auth** 是运行在 Next.js 服务端的认证库，负责账号、密码哈希、邮箱验证、会话、第三方登录及限流。它将本项目账号写入 PostgreSQL 的 `public.hsk_*` 表。

| 操作                      | 实际含义                                                   |
| ------------------------- | ---------------------------------------------------------- |
| 在 HSK 注册邮箱密码账号   | 在 HSK 数据库中创建用户，并验证你能收到该邮箱的邮件        |
| 使用 Continue with Google | 跳转 Google，由 Google 确认身份，再回到 HSK 创建或登录账号 |
| 配置网站 SMTP             | 允许网站向注册用户发验证/重置邮件                          |
| Neon 控制台里的托管 Auth  | 独立产品，本项目没有将其作为认证入口                       |

在 HSK 输入一个 `@gmail.com` 地址注册，**不会创建 Gmail 邮箱或 Google 账号**。HSK 密码不能用于登录 Google。注册邮箱必须是用户已经拥有且能够收信的真实邮箱。

## 邮箱密码账号流程

前提：应用认证配置、账号表和五项 SMTP 变量已就绪。

1. 打开 `/register`，填写用户名、邮箱、密码和确认密码。
2. 用户名停止输入约 350ms 后检查可用性；重复时即时提示。最终是否唯一仍由服务端确定。
3. 用户名归一化后要求 3–24 个汉字/字母、数字、下划线或短横线；大小写及全角差异不用于区分账号。
4. 密码要求 10–128 字符；Weak/Fair/Strong/Very strong 是浏览器本地的辅助提示，不是额外强制组合规则。
5. 网站向**注册用户填写的邮箱**发送验证链接。
6. 用户打开自己的收件箱，点击验证链接，再回 HSK 登录。
7. 密码登录需要同时填写对应的用户名、邮箱和本站密码。

没有收到邮件时先查垃圾邮件、SMTP 日志与收件地址。注册请求返回成功，不等于后台邮件投递一定成功。普通用户不需要让网站管理员替他点击验证链接。

## 创建 Google Web OAuth 客户端

Google Cloud 界面名称可能调整；本项目使用 **Web application** 类型客户端。官方回调约定见 [Better Auth Google 文档](https://better-auth.com/docs/authentication/google)。

1. 进入 [Google Cloud Console](https://console.cloud.google.com/)，选择本网站项目。
2. 打开 Google Auth Platform，完成应用名称、支持邮箱、联系信息与受众配置。
3. 完成 OAuth 应用配置后，继续进入 **Clients → Create client**。仅看到 “OAuth configuration created” 不代表已创建客户端 ID。
4. Application type 选择 **Web application**，名称可填 `HSK Study Web`。
5. 填入下表的 Origin 与 Redirect URI，然后创建客户端。
6. 将 Client ID 与 Client Secret 保存到对应环境变量，不放入前端代码或 GitHub。

### Authorized JavaScript origins

Origin 只有协议、主机名及可选端口，不加页面路径：

```text
http://127.0.0.1:3000
https://hskstudy.vercel.app
```

### Authorized redirect URIs

必须使用服务端实际的 Google 回调路径：

```text
http://127.0.0.1:3000/api/auth/callback/google
https://hskstudy.vercel.app/api/auth/callback/google
```

正式域名为本项目示例；换域名时替换为你的域名。可以为开发与生产使用不同客户端，也可以在同一 Web 客户端中登记两套准确地址。

本项目本地启动固定用 `127.0.0.1`。Google 官方示例里的 `localhost` 不会自动替代它；如确需使用 `localhost`，需要统一应用 URL、访问地址、Origin 和回调。

### 环境变量

本地 `.env.local`：

```dotenv
BETTER_AUTH_URL=http://127.0.0.1:3000
GOOGLE_CLIENT_ID=YOUR_CLIENT_ID.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=YOUR_GOOGLE_CLIENT_SECRET
```

Vercel Production：

```dotenv
BETTER_AUTH_URL=https://hskstudy.vercel.app
GOOGLE_CLIENT_ID=YOUR_PRODUCTION_CLIENT_ID.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=YOUR_PRODUCTION_CLIENT_SECRET
```

`BETTER_AUTH_SECRET` 和 `DATABASE_URL` 也必须有效。改本地变量后重启；改 Vercel 变量后重新部署。

## 受众与正式开放

在 Audience 中按当前控制台要求配置测试用户或正式发布。测试状态下，应使用已获允许的账号验收；要向其他人开放，需处理发布状态及控制台要求的应用资料。是否需要额外验证取决于应用配置、授权范围和 Google 的要求，不应直接保证“发布后任何账号都能使用”。

Preview 域名不是正式域名。预览若也要 Google 登录，必须为该环境配置准确的应用 URL 和回调，不通过修改正式环境 URL 来临时绕过错误。

## 首次登录与同邮箱绑定

- Google 新用户首次授权成功后，在 HSK 数据库创建账号，自动得到内部唯一用户名。
- 可到个人资料查看/修改用户名。Google 显示姓名与 HSK 登录用户名不是同一个字段。
- 已有邮箱账号不会仅因邮箱相同就隐式合并 Google 身份。先用原方式登录，再到账号页面显式绑定 Google。
- Google 账号首次创建时可能没有本站密码。要改用邮箱密码登录，先通过已验证邮箱的设置密码邮件完成本站密码设置。
- 数据库账号 ID 关联学习记录；改用户名或绑定方式不会为同一 HSK 用户重新分配学习记录。

## 解绑 Google

进入右上角账号菜单 → 个人资料 → 关联账号 → 解除绑定。

解绑要求：当前邮箱已验证、已设置可用的本站密码、邮件登录能力可用，并输入当前本站密码；认证库还会检查会话新鲜度与最后一种登录方式保护。尚未设置密码时，先用页面提供的邮件流程设置。解绑保留当前账号与学习记录，之后可以重新显式绑定。

这是 HSK 账号中的登录方式解绑，不是删除 Google Cloud OAuth 客户端，也不是删除 Gmail 账号。

## 改邮箱与找回密码

改邮箱需要先在当前邮箱确认，再到新邮箱验证。在两个步骤完成前，页面可能仍显示原邮箱；不要把“链接已处理”理解为新邮箱已经生效。查看最终当前邮箱，并按提示继续到新收件箱操作。

忘记密码在登录页选择 Forgot password，填写已注册邮箱，打开该用户自己的重置邮件。成功重置后使用 HSK 新密码登录；Google 自己的密码不会因此改变。

## 验收与常见错误

| 现象                            | 检查                                                                                                   |
| ------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `Google sign-in is unavailable` | ID/Secret 是否成对存在；是否重启或重新部署                                                             |
| `400: redirect_uri_mismatch`    | 打开 Google 错误详情，逐字核对实际 `redirect_uri` 与客户端列表；确认修改的是应用使用的同一个 Client ID |
| Google 提示密码不正确或验证码   | 当前是在 Google 登录页，应使用 Google 账号密码；验证码由 Google 决定，不是 HSK 邮箱验证                |
| `account_not_linked`            | 用已有方式登录 HSK，再显式绑定 Google                                                                  |
| Google 登录后没有原来的本地记录 | 本地数据库与 Neon 是不同账号库；也应确认登录的是同一 HSK 账号                                          |
| 验证链接失效                    | 重新申请，使用最新邮件，并核对运行环境 URL 和认证密钥                                                  |

真实 Google 授权要用真实账号手动验收；本地模拟认证测试不能替代这一检查。参考：[Better Auth Google](https://better-auth.com/docs/authentication/google)。
