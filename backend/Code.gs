/**
 * 喪屍老爸 × MIXCIN｜KPOP 隨播即跳報名後台（Google Apps Script）
 * 部署方式請見 README.md
 *
 * - 每場限額 CAPACITY 人，額滿自動拒絕
 * - 同一人不可重複報名：姓名＋出生年月日＋手機號碼三項皆相同視為同一人，兩場合計只能報一場
 * - 不設截止，額滿為止
 * - 使用 LockService 避免同時送出造成超額
 */

const SHEET_NAME = '報名名單';
const CAPACITY = 50;

const SESSIONS = {
  P1: 'KPOP 隨播即跳 P1｜13:30–13:40（12:30 前報到）',
  P2: 'KPOP 隨播即跳 P2｜14:20–14:30（13:20 前報到）'
};

const HEADERS = ['報名時間', '序號', '場次代碼', '場次', '姓名', '出生年月日', '手機', 'Email', 'IG 帳號', '狀態', '報到'];
// 欄位索引（0 起算）
const COL = { time: 0, ticket: 1, sid: 2, label: 3, name: 4, birth: 5, phone: 6, email: 7, ig: 8, status: 9, checkin: 10 };

/* ---------- 入口 ---------- */

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'counts';
  if (action === 'lookup') return json(lookup_(e.parameter.phone));
  return json({ ok: true, counts: counts_(), capacity: CAPACITY });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return json({ ok: false, code: 'BUSY', message: '目前報名人數眾多，請稍後再試。' });
  }
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    if (d.website) return json({ ok: false, code: 'INVALID' });           // 防機器人欄位

    const sid = String(d.session || '');
    const name = clean_(d.name, 30);
    const birth = normBirth_(d.birth);
    const phone = normPhone_(d.phone);
    const email = clean_(d.email, 80);
    const ig = clean_(d.ig, 40);

    if (!SESSIONS[sid] || name.length < 2 || !birth || !/^09\d{8}$/.test(phone)) {
      return json({ ok: false, code: 'INVALID' });
    }

    const sh = sheet_();
    const rows = active_(sh);

    const key = normName_(name);
    const dup = rows.some(r => normName_(r[COL.name]) === key && r[COL.birth] === birth && r[COL.phone] === phone);
    if (dup) return json({ ok: false, code: 'DUPLICATE' });

    const taken = rows.filter(r => r[COL.sid] === sid).length;
    if (taken >= CAPACITY) return json({ ok: false, code: 'FULL' });

    // 序號：場次代碼 + 流水號（含已取消者，避免序號重複）
    const all = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, HEADERS.length).getValues() : [];
    const seq = all.filter(r => String(r[COL.sid]) === sid).length + 1;
    const ticket = sid + '-' + ('00' + seq).slice(-3);

    sh.appendRow([new Date(), ticket, sid, SESSIONS[sid], name, "'" + birth, "'" + phone, email, ig, '已報名', '']);
    return json({ ok: true, ticket: ticket, session: sid });
  } catch (err) {
    return json({ ok: false, code: 'ERROR', message: '系統忙碌，請稍後再試。' });
  } finally {
    lock.releaseLock();
  }
}

/* ---------- 工具 ---------- */

function lookup_(raw) {
  const phone = normPhone_(raw);
  if (!/^09\d{8}$/.test(phone)) return { ok: false, code: 'INVALID' };
  const items = active_(sheet_()).filter(x => x[COL.phone] === phone).map(r => {
    const n = String(r[COL.name]);
    const masked = n.length <= 1 ? n : n[0] + '○'.repeat(Math.max(1, n.length - 2)) + (n.length > 2 ? n[n.length - 1] : '');
    return { ticket: r[COL.ticket], session: r[COL.sid], name: masked };
  });
  if (!items.length) return { ok: false, code: 'NOT_FOUND' };
  return { ok: true, items: items };
}

function counts_() {
  const c = {};
  Object.keys(SESSIONS).forEach(k => (c[k] = 0));
  active_(sheet_()).forEach(r => { if (c[r[COL.sid]] !== undefined) c[r[COL.sid]]++; });
  return c;
}

// 狀態欄填「取消」的資料不計入名額、也不算重複（方便人工釋出名額）
function active_(sh) {
  if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, HEADERS.length).getValues()
    .map(r => { r[COL.phone] = normPhone_(r[COL.phone]); r[COL.birth] = normBirth_(r[COL.birth]); r[COL.sid] = String(r[COL.sid]); return r; })
    .filter(r => String(r[COL.status]).trim() !== '取消');
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#b81d2c').setFontColor('#ffffff');
    sh.getRange('F:G').setNumberFormat('@');
  }
  return sh;
}

function normPhone_(p) {
  let d = String(p || '').replace(/[^\d+]/g, '');
  if (d.indexOf('+886') === 0) d = '0' + d.slice(4);
  if (d.indexOf('886') === 0 && d.length === 12) d = '0' + d.slice(3);
  d = d.replace(/\D/g, '');
  if (d.length === 9 && d[0] === '9') d = '0' + d;   // 試算表可能吃掉開頭 0
  return d;
}

// 出生年月日統一成 YYYY-MM-DD；試算表若自動轉成日期也能比對
function normBirth_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'Asia/Taipei', 'yyyy-MM-dd');
  const m = String(v || '').trim().match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (!m) return '';
  const s = m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  return s >= '1920-01-01' && s <= Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd') ? s : '';
}

function normName_(s) {
  return String(s || '').replace(/\s+/g, '').toLowerCase();
}

function clean_(s, max) {
  return String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** 第一次部署前可手動執行一次，建立工作表與標題列 */
function setup() {
  sheet_();
}
