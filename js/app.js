/* =====================================================================
   Wanderlines — 나에게 보내는 여행 엽서
   - 지도: Natural Earth 1:110m (world-atlas, 퍼블릭 도메인 데이터)
   - 나라 이름·통화: mledoze/countries (ODbL)
   - 환율: Frankfurter API (유럽중앙은행 기준, 키 불필요)
   ===================================================================== */
/* 처음에 꼭 필요한 데이터(나라 모양·이름)만 먼저 받고, 나머지(도시 목록, 행정구역 경계)는 필요할 때 받아요.
   한 파일로 묶은 버전에서는 데이터가 이미 들어 있어서 바로 시작해요 */
const WL_LOAD = window.__WL_LOAD || (u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); }));
(window.__WL_DATA || Promise.resolve()).then(function () {
'use strict';

/* ---------- 0. 기본 데이터 ---------- */
/* 오늘의 별점 (1~5). 예전 기분 값은 별점으로 바꿔 읽어요 */
const MOODS = [5, 4, 3, 2, 1].map(n => ({
  id: 'r' + n, n,
  e: `★${n}`, stars: '★'.repeat(n) + '☆'.repeat(5 - n),
  name: { 5: '최고였어요', 4: '좋았어요', 3: '괜찮았어요', 2: '아쉬웠어요', 1: '별로였어요' }[n],
  en: { 5: 'UNFORGETTABLE', 4: 'GREAT', 3: 'OKAY', 2: 'MEH', 1: 'ROUGH' }[n],
  c: { 5: '#d94f72', 4: '#e7849f', 3: '#f0a9bb', 2: '#f6cbd6', 1: '#fbe7ec' }[n],   // 별점이 높을수록 진한 분홍
  t: { 5: '#fbdde6', 4: '#fde8ee', 3: '#fbecd9', 2: '#e6e9f2', 1: '#efeaed' }[n],
}));
const LEGACY_MOOD = { happy: 'r5', excited: 'r5', calm: 'r4', tired: 'r3', sad: 'r2', angry: 'r1' };
const normMood = v => LEGACY_MOOD[v] || (/^r[1-5]$/.test(v) ? v : null);
const starsHTML = (m, cls = '') => `<span class="stars ${cls}" aria-label="별점 ${m.n}점" style="--c:${m.c}">${'<i>★</i>'.repeat(m.n)}${'<i class="off">★</i>'.repeat(5 - m.n)}</span>`;
const MOOD = Object.fromEntries(MOODS.map(m => [m.id, m]));
Object.entries(LEGACY_MOOD).forEach(([k, v]) => { MOOD[k] = MOOD[v]; });
const OUTFITS = [   // 종이인형 옷장 느낌의 옷 (가격은 SKIN_PRICE.outfit)
  { id: 'summer',   name: '우체부 티' },
  { id: 'frog',     name: '개구리 티' },
  { id: 'cardigan', name: '분홍 가디건' },
  { id: 'overalls', name: '고양이 멜빵' },
  { id: 'picnic',   name: '체크 원피스' },
  { id: 'sailor',   name: '세일러 교복' },
  { id: 'varsity',  name: '과잠' },
  { id: 'apron',    name: '프릴 앞치마' },
  { id: 'cow',      name: '젖소 우주복', hood: true },
  { id: 'none',     name: '안 입기' },
];
const MAX_DRAWN = 10;
const PAINTS = ['#f4a6a6', '#f7c59f', '#f6e27a', '#b8e0a8', '#7fcfb8', '#8fb8e8', '#c7b3e6', '#f2b8d8', '#d9c3a5', '#e8706b'];
// 엽서가 지구본을 어떻게 칠하는지: 'color'(색) / 'photo'(사진) / 'none'
const MAX_PHOTOS = 8;
// 엽서 사진 목록 (예전 엽서는 photo 1장)
/* 작은 사진(썸네일): 지구본·사진첩·목록에는 가벼운 사본을 써요. 없으면 원본 */
const thumbsOf = p => { const ph = photosOf(p); return p && Array.isArray(p.thumbs) && p.thumbs.length === ph.length ? p.thumbs : ph; };
const photosOf = p => !p ? [] : Array.isArray(p.photos) ? p.photos.filter(x => typeof x === 'string' && x.startsWith('data:image/')) : (p.photo ? [p.photo] : []);
// 이 엽서가 고른 대표: { type:'photo', i } 또는 { type:'color' }
function postCover(p) {
  if (!p) return { type: 'none' };
  const ph = photosOf(p);
  if (p.cover && p.cover.type === 'photo' && ph[p.cover.i]) return { type: 'photo', src: thumbsOf(p)[p.cover.i], i: p.cover.i, pc: p.id };
  if (p.cover && p.cover.type === 'color' && p.color) return { type: 'color', color: p.color };
  if (!p.cover && p.paint === 'photo' && ph[0]) return { type: 'photo', src: thumbsOf(p)[0], i: 0, pc: p.id };   // 예전 엽서
  if (p.color) return { type: 'color', color: p.color };
  return ph[0] ? { type: 'photo', src: ph[0], i: 0, pc: p.id } : { type: 'none' };
}
const paintOf = p => postCover(p).type;
const RATE_API = 'https://api.frankfurter.dev/v1/';
const COUNTRY = window.__COUNTRY_INFO__;
/* 나라 숫자코드 → 국기 파일 이름 (flag-icons, MIT). 국기 그림은 볼 때만 받아요 */
const ISO2 = {"100":"bg","104":"mm","108":"bi","112":"by","116":"kh","120":"cm","124":"ca","140":"cf","144":"lk","148":"td","152":"cl","156":"cn","158":"tw","170":"co","178":"cg","180":"cd","188":"cr","191":"hr","192":"cu","196":"cy","203":"cz","204":"bj","208":"dk","214":"do","218":"ec","222":"sv","226":"gq","231":"et","232":"er","233":"ee","238":"fk","242":"fj","246":"fi","250":"fr","260":"tf","262":"dj","266":"ga","268":"ge","270":"gm","275":"ps","276":"de","288":"gh","300":"gr","304":"gl","320":"gt","324":"gn","328":"gy","332":"ht","340":"hn","348":"hu","352":"is","356":"in","360":"id","364":"ir","368":"iq","372":"ie","376":"il","380":"it","384":"ci","388":"jm","392":"jp","398":"kz","400":"jo","404":"ke","408":"kp","410":"kr","414":"kw","417":"kg","418":"la","422":"lb","426":"ls","428":"lv","430":"lr","434":"ly","440":"lt","442":"lu","450":"mg","454":"mw","458":"my","466":"ml","478":"mr","484":"mx","496":"mn","498":"md","499":"me","504":"ma","508":"mz","512":"om","516":"na","524":"np","528":"nl","540":"nc","548":"vu","554":"nz","558":"ni","562":"ne","566":"ng","578":"no","586":"pk","591":"pa","598":"pg","600":"py","604":"pe","608":"ph","616":"pl","620":"pt","624":"gw","626":"tl","630":"pr","634":"qa","642":"ro","643":"ru","646":"rw","682":"sa","686":"sn","688":"rs","694":"sl","703":"sk","704":"vn","705":"si","706":"so","710":"za","716":"zw","724":"es","728":"ss","729":"sd","732":"eh","740":"sr","748":"sz","752":"se","756":"ch","760":"sy","762":"tj","764":"th","768":"tg","780":"tt","784":"ae","788":"tn","792":"tr","795":"tm","800":"ug","804":"ua","807":"mk","818":"eg","826":"gb","834":"tz","840":"us","854":"bf","858":"uy","860":"uz","862":"ve","887":"ye","894":"zm","032":"ar","044":"bs","076":"br","068":"bo","084":"bz","072":"bw","024":"ao","012":"dz","050":"bd","064":"bt","004":"af","051":"am","040":"at","008":"al","056":"be","090":"sb","036":"au","031":"az","096":"bn","010":"aq","070":"ba"};
const flagImg = (key, cls = 'flag') => ISO2[key] ? `<img class="${cls}" src="flags/${ISO2[key]}.svg" alt="" width="20" height="15" loading="lazy" decoding="async">` : '';           // 국가 숫자코드 → [한국어 이름, 통화]
const EXTRA = { 'Kosovo': ['코소보', 'EUR', 'Kosovo', 0], 'N. Cyprus': ['북키프로스', 'TRY', 'Northern Cyprus', 0], 'Somaliland': ['소말릴란드', 'SOS', 'Somaliland', 0] };
const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 1. 작은 도구들 ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const todayStr = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const fmtDate = s => { const [y, m, d] = s.split('-').map(Number); return `${y}.${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')}`; };
const fmtMD = s => { const [, m, d] = s.split('-').map(Number); return `${['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][m - 1]} ${d}`; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let curNames = null;
try { curNames = new Intl.DisplayNames(['ko'], { type: 'currency' }); } catch (e) { curNames = null; }

function toast(msg, kind) {
  const t = document.createElement('div');
  t.className = 'toast' + (kind ? ' ' + kind : '');
  t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), 2800);
}
function modal(message, buttons, html) {
  return new Promise(resolve => {
    const bg = document.createElement('div');
    bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal" role="alertdialog" aria-modal="true"><p></p><div class="row"></div></div>`;
    if (html) { const d = document.createElement('div'); d.className = 'mhtml'; d.innerHTML = html; bg.querySelector('p').replaceWith(d); } else bg.querySelector('p').textContent = message;
    const row = bg.querySelector('.row');
    buttons.forEach(b => {
      const el = document.createElement('button');
      el.className = 'btn ' + (b.cls || '');
      el.textContent = b.label;
      el.onclick = () => { bg.remove(); resolve(b.value); };
      row.appendChild(el);
    });
    bg.addEventListener('keydown', e => { if (e.key === 'Escape') { bg.remove(); resolve(null); } });
    document.body.appendChild(bg);
    row.lastChild.focus();
  });
}

/* ---------- 2. 저장소 (IndexedDB, 안 되면 메모리) ---------- */
const DB = {
  db: null, ok: false,
  mem: { postcards: new Map(), outfits: new Map(), settings: new Map() },
  async open() {
    try {
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open('wanderlines', 1);
        r.onupgradeneeded = () => {
          const d = r.result;
          if (!d.objectStoreNames.contains('postcards')) d.createObjectStore('postcards', { keyPath: 'id' });
          if (!d.objectStoreNames.contains('outfits')) d.createObjectStore('outfits', { keyPath: 'id' });
          if (!d.objectStoreNames.contains('settings')) d.createObjectStore('settings');
        };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
        r.onblocked = () => rej(new Error('blocked'));
        setTimeout(() => rej(new Error('timeout')), 4000);
      });
      this.ok = true;
    } catch (e) { this.ok = false; }
  },
  tx(store, mode, fn) {
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, mode);
      const req = fn(t.objectStore(store));
      t.oncomplete = () => res(req ? req.result : undefined);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  },
  async all(store) { return this.ok ? this.tx(store, 'readonly', s => s.getAll()) : [...this.mem[store].values()]; },
  async get(store, key) { return this.ok ? this.tx(store, 'readonly', s => s.get(key)) : this.mem[store].get(key); },
  async put(store, val, key) {
    if (!this.ok) { this.mem[store].set(key !== undefined ? key : val.id, val); return; }
    return this.tx(store, 'readwrite', s => key !== undefined ? s.put(val, key) : s.put(val));
  },
  async del(store, key) { if (!this.ok) { this.mem[store].delete(key); return; } return this.tx(store, 'readwrite', s => s.delete(key)); },
  async clear(store) { if (!this.ok) { this.mem[store].clear(); return; } return this.tx(store, 'readwrite', s => s.clear()); },
};
async function safePut(store, val, key) {
  if (store === 'postcards' && val && val.sample) return true;   // 샘플은 구경용이라 저장하지 않아요
  try { await DB.put(store, val, key); return true; }
  catch (e) {
    if (e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || ''))) toast('저장 공간이 가득 찼어요. 백업을 내보내고 오래된 사진을 정리해 주세요.');
    else toast('저장하지 못했어요. 다시 시도해 주세요.');
    return false;
  }
}

/* ---------- 3. 상태 ---------- */
const S = {
  postcards: [], outfits: [],
  settings: { bubbleMode: 'latest', soundOn: false, currentOutfit: 'summer', look: null, stickers: [] },
  moodFilter: null, rot: [-127, -28], zoom: 1, temp: null, panel: null,
};
const saveSettings = () => DB.put('settings', S.settings, 'app').catch(() => {});

/* ---------- 4. 효과음 (브라우저 소리 합성, 파일 없음) ---------- */
const Sound = { play() {}, ensure() {} };   // 효과음 기능은 뺐어요

/* ---------- 5. 우편배달부 그림 (손그림 느낌의 말랑한 동물 배달부, 직접 디자인한 캐릭터) ---------- */
const LOOK_OPTS = {
  animal: [['dog', '달이 · 강아지'], ['penguin', '기니 · 펭귄'], ['monkey', '숭이 · 원숭이']],
  fur: ['#ffffff', '#fff1d2', '#e8cfae', '#8e9bbd', '#6f7b97', '#c9a9c9', '#d9a46a', '#b98252', '#ead0a8'],
  eyes: [['dot', '동글'], ['shine', '반짝'], ['smile', '웃음'], ['wink', '윙크'], ['sleepy', '졸림']],
  mouth: [['smile', '미소'], ['laugh', '활짝'], ['o', '오!']],
  hat: [['cap', '우체부 모자'], ['beret', '베레모'], ['none', '안 쓰기']],
  hatColor: ['#6f8fc7', '#f08a8a', '#4a4a50', '#a8c79a', '#f6d36b', '#fff7ea'],
};
// 캐릭터마다 어울리는 대표 털색 3개 (첫 번째가 기본색)
const FUR_BY = { dog: ['#ffffff', '#fff1d2', '#e8cfae'], penguin: ['#8e9bbd', '#6f7b97', '#c9a9c9'], monkey: ['#d9a46a', '#b98252', '#ead0a8'] };
const ANIMAL_FUR = { monkey: '#d9a46a', dog: '#ffffff', cat: '#fff1d2', bear: '#dcc4a6', rabbit: '#f9dbe6', penguin: '#8e9bbd' };
const LOOK_DEFAULT = { animal: 'dog', fur: '#ffffff', eyes: 'dot', mouth: 'smile', hat: 'cap', hatColor: '#6f8fc7' };
/* ---------- 편지지 & 스킨 잠금 ----------
   엽서 1장 = 편지지 10장, 처음 가 본 나라 = +20장 (예시 엽서는 0장).
   스킨은 소장 가치에 따라 10 / 20 / 30장. 기본 세트(달이·하얀 털·DOT·SMILE·POSTAL CAP·SUMMER)는 처음부터 열려 있어요. */
const PAPER_CARD = 10, PAPER_NEW_COUNTRY = 20;
const FREE_SKINS = new Set(['animal:dog', 'fur:#ffffff', 'eyes:dot', 'mouth:smile', 'hat:cap', 'hat:none', 'hatColor:#6f8fc7', 'outfit:summer', 'outfit:none']);
const SKIN_PRICE = {
  animal: () => 30,
  outfit: v => ({ frog: 10, cardigan: 10, overalls: 20, picnic: 20, sailor: 30, varsity: 30, apron: 30, cow: 30 }[v] || 10),
  hat: () => 20,
  eyes: v => ({ shine: 20, wink: 20 }[v] || 10),
  mouth: v => ({ o: 20, tongue: 20 }[v] || 10),
  fur: () => 10, hatColor: () => 10,
  sticker: v => ({ hearts: 20, glasses: 20, flower: 20 }[v] || 10),
};
const priceOf = (kind, v) => (SKIN_PRICE[kind] || (() => 10))(v);
function paper() {
  const P = S.settings.paper || (S.settings.paper = { earned: 0, spent: 0, owned: [], awarded: [] });
  for (const k of ['owned', 'awarded']) if (!Array.isArray(P[k])) P[k] = [];
  P.earned = +P.earned || 0; P.spent = +P.spent || 0;
  return P;
}
const paperBal = () => Math.max(0, paper().earned - paper().spent);
function ownsSkin(kind, v, look) {
  if (FREE_SKINS.has(kind + ':' + v) || paper().owned.includes(kind + ':' + v)) return true;
  if (kind === 'fur') { const a = (look || S.settings.look || {}).animal; return (FUR_BY[a] || [])[0] === v; }   // 캐릭터마다 첫 번째 털색은 무료
  return false;
}
// 잠긴 스킨을 입고 있으면 기본 세트로 돌려놓아요
function lockFix() {
  const L = normalizeLook(S.settings.look);
  for (const k of Object.keys(LOOK_DEFAULT)) if (k !== 'fur' && !ownsSkin(k, L[k])) L[k] = LOOK_DEFAULT[k];
  if (!ownsSkin('fur', L.fur, L)) L.fur = ownsSkin('animal', L.animal) ? ANIMAL_FUR[L.animal] : LOOK_DEFAULT.fur;
  S.settings.look = L;
  if (!ownsSkin('outfit', S.settings.currentOutfit)) S.settings.currentOutfit = 'summer';
  S.settings.stickers = normStickers(S.settings.stickers).filter(v => ownsSkin('sticker', v));
}
// 엽서를 보낼 때 편지지를 받아요
function awardPaper(pc) {
  if (pc.sample) return 0;
  const P = paper(); let n = PAPER_CARD;
  if (!P.awarded.includes(pc.countryKey)) { P.awarded.push(pc.countryKey); n += PAPER_NEW_COUNTRY; }
  P.earned += n; saveSettings(); return n;
}
// 편지지를 원하는 스킨에 써서 열어요
async function buySkin(kind, v, label, noConfirm) {
  const price = priceOf(kind, v), bal = paperBal();
  if (bal < price) {
    await modal(`${label}은(는) 편지지 ✉${price}장이 필요해요.\n지금 ✉${bal}장 · ${price - bal}장 더 모아야 해요.\n엽서 한 장에 ✉10, 처음 가 본 나라면 ✉20을 더 받아요.`, [{ label: '확인', value: true, cls: 'dark' }]);
    return false;
  }
  const ok = noConfirm || await modal(`편지지 ✉${price}장으로 ${label}을(를) 열까요?\n✉${bal} → ✉${bal - price}`, [{ label: '취소', value: false, cls: 'ghost' }, { label: `열기 ✉${price}`, value: true, cls: 'dark' }]);
  if (!ok) return false;
  const P = paper(); P.spent += price; P.owned.push(kind + ':' + v); saveSettings();
  Sound.play('stamp'); toast(`${label} 잠금 해제!`);
  return true;
}
/* 얼굴 스티커: 최대 3개까지 골라 붙여요 */
const STICKERS = [['freckles', '주근깨', 'FRECKLES'], ['hearts', '하트 볼', 'HEART CHEEKS'], ['glasses', '동그란 안경', 'GLASSES'], ['bandaid', '반창고', 'BANDAID'], ['star', '별 스티커', 'STAR'], ['flower', '꽃 한 송이', 'FLOWER']];
const MAX_STICKERS = 3;
const normStickers = a => Array.isArray(a) ? [...new Set(a.filter(v => STICKERS.some(x => x[0] === v)))].slice(0, MAX_STICKERS) : [];
/* 배달부 친구들: 이름 · 영어 이름 · 한 줄 소개 · 소품 */
const BUDDIES = {
  monkey:  { ko: '숭이', en: 'Sungi', intro: '나무 타듯 지구 곳곳을 누비는 장난꾸러기 원숭이. 머리 위 곱슬 한 가닥이 자랑.' },
  dog:     { ko: '달이', en: 'Dari', intro: '달밤에도 배달 가는 성실한 강아지. 축 늘어진 귀가 펄럭이면 곧 도착한다는 신호.' },
  cat:     { ko: '뵤', en: 'Byo', intro: '목에 단 방울 소리로 도착을 알리는 새침한 고양이.' },
  bear:    { ko: '뭉', en: 'Mung', intro: '구름처럼 느긋한 곰. 길을 잃어도 웃으며 결국 도착.' },
  rabbit:  { ko: '통', en: 'Tong', intro: '통통 뛰어 누구보다 빨리 도착하는 토끼. 당근 핀은 행운의 부적.' },
  penguin: { ko: '기니', en: 'Gini', intro: '추운 나라도 문제없는 펭귄. 나비넥타이는 배달 날의 정장.' },
};
const buddy = () => BUDDIES[normalizeLook(S.settings.look).animal] || BUDDIES.penguin;
function normalizeLook(l) {
  const out = { ...LOOK_DEFAULT };
  if (l && typeof l === 'object') for (const k of Object.keys(LOOK_OPTS)) {
    if (LOOK_OPTS[k].some(v => (Array.isArray(v) ? v[0] : v) === l[k])) out[k] = l[k];
  }
  const pal = FUR_BY[out.animal] || FUR_BY.dog;
  if (!pal.includes(out.fur)) out.fur = pal[0];
  return out;
}
// 상의 = 말랑한 몸통 위의 어깨 망토
const CLOTH_A = 'M42 86 C48 91 72 91 78 86 C82 90 85 96 85 101 C74 106 46 106 35 101 C35 96 38 90 42 86 Z';   // 어깨 망토
// 몸통은 머리보다 작고 동글게 보이도록 살짝 눌러서 그려요 (가로 1.08배, 세로 0.82배)
const BODY_DY = 12;   // 전체 그림을 조금 아래로 (발이 바닥선에 닿게)
const BODY_M = [1, 0, 0, 1, 0, BODY_DY];
const tPath = d => d.replace(/(-?\d*\.?\d+) (-?\d*\.?\d+)/g, (m, a, b) => `${(BODY_M[0] * a + BODY_M[4]).toFixed(1)} ${(BODY_M[3] * b + BODY_M[5]).toFixed(1)}`);
const CLOTH_T = tPath(CLOTH_A);
const clothPath = () => CLOTH_T;
let CLOTH = CLOTH_T;
function outfitById(id) { return OUTFITS.find(o => o.id === id) || OUTFITS.find(o => o.id === 'summer') || OUTFITS[0]; }
function shade(c, amt) {
  const n = parseInt(c.slice(1), 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = v => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1);
}

/* 옷 그리기: 몸통(찹쌀떡) 안에 입히는 옷 + 위에 붙는 장식 + (잇스트는) 머리를 덮는 후드 */
const mirX = d => d.replace(/(-?\d*\.?\d+) (-?\d*\.?\d+)/g, (m, a, b) => `${(120 - a).toFixed(1)} ${b}`);
/* 옷: 몸통·팔·다리에 직접 입혀요 (종이를 덧댄 느낌 없이, 몸 윤곽 안에 색을 채워요)
   몸 좌표: 몸통 x 40~80 · y 90~119, 팔은 양옆으로, 다리는 아래 두 개 */
const LEGS_D = 'M44.4 115 C44 120.6 44.2 127 50.2 127 C56.2 127 56.4 120.6 56 115 Z M64 115 C63.6 120.6 63.8 127 69.8 127 C75.8 127 76 120.6 75.6 115 Z';
const DRESS_D = 'M44 89 C39.6 95 36.6 103 35 110 C33.6 115.6 32.6 119.4 32.4 121.4 C32.2 123.4 33.6 124.2 35.8 124.2 L84.2 124.2 C86.4 124.2 87.8 123.4 87.6 121.4 C87.4 119.4 86.4 115.6 85 110 C83.4 103 80.4 95 76 89 Z';   // A라인 원피스: 몸통이 그대로 치마로 퍼져요
const TORSO_D = 'M46.4 88 C40 92.4 36.2 99.6 36 107.6 C35.9 112.6 36.9 117 38.4 120.8 C39.2 125.8 42.4 128.2 47.4 128.2 C52 128.2 55.2 126.2 56.2 122.6 L63.8 122.6 C64.8 126.2 68 128.2 72.6 128.2 C77.6 128.2 80.8 125.8 81.6 120.8 C83.1 117 84.1 112.6 84 107.6 C83.8 99.6 80 92.4 73.6 88 Z';   // 몸통과 짧은 다리가 한 덩어리
const ARM_D = 'M47 91.4 C39.6 92.4 31.6 98.6 29 105.4 C27.4 110 31 113 34.8 111 C38.6 109 42.4 105.4 45.6 101.6 Z';   // 몸에서 자연스럽게 나온 짧은 팔
function wearSVG(id, k, P, Ln, LINE) {
  const ct = inner => `<g clip-path="url(#${k}b)">${inner}</g>`;   // 몸통 안
  const cl = inner => `<g clip-path="url(#${k}l)">${inner}</g>`;   // 다리 안
  const R = (y0, y1, c, x0 = 20, x1 = 100) => `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="${c}"/>`;
  const both = (d, c, ex = '') => P(d, c, ex) + P(mirX(d), c, ex);
  const btn = (x, y, c = '#ffd66b') => `<circle cx="${x}" cy="${y}" r="1.4" fill="${c}" stroke="${LINE}" stroke-width=".9"/>`;
  const bow = (x, y, c, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${P('M0 0 C-2 -3.4 -6.6 -4 -6.4 0 C-6.6 4 -2 3.4 0 0 Z', c, 'stroke-width="1.2"')}${P('M0 0 C2 -3.4 6.6 -4 6.4 0 C6.6 4 2 3.4 0 0 Z', c, 'stroke-width="1.2"')}<circle r="1.7" fill="${c}" stroke="${LINE}" stroke-width="1.1"/></g>`;
  const collar = c => both('M60 97.6 C56.8 101.4 50.6 101.4 48 97.4 C48.6 95.6 50.6 94.6 52.4 94.4 Z', c, 'stroke-width="1.3"');
  const plaid = (c1, c2) => `<pattern id="${k}pl" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="${c1}"/><rect width="5" height="1.6" fill="${c2}" opacity=".5"/><rect width="1.6" height="5" fill="${c2}" opacity=".5"/></pattern>`;
  // 치마: 몸통 아래에서 동그랗게 퍼져요
  const skirt = (c, pleats) => P('M41 107.5 C39.4 112.6 37.6 117.6 36.2 121.6 C40 124.4 80 124.4 83.8 121.6 C82.4 117.6 80.6 112.6 79 107.5 Z', c, 'stroke-width="1.6"')
    + (pleats ? [46, 53, 60, 67, 74].map(x => Ln(`M${x} 111 L${x + (x - 60) * .22} 123`, .8)).join('') : '');
  const W = { top: '#ffffff', sleeve: null, cuff: null, bottom: null, legs: null, arm: null, defs: '', inner: '', over: '', skirt: '', hood: '' };
  switch (id) {
    case 'frog':   // 연두 개구리 티 + 까만 반바지
      Object.assign(W, { top: '#c8eba4', cuff: '#ffffff', bottom: '#3b3b44' });
      W.over = collar('#ffffff') + `<g transform="translate(60 107.6)"><circle cx="-3" cy="-3.2" r="2.4" fill="#93cf6f" stroke="${LINE}" stroke-width=".9"/><circle cx="3" cy="-3.2" r="2.4" fill="#93cf6f" stroke="${LINE}" stroke-width=".9"/><ellipse rx="5.6" ry="3.8" fill="#93cf6f" stroke="${LINE}" stroke-width=".9"/><circle cx="-3" cy="-3.3" r=".9" fill="${LINE}"/><circle cx="3" cy="-3.3" r=".9" fill="${LINE}"/><path d="M-2 .6 q2 1.6 4 0" fill="none" stroke="${LINE}" stroke-width=".8" stroke-linecap="round"/><ellipse cx="-3.6" cy=".8" rx="1" ry=".6" fill="#f7a8b8"/><ellipse cx="3.6" cy=".8" rx="1" ry=".6" fill="#f7a8b8"/></g>`;
      break;
    case 'cardigan':   // 흰 티 + 분홍 가디건 + 연보라 치마
      Object.assign(W, { top: '#ffffff', sleeve: '#f6b4c6', cuff: '#fbd5df' });
      W.inner = P('M20 80 L53 80 L52.4 109 L20 109 Z', '#f6b4c6', 'stroke-width="1.3"') + P('M100 80 L67 80 L67.6 109 L100 109 Z', '#f6b4c6', 'stroke-width="1.3"')
        + `<path d="M57 104.6 c-1.6 0 -1.6 -2.6 0 -2.6 c.3 -1.6 2.6 -1.8 3 -.3 c1.2 -.8 2.8 .4 2 1.6 c1.2 .8 .2 2.4 -1 1.3 Z" fill="#cfe6fb" stroke="${LINE}" stroke-width=".7"/>`;
      W.over = btn(51, 99, '#fff') + btn(51, 105, '#fff') + btn(69, 99, '#fff') + btn(69, 105, '#fff');
      Object.assign(W, { dress: '#cdbdea', waist: 109 });
      break;
    case 'overalls':   // 크림 티 + 고양이 주머니 갈색 멜빵바지
      Object.assign(W, { top: '#fbf1d8', cuff: '#ffffff', bottom: '#c2915f' });
      W.inner = P('M47 100 C47 98.6 48 98 49 98 L71 98 C72 98 73 98.6 73 100 L73 125 L47 125 Z', '#c2915f', 'stroke-width="1.3"')
        + Ln('M47.8 99 L43.6 91 M72.2 99 L76.4 91', 2.6).replace(new RegExp(LINE, 'g'), '#a87648');
      W.over = btn(49.4, 100.4) + btn(70.6, 100.4)
        + `<g transform="translate(60 109.6)"><path d="M-5 -1.4 L-4.6 -6 L-1.6 -3.4 Z M5 -1.4 L4.6 -6 L1.6 -3.4 Z" fill="#f3dfc0" stroke="${LINE}" stroke-width=".8" stroke-linejoin="round"/><ellipse rx="5.6" ry="4.4" fill="#f3dfc0" stroke="${LINE}" stroke-width=".9"/><circle cx="-2" cy="-.6" r=".7" fill="${LINE}"/><circle cx="2" cy="-.6" r=".7" fill="${LINE}"/><path d="M-.8 .8 L0 1.4 L.8 .8" fill="none" stroke="${LINE}" stroke-width=".6"/><ellipse cx="-3.4" cy="1.2" rx=".9" ry=".55" fill="#f7a8b8"/><ellipse cx="3.4" cy="1.2" rx=".9" ry=".55" fill="#f7a8b8"/></g>`;
      break;
    case 'picnic':   // 갈색 체크 원피스 + 둥근 흰 카라 + 리본
      W.defs = `<defs>${plaid('#b48a66', '#6e4d36')}</defs>`;
      Object.assign(W, { top: `url(#${k}pl)`, sleeve: '#f6ead8', cuff: '#ffffff' });
      W.over = collar('#ffffff') + bow(60, 99.4, '#5a3d2b', .7);
      Object.assign(W, { dress: `url(#${k}pl)`, waist: null });
      break;
    case 'sailor':   // 세일러 교복 + 빨간 리본 + 남색 주름치마
      Object.assign(W, { top: '#fbf3dc', cuff: '#2f3a5c' });
      W.over = both('M60 104 L48.6 94 C45.6 94.6 43.6 95.6 42 97 C44 101 49 103.6 54.6 104 Z', '#2f3a5c', 'stroke-width="1.3"')
        + both('M45 97.4 C47.6 100.4 51 101.8 54.4 102', '#fff', 'fill="none" stroke="#ffffff" stroke-width=".9"').replace(/fill="#fff"/g, '')
        + bow(60, 103.6, '#e2504f', .8);
      Object.assign(W, { dress: '#2f3a5c', waist: 107.4, pleats: true });
      break;
    case 'varsity':   // 하얀 야구점퍼 + 남색 소매 + 민트 이너 + 분홍 크로스백
      Object.assign(W, { top: '#a9dcc6', sleeve: '#2f3f6e', cuff: '#ffffff', bottom: '#2f3f6e' });
      W.inner = P('M20 80 L54 80 L53.6 125 L20 125 Z', '#fffdf6', 'stroke-width="1.3"') + P('M100 80 L66 80 L66.4 125 L100 125 Z', '#fffdf6', 'stroke-width="1.3"')
        + R(115.4, 119.4, '#2f3f6e') + `<path d="M20 116.6 H100" stroke="#fff" stroke-width=".8"/>`;
      W.over = `<text x="44.4" y="107.6" font-size="7.4" font-weight="800" font-family="Georgia,serif" fill="#2f3f6e">W</text>`
        + `<path d="M76.6 94 L46 113" stroke="#f39ab4" stroke-width="1.6" stroke-linecap="round"/>`
        + `<g transform="translate(46 114.6)"><path d="M-5 -2.6 C-5 -4.6 5 -4.6 5 -2.6 L4.4 3.2 C4.4 4.2 -4.4 4.2 -4.4 3.2 Z" fill="#f6a8be" stroke="${LINE}" stroke-width="1"/><circle cy="-.6" r=".9" fill="#fff"/></g>`;
      break;
    case 'apron':   // 분홍 원피스 + 흰 프릴 앞치마 + 하늘 리본
      Object.assign(W, { top: '#f6bccb', sleeve: '#ffffff', cuff: '#f6bccb' });
      Object.assign(W, { dress: '#f6bccb', waist: null });
      W.inner = P('M47.4 101 L72.6 101 L75 116.4 C75.4 118.4 74.4 119.6 72.4 119.6 L47.6 119.6 C45.6 119.6 44.6 118.4 45 116.4 Z', '#ffffff', 'stroke-width="1.2"')
        + `<path d="M45.4 118.6 ${Array.from({ length: 7 }, () => 'q2.1 2.6 4.2 0').join(' ')}" fill="#fff" stroke="${LINE}" stroke-width="1"/>`
        + `<path d="M54 109 h12" stroke="#f6bccb" stroke-width="1.2" stroke-linecap="round"/>`;
      W.over = collar('#ffffff') + bow(60, 99, '#8fbdf0', .8);
      break;
    case 'cow': {   // 분홍 젖소 잠옷: 몸·팔·다리·머리까지
      Object.assign(W, { top: '#fff3f7', arm: '#fff3f7', legs: '#fff3f7', cuff: '#f08bb2' });
      W.inner = '<g fill="#f08bb2"><ellipse cx="46" cy="104" rx="4.4" ry="3.4"/><ellipse cx="73" cy="98" rx="3.2" ry="2.6"/><ellipse cx="69" cy="114" rx="4.2" ry="3"/><ellipse cx="52" cy="116" rx="2.6" ry="2"/></g>'
        + `<path d="M60 96 V119" stroke="${LINE}" stroke-width=".6" stroke-dasharray="1.4 1.4" opacity=".5"/>`;
      W.legsInner = '<g fill="#f08bb2"><ellipse cx="49" cy="121" rx="2.4" ry="1.8"/><ellipse cx="71" cy="123" rx="2" ry="1.6"/></g>';
      W.hood = `<path d="M19 68 C18 44 36 31 60 31 C84 31 102 44 101 68 C101 88 86 98 60 98 C34 98 19 88 19 68 Z M60 52.4 C42 52.4 31 61 31 73 C31 85.6 43 93.4 60 93.4 C77 93.4 89 85.6 89 73 C89 61 78 52.4 60 52.4 Z" fill="#fff3f7" fill-rule="evenodd" stroke="${LINE}" stroke-width="1.9" stroke-linejoin="round"/>`
        + `<g fill="#f08bb2"><ellipse cx="34" cy="48" rx="6" ry="4.4" transform="rotate(-30 34 48)"/><ellipse cx="86" cy="54" rx="4.6" ry="3.6"/><ellipse cx="62" cy="38" rx="5" ry="3"/></g>`
        + P('M30 40 C26 33 27 26 31 24 C33 29 36 33 38 35 Z', '#ffe08a') + P(mirX('M30 40 C26 33 27 26 31 24 C33 29 36 33 38 35 Z'), '#ffe08a')
        + P('M22 56 C14 54 11 60 14 64 C17 66 21 64 22 61 Z', '#fff3f7') + P(mirX('M22 56 C14 54 11 60 14 64 C17 66 21 64 22 61 Z'), '#fff3f7');
      break;
    }
    case 'none':   // 옷 없이 털 그대로
      Object.assign(W, { top: null });
      break;
    default:   // POSTIE TEE: 하늘색 티 + 흰 카라 + 남색 반바지
      Object.assign(W, { top: '#a9d4f2', cuff: '#ffffff', bottom: '#4a5a8a' });
      W.over = collar('#ffffff') + btn(60, 101.6);
  }
  W.sleeve = W.sleeve || W.top;
  return W;
}
function postmanSVG(outfitId, opts = {}) {
  const L = { ...normalizeLook(opts.look || S.settings.look) };
  if (opts.expr === 'happy') { L.eyes = 'smile'; L.mouth = 'laugh'; }        // 엽서를 보낼 때
  else if (opts.expr === 'proud') { L.eyes = 'smile'; L.mouth = 'smile'; }   // 배달을 마쳤을 때
  else if (opts.expr === 'sleepy') { L.eyes = 'sleepy'; L.mouth = 'o'; }    // 한참 안 쓰면 졸려요
  else if (opts.expr === 'sad') { L.eyes = 'dot'; L.mouth = 'o'; }          // 웹툰: 울먹
  else if (opts.expr === 'think' || opts.expr === 'sorry') { L.eyes = 'dot'; L.mouth = 'o'; }   // 웹툰: 갸웃·미안
  const o = outfitById(outfitId);
  const k = 'pm' + Math.random().toString(36).slice(2, 8);
  const drawn = o.type === 'drawn';
  const body = drawn ? '#ffffff' : o.body, trim = drawn ? '#ffd66b' : o.trim;
  const A = L.animal, fur = L.fur, pen = A === 'penguin';
  const LINE = '#5a463b', LW = 2.1, PINK = '#f7b3bf';   // 부드러운 갈색 선
  const P = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" stroke="${LINE}" stroke-width="${LW}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
  const Ln = (d, w = LW) => `<path d="${d}" fill="none" stroke="${LINE}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const W8 = wearSVG(o.id, k, P, Ln, LINE);
  // 손으로 그린 듯 살짝 흔들리는 선
  const defs = `<defs><filter id="${k}w" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="2.4"/></filter>
    <clipPath id="${k}c"><path d="${CLOTH_T}"/></clipPath><clipPath id="${k}b"><path d="${W8.dress ? DRESS_D : TORSO_D}"/></clipPath><clipPath id="${k}l"><path d="${LEGS_D}"/></clipPath><clipPath id="${k}a"><path d="${ARM_D}"/><path d="${mirX(ARM_D)}"/></clipPath></defs>`;

  const SIDE0 = opts.view === 'side' || opts.view === 'side2';
  /* 귀 (머리 뒤) */
  let earsBack = '', earsFront = '';
  const MASK = '#fff4e2';
  if (A === 'monkey' && SIDE0) earsFront = `<circle cx="46" cy="68" r="9.6" fill="${fur}" stroke="${LINE}" stroke-width="${LW}"/><circle cx="46" cy="68" r="5.4" fill="${MASK}" stroke="${LINE}" stroke-width="1.2"/>`;
  else if (A === 'monkey') earsBack = ([25, 95]).map(x => `<circle cx="${x}" cy="67" r="9.6" fill="${fur}" stroke="${LINE}" stroke-width="${LW}"/><circle cx="${x}" cy="67" r="5.4" fill="${MASK}" stroke="${LINE}" stroke-width="1.2"/>`).join('');
  else if (A === 'cat') earsBack = P('M32 56 C32 46 34 36 39 33 C43 32 50 39 55 43 Z', fur) + P('M88 56 C88 46 86 36 81 33 C77 32 70 39 65 43 Z', fur);
  else if (A === 'bear') earsBack = `<circle cx="37" cy="46" r="8" fill="${fur}" stroke="${LINE}" stroke-width="${LW}"/><circle cx="83" cy="46" r="8" fill="${fur}" stroke="${LINE}" stroke-width="${LW}"/>`;
  else if (A === 'rabbit') earsBack = P('M46 45 C41 37 40 25 45 22 C51 20 55 31 55 43 Z', fur) + P('M74 45 C79 37 80 25 75 22 C69 20 65 31 65 43 Z', fur)   // 토끼 귀: 짧고 동글게
    + `<path d="M47 38 C45.5 33 45.5 28 47 26" stroke="${PINK}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M73 38 C74.5 33 74.5 28 73 26" stroke="${PINK}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  else if (A === 'dog') earsFront = opts.view === 'side' || opts.view === 'side2' ? `<g transform="translate(18 2)">${P('M36 48 C22 46 15 58 19 70 C22 78 31 77 33 70 C35 63 34 55 36 48 Z', fur)}</g>`
    : ['M36 48 C22 46 15 58 19 70 C22 78 31 77 33 70 C35 63 34 55 36 48 Z', 'M84 48 C98 46 105 58 101 70 C98 78 89 77 87 70 C85 63 86 55 84 48 Z'].map((d, i) => `<path d="${d}" fill="${fur}"/>` + Ln(i ? 'M82.6 47.6 C97.6 45.6 105 58 101 70 C98 78 89 77 87 70 C86.2 67.2 85.8 64.4 85.6 61.6' : 'M37.4 47.6 C22.4 45.6 15 58 19 70 C22 78 31 77 33 70 C33.8 67.2 34.2 64.4 34.4 61.6')).join('');   // 귀가 머리에 붙는 쪽은 선을 열어 둬요

  /* 보는 방향: front(앞) · side(옆) · back(뒤) — 옷장에서 360°로 돌려 볼 수 있어요 */
  const MIR = opts.view === 'side2';
  const view = MIR ? 'side' : opts.view === 'side' || opts.view === 'back' ? opts.view : 'front';
  const SIDE = view === 'side', BACK = view === 'back';

  /* 머리: 찌그러지지 않은 동글한 얼굴 (볼이 살짝 통통) */
  const headD = 'M60 35.5 C80.5 35.5 94.5 49 94.5 66.5 C94.5 83.5 80 94 60 94 C40 94 25.5 83.5 25.5 66.5 C25.5 49 39.5 35.5 60 35.5 Z';
  const monkeyFace = A !== 'monkey' ? '' : (BACK ? '' : P(SIDE ? 'M77 49.6 C88.4 51.4 94.4 59.6 94.4 70 C94.4 83.4 85 92 73 92 C64.6 92 58.6 86 58.6 76.4 C58.6 62 65 49.6 77 49.6 Z' : 'M60 47.4 C67 47.4 70.6 50.6 72.6 51 C82.6 51.6 89 58.6 89 69.4 C89 83 76.6 91.6 60 91.6 C43.4 91.6 31 83 31 69.4 C31 58.6 37.4 51.6 47.4 51 C49.4 50.6 53 47.4 60 47.4 Z', MASK))
    + `<path d="M58.6 36.2 C56.4 30.2 61.8 27.6 64 31 C65.4 33.4 62.6 35.6 60.8 34" fill="none" stroke="${LINE}" stroke-width="2" stroke-linecap="round"/>`;
  const earGap = A === 'monkey' && !SIDE ? `<path d="M26.4 61.6 C25.4 65 25.4 68.6 26.2 72" fill="none" stroke="${fur}" stroke-width="3.4" stroke-linecap="round"/><path d="M93.6 61.6 C94.6 65 94.6 68.6 93.8 72" fill="none" stroke="${fur}" stroke-width="3.4" stroke-linecap="round"/>` : '';
  const head = P(headD, pen && !BACK ? '#ffffff' : fur) + earGap + monkeyFace
    + (pen && !BACK ? (SIDE ? P('M60 35.5 C80.5 35.5 94.5 49 94.5 66.5 C92 60 86 56.4 80 56.6 C72 57 66 62 64 70 C62.6 78 64 86 68 93 C64 93.8 62 94 60 94 C40 94 25.5 83.5 25.5 66.5 C25.5 49 39.5 35.5 60 35.5 Z', fur)
      : P('M25.5 66.5 C25.5 49 39.5 35.5 60 35.5 C80.5 35.5 94.5 49 94.5 66.5 C89 57.6 79 53.4 69.6 56.4 C65 57.8 55 57.8 50.4 56.4 C41 53.4 31 57.6 25.5 66.5 Z', fur)) : '');

  /* 얼굴: 크고 반짝이는 눈, 작은 코, 동그랗게 웃는 입 */
  const ey = 70, EX = SIDE ? [80] : [47, 73];
  const EYE_C = '#4a362c', IRIS = '#7b4a36';
  const eye = (x, kind) => {
    if (kind === 'dot') return `<ellipse cx="${x}" cy="${ey}" rx="2.7" ry="3.3" fill="${EYE_C}"/><circle cx="${x - .9}" cy="${ey - 1.2}" r="1" fill="#fff"/>`;
    if (kind === 'shine') return `<ellipse cx="${x}" cy="${ey}" rx="3.1" ry="3.7" fill="${EYE_C}"/><circle cx="${x - 1}" cy="${ey - 1.3}" r="1.25" fill="#fff"/><circle cx="${x + 1.1}" cy="${ey + 1.3}" r=".55" fill="#fff"/>`;
    if (kind === 'smile') return Ln(`M${x - 3.1} ${ey + 1.2} Q${x} ${ey - 3.4} ${x + 3.1} ${ey + 1.2}`, 2.3);
    if (kind === 'sleepy') return Ln(`M${x - 4.4} ${ey} Q${x} ${ey + 2.8} ${x + 4.4} ${ey}`, 2.4);
    return '';
  };
  const eyes = BACK ? '' : SIDE ? eye(EX[0], L.eyes === 'wink' ? 'shine' : L.eyes)
    : L.eyes === 'wink' ? eye(EX[0], 'shine') + Ln(`M${EX[1] - 3.1} ${ey + 1.2} Q${EX[1]} ${ey - 3.4} ${EX[1] + 3.1} ${ey + 1.2}`, 2.3) : eye(EX[0], L.eyes) + eye(EX[1], L.eyes);
  const blush = BACK ? '' : (SIDE ? [80] : [37.5, 82.5]).map(x => `<ellipse cx="${x}" cy="79" rx="6.2" ry="3.6" fill="${PINK}" opacity=".7"/>`).join('');
  const NX = SIDE ? 91.6 : 60, my = 80;
  const beak = BACK ? '' : pen
    ? (SIDE ? `<path d="M90 73.6 Q98.4 75.4 90.6 79.4 Q89 77 90 73.6 Z" fill="#f6b25a" stroke="${LINE}" stroke-width="1.5" stroke-linejoin="round"/>` : `<path d="M58 75 Q60 74 62 75 Q61.1 77.2 60 77.2 Q58.9 77.2 58 75 Z" fill="#f6b25a" stroke="${LINE}" stroke-width="1.5" stroke-linejoin="round"/>`)
    : (SIDE ? (A === 'monkey' ? '' : `<ellipse cx="93.6" cy="74.6" rx="1.9" ry="1.5" fill="${LINE}"/>`) : (A === 'monkey' ? '' : `<ellipse cx="60" cy="75.8" rx="1.8" ry="1.3" fill="${LINE}"/>`));
  const mx = SIDE ? 87.4 : 60, mY = pen ? my + 1.2 : my;
  const mouth = BACK ? '' : {
    smile: `<path d="M${mx - 2.3} ${mY} Q${mx - 2.4} ${mY + 5.4} ${mx} ${mY + 5.4} Q${mx + 2.4} ${mY + 5.4} ${mx + 2.3} ${mY}" fill="#f28c9c" stroke="${LINE}" stroke-width="1.3" stroke-linejoin="round"/>` + Ln(`M${mx - 5} ${mY - 1.6} Q${mx - 2.5} ${mY + 1.8} ${mx} ${mY - .4} Q${mx + 2.5} ${mY + 1.8} ${mx + 5} ${mY - 1.6}`, 1.7),
    laugh: `<path d="M${mx - 4.4} ${mY - 2} Q${mx} ${mY - 1} ${mx + 4.4} ${mY - 2} Q${mx + 3.8} ${mY + 4.6} ${mx} ${mY + 4.6} Q${mx - 3.8} ${mY + 4.6} ${mx - 4.4} ${mY - 2} Z" fill="#d9606f" stroke="${LINE}" stroke-width="1.5" stroke-linejoin="round"/><ellipse cx="${mx}" cy="${mY + 2.6}" rx="2.4" ry="1.4" fill="#f7a4ae"/>`,
    o: `<ellipse cx="${mx}" cy="${mY + .6}" rx="2.1" ry="2.5" fill="#d9606f" stroke="${LINE}" stroke-width="1.4"/>`,
    tongue: Ln(`M${mx - 3.6} ${mY - 1.2} Q${mx - 1.8} ${mY + 1} ${mx} ${mY - 1} Q${mx + 1.8} ${mY + 1} ${mx + 3.6} ${mY - 1.2}`, 1.6) + `<path d="M${mx + .4} ${mY} Q${mx + .6} ${mY + 4.2} ${mx + 2.6} ${mY + 4} Q${mx + 4.2} ${mY + 3.6} ${mx + 3.2} ${mY - .4}" fill="#f28c9c" stroke="${LINE}" stroke-width="1.3" stroke-linejoin="round"/>`,
  }[L.mouth];
  const ST = new Set();   // 얼굴 스티커 기능은 뺐어요
  const heartAt = (x, y, sc) => `<path transform="translate(${x} ${y}) scale(${sc})" d="M0 2.6 C-3.2 0 -4 -2.4 -2.2 -3.4 C-1 -4 0 -3.2 0 -2.2 C0 -3.2 1 -4 2.2 -3.4 C4 -2.4 3.2 0 0 2.6 Z" fill="#f27f97" stroke="${LINE}" stroke-width=".7" stroke-linejoin="round"/>`;
  const starAt = (x, y, r, fill) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; d += (i ? 'L' : 'M') + (x + rr * Math.cos(a)).toFixed(1) + ' ' + (y + rr * Math.sin(a)).toFixed(1); } return `<path d="${d}Z" fill="${fill}" stroke="${LINE}" stroke-width=".9" stroke-linejoin="round"/>`; };
  const stickerUnder = (ST.has('hearts') ? [36, 84].map(x => heartAt(x, 80.5, 1.15)).join('') : blush)
    + (ST.has('freckles') ? [[33, 76.5], [36.4, 75], [37.6, 78], [83, 76.5], [86.4, 75], [82.4, 78]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".85" fill="#b5835f" opacity=".85"/>`).join('') : '');
  const stickerOver = (ST.has('glasses') ? `<g fill="rgba(255,255,255,.22)" stroke="${LINE}" stroke-width="1.5"><circle cx="${EX[0]}" cy="${ey}" r="7.6"/><circle cx="${EX[1]}" cy="${ey}" r="7.6"/></g>` + Ln(`M${EX[0] + 7.6} ${ey - 1} Q60 ${ey - 4.5} ${EX[1] - 7.6} ${ey - 1}`, 1.4) : '')
    + (ST.has('bandaid') ? `<g transform="translate(73 60) rotate(-24)"><rect x="-7" y="-2.6" width="14" height="5.2" rx="2.6" fill="#f3c9a0" stroke="${LINE}" stroke-width="1"/><rect x="-2.4" y="-2.6" width="4.8" height="5.2" fill="#e8b48a"/><circle cx="-1" cy="-.9" r=".45" fill="#b88660"/><circle cx="1" cy=".9" r=".45" fill="#b88660"/></g>` : '')
    + (ST.has('star') ? starAt(31, 67, 3.6, '#ffd66b') : '')
    + (ST.has('flower') ? `<g transform="translate(85 56)">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-3" rx="2.2" ry="3" transform="rotate(${a})" fill="#ffb3c4" stroke="${LINE}" stroke-width=".8"/>`).join('')}<circle r="1.8" fill="#ffd66b" stroke="${LINE}" stroke-width=".8"/></g>` : '');
  const face = stickerUnder + `<g class="peyes">${eyes}</g>` + beak + mouth + stickerOver
    + (opts.expr === 'sleepy' ? `<text x="88" y="48" class="pz" font-family="var(--mono),monospace" font-size="9" font-weight="700" fill="#8a93b0">z</text><text x="95" y="39" class="pz pz2" font-family="var(--mono),monospace" font-size="12" font-weight="700" fill="#8a93b0">Z</text>` : '')
    + (opts.expr === 'sad' ? EX.map(x => `<path d="M${x - 1} ${ey + 4} C${x - 3} ${ey + 9} ${x - 2} ${ey + 14} ${x} ${ey + 15} C${x + 2} ${ey + 14} ${x + 2.5} ${ey + 9} ${x + 1} ${ey + 4} Z" fill="#9fd3ff" stroke="${LINE}" stroke-width=".9"/>`).join('') : '')
    + (opts.expr === 'think' || opts.expr === 'sorry' ? `<path d="M93 52 C90 57 90 61 93 62 C96 61 96 57 93 52 Z" fill="#bfe3ff" stroke="${LINE}" stroke-width="1"/>` : '')
    + (opts.expr === 'think' ? `<text x="98" y="46" font-family="var(--mono),monospace" font-size="15" font-weight="700" fill="${LINE}">?</text>` : '')
    + (opts.expr === 'proud' ? `<path class="spark" d="M95 44 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6z" fill="#ffd66b" stroke="${LINE}" stroke-width=".8"/><path class="spark s2" d="M22 50 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2z" fill="#ffd66b" stroke="${LINE}" stroke-width=".8"/>` : '');
  // 동물마다 소품: 뵤=방울, 뭉=구름 핀, 통=당근 핀, 기니=나비넥타이
  const pinAt = (x, y, inner) => `<g transform="translate(${x} ${y}) rotate(-18)">${inner}</g>`;
  const prop = {
    bear: pinAt(36, 53, `<path d="M-6 3 C-9 3 -9 -2 -5.5 -2 C-5 -6 1 -7 2 -3 C5 -5 9 -2 7 2 C8 4 6 5 4.5 5 L-5 5 C-6.5 5 -7 4 -6 3 Z" fill="#fff" stroke="${LINE}" stroke-width="1.2" stroke-linejoin="round"/>`),
    rabbit: pinAt(37, 54, `<path d="M-2 -4 L2 -4 L0.5 8 Z" fill="#f59a4a" stroke="${LINE}" stroke-width="1.2" stroke-linejoin="round"/><path d="M0 -4 l-3 -4 M0 -4 l0 -5 M0 -4 l3 -4" stroke="#6fa65a" stroke-width="1.6" stroke-linecap="round"/>`),
    dog: '', cat: '', penguin: '',
  }[A] || '';
  const neck = A === 'cat' ? `<path d="M44 93 C52 97 68 97 76 93" stroke="#e46d6d" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="60" cy="98" r="3.4" fill="#ffd66b" stroke="${LINE}" stroke-width="1.3"/><path d="M58 98.6 h4" stroke="${LINE}" stroke-width="1"/>`
    : A === 'penguin' && !BACK ? `<path d="M60 96 L52 92 L52 100 Z M60 96 L68 92 L68 100 Z" fill="#e46d6d" stroke="${LINE}" stroke-width="1.3" stroke-linejoin="round"/><circle cx="60" cy="96" r="2" fill="#c94f55" stroke="${LINE}" stroke-width="1.1"/>` : '';
  // 이름표
  const bd = BUDDIES[A];
  const tag = opts.noTag ? '' : `<g transform="translate(76 101) rotate(8)"><rect x="-7.5" y="-3.6" width="15" height="7.2" rx="2" fill="#fff" stroke="${LINE}" stroke-width=".9"/><text x="0" y=".3" text-anchor="middle" dominant-baseline="central" font-size="${bd.ko.length > 1 ? 4.6 : 5.4}" font-weight="700" fill="${LINE}" font-family="-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif">${bd.ko}</text></g>`;

  /* 모자 (조금 기울여 귀엽게) */
  const hc = L.hatColor, hD = shade(hc, -.18);
  let hat = '';
  if (L.hat === 'cap') hat = P('M43 42 C42 27 78 27 77 42 Z', hc) + P('M42 40 L78 40 L78 45 L42 45 Z', hD) + P('M48 45 C56 49 70 49 80 45 C76 50 54 51 48 45 Z', '#3d3f4a')
    + `<circle cx="60" cy="34" r="3.3" fill="#ffd66b" stroke="${LINE}" stroke-width="1.5"/>`;
  else if (L.hat === 'beret') hat =   // 폭신한 빵 모양 베레모 + 꼭지
    P('M58.5 27.5 C58.4 24.6 61.6 24.4 61.7 27.3 Z', hD)
    + P('M37 40.5 C31 35 41 26.5 59 26.5 C78 26.5 89 33 84.5 39.5 C81.5 43.6 70 45 60 44.8 C50 44.6 40.5 43.6 37 40.5 Z', hc)
    + P('M41 41.6 C50 44.8 70 45.2 81.6 41.6 L81.6 43.4 C70 47 50 46.6 41 43.4 Z', hD)
    + `<path d="M48 31.5 C53 29.6 59 29.2 63 29.5" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>`;
  else if (L.hat === 'bucket') hat =  // 폭 눌러쓴 동그란 버킷햇: 높은 머리 + 아래로 처진 넓은 챙
    P('M44.5 40 C43.5 28.5 48.5 22.5 60 22.5 C71.5 22.5 76.5 28.5 75.5 40 Z', hc)
    + P('M44.3 34.6 C54.5 33 65.5 33 75.7 34.6 L75.7 40.2 C65.5 39 54.5 39 44.3 40.2 Z', hD)
    + P('M34.5 44.6 C38 37.6 82 37.6 85.5 44.6 C87 49 82.2 50.6 78.6 49.2 C67 45.4 53 45.4 41.4 49.2 C37.8 50.6 33 49 34.5 44.6 Z', hc)
    + `<path d="M39.5 46.2 C52.5 42.4 67.5 42.4 80.5 46.2" fill="none" stroke="${LINE}" stroke-width=".9" stroke-dasharray="1.6 1.6" opacity=".5"/>`
    + `<path d="M50 27.2 C53.5 25.6 57 25.2 60 25.4" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>`
    + `<circle cx="70.5" cy="37.4" r="2.3" fill="#ffd66b" stroke="${LINE}" stroke-width="1"/>`;
  else if (L.hat === 'beanie') hat = P('M41 44 C39 24 81 24 79 44 Z', hc) + P('M40 39 C52 36 68 36 80 39 L80 45 C68 42 52 42 40 45 Z', hD)
    + `<circle cx="60" cy="25" r="5" fill="#fff7ea" stroke="${LINE}" stroke-width="${LW}"/>`;
  if (BACK && (L.hat === 'cap' || L.hat === 'bucket')) hat = hat.replace(/<circle[^>]*\/>/g, '');
  const hatG = hat ? `<g transform="translate(60 47) rotate(-9) scale(.74) translate(-60 -43)">${hat}</g>` : '';   // 작게, 머리에 살짝 파묻히게

  const hoodOn = !!o.hood;
  const headAll = (hoodOn ? '' : earsBack) + head + (hoodOn ? '' : earsFront) + face + (hoodOn ? W8.hood : hatG) + (hoodOn ? '' : prop);
  if (opts.mini) return `<svg class="mini" viewBox="12 14 96 96" aria-hidden="true">${defs}<g>${headAll}</g></svg>`;

  /* 몸: 옷을 입은 동글한 몸통 + 양옆 팔 + 짧은 두 다리 (옷이 몸에 그대로 입혀져요) */
  const W = W8, showcase = !!opts.showcase;
  const TOPC = W.top || fur, SLV = W.sleeve || fur;
  const footC = pen ? '#f6b25a' : fur;
  const legC = W.legs || fur;
  const legs = P(LEGS_D, legC) + (W.bottom ? `<g clip-path="url(#${k}l)"><rect x="40" y="114" width="40" height="7.4" fill="${W.bottom}"/><path d="M44 121.4 H56 M64 121.4 H76" stroke="${LINE}" stroke-width="1.2"/></g>` : '') + (W.legsInner ? `<g clip-path="url(#${k}l)">${W.legsInner}</g>` : '')
    + (footC !== legC ? `<g clip-path="url(#${k}l)"><rect x="40" y="122.4" width="40" height="6" fill="${footC}"/></g>` : '') + `<path d="${LEGS_D}" fill="none" stroke="${LINE}" stroke-width="${LW}" stroke-linejoin="round"/>`;
  const BD = W.dress ? DRESS_D : TORSO_D;
  const dressFill = W.dress ? (W.waist ? `<rect x="20" y="${W.waist}" width="80" height="20" fill="${W.dress}"/><path d="M20 ${W.waist} H100" stroke="${LINE}" stroke-width="1.1"/>` : `<rect x="20" y="80" width="80" height="50" fill="${W.dress}"/>`)
    + (W.pleats ? [44, 50.5, 57, 63, 69.5, 76].map(x => `<path d="M${x + (x - 60) * -.08} ${(W.waist || 108) + 2} L${x + (x - 60) * .16} 124" stroke="${LINE}" stroke-width=".8" opacity=".7"/>`).join('') : '')
    + `<path d="M34 121.6 H86" stroke="#ffffff" stroke-width="1" opacity=".45"/>` : '';
  const one = !W.dress;   // 원피스가 아니면 몸통+다리 한 덩어리
  const bodyFill = one
    ? `<rect x="20" y="80" width="80" height="${W.bottom || W.legs ? 34 : 50}" fill="${TOPC}"/>`
      + (W.bottom ? `<rect x="20" y="113.6" width="80" height="9.6" fill="${W.bottom}"/><path d="M20 113.6 H100" stroke="${LINE}" stroke-width="1.1"/><path d="M36 123.2 H57 M63 123.2 H84" stroke="${LINE}" stroke-width="1.1"/>` : '')
      + (W.legs ? `<rect x="20" y="113" width="80" height="20" fill="${W.legs}"/>${W.legsInner || ''}` : '')
      + (!W.bottom && !W.legs && W.top ? `<rect x="20" y="118" width="80" height="14" fill="${fur}"/><path d="M36 118 H84" stroke="${LINE}" stroke-width="1.1"/>` : '')
      + (footC !== fur ? `<rect x="20" y="124.6" width="80" height="6" fill="${footC}"/>` : '')
    : `<rect x="20" y="80" width="80" height="45" fill="${TOPC}"/>${dressFill}`;
  const belly = pen && !W.top && !BACK ? `<ellipse cx="60" cy="108.6" rx="15.6" ry="14" fill="#ffffff"/>` : '';
  const torso = P(BD, fur) + `<g clip-path="url(#${k}b)">${bodyFill}${belly}${BACK || SIDE ? '' : W.inner}</g>`
    + `<path d="${BD}" fill="none" stroke="${LINE}" stroke-width="${LW}" stroke-linejoin="round"/>`;
  // 팔: 몸통 뒤에서 자연스럽게 이어져 나온 짧은 팔 (어깨 쪽은 소매색, 끝은 털색)
  const armsC = W.arm || fur;
  const armOne = d => P(d, armsC) + (W.arm || !W.top ? '' : `<g clip-path="url(#${k}a)"><rect x="20" y="86" width="80" height="18.6" fill="${SLV}"/><path d="M20 104.6 H100" stroke="${W.cuff || LINE}" stroke-width="${W.cuff ? 2 : 1}"/></g><path d="${d}" fill="none" stroke="${LINE}" stroke-width="${LW}" stroke-linejoin="round"/>`);
  const arms = armOne(ARM_D) + armOne(mirX(ARM_D));
  const gapD = W.dress ? 'M42 94.4 C40.8 96.6 39.8 98.8 39 101' : 'M41 93.6 C39.2 95.8 37.8 98.4 37 101.2';
  const gapC = W.arm || (W.top ? SLV : fur);
  // 바깥 윤곽선은 끊기지 않게: 안쪽 이음선만 지운 뒤, 팔의 바깥선을 다시 그려요 (겨드랑이 쪽으로 살짝 들어가요)
  const armLine = 'M47 91.4 C39.6 92.4 31.6 98.6 29 105.4 C27.4 110 31 113 34.8 111 C36.7 110 38.6 108.6 40.4 107';
  const armGap = `<path d="${gapD}" fill="none" stroke="${gapC}" stroke-width="2.6" stroke-linecap="round"/><path d="${mirX(gapD)}" fill="none" stroke="${gapC}" stroke-width="2.6" stroke-linecap="round"/>` + Ln(armLine) + Ln(mirX(armLine));
  // 배달부니까 오른손에 작은 편지 (옷장에서는 내려놓아요)
  const letter = showcase || view !== 'front' ? '' : `<g transform="translate(90.6 112) rotate(14)">${P('M-5.6 -3.8 L5.6 -3.8 L5.6 3.8 L-5.6 3.8 Z', '#fffdf6', 'stroke-width="1.3"')}${Ln('M-5.2 -3.4 L0 .6 L5.2 -3.4', 1)}<path d="M1.6 .8 c0-.8 1.1-1.1 1.4-.3 c.3-.8 1.4-.5 1.4.3 c0 .8-1.4 1.6-1.4 1.6 s-1.4-.8-1.4-1.6z" fill="${PINK}"/></g>`;
  const curl = (d) => `<path d="${d}" fill="none" stroke="${LINE}" stroke-width="6.4" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${fur}" stroke-width="3.2" stroke-linecap="round"/>`;
  const tail = A === 'monkey' ? curl('M77 112 C89 114 95 105 91.4 99 C88.6 94.6 83 96.6 84.6 100.4 C85.6 102.8 88.6 102 88.6 100.2') : A === 'dog' || A === 'cat' ? P(A === 'cat' ? 'M79 114 C92 113 96 101 92 93 C90 90 87 92 88 95 C90 102 86 108 79.6 109.6 Z' : 'M79.4 112 C88 112 92 106 91 101 C90 98 87 99 87 102 C87 105 84 107 79.6 107.2 Z', fur) : A === 'rabbit' || A === 'bear' ? `<circle cx="80" cy="117" r="5" fill="${fur}" stroke="${LINE}" stroke-width="${LW}"/>` : '';
  const tagS = `<g transform="translate(72.6 110.4) rotate(6)"><rect x="-6.4" y="-3.2" width="12.8" height="6.4" rx="1.8" fill="#fff" stroke="${LINE}" stroke-width=".8"/><text x="0" y=".3" text-anchor="middle" dominant-baseline="central" font-size="${bd.ko.length > 1 ? 4 : 4.8}" font-weight="700" fill="${LINE}" font-family="-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif">${bd.ko}</text></g>`;

  // 옆·뒤에서 본 꼬리, 몸통 폭
  const tailB = BACK ? (A === 'monkey' ? curl('M60 112 C60 104 66 100 69.6 103.4 C72.4 106.2 69 110 66.4 108.4 C64.8 107.4 65.6 105.4 67 105.6') : A === 'dog' ? P('M58.4 111 C55.4 106 56.2 100.2 60.2 99.2 C63 98.6 64 101.6 62 103.8 C60.8 105.4 60.8 108.2 62 111 Z', fur) : A === 'penguin' ? P('M55 116 L60 121.6 L65 116 Z', fur) : '') : '';
  const tailS = SIDE ? (A === 'monkey' ? curl('M45 111 C33 112 28 104 31.6 98.6 C34.4 94.4 40 96.6 38.4 100.4 C37.4 102.8 34.4 102 34.4 100.2') : A === 'dog' ? P('M45 111 C35 111.6 30.6 105 31.6 99.6 C32.4 96.6 35.6 97.4 35.6 100.4 C35.6 104 38.6 106.4 44.6 106.6 Z', fur) : A === 'penguin' ? P('M46 114 L38.6 118.6 L46.6 119.2 Z', fur) : '') : '';
  const neckV = SIDE ? `<g transform="translate(72 96) scale(.55 1) translate(-60 -96)">${neck}</g>` : neck;
  const squeeze = inner => SIDE ? `<g transform="translate(60 0) scale(.74 1) translate(-60 0)">${inner}</g>` : inner;
  const bodyFront = BACK ? `${arms}${one ? '' : legs}${torso}${armGap}${tailB}` : SIDE ? `${tailS}${squeeze(legs + torso)}${arms}`
    : `<g class="ptail">${tail}</g>${arms}${one ? '' : legs}${torso}${armGap}${W.over}${opts.noTag || o.id !== 'summer' ? '' : tagS}${letter}`;
  const hoodBack = BACK && o.hood ? `<path d="M19 68 C18 44 36 31 60 31 C84 31 102 44 101 68 C101 88 86 98 60 98 C34 98 19 88 19 68 Z" fill="${W.top}" stroke="${LINE}" stroke-width="1.9"/><g fill="#f08bb2"><ellipse cx="42" cy="58" rx="7" ry="5"/><ellipse cx="78" cy="74" rx="6" ry="4.4"/><ellipse cx="56" cy="84" rx="4" ry="3"/></g>` : '';
  const inner = `<g class="pbody"><g transform="translate(0 ${BODY_DY})">${bodyFront}<g class="phead">${headAll}${hoodBack}${BACK ? '' : neckV}</g></g></g>`;
  return `<svg viewBox="0 0 120 160" aria-hidden="true">${defs}${W.defs}
    <ellipse class="gshadow" cx="60" cy="140" rx="24" ry="4" fill="#000" opacity=".08"/>
    ${MIR ? `<g transform="translate(120 0) scale(-1 1)">${inner}</g>` : inner}
  </svg>`;
}

/* ---------- 5-2. 나라 꽃 우표 (수채화 느낌, 파일 안에서 직접 그림) ----------
   나라별 국화 자료: Wikipedia "List of national flowers" (doc.surf 미러에서 확인, 2026-11-12)
   비공식 국화도 포함. 목록에 없는 나라는 'Wildflower'(들꽃)로 표시해요. 그림은 꽃 종류 24가지 중 가장 가까운 모양을 써요. */
const FLOWERS = window.__FLOWERS__ || {};
function rng(seed) { let s = (seed >>> 0) || 7; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function hashStr(t) { let h = 2166136261; for (const ch of String(t)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }
const GREEN = '#7d9877', GREEN_D = '#5d7a5a', BROWN = '#8a6a55';
// 꽃잎: (0,0)에서 위쪽(-y)으로 뻗는 모양
const petalD = (L, W, r = .9) => `M0 0 C${W} ${-L * .22} ${W * r} ${-L * .82} 0 ${-L} C${-W * r} ${-L * .82} ${-W} ${-L * .22} 0 0Z`;
const notchD = (L, W) => `M0 0 C${W} ${-L * .25} ${W} ${-L * .9} ${W * .38} ${-L} C${W * .12} ${-L * .96} 0 ${-L * .86} 0 ${-L * .86} C0 ${-L * .86} ${-W * .12} ${-L * .96} ${-W * .38} ${-L} C${-W} ${-L * .9} ${-W} ${-L * .25} 0 0Z`;
function wp(d, c, x, y, a, op = .62) {        // 수채화 꽃잎: 바탕 + 진한 밑동 + 밝은 결
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(1)})"><path d="${d}" fill="${c}" fill-opacity="${op}"/>`
    + `<path d="${d}" fill="${shade(c, -.28)}" fill-opacity=".28" transform="scale(.55)"/>`
    + `<path d="${d}" fill="#fff" fill-opacity=".22" transform="scale(.32 .8) translate(0 -2)"/>`
    + `<path d="${d}" fill="none" stroke="${shade(c, -.35)}" stroke-opacity=".25" stroke-width=".7"/></g>`;
}
const leaf = (x, y, a, L = 26, W = 8, c = GREEN, op = .55) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="${petalD(L, W, .8)}" fill="${c}" fill-opacity="${op}"/><path d="M0 0 L0 ${-L * .92}" stroke="${GREEN_D}" stroke-opacity=".35" stroke-width=".8"/></g>`;
const stem = (d, c = GREEN_D, w = 1.8, op = .6) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-opacity="${op}" stroke-linecap="round"/>`;
const dot = (x, y, r, c, op = .7) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${c}" fill-opacity="${op}"/>`;
const ring = (n, f, off = 0) => { let s = ''; for (let i = 0; i < n; i++) s += f(off + i * 360 / n, i); return s; };

const FLOWER_ART = {
  rose(c1, c2, R) {
    let s = leaf(30, 78, -55, 24, 9) + leaf(70, 80, 50, 22, 8) + stem('M50 92 Q48 75 50 62');
    s += ring(5, a => wp(petalD(30, 22, 1.2), c1, 50, 48, a, .48), R() * 72);
    s += ring(5, a => wp(petalD(21, 16, 1.2), c1, 50, 48, a, .5), 36 + R() * 20);
    s += dot(50, 48, 10, c2, .45) + `<path d="M44 48 C44 40 56 40 56 47 C56 53 47 54 46 49 C45 45 52 44 52 48" fill="none" stroke="${shade(c2, -.2)}" stroke-width="1.3" stroke-opacity=".6"/>`;
    return s;
  },
  sakura(c1, c2, R) {
    let s = stem('M6 84 C30 70 48 60 94 26', BROWN, 2.6, .65) + stem('M48 60 C56 70 62 76 70 86', BROWN, 1.6, .55);
    const bloom = (x, y, k) => ring(5, a => wp(notchD(15 * k, 9 * k), c1, x, y, a, .6), R() * 72)
      + dot(x, y, 3.2 * k, c2, .6) + ring(7, a => `<path d="M${x} ${y} l${(Math.sin(a * Math.PI / 180) * 7 * k).toFixed(1)} ${(-Math.cos(a * Math.PI / 180) * 7 * k).toFixed(1)}" stroke="${c2}" stroke-width=".7" stroke-opacity=".55"/>`);
    s += bloom(34, 60, 1) + bloom(68, 38, 1.15) + bloom(80, 64, .8) + wp(petalD(8, 5), c1, 20, 72, -30, .55) + wp(petalD(8, 5), c1, 88, 24, 40, .55);
    return s;
  },
  hibiscus(c1, c2, R) {
    let s = leaf(24, 82, -60, 26, 10) + leaf(80, 84, 64, 24, 9);
    s += ring(5, a => wp(petalD(36, 24, 1.15), c1, 50, 52, a, .55), 10 + R() * 30);
    s += ring(10, a => `<path d="M50 52 l${(Math.sin(a * Math.PI / 180) * 18).toFixed(1)} ${(-Math.cos(a * Math.PI / 180) * 18).toFixed(1)}" stroke="${c2}" stroke-width=".8" stroke-opacity=".35"/>`);
    s += dot(50, 52, 9, c2, .55) + stem('M50 52 C56 40 62 32 68 22', '#e9c46a', 2.2, .85) + dot(68, 22, 2.6, '#f2c14e', .9) + dot(64, 26, 1.8, '#f2c14e', .9) + dot(71, 25, 1.8, '#f2c14e', .9);
    return s;
  },
  lotus(c1, c2, R) {
    let s = `<ellipse cx="50" cy="82" rx="42" ry="9" fill="${GREEN}" fill-opacity=".42"/><ellipse cx="62" cy="80" rx="20" ry="5" fill="${GREEN_D}" fill-opacity=".25"/>`;
    for (const a of [-72, 72, -50, 50]) s += wp(petalD(30, 12, .6), c1, 50, 76, a, .45);
    for (const a of [-26, 26, 0]) s += wp(petalD(40, 13, .6), c1, 50, 76, a + (R() - .5) * 4, .55);
    s += wp(petalD(14, 6, .6), c2, 50, 64, 0, .35);
    return s;
  },
  tulip(c1, c2, R) {
    let s = stem('M50 94 C50 80 50 70 50 58') + leaf(48, 94, -24, 46, 9) + leaf(53, 92, 30, 36, 8);
    s += wp(petalD(34, 15, .85), c1, 50, 62, -20, .55) + wp(petalD(34, 15, .85), c1, 50, 62, 20, .55) + wp(petalD(37, 13, .85), c1, 50, 62, 0, .6);
    s += wp(petalD(12, 6), c2, 50, 60, 0, .35);
    return s;
  },
  iris(c1, c2, R) {
    let s = stem('M50 94 L50 54') + leaf(48, 94, -14, 44, 6) + leaf(52, 94, 12, 40, 6);
    for (const a of [-28, 0, 28]) s += wp(petalD(28, 9, .8), c1, 50, 46, a, .55);
    for (const a of [-140, 140, 180]) s += wp(petalD(30, 12, 1), shade(c1, -.1), 50, 48, a, .6);
    for (const a of [-140, 140, 180]) s += wp(petalD(12, 4), c2, 50, 50, a, .75);
    return s;
  },
  orchid(c1, c2, R) {
    let s = stem('M84 94 C78 70 70 60 56 50', GREEN_D, 1.6) + leaf(80, 94, -30, 30, 9);
    for (const a of [0, 125, 235]) s += wp(petalD(30, 7.5, .9), c1, 50, 48, a, .55);
    for (const a of [62, -62]) s += wp(petalD(26, 15, 1.1), c1, 50, 48, a, .6);
    s += wp(petalD(22, 13, 1.2), c2, 50, 50, 180, .7) + dot(50, 46, 3, '#fff', .8);
    return s;
  },
  sunflower(c1, c2, R) {
    let s = stem('M50 94 L50 70', GREEN_D, 2.6) + leaf(50, 86, -60, 24, 10) + leaf(50, 82, 62, 22, 9);
    s += ring(22, a => wp(petalD(22, 5.5, .8), c1, 50 + Math.sin(a * Math.PI / 180) * 12, 46 - Math.cos(a * Math.PI / 180) * 12, a, .62), R() * 16);
    s += dot(50, 46, 14, c2, .82);
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i) * 2.4; s += dot(50 + Math.cos(a) * r, 46 + Math.sin(a) * r, .9, '#2b1d14', .5); }
    return s;
  },
  daisy(c1, c2, R) {
    let s = stem('M50 94 C52 80 50 66 50 52') + leaf(51, 84, 50, 20, 6) + stem('M50 80 C40 70 30 64 24 60', GREEN_D, 1.2) ;
    s += ring(18, a => wp(petalD(26, 4.8, .8), c1, 50 + Math.sin(a * Math.PI / 180) * 5, 44 - Math.cos(a * Math.PI / 180) * 5, a, .62), R() * 20);
    s += dot(50, 44, 7, c2, .85) + ring(9, a => wp(petalD(11, 2.6, .8), c1, 24 + Math.sin(a * Math.PI / 180) * 2, 58 - Math.cos(a * Math.PI / 180) * 2, a, .55)) + dot(24, 58, 3, c2, .8);
    return s;
  },
  poppy(c1, c2, R) {
    let s = stem('M50 94 C46 80 52 70 50 58', GREEN_D, 1.5) + stem('M50 84 C62 78 70 70 72 60', GREEN_D, 1.2) + `<ellipse cx="72" cy="56" rx="4" ry="6" fill="${GREEN}" fill-opacity=".55"/>`;
    s += ring(4, a => wp(petalD(30, 26, 1.3), c1, 50, 48, a, .52), 45 + R() * 30);
    s += dot(50, 48, 7, c2, .78) + ring(12, a => dot(50 + Math.sin(a * Math.PI / 180) * 9.5, 48 - Math.cos(a * Math.PI / 180) * 9.5, 1.1, c2, .6));
    return s;
  },
  jasmine(c1, c2, R) {
    let s = stem('M10 86 C34 70 60 60 92 30', GREEN_D, 1.6) + leaf(30, 74, -110, 20, 7) + leaf(56, 60, 70, 20, 7) + leaf(76, 44, -100, 18, 6);
    const st = (x, y, k) => ring(5, a => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="${petalD(13 * k, 5.5 * k, 1)}" fill="${shade(c1, -.25)}" fill-opacity=".35" transform="translate(.8 .8)"/><path d="${petalD(13 * k, 5.5 * k, 1)}" fill="${c1}" fill-opacity=".92"/></g>`, R() * 72) + dot(x, y, 2 * k, c2, .9);
    s += st(36, 56, 1.1) + st(66, 34, 1) + st(80, 60, .8) + wp(petalD(9, 3.5), c1, 22, 66, -40, .8);
    return s;
  },
  plumeria(c1, c2, R) {
    let s = leaf(22, 86, -48, 30, 11) + leaf(80, 88, 52, 28, 10);
    s += ring(5, a => `<g transform="translate(50 50) rotate(${a}) translate(4 0)">${wp(petalD(30, 14, 1.15), c1, 0, 0, 0, .8)}</g>`, R() * 72);
    s += ring(5, a => `<g transform="translate(50 50) rotate(${a}) translate(2 0)"><path d="${petalD(13, 6, 1)}" fill="${c2}" fill-opacity=".7"/></g>`, 0);
    return s;
  },
  protea(c1, c2, R) {
    let s = leaf(30, 92, -40, 26, 9) + leaf(70, 92, 40, 26, 9) + stem('M50 94 L50 72');
    for (const a of [-82, 82, -62, 62, -40, 40, -18, 18, 0]) s += wp(petalD(36, 8.5, .7), c1, 50, 70, a, .52);
    s += `<ellipse cx="50" cy="48" rx="15" ry="18" fill="${c2}" fill-opacity=".82"/>` + ring(9, a => `<path d="M50 62 Q${50 + Math.sin(a * Math.PI / 180) * 10} 48 50 32" stroke="${shade(c2, -.25)}" stroke-width=".7" fill="none" stroke-opacity=".5"/>`);
    return s;
  },
  peony(c1, c2, R) {
    let s = leaf(24, 82, -58, 26, 10) + leaf(78, 84, 56, 24, 10);
    s += ring(8, a => wp(petalD(32, 20, 1.3), c1, 50, 50, a + (R() - .5) * 10, .42), R() * 40);
    s += ring(7, a => wp(petalD(23, 15, 1.3), c1, 50, 50, a + (R() - .5) * 10, .48), 20);
    s += ring(6, a => wp(petalD(14, 10, 1.3), shade(c1, -.08), 50, 50, a, .55), 10);
    s += dot(50, 50, 4.5, c2, .5);
    return s;
  },
  edelweiss(c1, c2, R) {
    let s = stem('M50 94 L50 66', GREEN, 2) + leaf(50, 88, -50, 18, 5, '#9fb09a') + leaf(50, 86, 50, 16, 5, '#9fb09a');
    s += ring(9, a => wp(petalD(26 + R() * 6, 8, .7), c1, 50, 50, a, .85), R() * 40);
    for (let i = 0; i < 9; i++) s += dot(50 + (R() - .5) * 13, 50 + (R() - .5) * 13, 2.6, c2, .85);
    return s;
  },
  carnation(c1, c2, R) {
    let s = stem('M50 94 L50 60') + leaf(50, 84, -40, 22, 4) + leaf(50, 78, 44, 22, 4);
    s += `<path d="M44 66 L56 66 L54 54 L46 54Z" fill="${GREEN}" fill-opacity=".65"/>`;
    for (let i = 0; i < 16; i++) { const a = -85 + i * 170 / 15; s += wp(petalD(18 + R() * 8, 9, 1.3), i % 2 ? c1 : shade(c1, -.08), 50, 54, a, .5); }
    for (let i = 0; i < 9; i++) { const a = -60 + i * 15; s += wp(petalD(12 + R() * 4, 7, 1.3), c2, 50, 52, a, .35); }
    return s;
  },
  wattle(c1, c2, R) {
    let s = stem('M14 92 C30 60 50 40 86 18', GREEN_D, 1.5) + stem('M40 58 C52 64 66 66 84 62', GREEN_D, 1.2) + stem('M28 74 C24 60 22 50 24 36', GREEN_D, 1.1);
    for (let i = 0; i < 6; i++) s += leaf(20 + i * 12, 86 - i * 11, 120 + R() * 20, 18, 3);
    for (let i = 0; i < 34; i++) { const t = R(); const which = R(); let x, y; if (which < .5) { x = 14 + t * 72; y = 92 - t * 74; } else if (which < .8) { x = 40 + t * 44; y = 58 + Math.sin(t * 3) * 6; } else { x = 26 - t * 3; y = 74 - t * 38; } s += dot(x + (R() - .5) * 9, y + (R() - .5) * 9, 2.6 + R() * 2.4, i % 3 ? c1 : c2, .62); }
    return s;
  },
  trumpet(c1, c2, R) {
    let s = stem('M10 18 C40 8 70 14 92 30', GREEN_D, 1.8) + leaf(30, 14, -70, 18, 6) + leaf(70, 16, 80, 18, 6);
    const tr = (x, y, a, k) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})"><path d="M0 -14 L0 0" stroke="${GREEN_D}" stroke-width="1.2" stroke-opacity=".6"/><path d="M-4 0 C-5 12 -12 24 -14 30 C-6 33 6 33 14 30 C12 24 5 12 4 0Z" fill="${c1}" fill-opacity=".6"/><path d="M-2 4 C-3 14 -7 24 -8 28 C-3 30 3 30 8 28 C7 24 3 14 2 4Z" fill="${shade(c1, -.25)}" fill-opacity=".25"/><ellipse cx="0" cy="30" rx="13" ry="3.5" fill="${c2}" fill-opacity=".55"/></g>`;
    s += tr(30, 26, 12, 1) + tr(56, 26, -4, 1.15) + tr(80, 34, -16, .95);
    return s;
  },
  bell(c1, c2, R) {
    let s = stem('M22 94 C26 60 46 30 82 22', GREEN_D, 1.6) + leaf(18, 94, -6, 50, 12, GREEN, .45) + leaf(30, 94, 20, 40, 10, GREEN, .4);
    const pts = [[38, 50], [48, 38], [60, 30], [72, 25], [43, 44], [54, 34]];
    pts.forEach(([x, y], i) => { const k = 1 - i * .06; s += stem(`M${x} ${y} l0 7`, GREEN_D, .9) + `<g transform="translate(${x} ${y + 7}) scale(${k})"><path d="M-6 0 C-6 -7 6 -7 6 0 L7 7 C4 5 2 7 0 5 C-2 7 -4 5 -7 7Z" fill="${c1}" fill-opacity=".85"/><path d="M-6 0 C-6 -7 6 -7 6 0 L7 7 C4 5 2 7 0 5 C-2 7 -4 5 -7 7Z" fill="none" stroke="${c2}" stroke-opacity=".5" stroke-width=".7"/></g>`; });
    return s;
  },
  cornflower(c1, c2, R) {
    let s = stem('M50 94 C48 78 50 64 50 54') + leaf(50, 88, -30, 28, 3.5) + leaf(50, 80, 34, 26, 3.5);
    s += `<path d="M44 60 C44 52 56 52 56 60 L54 64 L46 64Z" fill="${GREEN}" fill-opacity=".6"/>`;
    s += ring(10, a => `<g transform="translate(50 46) rotate(${a})"><path d="${petalD(24, 6, .9)}" fill="${c1}" fill-opacity=".6"/><path d="M-5 -22 l2 -6 l2 4 l1 -5 l2 5 l2 -4 l1 6" fill="${c1}" fill-opacity=".7"/></g>`, R() * 36);
    s += dot(50, 46, 6, c2, .75);
    return s;
  },
  maple(c1, c2, R) {
    const leafD = 'M50 92 L50 74 L30 78 L34 68 L14 56 L22 52 L16 36 L30 40 L32 30 L44 42 L40 16 L48 22 L50 10 L52 22 L60 16 L56 42 L68 30 L70 40 L84 36 L78 52 L86 56 L66 68 L70 78 L50 74Z';
    return `<path d="${leafD}" fill="${c1}" fill-opacity=".62" stroke-linejoin="round"/><path d="${leafD}" fill="${c2}" fill-opacity=".3" transform="translate(50 60) scale(.62) translate(-50 -60)"/><path d="M50 92 L50 22 M50 62 L24 48 M50 62 L76 48 M50 70 L34 74 M50 70 L66 74" stroke="${shade(c1, -.3)}" stroke-width="1" stroke-opacity=".45" fill="none"/>`;
  },
  magnolia(c1, c2, R) {
    let s = stem('M10 90 C30 80 42 72 50 64', BROWN, 2.6, .65) + leaf(30, 82, -110, 22, 8);
    for (const a of [-62, 62, -40, 40]) s += wp(petalD(30, 13, 1), c1, 50, 66, a, .8);
    for (const a of [-16, 16, 0]) s += wp(petalD(36, 14, 1), c1, 50, 66, a, .85);
    for (const a of [-40, 0, 40]) s += wp(petalD(13, 7, 1), c2, 50, 66, a, .45);
    return s;
  },
  lily(c1, c2, R) {
    let s = stem('M50 94 C52 80 50 66 50 58') + leaf(50, 88, -50, 26, 6) + leaf(50, 82, 56, 24, 6);
    s += ring(6, a => wp(petalD(32, 9, .75), c1, 50, 50, a, .62) + `<path d="M50 50 l${(Math.sin(a * Math.PI / 180) * 20).toFixed(1)} ${(-Math.cos(a * Math.PI / 180) * 20).toFixed(1)}" stroke="${c2}" stroke-width="2" stroke-opacity=".45"/>`, 30 + R() * 20);
    s += ring(6, a => `<path d="M50 50 q${(Math.sin(a * Math.PI / 180) * 8).toFixed(1)} -4 ${(Math.sin(a * Math.PI / 180) * 14).toFixed(1)} ${(-Math.cos(a * Math.PI / 180) * 14).toFixed(1)}" stroke="#c9a95a" stroke-width=".8" fill="none"/>` + dot(50 + Math.sin(a * Math.PI / 180) * 14, 50 - Math.cos(a * Math.PI / 180) * 14, 1.6, '#a8642c', .8), 0);
    return s;
  },
  lavender(c1, c2, R) {
    let s = '';
    for (const [x, tilt] of [[36, -8], [52, 2], [68, 10]]) {
      s += stem(`M${x} 94 L${x + tilt * 2} 30`, GREEN_D, 1.3);
      for (let i = 0; i < 9; i++) { const y = 34 + i * 5.2, xx = x + tilt * 2 * (1 - (y - 30) / 64); s += `<ellipse cx="${(xx - 2.5).toFixed(1)}" cy="${y}" rx="2.6" ry="3.6" fill="${c1}" fill-opacity=".62"/><ellipse cx="${(xx + 2.5).toFixed(1)}" cy="${y + 2}" rx="2.6" ry="3.6" fill="${i % 2 ? c2 : c1}" fill-opacity=".55"/>`; }
    }
    return s + leaf(44, 94, -20, 30, 3) + leaf(60, 94, 24, 28, 3);
  },
  wild(c1, c2, R) {
    let s = '';
    for (let i = 0; i < 9; i++) s += stem(`M${20 + i * 7} 96 Q${22 + i * 7 + (R() - .5) * 10} 76 ${18 + i * 7 + (R() - .5) * 16} ${60 + R() * 14}`, GREEN, 1, .45);
    const fl = (x, y, k, c) => ring(5, a => wp(petalD(9 * k, 5 * k, 1.1), c, x, y, a, .65), R() * 72) + dot(x, y, 1.8 * k, c2, .85);
    s += stem('M40 96 C40 70 36 54 34 44') + stem('M60 96 C62 72 66 58 70 50') + stem('M52 96 C52 80 52 70 52 64');
    s += fl(34, 42, 1.4, c1) + fl(70, 48, 1.15, c1) + fl(52, 62, .9, shade(c1, .2)) + dot(26, 64, 2.4, c1, .5) + dot(80, 70, 2, c1, .5);
    return s;
  },
};

const STAMP_PANELS = { warm: ['#a9b6bd', '#a7b49f', '#9aa7b8'], cool: ['#c2a69c', '#bfae8e', '#b9a2a6'], light: ['#9a8a92', '#8f9aa6', '#a39bb6', '#9aa597'] };
function stampInfo(key) {
  const f = featByKey[key];
  const fl = FLOWERS[key];
  if (fl) return { name: fl[0], type: fl[1], c1: fl[2], c2: fl[3], known: true };
  const pal = [['#e9a6b8', '#c4577a'], ['#f2cf6a', '#d39a2c'], ['#a9a0d8', '#6e5aa0'], ['#f6efe6', '#e6c46a'], ['#9ec3e6', '#4a6fb0']];
  const p = pal[hashStr(key) % pal.length];
  return { name: 'Wildflower', type: 'wild', c1: p[0], c2: p[1], known: false };
}
function panelColor(key, c1) {
  const n = parseInt(c1.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const lum = (r * .3 + g * .59 + b * .11) / 255;
  const pick = a => a[hashStr(key + 'p') % a.length];
  if (lum > .88) return pick(STAMP_PANELS.light);           // 흰 꽃 → 진한 회보라·청회색 바탕
  if (b > r && b > g) return pick(STAMP_PANELS.cool);        // 파랑·보라 꽃 → 따뜻한 바탕
  return pick(STAMP_PANELS.warm);                            // 빨강·분홍·노랑 꽃 → 차분한 회청·세이지 바탕
}
const stampCache = new Map();
/* 나라 우표 SVG. opts.cancel: 우표 위에 옅은 소인 자국 */
function stampSVG(key, opts = {}) {
  const ck = key + (opts.cancel ? 'c' : '');
  let tpl = stampCache.get(ck);
  if (!tpl) {
    const f = featByKey[key] || { en: 'WANDERLINES', cur: '' };
    const I = stampInfo(key), R = rng(hashStr(key));
    const art = (FLOWER_ART[I.type] || FLOWER_ART.wild)(I.c1, I.c2, R);
    const panel = panelColor(key, I.c1), cream = '#f7f0df';
    const name = f.en.toUpperCase();
    const fs = Math.min(15, 250 / Math.max(6, name.length * .95));
    let holes = '';
    for (let x = 6; x <= 156; x += 10.7) holes += `<circle cx="${x.toFixed(1)}" cy="0" r="4"/><circle cx="${x.toFixed(1)}" cy="200" r="4"/>`;
    for (let y = 6; y <= 196; y += 10.8) holes += `<circle cx="0" cy="${y.toFixed(1)}" r="4"/><circle cx="160" cy="${y.toFixed(1)}" r="4"/>`;
    const cur = f.cur || 'WL';
    const cancel = opts.cancel ? `<g fill="none" stroke="#3b3550" stroke-opacity=".38" stroke-width="1.6"><circle cx="34" cy="166" r="26"/><circle cx="34" cy="166" r="19"/><path d="M62 150 q8 -5 16 0 t16 0 t16 0 M62 160 q8 -5 16 0 t16 0 t16 0 M62 170 q8 -5 16 0 t16 0 t16 0"/></g>` : '';
    tpl = `<svg class="fstamp" viewBox="0 0 160 200" aria-hidden="true"><defs>
      <mask id="§m"><rect width="160" height="200" fill="#fff"/><g fill="#000">${holes}</g></mask>
      <filter id="§w" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="3" seed="${hashStr(key) % 97}"/><feDisplacementMap in="SourceGraphic" scale="5.5"/><feGaussianBlur stdDeviation=".45"/></filter>
      <filter id="§n"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4"/><feColorMatrix type="saturate" values="0"/></filter>
      <radialGradient id="§v" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#3a2f35" stop-opacity=".28"/></radialGradient></defs>
      <g mask="url(#§m)"><rect width="160" height="200" fill="#f8f4ec"/><rect width="160" height="200" filter="url(#§n)" opacity=".08"/></g>
      <rect x="13" y="13" width="134" height="174" fill="${panel}"/>
      <rect x="13" y="13" width="134" height="174" filter="url(#§n)" opacity=".13" style="mix-blend-mode:multiply"/>
      <g filter="url(#§w)" transform="translate(84 102) scale(1.36) translate(-50 -50)">${art}</g>
      <rect x="13" y="13" width="134" height="174" fill="url(#§v)"/>
      <text transform="translate(29 180) rotate(-90)" font-family="'Cormorant Garamond',Georgia,serif" font-weight="600" font-size="${fs.toFixed(1)}" letter-spacing="1.6" fill="${cream}" fill-opacity=".92">${esc(name)}</text>
      <text x="139" y="44" text-anchor="end" font-family="'Cormorant Garamond',Georgia,serif" font-weight="600" font-size="30" fill="${cream}" fill-opacity=".95">50</text>
      <text x="139" y="56" text-anchor="end" font-family="'Cormorant Garamond',Georgia,serif" font-style="italic" font-weight="500" font-size="11" letter-spacing="1" fill="${cream}" fill-opacity=".9">${esc(cur.toLowerCase())}</text>
      <text x="139" y="178" text-anchor="end" font-family="'Cormorant Garamond',Georgia,serif" font-style="italic" font-weight="500" font-size="${I.name.length > 16 ? 9.5 : 11.5}" letter-spacing=".6" fill="${cream}" fill-opacity=".95">${esc(I.name)}</text>
      <text x="139" y="164" text-anchor="end" font-family="'Space Mono',monospace" font-size="5.5" letter-spacing=".8" fill="${cream}" fill-opacity=".7">POSTAGE · 2026</text>
      ${cancel}</svg>`;
    stampCache.set(ck, tpl);
  }
  const id = 's' + Math.random().toString(36).slice(2, 8);
  return tpl.replace(/§/g, id);
}

/* ---------- 6. postmark·우표 ---------- */
/* ---------- 계절 한정 소인: 엽서를 "쓴" 계절마다 소인 색과 그림이 달라요 (그 계절이 지나면 다시 못 받아요) ---------- */
const SEASONS = {
  spring: { en: 'SPRING', ko: '봄', c: '#b8547a', icon: '<g transform="translate(50 12.5)"><circle r="6.2" fill="#fff"/>' + [0, 72, 144, 216, 288].map(a => `<ellipse cy="-2.6" rx="1.7" ry="2.6" transform="rotate(${a})" fill="#f6b6c9" stroke="#b8547a" stroke-width=".7"/>`).join('') + '<circle r="1.1" fill="#b8547a"/></g>' },
  summer: { en: 'SUMMER', ko: '여름', c: '#1f7a8c', icon: '<g transform="translate(50 12.5)"><circle r="6.2" fill="#fff"/><circle cy="-1" r="2.4" fill="#ffd66b" stroke="#1f7a8c" stroke-width=".7"/><path d="M-4.6 3 q1.5 -1.4 3 0 t3 0 t3 0" fill="none" stroke="#1f7a8c" stroke-width=".9"/></g>' },
  autumn: { en: 'AUTUMN', ko: '가을', c: '#b0592a', icon: '<g transform="translate(50 12.5)"><circle r="6.2" fill="#fff"/><path d="M0 -4.4 L1.2 -1.6 L3.8 -2.4 L2.6 0.4 L4.2 1.6 L1 2 L0 4.4 L-1 2 L-4.2 1.6 L-2.6 0.4 L-3.8 -2.4 L-1.2 -1.6Z" fill="#e8955a" stroke="#b0592a" stroke-width=".6" stroke-linejoin="round"/></g>' },
  winter: { en: 'WINTER', ko: '겨울', c: '#3b64a0', icon: '<g transform="translate(50 12.5)"><circle r="6.2" fill="#fff"/><g stroke="#3b64a0" stroke-width=".9" stroke-linecap="round">' + [0, 60, 120].map(a => `<path d="M0 -4 V4 M-1.2 -2.8 L0 -1.8 L1.2 -2.8 M-1.2 2.8 L0 1.8 L1.2 2.8" transform="rotate(${a})"/>`).join('') + '</g></g>' },
};
const seasonOf = t => { const d = new Date(t || Date.now()), m = d.getMonth() + 1; const k = m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'; const y = m === 12 ? d.getFullYear() + 1 : d.getFullYear(); return { key: k, year: y, id: `${k}-${y}`, label: `${SEASONS[k].en} '${String(y).slice(2)}` }; };
/* ---------- 봉인 엽서: 도착일까지 열 수 없어요 ---------- */
const isLocked = p => !!(p && p.openAt && (p.openAt > todayStr() || !p.opened));
const isArrived = p => !!(p && p.openAt && p.openAt <= todayStr() && !p.opened);
const dDay = d => Math.max(0, Math.round((new Date(d + 'T00:00:00') - new Date(todayStr() + 'T00:00:00')) / 864e5));
// 계절 한정 에디션 표시 (우표 아래 작은 칩)
const seasonChip = z => z ? `<span class="sedition" style="--sc:${SEASONS[z.key].c}"><svg viewBox="43.5 6 13 13" aria-hidden="true">${SEASONS[z.key].icon}</svg>${esc(z.label)} EDITION</span>` : '';
function postmarkSVG(country, date, size = 96, season) {
  // 안쪽 원(지름 약 60) 안에 세 줄이 모두 들어가도록 글자 크기를 길이에 맞춰 줄여요
  const name = String(country).toUpperCase();
  const fsName = Math.min(8.5, 50 / Math.max(1, name.length * .62));
  return `<svg width="${size}" height="${size * .62}" viewBox="0 0 160 100" aria-label="postmark ${esc(country)} ${esc(fmtDate(date))}" role="img">
    <g fill="none" stroke="${season ? SEASONS[season.key].c : '#2a3f63'}" stroke-width="2" opacity=".8">
      <circle cx="50" cy="50" r="42"/><circle cx="50" cy="50" r="33"/>
      <path d="M98 32 q8 -6 16 0 t16 0 t16 0 M98 45 q8 -6 16 0 t16 0 t16 0 M98 58 q8 -6 16 0 t16 0 t16 0 M98 71 q8 -6 16 0 t16 0 t16 0"/>
    </g>
    <g fill="${season ? SEASONS[season.key].c : '#2a3f63'}" font-family="'Space Mono',ui-monospace,Menlo,monospace" text-anchor="middle" opacity=".88">
      <text x="50" y="38" font-size="${fsName.toFixed(1)}" font-weight="700">${esc(name)}</text>
      <path d="M26 44 H74 M26 59 H74" stroke="${season ? SEASONS[season.key].c : '#2a3f63'}" stroke-width=".8" opacity=".6"/>
      <text x="50" y="54.5" font-size="8.6" font-weight="700">${esc(fmtDate(date))}</text>
      <text x="50" y="68" font-size="5.6" letter-spacing=".6">${season ? esc(season.label) : 'WANDERLINES'}</text>
    </g>${season ? SEASONS[season.key].icon : ''}</svg>`;
}
/* 톱니 모양 테두리의 우표 (기분 우표) */
function stampHTML(m, opts = {}) {
  const no = String(MOODS.indexOf(m) + 1).padStart(2, '0');
  return `<span class="pstamp ${opts.size || ''}" style="--c:${m.c};--t:${m.t}"><span class="pin-in"><span class="sno">WL·${no}</span><span class="se">${m.e}</span><span class="sen">${m.en}</span><span class="sko">${m.name}</span></span></span>`;
}
function sealHTML(m) {   // 기분 도장 (둥근 고무도장)
  return `<span class="seal" style="--c:${m.c}"><span class="se">${m.e}</span><span class="sen">${m.en}</span></span>`;
}
function moodStampHTML(m, big) { return big ? `<span class="pwrap big">${stampHTML(m, { size: 'lg' })}</span>` : `${m.e}`; }

/* ---------- 7. 지구본 ---------- */
const TOPO = window.__WORLD__;
const LITE = window.__WORLD_LITE__ ? topojson.feature(window.__WORLD_LITE__, window.__WORLD_LITE__.objects.countries).features : [];
const features = topojson.feature(TOPO, TOPO.objects.countries).features.map((f, i) => {
  const info = COUNTRY[f.id] || EXTRA[f.properties.name] || [f.properties.name, ''];
  f.idx = i; f.key = f.id || f.properties.name;
  f.ko = info[0] === '한국' ? '대한민국' : info[0]; f.cur = info[1];
  f.lite = LITE[i] && LITE[i].id === f.id ? LITE[i] : f;   // 돌리는 동안 쓸 가벼운 모양
  f.en = info[2] || f.properties.name;
  f.un = !!info[3] || f.key === '275';            // 유엔 회원국 + 옵서버 국가(팔레스타인)
  return f;
});
/* 대한민국 영토에 울릉도·독도 추가 (1:110m 지도에는 빠져 있어요)
   울릉도: 약 북위 37.5°, 동경 130.87° / 독도: 동도 약 37.241°N 131.870°E, 서도 약 37.243°N 131.864°E
   독도는 실제 크기로는 화면에 보이지 않아, 두 섬을 조금 크게 그렸어요 (위치는 실제 좌표). */
(function addKoreanIslands() {
  const kr = features.find(f => f.key === '410');
  if (!kr) return;
  // 동 단위까지 확대하므로, 대한민국은 더 정밀한 경계(시도 경계를 합친 것)로 바꿔요
  if (window.__KR_OUTLINE__) {
    const fix = poly => poly.map(r => { const g = { type: 'Polygon', coordinates: [r] }; return d3.geoArea(g) > 2 * Math.PI ? r.slice().reverse() : r; });
    kr.geometry = { type: 'MultiPolygon', coordinates: window.__KR_OUTLINE__.coordinates.map(fix) };
  }
  const ring = (cx, cy, rx, ry, n = 14) => { const r = []; for (let i = 0; i <= n; i++) { const a = (i % n) / n * Math.PI * 2; r.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return r; };
  const poly = r => { let g = { type: 'Polygon', coordinates: [r] }; if (d3.geoArea(g) > Math.PI) g = { type: 'Polygon', coordinates: [r.slice().reverse()] }; return g.coordinates; };
  const islands = [poly(ring(130.865, 37.497, 0.06, 0.045)), poly(ring(131.8700, 37.2410, 0.016, 0.012, 10)), poly(ring(131.8640, 37.2428, 0.014, 0.012, 10))];
  const g = kr.geometry;
  kr.geometry = { type: 'MultiPolygon', coordinates: (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).concat(islands) };
})();
const featByKey = Object.fromEntries(features.map(f => [f.key, f]));
function mainland(f) {          // 해외 영토를 뺀 가장 큰 영역
  if (f.geometry.type !== 'MultiPolygon') return f;
  let best = null, area = -1;
  f.geometry.coordinates.forEach(c => { const g = { type: 'Polygon', coordinates: c }; const a = d3.geoArea(g); if (a > area) { area = a; best = g; } });
  return { type: 'Feature', geometry: best };
}
const proj = d3.geoOrthographic().clipAngle(90).precision(1);
const gpath = d3.geoPath(proj);
const grat = d3.geoGraticule10();
const svgNS = 'http://www.w3.org/2000/svg';
const svg = $('#globe'), wrap = $('#globeWrap'), overlay = $('#overlay');
let W = 0, H = 0, baseScale = 1;
const elSphere = document.createElementNS(svgNS, 'path'); elSphere.setAttribute('class', 'sphere');
const elGrat = document.createElementNS(svgNS, 'path'); elGrat.setAttribute('class', 'grat');
const gCountries = document.createElementNS(svgNS, 'g');
const elRim = document.createElementNS(svgNS, 'path'); elRim.setAttribute('fill', 'none'); elRim.setAttribute('stroke', '#1d1d1f'); elRim.setAttribute('stroke-width', '2.2');
const elDefs = document.createElementNS(svgNS, 'defs');
const gPhotos = document.createElementNS(svgNS, 'g'); gPhotos.setAttribute('pointer-events', 'none');
const gLabels = document.createElementNS(svgNS, 'g'); gLabels.setAttribute('class', 'labels'); gLabels.setAttribute('pointer-events', 'none');
const gPatches = document.createElementNS(svgNS, 'g'); gPatches.setAttribute('pointer-events', 'none');
/* 여행 동선: 날짜순으로 이어 쓴 엽서 중 한 달(31일) 안에 다녀온 곳끼리만 점선으로 이어요 */
const elRoute = document.createElementNS(svgNS, 'path'); elRoute.setAttribute('class', 'route'); elRoute.setAttribute('pointer-events', 'none');
const ROUTE_DAYS = 31;
let routeKey = '', routeGeo = null;
function routeLines() {
  const key = S.postcards.map(p => p.id + p.date + p.lon + p.lat).join('|');
  if (key === routeKey) return routeGeo; routeKey = key;
  const list = S.postcards.filter(p => p.lon != null && p.lat != null && p.date).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  const lines = [];
  for (let i = 1; i < list.length; i++) {
    const a = list[i - 1], b = list[i];
    const days = (Date.parse(b.date) - Date.parse(a.date)) / 864e5;
    if (days > ROUTE_DAYS || d3.geoDistance([a.lon, a.lat], [b.lon, b.lat]) < 1e-4) continue;
    lines.push([[a.lon, a.lat], [b.lon, b.lat]]);
  }
  return (routeGeo = lines.length ? { type: 'MultiLineString', coordinates: lines } : null);
}
/* 행정구역 경계선: 세계는 주·도, 대한민국은 시도·시군구 (확대할수록 보여요) */
const admLines = (T) => { try { const k = Object.keys(T.objects)[0], fc = topojson.feature(T, T.objects[k]); const lines = []; (fc.features || [fc]).forEach(f => { const g = f.geometry; if (!g) return; if (g.type === 'LineString') lines.push(g.coordinates); else if (g.type === 'MultiLineString') lines.push(...g.coordinates); }); return { type: 'MultiLineString', coordinates: lines }; } catch (e) { return null; } };
/* 행정구역 경계선(세계 주·도 / 세계 시군구급 / 한국 시·군 / 한국 시·도)은 모두 캔버스 한 장에 그려요.
   화면에 보이는 선만 골라 그리고, 선이 너무 많을 때만 움직이는 동안 잠깐 숨겨요 */
const arcCoords = D => { const [sx, sy] = D.s, [tx, ty] = D.t; return D.a.map(f => { let x = 0, y = 0; const c = []; for (let i = 0; i < f.length; i += 2) { x += f[i]; y += f[i + 1]; c.push([x * sx + tx, y * sy + ty]); } return c; }); };
function cullIndex(lines) {   // 선마다 중심 단위벡터 xyz + cos·sin(반지름)
  const V = new Float64Array(lines.length * 5);
  lines.forEach((c, n) => {
    let x0 = 180, x1 = -180, y0 = 90, y1 = -90;
    for (const [u, v] of c) { if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
    const lo = (x0 + x1) / 2 * Math.PI / 180, la = (y0 + y1) / 2 * Math.PI / 180, rr = d3.geoDistance([x0, y0], [x1, y1]) / 2, k = n * 5;
    V[k] = Math.cos(la) * Math.cos(lo); V[k + 1] = Math.cos(la) * Math.sin(lo); V[k + 2] = Math.sin(la); V[k + 3] = Math.cos(rr); V[k + 4] = Math.sin(rr);
  });
  return V;
}
/* 경계선 데이터는 그 배율까지 확대했을 때 처음 받아요 (세계 시군구급은 약 2.5MB라 꼭 필요할 때만) */
const lazyData = {};
function needData(name, url, pick) {
  if (window[name]) return window[name];
  if (!lazyData[url]) lazyData[url] = WL_LOAD(url).then(d => { pick(d); a2Key = ''; updateAdm(); }).catch(() => { setTimeout(() => { delete lazyData[url]; }, 5000); });
  return null;
}
const krLines = () => needData('__KR_SIDO__', 'data/kr-lines.json', d => { window.__KR_SGG__ = d.sgg; window.__KR_SIDO__ = d.sido; });
const ADM = [
  // 해외는 주·도 경계선까지만 그려요. 시군구급 선(geoBoundaries)은 도시 이름(GeoNames 점)과 출처가 달라 서로 맞지 않아서 뺐어요
  { src: () => (needData('__ADM1__', 'data/adm1.json', d => { window.__ADM1__ = d; }) || null) && arcCoords(window.__ADM1__), min: 2.2, max: Infinity, w: .55, a: .35 },
  { src: () => krLines() && window.__KR_SGG__ && admLines(window.__KR_SGG__).coordinates, min: 3.4, max: Infinity, w: .5, a: .38 },
  { src: () => krLines() && admLines(window.__KR_SIDO__).coordinates, min: 2.2, max: Infinity, w: .85, a: .55 },
];
function admLayer(L) { if (!L.lines) { L.lines = L.src() || null; L.V = L.lines && cullIndex(L.lines); } return L.lines; }
const a2Canvas = document.createElement('canvas'); a2Canvas.className = 'a2c'; a2Canvas.setAttribute('aria-hidden', 'true');
let a2Timer = 0, a2Key = '';
function updateAdm() {
  const key = [S.rot[0].toFixed(3), S.rot[1].toFixed(3), S.zoom.toFixed(3), W, H, cx()].join();
  if (key === a2Key && !a2Timer) return;
  a2Key = key; clearTimeout(a2Timer); a2Timer = 0;
  const pick = pickAdm();
  if (pick.pts < 30000) { drawAdm(pick); a2Canvas.classList.remove('moving'); return; }   // 선이 적당하면 움직이는 중에도 바로 그려요
  a2Canvas.classList.add('moving');
  a2Timer = setTimeout(() => { a2Timer = 0; drawAdm(pickAdm()); a2Canvas.classList.remove('moving'); }, 160);
}
function pickAdm() {
  const out = []; out.pts = 0;
  const sc = proj.scale(), lo = -S.rot[0] * Math.PI / 180, la = -S.rot[1] * Math.PI / 180;
  const cxv = Math.cos(la) * Math.cos(lo), cyv = Math.cos(la) * Math.sin(lo), czv = Math.sin(la);
  const view = Math.min(Math.PI / 2, Math.asin(Math.min(1, Math.hypot(W, H) / 2 / sc))) + .02, cv = Math.cos(view), sv = Math.sin(view);
  for (const L of ADM) {
    if (S.zoom < L.min || S.zoom >= L.max || !admLayer(L)) continue;
    const pick = [], V = L.V, lines = L.lines;
    for (let i = 0, k = 0; i < lines.length; i++, k += 5) {   // 거리 < 화면반경 + 선반경  ⇔  cos(거리) > cos(합)
      if (V[k] * cxv + V[k + 1] * cyv + V[k + 2] * czv > cv * V[k + 3] - sv * V[k + 4]) { pick.push(lines[i]); out.pts += lines[i].length; }
    }
    if (pick.length) out.push([L, pick]);
  }
  return out;
}
function drawAdm(pick) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), cw = Math.round(W * dpr), ch = Math.round(H * dpr);
  if (a2Canvas.width !== cw || a2Canvas.height !== ch) { a2Canvas.width = cw; a2Canvas.height = ch; }
  const ctx = a2Canvas.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cw, ch);
  if (!pick || !pick.length) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineJoin = 'round';
  const path = d3.geoPath(proj, ctx);
  for (const [L, lines] of pick) {
    ctx.beginPath(); path({ type: 'MultiLineString', coordinates: lines });
    ctx.lineWidth = L.w; ctx.strokeStyle = `rgba(29,29,31,${L.a})`; ctx.stroke();
  }
}
svg.append(elDefs, elSphere, elGrat, gCountries, gPhotos, gPatches, elRoute, elRim, gLabels);
const photoLayers = new Map();   // 나라 → 사진 레이어 (나라 모양으로 잘린 사진)
function updatePhotos(active) {
  const keep = new Set();
  for (const [f, src, d] of active) {
    keep.add(f.key);
    let L = photoLayers.get(f.key);
    if (!L) {
      const id = 'clip-' + f.key.replace(/\W/g, '_');
      const cp = document.createElementNS(svgNS, 'clipPath'); cp.id = id;
      const cpath = document.createElementNS(svgNS, 'path'); cp.appendChild(cpath); elDefs.appendChild(cp);
      const img = document.createElementNS(svgNS, 'image');
      img.setAttribute('preserveAspectRatio', 'xMidYMid slice'); img.setAttribute('clip-path', `url(#${id})`);
      const line = document.createElementNS(svgNS, 'path'); line.setAttribute('class', 'pline');
      gPhotos.append(img, line);
      L = { cp, cpath, img, line, src: null };
      photoLayers.set(f.key, L);
    }
    if (L.src !== src) { L.img.setAttribute('href', src); L.src = src; }
    L.cpath.setAttribute('d', d); L.line.setAttribute('d', d);
    const [[x0, y0], [x1, y1]] = gpath.bounds(f);
    L.img.setAttribute('x', x0); L.img.setAttribute('y', y0);
    L.img.setAttribute('width', Math.max(1, x1 - x0)); L.img.setAttribute('height', Math.max(1, y1 - y0));
  }
  for (const [key, L] of photoLayers) if (!keep.has(key)) { L.cp.remove(); L.img.remove(); L.line.remove(); photoLayers.delete(key); }
}
/* 도시·동을 고른 엽서는 그 장소만 칠해요: 장소를 중심으로 한 동그란 조각을 나라 모양 안에서만 보여 줘요 */
const patchLayers = new Map(), patchClips = new Map();
const PATCH_R = { dong: .035, city: .45, custom: .3 };   // 실제 반경(도). 멀리서는 최소 7px로 보여요
function updatePatches() {
  const groups = placeGroups(visiblePostcards().filter(p => p.place && placeLL(p)[0] != null));
  const keep = new Set(), keepC = new Set(), center = [-S.rot[0], -S.rot[1]];
  const minDeg = 7 / proj.scale() * 180 / Math.PI;
  groups.forEach((list, k) => {
    const p = list[0], cv = postCover(p), f = featByKey[p.countryKey];
    if (cv.type === 'none' || !f) return;
    const ll = placeLL(p);
    if (d3.geoDistance(ll, center) > Math.PI / 2) return;
    const geo = d3.geoCircle().center(ll).radius(Math.max(PATCH_R[p.place.kind] || .3, minDeg)).precision(8)();
    const d = gpath(geo); if (!d) return;
    keep.add(k); keepC.add(f.key);
    let C = patchClips.get(f.key);
    if (!C) { const cp = document.createElementNS(svgNS, 'clipPath'); cp.id = 'pcl-' + f.key.replace(/\W/g, '_'); const path = document.createElementNS(svgNS, 'path'); cp.appendChild(path); elDefs.appendChild(cp); C = { cp, path }; patchClips.set(f.key, C); }
    C.path.setAttribute('d', gpath(f) || '');
    let L = patchLayers.get(k);
    if (!L) {
      const g = document.createElementNS(svgNS, 'g'); g.setAttribute('clip-path', `url(#${C.cp.id})`);
      const cp = document.createElementNS(svgNS, 'clipPath'); cp.id = 'pci-' + (patchLayers.size + 1) + '-' + Date.now().toString(36);
      const cpath = document.createElementNS(svgNS, 'path'); cp.appendChild(cpath); elDefs.appendChild(cp);
      const fill = document.createElementNS(svgNS, 'path');
      const img = document.createElementNS(svgNS, 'image'); img.setAttribute('preserveAspectRatio', 'xMidYMid slice'); img.setAttribute('clip-path', `url(#${cp.id})`);
      const line = document.createElementNS(svgNS, 'path'); line.setAttribute('class', 'pline');
      g.append(fill, img, line); gPatches.appendChild(g);
      L = { g, cp, cpath, fill, img, line, src: null }; patchLayers.set(k, L);
    }
    L.cpath.setAttribute('d', d); L.line.setAttribute('d', d);
    if (cv.type === 'photo') {
      if (L.src !== cv.src) { L.img.setAttribute('href', cv.src); L.src = cv.src; }
      const [[x0, y0], [x1, y1]] = gpath.bounds(geo);
      L.img.setAttribute('x', x0); L.img.setAttribute('y', y0); L.img.setAttribute('width', Math.max(1, x1 - x0)); L.img.setAttribute('height', Math.max(1, y1 - y0));
      L.img.style.display = ''; L.fill.style.display = 'none';
    } else { L.fill.setAttribute('d', d); L.fill.setAttribute('fill', cv.color); L.fill.style.display = ''; L.img.style.display = 'none'; }
  });
  for (const [k, L] of patchLayers) if (!keep.has(k)) { L.g.remove(); L.cp.remove(); patchLayers.delete(k); }
  for (const [k, C] of patchClips) if (!keepC.has(k)) { C.cp.remove(); patchClips.delete(k); }
}
/* 여행한 나라 수: 유엔 회원국 193 + 옵서버 국가 2(바티칸·팔레스타인) = 195개국 기준 */
const WORLD_COUNT = 195;
function updateTally() {
  const el = $('#tally'); if (!el) return;
  const keys = new Set(S.postcards.map(p => p.countryKey));
  let n = 0, other = 0;
  keys.forEach(k => { const f = featByKey[k]; if (!f) return; if (f.un) n++; else other++; });
  const pct = (n / WORLD_COUNT * 100);
  const ptxt = pct < 10 && pct > 0 ? pct.toFixed(1) : Math.round(pct);
  el.innerHTML = `<span class="tl"><span class="mono">다녀온 나라</span></span>
    <span class="tnum"><b>${String(n).padStart(2, '0')}</b><span class="tm">/ ${WORLD_COUNT}</span></span>
    <span class="bar" aria-hidden="true"><i style="width:${Math.max(n ? 1.2 : 0, Math.min(100, pct))}%"></i></span><span class="tp mono">세계의 ${ptxt}%</span>
    <span class="tplaces mono">${new Set(S.postcards.filter(p => p.place).map(placeKeyOf)).size} 곳</span>
    ${other ? `<span class="to mono">+ ${other} OTHER ${other > 1 ? 'TERRITORIES' : 'TERRITORY'}</span>` : ''}`;
  el.setAttribute('aria-label', `여행한 나라 ${n}개, 전 세계 ${WORLD_COUNT}개국 중 ${pct.toFixed(1)}퍼센트`);
}
/* HUD: 지구본 주변의 가는 선 주석 (HUD 분위기에서만 보임) */
const hud = $('#hud');
function hudBox(x, y, lines, align, center) {
  const n = lines.length, w = Math.max(...lines.map(l => l.length)) * 6.6 + 20, h = 15 + (n - 1) * 14 + 10;
  const bx = align === 'r' ? x - w : x;
  // 제목 줄은 검은 띠 가운데, 본문 줄은 남은 칸 안에서 위아래 여백이 같도록
  return { w, h, bx, svg: `<g class="hbox" transform="translate(${bx.toFixed(1)} ${y.toFixed(1)})"><rect width="${w.toFixed(1)}" height="${h}" class="hb"/>`
    + `<rect width="${w.toFixed(1)}" height="15" class="hbh"/>`
    + lines.map((l, i) => `<text x="${center ? (w / 2).toFixed(1) : 10}" y="${i ? 15 + 5 + 9 + (i - 1) * 14 : 10.8}" class="${i ? 'ht' : 'hth'}"${center ? ' text-anchor="middle"' : ''}>${esc(l)}</text>`).join('') + `</g>` };
}
function updateHUD() {
  if (document.documentElement.dataset.theme !== 'hud' || !W) { hud.innerHTML = ''; return; }
  hud.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const R = proj.scale(), X = cx(), Y = H / 2, narrow = W < 720;
  const wide = window.innerWidth >= 1280 && window.innerHeight >= 760 && !S.panel;   // 넓은 전체 화면일 때만 상자 주석
  const c = [-S.rot[0], -S.rot[1]];
  const fmtLL = (v, p, n) => `${Math.abs(v).toFixed(1)}°${v >= 0 ? p : n}`;
  let g = '';
  // 지구본 둘레 눈금
  const RR = Math.min(R + 16, Math.max(W, H));
  if (R < Math.min(W, H) * .7) {
    let ticks = '';
    for (let d = 0; d < 360; d += 5) {
      const a = (d - S.rot[0]) * Math.PI / 180, l = d % 30 === 0 ? 8 : 3.5;
      ticks += `M${(X + Math.cos(a) * RR).toFixed(1)} ${(Y + Math.sin(a) * RR).toFixed(1)} L${(X + Math.cos(a) * (RR + l)).toFixed(1)} ${(Y + Math.sin(a) * (RR + l)).toFixed(1)} `;
    }
    g += `<circle cx="${X}" cy="${Y}" r="${RR}" class="hring"/><path d="${ticks}" class="htick"/>`;
  }
  g += `<circle cx="${X}" cy="${Y}" r="3" class="hdot"/><path d="M${X - 9} ${Y} h5 M${X + 4} ${Y} h5 M${X} ${Y - 9} v5 M${X} ${Y + 4} v5" class="hl"/>`;
  if (wide) {
    const bx = Math.min(W - 24, X + Math.min(R, H * .45) * .72 + 70), by = Math.max(70, Y - Math.min(R, H * .45) * .8);
    const b = hudBox(bx, by, ['VIEW / CURRENT', `LAT  ${fmtLL(c[1], 'N', 'S')}`, `LON  ${fmtLL(((c[0] + 540) % 360) - 180, 'E', 'W')}`, `ZOOM ×${S.zoom.toFixed(1)}`], 'r');
    g += `<path d="M${X + 4} ${Y - 4} L${b.bx - 18} ${by + b.h / 2} L${b.bx} ${by + b.h / 2}" class="hl"/><rect x="${b.bx - 3}" y="${by + b.h / 2 - 3}" width="6" height="6" class="hsq"/>` + b.svg;
    const last = S.postcards.slice().sort((a, b2) => (b2.date + b2.createdAt).localeCompare(a.date + a.createdAt))[0];
    if (last && d3.geoDistance(placeLL(last), c) < 1.45) {
      const [px, py] = proj(placeLL(last));
      const f = featByKey[last.countryKey], m = MOOD[last.mood] || MOODS[0];
      const lx = Math.max(24, X - Math.min(R, H * .45) * .72 - 70), ly = Math.min(H - 150, Y + Math.min(R, H * .45) * .45);
      const b2 = hudBox(lx, ly, ['LAST POSTCARD', (last.place && last.place.kind === 'city' ? `${last.place.name}, ${f ? f.en : ''}` : (f ? f.en : '')).toUpperCase().slice(0, 24), `${fmtDate(last.date)}`, `RATING ${m.stars}`], 'r');
      g += `<path d="M${px.toFixed(1)} ${py.toFixed(1)} L${lx + 18} ${ly + b2.h / 2} L${lx} ${ly + b2.h / 2}" class="hl"/><circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4" class="hring2"/>` + b2.svg;
    }
  }
  if (narrow) { hud.innerHTML = g; return; }
  const now = new Date();
  const t = hudBox(W - 16, 14, ['LOCAL TIME', `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}  ${now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }).toUpperCase()}`], 'r', true);
  g += t.svg;
  hud.innerHTML = g;
}
setInterval(() => { if (document.documentElement.dataset.theme === 'hud') updateHUD(); }, 30000);

/* 콜라주: 화면 여기저기 붙은 종이 조각들 (COLLAGE 분위기에서만 보임) */
let decorKey = '';
function renderDecor() {
  const last = S.postcards.slice().sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt))[0];
  const key = (last ? last.id + last.updatedAt : '') + S.postcards.length;
  if (key === decorKey) return; decorKey = key;
  const m = last ? (MOOD[last.mood] || MOODS[0]) : MOODS[2];
  const f = last && featByKey[last.countryKey];
  const lc = postCover(last), front = last ? (lc.type === 'photo' ? `background:url("${lc.src}") center/cover` : lc.type === 'color' ? `background:${lc.color}` : '') : 'background:#f7c8d4';
  $('#decor').innerHTML = `
    <div class="d-note"><b>Hello, traveler!</b><span>Send postcards to<br>your future self</span></div>
    <div class="d-card"><div class="d-front" style='${front}'></div><div class="d-cap"><b></b><span></span></div></div>
    <div class="d-stamp"><span class="pwrap">${stampSVG(last ? last.countryKey : '392')}</span></div>
    <div class="d-tag">✈ AIR MAIL</div>
    <div class="d-tape"></div>`;
  $('#decor .d-cap b').textContent = last ? last.title : '첫 엽서를 기다려요';
  $('#decor .d-cap span').textContent = last ? `${f ? f.ko : ''} · ${fmtDate(last.date)}` : '나라를 눌러 시작해요';
}
function applyTheme(t) {
  if (!['hud', 'edit', 'collage'].includes(t)) t = 'hud';
  document.documentElement.dataset.theme = t;
  document.querySelectorAll('#themeBtns button').forEach(b => b.setAttribute('aria-pressed', b.dataset.theme === t));
  decorKey = ''; renderDecor(); if (W) render();
}
[].forEach(b => b.onclick = e => {
  e.stopPropagation(); S.settings.theme = b.dataset.theme; saveSettings(); Sound.play('click'); applyTheme(b.dataset.theme);
});

function paintMap() {   // 나라마다 가장 최근 엽서 기준 (기분 필터가 켜져 있으면 그 엽서들 중에서)
  const m = new Map();
  visiblePostcards().forEach(p => { const q = m.get(p.countryKey); if (!q || p.date > q.date || (p.date === q.date && p.createdAt > q.createdAt)) m.set(p.countryKey, p); });
  return m;
}
/* 나라 대표(지구본 표면): 사용자가 직접 고른 것이 있으면 그것, 없으면 최근 엽서가 고른 대표 */
function countryCover(key, latest) {
  const o = (S.settings.covers || {})[key];
  if (o && !S.moodFilter) {
    if (o.type === 'color' && o.color) return { type: 'color', color: o.color, pinned: true };
    if (o.type === 'photo') { const pc = S.postcards.find(q => q.id === o.pc); const src = thumbsOf(pc)[o.i]; if (src) return { type: 'photo', src, pc: o.pc, i: o.i, pinned: true }; }
  }
  return { ...postCover(latest), pinned: false };
}
const countryEls = features.map(f => {
  const p = document.createElementNS(svgNS, 'path');
  p.setAttribute('class', 'country');
  p.addEventListener('pointerenter', ev => { if (drag) return; p.classList.add('hover'); showTip(f.en, ev, f); });
  p.addEventListener('pointermove', ev => { if (!drag) showTip(f.en, ev, f); });
  p.addEventListener('pointerleave', () => { p.classList.remove('hover'); $('#tooltip').hidden = true; });
  gCountries.appendChild(p);
  return p;
});
/* 나라 이름(영어): 늘 보이게. 얇은 12px 글씨, 확대해도 크기 그대로.
   각 나라(본토)의 '가장 안쪽 지점'에 두고, 글씨 상자가 국경 밖으로 나가면 표시하지 않아요(확대하면 나타남). */
const LABEL_FONT = '300 12px -apple-system, "Segoe UI", "Helvetica Neue", Arial, sans-serif';
const measureCtx = document.createElement('canvas').getContext('2d'); measureCtx.font = LABEL_FONT;
const labelInfo = features.map(f => {
  const t = document.createElementNS(svgNS, 'text'); t.textContent = f.en; t.setAttribute('class', 'clabel');
  gLabels.appendChild(t);
  return { f, m: mainland(f), t, w: measureCtx.measureText(f.en).width, shown: false };
});
/* 울릉도·독도: 화면에서 아주 작아서, 커서·터치가 잘 닿도록 보이지 않는 넓은 영역을 깔아 둠 (대한민국으로 인식) */
const ISLANDS = [[130.865, 37.497], [131.867, 37.242]];
const gHits = document.createElementNS(svgNS, 'g');
const islandHits = ISLANDS.map(ll => {
  const c = document.createElementNS(svgNS, 'circle');
  c.setAttribute('r', 9); c.setAttribute('fill', 'transparent'); c.dataset.lon = ll[0]; c.dataset.lat = ll[1];
  c.addEventListener('pointerenter', ev => { if (!drag) showTip(featByKey['410'].en, ev); });
  c.addEventListener('pointermove', ev => { if (!drag) showTip(featByKey['410'].en, ev); });
  c.addEventListener('pointerleave', () => { $('#tooltip').hidden = true; });
  gHits.appendChild(c); return c;
});
svg.appendChild(gHits);
function placeIslandHits() {
  const center = [-S.rot[0], -S.rot[1]];
  islandHits.forEach((c, i) => {
    const vis = d3.geoDistance(ISLANDS[i], center) < 1.5;
    c.style.display = vis ? '' : 'none';
    if (vis) { const p = proj(ISLANDS[i]); c.setAttribute('cx', p[0]); c.setAttribute('cy', p[1]); }
  });
}
let ringsOut = [], ringCur = null;
const ringCtx = { moveTo(x, y) { ringCur = [[x, y]]; ringsOut.push(ringCur); }, lineTo(x, y) { ringCur.push([x, y]); }, closePath() {}, arc() {} };
const ringPath = d3.geoPath(proj, ringCtx);
function clipRing(r, x0, y0, x1, y1) {   // 화면 밖 부분은 잘라서, 보이는 영역 안에서 이름 자리를 찾음
  const edges = [[p => p[0] >= x0, (a, b) => [x0, a[1] + (b[1] - a[1]) * (x0 - a[0]) / (b[0] - a[0])]],
    [p => p[0] <= x1, (a, b) => [x1, a[1] + (b[1] - a[1]) * (x1 - a[0]) / (b[0] - a[0])]],
    [p => p[1] >= y0, (a, b) => [a[0] + (b[0] - a[0]) * (y0 - a[1]) / (b[1] - a[1]), y0]],
    [p => p[1] <= y1, (a, b) => [a[0] + (b[0] - a[0]) * (y1 - a[1]) / (b[1] - a[1]), y1]]];
  let out = r;
  for (const [ins, cut] of edges) {
    const src = out; out = [];
    for (let i = 0; i < src.length; i++) {
      const cur = src[i], prev = src[(i + src.length - 1) % src.length];
      if (ins(cur)) { if (!ins(prev)) out.push(cut(prev, cur)); out.push(cur); }
      else if (ins(prev)) out.push(cut(prev, cur));
    }
    if (!out.length) break;
  }
  return out;
}
function projRings(g) {
  ringsOut = []; ringPath(g);
  const hdr = 8, foot = 8;
  return ringsOut.map(r => clipRing(r, 4, hdr, W - 4, H - foot)).filter(r => r.length > 2);
}
function inside(x, y, rings) {
  let c = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function edgeDist(x, y, rings) {   // 가장 가까운 국경까지의 거리 (안쪽이면 +)
  let m = Infinity;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [ax, ay] = r[j], [bx, by] = r[i]; let dx = bx - ax, dy = by - ay;
    const t = dx || dy ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))) : 0;
    dx = x - (ax + t * dx); dy = y - (ay + t * dy); m = Math.min(m, dx * dx + dy * dy);
  }
  return (inside(x, y, rings) ? 1 : -1) * Math.sqrt(m);
}
function innerPoint(rings) {       // 다각형 안에서 국경으로부터 가장 먼 점 (polylabel 방식)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rings) for (const [x, y] of r) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  const size = Math.min(x1 - x0, y1 - y0); if (!(size > 0)) return null;
  const cell = (x, y, h) => { const d = edgeDist(x, y, rings); return { x, y, h, d, max: d + h * Math.SQRT2 }; };
  const q = []; let h = size / 2;
  for (let x = x0; x < x1; x += size) for (let y = y0; y < y1; y += size) q.push(cell(x + h, y + h, h));
  let best = cell((x0 + x1) / 2, (y0 + y1) / 2, 0);
  let guard = 0;
  while (q.length && guard++ < 400) {
    q.sort((a, b) => a.max - b.max);
    const c = q.pop();
    if (c.d > best.d) best = c;
    if (c.max - best.d <= 1) continue;
    h = c.h / 2;
    q.push(cell(c.x - h, c.y - h, h), cell(c.x + h, c.y - h, h), cell(c.x - h, c.y + h, h), cell(c.x + h, c.y + h, h));
  }
  return best;
}
function fits(x, y, w, rings) {     // 글씨 상자 테두리가 모두 나라 안에 있는지
  const hw = w / 2 + 2, hh = 7;
  for (let px = -hw; px <= hw; px += 3) if (!inside(x + px, y - hh, rings) || !inside(x + px, y + hh, rings)) return false;
  for (let py = -hh; py <= hh; py += 3) if (!inside(x - hw, y + py, rings) || !inside(x + hw, y + py, rings)) return false;
  return true;
}
function renderLabels() {
  const center = [-S.rot[0], -S.rot[1]];
  const boxes = [];
  for (const L of labelInfo) {
    L.shown = false;
    if (S.zoom >= 10) continue;                                   // 많이 확대하면 나라 이름 대신 도시·동 이름
    if (d3.geoDistance(d3.geoCentroid(L.m), center) > 1.5) continue;
    if (gpath.area(L.m) < L.w * 14) continue;                     // 글씨보다 작게 보이면 계산 생략
    const rings = projRings(L.m);
    const p = innerPoint(rings);
    if (!p || p.d < 7) continue;
    let at = fits(p.x, p.y, L.w, rings) ? p : null;
    if (!at) {                                                   // 가장 안쪽 점에 안 들어가면, 주변에서 글씨가 들어가는 자리를 찾음
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const r of rings) for (const [x, y] of r) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      const step = Math.max(4, Math.sqrt((x1 - x0) * (y1 - y0) / 500));
      let bestD = Infinity;
      for (let x = x0 + L.w / 2; x <= x1 - L.w / 2; x += step) for (let y = y0 + 7; y <= y1 - 7; y += step) {
        const d2 = (x - p.x) ** 2 + (y - p.y) ** 2;
        if (d2 < bestD && fits(x, y, L.w, rings)) { bestD = d2; at = { x, y }; }
      }
    }
    if (!at) continue;
    L.shown = true; boxes.push([at.x - L.w / 2 - 3, at.y - 8, at.x + L.w / 2 + 3, at.y + 8]);
    L.t.setAttribute('x', at.x.toFixed(1)); L.t.setAttribute('y', at.y.toFixed(1));
  }
  for (const L of labelInfo) L.t.style.display = L.shown ? '' : 'none';
  renderPlaceLabels(center, boxes);
}
/* 확대하면 보이는 도시·구·동 이름 (큰 곳부터, 겹치지 않게) */
const gPL = document.createElementNS(svgNS, 'g'); gPL.setAttribute('class', 'plabels'); gLabels.appendChild(gPL);
const PL_FONT = '400 11px -apple-system, "Segoe UI", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const plWidth = new Map();
const plW = t => { if (!plWidth.has(t)) { measureCtx.font = PL_FONT; plWidth.set(t, measureCtx.measureText(t).width); measureCtx.font = LABEL_FONT; } return plWidth.get(t); };
function renderPlaceLabels(center, boxes) {
  const z = S.zoom, cand = [];
  const thr = z < 2.6 ? Infinity : z < 4 ? 2000 : z < 7 ? 700 : z < 12 ? 250 : 100;   // 확대할수록 작은 도시까지
  for (const p of PLACES) {
    if (p.kind === 'city') { if (p.pop >= thr) cand.push([p.pop, p.name, p.lon, p.lat, 'city']); }
  }
  if (z >= 6) KCITY.forEach(c => cand.push([c.n * 40 + 1e5, c.name, c.lon, c.lat, 'gu']));
  if (z >= 6) cand.push([1e9, '독도', 131.867, 37.242, 'dong isle']);
  cand.sort((a, b) => b[0] - a[0]);
  let out = '', n = 0;
  for (const [, name, lon, lat, cls] of cand) {
    if (n > 140) break;
    if (d3.geoDistance([lon, lat], center) > 1.4) continue;
    const [x, y] = proj([lon, lat]);
    if (x < 6 || y < 6 || x > W - 6 || y > H - 6) continue;
    const w = plW(name), dotted = cls !== 'gu';
    if (cls === 'gu' && S.zoom >= 6 && S.zoom < 9 && KCITY_BY.get(name).n < 25) continue;   // 아주 작게 보일 땐 큰 시만
    const b = dotted ? [x - 3, y - 7, x + w + 8, y + 7] : [x - w / 2 - 3, y - 8, x + w / 2 + 3, y + 8];
    if (boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue;
    boxes.push(b); n++;
    out += dotted ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.8" class="pdot"/><text x="${(x + 5).toFixed(1)}" y="${y.toFixed(1)}" class="plabel ${cls}">${esc(name)}</text>`
      : `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" class="plabel gu">${esc(name)}</text>`;
  }
  gPL.innerHTML = out;
}
let labelTimer = 0, labelKey = '';
function scheduleLabels() {         // 지구본이 움직이면 이름을 잠시 숨겼다가, 멈추면 다시 계산해서 보여줘요
  const key = [S.rot[0].toFixed(3), S.rot[1].toFixed(3), S.zoom.toFixed(3), W, H, cx()].join();
  if (key === labelKey && !labelTimer) return;
  labelKey = key;
  gLabels.classList.add('moving'); clearTimeout(labelTimer);
  labelTimer = setTimeout(() => { labelTimer = 0; renderLabels(); gLabels.classList.remove('moving'); }, 140);
}
const labelOf = new Map(labelInfo.map(L => [L.f, L]));
function showTip(text, ev, f) {
  if (ev.pointerType !== 'mouse') return;
  if (f && labelOf.get(f).shown) {                                       // 이름이 보이는 곳 근처면 말풍선 생략
    const L = labelOf.get(f), r = wrap.getBoundingClientRect();
    const dx = ev.clientX - r.left - +L.t.getAttribute('x'), dy = ev.clientY - r.top - +L.t.getAttribute('y');
    if (Math.hypot(dx, dy) < Math.max(60, L.w)) { $('#tooltip').hidden = true; return; }
  }
  const t = $('#tooltip'), r = $('#stage').getBoundingClientRect();
  t.textContent = text; t.hidden = false;
  t.style.left = (ev.clientX - r.left) + 'px'; t.style.top = (ev.clientY - r.top) + 'px';
}
function resize() {
  document.documentElement.style.setProperty('--hdr', document.querySelector('header.top').offsetHeight + 'px');
  const r = wrap.getBoundingClientRect();
  W = r.width; H = r.height;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  if (!a2Canvas.parentNode) svg.after(a2Canvas);
  baseScale = Math.min(W, H) * 0.47;
  render();
}
const panelShift = () => (S.panel && window.innerWidth > 720 ? Math.min(panel.offsetWidth, W * 0.45) / 2 : 0);
const cx = () => W / 2 - panelShift();
let raf = 0;
function requestRender() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); }
let lastRenderAt = 0, settleTimer = 0, settling = false;
function render() {
  /* 연달아 그리는 중(드래그·회전·확대 애니메이션)이면 가벼운 모양으로, 멈추면 한 번 더 정밀하게 그려요 */
  const now = performance.now(), moving = !settling && now - lastRenderAt < 140;
  lastRenderAt = now; clearTimeout(settleTimer);
  if (moving) settleTimer = setTimeout(() => { settling = true; render(); settling = false; }, 150);
  proj.rotate([S.rot[0], S.rot[1], 0]).scale(baseScale * S.zoom).translate([cx(), H / 2]);
  elSphere.setAttribute('d', gpath({ type: 'Sphere' }));
  elRim.setAttribute('d', gpath({ type: 'Sphere' }));
  if (!moving) elGrat.setAttribute('d', gpath(grat) || '');
  elGrat.style.visibility = moving ? 'hidden' : '';
  const visited = new Set(S.postcards.map(p => p.countryKey));
  const latest = paintMap(), photos = [];
  /* 화면 밖(지구 뒤편이나 확대해서 안 보이는 곳) 나라는 경로 계산을 건너뛰어요 */
  const lo = -S.rot[0] * Math.PI / 180, la = -S.rot[1] * Math.PI / 180, cxv = Math.cos(la) * Math.cos(lo), cyv = Math.cos(la) * Math.sin(lo), czv = Math.sin(la);
  const view = Math.min(Math.PI / 2, Math.asin(Math.min(1, Math.hypot(W, H) / 2 / proj.scale()))) + .03, cvw = Math.cos(view), svw = Math.sin(view);
  features.forEach((f, i) => {
    const q = f._cull || (f._cull = (() => { const c = d3.geoCentroid(f); let r = 0; const walk = a => typeof a[0] === 'number' ? (r = Math.max(r, d3.geoDistance(c, a))) : a.forEach(walk); walk(f.geometry.coordinates); const lo2 = c[0] * Math.PI / 180, la2 = c[1] * Math.PI / 180; return [Math.cos(la2) * Math.cos(lo2), Math.cos(la2) * Math.sin(lo2), Math.sin(la2), Math.cos(r), Math.sin(r)]; })());
    const vis = q[0] * cxv + q[1] * cyv + q[2] * czv > cvw * q[3] - svw * q[4];
    const d = vis ? (gpath(moving && S.zoom < 6 ? f.lite : f) || '') : '', el = countryEls[i], pc = latest.get(f.key);
    const cv = pc ? countryCover(f.key, pc) : { type: 'none' }, how = cv.type;
    el.setAttribute('d', d);
    el.classList.toggle('visited', visited.has(f.key));
    el.classList.toggle('painted', how !== 'none');
    el.style.fill = how === 'color' ? cv.color : '';
    if (how === 'photo' && d) photos.push([f, cv.src, d]);
  });
  updatePhotos(photos);
  const rg = routeLines(); elRoute.setAttribute('d', rg ? gpath(rg) || '' : '');
  updateAdm();
  placeIslandHits();
  scheduleLabels();
  updateTally();
  updateHUD();
  renderDecor();
  renderOverlay();
}

/* 드래그·클릭·확대 */
let drag = null;
wrap.addEventListener('pointerdown', e => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  cancelAnimationFrame(spin);
  drag = { x: e.clientX, y: e.clientY, r: S.rot.slice(), moved: false };
  wrap.setPointerCapture(e.pointerId);
});
wrap.addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) > 5) { drag.moved = true; wrap.classList.add('dragging'); $('#tooltip').hidden = true; }
  if (drag.moved) {
    const k = 180 / Math.PI / proj.scale();
    const nr = [drag.r[0] + dx * k, clamp(drag.r[1] - dy * k, -85, 85)];
    const now = performance.now(), dt = Math.max(8, now - (drag.t || now - 16));
    drag.v = [(nr[0] - S.rot[0]) / dt * 16, (nr[1] - S.rot[1]) / dt * 16]; drag.t = now;
    S.rot = nr;
    requestRender();
  }
});
/* 손을 놓으면 살짝 미끄러지듯 멈춤 */
let spin = 0;
function glide(v) {
  cancelAnimationFrame(spin);
  if (reduceMotion || !v || Math.hypot(v[0], v[1]) < .15) return;
  const step = () => {
    v = [v[0] * .93, v[1] * .93];
    S.rot = [S.rot[0] + v[0], clamp(S.rot[1] + v[1], -85, 85)]; render();
    if (Math.hypot(v[0], v[1]) > .03) spin = requestAnimationFrame(step);
    else { S.settings.lastView = { rot: S.rot, zoom: S.zoom }; saveSettings(); }
  };
  spin = requestAnimationFrame(step);
}
/* 처음 열었을 때: 아무것도 안 하면 지구본이 천천히 돌아요 (만지면 멈춤) */
let idleSpin = 0, touched = false;
function startIdleSpin() {
  if (reduceMotion || touched) return;
  let last = performance.now();
  const step = now => {
    if (touched) return;
    if (!S.panel && !S.album && !document.body.classList.contains('delivering')) { S.rot = [S.rot[0] + (now - last) * .006, S.rot[1]]; render(); }
    last = now; idleSpin = requestAnimationFrame(step);
  };
  idleSpin = requestAnimationFrame(step);
}
function stopIdleSpin() { touched = true; cancelAnimationFrame(idleSpin); }
['pointerdown', 'wheel', 'keydown'].forEach(t => document.addEventListener(t, stopIdleSpin, { passive: true, capture: true }));   // 화면 어디든 만지면 멈춤
/* 키보드로도 조작: 화살표 = 돌리기, +/- = 확대·축소, Enter = 가운데 나라에 엽서 쓰기 */
wrap.addEventListener('keydown', e => {
  const st = 8 / S.zoom;
  if (e.key === 'ArrowLeft') S.rot = [S.rot[0] + st, S.rot[1]];
  else if (e.key === 'ArrowRight') S.rot = [S.rot[0] - st, S.rot[1]];
  else if (e.key === 'ArrowUp') S.rot = [S.rot[0], clamp(S.rot[1] - st, -85, 85)];
  else if (e.key === 'ArrowDown') S.rot = [S.rot[0], clamp(S.rot[1] + st, -85, 85)];
  else if (e.key === '+' || e.key === '=') { setZoom(S.zoom * 1.25); e.preventDefault(); return; }
  else if (e.key === '-') { setZoom(S.zoom / 1.25); e.preventDefault(); return; }
  else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    const ll = [-S.rot[0], -S.rot[1]], f = features.find(ft => d3.geoContains(ft, ll));
    if (!f) { toast('바다예요. 화살표로 나라를 가운데에 맞춰 주세요'); return; }
    S.temp = { lon: ll[0], lat: ll[1] }; renderOverlay(); openCompose({ lon: ll[0], lat: ll[1], countryKey: f.key }); return;
  } else return;
  e.preventDefault(); requestRender();
  const ll = [-S.rot[0], -S.rot[1]], f = features.find(ft => d3.geoContains(ft, ll));
  $('#globeLive').textContent = f ? `가운데: ${f.en} (${f.ko})` : '가운데: 바다';
});
wrap.addEventListener('pointerup', e => {
  if (!drag) return;
  const wasClick = !drag.moved;
  const v = drag.v, recent = drag.t && performance.now() - drag.t < 80;
  drag = null; wrap.classList.remove('dragging');
  if (wasClick) handleGlobeClick(e);
  else { S.settings.lastView = { rot: S.rot, zoom: S.zoom }; saveSettings(); if (recent) glide(v); }
});
wrap.addEventListener('selectstart', e => e.preventDefault());
wrap.addEventListener('dragstart', e => e.preventDefault());
wrap.addEventListener('pointercancel', () => { drag = null; wrap.classList.remove('dragging'); });
wrap.addEventListener('wheel', e => { e.preventDefault(); setZoom(S.zoom * Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
const ZMAX = 320;   // 동 단위까지 확대
function setZoom(z) { S.zoom = clamp(z, 1, ZMAX); requestRender(); }
function zoomTo(lon, lat, z, ms = 900) {
  const r0 = S.rot.slice(), z0 = S.zoom;
  let d = ((-lon - r0[0] + 540) % 360) - 180;
  const r1 = [r0[0] + d, clamp(-lat, -85, 85)];
  if (reduceMotion) { S.rot = r1; S.zoom = z; requestRender(); return Promise.resolve(); }
  return new Promise(res => {
    const t0 = performance.now();
    const step = now => {
      const t = ms > 0 ? clamp((now - t0) / ms, 0, 1) : 1, e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      S.rot = [r0[0] + (r1[0] - r0[0]) * e, r0[1] + (r1[1] - r0[1]) * e];
      S.zoom = Math.exp(Math.log(z0) + (Math.log(z) - Math.log(z0)) * e);
      render();
      if (t < 1) requestAnimationFrame(step); else { S.settings.lastView = { rot: S.rot, zoom: S.zoom }; saveSettings(); res(); }
    };
    requestAnimationFrame(step);
  });
}
/* 두 손가락으로 확대·축소 (휴대폰) */
const touches = new Map(); let pinch = null;
wrap.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: S.zoom }; drag = null; } }, true);
wrap.addEventListener('pointermove', e => {
  if (!touches.has(e.pointerId)) return;
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && touches.size === 2) { const [a, b] = [...touches.values()]; setZoom(pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(10, pinch.d)); e.stopImmediatePropagation(); }
}, true);
['pointerup', 'pointercancel'].forEach(t => wrap.addEventListener(t, e => { touches.delete(e.pointerId); if (touches.size < 2 && pinch) { pinch = null; drag = null; e.stopImmediatePropagation(); S.settings.lastView = { rot: S.rot, zoom: S.zoom }; saveSettings(); } }, true));
$('#zoomIn').onclick = () => { Sound.play('click'); setZoom(S.zoom * 1.4); };
$('#zoomOut').onclick = () => { Sound.play('click'); setZoom(S.zoom / 1.4); };
$('#zoomHome').onclick = () => { Sound.play('click'); S.zoom = 1; rotateTo(127, 28); };

function handleGlobeClick(e) {
  const r = wrap.getBoundingClientRect();
  const pt = [e.clientX - r.left, e.clientY - r.top];
  if (Math.hypot(pt[0] - cx(), pt[1] - H / 2) > proj.scale()) return;   // 지구본 바깥
  const hit = document.elementFromPoint(e.clientX, e.clientY);
  const isl = hit && hit.dataset && hit.dataset.lon;
  const ll = isl ? [+hit.dataset.lon, +hit.dataset.lat] : proj.invert(pt);   // 울릉도·독도 영역을 누르면 그 섬 위치로
  if (!ll) return;
  const f = features.find(ft => d3.geoContains(ft, ll));
  if (!f) { toast('바다예요. 나라를 눌러 주세요'); return; }
  Sound.play('click');
  if (f.key === '410' && S.zoom < 6) {   // 대한민국: 먼저 시·군 단위로 확대 → 시를 누르면 엽서 쓰기 (동은 검색으로)
    const minWH = Math.min(W, H), R0 = proj.scale() / S.zoom;
    zoomTo(127.8, 35.9, clamp(.85 * minWH / (R0 * 5.4 * Math.PI / 180), 1, ZMAX));
    if (!queueTips(['korea'], true)) toast('도시를 눌러 엽서를 써 보세요');
    return;
  }
  S.temp = { lon: ll[0], lat: ll[1] };
  renderOverlay();
  openCompose({ lon: ll[0], lat: ll[1], countryKey: f.key });
}

function rotateTo(lon, lat, ms = 800) {
  const from = S.rot.slice();
  let toL = -lon, d = toL - from[0];
  d = ((d + 540) % 360) - 180;
  const to = [from[0] + d, clamp(-lat, -85, 85)];
  if (reduceMotion || ms === 0) { S.rot = to; requestRender(); return Promise.resolve(); }
  return new Promise(res => {
    const t0 = performance.now();
    const step = now => {
      const t = ms > 0 ? clamp((now - t0) / ms, 0, 1) : 1, e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      S.rot = [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e];
      render();
      if (t < 1) requestAnimationFrame(step); else { S.settings.lastView = { rot: S.rot, zoom: S.zoom }; saveSettings(); res(); }
    };
    requestAnimationFrame(step);
  });
}

/* 핀·말풍선 */
const PIN_SVG = c => `<svg viewBox="-0.5 0 23 26" aria-hidden="true"><rect x="10" y="15" width="2" height="10.5" rx="1" fill="#3a2e2a"/>
  <path d="M4.5 9.2a6.5 6.5 0 0 1 13 0V15.4a1.6 1.6 0 0 1-1.6 1.6H6.1a1.6 1.6 0 0 1-1.6-1.6Z" fill="${c}" stroke="#3a2e2a" stroke-width="1.3" stroke-linejoin="round"/>
  <rect x="8" y="8.2" width="6" height="1.5" rx=".75" fill="#3a2e2a"/>
  <circle cx="9" cy="12.4" r=".75" fill="#3a2e2a"/><circle cx="13" cy="12.4" r=".75" fill="#3a2e2a"/>
  <ellipse cx="7.4" cy="13.9" rx="1.1" ry=".65" fill="#ff7f9f" opacity=".6"/><ellipse cx="14.6" cy="13.9" rx="1.1" ry=".65" fill="#ff7f9f" opacity=".6"/>
  <rect x="17.9" y="3.2" width="1.2" height="7.5" rx=".6" fill="#3a2e2a"/><path d="M19.1 3.2h2.4a.9.9 0 0 1 .9.9v1.4a.9.9 0 0 1-.9.9h-2.4Z" fill="#ffd34e" stroke="#3a2e2a" stroke-width="1"/></svg>`;
/* ---------- 장소(해외 도시 · 국내 행정동) ---------- */
const SIDO_SHORT = { '서울특별시': '서울', '부산광역시': '부산', '대구광역시': '대구', '인천광역시': '인천', '광주광역시': '광주', '대전광역시': '대전', '울산광역시': '울산', '세종특별자치시': '세종', '경기도': '경기', '강원특별자치도': '강원', '충청북도': '충북', '충청남도': '충남', '전북특별자치도': '전북', '전라남도': '전남', '전남광주통합특별시': '전남광주', '경상북도': '경북', '경상남도': '경남', '제주특별자치도': '제주' };
const PLACES = [];
// 국내: 목1~5동 → 목동처럼 번호를 합친 동 이름 [동, 시·군, 구, 시도, 경도, 위도]
/* 대한민국은 시·군 단위 (서울·부산 같은 특별·광역시는 하나로): [이름, 시도, 경도, 위도, 행정동 수, [범위]] */
(window.__KR_CITY__ || []).forEach(d => PLACES.push({ kind: 'city', kr: true, name: d[0], sub: d[1], key: '410', lon: d[2], lat: d[3], pop: 0, n: d[4], bb: d[5] }));
/* 도시 목록에 도시가 없는 지역은 대표 도시 하나를 넣어 둬요 (모든 엽서는 도시로 적어요) */
[['Pristina', 'Kosovo', 21.166, 42.667], ['Hargeisa', 'Somaliland', 44.065, 9.56], ['North Nicosia', 'N. Cyprus', 33.364, 35.185], ['McMurdo Station', '010', 166.668, -77.846]]
  .forEach(([name, key, lon, lat]) => { if (featByKey[key]) PLACES.push({ kind: 'city', name, sub: featByKey[key].en, key, lon, lat, pop: 1 }); });
const placesByKey = new Map();
const indexPlace = p => { if (!placesByKey.has(p.key)) placesByKey.set(p.key, []); placesByKey.get(p.key).push(p); };
PLACES.forEach(indexPlace);
/* 해외 도시 목록(약 4,400곳)은 첫 화면이 뜬 뒤에 받아요 */
let citiesReady = false;
function addCities(list) {
  if (citiesReady || !Array.isArray(list)) return;
  citiesReady = true;
  list.forEach((c, si) => { if (!featByKey[c[1]]) return; const p = { si, kind: 'city', name: c[0], ko: c[5] || '', sub: featByKey[c[1]].en, key: c[1], lon: c[2], lat: c[3], pop: c[4] }; PLACES.push(p); indexPlace(p); });
}
if (window.__CITIES__) addCities(window.__CITIES__);
const citiesLoad = citiesReady ? Promise.resolve() : WL_LOAD('data/cities.json').then(list => { addCities(list); if (typeof render === 'function') render(); }).catch(() => {});
// 시·군(서울·부산·수원시…) 중심점과 범위: 대한민국을 누르면 이 단위로 먼저 보여요
const KCITY = PLACES.filter(p => p.kr).map(p => ({ name: p.name, sub: p.sub, lon: p.lon, lat: p.lat, n: p.n, x0: p.bb[0], y0: p.bb[1], x1: p.bb[2], y1: p.bb[3], p }));
const KCITY_BY = new Map(KCITY.map(c => [c.name, c]));   // 이름이 같은 시가 있어도 라벨 크기 판단용이라 괜찮아요
const KR_DONG_Z = 45;
const normName = t => String(t || '').toLowerCase().replace(/\s+/g, '').replace(/[0-9·.\-]/g, '').replace(/제(?=동$)/, '');
function nearestPlace(key, lon, lat) {
  const list = placesByKey.get(key) || [];
  let best = null, bd = Infinity;
  for (const p of list) { const d = d3.geoDistance([lon, lat], [p.lon, p.lat]); if (d < bd) { bd = d; best = p; } }
  const km = bd * 6371;
  if (!best || km > (best.kind === 'dong' ? 15 : 250)) return null;
  return { kind: best.kind, name: best.name, sub: best.sub, lon: best.lon, lat: best.lat };
}
/* 한국어 이름 자료가 없는 해외 도시(예: Saitama)는 한글 검색어를 로마자로 바꿔 영어 이름과 비교해요 (보조라 순위는 한 칸 뒤로) */
const romanQ = q => /[가-힣]/.test(q) ? normName(romanize(q.replace(/[^가-힣]/g, ''))) : '';
function romanHit(p, rq, s) {
  if (s >= 0 || !rq || rq.length < 4 || p.ko) return s;
  const pn = normName(p.name);
  return pn === rq ? 1 : pn.startsWith(rq) ? 2 : -1;
}
function searchPlaces(key, q) {
  const n = normName(q); if (!n) return [];
  const rq = romanQ(q);
  const out = [];
  for (const p of placesByKey.get(key) || []) {
    const pn = normName(p.name), gu = normName(p.sub), kn = normName(p.ko);   // kn: 해외 도시의 한국어 이름 (예: 도쿄)
    let sc = pn === n || (kn && kn === n) ? 0 : pn.startsWith(n) || (kn && kn.startsWith(n)) ? 1 : pn.includes(n) || (kn && kn.includes(n)) ? 2 : gu.includes(n) ? 3 : -1;
    if (p.kind !== 'dong') sc = romanHit(p, rq, sc);
    if (sc >= 0) out.push([sc, -p.pop, p]);
  }
  out.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2].name.length - b[2].name.length || a[2].name.localeCompare(b[2].name));
  return out.slice(0, 8).map(x => x[2]);
}
const placeKeyOf = p => p.place ? `${p.countryKey}|${p.place.name}|${p.place.sub || ''}` : `${p.countryKey}|#${p.id}`;
const placeLabel = p => p.place ? p.place.name : p.countryName;
const placeLL = p => p.place && p.place.lon != null ? [p.place.lon, p.place.lat] : [p.lon, p.lat];
function placeGroups(list) {
  const m = new Map();
  list.forEach(p => { const k = placeKeyOf(p); if (!m.has(k)) m.set(k, []); m.get(k).push(p); });
  m.forEach(v => v.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt));
  return m;
}
/* 도시·동 영역: 행정동 경계(대한민국)와 시가지 모양(해외 도시)을 그대로 칠해요 */
const PLACE_BY_ID = new Map(PLACES.map(q => [`${q.kind}|${q.name}|${q.lon}|${q.lat}`, q]));
const regionCache = new Map();
function rewind(geo) {   // d3는 바깥 고리가 시계 방향이어야 해요. 반대면 지구 전체가 칠해지니 뒤집어요
  const polys = geo.type === 'Polygon' ? [geo.coordinates] : geo.type === 'MultiPolygon' ? geo.coordinates : [];
  return { type: 'MultiPolygon', coordinates: polys.map(pl => { const r = pl[0].slice(); return [d3.geoArea({ type: 'Polygon', coordinates: [r] }) > 2 * Math.PI ? r.reverse() : r]; }) };
}
function shapeOf(q) {
  if (!q || q.si == null) return null;
  const ck = q.kind + q.si;
  if (regionCache.has(ck)) return regionCache.get(ck);
  let geo = null;
  try {
    if (q.kind === 'dong' && window.__KR_SHAPE__) {
      const T = window.__KR_SHAPE__, ids = (window.__KR_SHAPE_IDX__ || [])[q.si] || [];
      const polys = ids.map(i => rewind(topojson.feature(T, T.objects.d.geometries[i]).geometry).coordinates).flat();
      if (polys.length) geo = { type: 'MultiPolygon', coordinates: polys };
    } else if (q.kind === 'city' && window.__CITY_SHAPE__) {
      const a = window.__CITY_SHAPE__[q.si];
      if (a && a.length >= 6) { const r = []; let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; r.push([x / 500, y / 500]); } r.push(r[0]); geo = rewind({ type: 'Polygon', coordinates: [r] }); }
    }
  } catch (e) { geo = null; }
  regionCache.set(ck, geo);
  return geo;
}
function regionOf(p) {   // 엽서가 고른 장소의 영역 (없으면 null → 나라를 칠해요)
  if (!p.place) return null;
  let q = PLACE_BY_ID.get(`${p.place.kind}|${p.place.name}|${p.place.lon}|${p.place.lat}`);
  if (!q && p.place.lon != null) { const n = nearestPlace(p.countryKey, p.place.lon, p.place.lat); if (n) q = PLACE_BY_ID.get(`${n.kind}|${n.name}|${n.lon}|${n.lat}`); }
  return shapeOf(q);
}
const regionEls = new Map();
function updateRegions() {
  const groups = placeGroups(visiblePostcards().filter(p => p.place));
  const keep = new Set(), center = [-S.rot[0], -S.rot[1]];
  groups.forEach((list, k) => {
    const p = list[0], geo = regionOf(p); if (!geo) return;
    const ll = placeLL(p);
    if (d3.geoDistance(ll, center) > Math.PI / 2 + .2) return;
    const d = gpath(geo); if (!d) return;
    const cv = postCover(p), color = cv.type === 'color' ? cv.color : (p.color || '#e7849f');
    let L = regionEls.get(k);
    if (!L) { const path = document.createElementNS(svgNS, 'path'); path.setAttribute('class', 'region'); const dot = document.createElementNS(svgNS, 'circle'); dot.setAttribute('class', 'region'); dot.setAttribute('r', 3.5); gPatches.append(path, dot); L = { path, dot }; regionEls.set(k, L); }
    L.path.setAttribute('d', d); L.path.style.fill = color;
    const [[x0, y0], [x1, y1]] = gpath.bounds(geo), xy = proj(ll), tiny = Math.max(x1 - x0, y1 - y0) < 6;   // 너무 작게 보일 땐 같은 색 점을 함께
    L.dot.style.display = tiny && xy ? '' : 'none'; if (tiny && xy) { L.dot.setAttribute('cx', xy[0]); L.dot.setAttribute('cy', xy[1]); L.dot.style.fill = color; }
    keep.add(k);
  });
  for (const [k, L] of regionEls) if (!keep.has(k)) { L.path.remove(); L.dot.remove(); regionEls.delete(k); }
}
function visiblePostcards() { return S.postcards.filter(p => !isLocked(p) && (!S.moodFilter || p.mood === S.moodFilter)); }
function latestByCountry(list) {
  const m = new Map();
  list.forEach(p => { const q = m.get(p.countryKey); if (!q || p.date > q.date || (p.date === q.date && p.createdAt > q.createdAt)) m.set(p.countryKey, p); });
  return new Set([...m.values()].map(p => p.id));
}
function renderOverlay() {
  overlay.innerHTML = '';
  const center = [-S.rot[0], -S.rot[1]];
  const list = visiblePostcards();
  const groups = placeGroups(list);
  const heads = [...groups.values()].map(g => g[0]);           // 장소마다 가장 최근 엽서 하나에 우체통
  const bubbleIds = latestByCountry(heads);   // 말풍선은 나라별 최신 엽서에만
  const sorted = heads.slice().sort((a, b) => (a.date + a.createdAt).localeCompare(b.date + b.createdAt));
  const frag = document.createDocumentFragment();
  sorted.forEach(p => {
    const ll = placeLL(p), cnt = groups.get(placeKeyOf(p)).length;
    if (d3.geoDistance(ll, center) > Math.PI / 2 - 0.03) return;
    const [x, y] = proj(ll);
    const m = MOOD[p.mood] || MOODS[0];
    const pin = document.createElement('button');
    pin.className = 'pin'; pin.dataset.id = p.id;
    pin.setAttribute('aria-label', `${placeLabel(p)} 엽서 ${cnt}장, 최근: ${p.title}`);
    pin.style.translate = `${x}px ${y}px`;
    pin.innerHTML = PIN_SVG(m.c) + (cnt > 1 ? `<span class="pcnt">${cnt}</span>` : '');
    pin.addEventListener('click', e => { e.stopPropagation(); Sound.play('click'); openView(p.id); });
    pin.addEventListener('pointerdown', e => e.stopPropagation());
    frag.appendChild(pin);
    if (bubbleIds.has(p.id)) {
      const b = document.createElement('button');
      b.className = 'bubble'; b.style.left = x + 'px'; b.style.top = y + 'px';
      b.innerHTML = postmanSVG(S.settings.currentOutfit, { mini: true }) + '<span></span>';
      const first = (p.body.split(/[.!?。\n]/)[0] || p.title).trim();
      b.querySelector('span').textContent = first.length > 20 ? first.slice(0, 20) + '…' : first;
      b.setAttribute('aria-label', `${placeLabel(p)} 엽서 열기`);
      b.addEventListener('click', e => { e.stopPropagation(); Sound.play('click'); openView(p.id); });
      b.addEventListener('pointerdown', e => e.stopPropagation());
      frag.appendChild(b);
    }
  });
  S.postcards.filter(isLocked).forEach(p => {   // 봉인 엽서: 자물쇠 우체통 (도착하면 반짝여요)
    const ll = placeLL(p);
    if (d3.geoDistance(ll, center) > Math.PI / 2 - 0.03) return;
    const [x, y] = proj(ll), arrived = isArrived(p);
    const pin = document.createElement('button');
    pin.className = 'pin sealed' + (arrived ? ' arrived' : ''); pin.dataset.id = p.id;
    pin.setAttribute('aria-label', arrived ? `${placeLabel(p)} 봉인 엽서가 도착했어요. 열어 보기` : `${placeLabel(p)} 봉인 엽서, ${fmtDate(p.openAt)}에 열려요`);
    pin.style.translate = `${x + 9}px ${y}px`;
    pin.innerHTML = PIN_SVG(arrived ? '#f0a5bb' : '#c9c3d6') + `<span class="pemo">${arrived ? '✉' : '🔒'}</span>`;
    pin.addEventListener('click', e => { e.stopPropagation(); Sound.play('click'); openView(p.id); });
    pin.addEventListener('pointerdown', e => e.stopPropagation());
    frag.appendChild(pin);
  });
  if (S.temp && d3.geoDistance([S.temp.lon, S.temp.lat], center) < Math.PI / 2) {
    const [x, y] = proj([S.temp.lon, S.temp.lat]);
    const t = document.createElement('div');
    t.className = 'pin temp'; t.style.translate = `${x}px ${y}px`; t.innerHTML = PIN_SVG('#ffffff');
    frag.appendChild(t);
  }
  overlay.appendChild(frag);
}

/* ---------- 처음부터 장소 검색해서 바로 도착하기 ----------
   나라·도시(해외)·시군·동(한국)을 한 번에 찾아서, 지구본이 그곳으로 날아가 확대되고 엽서 쓰기가 열려요 */
/* 한글 지명 → 로마자 (국어의 로마자 표기법 기본 규칙): Seoul, Busan처럼 영어로도 찾을 수 있게 */
const RR_EXC = { 강릉: 'Gangneung', 신촌: 'Sinchon', 종로: 'Jongno', 왕십리: 'Wangsimni', 압구정: 'Apgujeong', 독도: 'Dokdo', 울릉: 'Ulleung', 신림: 'Sillim', 선릉: 'Seolleung', 정릉: 'Jeongneung', 태릉: 'Taereung' };
function romanize(h) {
  const base = String(h || '').replace(/(시|군)$/, m => h.length > 2 ? '' : m);
  if (RR_EXC[base]) return RR_EXC[base];
  const I = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
  const V = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
  const F = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
  let out = '', prevF = '';
  for (const ch of base) {
    const c = ch.charCodeAt(0) - 0xAC00;
    if (c < 0 || c > 11171) { out += ch; prevF = ''; continue; }
    let ini = I[Math.floor(c / 588)];
    if (ini === 'r' && (!out || prevF === 'l')) ini = out ? 'l' : 'r';
    if (ini === 'r' && prevF && prevF !== 'l') ini = 'n';
    if (ini === 'g' && !out) ini = 'g';
    const fin = F[c % 28];
    out += ini + V[Math.floor((c % 588) / 28)] + fin; prevF = fin;
  }
  return out.charAt(0).toUpperCase() + out.slice(1);
}
function searchAll(q) {
  const n = normName(q); if (!n) return [];
  const rq = romanQ(q);
  const sc = (...names) => { let best = -1; for (const t of names) { const v = normName(t); if (!v) continue; const s = v === n ? 0 : v.startsWith(n) ? 1 : v.includes(n) ? 2 : -1; if (s >= 0 && (best < 0 || s < best)) best = s; } return best; };
  const out = [];
  features.forEach(f => { const s = sc(f.en, f.ko); if (s >= 0) out.push({ s: s * .5, t: 0, pop: 0, it: { type: 'country', name: f.en, sub: f.ko || '', key: f.key } }); });
  KCITY.forEach(c => { const en = c.en || (c.en = romanize(c.name)); const s = sc(c.name, en); if (s >= 0) out.push({ s, t: 1, pop: c.n * 1e5, it: { type: 'kcity', name: c.name, sub: `${c.sub} · ${en}`, key: '410', c } }); });
  PLACES.forEach(p => { if (p.kr) return; const s = p.kind === 'dong' ? sc(p.name, p.en || (p.en = romanize(p.name))) : romanHit(p, rq, sc(p.name, p.ko)); if (s >= 0) out.push({ s: s + (p.kind === 'dong' ? .5 : 0), t: 2, pop: p.pop || 0, it: { type: p.kind === 'dong' ? 'dong' : 'city', name: p.kind !== 'dong' && p.ko ? p.ko : p.name, sub: p.kind === 'dong' ? `${p.sub || ''}${p.sub ? ', ' : ''}South Korea` : p.ko ? `${p.name} · ${p.sub}` : p.sub, key: p.key, p } }); });
  out.sort((a, b) => a.s - b.s || a.t - b.t || b.pop - a.pop || a.it.name.length - b.it.name.length);
  return out.slice(0, 8).map(x => x.it);
}
const zoomForSpan = deg => clamp(.85 * Math.min(W, H) / ((proj.scale() / S.zoom) * Math.max(deg, .02) * Math.PI / 180), 1, ZMAX);
async function arriveAt(it) {
  Sound.play('click'); stopIdleSpin();
  if (it.type === 'country') {
    const f = featByKey[it.key]; if (!f) return;
    if (it.key === '410') {   // 대한민국은 시·군 단위로 먼저 보여 줘요 (지구본에서 누를 때와 같아요)
      await zoomTo(127.8, 35.9, zoomForSpan(5.4));
      if (!queueTips(['korea'], true)) toast('도시를 눌러 엽서를 써 보세요'); return;
    }
    let [[x0, y0], [x1, y1]] = d3.geoBounds(f), dx = x1 - x0; if (dx < 0) dx += 360;
    let c = d3.geoCentroid(f);
    if (!d3.geoContains(f, c)) { const big = (placesByKey.get(it.key) || []).slice().sort((a, b) => (b.pop || 0) - (a.pop || 0))[0]; if (big) c = [big.lon, big.lat]; }
    await zoomTo(c[0], c[1], zoomForSpan(Math.min(60, Math.max(dx, y1 - y0))));
    S.temp = { lon: c[0], lat: c[1] }; renderOverlay();
    openCompose({ lon: c[0], lat: c[1], countryKey: it.key }); return;
  }
  if (it.type === 'kcity') {
    const c = it.c;
    await zoomTo(c.lon, c.lat, zoomForSpan(Math.max(c.x1 - c.x0, c.y1 - c.y0, .25) * 1.2));
    S.temp = { lon: c.lon, lat: c.lat }; renderOverlay();
    openCompose({ lon: c.lon, lat: c.lat, countryKey: '410', place: { kind: 'city', name: c.p.name, sub: c.p.sub, lon: c.p.lon, lat: c.p.lat } }); return;
  }
  const p = it.p;
  await zoomTo(p.lon, p.lat, zoomForSpan(p.kind === 'dong' ? .12 : .8));
  S.temp = { lon: p.lon, lat: p.lat }; renderOverlay();
  openCompose({ lon: p.lon, lat: p.lat, countryKey: p.key, place: { kind: p.kind, name: p.name, sub: p.sub, lon: p.lon, lat: p.lat } });
}
(() => {
  const box = $('#gSearch'), inp = $('#gsIn'), list = $('#gsList'), btn = $('#gsBtn');
  const TAG = { country: '나라', kcity: '도시', city: '도시', dong: '동네' };
  let items = [], idx = -1;
  const close = () => { list.hidden = true; inp.setAttribute('aria-expanded', 'false'); idx = -1; };
  const draw = () => {
    items = searchAll(inp.value.trim());
    list.innerHTML = items.length ? items.map((it, i) => `<li role="option" id="gs${i}" data-i="${i}" aria-selected="${i === idx}"><span><b>${esc(it.name)}</b><small>${esc(it.sub || '')}</small></span><i>${TAG[it.type]}</i></li>`).join('')
      : (inp.value.trim() ? '<li class="none" aria-disabled="true">검색 결과가 없어요</li>' : '');
    list.hidden = !inp.value.trim(); inp.setAttribute('aria-expanded', String(!list.hidden));
    list.querySelectorAll('li[data-i]').forEach(li => li.onmousedown = e => { e.preventDefault(); go(items[+li.dataset.i]); });
  };
  const go = it => { if (!it) return; close(); inp.value = ''; inp.blur(); box.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); arriveAt(it); };
  inp.oninput = () => { idx = -1; draw(); if (tipId === 'search') doneTip('search'); };
  inp.onkeydown = e => {
    e.stopPropagation();
    if (e.key === 'Escape') { close(); inp.blur(); box.classList.remove('open'); return; }
    if (list.hidden || !items.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; draw(); inp.setAttribute('aria-activedescendant', 'gs' + idx); }
    else if (e.key === 'Enter') { e.preventDefault(); go(items[Math.max(0, idx)]); }
  };
  inp.onblur = () => setTimeout(() => { close(); if (!inp.value) { box.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } }, 120);
  inp.onfocus = () => { if (inp.value.trim()) draw(); };
  btn.onclick = () => { box.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); inp.focus(); };
})();

/* 첫 화면 팝업: 달이와 기니의 4컷 만화 (말풍선은 말하는 친구 머리 위에 붙어요) */
function drawComic() {
  const el = $('#comic'); if (!el) return;
  const DOG = { animal: 'dog', fur: '#ffffff', eyes: 'dot', mouth: 'smile', hat: 'cap', hatColor: '#6f8fc7' };
  const PEN = { animal: 'penguin', fur: '#8e9bbd', eyes: 'dot', mouth: 'smile', hat: 'cap', hatColor: '#6f8fc7' };
  const ch = (look, expr) => `<div class="cch">${postmanSVG('summer', { look, expr, stickers: [] })}</div>`;
  const panels = [
    { a: ['d', '기니야, 2년 전에 스페인 갔었지? 어땠어?'], b: ['p', '음... 엄청 좋았던 것 같은데, 어땠더라?'], d: 'happy', p: 'think' },
    { a: ['d', '그때 찍은 사진 보면 생각나지 않을까?'], b: ['p', '사진이 너무 많아서 어디 있는지 못 찾겠어...'], d: '', p: 'think' },
    { a: ['p', '그날 기분도, 환율이 얼마였는지도 하나도 기억이 안 나.'], b: ['d', 'ㅠㅠㅠ'], d: 'sad', p: 'sorry' },
    { a: ['p', '이제 여행할 때마다 나한테 엽서를 보내야지!'], b: ['d', '사진이랑 기분, 그날 환율까지 그곳에 남겨 두자!'], d: 'happy', p: 'proud', end: true },
  ];
  const col = w => w === 'd' ? 1 : 3;
  const bub = ([w, t], row) => `<p class="cbub" style="grid-column:${col(w)};grid-row:${row}"><b>${w === 'd' ? '달이' : '기니'}</b>${t}</p>`;
  el.innerHTML = panels.map((P, i) => `<div class="cpan${P.end ? ' cend' : ''}"><span class="cno">${String(i + 1).padStart(2, '0')}</span><div class="cgrid">
    ${bub(P.a, 1)}<i class="cline" style="grid-column:${col(P.a[0])};grid-row:2"></i>${bub(P.b, 2)}
    <div style="grid-column:1;grid-row:3">${ch(DOG, P.d)}</div>${P.end ? `<div class="cmstamp" style="grid-column:2;grid-row:3">${stampSVG('724')}</div>` : ''}<div style="grid-column:3;grid-row:3">${ch(PEN, P.p)}</div>
  </div></div>`).join('');
}
drawComic();

/* HOW IT WORKS: 기능마다 그림 한 장 + 한 줄 (핵심 단어는 진한 분홍 굵게) */
function drawHow() {
  const el = $('#howGrid'); if (!el) return;
  const k = w => `<em class="kw">${w}</em>`;
  const ink = '#3a2e2a';
  const globe = `<svg viewBox="0 0 120 80"><circle cx="60" cy="40" r="32" fill="#fff" stroke="${ink}" stroke-width="1.4"/><ellipse cx="60" cy="40" rx="14" ry="32" fill="none" stroke="${ink}" stroke-width=".8" opacity=".5"/><path d="M28 40h64M33 24h54M33 56h54" stroke="${ink}" stroke-width=".8" opacity=".5"/><path d="M48 26c6-4 14-3 18 2s-2 9-8 9-14-5-10-11z" fill="var(--pink)" stroke="${ink}" stroke-width="1"/><g transform="translate(66 14)"><rect x="0" y="0" width="34" height="13" rx="6.5" fill="#fff" stroke="${ink}"/><circle cx="7" cy="6.5" r="2.6" fill="none" stroke="${ink}"/><path d="M9 8.5l2.2 2.2" stroke="${ink}"/><path d="M14 6.5h15" stroke="${ink}" stroke-width=".8" opacity=".5"/></g></svg>`;
  const card = `<div class="hcard"><span class="hl mono">POST CARD</span><span class="hl mono"><i>FROM.</i> OSAKA · 11.24</span><span class="hl mono"><i>RATE.</i> 100¥ = 845₩</span><span class="hl hst">★★★★☆</span><span class="hph"></span><span class="hsp">${stampSVG('392')}</span></div>`;
  const stamps = `<div class="hstamps">${['724', '392', '410'].map((c, i) => `<span style="--r:${[-9, 2, 11][i]}deg">${stampSVG(c)}</span>`).join('')}</div>`;
  const deliver = `<div class="hrow"><span class="hpm">${postmanSVG('summer', { look: LOOK_DEFAULT, expr: 'happy', stickers: [], noTag: true })}</span><svg class="hfly" viewBox="0 0 40 20"><path d="M2 16c10-14 24-14 36-4" fill="none" stroke="${ink}" stroke-width="1.2" stroke-dasharray="3 3"/><path d="M33 8l5 4-6 2" fill="none" stroke="${ink}" stroke-width="1.2"/></svg><span class="hmb">${PIN_SVG(MOOD.r5.c)}</span></div>`;
  const shades = [1, 2, 3, 4, 5].map(n => MOOD['r' + n].c);
  const color = `<div class="hcol"><svg viewBox="0 0 120 56"><path d="M8 30c6-14 22-20 36-14s10 22-4 28-38 0-32-14z" fill="${shades[3]}" stroke="${ink}" stroke-width="1"/><path d="M62 14c14-6 34-2 44 10s0 26-16 24-36-4-34-18 0-12 6-16z" fill="#fff" stroke="${ink}" stroke-width="1"/><path d="M70 20c8-4 20-2 26 6s-2 16-12 14-18-4-18-10 0-8 4-10z" fill="${shades[1]}" stroke="none"/></svg><div class="hshade">${shades.map((c, i) => `<span>${PIN_SVG(c)}<b class="mono">★${i + 1}</b></span>`).join('')}</div></div>`;
  const seal = `<svg viewBox="0 0 120 80"><rect x="22" y="18" width="76" height="48" rx="3" fill="#fff" stroke="${ink}" stroke-width="1.4"/><path d="M22 20l38 26 38-26" fill="none" stroke="${ink}" stroke-width="1.4"/><circle cx="60" cy="46" r="10" fill="var(--pink)" stroke="${ink}" stroke-width="1.2"/><path d="M60 51c-5-3.4-7-5.6-7-8a3.4 3.4 0 0 1 7-1.2 3.4 3.4 0 0 1 7 1.2c0 2.4-2 4.6-7 8z" fill="#fff"/><g transform="translate(78 4)"><rect width="34" height="16" rx="3" fill="#fff" stroke="${ink}"/><text x="17" y="11" text-anchor="middle" font-size="7.5" font-family="monospace" fill="${ink}">D-30</text></g></svg>`;
  const looks = [
    ['dog', 'summer', LOOK_DEFAULT],
    ['penguin', 'sailor', { ...LOOK_DEFAULT, animal: 'penguin', fur: FUR_BY.penguin[0], hat: 'beret' }],
    ['monkey', 'frog', { ...LOOK_DEFAULT, animal: 'monkey', fur: FUR_BY.monkey[0], eyes: 'happy', hat: 'none' }],
  ];
  const dress = `<div class="hrow hdress">${looks.map(([, o, L]) => `<span class="hpm">${postmanSVG(o, { look: L, stickers: [], noTag: true })}</span>`).join('')}</div>`;
  const remember = `<div class="hrow"><span class="hmb big">${PIN_SVG(shades[3])}</span><svg class="hfly" viewBox="0 0 40 20"><path d="M4 10h30" fill="none" stroke="${ink}" stroke-width="1.2" stroke-dasharray="3 3"/><path d="M30 6l5 4-5 4" fill="none" stroke="${ink}" stroke-width="1.2"/></svg><div class="hmini"><span class="mono">1 YEAR AGO</span><i></i><i></i><i></i></div></div>`;
  const letters = `<svg viewBox="0 0 120 80"><rect x="18" y="8" width="84" height="64" rx="7" fill="#fff" stroke="${ink}" stroke-width="1.3"/>${[0, 1, 2].map(i => `<rect x="26" y="${18 + i * 18}" width="14" height="10" rx="1.5" fill="${['#cd2e3a', '#bc002d', '#0055a4'][i]}" stroke="${ink}" stroke-width=".6"/><rect x="45" y="${19 + i * 18}" width="${[30, 24, 34][i]}" height="4" rx="2" fill="${ink}" opacity=".75"/><rect x="45" y="${25 + i * 18}" width="20" height="3" rx="1.5" fill="${ink}" opacity=".3"/>`).join('')}<rect x="18" y="12" width="84" height="16" fill="#fdeef2" opacity=".0"/></svg>`;
  const route = `<svg viewBox="0 0 120 80"><circle cx="60" cy="40" r="32" fill="#fff" stroke="${ink}" stroke-width="1.4"/><path d="M38 52Q48 30 62 34T84 24" fill="none" stroke="#a8395f" stroke-width="1.8" stroke-dasharray="4 3" stroke-linecap="round"/>${[[38, 52], [62, 34], [84, 24]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6" fill="#e7849f" stroke="${ink}" stroke-width="1"/>`).join('')}</svg>`;
  const install = `<svg viewBox="0 0 120 80"><rect x="44" y="6" width="32" height="68" rx="6" fill="#fff" stroke="${ink}" stroke-width="1.4"/><rect x="51" y="16" width="18" height="18" rx="4" fill="#f6d3dc" stroke="${ink}" stroke-width="1"/><circle cx="60" cy="25" r="5.5" fill="#fff" stroke="${ink}" stroke-width=".9"/><path d="M60 44v14M54 52l6 6 6-6" fill="none" stroke="#a8395f" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const items = [
    ['PICK A CITY', globe, `나라를 누르고 ${k('도시')} 고르기<br>한국은 시·군까지`, 'globe'],
    ['WRITE', card, `${k('사진')} · ${k('기분')} · 그날 ${k('환율')}을<br>엽서 한 장에`, 'globe'],
    ['STAMP', stamps, `나라마다 다른 ${k('국화 우표')}<br>FROM 옆엔 작은 ${k('국기')}`, 'album'],
    ['DELIVER', deliver, `배달부가 ${k('직접 날아가')}<br>${k('우체통')}을 세워요`, 'globe'],
    ['COLOR', color, `다녀온 나라는 ${k('색칠')}<br>${k('기분')}이 좋을수록 진하게`, 'tally'],
    ['ROUTE', route, `${k('한 달')} 안에 이어 간 곳은<br>${k('점선')}으로 이어져요`, 'route'],
    ['LETTERS', letters, `${k('편지목록')}에서 다녀온 나라를<br>최근 순으로 한눈에`, 'letters'],
    ['ALBUM', remember, `나라별 ${k('사진첩')}에<br>사진과 우표가 모여요`, 'album'],
    ['SEAL', seal, `${k('도착일')}을 정해 봉인<br>그날 다시 배달돼요`, 'globe'],
    ['DRESS UP', dress, `편지지를 모아 ${k('새 옷')}을<br>꾸민 모습은 곳곳에`, 'postman'],
    ['BACKUP', seal.replace('#fff', '#fbf6f7'), `${k('백업')} 파일로<br>다른 기기에서도 그대로`, 'more'],
    ['APP', install, `홈 화면에 ${k('앱으로 설치')}<br>인터넷 없이도 열려요`, 'more'],
  ];
  el.innerHTML = items.map(([t, pic, d, step], i) => `<li><button type="button" class="hgo" data-step="${step}" aria-label="${t}: 화면에서 보기"><div class="hpic" aria-hidden="true">${pic}</div><b class="mono">${String(i + 1).padStart(2, '0')} · ${t}</b><p>${d}</p><span class="hsee">화면에서 보기 →</span></button></li>`).join('');
  el.querySelectorAll('.hgo').forEach(b => b.onclick = () => { closeAbout(true); startTour(b.dataset.step, true); });
}
drawHow();

/* ---------- 기능 팁: 각 기능 옆에 말풍선처럼 떠서 알려 줘요 (× 로 닫으면 다시 안 나와요) ---------- */
const TIPS = {
  globe: { text: 'Tap a country you visited\nto write yourself a postcard.', at: () => { const r = $('#globeWrap').getBoundingClientRect(); return { left: r.left + r.width / 2 - 1, top: r.top + r.height * .5, width: 2, height: 2 }; }, place: 'top' },
  search: { text: 'Search a place\nand the globe flies there.', at: () => ($('#gsIn').offsetParent ? $('#gsIn') : $('#gsBtn')).getBoundingClientRect(), place: 'bottom' },
  more: { text: 'Try sample postcards\nor back up your records.', at: () => $('#btnMore').getBoundingClientRect(), place: 'bottom' },
  korea: { text: 'Korea goes down to cities.\nSearch neighborhoods in the postcard.', at: () => { const r = $('#globeWrap').getBoundingClientRect(); return { left: r.left + r.width / 2 - 1, top: r.top + 40, width: 2, height: 2 }; }, place: 'bottom' },
  paper: { text: 'Postcards earn letter paper.\nTap me to unlock new outfits.', at: () => $('#postman').getBoundingClientRect(), place: 'top' },
  album: { text: 'Your flower stamps\nlive here.', at: () => $('#btnAlbum').getBoundingClientRect(), place: 'bottom' },
};
const tipSeen = id => !!(S.settings.tipsSeen || {})[id];
function markTip(id) { (S.settings.tipsSeen || (S.settings.tipsSeen = {}))[id] = true; saveSettings(); }
let tipQ = [], tipEl = null, tipId = null;
function placeTip() {
  if (!tipEl) return;
  const T = TIPS[tipId], r = T.at(), w = tipEl.offsetWidth, h = tipEl.offsetHeight, vw = innerWidth, gap = 12;
  let top = T.place === 'top' ? r.top - h - gap : r.top + r.height + gap;
  if (top < 8) top = r.top + r.height + gap;
  const cx = r.left + r.width / 2, left = clamp(cx - w / 2, 10, vw - w - 10);
  tipEl.style.left = left + 'px'; tipEl.style.top = top + 'px';
  tipEl.classList.toggle('up', top > r.top);
  tipEl.style.setProperty('--ax', clamp(cx - left, 18, w - 18) + 'px');
}
function showNextTip() {
  if (tipEl || !$('#about').hidden || S.panel) return;
  while (tipQ.length && tipSeen(tipQ[0])) tipQ.shift();
  if (!tipQ.length) return;
  tipId = tipQ.shift();
  tipEl = document.createElement('div'); tipEl.className = 'coach'; tipEl.setAttribute('role', 'note');
  tipEl.innerHTML = `<span class="mono">TIP</span><p></p><button class="cx" type="button" aria-label="팁 닫기">×</button>`;
  tipEl.querySelector('p').textContent = TIPS[tipId].text;
  tipEl.querySelector('.cx').onclick = e => { e.stopPropagation(); Sound.play('click'); doneTip(tipId); };
  document.body.appendChild(tipEl); placeTip();
  requestAnimationFrame(() => tipEl && tipEl.classList.add('in'));
}
// 팁을 다 봤거나 그 기능을 직접 써 봤으면 닫아요
function doneTip(id) {
  markTip(id); tipQ = tipQ.filter(x => x !== id);
  if (tipId === id && tipEl) { tipEl.remove(); tipEl = null; tipId = null; setTimeout(showNextTip, 250); }
}
function queueTips(ids, now) { return false;   // 기능 설명은 HOW IT WORKS 한 장으로 모았어요

  ids = ids.filter(id => !tipSeen(id)); if (!ids.length) return false;
  if (now && tipEl) { tipQ.unshift(tipId); tipEl.remove(); tipEl = null; tipId = null; }
  tipQ = now ? [...ids, ...tipQ.filter(x => !ids.includes(x))] : [...tipQ, ...ids.filter(x => !tipQ.includes(x))];
  showNextTip(); return true;
}
addEventListener('resize', placeTip);
// 엽서 쓰기 창 안의 팁: 해당 칸 바로 아래에 붙어요
function inlineTip(id, afterEl, text) { return;

  if (tipSeen(id) || !afterEl) return;
  const d = document.createElement('div'); d.className = 'coach inline in'; d.setAttribute('role', 'note');
  d.innerHTML = `<span class="mono">TIP</span><p></p><button class="cx" type="button" aria-label="팁 닫기">×</button>`;
  d.querySelector('p').textContent = text;
  d.querySelector('.cx').onclick = e => { e.stopPropagation(); markTip(id); d.remove(); Sound.play('click'); };
  afterEl.after(d);
}


/* 안내 문장은 마침표마다 줄을 바꿔요 (사용자가 쓴 엽서 글은 건드리지 않아요) */
const BRK_SEL = '.lnote,.bintro p,.arow p,.modal p,.mhtml li,.empty,.ttl-note';
function breakSentences(root) {
  const els = root.matches && root.matches(BRK_SEL) ? [root] : [...(root.querySelectorAll ? root.querySelectorAll(BRK_SEL) : [])];
  for (const el of els) {
    el.style.whiteSpace = 'pre-line';
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { const t = n.nodeValue.replace(/([.!?])[ \t]+(?=\S)/g, '$1\n'); if (t !== n.nodeValue) n.nodeValue = t; }
  }
}
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) breakSentences(n); else if (n.nodeType === 3 && n.parentElement) breakSentences(n.parentElement); }).observe(document.body, { childList: true, subtree: true });
breakSentences(document.body);

/* ---------- 8. 오른쪽 패널 ---------- */
const panel = $('#panel'), pbody = $('#panelBody'), pfoot = $('#panelFoot');
let panelReturn = null;
function openPanel(kind, title, en) {
  if (!S.panel) panelReturn = document.activeElement;
  S.panel = kind;
  if (tipEl && !['korea'].includes(tipId)) { tipQ.unshift(tipId); tipEl.remove(); tipEl = null; tipId = null; }   // 창이 열려 있는 동안 떠 있는 팁은 잠깐 쉬어요
  const h = $('#panelTitle'); h.innerHTML = '<span class="pen"></span><small class="pko"></small>';
  h.querySelector('.pen').textContent = en || ''; h.querySelector('.pko').remove(); h.setAttribute('aria-label', title || en || '');
  pbody.innerHTML = ''; pfoot.innerHTML = ''; pfoot.hidden = true;
  panel.classList.add('open'); panel.setAttribute('aria-hidden', 'false');
  if (S.album) closeAlbum();
  $('#postman').setAttribute('aria-pressed', kind === 'wardrobe');
  requestRender();
}
function closePanel() {
  const back = panelReturn; panelReturn = null;
  setTimeout(() => { if (back && back.focus && document.body.contains(back)) back.focus(); }, 0);
  S.panel = null; S.temp = null;
  panel.classList.remove('open'); panel.setAttribute('aria-hidden', 'true');
  $('#postman').setAttribute('aria-pressed', 'false');
  requestRender();
  setTimeout(showNextTip, 400);
}
$('#panelClose').onclick = closePanel;
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.panel && !document.querySelector('.modal-bg')) closePanel(); });

/* ---------- 9. 엽서 쓰기 ---------- */
function openCompose(loc, editing) {
  const f = featByKey[loc.countryKey];
  const p = editing || { date: todayStr(), title: '', body: '', mood: null, photos: [], color: PAINTS[Math.floor(Math.random() * PAINTS.length)], cover: { type: 'color' } };
  openPanel('compose', editing ? '엽서 고쳐 쓰기' : '엽서 쓰기', f.en.toUpperCase());
  let photos = photosOf(p).slice(), thumbs = thumbsOf(p).slice(), mood = normMood(p.mood), color = p.color || PAINTS[0];
  let place = editing ? (editing.place || null) : (loc.place || nearestPlace(f.key, loc.lon, loc.lat));
  const pc0 = postCover(p);
  let cover = pc0.type === 'photo' ? { type: 'photo', i: pc0.i } : { type: 'color' };
  pbody.innerHTML = `
    <div class="pcback" id="pcBack">
      <div class="pcl"><span class="mono">POST CARD</span><div class="pcline"><i>FROM.</i> ${flagImg(f.key)}<span id="pcFrom"></span> <span class="nw">· <span id="pcDate"></span></span></div><div class="pcline rline" id="pcRate" hidden><i>RATE.</i> <span id="pcRateV"></span></div></div>
      <div class="pcr"><div class="slot filled" id="stampSlot"><span class="pwrap stuck">${stampSVG(f.key)}</span></div><div class="moodmark" id="moodMark"></div></div>
    </div>
    <div class="field" id="fPlace"><label for="inPlace"><span><i class="fno">01</i><b class="fen">장소</b></span><span class="cnt" id="plCnt"></span></label>
      <div class="plbox"><input type="text" id="inPlace" autocomplete="off" maxlength="40" placeholder="${f.key === '410' ? '도시 검색 (예: 수원시, 부산)' : '도시 이름 (예: 교토, Kyoto)'}" role="combobox" aria-expanded="false" aria-controls="plSug" aria-autocomplete="list"><ul class="plsug" id="plSug" role="listbox" hidden></ul></div>
      <p class="lnote" id="plNote"></p><div class="errmsg" hidden>도시를 골라 주세요.</div></div>
    <div class="field" id="fDate"><label for="inDate"><span><i class="fno">02</i><b class="fen">날짜</b></span></label><input type="date" id="inDate" value="${esc(p.date)}"><div class="warnmsg" id="dateWarn" hidden>미래 날짜예요. 한 번 더 확인해 주세요.</div></div>
    <div class="field" id="fTitle"><label for="inTitle"><span><i class="fno">03</i><b class="fen">제목</b></span> <span class="cnt" id="cTitle">0/40</span></label><input type="text" id="inTitle" maxlength="40" placeholder="예: 강가에서 보낸 밤"><div class="errmsg" hidden>제목을 적어 주세요.</div></div>
    <div class="field" id="fBody"><label for="inBody"><span><i class="fno">04</i><b class="fen">내용</b></span> <span class="cnt" id="cBody">0/3000</span></label><textarea id="inBody" maxlength="3000" placeholder="미래의 나에게 남기고 싶은 이야기…"></textarea><div class="errmsg" hidden>내용을 적어 주세요.</div></div>
    <div class="field" id="fMood"><span class="flabel"><span><i class="fno">05</i><b class="fen">기분 (별점)</b></span></span><div class="rate" role="radiogroup" aria-label="오늘의 별점">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="rstar mstamp" role="radio" data-m="r${n}" data-n="${n}" aria-checked="${mood === 'r' + n}" aria-label="${n}점 · ${MOOD['r' + n].name}">★</button>`).join('')}<span class="rlabel" id="rLabel"></span></div><div class="errmsg" hidden>별점을 골라 주세요.</div></div>
    <div class="field" id="fPaint"><span class="flabel"><span><i class="fno">06</i><b class="fen">사진</b> <small class="cnt" id="phCnt"></small></span></span>
      <div class="phgrid" id="phGrid"></div>
      <span class="flabel" style="margin-top:14px"><span><i class="fno">07</i><b class="fen">지구본 색</b></span></span>
      <div class="lsws" id="pSw">${PAINTS.map((c, i) => `<button type="button" class="lsw" data-c="${c}" style="background:${c}" aria-label="색 ${i + 1}"></button>`).join('')}</div>
      <div class="coverbox"><div class="pprev" id="pPrev" aria-hidden="true"></div><div><b class="fen">지구본 표지</b><p class="lnote" id="cvNote"></p></div></div></div>
    ${editing ? '' : `<div class="field" id="fSeal"><span class="flabel"><span><i class="fno">08</i><b class="fen">봉인 (도착일)</b></span></span>
      <div class="lchips sealchips">${[['', '안 함'], ['1m', '1개월 뒤'], ['6m', '6개월 뒤'], ['1y', '1년 뒤'], ['pick', '날짜 고르기']].map(([v, n]) => `<button type="button" class="lchip" data-seal="${v}" aria-pressed="${v === ''}">${n}</button>`).join('')}</div>
      <input type="date" id="inSeal" hidden>
      <p class="lnote" id="sealNote"></p></div>`}`;
  ['globe', 'korea'].forEach(id => tipId === id && doneTip(id));
  if (!editing) {
    inlineTip('stamp', $('#pcBack'), 'Each stamp is that country’s national flower.\nEvery country has its own.');
    if (f.key === '410') inlineTip('dong', $('#plNote'), 'Search a dong like 목동 or 신촌\nto pick your exact neighborhood.');
    inlineTip('photo', $('#phGrid'), 'Add up to 8 photos.\nTap ★ to paint the globe with one.');
  }
  pfoot.hidden = false;
  pfoot.innerHTML = `<span class="cpm fpm" aria-hidden="true">${myPostman('happy')}</span><button class="btn ghost" id="cCancel">취소</button><button class="btn primary grow" id="cSend">${editing ? '저장하기' : '보내기'} <span class="arr">→</span></button>`;
  const inDate = $('#inDate'), inTitle = $('#inTitle'), inBody = $('#inBody');
  /* 장소: 누른 곳에서 가장 가까운 도시·동을 자동으로 고르고, 검색해서 바꿀 수 있어요 */
  const inPlace = $('#inPlace'), plSug = $('#plSug');
  const showPlace = () => {
    inPlace.value = place ? place.name : '';
    const same = place ? S.postcards.filter(q => q.countryKey === f.key && q.place && q.place.name === place.name && (q.place.sub || '') === (place.sub || '') && (!editing || q.id !== editing.id)).length : 0;
    $('#plCnt').textContent = place ? `${place.sub || ''}` : '';
    $('#plNote').textContent = place
      ? (same ? `${place.name}에 보내는 ${same + 1}번째 엽서예요.` : `${place.name}에 보내는 첫 엽서예요.`)
      : '도시를 검색해서 골라 주세요.';
    { const pen = $('#panelTitle .pen'); if (pen) pen.textContent = (place ? place.name : f.en).toUpperCase(); }
    $('#pcFrom').textContent = place ? `${place.name}${place.kind === 'dong' || f.key === '410' ? '' : ', ' + f.en}`.toUpperCase() : f.en.toUpperCase();
    if (!editing && place && place.lon != null) { S.temp = { lon: place.lon, lat: place.lat }; renderOverlay(); }
  };
  let sugItems = [], sugIdx = -1;
  const closeSug = () => { plSug.hidden = true; inPlace.setAttribute('aria-expanded', 'false'); sugIdx = -1; };
  const pick = it => {
    place = it.custom ? { kind: 'custom', name: it.name, sub: '', lon: (place && place.lon != null ? place.lon : loc.lon), lat: (place && place.lat != null ? place.lat : loc.lat) } : { kind: it.kind, name: it.name, sub: it.sub, lon: it.lon, lat: it.lat };
    closeSug(); showPlace(); Sound.play('click');
  };
  const drawSug = () => {
    const q = inPlace.value.trim();
    sugItems = searchPlaces(f.key, q);
    if (q && !sugItems.some(x => x.name === q || x.ko === q)) sugItems.push({ custom: true, name: q });
    plSug.innerHTML = sugItems.map((it, i) => `<li role="option" id="pls${i}" data-i="${i}" aria-selected="${i === sugIdx}">${it.custom ? `<b>+ "${esc(it.name)}"</b><small>직접 입력</small>` : `<b>${esc(it.name)}</b><small>${esc((it.ko ? it.ko + ' · ' : '') + (it.sub || ''))}</small>`}</li>`).join('');
    plSug.hidden = !sugItems.length; inPlace.setAttribute('aria-expanded', String(!plSug.hidden));
    plSug.querySelectorAll('li').forEach(li => li.onmousedown = e => { e.preventDefault(); pick(sugItems[+li.dataset.i]); });
  };
  inPlace.oninput = () => { sugIdx = -1; drawSug(); };
  inPlace.onfocus = () => { inPlace.select(); };
  inPlace.onkeydown = e => {
    if (plSug.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sugIdx = (sugIdx + (e.key === 'ArrowDown' ? 1 : -1) + sugItems.length) % sugItems.length; drawSug(); inPlace.setAttribute('aria-activedescendant', 'pls' + sugIdx); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(sugItems[Math.max(0, sugIdx)]); }
    else if (e.key === 'Escape') { e.stopPropagation(); closeSug(); }
  };
  inPlace.onblur = () => {
    setTimeout(closeSug, 120);
    const q = inPlace.value.trim();
    if (!q) { showPlace(); return; }   // 도시는 꼭 하나 골라야 해요: 비우면 고르던 도시로 돌아가요
    if (!place || q !== place.name) { const hit = searchPlaces(f.key, q).find(x => normName(x.name) === normName(q) || (x.ko && normName(x.ko) === normName(q))); pick(hit || { custom: true, name: q }); }
  };
  showPlace();
  /* 봉인: 도착일을 정하면 그날까지 열 수 없어요 */
  let sealAt = '';
  if (!editing) {
    const inSeal = $('#inSeal'), plus = (n, unit) => { const d = new Date(); if (unit === 'm') d.setMonth(d.getMonth() + n); else d.setFullYear(d.getFullYear() + n); return d.toISOString().slice(0, 10); };
    const tmr = new Date(Date.now() + 864e5).toISOString().slice(0, 10); inSeal.min = tmr;
    const showSeal = () => { $('#sealNote').textContent = sealAt ? `${fmtDate(sealAt)}에 도착해요.\n그때까지는 열 수 없어요.` : ''; };
    pbody.querySelectorAll('[data-seal]').forEach(b => b.onclick = () => {
      const v = b.dataset.seal; Sound.play('click');
      pbody.querySelectorAll('[data-seal]').forEach(x => x.setAttribute('aria-pressed', x === b));
      inSeal.hidden = v !== 'pick';
      sealAt = v === '1m' ? plus(1, 'm') : v === '6m' ? plus(6, 'm') : v === '1y' ? plus(1, 'y') : v === 'pick' ? (inSeal.value || '') : '';
      if (v === 'pick') { inSeal.value = inSeal.value || plus(1, 'm'); sealAt = inSeal.value; inSeal.focus(); }
      showSeal();
    });
    inSeal.onchange = () => { sealAt = inSeal.value && inSeal.value > todayStr() ? inSeal.value : ''; if (!sealAt) inSeal.value = ''; showSeal(); };
  }
  inTitle.value = p.title; inBody.value = p.body;
  const rateCur = editing ? editing.currency : f.cur;
  let rateFor = '', rateGot = null;
  const loadComposeRate = () => {   // 날짜를 고르는 순간 그날 환율을 불러와 엽서에 적어요
    const box = $('#pcRate'); if (!box) return;
    if (!rateCur || rateCur === 'KRW') { box.hidden = true; return; }
    const d = inDate.value || todayStr(), k = rateCur + '|' + d;
    if (k === rateFor) return;
    rateFor = k; rateGot = null; box.hidden = false;
    $('#pcRateV').innerHTML = '<span class="rload">불러오는 중…</span>';
    getRate(rateCur, d).then(g => {
      if (rateFor !== k || !$('#pcRateV')) return;
      if (g) { rateGot = { k, ...g }; $('#pcRateV').textContent = rateText(rateCur, g.rate); }
      else if (g === null) box.hidden = true;
      else {   // 연결 실패: 안내 + 다시 시도 (자동으로도 다시 시도해요)
        $('#pcRateV').innerHTML = '<span class="rfail">환율을 못 불러왔어요</span> <button type="button" class="rretry" id="rRetry">다시 시도</button>';
        $('#rRetry').onclick = () => { rateFor = ''; rateMemoFail.clear(); loadComposeRate(); };
        rateFor = ''; setTimeout(() => { if ($('#rRetry')) loadComposeRate(); }, 6000);
      }
    });
  };
  const upd = () => {
    $('#cTitle').textContent = `${inTitle.value.length}/40`; $('#cBody').textContent = `${inBody.value.length}/3000`;
    $('#dateWarn').hidden = !(inDate.value && inDate.value > todayStr());
    $('#pcDate').textContent = fmtDate(inDate.value || todayStr());
    loadComposeRate();
  };
  [inDate, inTitle, inBody].forEach(el => el.addEventListener('input', () => { el.closest('.field').classList.remove('err'); el.closest('.field').querySelector('.errmsg') && (el.closest('.field').querySelector('.errmsg').hidden = true); upd(); }));
  upd();
  const putStamp = (anim) => {          // 기분을 고르면 엽서 뒷면에 도장이 '쾅'
    const mk = $('#moodMark');
    mk.innerHTML = mood ? `<span class="${anim ? 'thud' : ''}">${starsHTML(MOOD[mood], 'sm')}</span>` : '';
    const n = mood ? MOOD[mood].n : 0;
    pbody.querySelectorAll('.rstar').forEach(b => { b.classList.toggle('on', +b.dataset.n <= n); b.setAttribute('aria-checked', +b.dataset.n === n); });
    $('#rLabel').innerHTML = mood ? `<b>${n}.0</b> ${MOOD[mood].name}` : '';
  };
  putStamp(false);
  const rate = pbody.querySelector('.rate');
  pbody.querySelectorAll('.rstar').forEach(b => {
    b.onmouseenter = () => pbody.querySelectorAll('.rstar').forEach(x => x.classList.toggle('hov', +x.dataset.n <= +b.dataset.n));
  });
  rate.onmouseleave = () => pbody.querySelectorAll('.rstar').forEach(x => x.classList.remove('hov'));
  rate.addEventListener('keydown', e => {      // 화살표 키로 별점 조절
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault(); const n = Math.min(5, Math.max(1, (mood ? MOOD[mood].n : 0) + (e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : -1)));
    pbody.querySelector(`.rstar[data-n="${n}"]`).click(); pbody.querySelector(`.rstar[data-n="${n}"]`).focus();
  });
  pbody.querySelectorAll('.rstar').forEach(b => b.onclick = () => {
    mood = b.dataset.m; Sound.play('stamp'); putStamp(true);
    $('#fMood').classList.remove('err'); $('#fMood .errmsg').hidden = true;
  });
  // 사진 여러 장 + 대표 고르기: 사진의 ★을 누르면 그 사진이, 색을 누르면 색이 지구본 대표가 돼요
  const showPaint = () => {
    if (cover.type === 'photo' && !photos[cover.i]) cover = { type: 'color' };
    $('#phCnt').textContent = `${photos.length}/${MAX_PHOTOS}`;
    const g = $('#phGrid');
    g.innerHTML = thumbs.map((src, i) => `<div class="phitem ${cover.type === 'photo' && cover.i === i ? 'on' : ''}"><img src="${src}" alt="사진 ${i + 1}"><button type="button" class="phstar" data-i="${i}" aria-label="사진 ${i + 1}을 지구본 대표로" aria-pressed="${cover.type === 'photo' && cover.i === i}">★</button><button type="button" class="phdel" data-i="${i}" aria-label="사진 ${i + 1} 빼기">×</button></div>`).join('')
      + (photos.length < MAX_PHOTOS ? `<label class="phadd"><input type="file" id="inPhoto" accept="image/*" multiple><span>+</span><small>사진 추가</small></label>` : '');
    g.querySelectorAll('.phstar').forEach(b => b.onclick = () => { cover = { type: 'photo', i: +b.dataset.i }; Sound.play('click'); showPaint(); });
    g.querySelectorAll('.phdel').forEach(b => b.onclick = () => {
      const i = +b.dataset.i; photos.splice(i, 1); thumbs.splice(i, 1);
      if (cover.type === 'photo') { if (cover.i === i) cover = photos.length ? { type: 'photo', i: 0 } : { type: 'color' }; else if (cover.i > i) cover.i--; }
      showPaint();
    });
    const inp = $('#inPhoto'); if (inp) inp.onchange = addFiles;
    pbody.querySelectorAll('#pSw .lsw').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === color));
    const ff = mainland(f), pp = d3.geoPath(d3.geoMercator().fitExtent([[6, 6], [70, 54]], ff)), dd = pp(ff);
    const src = cover.type === 'photo' ? photos[cover.i] : '';
    $('#pPrev').innerHTML = `<svg viewBox="0 0 76 60"><defs><pattern id="pvImg" patternUnits="userSpaceOnUse" width="76" height="60"><image href="${src}" width="76" height="60" preserveAspectRatio="xMidYMid slice"/></pattern></defs><rect width="76" height="60" rx="6" fill="#dcebf5"/><path d="${dd}" fill="${cover.type === 'photo' ? 'url(#pvImg)' : color}" stroke="#1d1d1f" stroke-width="1"/></svg>`;
    const tgt = f.ko;
    $('#cvNote').textContent = cover.type === 'photo' ? `★ ${cover.i + 1}번째 사진이 지구본의 ${tgt}를 채워요.` : `지구본의 ${tgt}가 이 색으로 칠해져요.\n사진의 ★를 누르면 사진으로 바꿀 수 있어요.`;
  };
  async function addFiles(e) {
    const files = [...(e.target.files || [])]; e.target.value = '';
    if (!files.length) return;
    let bad = 0, over = 0, first = photos.length === 0;
    for (const file of files) {
      if (photos.length >= MAX_PHOTOS) { over++; continue; }
      if (!/^image\//.test(file.type)) { bad++; continue; }
      try { const [full, small] = await Promise.all([shrinkImage(file, 1000, 0.75), shrinkImage(file, 360, 0.72)]); photos.push(full); thumbs.push(small); } catch (err) { bad++; }
    }
    if (first && photos.length) cover = { type: 'photo', i: 0 };   // 첫 사진을 넣으면 자동으로 대표
    if (bad) toast(files.length === 1 ? '사진 파일만 올릴 수 있어요' : `읽을 수 없는 파일 ${bad}개는 건너뛰었어요`);
    if (over) toast(`엽서 한 장에 사진은 ${MAX_PHOTOS}장까지예요`);
    showPaint();
  }
  showPaint();
  pbody.querySelectorAll('#pSw .lsw').forEach(b => b.onclick = () => { color = b.dataset.c; cover = { type: 'color' }; Sound.play('click'); showPaint(); });
  $('#cCancel').onclick = closePanel;
  $('#cSend').onclick = async () => {
    const t = inTitle.value.trim(), body = inBody.value.trim(), date = inDate.value;
    const look = { photos: photos.slice(), thumbs: thumbs.slice(), color, cover: { ...cover }, photo: undefined, paint: undefined };
    let bad = null;
    const mark = (id, cond) => { const fld = $(id); fld.classList.toggle('err', cond); const em = fld.querySelector('.errmsg'); if (em) em.hidden = !cond; if (cond && !bad) bad = fld; };
    mark('#fPlace', !place); mark('#fTitle', !t); mark('#fBody', !body); mark('#fMood', !mood);
    if (!date) { mark('#fDate', true); }
    if (bad) { bad.scrollIntoView({ block: 'center', behavior: 'smooth' }); toast('빈칸을 채워 주세요'); return; }
    if (editing) {
      const dateChanged = editing.date !== date;
      Object.assign(editing, { date, title: t, body, mood, place, ...look, updatedAt: Date.now() });
      if (place && place.lon != null && place.kind !== 'custom') { editing.lon = place.lon; editing.lat = place.lat; }
      delete editing.photo; delete editing.paint;
      if (dateChanged && editing.currency && editing.currency !== 'KRW') { editing.rateStatus = 'pending'; editing.rate = null; editing.rateDate = null; }
      if (rateGot && rateGot.k === editing.currency + '|' + date) { editing.rate = rateGot.rate; editing.rateDate = rateGot.date; editing.rateStatus = 'saved'; }
      if (!(await safePut('postcards', editing))) return;
      toast('엽서를 고쳤어요'); render(); openView(editing.id);
      if (editing.rateStatus === 'pending') fetchRate(editing);
      return;
    }
    const pc = {
      id: uid(), date, title: t, body, mood, place, lon: place && place.lon != null ? place.lon : loc.lon, lat: place && place.lat != null ? place.lat : loc.lat, countryKey: f.key, countryName: f.ko,
      currency: f.cur || '', rate: null, rateDate: null,
      rateStatus: f.cur === 'KRW' ? 'none' : (f.cur ? 'pending' : 'unavailable'),
      ...look, createdAt: Date.now(), updatedAt: Date.now(),
    };
    if (rateGot && rateGot.k === pc.currency + '|' + date) { pc.rate = rateGot.rate; pc.rateDate = rateGot.date; pc.rateStatus = 'saved'; }
    if (!editing && sealAt) { pc.openAt = sealAt; pc.opened = false; }
    delete pc.photo; delete pc.paint;
    const isNewCountry = !S.postcards.some(q => q.countryKey === f.key);
    if (!(await safePut('postcards', pc))) return;
    S.postcards.push(pc);
    const gain = awardPaper(pc), gainTxt = gain ? ` · ✉+${gain}` : '';
    closePanel();
    await deliverAnimation(pc);
    const isNewPlace = place && S.postcards.filter(q => placeKeyOf(q) === placeKeyOf(pc)).length === 1;
    if (pc.openAt) toast(`${fmtDate(pc.openAt)}까지 봉인했어요${gainTxt}`, 'stamp');
    else if (isNewCountry) { Sound.play('stamp'); toast(`새 우표! ${f.ko} · ${stampInfo(f.key).name}${gainTxt}`, 'stamp'); }
    else toast((place ? (isNewPlace ? `${place.name}에 새 우체통이 생겼어요` : `${place.name}에 ${S.postcards.filter(q => placeKeyOf(q) === placeKeyOf(pc)).length}번째 엽서 도착`) : '배달 완료!') + gainTxt);
    updateSpeech();
    if (pc.rateStatus === 'pending') fetchRate(pc);
  };
  setTimeout(() => inTitle.focus(), 260);
}
function shrinkImage(file, max, q) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('decode')); };
    img.src = url;
  });
}

/* 배달 연출: 배달부가 지구본 위 그 나라로 날아가 우체통 옆에 착지 → 엽서를 넣고 → 돌아옴 */
async function deliverAnimation(pc) {
  await rotateTo(pc.lon, pc.lat, 700);
  render();
  const pin = overlay.querySelector(`.pin[data-id="${pc.id}"]`);
  Sound.play('send');
  if (reduceMotion || !pin) { if (pin) pin.classList.add('bump'); return; }
  const home = $('#postman').getBoundingClientRect(), pr = pin.getBoundingClientRect();
  const W = 70, H = 93;                                       // 날아가는 배달부 크기 (발끝 = 높이의 93%)
  const fly = document.createElement('div');
  fly.className = 'fly air';
  fly.innerHTML = postmanSVG(S.settings.currentOutfit, { expr: 'happy' }) + '<span class="env"></span><span class="fsay">배달 완료!</span>';
  document.body.appendChild(fly);
  const x0 = home.left + (home.width - W) / 2, y0 = home.bottom - H;
  const x1 = pr.left - W + 12, y1 = pr.bottom - H * .88;       // 우체통 왼쪽에 서서 우체통을 바라봄
  const mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 140;
  const T = (x, y, r = 0, sx = 1, sy = 1) => `translate(${x}px,${y}px) rotate(${r}deg) scale(${sx},${sy})`;
  $('#postman').style.visibility = 'hidden'; document.body.classList.add('delivering');
  const go = fly.animate([
    { transform: T(x0, y0, 0, .95, 1.05) },
    { transform: T(x0 + (mx - x0) * .3, y0 - 60, -14), offset: .25 },
    { transform: T(mx, my, -8), offset: .55 },
    { transform: T(x1, y1 - 18, 4), offset: .88 },
    { transform: T(x1, y1, 0) },
  ], { duration: 1150, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'forwards' });
  await go.finished.catch(() => {});
  // 착지: 살짝 눌렸다가 펴지고, 발밑 그림자가 생김
  fly.classList.remove('air');
  await fly.animate([
    { transform: T(x1, y1, 0, 1.08, .9) }, { transform: T(x1, y1, 0, .97, 1.04) }, { transform: T(x1, y1) },
  ], { duration: 260, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {});
  // 엽서를 우체통에 쏙
  const env = fly.querySelector('.env');
  const er = env.getBoundingClientRect();
  const dx = pr.left + pr.width / 2 - (er.left + er.width / 2), dy = pr.top + 10 - (er.top + er.height / 2);
  await env.animate([
    { transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1 },
    { transform: `translate(${dx * .6}px,${dy - 14}px) rotate(-15deg) scale(.8)`, opacity: 1, offset: .6 },
    { transform: `translate(${dx}px,${dy}px) rotate(-25deg) scale(.3)`, opacity: 0 },
  ], { duration: 450, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {});
  Sound.play('stamp');
  const p2 = overlay.querySelector(`.pin[data-id="${pc.id}"]`);
  if (p2) p2.classList.add('bump');
  fly.classList.add('say');
  await new Promise(r => setTimeout(r, 900));
  fly.classList.remove('say'); fly.classList.add('air');
  const h2 = $('#postman').getBoundingClientRect();
  const x2 = h2.left + (h2.width - W) / 2, y2 = h2.bottom - H;
  await fly.animate([
    { transform: T(x1, y1) },
    { transform: T(x1, y1 - 40, 10), offset: .2 },
    { transform: T((x1 + x2) / 2, Math.min(y1, y2) - 120, 6), offset: .55 },
    { transform: T(x2, y2) },
  ], { duration: 900, easing: 'ease-in-out', fill: 'forwards' }).finished.catch(() => {});
  fly.remove(); $('#postman').style.visibility = ''; document.body.classList.remove('delivering');
  setExpr('proud', 3000);
  if (!pc.sample) { if (!tipSeen('paper')) { $('#speech').hidden = true; } queueTips(['paper', 'album']); }
}

/* ---------- 10. 환율 기록 ---------- */
/* 그날 환율 가져오기
   1) Frankfurter v2 (여러 중앙은행 자료, 통화 200여 종)  2) 안 되면 v1 (유럽중앙은행 자료, 통화 30여 종)
   주말·공휴일처럼 그날 값이 없으면 v2는 그 앞 7일 중 가장 가까운 날, v1은 직전 영업일 값을 써요. */
const RATE_V2 = 'https://api.frankfurter.dev/v2/rates';
function addDays(d, n) { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
async function rateV2(cur, date) {
  const pick = arr => Array.isArray(arr) ? arr.filter(r => r && r.quote === 'KRW' && r.rate > 0).sort((a, b) => a.date < b.date ? 1 : -1)[0] : null;
  const q = `base=${encodeURIComponent(cur)}&quotes=KRW`;
  let res = await fetch(`${RATE_V2}?date=${date}&${q}`, { cache: 'no-store' });
  if (res.ok) { const r = pick(await res.json()); if (r) return { rate: r.rate, date: r.date }; }
  else if (res.status >= 500) throw new Error('server');
  res = await fetch(`${RATE_V2}?from=${addDays(date, -7)}&to=${date}&${q}`, { cache: 'no-store' });
  if (res.ok) { const r = pick(await res.json()); if (r) return { rate: r.rate, date: r.date }; }
  else if (res.status >= 500) throw new Error('server');
  return null;                                           // v2에 이 통화 자료가 없음
}
/* 공유 링크(claude.ai)에서는 fetch가 막혀 있어요. 대신 허용된 jsDelivr 스크립트로 불러와요:
   fawazahmed0/exchange-api (npm @fawazahmed0/currency-api), 날짜별 버전을 ES 모듈(+esm)로 import */
const ESM_RATE = (d, c) => `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${d}/v1/currencies/${c}.min.json/+esm`;
const withTimeout = (pr, ms) => Promise.race([pr, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
async function rateEsm(cur, date) {
  const c = cur.toLowerCase(), today = todayStr();
  const tries = date >= today ? ['latest'] : [date, addDays(date, -1), addDays(date, -2), addDays(date, -3), 'latest'];
  let reached = false;
  for (const d of tries) {
    try {
      const m = await withTimeout(import(ESM_RATE(d, c)), 9000);
      reached = true;
      const j = m && (m.default || m), v = j && j[c] && j[c].krw;
      if (v > 0) return { rate: v, date: j.date || (d === 'latest' ? today : d) };
    } catch (e) { /* 그 날짜 버전이 없거나 연결 실패: 다음 시도 */ }
  }
  if (!reached) throw new Error('net');
  return null;
}
const rateMemo = new Map(), rateMemoFail = new Set();
async function getRate(cur, date) {   // 쓰는 중에도, 저장할 때도 같은 값을 써요
  const k = cur + '|' + date;
  if (rateMemo.has(k)) return rateMemo.get(k);
  let got = null, failed = 0;
  for (const src of [rateV2, rateV1, rateEsm]) {
    try { got = await src(cur, date); if (got) break; }
    catch (e) { failed++; }
  }
  if (got) rateMemo.set(k, got);
  return got || (failed === 3 ? undefined : null);   // undefined: 연결 실패, null: 없는 통화
}
async function rateV1(cur, date) {
  const res = await fetch(`${RATE_API}${date}?base=${encodeURIComponent(cur)}&symbols=KRW`, { cache: 'no-store' });
  if (res.ok) { const j = await res.json(); const v = j && j.rates && j.rates.KRW; return v ? { rate: v, date: j.date } : null; }
  if (res.status >= 500) throw new Error('server');
  return null;
}
async function fetchRate(pc) {
  if (pc.rateStatus !== 'pending' || !pc.currency) return;
  if (navigator.onLine === false) return;
  const got = await getRate(pc.currency, pc.date);
  if (got) { pc.rate = got.rate; pc.rateDate = got.date; pc.rateStatus = 'saved'; }
  else if (got === undefined) {                          // 연결 실패: 대기 상태 유지하고, 보고 있는 엽서엔 다시 시도 버튼
    const v = S.panel === 'view' && currentViewId === pc.id && $('#rView');
    if (v) { v.innerHTML = '<span class="rfail">환율을 못 불러왔어요</span> <button type="button" class="rretry" id="rRetry">다시 시도</button>'; $('#rRetry').onclick = () => { v.innerHTML = '<span class="rload">불러오는 중…</span>'; fetchRate(pc); }; }
    return;
  }
  else pc.rateStatus = 'unavailable';                    // 제공되지 않는 통화
  await safePut('postcards', pc);
  if (S.panel === 'view' && currentViewId === pc.id) openView(pc.id);
}
async function retryPendingRates() {
  for (const p of S.postcards.filter(q => q.rateStatus === 'pending')) await fetchRate(p);
}
window.addEventListener('online', retryPendingRates);
const RATE_UNIT = { JPY: 100, VND: 1000, IDR: 1000, KHR: 1000, LAK: 1000, MNT: 1000, UZS: 1000, IRR: 1000, PYG: 1000, COP: 100, HUF: 100, CLP: 100, ISK: 100, KZT: 100, LKR: 100, PKR: 100, INR: 10, PHP: 10, THB: 10, TWD: 10, RUB: 10 };
function curSym(cur) { try { const part = new Intl.NumberFormat('en', { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol' }).formatToParts(1).find(x => x.type === 'currency'); if (part && part.value) return part.value; } catch (e) {} return cur; }
const rateUnit = p => p.rate ? (p.rate < 1 ? 1000 : p.rate < 30 ? 100 : 1) : (RATE_UNIT[p.currency] || 1);
/* 엽서 FROM 바로 아래, 같은 글씨로: RATE. 100¥ = 912₩ (못 받아 왔으면 직접 적을 수 있어요) */
function rateText(cur, rate) {
  const u = rate < 1 ? 1000 : rate < 30 ? 100 : 1;
  return `${u.toLocaleString('en')}${curSym(cur)} = ${Math.round(rate * u).toLocaleString('en')}₩`;
}
function rateLine(p) {   // FROM 바로 아래, 같은 글씨로
  if (!p.currency || p.currency === 'KRW' || p.rateStatus === 'none' || p.rateStatus === 'unavailable') return '';
  return `<div class="pcline rline"><i>RATE.</i> <span id="rView">${p.rateStatus === 'saved' && p.rate ? esc(rateText(p.currency, p.rate)) : '<span class="rload">불러오는 중…</span>'}</span></div>`;
}
function rateMini(p) {   // 그날 환율을 작게: 1$ = 1,380₩
  if (!p || p.rateStatus !== 'saved' || !p.rate || !p.currency) return '';
  const unit = p.rate < 1 ? 1000 : p.rate < 30 ? 100 : 1;
  let sym = p.currency;
  try { const part = new Intl.NumberFormat('en', { style: 'currency', currency: p.currency, currencyDisplay: 'narrowSymbol' }).formatToParts(1).find(x => x.type === 'currency'); if (part && part.value) sym = part.value; } catch (e) {}
  return `<span class="rpill mono" title="${esc(p.currency)} → KRW">${unit.toLocaleString('en')}${esc(sym)} = ${Math.round(p.rate * unit).toLocaleString('en')}₩</span>`;
}
function rateHTML(p) {
  if (p.rateStatus === 'none') return '';
  if (p.rateStatus === 'saved' && p.rate) {
    const unit = p.rate < 1 ? 1000 : p.rate < 30 ? 100 : 1;
    const krw = Math.round(p.rate * unit).toLocaleString('ko-KR');
    let cname = ''; try { cname = curNames ? curNames.of(p.currency) : ''; } catch (e) {}
    const note = p.rateDate && p.rateDate !== p.date ? `as of ${fmtMD(p.rateDate)}` : `as of ${fmtMD(p.date)}`;
    return `<div class="ratetag" title="${esc(cname)}">RATE THAT DAY<br><b>${unit.toLocaleString('ko-KR')} ${esc(p.currency)} = ₩${krw}</b><br>${esc(note)}</div>`;
  }
  if (p.rateStatus === 'pending') return `<div class="ratetag muted">RATE PENDING<br>fills in when online</div>`;
  return `<div class="ratetag muted">NO RATE<br>for this currency</div>`;
}

/* ---------- 11. 엽서 보기 ---------- */
let currentViewId = null;
function openSealed(p) {
  const arrived = isArrived(p), fv = featByKey[p.countryKey] || {};
  currentViewId = p.id;
  openPanel('view', '', arrived ? 'ARRIVED!' : 'SEALED');
  pbody.innerHTML = `
    <div class="sealcard${arrived ? ' arrived' : ''}" id="sealCard">
      <div class="env" aria-hidden="true"><div class="flap"></div><div class="wax">W</div></div>
      <span class="mono">${arrived ? 'A POSTCARD FROM THE PAST' : 'SEALED POSTCARD'}</span>
      <h3>${esc(placeLabel(p))}${fv.en && p.place ? `<small>${esc(fv.en)}</small>` : ''}</h3>
      <p>${esc(fmtDate(p.createdAt ? new Date(p.createdAt).toISOString().slice(0, 10) : p.date))}.<br>${arrived ? '오늘 도착했어요.' : `${esc(fmtDate(p.openAt))}에 열려요.`}</p>
      ${arrived ? '' : `<div class="dday mono">D-${dDay(p.openAt)}</div>`}
    </div>
    ${arrived ? '<button class="btn primary sealopen" id="sealOpen">열어 보기 <span class="arr">→</span></button>' : ''}
    <div class="vtools"><button class="btn" id="vGo">지구본에서 보기</button><button class="btn danger" id="vDel">지우기</button></div>`;
  pfoot.hidden = true;
  $('#vGo').onclick = () => { const ll = placeLL(p); zoomTo(ll[0], ll[1], Math.max(S.zoom, 4)); };
  $('#vDel').onclick = async () => {
    const ok = await modal('봉인된 엽서를 지울까요?\n되돌릴 수 없어요.', [{ label: '취소', value: false, cls: 'ghost' }, { label: '지우기', value: true, cls: 'dark' }]);
    if (!ok) return;
    try { await DB.del('postcards', p.id); } catch (e) { toast('지우지 못했어요'); return; }
    S.postcards = S.postcards.filter(q => q.id !== p.id); closePanel(); render(); renderOverlay(); Sound.play('delete'); toast('엽서를 지웠어요');
  };
  if (arrived) $('#sealOpen').onclick = () => openArrived(p);
}
async function openArrived(p) {
  const card = $('#sealCard'); if (card) card.classList.add('opening');
  Sound.play('stamp');
  await new Promise(r => setTimeout(r, reduceMotion ? 0 : 750));
  p.opened = true; p.updatedAt = Date.now();
  await safePut('postcards', p);
  render(); renderOverlay(); setExpr('proud', 3000); noticeOff = false; updateSpeech();
  openView(p.id);
}
function openView(id) {
  const p = S.postcards.find(q => q.id === id);
  if (!p) return;
  currentViewId = id;
  S.temp = null; renderOverlay();
  const fv = featByKey[p.countryKey] || {};
  openPanel('view', p.place ? `${p.place.name}${p.place.sub ? ' · ' + p.place.sub : ''}에서 온 엽서` : `${p.countryName}에서 온 엽서`,
    `${p.place ? p.place.name : fv.en || ''}`.toUpperCase());
  if (isLocked(p)) { openSealed(p); return; }
  const m = MOOD[p.mood] || MOODS[0];
  const pk = placeKeyOf(p);
  const visits = S.postcards.filter(q => placeKeyOf(q) === pk).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);   // 오래된 순 = 방문 순서
  const sibs = S.postcards.filter(q => q.countryKey === p.countryKey && placeKeyOf(q) !== pk).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  pbody.innerHTML = `
    ${photosOf(p).length ? `<div class="card"><div class="front" id="vFront">${photosOf(p).length > 1 ? `<button class="vnav prev" id="vPrev" aria-label="이전 사진">‹</button><button class="vnav next" id="vNext" aria-label="다음 사진">›</button><span class="vdots" id="vDots"></span>` : ''}</div></div>` : ''}
    ${photosOf(p).length > 1 ? `<div class="vthumbs" id="vThumbs">${photosOf(p).map((src, i) => `<button data-i="${i}" aria-label="사진 ${i + 1}"><img src="${src}" alt=""></button>`).join('')}</div>` : ''}
    <div class="pcback vcard"><div class="pcl"><span class="mono">POST CARD</span><div class="pcline"><i>FROM.</i> ${flagImg(p.countryKey)}${esc((p.place ? `${p.place.name}${p.place.kind === 'dong' || p.countryKey === '410' ? '' : ', ' + (fv.en || p.countryName)}` : (fv.en || p.countryName)).toUpperCase())} <span class="nw">· ${esc(fmtDate(p.date))}</span></div>${rateLine(p)}${p.place ? '' : `<div class="pcline vmeta"><span class="sstar">${m.e}</span></div>`}</div>
      <div class="pcr"><div class="slot filled"><span class="pwrap stuck">${stampSVG(p.countryKey)}</span></div></div>
      <div class="vletter"><h3 class="vtitle" id="vTtl"></h3><p id="vMsg"></p></div></div>
    <div class="vtools"><button class="btn" id="vEdit">고치기</button><button class="btn" id="vCopy">복사</button><button class="btn" id="vGo">지구본에서 보기</button><button class="btn danger" id="vDel">지우기</button></div>
    ${p.place ? `<div class="timeline"><h3 class="mono">${esc(p.place.name)} · ${visits.length}번 다녀감</h3>
      <ol>${visits.slice().reverse().map(s => `<li><button data-id="${s.id}" aria-current="${s.id === p.id}"><span class="tno">#${visits.indexOf(s) + 1}</span><span class="grow"></span><span class="sstar">${(MOOD[s.mood] || MOODS[0]).e}</span><span class="d">${fmtDate(s.date)}</span></button></li>`).join('')}</ol>
      <button class="btn primary" id="vAgain">여기에 또 쓰기 <span class="arr">→</span></button></div>` : ''}
    ${sibs.length ? `<div class="sib"><h3>${esc(fv.ko || '')}의 다른 도시 · ${sibs.length}</h3><ul>${sibs.map(s => `<li><button data-id="${s.id}"><span class="sstar">${(MOOD[s.mood] || MOODS[0]).e}</span><span class="grow"></span><span class="d">${fmtDate(s.date)}</span></button></li>`).join('')}</ul></div>` : ''}`;
  const vph = photosOf(p);
  let vi = Math.max(0, postCover(p).type === 'photo' ? postCover(p).i : 0);
  const showVi = () => {
    $('#vFront').style.backgroundImage = `url("${vph[vi]}")`;
    const dots = $('#vDots'); if (dots) dots.innerHTML = vph.map((_, i) => `<i class="${i === vi ? 'on' : ''}"></i>`).join('');
    pbody.querySelectorAll('#vThumbs button').forEach((b, i) => b.setAttribute('aria-current', i === vi));
  };
  if (vph.length) {
    showVi();
    if (vph.length > 1) {
      $('#vPrev').onclick = () => { vi = (vi + vph.length - 1) % vph.length; showVi(); };
      $('#vNext').onclick = () => { vi = (vi + 1) % vph.length; showVi(); };
      pbody.querySelectorAll('#vThumbs button').forEach(b => b.onclick = () => { vi = +b.dataset.i; showVi(); });
      let sx = null;   // 손가락으로 넘기기
      $('#vFront').addEventListener('pointerdown', e => { sx = e.clientX; });
      $('#vFront').addEventListener('pointerup', e => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 40) { vi = (vi + (dx < 0 ? 1 : vph.length - 1)) % vph.length; showVi(); } });
    }
  }
  renderCoverPicker(p);
  if (p.rateStatus === 'pending') fetchRate(p);
  $('#vTtl').textContent = p.title;
  $('#vMsg').textContent = p.body;
  pbody.querySelectorAll('.sib button').forEach((b, i) => { b.querySelector('.grow').textContent = `${placeLabel(sibs[i])} · ${isLocked(sibs[i]) ? '🔒 봉인된 엽서' : sibs[i].title}`; b.onclick = () => openView(b.dataset.id); });
  pbody.querySelectorAll('.timeline li button').forEach(b => { const q = S.postcards.find(x => x.id === b.dataset.id); b.querySelector('.grow').textContent = isLocked(q) ? '🔒 봉인된 엽서' : q.title; b.onclick = () => openView(b.dataset.id); });
  if ($('#vAgain')) $('#vAgain').onclick = () => openCompose({ lon: p.place.lon != null ? p.place.lon : p.lon, lat: p.place.lat != null ? p.place.lat : p.lat, countryKey: p.countryKey, place: p.place });
  $('#vEdit').onclick = () => openCompose({ lon: p.lon, lat: p.lat, countryKey: p.countryKey }, p);
  $('#vCopy').onclick = () => copyText(`[${p.place ? p.place.name + ', ' : ''}${p.countryName} · ${fmtDate(p.date)} · ${m.stars}]\n${p.title}\n\n${p.body}`);
  $('#vGo').onclick = () => { const ll = placeLL(p); if (p.countryKey === '410' && S.zoom < KR_DONG_Z) zoomTo(ll[0], ll[1], 90); else rotateTo(ll[0], ll[1]); if (window.innerWidth < 720) closePanel(); };
  $('#vDel').onclick = async () => {
    const ok = await modal(`"${p.title}" 엽서를 지울까요?\n되돌릴 수 없어요.`, [{ label: '취소', value: false, cls: 'ghost' }, { label: '지우기', value: true, cls: 'dark' }]);
    if (!ok) return;
    try { await DB.del('postcards', p.id); } catch (e) { toast('지우지 못했어요'); return; }
    S.postcards = S.postcards.filter(q => q.id !== p.id);
    Sound.play('delete'); toast('엽서를 지웠어요');
    closePanel(); render(); updateSpeech();
  };
}
/* 엽서 보기 아래: 이 나라의 지구본 대표를 나라 전체 사진·색 중에서 고르기 */
function renderCoverPicker(p) {
  const key = p.countryKey, f = featByKey[key];
  const list = S.postcards.filter(q => q.countryKey === key).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const latest = list[0], cur = countryCover(key, latest);
  const all = []; list.forEach(q => thumbsOf(q).forEach((src, i) => all.push({ pc: q.id, i, src, date: q.date })));
  const box = document.createElement('div'); box.className = 'cvpick';
  box.innerHTML = `<h3 class="mono">지구본 표지 · ${esc(f.ko || '')}</h3>
    <div class="cvrow"><button class="lchip cvauto" aria-pressed="${!cur.pinned}">자동 (최신 엽서)</button></div>
    ${all.length ? `<div class="cvphotos">${all.slice(0, 40).map(x => `<button class="cvph" data-pc="${x.pc}" data-i="${x.i}" aria-label="${esc(fmtDate(x.date))} 사진을 대표로" aria-pressed="${cur.pinned && cur.type === 'photo' && cur.pc === x.pc && cur.i === x.i}"><img src="${x.src}" alt=""></button>`).join('')}</div>` : ''}
    <div class="lsws cvcolors">${PAINTS.map(c => `<button class="lsw" data-c="${c}" style="background:${c}" aria-label="색으로 칠하기" aria-pressed="${cur.pinned && cur.type === 'color' && cur.color === c}"></button>`).join('')}</div>`;
  const set = v => {
    S.settings.covers = { ...(S.settings.covers || {}) };
    if (v) S.settings.covers[key] = v; else delete S.settings.covers[key];
    saveSettings(); Sound.play('click'); render(); renderCoverPicker(p);
    toast(v ? `${f.ko} 표지를 바꿨어요` : `${f.ko}는 최신 엽서를 따라가요`);
  };
  box.querySelector('.cvauto').onclick = () => set(null);
  box.querySelectorAll('.cvph').forEach(b => b.onclick = () => set({ type: 'photo', pc: b.dataset.pc, i: +b.dataset.i }));
  box.querySelectorAll('.cvcolors .lsw').forEach(b => b.onclick = () => set({ type: 'color', color: b.dataset.c }));
  const old = pbody.querySelector('.cvpick'); if (old) old.replaceWith(box);
  else pbody.appendChild(box);   // 방문 기록 아래에
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('복사했어요'); }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('복사했어요'); } catch (er) { toast('복사하지 못했어요'); }
    ta.remove();
  }
}

/* ---------- 12. 여행 사진첩 ---------- */
/* 나라마다 한 장씩 넘겨 보는 사진첩. 엽서들이 다녀간 순서대로 점선(wander line)으로 이어져요 */
let albumAnim = 0;
const albumState = { sel: null };
function closeAlbum() {
  S.album = false;
  setTimeout(() => $('#btnAlbum').focus(), 0);
  $('#albumView').hidden = true; $('#btnAlbum').setAttribute('aria-pressed', 'false');
  document.removeEventListener('keydown', albumKey);
}
let albumTurn = null;
function albumKey(e) {
  if (e.key === 'Escape') closeAlbum();
  else if (albumTurn && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) albumTurn(e.key === 'ArrowLeft' ? -1 : 1);
}
function openAlbum() {
  if (S.panel) closePanel();
  S.album = true;
  const av = $('#albumView'), first = av.hidden; av.hidden = false; $('#btnAlbum').setAttribute('aria-pressed', 'true');
  document.removeEventListener('keydown', albumKey); document.addEventListener('keydown', albumKey);
  const byC = new Map();
  S.postcards.slice().sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
    .forEach(p => { if (!byC.has(p.countryKey)) byC.set(p.countryKey, []); byC.get(p.countryKey).push(p); });
  const keys = [...byC.keys()];
  const nPhotos = S.postcards.reduce((n, p) => n + photosOf(p).length, 0);
  const nPlaces = new Set(S.postcards.filter(p => p.place).map(placeKeyOf)).size;
  av.innerHTML = `
    <header class="tahead">
      <div class="atitle"><span class="mono">[ MY TRAVEL ALBUM ]</span><h2>TRAVEL<br>ALBUM</h2><span class="cpm apm" aria-hidden="true">${myPostman('proud')}</span></div>
      <dl class="tstats"><div><dt>나라</dt><dd>${byC.size}</dd></div><div><dt>도시</dt><dd>${nPlaces}</dd></div><div><dt>엽서</dt><dd>${S.postcards.length}</dd></div><div><dt>사진</dt><dd>${nPhotos}</dd></div></dl>
      <button class="ax" id="albumClose" aria-label="사진첩 닫기">×</button>
    </header>
    <nav class="ttabs" id="aTabs" aria-label="나라 목록">${keys.map((k, i) => { const f = featByKey[k]; return `<button type="button" data-k="${k}" aria-label="${esc(f.ko)}, 엽서 ${byC.get(k).length}장"><span class="tst">${stampSVG(k)}</span><b>${esc(f.ko)}</b><small class="mono">${String(i + 1).padStart(2, '0')}</small></button>`; }).join('')}</nav>
    <section class="tbook" id="aBook"></section>`;
  $('#albumClose').onclick = () => { Sound.play('click'); closeAlbum(); };
  if (first) setTimeout(() => $('#albumClose').focus(), 0);
  const book = $('#aBook');
  if (!keys.length) {
    albumTurn = null;
    book.innerHTML = `<article class="tpage tempty"><span class="mono">PAGE 00</span><h3>EMPTY</h3><p>아직 사진첩이 비어 있어요.<br>여행지에서 엽서를 보내면 사진과 함께 이곳에 한 장씩 붙어요.</p><button class="btn primary" id="aWrite">첫 엽서 쓰러 가기 <span class="arr">→</span></button></article>`;
    $('#aWrite').onclick = closeAlbum; return;
  }
  const show = (k, dir) => {
    albumState.sel = k;
    const i = keys.indexOf(k), f = featByKey[k], list = byC.get(k), I = stampInfo(k);
    const cities = new Set(list.filter(p => p.place).map(p => p.place.name));
    const ents = list.map((p, n) => {
      const side = n % 2 ? 'r' : 'l', m = MOOD[p.mood] || MOODS[0];
      const where = p.place ? p.place.name : (f.en || f.ko);
      if (isLocked(p)) return `<li class="tent ${side} sealed"><div class="tpics"><span class="tenv" aria-hidden="true"><i></i></span></div><div class="tcap"><span class="mono">${esc(where)} · ${esc(fmtDate(p.date))}</span><h4>봉인된 엽서</h4><p>${esc(fmtDate(p.openAt))}에 열려요.</p></div></li>`;
      const ph = thumbsOf(p).slice(0, 3);
      const pics = ph.length ? ph.map((src, q) => `<span class="tpol" style="--r:${[-4, 3, -1][q]}deg;--x:${q * 18}px;--y:${q * 6}px"><img src="${src}" alt=""></span>`).join('')
        : `<span class="tpol nophoto" style="--r:-2deg"><span class="tmini" style="--c:${p.color || '#f2b8d8'}">${stampSVG(k)}</span></span>`;
      const rate = p.currency && p.currency !== 'KRW' && p.rateStatus === 'saved' && p.rate ? `<span class="trate mono">RATE. ${esc(rateText(p.currency, p.rate))}</span>` : '';
      return `<li class="tent ${side}"><div class="tpics">${pics}</div><div class="tcap"><span class="mono">${esc(where)} · ${esc(fmtDate(p.date))}</span><h4></h4>${starsHTML(m, 'tstars')}<p class="tbody"></p>${rate}<button type="button" class="tgo" data-id="${p.id}">엽서 펼치기 →</button></div></li>`;
    }).join('');
    book.innerHTML = `<article class="tpage ${dir ? (dir > 0 ? 'turn-next' : 'turn-prev') : ''}">
      <header class="tph"><div><span class="mono">PAGE ${String(i + 1).padStart(2, '0')} / ${String(keys.length).padStart(2, '0')}</span><h3>${esc((f.en || f.ko).toUpperCase())}</h3><p>${esc(f.ko)} · 엽서 ${list.length}장${cities.size ? ` · 도시 ${cities.size}곳` : ''}<br><span class="tflower">${esc(I.name)}</span></p></div><span class="tbig pwrap">${stampSVG(k)}</span></header>
      <ol class="ttrail">${ents}</ol>
    </article>
    <div class="tnav"><button type="button" class="btn ghost" id="aPrev" ${i ? '' : 'disabled'}>← 이전 나라</button><button type="button" class="btn ghost" id="aNext" ${i < keys.length - 1 ? '' : 'disabled'}>다음 나라 →</button></div>`;
    let n = 0; list.forEach(p => { const li = book.querySelectorAll('.tent')[n++]; if (!li || li.classList.contains('sealed')) return; li.querySelector('h4').textContent = p.title; li.querySelector('.tbody').textContent = p.body; });
    book.querySelectorAll('.tgo').forEach(b => b.onclick = () => {
      const p = S.postcards.find(q => q.id === b.dataset.id); if (!p) return;
      Sound.play('click'); closeAlbum(); const ll = placeLL(p); rotateTo(ll[0], ll[1]); setTimeout(() => openView(p.id), 820);
    });
    $('#aPrev').onclick = () => albumTurn(-1); $('#aNext').onclick = () => albumTurn(1);
    av.querySelectorAll('#aTabs button').forEach(b => { const on = b.dataset.k === k; b.setAttribute('aria-current', on ? 'page' : 'false'); if (on && dir !== undefined) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); });
    book.scrollTop = 0;
  };
  albumTurn = d => { const i = keys.indexOf(albumState.sel) + d; if (i >= 0 && i < keys.length) { Sound.play('click'); show(keys[i], d); } };
  av.querySelectorAll('#aTabs button').forEach(b => b.onclick = () => { const d = keys.indexOf(b.dataset.k) - keys.indexOf(albumState.sel); Sound.play('click'); show(b.dataset.k, d || 0); });
  show(albumState.sel && byC.has(albumState.sel) ? albumState.sel : keys[keys.length - 1], 0);
}
function setMoodFilter(id) {
  S.moodFilter = id;
  $('#filterChip').hidden = !id;
  if (id) $('#filterText').textContent = `${MOOD[id].stars} ${MOOD[id].n}-STAR ONLY`;
  renderOverlay();
}
$('#filterClear').onclick = () => { setMoodFilter(null); if (S.album) openAlbum(); };

/* ---------- 13. 배달부 꾸미기 ---------- */
const LOOK_SECTIONS = [
  { t: '동물', en: 'CHARACTER', k: 'animal', note: '동물을 바꾸면 털색도 기본색으로 바뀌어요.' },
  { t: '털색', en: 'FUR', c: 'fur' },
  { t: '눈', en: 'EYES', k: 'eyes' },
  { t: '입', en: 'MOUTH', k: 'mouth' },
  { t: '모자', en: 'HAT', k: 'hat' },
  { t: '상의', top: true },
];
function setLook(patch) {
  S.settings.look = normalizeLook({ ...S.settings.look, ...patch });
  CLOTH = clothPath();
  saveSettings(); drawPostman(); renderOverlay();
}
let WTRIALS = {}, WFUR = null, WVIEW = 0;
const VIEWS = ['front', 'back'], VIEW_LBL = ['FRONT', 'BACK'];
function openWardrobe(keep) {
  if (!keep) { WTRIALS = {}; WFUR = null; WVIEW = 0; }
  openPanel('wardrobe', '', 'DRESS UP');
  { const h = $('#panelTitle'); h.classList.add('withcount'); h.insertAdjacentHTML('beforeend', '<span class="pcount" id="paperBar"></span>'); }
  const L = S.settings.look;
  const tagP = (kind, v) => `<span class="ptag">✉${priceOf(kind, v)}</span>`;
  const chip = (k, v, label) => `<button class="lchip${ownsSkin(k, v) ? '' : ' locked'}" data-k="${k}" data-v="${v}" data-label="${label}" aria-pressed="${L[k] === v}">${label}${ownsSkin(k, v) ? '' : tagP(k, v)}</button>`;
  const palA = WTRIALS.animal ? WTRIALS.animal.v : S.settings.look.animal;
  const sw = (k, c, i) => { const own = ownsSkin(k, c, k === 'fur' ? { animal: palA } : undefined), nm = `${LOOK_SECTIONS.find(s => s.c === k)?.t || ''} ${i + 1}`; return `<button class="lsw${own ? '' : ' locked'}" data-k="${k}" data-v="${c}" data-label="${nm}" style="background:${c}" aria-label="${nm}${own ? '' : ` (잠김 · 편지지 ${priceOf(k, c)}장)`}" aria-pressed="${L[k] === c}">${own ? '' : tagP(k, c)}</button>`; };
  pbody.innerHTML = `
    <div class="wardrobe-hero"><div class="herobox"><div id="wHero" title="드래그해서 돌려 보기"></div><div class="spin"><button type="button" id="rotL" aria-label="왼쪽으로 돌리기">‹</button><span class="mono" id="rotLbl">360°</span><button type="button" id="rotR" aria-label="오른쪽으로 돌리기">›</button></div></div><div class="bintro" id="wIntro"><b>${buddy().ko}</b><span class="mono">${buddy().en.toUpperCase()}</span><p>${buddy().intro}</p></div></div>
    <div class="look-actions"><button class="btn ghost sm" id="lRandom">랜덤</button><button class="btn ghost sm" id="lReset">처음으로</button></div>
    ${LOOK_SECTIONS.map(s => s.top ? `
      <div class="sect"><b class="fen">상의</b></div><div class="outfits" id="oPreset"></div>
` : s.st ? `
      <div class="sect"><b class="fen">FACE STICKERS</b></div>
      <div class="lchips">${STICKERS.map(([v, ko, en]) => `<button class="lchip stk${ownsSkin('sticker', v) ? '' : ' locked'}" data-st="${v}" aria-pressed="${normStickers(S.settings.stickers).includes(v)}" aria-label="${ko}">${en}${ownsSkin('sticker', v) ? '' : tagP('sticker', v)}</button>`).join('')}</div>` : `
      <div class="sect"><b class="fen">${s.t}</b></div>
      ${s.k ? `<div class="lchips">${LOOK_OPTS[s.k].map(([v, n]) => chip(s.k, v, n)).join('')}</div>` : ''}
      ${s.c ? `<div class="lsws">${(s.c === 'fur' ? FUR_BY[palA] || FUR_BY.dog : LOOK_OPTS[s.c]).map((c, i) => sw(s.c, c, i)).join('')}</div>` : ''}`).join('')}`;
  pfoot.hidden = true; pfoot.innerHTML = '';

  /* 잠긴 스킨은 먼저 입혀 보고(TRY ON) 마음에 들면 편지지로 열어요.
     여러 개를 한꺼번에 입혀 볼 수 있어요 — 예: 기니를 고른 채 모자·옷도 바꿔 보기 */
  const trials = WTRIALS;
  const anyTrial = () => Object.keys(trials).length > 0;
  const trialState = () => {
    const look = { ...S.settings.look }; let outfit = S.settings.currentOutfit, stickers = normStickers(S.settings.stickers);
    if (trials.animal) { const keepFur = look.fur === ANIMAL_FUR[look.animal]; look.animal = trials.animal.v; look.fur = WFUR || (keepFur ? ANIMAL_FUR[look.animal] : look.fur); }
    for (const [kind, t] of Object.entries(trials)) {
      if (kind === 'animal') continue;
      if (kind === 'outfit') outfit = t.v;
      else if (kind === 'sticker') stickers = stickers.includes(t.v) ? stickers : [...stickers.slice(0, MAX_STICKERS - 1), t.v];
      else look[kind] = t.v;
    }
    return { look, outfit, stickers };
  };
  const heroSVG = () => { const t = trialState(); return postmanSVG(t.outfit, { look: t.look, stickers: t.stickers, expr: null, showcase: true, view: VIEWS[WVIEW] }); };
  const markTrying = () => {
    pbody.querySelectorAll('.trying').forEach(x => x.classList.remove('trying'));
    for (const [kind, t] of Object.entries(trials)) {
      const sel = kind === 'outfit' ? `.ofit[data-oid="${t.v}"]` : kind === 'sticker' ? `[data-st="${t.v}"]` : `[data-k="${kind}"][data-v="${t.v}"]`;
      pbody.querySelectorAll(sel).forEach(b => b.classList.add('trying'));
    }
  };
  const showTrial = () => {
    markTrying();
    if (!anyTrial()) { pfoot.hidden = true; pfoot.innerHTML = ''; return; }
    const list = Object.entries(trials), total = list.reduce((a, [kind, t]) => a + priceOf(kind, t.v), 0), enough = paperBal() >= total;
    pfoot.hidden = false;
    pfoot.innerHTML = `<div class="trybar"><span class="mono">입어 보는 중${list.length > 1 ? ` · ${list.length}` : ''}</span><b></b></div><button class="btn ghost" id="tryX">벗기</button><button class="btn primary grow" id="tryBuy"${enough ? '' : ' data-short="1"'}>열기 ✉${total}${enough ? '' : `<small class="need">✉${total - paperBal()} 부족 · 엽서 ${Math.ceil((total - paperBal()) / PAPER_CARD)}장 더</small>`}</button>`;
    pfoot.querySelector('.trybar b').textContent = list.map(([, t]) => t.label).join(' + ');
    $('#tryX').onclick = () => { for (const k of Object.keys(trials)) delete trials[k]; WFUR = null; Sound.play('click'); refresh(); };
    $('#tryBuy').onclick = async () => {
      const bal = paperBal();
      if (bal < total) { await modal(`편지지 ✉${total}장이 필요해요.\n지금 ✉${bal}장 · ${total - bal}장 더 모아야 해요.\n엽서 한 장에 ✉10, 처음 가 본 나라면 ✉20을 더 받아요.`, [{ label: '확인', value: true, cls: 'dark' }]); return; }
      const ok = await modal(`편지지 ✉${total}장으로 ${list.map(([, t]) => t.label).join(', ')}을(를) 열까요?\n✉${bal} → ✉${bal - total}`, [{ label: '취소', value: false, cls: 'ghost' }, { label: `열기 ✉${total}`, value: true, cls: 'dark' }]);
      if (!ok) return;
      const st = trialState();
      for (const [kind, t] of list) await buySkin(kind, t.v, t.label, true);
      S.settings.currentOutfit = st.outfit; S.settings.stickers = st.stickers;
      setLook(st.look);
      for (const k of Object.keys(trials)) delete trials[k];
      drawPostman(); renderOverlay(); rerender();
    };
  };
  const tryOn = (kind, v, label) => { trials[kind] = { v, label }; Sound.play('click'); if (kind === 'animal') { WFUR = null; delete trials.fur; rerender(); } else refresh(); };

  /* 360° 돌려 보기: 화살표 또는 드래그 */
  const spinTo = dir => {
    const h = $('#wHero'), sv = h.querySelector('svg');
    const swap = () => { WVIEW = (WVIEW + dir + VIEWS.length) % VIEWS.length; h.innerHTML = heroSVG(); $('#rotLbl').textContent = VIEW_LBL[WVIEW]; const n = h.querySelector('svg'); if (n && !reduceMotion) { n.classList.add('turnin'); } };
    if (sv && !reduceMotion) { sv.classList.add('turnout'); setTimeout(swap, 110); } else swap();
  };
  $('#rotL').onclick = () => { Sound.play('click'); spinTo(-1); };
  $('#rotR').onclick = () => { Sound.play('click'); spinTo(1); };
  { const h = $('#wHero'); let x0 = null, acc = 0;
    h.onpointerdown = e => { x0 = e.clientX; acc = 0; h.setPointerCapture(e.pointerId); };
    h.onpointermove = e => { if (x0 == null) return; const d = e.clientX - x0; if (Math.abs(d - acc) > 34) { const dir = d - acc > 0 ? -1 : 1; acc += dir < 0 ? 34 : -34; spinTo(dir); } };
    h.onpointerup = h.onpointercancel = () => { x0 = null; };
  }
  const paperHTML = () => { $('#paperBar').setAttribute('aria-label', `편지지 ${paperBal()}장`); return `✉ ${paperBal()}`; };
  $('#paperBar').innerHTML = paperHTML();
  const refresh = () => {
    const L2 = trialState().look;
    $('#paperBar').innerHTML = paperHTML();
    $('#wHero').innerHTML = heroSVG(); $('#rotLbl').textContent = WVIEW ? VIEW_LBL[WVIEW] : '360°';
    const b = BUDDIES[trialState().look.animal] || buddy(); $('#wIntro').innerHTML = `<b>${b.ko}</b><span class="mono">${b.en.toUpperCase()}</span><p>${b.intro}</p>`;
    pbody.querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-pressed', L2[b.dataset.k] === b.dataset.v));
    const cur = normStickers(S.settings.stickers); pbody.querySelectorAll('[data-st]').forEach(b => b.setAttribute('aria-pressed', cur.includes(b.dataset.st)));
    drawTops(); showTrial();
  };
  const rerender = () => { const sc = pbody.scrollTop; openWardrobe(true); pbody.scrollTop = sc; };
  const unlockUI = b => { b.classList.remove('locked'); const t = b.querySelector('.ptag'); if (t) t.remove(); if (b.classList.contains('lsw')) b.setAttribute('aria-label', b.dataset.label); };
  pbody.querySelectorAll('[data-st]').forEach(b => b.onclick = async () => {
    const v = b.dataset.st;
    if (!ownsSkin('sticker', v)) { tryOn('sticker', v, b.textContent.replace(/✉\d+$/, '')); return; }
    delete trials.sticker;
    let cur = normStickers(S.settings.stickers);
    if (cur.includes(v)) cur = cur.filter(x => x !== v);
    else { if (cur.length >= MAX_STICKERS) { toast(`스티커는 ${MAX_STICKERS}개까지예요`); return; } cur.push(v); }
    S.settings.stickers = cur; saveSettings(); drawPostman(); renderOverlay(); Sound.play('click'); refresh();
  });
  pbody.querySelectorAll('.lchip[data-k],.lsw').forEach(b => b.onclick = async () => {
    const { k, v } = b.dataset;
    if (!ownsSkin(k, v)) { tryOn(k, v, b.dataset.label); return; }
    delete trials[k];
    if (k === 'animal') { WFUR = null; delete trials.fur; if (S.settings.look.animal === v) { rerender(); return; } setLook({ animal: v, fur: ANIMAL_FUR[v] }); Sound.play('click'); rerender(); return; }
    else { if (k === 'fur') WFUR = v; setLook({ [k]: v }); }
    Sound.play('click'); refresh();
  });
  $('#lRandom').onclick = () => {
    const pick = a => a[Math.floor(Math.random() * a.length)];
    const patch = {};
    const vals = key => LOOK_OPTS[key].map(v => Array.isArray(v) ? v[0] : v);
    patch.animal = pick(vals('animal').filter(v => ownsSkin('animal', v)));
    for (const key of Object.keys(LOOK_OPTS)) if (key !== 'animal') { const own = vals(key).filter(v => ownsSkin(key, v, patch)); patch[key] = own.length ? pick(own) : LOOK_DEFAULT[key]; }
    if (!ownsSkin('fur', patch.fur, patch)) patch.fur = ANIMAL_FUR[patch.animal];
    S.settings.currentOutfit = pick(OUTFITS.filter(o => ownsSkin('outfit', o.id))).id;
    S.settings.stickers = [];
    for (const k of Object.keys(trials)) delete trials[k];
    setLook(patch); Sound.play('stamp'); rerender();
  };
  $('#lReset').onclick = () => { for (const k of Object.keys(trials)) delete trials[k]; S.settings.currentOutfit = 'summer'; S.settings.stickers = []; setLook({ ...LOOK_DEFAULT }); Sound.play('click'); rerender(); };

  function drawTops() {
    $('#oPreset').innerHTML = '';
    const put = (o, host) => {
      const b = document.createElement('button');
      const own = ownsSkin('outfit', o.id);
      b.className = 'ofit' + (own ? '' : ' locked'); b.dataset.oid = o.id; b.setAttribute('aria-pressed', S.settings.currentOutfit === o.id);
      const tl = trialState();
      b.innerHTML = postmanSVG(o.id, { showcase: true, look: tl.look, stickers: tl.stickers }) + `<span></span>` + (own ? '' : `<span class="ptag">✉${priceOf('outfit', o.id)}</span>`);
      b.querySelector('span').textContent = o.name;
      b.onclick = async e => {
        if (!ownsSkin('outfit', o.id)) { tryOn('outfit', o.id, o.name); return; }
        delete trials.outfit;
        if (e.target.classList.contains('del')) {
          const ok = await modal(`"${o.name}"을(를) 지울까요?`, [{ label: '취소', value: false, cls: 'ghost' }, { label: '지우기', value: true, cls: 'dark' }]);
          if (!ok) return;
          try { await DB.del('outfits', o.id); } catch (er) { toast('지우지 못했어요'); return; }
          S.outfits = S.outfits.filter(x => x.id !== o.id);
          if (S.settings.currentOutfit === o.id) { S.settings.currentOutfit = 'summer'; saveSettings(); drawPostman(); renderOverlay(); }
          Sound.play('delete'); openWardrobe(); return;
        }
        S.settings.currentOutfit = o.id; saveSettings(); Sound.play('click'); drawPostman(); renderOverlay(); refresh();
      };
      host.appendChild(b);
    };
    OUTFITS.forEach(o => put(o, $('#oPreset')));
  }
  refresh();
}
let pmExpr = null, pmExprT = 0, sleepT = 0;
/* 꾸민 배달부를 다른 화면에도: 지금 입은 옷·모습 그대로 */
const myPostman = expr => postmanSVG(S.settings.currentOutfit, { expr, noTag: true });
function drawPostman(expr) {
  if (expr !== undefined) pmExpr = expr;
  $('#postman').innerHTML = postmanSVG(S.settings.currentOutfit, { expr: pmExpr });
}
function setExpr(e, ms) {            // 잠깐 표정을 바꿨다가 돌아와요
  clearTimeout(pmExprT); drawPostman(e);
  if (ms) pmExprT = setTimeout(() => drawPostman(null), ms);
}
function wakeUp() {                  // 1분 동안 아무것도 안 하면 꾸벅꾸벅
  clearTimeout(sleepT);
  if (pmExpr === 'sleepy') drawPostman(null);
  sleepT = setTimeout(() => { if (!S.panel && !document.body.classList.contains('delivering')) drawPostman('sleepy'); }, 60000);
}
['pointerdown', 'keydown', 'wheel'].forEach(t => document.addEventListener(t, wakeUp, { passive: true }));

/* ---------- 14. 배달부 말풍선 ---------- */
// 인사말은 처음에만: × 를 누르면 다시 나오지 않아요
let speechOff = false;   // × 를 누르면 이번에 열어 둔 동안만 숨겨요 (다시 열면 또 인사해요)
/* 배달부가 먼저 알려 주는 소식: 도착한 봉인 엽서 > 1년 전 오늘의 엽서 */
let noticeOff = false;
function postmanNotice() {
  if (noticeOff) return null;
  const arrived = S.postcards.filter(isArrived).sort((a, b) => a.openAt.localeCompare(b.openAt));
  const goTo = p => { const ll = placeLL(p); zoomTo(ll[0], ll[1], Math.max(S.zoom, 4)).then(() => openView(p.id)); };
  if (arrived.length) {
    const p = arrived[0];
    return { tag: 'SPECIAL DELIVERY', text: '봉인한 엽서가 도착했어요!', small: `${placeLabel(p)}${arrived.length > 1 ? ` +${arrived.length - 1}` : ''} · 눌러서 열기`, go: () => goTo(p) };
  }
  const today = todayStr(), y = +today.slice(0, 4);
  const ann = S.postcards.filter(p => !isLocked(p) && !p.sample && p.date && p.date.slice(5) === today.slice(5) && +p.date.slice(0, 4) < y)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  if (ann && S.settings.annivSeen !== today) {
    const n = y - +ann.date.slice(0, 4);
    return { tag: 'ON THIS DAY', text: `${n}년 전 오늘의 엽서!`, small: `${placeLabel(ann)} · 눌러서 읽기`, go: () => { S.settings.annivSeen = today; saveSettings(); goTo(ann); }, anniv: true };
  }
  return null;
}
function updateSpeech() {
  const sp = $('#speech'), nt = postmanNotice();
  if (speechOff && !nt) { sp.hidden = true; sp.innerHTML = ''; return; }
  sp.hidden = false; sp.classList.toggle('notice', !!nt);
  sp.innerHTML = nt ? `<span class="stext"><b>${nt.tag}</b>${esc(nt.text)}<small>${esc(nt.small)}</small></span>`
    : `<span class="stext">나를 꾸며 주세요!<small>눌러서 옷 입히기</small></span>`;
  const x = document.createElement('button');
  x.className = 'sclose'; x.type = 'button'; x.setAttribute('aria-label', '말풍선 닫기'); x.textContent = '×';
  x.onclick = e => {
    e.stopPropagation(); Sound.play('click');
    if (nt) { noticeOff = true; if (nt.anniv) { S.settings.annivSeen = todayStr(); saveSettings(); } updateSpeech(); return; }
    speechOff = true; sp.hidden = true;
  };
  sp.prepend(x);
  sp.onclick = e => { if (e.target === x) return; if (nt) { Sound.play('click'); noticeOff = true; nt.go(); updateSpeech(); } else $('#postman').click(); };
  if (nt) setExpr('happy', 2500);
}
// 배달부를 누르면 꾸미기
$('#postman').setAttribute('aria-label', '배달부 꾸미기 열기');
$('#postman').onclick = () => {
  Sound.play('hello');
  const pm = $('#postman');
  if (!reduceMotion) {
    pm.classList.remove('hop'); void pm.offsetWidth; pm.classList.add('hop');
    const h = document.createElement('span'); h.className = 'pheart'; h.textContent = '♥'; pm.appendChild(h); setTimeout(() => h.remove(), 900);
  }
  setTimeout(() => { S.panel === 'wardrobe' ? closePanel() : openWardrobe(); }, reduceMotion ? 0 : 220);
};

/* ---------- 15. 예시·백업 ---------- */
const SAMPLE_COLOR = { '392': '#f4a6a6', '250': '#8fb8e8' };
async function addSamples() {
  if (S.postcards.some(p => p.sample)) { removeSamples(); return; }
  const mk = (key, lon, lat, date, mood, title, body) => {
    const f = featByKey[key];
    const place = nearestPlace(key, lon, lat);
    if (place) { lon = place.lon; lat = place.lat; }
    return { id: uid(), sample: true, place, date, title, body, mood, lon, lat, countryKey: key, countryName: f.ko, currency: f.cur, rate: null, rateDate: null, rateStatus: f.cur === 'KRW' ? 'none' : 'pending', photos: [], color: SAMPLE_COLOR[key], cover: { type: 'color' }, createdAt: Date.now() + Math.random(), updatedAt: Date.now() };
  };
  const list = [
    mk('392', 139.70, 35.68, '2026-07-10', 'r4', '(Sample) 도쿄의 아침', '이른 아침 골목을 걸었다. 자판기 불빛과 빵집 냄새가 하루를 깨워 줬다.'),
    mk('392', 130.40, 33.59, '2026-08-14', 'r5', '(Sample) 나카스 강변의 밤', '강물에 비친 포장마차 불빛이 예뻤다. 라멘 한 그릇에 하루 피로가 다 풀렸다.'),
    mk('250', 2.35, 48.86, '2026-09-03', 'r5', '(Sample) 파리, 첫날', '에펠탑이 생각보다 훨씬 컸다! 내일은 미술관에 가 봐야지.'),
    mk('392', 139.70, 35.68, '2026-10-02', 'r4', '(Sample) 다시 도쿄', '두 번째 도쿄. 지난번에 못 간 서점 골목을 드디어 걸었다.'),
    mk('410', 126.9418, 37.5656, '2026-09-20', 'r4', '(Sample) 신촌 산책', '학교 끝나고 연세로를 걸었다. 붕어빵 냄새가 가을이 왔다고 알려 줬다.'),
    mk('410', 126.9418, 37.5656, '2026-11-02', 'r5', '(Sample) 신촌, 첫눈 오기 전', '같은 길인데 공기가 달랐다. 다음엔 친구랑 와야지.'),
  ];
  for (const p of list) S.postcards.push(p);
  syncSampleUI(); render(); updateSpeech(); toast('샘플 엽서를 잠깐 보여 드려요. 우체통을 눌러 보세요!');
  rotateTo(135, 38);
  retryPendingRates();
}
function removeSamples() {
  S.postcards = S.postcards.filter(p => !p.sample);
  if (S.panel) closePanel();
  syncSampleUI(); render(); renderOverlay(); updateSpeech(); toast('샘플 엽서를 껐어요');
}
function syncSampleUI() {
  const on = S.postcards.some(p => p.sample);
  $('#sampleBar').hidden = !on;
  $('#mSample').textContent = on ? '✉ 샘플 끄기' : '✉ 샘플 보기';
}
function exportBackup() {
  const data = { app: 'wanderlines', version: 2, exportedAt: new Date().toISOString(), postcards: S.postcards.filter(p => !p.sample), outfits: S.outfits, settings: S.settings };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `wanderlines-backup-${todayStr()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('백업 파일을 내려받았어요');
}
async function importBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch (e) { data = null; }
  if (!data || data.app !== 'wanderlines' || !Array.isArray(data.postcards)) { toast('Wanderlines 백업 파일이 아니에요'); return; }
  const choice = await modal(`이 백업에는 엽서 ${data.postcards.length}장이 있어요.\n지금 기록과 합칠까요, 바꿀까요?`,
    [{ label: '취소', value: null, cls: 'ghost' }, { label: '합치기', value: 'merge' }, { label: '바꾸기', value: 'replace', cls: 'dark' }]);
  if (!choice) return;
  const okPc = data.postcards.filter(p => p && p.id && p.date && p.countryKey && featByKey[p.countryKey]);
  okPc.forEach(p => { p.mood = normMood(p.mood) || 'r3'; if (p.place === undefined) p.place = nearestPlace(p.countryKey, p.lon, p.lat); });
  const okOf = (data.outfits || []).filter(o => o && o.id && o.type === 'drawn' && typeof o.image === 'string' && o.image.startsWith('data:image/'));
  if (choice === 'replace') { await DB.clear('postcards'); await DB.clear('outfits'); S.postcards = []; S.outfits = []; }
  for (const p of okPc) { await safePut('postcards', p); const i = S.postcards.findIndex(q => q.id === p.id); if (i >= 0) S.postcards[i] = p; else S.postcards.push(p); }
  for (const o of okOf) { if (S.outfits.length >= MAX_DRAWN && !S.outfits.some(x => x.id === o.id)) continue; await safePut('outfits', o); if (!S.outfits.some(x => x.id === o.id)) S.outfits.push(o); }
  if (!OUTFITS.some(o => o.id === S.settings.currentOutfit)) S.settings.currentOutfit = 'summer';
  if (data.settings && data.settings.look) S.settings.look = normalizeLook(data.settings.look);
  lockFix();
  if (data.settings && data.settings.covers && typeof data.settings.covers === 'object') S.settings.covers = { ...(S.settings.covers || {}), ...data.settings.covers };
  CLOTH = clothPath();
  saveSettings(); drawPostman(); render(); updateSpeech();
  toast(`엽서 ${okPc.length}장을 불러왔어요`);
  retryPendingRates();
}
/* ABOUT: 왜 이 앱을 만들었는지 (기획 의도) */
let aboutReturn = null;
function openAbout(page) {
  const a = $('#about'); aboutReturn = document.activeElement;
  aboutPage(page === 2 ? 2 : 1);
  $('#aboutSkip').checked = S.settings.aboutSkipDay === todayStr();
  a.hidden = false; requestAnimationFrame(() => a.classList.add('in'));
  (page === 2 ? $('#tourStart') : $('#aboutNext')).focus({ preventScroll: true }); $('#about .acard').scrollTop = 0;
}
function closeAbout(noTour) {
  const a = $('#about'); a.classList.remove('in'); a.hidden = true;
  const firstTime = !S.settings.tourDone && noTour !== true;
  if ($('#aboutSkip').checked) S.settings.aboutSkipDay = todayStr(); else delete S.settings.aboutSkipDay;   // 오늘 하루 그만 보기
  saveSettings();
  if (aboutReturn && aboutReturn.focus) aboutReturn.focus();
  if (firstTime) setTimeout(() => startTour(0), 350);   // 처음 한 번은 화면 둘러보기로 이어져요
}
function aboutPage(n) {
  document.querySelectorAll('.apage').forEach(p => { p.hidden = +p.dataset.p !== n; });
  $('.acard').scrollTop = 0;
}
$('#aboutNext').onclick = () => { Sound.play('click'); aboutPage(2); $('#aboutGo').focus({ preventScroll: true }); $('#about .acard').scrollTop = 0; };
$('#aboutBack').onclick = () => { Sound.play('click'); aboutPage(1); $('#aboutNext').focus({ preventScroll: true }); $('#about .acard').scrollTop = 0; };
$('#aboutGo').onclick = () => { Sound.play('click'); closeAbout(); };
$('#aboutX').onclick = closeAbout;
$('#about').addEventListener('click', e => { if (e.target.id === 'about') closeAbout(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#about').hidden) closeAbout(); });
$('#btnAbout').onclick = () => { menu.hidden = true; openAbout(2); markGuideSeen(); };
$('#tourStart').onclick = () => { closeAbout(true); startTour(0); };

/* ---------- 사용법: 화면 둘러보기 (기능이 있는 자리를 차례로 밝혀서 알려 줘요) ---------- */
const GUIDE_V = 2;   // 새 기능이 생기면 올려요 → 사용법 버튼에 NEW 점
function markGuideSeen() { if (S.settings.guideSeen !== GUIDE_V) { S.settings.guideSeen = GUIDE_V; saveSettings(); } $('#btnAbout').classList.remove('new'); }
if (S.settings.guideSeen !== GUIDE_V) $('#btnAbout').classList.add('new');
const shown = el => el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
const TOUR = [
  { id: 'globe', el: () => $('#globeWrap'), round: true, t: '지구본에서 엽서 쓰기', d: '다녀온 나라를 누르면 가까운 도시가 골라지고 엽서 쓰기가 열려요. 끌어서 돌리고, +/− 나 두 손가락으로 확대해요.' },
  { id: 'search', el: () => shown($('#gsIn')) ? $('#gsIn') : $('#gsBtn'), t: '검색', d: '나라·도시 이름으로 바로 찾아가요. 한글로 적어도 돼요 (예: 교토, 바르셀로나).' },
  { id: 'letters', el: () => $('#letterBtn'), t: '편지목록', d: '다녀온 나라를 국기와 함께 최근 순으로 보여 줘요. 줄을 누르면 그 나라의 가장 최근 엽서가 열려요.' },
  { id: 'route', el: () => $('#globeWrap'), round: true, t: '여행 동선', d: '한 달(31일) 안에 이어서 다녀온 곳은 날짜 순서대로 분홍 점선으로 이어져요. 여행 경로가 한눈에 보여요.' },
  { id: 'album', el: () => $('#btnAlbum'), t: '사진첩', d: '나라별로 엽서 사진과 국화 우표가 앨범처럼 모여요. 엽서마다 FROM 옆에는 작은 국기가 붙어요.' },
  { id: 'postman', el: () => $('#postman'), t: '배달부 꾸미기', d: '엽서를 쓰면 편지지가 모여요. 배달부를 눌러 동물·옷·스티커를 바꿔요. 꾸민 모습은 엽서 쓰기, 편지목록, 사진첩에도 함께 나와요.' },
  { id: 'tally', el: () => $('#tally'), t: '다녀온 나라', d: '다녀온 나라 수가 쌓여요. 지구본의 나라는 그날 기분(별점)이 좋을수록 진하게 칠해져요.' },
  { id: 'more', el: () => $('#btnMore'), t: '더보기', d: '샘플 엽서 구경, 백업 내보내기·불러오기, 그리고 홈 화면에 앱으로 설치하기가 여기 있어요.' },
  { id: 'guide', el: () => $('#btnAbout'), t: '언제든 다시', d: '이 설명은 언제든 사용법 버튼에서 다시 볼 수 있어요. 즐거운 여행 기록 되세요!' },
];
let tourI = -1, tourOne = false, tourReturn = null;
const tourEl = $('#tour');
function startTour(at = 0, one = false) {
  if (S.panel) closePanel && closePanel();
  if (S.album) closeAlbum();
  lpop.hidden || closeLetters(false);
  menu.hidden = true;
  tourReturn = document.activeElement; tourOne = one;
  tourI = typeof at === 'string' ? Math.max(0, TOUR.findIndex(s => s.id === at)) : at;
  tourEl.hidden = false; markGuideSeen(); showStep(0);
}
function showStep(dir) {
  let st = TOUR[tourI];
  while (st && !shown(st.el())) { tourI += dir || 1; st = TOUR[tourI]; }   // 화면에 없는 건 건너뛰어요
  if (!st) return endTour(true);
  const r = st.el().getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
  let x = r.left, y = r.top, w = r.width, h = r.height, pad = 8;
  if (st.round) { const R = Math.min(w, h) * .46; x = r.left + w / 2 - R; y = r.top + h / 2 - R; w = h = R * 2; pad = 0; }
  x = Math.max(4, x - pad); y = Math.max(4, y - pad); w = Math.min(vw - x - 4, w + pad * 2); h = Math.min(vh - y - 4, h + pad * 2);
  const spot = $('#tourSpot'); Object.assign(spot.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', borderRadius: st.round ? '50%' : '14px' });
  $('#tourN').textContent = tourOne ? 'HOW TO USE' : `${tourI + 1} / ${TOUR.length}`;
  $('#tourT').textContent = st.t; $('#tourD').textContent = st.d;
  $('#tourPrev').hidden = tourOne || tourI === 0;
  $('#tourNext').textContent = tourOne ? '알겠어요' : tourI === TOUR.length - 1 ? '시작하기 ✓' : '다음 →';
  const box = $('#tourBox'), bw = Math.min(330, vw - 24); box.style.width = bw + 'px';
  const bh = box.offsetHeight, below = y + h + 12, above = y - bh - 12;
  let top = below + bh < vh - 8 ? below : above > 8 ? above : Math.max(8, vh - bh - 12);
  if (st.round && top !== above && top !== below) top = vh - bh - 16;
  if (st.round && h > vh * .5) top = vh - bh - 16;   // 지구본처럼 큰 곳은 아래쪽에
  const left = Math.min(vw - bw - 12, Math.max(12, x + w / 2 - bw / 2));
  Object.assign(box.style, { top: top + 'px', left: left + 'px' });
  $('#tourNext').focus({ preventScroll: true });
}
function endTour(done) {
  tourEl.hidden = true; tourI = -1;
  if (done || !S.settings.tourDone) { S.settings.tourDone = true; saveSettings(); }
  if (tourReturn && tourReturn.focus && document.contains(tourReturn)) tourReturn.focus({ preventScroll: true });
}
$('#tourNext').onclick = () => { if (tourOne || tourI >= TOUR.length - 1) return endTour(true); tourI++; showStep(1); };
$('#tourPrev').onclick = () => { if (tourI > 0) { tourI--; showStep(-1); } };
$('#tourX').onclick = () => endTour(false);
tourEl.addEventListener('click', e => { if (e.target === tourEl || e.target.id === 'tourSpot') endTour(false); });
document.addEventListener('keydown', e => {
  if (tourEl.hidden) return;
  if (e.key === 'Escape') { e.stopPropagation(); endTour(false); }
  else if (e.key === 'ArrowRight') $('#tourNext').click();
  else if (e.key === 'ArrowLeft') $('#tourPrev').hidden || $('#tourPrev').click();
}, true);
addEventListener('resize', () => { if (!tourEl.hidden) showStep(0); });

/* ---------- 앱으로 설치 (PWA): 홈 화면에 아이콘으로 두고, 인터넷이 없어도 열려요 ---------- */
let installEvt = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
addEventListener('appinstalled', () => { installEvt = null; toast('앱으로 설치했어요. 홈 화면에서 열어 보세요'); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
const instModal = $('#instModal');
const closeInst = () => { instModal.hidden = true; };
$('#instClose').onclick = closeInst;
instModal.addEventListener('click', e => { if (e.target === instModal) closeInst(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !instModal.hidden) closeInst(); });
$('#mInstall').onclick = async () => {
  menu.hidden = true;
  if (standalone()) return toast('이미 앱으로 열려 있어요');
  if (installEvt) { installEvt.prompt(); const r = await installEvt.userChoice.catch(() => null); installEvt = null; if (r && r.outcome === 'accepted') return; }
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  $('#instBody').innerHTML = `<p class="instlead">홈 화면에 아이콘으로 두면 앱처럼 바로 열리고, 한 번 연 뒤에는 인터넷이 없어도 열려요. 기록은 지금처럼 이 기기에만 저장돼요.</p>
    <ol class="inststeps">${ios
      ? '<li><b>Safari</b>로 이 사이트를 열어요</li><li>아래쪽 <b>공유 버튼(□↑)</b>을 눌러요</li><li><b>홈 화면에 추가</b>를 골라요</li>'
      : /Android/.test(ua)
        ? '<li><b>Chrome</b>으로 이 사이트를 열어요</li><li>오른쪽 위 <b>⋮ 메뉴</b>를 눌러요</li><li><b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 골라요</li>'
        : '<li><b>Chrome</b>이나 <b>Edge</b>로 이 사이트를 열어요</li><li>주소창 오른쪽의 <b>설치 아이콘(⊕)</b>을 누르거나</li><li>메뉴에서 <b>앱 설치</b>를 골라요</li>'}</ol>
    <p class="instnote">※ 앱으로 설치해도 브라우저와 기록이 따로예요. 옮기려면 더보기 → 백업 내보내기·불러오기를 써 주세요.</p>`;
  instModal.hidden = false; $('#instClose').focus();
};
if (standalone()) $('#mInstall').hidden = true;
/* 출처: 지도 아래 대신 따로 열어 보는 창 */
const srcModal = $('#srcModal');
const closeSrc = () => { srcModal.hidden = true; };
$('#mSrc').onclick = () => { menu.hidden = true; srcModal.hidden = false; $('#srcClose').focus(); };
$('#srcClose').onclick = closeSrc;
srcModal.addEventListener('click', e => { if (e.target === srcModal) closeSrc(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !srcModal.hidden) closeSrc(); });
$('.logo').onclick = openAbout;
$('.logo').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAbout(); } };
const menu = $('#menu');
$('#btnMore').onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; if (tipId === 'more') doneTip('more'); };
document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target) && e.target !== $('#btnMore')) menu.hidden = true; });
$('#mExport').onclick = () => { menu.hidden = true; exportBackup(); };
$('#mImport').onclick = () => { menu.hidden = true; $('#importFile').click(); };
$('#mSample').onclick = () => { menu.hidden = true; addSamples(); };
$('#sampleOff').onclick = removeSamples;
$('#importFile').onchange = e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) importBackup(f); };

/* ---------- 16. 상단 버튼 ---------- */
/* 편지목록: 다녀온 나라를 최근 순으로 — 지구본 색만이 아니라 글자로도 확인할 수 있게 */
const lpop = $('#letterPop'), lbtn = $('#letterBtn');
const yymmdd = d => (d || '').slice(2).replace(/-/g, '.');
function letterGroups() {
  const g = new Map();
  S.postcards.forEach(p => { if (!g.has(p.countryKey)) g.set(p.countryKey, []); g.get(p.countryKey).push(p); });
  return [...g.entries()].map(([key, list]) => {
    list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
    const cities = [...new Set(list.map(p => p.place ? p.place.name : '').filter(Boolean))];
    const f = featByKey[key] || {};
    return { key, name: f.ko || list[0].countryName || key, cities, list, last: list[0] };
  }).sort((a, b) => b.last.date.localeCompare(a.last.date) || b.last.createdAt - a.last.createdAt);
}
function openLetters() {
  const gs = letterGroups();
  $('#lpSub').textContent = gs.length ? `최근 순 · ${gs.length}개국` : '';
  $('#lpPm').innerHTML = myPostman(gs.length ? 'proud' : 'sleepy');
  $('#lpList').innerHTML = gs.length ? gs.map((g, i) => `<li><button type="button" data-k="${esc(g.key)}">
      ${flagImg(g.key, 'flag lflag') || '<span class="dot" aria-hidden="true"></span>'}
      <span class="lt"><b>${esc(g.name)}</b>${i === 0 ? '<span class="nw">직전</span>' : ''}<span class="c">${g.cities.length ? esc(g.cities[0]) + (g.cities.length > 1 ? ` 외 ${g.cities.length - 1}곳` : '') + ' · ' : ''}엽서 ${g.list.length}장</span></span>
      <span class="d">${esc(yymmdd(g.last.date))}</span></button></li>`).join('')
    : '<li class="lpempty">아직 보낸 엽서가 없어요.<br>지구본에서 도시를 눌러 첫 엽서를 써 보세요.</li>';
  lpop.hidden = false; lbtn.setAttribute('aria-expanded', 'true'); lbtn.classList.add('on');
  const first = lpop.querySelector('button'); (first || lpop).focus({ preventScroll: true });
  $('#lpList').querySelectorAll('button').forEach(b => b.onclick = async () => {
    const g = gs.find(x => x.key === b.dataset.k); if (!g) return;
    closeLetters(false); stopIdleSpin();
    const p = g.last;
    if (p.lon != null) await zoomTo(p.lon, p.lat, zoomForSpan(p.place ? 3 : 12));
    openView(p.id);
  });
}
function closeLetters(refocus = true) {
  if (lpop.hidden) return;
  lpop.hidden = true; lbtn.setAttribute('aria-expanded', 'false'); lbtn.classList.remove('on');
  if (refocus) lbtn.focus({ preventScroll: true });
}
lbtn.onclick = e => { e.stopPropagation(); lpop.hidden ? openLetters() : closeLetters(); };
lpop.tabIndex = -1;
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !lpop.hidden) { e.stopPropagation(); closeLetters(); } }, true);
document.addEventListener('pointerdown', e => { if (!lpop.hidden && !lpop.contains(e.target) && !lbtn.contains(e.target)) closeLetters(false); });
$('#btnAlbum').onclick = () => { Sound.play('click'); S.album ? closeAlbum() : openAlbum(); };
/* ---------- 17. 시작 ---------- */
async function init() {
  await DB.open();
  if (!DB.ok) $('#storageBanner').hidden = false;
  try {
    const st = await DB.get('settings', 'app');
    if (st) Object.assign(S.settings, st);
    S.postcards = (await DB.all('postcards')) || [];
    S.outfits = ((await DB.all('outfits')) || []).sort((a, b) => a.createdAt - b.createdAt);
  } catch (e) { $('#storageBanner').hidden = false; }
  S.postcards = S.postcards.filter(p => featByKey[p.countryKey]);
  /* 예전에 저장돼 버린 샘플 엽서는 지워요 (이제 샘플은 구경 모드) */
  for (const p of S.postcards.filter(p => p.sample)) { try { await DB.del('postcards', p.id); } catch (e) {} }
  S.postcards = S.postcards.filter(p => !p.sample);
  S.postcards.forEach(p => {
    let ch = false;
    const v = normMood(p.mood); if (v && v !== p.mood) { p.mood = v; ch = true; }
    if (p.place === undefined) { p.place = nearestPlace(p.countryKey, p.lon, p.lat); ch = true; }   // 예전 엽서: 가까운 도시·동으로 묶기
    if (ch) safePut('postcards', p);
  });
  if (!OUTFITS.some(o => o.id === S.settings.currentOutfit)) S.settings.currentOutfit = 'summer';
  S.settings.look = normalizeLook(S.settings.look);
  if (!S.settings.paper) {   // 편지지 제도 전에 쓴 엽서도 편지지로 바꿔 드려요 (예시 엽서 제외)
    const mine = S.postcards.filter(p => !p.sample), keys = [...new Set(mine.map(p => p.countryKey))];
    S.settings.paper = { earned: mine.length * PAPER_CARD + keys.length * PAPER_NEW_COUNTRY, spent: 0, owned: [], awarded: keys };
  }
  { const OLD = { classic: 10, winter: 20, rain: 20, traveler: 30 }, P0 = paper();   // 옷장이 새로 바뀌어서 예전 옷에 쓴 편지지는 돌려 드려요
    P0.owned = P0.owned.filter(id => { const m = id.match(/^outfit:(\w+)$/); if (m && OLD[m[1]] && !OUTFITS.some(o => o.id === m[1])) { P0.spent = Math.max(0, P0.spent - OLD[m[1]]); return false; } return true; }); }
  lockFix(); saveSettings(); CLOTH = clothPath();
  if (S.settings.lastView && Array.isArray(S.settings.lastView.rot)) { S.rot = S.settings.lastView.rot; S.zoom = S.settings.lastView.zoom || 1; }
   drawPostman(); updateSpeech();
  applyTheme('hud');   // 테마는 HUD 하나로
  if (!S.postcards.length) startIdleSpin();
  syncSampleUI();
  if (S.settings.aboutSkipDay !== todayStr()) setTimeout(openAbout, 500);   // 열 때마다 4컷 만화 팝업으로 시작해요 (START를 누르면 팁이 이어서 떠요)
  resize();
  window.addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(() => { const r = wrap.getBoundingClientRect(); if (Math.abs(r.width - W) > .5 || Math.abs(r.height - H) > .5) resize(); }).observe(wrap);
  retryPendingRates();
}
init();
window.__WL__ = { zoomTo, searchAll, romanize, S, DB, features, featByKey, proj, render, rotateTo, postmanSVG, stampSVG, fetchRate, drawA2: () => drawAdm(pickAdm()), dbg: () => labelInfo.filter(L => ["408","410","643"].includes(L.f.key)).map(L => { const r = projRings(L.m); const p = innerPoint(r); return [L.f.en, Math.round(gpath.area(L.m)), Math.round(L.w), r.length, p && [Math.round(p.x), Math.round(p.y), p.d.toFixed(1)], p && fits(p.x, p.y, L.w, r), d3.geoDistance(d3.geoCentroid(L.m), [-S.rot[0], -S.rot[1]]).toFixed(2)]; }) };   // 테스트용
}).catch(err => {
  console.error(err);
  const b = document.getElementById('bootErr');
  if (b) b.hidden = false;
});
