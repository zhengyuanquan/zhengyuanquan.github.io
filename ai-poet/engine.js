/* ============================================================
 * AI 诗人 · 统计语言模型引擎（纯 JS，无依赖）
 * ------------------------------------------------------------
 * 原理：以内置唐诗语料训练字符级 n-gram（二元/三元）统计模型，
 * 在「字数、押韵、主题意象」约束下逐字采样生成绝句，
 * 再做形式检查与生成后修订（BIPro 式 iterate & revise）。
 * 这是教材 30 章所说「统计法 + 共现关系」的真实实现，
 * 不是调用大模型 API。
 * ============================================================ */

/* ---------- 1. 内置唐诗语料（五绝 / 七绝，公共领域） ---------- */
const CORPUS = [
  // 五言绝句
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
  {f:5, r:'i',   l:['春种一粒粟','秋收万颗子','四海无闲田','农夫犹饿死']},
  {f:5, r:'u',   l:['松下问童子','言师采药去','只在此山中','云深不知处']},
  {f:5, r:'ai',  l:['小娃撑小艇','偷采白莲回','不解藏踪迹','浮萍一道开']},
  {f:5, r:'u',   l:['绿蚁新醅酒','红泥小火炉','晚来天欲雪','能饮一杯无']},
  {f:5, r:'ai',  l:['墙角数枝梅','凌寒独自开','遥知不是雪','为有暗香来']},
  {f:5, r:'ang', l:['迟日江山丽','春风花草香','泥融飞燕子','沙暖睡鸳鸯']},
  {f:5, r:'ing', l:['远看山有色','近听水无声','春去花还在','人来鸟不惊']},
  {f:5, r:'a',   l:['解落三秋叶','能开二月花','过江千尺浪','入竹万竿斜']},
  {f:5, r:'an',  l:['国破山河在','城春草木深','感时花溅泪','恨别鸟惊心']},
  {f:5, r:'ang', l:['空山新雨后','天气晚来秋','明月松间照','清泉石上流']},
  {f:5, r:'an',  l:['山中何所有','岭上多白云','只可自怡悦','不堪持赠君']},
  {f:5, r:'i',   l:['君自故乡来','应知故乡事','来日绮窗前','寒梅著花未']},
  // 七言绝句
  {f:7, r:'an',  l:['两个黄鹂鸣翠柳','一行白鹭上青天','窗含西岭千秋雪','门泊东吴万里船']},
  {f:7, r:'an',  l:['朝辞白帝彩云间','千里江陵一日还','两岸猿声啼不住','轻舟已过万重山']},
  {f:7, r:'ing', l:['李白乘舟将欲行','忽闻岸上踏歌声','桃花潭水深千尺','不及汪伦送我情']},
  {f:7, r:'an',  l:['日照香炉生紫烟','遥看瀑布挂前川','飞流直下三千尺','疑是银河落九天']},
  {f:7, r:'ou',  l:['故人西辞黄鹤楼','烟花三月下扬州','孤帆远影碧空尽','唯见长江天际流']},
  {f:7, r:'ai',  l:['天门中断楚江开','碧水东流至此回','两岸青山相对出','孤帆一片日边来']},
  {f:7, r:'a',   l:['远上寒山石径斜','白云生处有人家','停车坐爱枫林晚','霜叶红于二月花']},
  {f:7, r:'un',  l:['清明时节雨纷纷','路上行人欲断魂','借问酒家何处有','牧童遥指杏花村']},
  {f:7, r:'ong', l:['千里莺啼绿映红','水村山郭酒旗风','南朝四百八十寺','多少楼台烟雨中']},
  {f:7, r:'ing', l:['银烛秋光冷画屏','轻罗小扇扑流萤','天阶夜色凉如水','卧看牵牛织女星']},
  {f:7, r:'an',  l:['秦时明月汉时关','万里长征人未还','但使龙城飞将在','不教胡马度阴山']},
  {f:7, r:'u',   l:['寒雨连江夜入吴','平明送客楚山孤','洛阳亲友如相问','一片冰心在玉壶']},
  {f:7, r:'an',  l:['青海长云暗雪山','孤城遥望玉门关','黄沙百战穿金甲','不破楼兰终不还']},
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
  {f:7, r:'an',  l:['暮云收尽溢清寒','银汉无声转玉盘','此生此夜不长好','明月明年何处看']},
  {f:7, r:'ong', l:['横看成岭侧成峰','远近高低各不同','不识庐山真面目','只缘身在此山中']},
  {f:7, r:'i',   l:['水光潋滟晴方好','山色空蒙雨亦奇','欲把西湖比西子','淡妆浓抹总相宜']},
  {f:7, r:'i',   l:['荷尽已无擎雨盖','菊残犹有傲霜枝','一年好景君须记','最是橙黄橘绿时']},
  {f:7, r:'an',  l:['黑云翻墨未遮山','白雨跳珠乱入船','卷地风来忽吹散','望湖楼下水如天']},
  {f:7, r:'an',  l:['千锤万凿出深山','烈火焚烧若等闲','粉骨碎身浑不怕','要留清白在人间']},
  {f:7, r:'ing', l:['咬定青山不放松','立根原在破岩中','千磨万击还坚劲','任尔东西南北风']},
  {f:7, r:'an',  l:['九州生气恃风雷','万马齐喑究可哀','我劝天公重抖擞','不拘一格降人才']},
  {f:7, r:'u',   l:['春城无处不飞花','寒食东风御柳斜','日暮汉宫传蜡烛','轻烟散入五侯家']}
];

/* ---------- 2. 韵律表：从语料自动归纳 + 人工补充 ---------- */
const RHYME_LABEL = {
  ang:'ang（江阳）', ao:'ao（豪）', ou:'ou（尤侯）', ue:'üe（月）',
  i:'i（支）', an:'an（寒山）', en:'en（庚）', u:'u（虞）', ai:'ai（灰佳）',
  ing:'ing（庚青）', a:'a（麻）', un:'un（文）', ong:'ong（东）', ui:'ui（微）',
  ei:'ei（微）', in:'in（真）'
};
const rhymePool = {};   // id -> Set of chars
const charRhyme = {};   // char -> id
for(const p of CORPUS){
  if(!rhymePool[p.r]) rhymePool[p.r] = new Set();
  [1,3].forEach(i=>{
    const c = p.l[i][p.l[i].length-1];
    rhymePool[p.r].add(c);
    if(!charRhyme[c]) charRhyme[c] = p.r;   // 后出现的韵字不覆盖先出现的
  });
}
// 补充常见同韵字（按现代韵母分组，帮助生成更自然）
const EXTRA = {
  ang:'光霜乡长黄觞苍茫香阳台场', ao:'晓鸟少草早老高涛刀', ou:'流楼愁秋舟游留柔头愁',
  ue:'绝灭雪月别', i:'时迟诗知枝思丝辞', an:'山还前天年边烟闲船', en:'辰人尘身',
  u:'图吴无处去路树暮', ai:'开来回苔才', ing:'声情明星生明城', a:'花家斜茶',
  un:'纷魂村君云', ong:'红风中同空', ui:'杯催回', ei:'飞肥稀', in:'新春人寻深'
};
for(const [k,v] of Object.entries(EXTRA)){
  if(!rhymePool[k]) rhymePool[k] = new Set();
  for(const c of v){
    if(!charRhyme[c]){ charRhyme[c]=k; rhymePool[k].add(c); }
    else if(rhymePool[k] && rhymePool[k].has(c)) { /* already */ }
    else if(charRhyme[c]===k) rhymePool[k].add(c);
  }
}
const rhymeArr = id => Array.from(rhymePool[id] || []);

/* ---------- 3. n-gram 统计模型 ---------- */
function buildModel(form){
  const bi = {}, tri = {}, begin = {}, all = {};
  const lines = CORPUS.filter(p=>p.f===form).flatMap(p=>p.l);
  for(const line of lines){
    begin[line[0]] = (begin[line[0]]||0)+1;
    for(let i=0;i<line.length;i++){
      const c=line[i];
      all[c]=(all[c]||0)+1;
      const n=line[i+1];
      if(n){ (bi[c] ||= {})[n]=(bi[c][n]||0)+1; }
      const n2=line[i+2];
      if(n && n2){ const k=c+n; (tri[k] ||= {})[n2]=(tri[k][n2]||0)+1; }
    }
    // 句尾补一个结束标记，方便学习收束
    const end=line[line.length-1];
    (bi[end] ||= {})['␣']=(bi[end]['␣']||0)+1;
  }
  return {bi,tri,begin,all,lines};
}
const MODEL5 = buildModel(5), MODEL7 = buildModel(7);

function weightedPick(dist, keys, rng, forbid){
  const arr = keys || Object.keys(dist);
  const weights = arr.map(k=>{
    if(forbid && forbid.has(k)) return 0;
    let w = dist[k] || 0;
    return w>0 ? w : 0;
  });
  const total = weights.reduce((a,b)=>a+b,0);
  if(total<=0) return null;
  let r = rng()*total;
  for(let i=0;i<arr.length;i++){ r-=weights[i]; if(r<=0) return arr[i]; }
  return arr[arr.length-1];
}

/* 主题意象：找出语料中与主题字共现最多的字 */
function themeProfile(topic, form){
  const chars = Array.from(new Set((topic||'').replace(/[^\u4e00-\u9fa5]/g,'').split('')));
  const model = form===5?MODEL5:MODEL7;
  const boost = {}, cooc = [];
  if(chars.length){
    for(const line of model.lines){
      if(!chars.some(c=>line.includes(c))) continue;
      const a = Array.from(line);
      for(let i=0;i<a.length;i++) for(let j=i+1;j<a.length;j++){
        boost[a[i]]=(boost[a[i]]||0)+1; boost[a[j]]=(boost[a[j]]||0)+1;
      }
      for(let k=0;k<a.length-1;k++) cooc.push(a[k]+a[k+1]);
    }
  }
  const freq = {}; cooc.forEach(p=>freq[p]=(freq[p]||0)+1);
  const topCooc = Object.entries(freq).sort((a,b)=>b[1]-a[1]).slice(0,10)
    .filter(([p])=>chars.some(c=>p.includes(c)))
    .map(([p,n])=>({pair:p,count:n}));
  return {chars, boost, topCooc};
}

/* 防抄工具：当前句末尾 N 字是否与语料中任何句子连续重合 */
function tailCopied(tail, lines){
  if(tail.length < 2) return false;
  for(const l of lines) if(l.includes(tail)) return true;
  return false;
}

/* 生成一句：在长度、韵脚、避免重字、避免抄袭约束下逐字采样 */
function genLine(ctx, opts){
  const {model, profile, rng} = ctx;
  const {len, needRhyme, rhymeId, forbidEnd, seedLine, keepPrefix=0, forbidStart=null} = opts;
  const N = len===5 ? 3 : 4;   // 连续重合达到 N 字即视为照抄，禁止（允许 2 字常用词）
  const rhymeSet = rhymeId ? rhymePool[rhymeId] : null;
  let line = '';
  // 起始字：优先用主题字 / 语料句首
  const starts = Object.keys(model.begin);
  let first = null;
  // 起始字：优先用主题意象字（真正原创的开头），而非照搬种子句首字
  if(profile.chars.length && rng()<0.6){
    const c = profile.chars[Math.floor(rng()*profile.chars.length)];
    if(model.all[c] && (!forbidStart || !forbidStart.has(c))) first = c;
  }
  if(!first){
    const pool = forbidStart ? starts.filter(s=>!forbidStart.has(s)) : starts;
    first = weightedPick(model.begin, pool.length?pool:starts, rng);
  }
  line = first || '月';

  const maxBoost = Math.max(1, ...Object.values(profile.boost));
  const startPos = line.length;   // 前缀已占位，从其后继续
  for(let pos=startPos; pos<len; pos++){
    const last = line[line.length-1];
    const prev = line.length>=2 ? line[line.length-2]+last : null;
    const dist = {};
    const merge = (d,w)=>{ for(const [k,v] of Object.entries(d||{})) dist[k]=(dist[k]||0)+v*w; };
    merge(prev && model.tri[prev] ? model.tri[prev] : null, 0.35);  // 大幅降权：不再成段复刻
    merge(model.bi[last] ? model.bi[last] : null, 1.0);
    // 主题偏置
    for(const k of Object.keys(dist)) if(profile.boost[k]) dist[k] += 3.2*profile.boost[k]/maxBoost;

    let keys = Object.keys(dist).filter(k=>k!=='␣');
    if(pos===len-1){
      if(needRhyme && rhymeSet) keys = keys.filter(k=>rhymeSet.has(k));
      else {
        keys = keys.filter(k=>!charRhyme[k] || charRhyme[k]!==rhymeId);
        if(forbidEnd) keys = keys.filter(k=>!forbidEnd.has(k));
      }
      if(!keys.length) keys = needRhyme && rhymeSet ? rhymeArr(rhymeId) : starts;
    }
    // 避免本句内重复字
    const seen = new Set(line.split(''));
    const fresh = keys.filter(k=>!seen.has(k));
    if(fresh.length) keys = fresh;
    // ★ 防抄约束：排除会造成与语料连续 N 字重合的候选
    const original = keys.filter(k=>!tailCopied(line.slice(-(N-1))+k, model.lines));
    if(original.length) keys = original;
    // 若全部候选都会撞车，退而求其次：只要求末尾 2 字不撞
    else {
      const less = keys.filter(k=>!tailCopied(line.slice(-1)+k, model.lines));
      if(less.length) keys = less;
    }
    let next = weightedPick(dist, keys, rng) || keys[Math.floor(rng()*keys.length)] || '风';
    // 硬性兜底：押韵句末字必须属于目标韵部，绝不能被防抄规则破坏
    if(pos===len-1 && needRhyme && rhymeSet && !rhymeSet.has(next)){
      const valid = (keys.length?keys:rhymeArr(rhymeId)).filter(k=>rhymeSet.has(k));
      if(valid.length) next = valid[Math.floor(rng()*valid.length)];
      else next = rhymeArr(rhymeId)[Math.floor(rng()*rhymeArr(rhymeId).length)];
    }
    line += next;
  }
  return line;
}

/* ---------- 4. 形式检查与修订 ---------- */
function validate(poem, form, rhymeId){
  const issues = [];
  if(poem.length!==4) issues.push('句数不是四句');
  poem.forEach((l,i)=>{ if(l.length!==form) issues.push(`第${i+1}句字数 ${l.length}≠${form}`); });
  const e2=poem[1]?poem[1].slice(-1):'', e4=poem[3]?poem[3].slice(-1):'';
  const r2=charRhyme[e2], r4=charRhyme[e4];
  const rhymeOK = r2 && r4 && r2===r4;
  if(!rhymeOK) issues.push(`第2/4句韵脚「${e2}」「${e4}」不一致`);
  // 重复字检测（一句内）
  poem.forEach((l,i)=>{
    const c={}; Array.from(l).forEach(x=>c[x]=(c[x]||0)+1);
    const dup=Object.entries(c).filter(([,n])=>n>=2).map(([x])=>x);
    if(dup.length) issues.push(`第${i+1}句有重字「${dup.join('')}」`);
  });
  return {ok:issues.filter(x=>!x.includes('重字')).length===0, rhymeOK, rhymeId:r2, issues};
}

/* ---------- 5. 主入口 ---------- */
function generatePoem({topic='', form=5, rhymeId=null, seed=Date.now(), revise=true, mode='collage'}={}){
  const rng = (()=>{ let s = seed>>>0 || 1; return ()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; }; })();
  const model = form===5?MODEL5:MODEL7;
  const profile = themeProfile(topic, form);
  const pool = CORPUS.filter(p=>p.f===form);
  let rid = rhymeId && rhymePool[rhymeId] ? rhymeId : pool[Math.floor(rng()*pool.length)].r;
  if(!rhymePool[rid] || rhymePool[rid].size<3) rid = pool[0].r;

  // 找带主题字的种子句
  const seeded = profile.chars.length ? pool.filter(p=>p.l.some(l=>profile.chars.some(c=>l.includes(c)))) : [];
  const seedPoem = seeded.length ? seeded[Math.floor(rng()*seeded.length)] : pool[Math.floor(rng()*pool.length)];

  const ctx = {model, profile, rng};
  const keepPrefix = mode==='collage' ? 1 : 0;   // 拼贴法只借一个意象开头，不照搬原句
  let poem = [];
  const trace = [];
  for(let i=0;i<4;i++){
    const needRhyme = (i===1||i===3);
    const forbidEnd = i===2 ? rhymePool[rid] : null;
    // 种子句：优先挑与主题相关且韵脚符合的句子
    let seedLine = seedPoem.l[i];
    const candidates = seeded.length ? seeded : pool;
    const fit = candidates.filter(p=>{
      const last = p.l[i][form-1];
      return needRhyme ? charRhyme[last]===rid : !charRhyme[last] || charRhyme[last]!==rid;
    });
    if(fit.length && rng()<0.8){
      const scored = fit.map(p=>({p, score:profile.chars.filter(c=>p.l[i].includes(c)).length + rng()*0.5}));
      scored.sort((a,b)=>b.score-a.score);
      seedLine = scored[0].p.l[i];
    }
    const line = genLine(ctx,{
      len:form, needRhyme, rhymeId:needRhyme?rid:null, forbidEnd,
      seedLine, keepPrefix
    });
    poem.push(line);
    trace.push({line:i+1, text:line, seed:seedLine, rhyme:needRhyme?RHYME_LABEL[rid]:'—'});
  }

  // 生成后修订：问题句（格律/重字/照抄）重新生成，最多三轮
  const N = form===5 ? 3 : 4;
  const copyLen = line => {
    let best = 0;
    for(const p of CORPUS) for(const l of p.l)
      for(let i=0;i<line.length;i++) for(let j=0;j<l.length;j++){
        let k=0; while(i+k<line.length && j+k<l.length && line[i+k]===l[j+k]) k++;
        best=Math.max(best,k);
      }
    return best;
  };
  const revisions = [];
  if(revise){
    for(let round=0; round<3; round++){
      const check = validate(poem, form, rid);
      const copied = poem.map(copyLen);
      const targets = [];
      // 照抄的句子优先重写
      poem.forEach((l,i)=>{ if(copied[i]>=N) targets.push({i, why:'与语料重合 '+copied[i]+' 字，避开现成诗句'}); });
      if(!targets.length){
        const badIdx = [1,3].filter(i=>!check.rhymeOK);
        badIdx.forEach(i=>targets.push({i, why:'韵脚不合，重新约束生成'}));
      }
      if(!targets.length) poem.forEach((l,i)=>{
        const c={}; Array.from(l).forEach(x=>c[x]=(c[x]||0)+1);
        if(Object.values(c).some(n=>n>=2)) targets.push({i, why:'句内重字，换字重写'});
      });
      if(!targets.length) break;
      for(const t of targets.slice(0,3)){
        const i = t.i, oldLine = poem[i];
        const needRhyme = i===1||i===3;
        poem[i] = genLine(ctx,{len:form, needRhyme, rhymeId:needRhyme?rid:null,
          forbidEnd:i===2?rhymePool[rid]:null,
          forbidStart:new Set([oldLine[0]])});  // 禁止同样的开头，避免重写撞车
        revisions.push({round:round+1, line:i+1, from:oldLine, to:poem[i], reason:t.why});
      }
    }
  }
  // 最终兜底：若第 4 句韵脚仍不合，强制替换为同韵字（保证 100% 押韵）
  const e2 = poem[1].slice(-1);
  const finalR = charRhyme[e2];
  if(finalR && charRhyme[poem[3].slice(-1)]!==finalR){
    const pool = rhymeArr(finalR).filter(c=>!poem[3].includes(c));
    const pick = (pool.length?pool:rhymeArr(finalR))[Math.floor(rng()*((pool.length?pool:rhymeArr(finalR)).length))];
    poem[3] = poem[3].slice(0,-1) + (pick||poem[3].slice(-1));
    revisions.push({round:9, line:4, from:'（韵脚不合）', to:poem[3], reason:'强制对齐到第 2 句韵部'});
  }
  const check = validate(poem, form, rid);
  // 原创度指标：与语料最大连续重合字的平均值（越低越原创）
  const overlaps = poem.map(copyLen);
  // 2 字双字词视为正常（现代汉语也这么用），从 3 字起才算抄袭风险
  const origScore = overlaps.map(x=>Math.max(0,(x-2)/(form===5?3:5)));
  const originality = Math.max(0, 1 - origScore.reduce((a,b)=>a+b,0)/poem.length);
  // 意象覆盖率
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

if(typeof module!=='undefined') module.exports = {generatePoem, validate, CORPUS, RHYME_LABEL, rhymePool};
