# 途虎养车签到

途虎养车小程序每日签到脚本，自动领取积分。适配新版后端接口。

## 功能

- 自动抓取 `Authorization`（Token）+ `x-s-tk`（签名），打开小程序【会员/积分】页即可完成
- 每日自动签到，+2 积分
- 查询积分余额
- 支持多账号
- 兼容 Loon / Surge / Quantumult X / Stash / Shadowrocket / Node.js

## 导入方式

### Loon（推荐）

插件订阅地址：

```
https://raw.githubusercontent.com/W925666/tuhu/main/tuhu.plugin
```

Loon → 插件 → 添加 → 从 URL 导入，粘贴上面的链接。

导入后自动生成：

- **MITM**：`api.tuhu.cn`、`cl-gateway.tuhu.cn`
- **重写**（抓 Token + x-s-tk）
- **定时任务**：每天 7:17 签到

### 手动配置

```ini
[MITM]
hostname = api.tuhu.cn, cl-gateway.tuhu.cn

[Script]
http-request https:\/\/api\.tuhu\.cn\/User\/GetMemberSignInInfoAsync tag=途虎养车#, script-path=https://raw.githubusercontent.com/W925666/tuhu/main/tuhu.js, requires-body=0
http-request https:\/\/cl-gateway\.tuhu\.cn\/cl-common-api\/api\/dailyCheckIn\/userCheckIn tag=途虎养车#, script-path=https://raw.githubusercontent.com/W925666/tuhu/main/tuhu.js, requires-body=0

cron "17 7 * * *" script-path=https://raw.githubusercontent.com/W925666/tuhu/main/tuhu.js, tag=途虎养车, enable=true
```

## 使用步骤

1. 装证书、信任证书，开启 MITM
2. 打开途虎养车小程序，进入【会员】或【积分/任务】页
3. 弹「Token 获取成功」即完成抓取
4. 每天 7:17 自动签到，也可手动触发

## 注意事项

- 需保持 MITM 生效，否则抓不到 Token
- `x-s-tk` 有效期未知，若签到报错，重新打开小程序抓取一次即可续期
- 本脚本仅供学习研究使用

## 免责声明

本脚本仅用于学习研究，请勿用于任何商业或非法目的。使用产生的任何后果由使用者自行承担。
