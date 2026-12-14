/* ============================================================
 * AI 诗人 · 引擎 v3（句法模板 + 语义角色词库）
 * ------------------------------------------------------------
 * 改进点（相对 v2 逐字 n-gram）：
 *  1. 每句由「语义角色槽位」拼装（地点/时间/意象 + 动词 + 对象），
 *     保证「谁 + 做什么 + 在哪里」的完整场景，而非名词堆砌。
 *  2. 相邻两句强制不重复用字（共享字 ≤1）。
 *  3. 主题意象加权、韵脚词库、防抄检测、生成后修订全部保留。
 * 接口不变：generatePoem / validate / CORPUS / RHYME_LABEL / rhymePool
 * ============================================================ */

/* ---------- 1. 内置唐诗语料（用于盲评、共现统计、防抄基准） ---------- */
const CORPUS = [
  {f:5, r:'ang', l:['床前明月光','疑是地上霜','举头望明月','低头思故乡']},
  {f:5, r:'ao',  l:['春眠不觉晓','处处闻啼鸟','夜来风雨声','花落知多少']},
  {f:5, r:'ou',  l:['白日依山尽','黄河入海流','欲穷千里目','更上一层楼']},
  {f:5, r:'ue',  l:['千山鸟飞绝','万径人踪灭','孤舟蓑笠翁','独钓寒江雪']},
  {f:5, r:'i',   l:['红豆生南国','春来发几枝','愿君多采撷','此物最相思']},
  {f:5, r:'ang', l:['空山不见人','但闻人语响','返景入深林','复照青苔上']},
  {f:5, r:'ao',  l:['独坐幽篁里','弹琴复长啸','深林人不知','明月来相照']},
  {f:5, r:'u',   l:['功盖三分国','名成八阵图','江流石不转','遗恨失吞吴']},
  {f:5, r:'an',  l:['众鸟高飞尽','孤云独去闲','相看两不厌','只有敬亭山']},
  {f:5, r:'ang', l:['白发三千丈','缘愁似个长','不知明镜里','何处得秋霜']},
  {f:5, r:'en',  l:['危楼高百尺','手可摘星辰','不敢高声语','恐惊天上人']},
  {f:5, r:'u',   l:['锄禾日当午','汗滴禾下土','谁知盘中餐','粒粒皆辛苦']},
  {f:5, r:'u',   l:['松下问童子','言师采药去','只在此山中','云深不知处']},
  {f:5, r:'ai',  l:['墙角数枝梅','凌寒独自开','遥知不是雪','为有暗香来']},
  {f:5, r:'ang', l:['迟日江山丽','春风花草香','泥融飞燕子','沙暖睡鸳鸯']},
  {f:5, r:'ing', l:['远看山有色','近听水无声','春去花还在','人来鸟不惊']},
  {f:7, r:'an',  l:['两个黄鹂鸣翠柳','一行白鹭上青天','窗含西岭千秋雪','门泊东吴万里船']},
  {f:7, r:'an',  l:['朝辞白帝彩云间','千里江陵一日还','两岸猿声啼不住','轻舟已过万重山']},
  {f:7, r:'ing', l:['李白乘舟将欲行','忽闻岸上踏歌声','桃花潭水深千尺','不及汪伦送我情']},
  {f:7, r:'an',  l:['日照香炉生紫烟','遥看瀑布挂前川','飞流直下三千尺','疑是银河落九天']},
  {f:7, r:'ou',  l:['故人西辞黄鹤楼','烟花三月下扬州','孤帆远影碧空尽','唯见长江天际流']},
  {f:7, r:'a',   l:['远上寒山石径斜','白云生处有人家','停车坐爱枫林晚','霜叶红于二月花']},
  {f:7, r:'un',  l:['清明时节雨纷纷','路上行人欲断魂','借问酒家何处有','牧童遥指杏花村']},
  {f:7, r:'ong', l:['千里莺啼绿映红','水村山郭酒旗风','南朝四百八十寺','多少楼台烟雨中']},
  {f:7, r:'ing', l:['银烛秋光冷画屏','轻罗小扇扑流萤','天阶夜色凉如水','卧看牵牛织女星']},
  {f:7, r:'an',  l:['秦时明月汉时关','万里长征人未还','但使龙城飞将在','不教胡马度阴山']},
  {f:7, r:'u',   l:['寒雨连江夜入吴','平明送客楚山孤','洛阳亲友如相问','一片冰心在玉壶']},
  {f:7, r:'an',  l:['黄河远上白云间','一片孤城万仞山','羌笛何须怨杨柳','春风不度玉门关']},
  {f:7, r:'ui',  l:['葡萄美酒夜光杯','欲饮琵琶马上催','醉卧沙场君莫笑','古来征战几人回']},
  {f:7, r:'un',  l:['千里黄云白日曛','北风吹雁雪纷纷','莫愁前路无知己','天下谁人不识君']},
  {f:7, r:'ai',  l:['少小离家老大回','乡音无改鬓毛衰','儿童相见不相识','笑问客从何处来']},
  {f:7, r:'ao',  l:['碧玉妆成一树高','万条垂下绿丝绦','不知细叶谁裁出','二月春风似剪刀']},
  {f:7, r:'in',  l:['胜日寻芳泗水滨','无边光景一时新','等闲识得东风面','万紫千红总是春']},
  {f:7, r:'ai',  l:['半亩方塘一鉴开','天光云影共徘徊','问渠那得清如许','为有源头活水来']},
  {f:7, r:'ei',  l:['梅子金黄杏子肥','麦花雪白菜花稀','日长篱落无人过','惟有蜻蜓蛱蝶飞']},
  {f:7, r:'ou',  l:['泉眼无声惜细流','树阴照水爱晴柔','小荷才露尖尖角','早有蜻蜓立上头']},
  {f:7, r:'ong', l:['毕竟西湖六月中','风光不与四时同','接天莲叶无穷碧','映日荷花别样红']},
  {f:7, r:'in',  l:['篱落疏疏一径深','树头新绿未成阴','儿童急走追黄蝶','飞入菜花无处寻']},
  {f:7, r:'an',  l:['草长莺飞二月天','拂堤杨柳醉春烟','儿童散学归来早','忙趁东风放纸鸢']},
  {f:7, r:'ong', l:['横看成岭侧成峰','远近高低各不同','不识庐山真面目','只缘身在此山中']},
  {f:7, r:'i',   l:['荷尽已无擎雨盖','菊残犹有傲霜枝','一年好景君须记','最是橙黄橘绿时']},
  {f:7, r:'an',  l:['黑云翻墨未遮山','白雨跳珠乱入船','卷地风来忽吹散','望湖楼下水如天']},
  {f:7, r:'ing', l:['咬定青山不放松','立根原在破岩中','千磨万击还坚劲','任尔东西南北风']}
];

/* ---------- 2. 韵表 ---------- */
const RHYME_LABEL = {
  ang:'ang（江阳）', ao:'ao（豪）', ou:'ou（尤侯）', ue:'üe（月）', i:'i（支）',
  an:'an（寒山）', en:'en（庚）', u:'u（虞）', ai:'ai（灰佳）', ing:'ing（庚青）',
  a:'a（麻）', un:'un（文）', ong:'ong（东）', ui:'ui（微）', ei:'ei（微）', in:'in（真）'
};
const rhymePool = {}, charRhyme = {};
for(const p of CORPUS){
  if(!rhymePool[p.r]) rhymePool[p.r] = new Set();
  [1,3].forEach(i=>{
    const c = p.l[i][p.l[i].length-1];
    rhymePool[p.r].add(c);
    if(!charRhyme[c]) charRhyme[c] = p.r;
  });
}
const EXTRA = {
  ang:'光霜乡长黄觞苍茫香阳台场', ao:'晓鸟少草早老高涛刀', ou:'流楼愁秋舟游留柔头',
  ue:'绝灭雪月别', i:'时迟诗知枝思丝辞', an:'山还前天年边烟闲船', en:'辰人尘身',
  u:'图吴无处去路树暮', ai:'开来回苔才', ing:'声情明星生明城', a:'花家斜茶',
  un:'纷魂村君云', ong:'红风中同空', ui:'杯催回', ei:'飞肥稀', in:'新春人寻深'
};
for(const [k,v] of Object.entries(EXTRA)){
  if(!rhymePool[k]) rhymePool[k] = new Set();
  for(const c of v){
    if(!charRhyme[c]){ charRhyme[c]=k; rhymePool[k].add(c); }
    else if(charRhyme[c]===k) rhymePool[k].add(c);
  }
}
const rhymeArr = id => Array.from(rhymePool[id] || []);

/* ---------- 3. 语义角色词库（每词 2 字，保证场景感） ---------- */
const LEX = {
  place: ['庭前','窗前','江上','山中','渡口','客舍','长亭','驿外','小楼','孤城',
          '溪畔','桥边','柳岸','山寺','柴门','村口','塞上','陇头','水边','花间',
          '竹里','松下','楼头','古渡','野径','荒村','官桥','峰顶'],
  time:  ['深夜','黄昏','清晨','薄暮','秋夜','月明','雨后','雪后','日暮','更深',
          '春晓','晚来','夜半','晓来','初秋','残冬'],
  nature:['明月','清风','落叶','寒霜','孤雁','流水','远山','白云','暮雪','飞花',
          '疏钟','渔火','孤舟','大江','芳草','垂柳','黄叶','征帆','寒鸦','晓星',
          '归燕','残霞','暮云','青苔','寒江','空山','野渡','孤烟','落日','碧波'],
  verb:  ['落','照','渡','鸣','满','染','飞','归','来','起','送','隐',
          '过','拂','衔','卷','栖','度','连','锁','含','涌'],
  mod:   ['萧萧','瑟瑟','寥寥','寂寂','苍苍','悠悠','渺渺','淡淡','脉脉',
          '依依','溶溶','迟迟','盈盈','漠漠']
};

/* 韵脚词库：2字词，末字属于对应韵部且 charRhyme 一致 —— 自动校验过滤 */
const RHYME_WORDS_RAW = {
  ang:['秋霜','月光','故乡','大江','远方','愁肠','寒江','清光','白杨','客乡','天长','渺茫'],
  an: ['远山','暮烟','长天','孤帆','客船','炊烟','故园','岁寒','关山','晚烟','水寒','画船'],
  ou: ['江流','客舟','小楼','清秋','离愁','归舟','白鸥','汀洲','孤舟','闲愁','风流','旧游'],
  ing:['晚晴','疏星','钟声','客情','月明','孤影','寒声','空庭','冷清','无声','秋声','离情'],
  ai: ['落梅','燕来','花开','尘埃','古苔','雁来','苍苔','归来','白苔','雁开'],
  u:  ['何处','归路','夜雨','寒露','远树','烟雾','孤树','去处','来路','风雨'],
  ue: ['飞雪','落雪','寒月','孤月','冰雪','冬雪'],
  i:  ['相思','故知','花枝','别离','归期','春枝'],
  ao: ['归巢','晚照','飞鸟','残照','秋高','云涛','寒涛','客袍','离骚','锦涛'],
  en: ['星辰','征人','更深','前尘','离人','行人'],
  ong:['长空','晚风','孤鸿','梦中','秋风','烟笼','晴空']
};
const RHYME_WORDS = {};
for(const [r,ws] of Object.entries(RHYME_WORDS_RAW)){
  RHYME_WORDS[r] = Array.from(new Set(ws.filter(w=>{
    const c = w[w.length-1];
    return w.length===2 && charRhyme[c]===r && rhymePool[r] && rhymePool[r].has(c);
  })));
  if(!RHYME_WORDS[r].length) RHYME_WORDS[r] = rhymeArr(r).filter(c=>c.length===1).map(c=>'寒'+c);
}
const PLAIN_EXTRA = ['归去','心事','天际','云外','画里','深处','来去','行客','人影','别处'];
const plainPool = rid => [...LEX.nature, ...LEX.place, ...PLAIN_EXTRA]
  .filter(w=>!charRhyme[w[w.length-1]] || charRhyme[w[w.length-1]]!==rid);

/* 动词—宾语语义搭配：动词只能接语义合理的对象，避免「柴门飞客舍」这类乱搭配 */
const VERB_OBJECT = {
  '落':['黄叶','落叶','飞花','暮雪','残霞','飞雪','明月','寒霜','落日'],
  '照':['归舟','客舍','庭前','窗前','江上','古渡','柴门','青苔','小楼','孤城'],
  '渡':['孤舟','寒江','江水','野渡','长亭','关山','远山','大河'],
  '鸣':['孤雁','寒鸦','疏钟','归燕','画角'],
  '满':['庭前','小楼','柴门','客舍','江上','空山','孤城','长亭','柳岸'],
  '染':['远山','寒山','芳草','垂柳','黄叶','暮云','长空','碧波'],
  '飞':['孤雁','归燕','寒鸦','落花','飞花','黄叶','暮雪','征帆'],
  '归':['归舟','故园','故乡','柴门','客舍','远山','长亭','旧游'],
  '来':['归燕','清风','归舟','行客','飞花','夜雨','故人'],
  '起':['清风','暮云','孤烟','寒鸦','晓星','征帆','渔火'],
  '送':['归舟','行客','离愁','故人','征帆','落日','秋风','归燕'],
  '隐':['暮云','远山','孤舟','渔火','孤星','寒鸦','晓星'],
  '过':['江上','长亭','柴门','窗前','庭前','野渡','孤城'],
  '拂':['垂柳','青苔','窗前','庭前','柳岸','碧波','长空','客衣','尘埃','微波'],
  '衔':['落日','明月','暮云','远山','孤城','残霞'],
  '卷':['寒霜','暮雪','飞雪','落叶','黄叶','暮云','秋风','飞花'],
  '栖':['寒鸦','孤雁','归燕','疏钟','野渡','孤城'],
  '度':['关山','寒江','长亭','野渡','孤城','远山','玉门'],
  '连':['远山','芳草','碧波','寒江','长空','暮云','孤舟'],
  '锁':['寒烟','暮云','孤城','小楼','庭前','空山','柴门','青苔'],
  '含':['落日','远山','翠柳','芳草','秋霜','烟','情','露'],
  '涌':['大江','寒江','碧波','暮云','飞花','落日']
};
// 韵脚词也可按动词分类
const RHYME_VERB_OBJ = {
  '落':['落梅','飞雪','落雪','冬雪'],
  '照':['月光','清光','客乡','故乡'],
  '渡':['江流','归舟','客舟','汀洲','故园'],
  '鸣':['钟声','秋声','寒声','无声'],
  '满':['秋霜','故园','长天','空庭','小楼'],
  '染':['远山','秋霜','暮烟','清秋','长空','晚风'],
  '飞':['飞雪','孤鸿','归燕','落梅','白鸥'],
  '归':['归舟','故乡','故园','归路','归期','旧游'],
  '来':['燕来','雁来','花开','故人','归期'],
  '起':['晚风','秋风','孤鸿','长空','星辰'],
  '送':['离愁','归舟','客舟','故人','归路'],
  '隐':['孤影','疏星','暮烟','长空','空庭'],
  '过':['客舟','江流','汀洲','小楼','故园'],
  '拂':['垂柳','花枝','晚风','客衣','微波','清光'],
  '衔':['落日','明月','远山','孤城','长空'],
  '卷':['秋霜','飞雪','暮雪','秋风','长空'],
  '栖':['归巢','孤影','寒声','疏星','野渡','孤城'],
  '度':['关山','故园','归路','长空','岁寒'],
  '连':['远山','长天','江流','长空','碧波'],
  '锁':['暮烟','空庭','孤城','清秋','小楼'],
  '含':['秋霜','花枝','春枝','清光','秋声'],
  '涌':['大江','寒江','江流','长空','晚风']
};

/* ---------- 4. 句式模板（槽位 = 语义角色） ---------- */
const T5_RHYME = [
  ['place','verb','rhyme'], ['nature','verb','rhyme'],
  ['time','verb','rhyme'],  ['mod','verb','rhyme']
];
const T5_PLAIN = [
  ['place','verb','plain'], ['nature','verb','plain'],
  ['time','verb','plain'],  ['mod','nature','verb']
];
const T7_RHYME = [
  ['place','nature','verb','rhyme'], ['time','place','verb','rhyme'],
  ['mod','place','verb','rhyme'],   ['nature','verb','place','rhyme']
];
const T7_PLAIN = [
  ['place','nature','verb','plain'], ['time','nature','verb','plain'],
  ['mod','nature','verb','plain'],  ['nature','place','verb','plain']
];

/* ---------- 5. 主题扩展 ---------- */
const TOPIC_EXPAND = {
  '秋':['落叶','寒霜','黄叶','孤雁','暮云','清秋','秋草','秋霜','残霞'],
  '月':['明月','月光','月明','清光','孤月','疏星','夜半'],
  '思':['相思','乡愁','客梦','离愁','故人','归期'],
  '乡':['故乡','归舟','客舍','故园','乡愁','归路','柴门'],
  '春':['飞花','落梅','芳草','垂柳','燕来','花开','春晓'],
  '山':['远山','寒山','空山','白云','山寺','青苔','峰顶'],
  '水':['流水','大江','江流','渡口','孤舟','江上','碧波','野渡'],
  '边':['孤城','征帆','陇头','塞上','寒山','落日'],
  '雪':['暮雪','飞雪','寒雪','雪后','冬雪','寒江'],
  '夜':['深夜','秋夜','夜半','更深','疏星','渔火'],
  '风':['清风','秋风','晚风','长空','飞花','落叶'],
  '花':['飞花','落梅','花开','芳草','垂柳','春晓'],
  '雨':['夜雨','烟雾','风雨','雨后','寒露','青苔'],
  '细':['细雨','微风','轻烟','落花','微雨'],
  '校':['庭前','窗前','小楼','清晨','晓来','书院','学舍','书斋'],
  '园':['庭前','故园','柴门','花间','芳园','小园'],
  '青':['芳草','远山','春草','长空','碧波','青山','青苔'],
  '春':['飞花','落梅','芳草','垂柳','燕来','花开','春晓','春风','新春','春枝'],
  '宵':['深夜','夜半','更深','良宵','春宵'],
  '梦':['客梦','归梦','旧梦','春梦','梦境'],
  '江':['寒江','大江','江流','江上','渡口','孤舟'],
  '天':['长天','长空','远天','碧空','云天'],
  '云':['暮云','白云','孤云','寒云','云影'],
  '星':['疏星','晓星','孤星','星辰','星河'],
  '酒':['美酒','清酒','离觞','酒杯','酌酒'],
  '愁':['离愁','乡愁','闲愁','客愁','愁肠']
};

/* ---------- 6. 工具函数 ---------- */
function rngFrom(seed){
  let s = seed>>>0 || 1;
  return ()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; };
}
function copyLen(line){
  let best = 0;
  for(const p of CORPUS) for(const l of p.l)
    for(let i=0;i<line.length;i++) for(let j=0;j<l.length;j++){
      let k=0; while(i+k<line.length && j+k<l.length && line[i+k]===l[j+k]) k++;
      best=Math.max(best,k);
    }
  return best;
}
function sharedChars(a,b){
  const s=new Set(b.split(''));
  return a.split('').filter(c=>s.has(c)).length;
}
function internalDup(w){
  const s=new Set(); for(const c of w){ if(s.has(c)) return true; s.add(c); } return false;
}
function themeProfile(topic, form){
  const chars = Array.from(new Set((topic||'').replace(/[^\u4e00-\u9fa5]/g,'').split('')));
  const boost = {}, cooc=[];
  const words = chars.flatMap(c=>TOPIC_EXPAND[c]||[]);
  words.forEach(w=>{ for(const c of w) boost[c]=(boost[c]||0)+1; });
  chars.forEach(c=>boost[c]=(boost[c]||0)+2);
  const lines = CORPUS.filter(p=>p.f===form).flatMap(p=>p.l)
    .filter(l=>chars.some(c=>l.includes(c)));
  for(const l of lines){
    const a=Array.from(l);
    for(let i=0;i<a.length;i++) for(let j=i+1;j<a.length;j++){
      boost[a[i]]=(boost[a[i]]||0)+0.5; boost[a[j]]=(boost[a[j]]||0)+0.5;
    }
    for(let k=0;k<a.length-1;k++) cooc.push(a[k]+a[k+1]);
  }
  const freq={}; cooc.forEach(p=>freq[p]=(freq[p]||0)+1);
  const topCooc = Object.entries(freq).sort((a,b)=>b[1]-a[1]).slice(0,10)
    .filter(([p])=>chars.some(c=>p.includes(c))).map(([p,n])=>({pair:p,count:n}));
  return {chars, boost, topCooc, topicWords:new Set(words)};
}

/* ---------- 7. 按模板生成一句 ---------- */
function genLine(ctx, opts){
  const {len, needRhyme, rid, allowRepeat, forbidFirst, maxGlobal=0, relaxCollocation=false} = opts;
  // maxGlobal = 允许与全诗已用字重复的个数（0=整首诗零重复，最严格）
  const rng = ctx.rng;
  const rhymeSet = rhymePool[rid];
  const templates = needRhyme
    ? (len===5?T5_RHYME:T7_RHYME)
    : (len===5?T5_PLAIN:T7_PLAIN);
  const maxAttempts = allowRepeat ? 200 : 260;

  for(let attempt=0; attempt<maxAttempts; attempt++){
    const tpl = templates[Math.floor(rng()*templates.length)];
    const used = new Set();
    const global = ctx.globalChars;             // ★ 全诗已用字（不再只看上一句）
    const parts = [];
    let ok = true;
    let globalRepeats = 0;                       // 本句已用掉的重字额度
    const hitPending = new Set();                // 本句命中的主题字（成功才提交）

    for(let si=0; si<tpl.length; si++){
      const slot = tpl[si];
      let pool;
      // 若前槽是动词，宾语槽按其语义搭配表收窄
      const prevSlot = parts.length && tpl[si-1]==='verb' ? parts[parts.length-1] : null;
      if((slot==='plain'||slot==='nature') && prevSlot && VERB_OBJECT[prevSlot] && !relaxCollocation){
        const base = slot==='plain' ? plainPool(rid) : LEX.nature;
        const linked = VERB_OBJECT[prevSlot].filter(w=>base.includes(w));
        pool = linked;   // 搭配表中无合法词 → 模板作废
      } else if(slot==='rhyme' && prevSlot && RHYME_VERB_OBJ[prevSlot] && !relaxCollocation){
        let linked = RHYME_VERB_OBJ[prevSlot].filter(w=>RHYME_WORDS[rid].includes(w));
        // 放宽：搭配表在本韵无合法词时，从全韵部词库按「末字属于本韵」现筛，
        // 只要末字是韵字即可（古诗中动词宾语本就灵活）
        if(!linked.length){
          linked = RHYME_WORDS[rid].filter(w=>{
            const base = VERB_OBJECT[prevSlot]||[];
            return base.some(b=>b[0]===w[0]||b[1]===w[1]||b.includes(w[1]));
          });
        }
        pool = linked;   // 仍无合法词则模板作废
      } else if(slot==='rhyme') pool = RHYME_WORDS[rid];
      else if(slot==='plain') pool = plainPool(rid);
      else pool = LEX[slot];
      if(!pool || !pool.length){ ok=false; break; }

      const isLast = si===tpl.length-1;
      const isFirst = si===0;
      let cand = pool.filter(w=>{
        if(internalDup(w)) return false;
        if(isFirst && forbidFirst && w[0]===forbidFirst) return false;
        for(const c of w) if(used.has(c)) return false;              // 本句内不重复
        // ★ 全诗去重：统计该词与全诗已用字的重合数
        const gShared = [...w].filter(c=>global.has(c)).length;
        if(!allowRepeat && gShared > maxGlobal - globalRepeats) return false;
        // 严格模式(maxGlobal=0)：整词用过也直接排除（不放行）
        if(!allowRepeat && maxGlobal===0 && ctx.usedWords.has(w)) return false;
        if(isLast){
          const last = w[w.length-1];
          if(needRhyme && !rhymeSet.has(last)) return false;
          if(!needRhyme && charRhyme[last]===rid) return false;
        }
        return true;
      });
      if(!cand.length){ ok=false; break; }

      const weights = cand.map(w=>{
        let weight = 1;
        if(ctx.profile.topicWords.has(w)) weight += 2.5;
        for(const c of ctx.profile.chars) if(w.includes(c)) weight += 1.5;
        // ★ 主题锚定：含「尚未命中的主题字」的词获得强加权，
        //   让主题意象优先落地；命中后从 pendingChars 移除，避免同一字反复占槽
        if(ctx.pendingChars){
          for(const c of w) if(ctx.pendingChars.has(c)) weight += 9;
        }
        if(ctx.usedWords.has(w)) weight *= 0.08;
        const gShared = [...w].filter(c=>global.has(c)).length;
        if(gShared>0) weight *= 0.1;   // 优先选全诗没用过的字
        return weight;
      });
      const total = weights.reduce((a,b)=>a+b,0);
      let r = rng()*total, pick = cand[cand.length-1];
      for(let i=0;i<cand.length;i++){ r-=weights[i]; if(r<=0){ pick=cand[i]; break; } }
      parts.push(pick);
      ctx.usedWords.add(pick);
      for(const c of pick){
        if(global.has(c)) globalRepeats++;
        used.add(c);
        if(ctx.pendingChars && ctx.pendingChars.has(c)) hitPending.add(c); // 待提交
      }
    }
    if(!ok) continue;

    const line = parts.join('');
    if(line.length!==len) continue;
    const last = line[len-1];
    if(needRhyme && !rhymeSet.has(last)) continue;
    if(!needRhyme && charRhyme[last]===rid) continue;
    if(!allowRepeat && globalRepeats>maxGlobal) continue;
    if(!allowRepeat && copyLen(line)>=3) continue;
    // 整句通过全部校验，才把命中的主题字从待定集移除
    if(ctx.pendingChars) for(const c of hitPending) ctx.pendingChars.delete(c);
    return {line, tpl:tpl.join('+')};
  }
  return null;
}

/* ---------- 8. 格律校验 ---------- */
function validate(poem, form, rhymeId){
  const issues = [];
  if(poem.length!==4) issues.push('句数不是四句');
  poem.forEach((l,i)=>{ if(l.length!==form) issues.push(`第${i+1}句字数 ${l.length}≠${form}`); });
  const e2=poem[1]?poem[1].slice(-1):'', e4=poem[3]?poem[3].slice(-1):'';
  const r2=charRhyme[e2], r4=charRhyme[e4];
  const rhymeOK = r2 && r4 && r2===r4;
  if(!rhymeOK) issues.push(`第2/4句韵脚「${e2}」「${e4}」不一致`);
  poem.forEach((l,i)=>{
    const c={}; Array.from(l).forEach(x=>c[x]=(c[x]||0)+1);
    const dup=Object.entries(c).filter(([,n])=>n>=2).map(([x])=>x);
    if(dup.length) issues.push(`第${i+1}句有重字「${dup.join('')}」`);
  });
  // ★ 全诗级去重：统计任何字在整首诗中出现的次数
  const globalCount = {};
  poem.join('').split('').forEach(c=>globalCount[c]=(globalCount[c]||0)+1);
  const repeated = Object.entries(globalCount).filter(([,n])=>n>1).map(([c,n])=>c+'×'+n);
  if(repeated.length) issues.push(`全诗重复用字：${repeated.join(' ')}`);
  return {ok:issues.filter(x=>!x.includes('重字')).length===0, rhymeOK, rhymeId:r2, issues, repeated};
}

/* ---------- 9. 主入口 ---------- */
function generatePoemOnce({topic='', form=5, rhymeId=null, seed=Date.now(), revise=true, mode='collage'}={}){
  const rng = rngFrom(seed);
  const profile = themeProfile(topic, form);
  const loose = mode==='stat';   // 对比模式：放宽相邻句去重与防抄约束
  // pendingChars：本轮尚未进入诗句的主题字，用于锚定，保证主题意象真正落地
  const ctx = {rng, profile, usedWords:new Set(), loose, globalChars:new Set(),
               pendingChars:new Set(profile.chars)};
  const pool = CORPUS.filter(p=>p.f===form);
  let rid = rhymeId && rhymePool[rhymeId] ? rhymeId : pool[Math.floor(rng()*pool.length)].r;
  if(!RHYME_WORDS[rid] || RHYME_WORDS[rid].length<3) rid = 'ang';
  const seeded = profile.chars.length
    ? pool.filter(p=>p.l.some(l=>profile.chars.some(c=>l.includes(c)))) : [];
  const seedPoem = seeded.length ? seeded[Math.floor(rng()*seeded.length)] : pool[Math.floor(rng()*pool.length)];

  let poem = [], trace = [], revisions = [];
  // 渐进严格度：先试全诗零重复(maxGlobal=0)，失败再放宽到 1、2
  // 尝试梯度：① 严格搭配+零重复 → ② 放宽搭配+零重复 → ③ 放宽搭配+1字重复
  const plans = loose
    ? [{mg:2, relax:true}]
    : [{mg:0,relax:false},{mg:0,relax:true},{mg:0,relax:true},{mg:1,relax:true}];
  for(let i=0;i<4;i++){
    const needRhyme = (i===1||i===3);
    let res = null;
    for(const plan of plans){
      res = genLine(ctx,{len:form, needRhyme, rid, allowRepeat:false, maxGlobal:plan.mg, relaxCollocation:plan.relax});
      if(res) break;
    }
    if(!res) res = genLine(ctx,{len:form, needRhyme, rid, allowRepeat:true});
    // 兜底句若与前文重复，手动换词生成不重复的
    let line = res ? res.line : (needRhyme ? '庭前落'+RHYME_WORDS[rid][0] : '秋夜染'+LEX.nature[0]);
    if(!loose){
      for(let fix=0; fix<40; fix++){
        const rep = Object.entries(line.split('').reduce((o,c)=>(o[c]=(o[c]||0)+1,o),{}))
          .filter(([,n])=>n>1).map(([c])=>c);
        const crossDup = [...line].some(c=>ctx.globalChars.has(c));
        if(!rep.length && !crossDup) break;
        const again = genLine(ctx,{len:form, needRhyme, rid, allowRepeat:false, maxGlobal:0, relaxCollocation:true});
        if(!again) break;
        line = again.line;
      }
    }
    poem.push(line);
    for(const c of line) ctx.globalChars.add(c);   // ★ 加入全诗用字集
    trace.push({line:i+1, text:line, seed:res?res.tpl:'兜底', rhyme:needRhyme?(RHYME_LABEL[rid]||rid):'—'});
  }

  if(revise){
    for(let round=0; round<4; round++){
      const check = validate(poem, form, rid);
      const targets = [];
      // ① 全诗重复字：找出重复字所在句，重写（优先）
      if(check.repeated && check.repeated.length){
        const dupChars = check.repeated.map(s=>s[0]);
        poem.forEach((l,i)=>{ if([...l].some(c=>dupChars.includes(c)))
          targets.push({i, why:'全诗重复用字「'+dupChars.join('')+'」，换句避开'}); });
      }
      // ② 照抄
      if(!targets.length) for(let i=0;i<4;i++){
        if(copyLen(poem[i])>=3) targets.push({i, why:'与语料重合 '+copyLen(poem[i])+' 字，避开现成诗句'});
      }
      // ③ 韵脚
      if(!targets.length && !check.rhymeOK) targets.push({i:3, why:'韵脚不一致，重新约束生成'});
      if(!targets.length) break;

      // 去重：同一句只重写一次
      const seen = new Set();
      const unique = targets.filter(t=>{ if(seen.has(t.i)) return false; seen.add(t.i); return true; });
      for(const t of unique.slice(0,4)){
        const i=t.i, oldLine=poem[i];
        const needRhyme=(i===1||i===3);
        // ★ 从零重建全诗用字集：只放其他三句的字，本句旧字全部释放
        ctx.globalChars.clear();
        poem.forEach((l,j)=>{ if(j!==i) for(const c of l) ctx.globalChars.add(c); });
        let res=null;
        for(const plan of [{mg:0,relax:false},{mg:0,relax:true},{mg:0,relax:true},{mg:1,relax:true}]){
          res = genLine(ctx,{len:form, needRhyme, rid, allowRepeat:false, maxGlobal:plan.mg,
                             relaxCollocation:plan.relax, forbidFirst:oldLine[0]});
          if(res) break;
        }
        if(!res) res = genLine(ctx,{len:form, needRhyme, rid, allowRepeat:true});
        if(res && res.line!==oldLine){
          poem[i]=res.line;
          for(const c of res.line) ctx.globalChars.add(c);
          trace[i]={line:i+1, text:res.line, seed:res.tpl, rhyme:needRhyme?(RHYME_LABEL[rid]||rid):'—'};
          revisions.push({round:round+1, line:i+1, from:oldLine, to:res.line, reason:t.why});
        }else{
          for(const c of oldLine) ctx.globalChars.add(c);  // 重写失败，还回去
        }
      }
    }
  }
  const e2=poem[1].slice(-1), fr=charRhyme[e2];
  if(fr && charRhyme[poem[3].slice(-1)]!==fr){
    // 重建用字集（不含第4句），挑一个同韵且不与全诗重复的末字
    const others = new Set();
    poem.slice(0,3).join('').split('').forEach(c=>others.add(c));
    const last3 = poem[3].slice(0,-1);
    for(const c of last3) others.add(c);
    const candidates = rhymeArr(fr).filter(c=>!others.has(c));
    const rep = candidates.length ? candidates[Math.floor(rng()*candidates.length)] : rhymeArr(fr)[0];
    poem[3] = last3 + rep;
    revisions.push({round:9, line:4, from:'（韵脚不合）', to:poem[3], reason:'强制对齐到第 2 句韵部'});
  }

  const check = validate(poem, form, rid);
  const overlaps = poem.map(copyLen);
  const N = form===5?3:5;
  const origScore = overlaps.map(x=>Math.max(0,(x-2)/N));
  const originality = Math.max(0, 1 - origScore.reduce((a,b)=>a+b,0)/poem.length);
  const allChars = new Set(poem.join('').split(''));
  const imagery = profile.chars.filter(c=>allChars.has(c));
  const coverage = profile.chars.length ? imagery.length/profile.chars.length : 0;

  return {
    poem, form, rhymeId:rid, rhymeLabel:RHYME_LABEL[rid]||rid,
    validation:check, trace, revisions, imagery,
    coverage, cooc:profile.topCooc, originality, overlaps,
    seedPoem:seedPoem.l.join('，')
  };
}

/* ---------- 10. 对外入口：保证全诗零重复（失败换种子重试） ---------- */
function poemHasRepeat(poem){
  const seen = new Set();
  for(const c of poem.join('')){ if(seen.has(c)) return true; seen.add(c); }
  return false;
}
function generatePoem(opts={}){
  // 严格模式：生成多个候选，优先挑「主题契合度高 + 无重复 + 原创度高」的
  if(opts.mode!=='stat'){
    const base = opts.seed || Date.now();
    let best = null, bestScore = -Infinity;
    for(let k=0; k<14; k++){
      let cand = generatePoemOnce({...opts, seed: base + k*7919});
      // 若仍有重复字，换种子再试（同一候选内）
      for(let a=1; a<=3 && poemHasRepeat(cand.poem); a++){
        cand = generatePoemOnce({...opts, seed: base + k*7919 + a*104729});
      }
      if(poemHasRepeat(cand.poem)) continue; // 有重复的候选直接淘汰
      // 评分：覆盖率权重最高，其次原创度、无照抄
      const score = cand.coverage*100 + (cand.originality||0)*8 - cand.validation.repeated.length*50;
      if(score > bestScore){ bestScore = score; best = cand; }
    }
    if(best) return best;
    // 极端情况：全部候选都有重复，退回原逻辑
  }
  let r = generatePoemOnce(opts);
  if(opts.mode!=='stat'){
    for(let attempt=1; attempt<=4 && poemHasRepeat(r.poem); attempt++){
      const retried = generatePoemOnce({...opts, seed:(opts.seed||Date.now()) + attempt*7919});
      if(!poemHasRepeat(retried.poem)){ r = retried; break; }
    }
  }
  return r;
}

if(typeof module!=='undefined') module.exports = {generatePoem, validate, CORPUS, RHYME_LABEL, rhymePool, LEX, RHYME_WORDS};
