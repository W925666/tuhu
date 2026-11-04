/**
 * 途虎养车 - 每日签到（新版接口）
 * 
 * [MITM]
 * hostname = api.tuhu.cn, cl-gateway.tuhu.cn
 * 
 * [Script]
 * http-request https:\/\/api\.tuhu\.cn\/User\/GetMemberSignInInfoAsync tag=途虎养车#, script-path=https://raw.githubusercontent.com/W925666/Scripts/main/tuhu.js, requires-body=0
 * http-request https:\/\/cl-gateway\.tuhu\.cn\/cl-common-api\/api\/dailyCheckIn\/userCheckIn tag=途虎养车#, script-path=https://raw.githubusercontent.com/W925666/Scripts/main/tuhu.js, requires-body=0
 * cron "17 7 * * *" script-path=https://raw.githubusercontent.com/W925666/Scripts/main/tuhu.js, tag=途虎养车, enable=true
 * 
 * @hostname api.tuhu.cn, cl-gateway.tuhu.cn
 * @cron 17 7 * * *
 * 
 * 适配：途虎养车小程序（微信）新版后端
 * 环境：Loon（也兼容 Surge / Quantumult X / Shadowrocket）
 * 
 * 抓取逻辑：打开小程序积分/任务页，MITM 重写抓取请求头
 *   - Authorization  -> token
 *   - x-s-tk         -> 签名
 * 
 * 签到链路（新版）：
 *   1. GET  api.tuhu.cn/User/GetMemberSignInInfoAsync?channel=wxapp  查签到状态
 *   2. POST cl-gateway.tuhu.cn/cl-common-api/api/dailyCheckIn/userCheckIn  执行签到
 *   3. POST api.tuhu.cn/user/SelectUserIntegralByUserId  查积分
 * 
 * 数据存储 key：
 *   tuhu_token    -> Authorization（带 Bearer）
 *   tuhu_xstk     -> x-s-tk
 */

const $ = new Env('途虎养车');

// ===== 配置 =====
$.is_debug = ($.isNode() ? process.env['IS_DEBUG'] : $.getdata('is_debug')) || 'false';
$.tokenArr = $.toObj($.getdata('tuhu_token')) || [];   // 多账号 token 数组
$.xstkArr  = $.toObj($.getdata('tuhu_xstk'))  || [];   // 多账号 x-s-tk 数组

// 抓包时命中的请求（用于识别哪些请求要抓）
const HOOK_PATHS = [
  '/cl-common-api/api/dailyCheckIn/userCheckIn',
  '/cl-common-api/api/member/getSignInInfo',
  '/User/GetMemberSignInInfoAsync',
  '/user/SelectUserIntegralByUserId',
];

$.messages = [];

// ===== 主函数 =====
async function main() {
  if (!$.tokenArr.length) {
    throw new Error('未找到 Token，请先打开途虎养车小程序，进入【会员】或【积分】页面完成抓取 ❌');
  }

  $.log(`找到 ${$.tokenArr.length} 个 Token 变量 ✅`);

  for (let i = 0; i < $.tokenArr.length; i++) {
    $.log(`----- 账号 [${i + 1}] 开始执行 -----`);
    $.token = $.tokenArr[i].startsWith('Bearer ') ? $.tokenArr[i] : 'Bearer ' + $.tokenArr[i];
    $.xstk  = $.xstkArr[i] || '';
    $.is_login = true;

    // 查签到状态
    const signInfo = await getSignInInfo();
    if (!$.is_login) continue;

    // 判断今天是否已签到
    if (signInfo && signInfo.SignInStatus === true) {
      $.log(`今日已签到，跳过 ✅`);
    } else {
      await doCheckIn();
    }

    // 查积分
    await getIntegral();
  }
  $.log(`----- 所有账号执行完成 -----`);
}

// ===== 查签到状态 =====
async function getSignInInfo() {
  const options = {
    url: `https://api.tuhu.cn/User/GetMemberSignInInfoAsync?channel=wxapp`,
    headers: commonHeaders(),
  };
  const result = await Request(options);
  if (result && result.Code == '1') {
    const status = result.SignInStatus === true ? '已签到' : '未签到';
    $.log(`签到状态: ${status}，连续 ${result.ContinuousDays || 0} 天`);
    return result;
  } else {
    if (/token/i.test($.toStr(result)) && /无效|过期|失效/i.test($.toStr(result))) {
      $.is_login = false;
      $.log(`Token 失效 ❌ ${$.toStr(result)}`);
    } else {
      $.log(`查询签到状态失败: ${$.toStr(result)}`);
    }
    return null;
  }
}

// ===== 执行签到 =====
async function doCheckIn() {
  const options = {
    url: `https://cl-gateway.tuhu.cn/cl-common-api/api/dailyCheckIn/userCheckIn`,
    headers: {
      ...commonHeaders(),
      'channel': 'wechat-miniprogram',
      'authType': 'oauth',
      'Content-Type': 'application/json',
    },
    body: $.toStr({ channel: 'wxapp' }),
  };
  const result = await Request(options);
  if (result && result.code == '10000') {
    const d = result.data || {};
    $.log(`✅ 签到成功，+${d.rewardIntegral || 0} 积分，连续 ${d.continuousDays || 0} 天`);
  } else {
    $.log(`❌ 签到失败: ${$.toStr(result)}`);
  }
}

// ===== 查积分 =====
async function getIntegral() {
  const options = {
    url: `https://api.tuhu.cn/user/SelectUserIntegralByUserId`,
    headers: {
      ...commonHeaders(),
      'Content-Type': 'application/json',
    },
    body: $.toStr({ channel: 'wx_app' }),
  };
  const result = await Request(options);
  if (result && result.Code == '1') {
    $.log(`当前积分: ${result.UserIntegral} 分`);
  } else {
    $.log(`❌ 积分查询失败: ${$.toStr(result)}`);
  }
}

// ===== 通用请求头 =====
function commonHeaders() {
  const h = {
    'Authorization': $.token,
    'Content-Type': 'application/json',
    'api_level': '2',
    'vehicleClass': 'CAR',
  };
  if ($.xstk) h['x-s-tk'] = $.xstk;
  return h;
}

// ===== 抓取（重写触发）=====
function GetCookie() {
  try {
    const headers = ObjectKeys2LowerCase($request.headers);
    const url = $request.url || '';

    // 只在命中的接口上抓
    if (!HOOK_PATHS.some(p => url.includes(p))) {
      $.log(`非目标请求，跳过: ${url}`);
      $.done();
      return;
    }

    const newToken = headers['authorization'];
    const newXstk  = headers['x-s-tk'];

    if (!newToken) {
      $.log('未捕获到 Authorization ❌');
      $.done();
      return;
    }

    // 判断是否需要新增
    const tokenKey = newToken.startsWith('Bearer ') ? newToken : newToken;
    if (!$.tokenArr.includes(tokenKey)) {
      $.tokenArr.push(tokenKey);
      $.setdata($.toStr($.tokenArr), 'tuhu_token');
      $.log(`新增 Token: ${tokenKey}`);
    } else {
      $.log(`Token 已存在，无需更新`);
    }

    // 更新 x-s-tk（按 token 下标对应）
    const idx = $.tokenArr.indexOf(tokenKey);
    if (newXstk) {
      $.xstkArr[idx] = newXstk;
      $.setdata($.toStr($.xstkArr), 'tuhu_xstk');
      $.log(`更新 x-s-tk: ${newXstk.slice(0, 20)}...`);
    }

    $.msg($.name, '', `Token 获取成功 🎉`);
  } catch (e) {
    $.log('❌ 抓取失败');
    $.logErr(e);
  }
  $.done();
}

// ===== 脚本入口 =====
if (typeof $request !== 'undefined') {
  GetCookie();
  // GetCookie 内部已 done，这里不再重复
} else {
  !(async () => {
    await main();
  })()
    .catch(e => $.messages.push(e.message || e) && $.logErr(e))
    .finally(async () => {
      await sendMsg($.messages.join('\n').trim());
      $.done();
    });
}

// ===== 工具函数 =====
function ObjectKeys2LowerCase(obj) {
  const _lower = Object.fromEntries(Object.entries(obj).map(([k, v]) => [k.toLowerCase(), v]));
  return new Proxy(_lower, {
    get: (t, p) => Reflect.get(t, p.toLowerCase()),
    set: (t, p, v) => Reflect.set(t, p.toLowerCase(), v),
  });
}

async function Request(options) {
  try {
    options = options.url ? options : { url: options };
    const method = options.method || (('body' in options) ? 'post' : 'get');
    const respType = options.respType || 'body';
    const timeout = options.timeout || 15e3;
    const http = [
      new Promise((_, rej) => setTimeout(() => rej(`请求超时: ${options.url}`), timeout)),
      new Promise((res, rej) => {
        $[method.toLowerCase()](options, (err, resp, data) => {
          if (err) { $.log($.toStr(err)); rej(err); return; }
          res($.toObj(resp && resp[respType], resp && resp[respType]));
        });
      }),
    ];
    return await Promise.race(http);
  } catch (e) {
    $.logErr(e);
    return null;
  }
}

async function sendMsg(message) {
  if (!message) return;
  try {
    if ($.isNode()) {
      try { var notify = require('./sendNotify'); } catch (e) { var notify = require('./utils/sendNotify'); }
      await notify.sendNotify($.name, message);
    } else {
      $.msg($.name, '', message);
    }
  } catch (e) {
    $.log(`\n\n----- ${$.name} -----\n${message}`);
  }
}

// ===== Env 运行时（精简版）=====
function Env(name) {
  return new class {
    constructor(n) { this.name = n; this.logs = []; this.isMute = false; this.isMuteLog = false; this.logSeparator = '\n'; }
    isNode() { return typeof process !== 'undefined' && !!process.versions && !!process.versions.node; }
    getdata(k) { return this.getval(k); }
    setdata(v, k) { return this.setval(v, k); }
    getval(k) {
      switch (this.getEnv()) {
        case 'Surge': case 'Loon': case 'Stash': case 'Shadowrocket': return $persistentStore.read(k);
        case 'Quantumult X': return $prefs.valueForKey(k);
        case 'Node.js': this.data = this.loaddata(); return this.data[k];
        default: return (this.data && this.data[k]) || null;
      }
    }
    setval(v, k) {
      switch (this.getEnv()) {
        case 'Surge': case 'Loon': case 'Stash': case 'Shadowrocket': return $persistentStore.write(v, k);
        case 'Quantumult X': return $prefs.setValueForKey(v, k);
        case 'Node.js': this.data = this.loaddata(); this.data[k] = v; this.writedata(); return true;
        default: return (this.data && (this.data[k] = v)) || null;
      }
    }
    loaddata() { try { return JSON.parse(require('fs').readFileSync('./tuhu_data.json', 'utf8')); } catch (e) { return {}; } }
    writedata() { require('fs').writeFileSync('./tuhu_data.json', JSON.stringify(this.data)); }
    getEnv() {
      if (typeof $task !== 'undefined') return 'Quantumult X';
      if (typeof $loon !== 'undefined') return 'Loon';
      if (typeof $httpClient !== 'undefined' && typeof $persistentStore !== 'undefined') return 'Surge';
      if (typeof $rocket !== 'undefined') return 'Shadowrocket';
      if (typeof $httpClient !== 'undefined' && typeof $done !== 'undefined') return 'Stash';
      return 'Node.js';
    }
    toStr(v) { try { return typeof v === 'string' ? v : JSON.stringify(v); } catch (e) { return String(v); } }
    toObj(v, d) { if (!v) return d || null; try { return JSON.parse(v); } catch (e) { return d || null; } }
    msg(n = this.name, s = '', b = '') { if (!this.isMute) { try { $notification.post(n, s, b); } catch (e) {} } }
    log(...a) { a.length && (this.logs = [...this.logs, ...a]); console.log(a.join(this.logSeparator)); }
    logErr(e) { this.log('❗️' + this.name + ' 错误: ' + (e && e.stack || e)); }
    get(t, cb = () => {}) {
      const env = this.getEnv();
      if (env === 'Quantumult X') { $task.fetch(t).then(r => cb(null, r, r.body), e => cb(e && e.error, null, null)); return; }
      if (env === 'Node.js') { const got = require('got'); got(t).then(r => cb(null, r, r.body), e => cb(e, e.response, e.response && e.response.body)); return; }
      $httpClient.get(t, (e, r, b) => cb(e, r, b));
    }
    post(t, cb = () => {}) {
      const env = this.getEnv();
      if (env === 'Quantumult X') { t.method = 'POST'; $task.fetch(t).then(r => cb(null, r, r.body), e => cb(e && e.error, null, null)); return; }
      if (env === 'Node.js') { const got = require('got'); got.post(t).then(r => cb(null, r, r.body), e => cb(e, e.response, e.response && e.response.body)); return; }
      $httpClient.post(t, (e, r, b) => cb(e, r, b));
    }
    done(v = {}) { const s = ((new Date()).getTime()) / 1e3; this.log(`🔔${this.name} 结束! 🕛 ${s} 秒`); if (typeof $done !== 'undefined') $done(v); else if (this.isNode()) process.exit(0); }
  }(name);
}
