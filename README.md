# 途虎养车签到

途虎养车小程序每日签到脚本，自动领取积分。适配新版后端接口。

## 功能

- 自动抓取 `Authorization`（Token）+ `x-s-tk`（签名），打开小程序【会员/积分】页即可完成
- 每日自动签到，+2 积分
- 查询积分余额
- 支持多账号
- 兼容 Loon / Surge / Quantumult X / Stash / Shadowrocket / Node.js

## 各软件导入方式

### 1. Loon（插件）

插件订阅地址：

```
https://raw.githubusercontent.com/W925666/tuhu/main/tuhu.plugin
```

Loon → **插件** → **添加** → 从 URL 导入。

---

### 2. Surge（模块）

模块安装地址：

```
https://raw.githubusercontent.com/W925666/tuhu/main/tuhu.sgmodule
```

Surge → **模块** → **安装新模块** → 粘贴 URL。

---

### 3. Quantumult X（重写 + 任务）

**重写引用**（在 `[rewrite_remote]` 下添加）：

```
https://raw.githubusercontent.com/W925666/tuhu/main/tuhu.snippet, tag=途虎养车, enabled=true
```

**定时任务**（在 `[task_local]` 下添加）：

```
17 7 * * * https://raw.githubusercontent.com/W925666/tuhu/main/tuhu.js, tag=途虎养车, img-url=https://raw.githubusercontent.com/W925666/tuhu/main/tuhu.png, enabled=true
```

---

## 使用步骤

1. 开启 MITM 并信任证书
2. 打开途虎养车微信小程序，进入【会员】或【积分/任务】页
3. 弹出「Token 获取成功」通知即完成抓取
4. 每天 7:17 自动执行签到（亦可手动在客户端内运行测试）

## 注意事项

- 必须保持 MITM 处于启用状态，否则抓不到 Token
- `x-s-tk` 存在有效期，若后续提示签到失败或 Token 失效，重新打开一次小程序即可自动更新
- 本脚本仅供学习与交流使用
