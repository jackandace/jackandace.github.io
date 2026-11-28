/* TORAMI RUSH v9（還元率から作るBOX）
   ・レートごとに「口数（固定）・希望還元率・最大倍率（内部の指標・非表示）」を決める
   ・S〜D賞に個別の景品（実物カード）を今のガチャと同じ形で登録（交換pt・個数・キリ番）
   ・残りの口は「何かのカード（R／AR／SR／SAR／PSA）」で自動補完して、希望還元率に合わせる → 確定還元率と構成を確認、嫌ならシャッフルし直す
   ・SCOREはレート×0.1刻み（A案：刻みに乗らない景品は警告して入れない）。最小はレート×0.3（最低3連）、最大は最大倍率まで */
(function(){
const ALLR=[500,1000,2000,3000,5000,10000,20000,30000,50000,100000,200000,300000,500000,750000,1000000];
const LS="toraRush.v9";
const NOTICE="表示している還元率は、BOX全体（1周分）の設計値です。BOXはレートごとに用意し、販売開始時に全口をシャッフルしています。販売中のBOXでは上位の景品がすでに排出されている場合があります。一部の景品は、キリ番（決まった順番）で排出されます。完売したBOXは同じ内容で自動的に補充（再販）されます。";
const STYLES={"マイルド":{cap:50,txt:"補完は×5まで。当たりが平らで荒れにくい"},"通常":{cap:100,txt:"補完は×10まで"},"極":{cap:9999,txt:"補完も最大倍率まで使う。ハズレ寄りが増え、上が厚い"}};
const TIERU=[3,5,10,20,30,50,100,200,300,500,1000]; // 補完に使う倍率（単位：×0.1）
const UMIN=3; // 最低3連 → レート×0.3
// 乱数（シード付き：シャッフルし直す＝シードを変える）
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// レートごとの初期値
function defRate(r){return{on:true,style:r>=500000?"極":"通常",N:r<=50000?1000:r<=300000?100:50,tgt:r<=50000?97.5:r<=300000?98:101,max:r<=50000?30:r<=300000?10:5,top:true,seed:1,reg:[]}}
const P=(rank,card,cond,pt,qty,no)=>({rank,card,cond,pt,qty,no:no||0});
function mkGacha(id,charge){const rc={};(charge?[5000]:ALLR).forEach(r=>rc[r]=defRate(r));
  const add=(r,...x)=>{if(rc[r])rc[r].reg.push(P(...x))};
  add(1000,"A","テラパゴス ex SAR","美品",10000,3);add(1000,"B","何かのSR（固定）","美品",3000,10);
  add(5000,"S","リザードン SAR","PSA10",150000,1,800);add(5000,"A","ピカチュウ ex SAR","PSA10",50000,3);add(5000,"B","ナンジャモ SAR","美品",15000,10);
  add(10000,"S","ブラッキー SAR","PSA10",300000,1,700);add(10000,"A","ミュウ ex SAR","PSA10",100000,2);
  add(50000,"S","ルギア V SA","PSA10",1500000,1,900);
  add(100000,"S","マリオピカチュウ","PSA10",1000000,1,80);
  add(1000000,"S","ポケモンイラストレーター","PSA",5000000,1,40);
  if(charge){rc[5000].tgt=99}
  return{id,name:charge?"TORAMI RUSH GOLD":"TORAMI RUSH",charge:!!charge,pub:true,style:"通常",rc}}
// 登録景品のチェック（A案：刻み・範囲）
function regCheck(r,c,p){const U=r/10;if(!(p.pt>0))return"交換ptを入力";if(Math.abs(p.pt/U-Math.round(p.pt/U))>1e-9)return`${fmt(U)}pt刻みにしてください（SCOREはレート×0.1刻み）`;
  const u=Math.round(p.pt/U);if(u<UMIN)return`最小 ${fmt(r*0.3)}pt（最低3連のため）`;if(u>c.max*10)return`最大倍率×${c.max}（${fmt(r*c.max)}pt）を超えています`;
  if(p.no&&(p.no<1||p.no>c.N))return`キリ番は1〜${fmt(c.N)}`;if(p.no&&p.qty!==1)return"キリ番の景品は個数1";return""}
const fmt=v=>Math.round(v).toLocaleString();
// 生成：登録景品＋補完（何かのカード）で、希望還元率に合わせた口の並び（倍率単位×0.1）を作る
function gen(g,r){const c=g.rc[r];const R0=Math.round(c.N*10*c.tgt/100),maxU=c.max*10;const items=[],err=[];let regN=0,regU=0;
  c.reg.forEach((p,i)=>{if(regCheck(r,c,p))return;const u=Math.round(p.pt/(r/10));for(let k=0;k<(p.qty||0);k++){items.push({u,t:"r",i});regN++;regU+=u}});
  let M=c.N-regN,R=R0-regU;if(M<0){err.push("登録景品の個数が口数を超えています");return{items,err,ret:0,regN,fillN:0}}
  if(c.top&&M>0&&!items.some(x=>x.u===maxU)){items.push({u:maxU,t:"f",top:1});M--;R-=maxU}
  if(M===0){return fin()}
  if(R<UMIN*M){err.push(`希望還元率が低すぎます（登録景品だけで ${(regU/c.N/10*100).toFixed(1)}%）`);R=UMIN*M}
  let cap=Math.min(maxU,(STYLES[c.style||g.style]||STYLES["通常"]).cap);const mu=R/M;while(cap<maxU&&mu>cap*0.6)cap=Math.min(maxU,cap*2);
  if(R>maxU*M){err.push("希望還元率が高すぎます（最大倍率の範囲で作れません）");R=maxU*M}
  const T=TIERU.filter(u=>u<=cap);if(!T.includes(cap))T.push(cap);
  // 重み w=u^-a の a を、平均がmuになるように二分探索
  const mean=a=>{let sw=0,su=0;T.forEach(u=>{const w=Math.pow(u,-a);sw+=w;su+=w*u});return su/sw};
  let lo=-4,hi=8;for(let k=0;k<60;k++){const m=(lo+hi)/2;if(mean(m)>mu)lo=m;else hi=m}
  const a=(lo+hi)/2,rnd=rng(c.seed*7919+r);let w=T.map(u=>Math.pow(u,-a)*(0.8+0.4*rnd()));const sw=w.reduce((x,y)=>x+y,0);w=w.map(x=>x/sw);
  const cnt=T.map((u,i)=>Math.floor(w[i]*M));let left=M-cnt.reduce((x,y)=>x+y,0);
  const order=T.map((u,i)=>i).sort((x,y)=>(w[y]*M%1)-(w[x]*M%1));for(let k=0;left>0;k=(k+1)%T.length){cnt[order[k]]++;left--}
  const fil=[];T.forEach((u,i)=>{for(let k=0;k<cnt[i];k++)fil.push(u)});
  // 合計をRにぴったり合わせる：口を隣の倍率へ動かす → 端数は1口で調整
  let diff=R-fil.reduce((x,y)=>x+y,0),guard=0;
  while(diff!==0&&guard++<20000){const j=Math.floor(rnd()*fil.length),u=fil[j],ti=T.indexOf(u);
    if(diff>0){const nu=ti>=0&&ti<T.length-1?T[ti+1]:null;if(nu&&nu-u<=diff){fil[j]=nu;diff-=nu-u;continue}}
    else{const nu=ti>0?T[ti-1]:null;if(nu&&u-nu<=-diff){fil[j]=nu;diff+=u-nu;continue}}
    if(guard>3000){const k=fil.findIndex(x=>x+diff>=UMIN&&x+diff<=cap);if(k>=0){fil[k]+=diff;diff=0}}}
  fil.forEach(u=>items.push({u,t:"f"}));return fin();
  function fin(){const tot=items.reduce((x,y)=>x+y.u,0);return{items,err,ret:tot/(c.N*10),regN,fillN:items.filter(x=>x.t==="f").length,max:Math.max(...items.map(x=>x.u))/10,tot}}}
const TIERS=[[0,"何かのR"],[1000,"何かのAR"],[3000,"何かのSR"],[5000,"何かのSAR"],[10000,"何かのPSA"]];
const tierMin=t=>{const x=t.find(r=>r[1]);return x?x[0]:Infinity};
function defState(){const gs=[mkGacha(1301),mkGacha(1302,true)];return{v:9,psa:{name:"何かのカード",cap:0,fixed:{},tiers:TIERS.map(r=>r.slice()),min:tierMin(TIERS),vals:[]},scnw:[10,10,10,10,10,10,10,10,10,10,6,6],revFake:12,freezeP:25,notice:NOTICE,gachas:gs,boxes:{},rounds:[],hist:[],acc:{}}}
function load(){try{const s=JSON.parse(localStorage.getItem(LS));if(s&&s.v===9&&s.gachas)return s}catch(e){}return defState()}
function save(s){try{localStorage.setItem(LS,JSON.stringify(s))}catch(e){}}
function reset(){try{localStorage.removeItem(LS)}catch(e){}}
const rates=g=>Object.keys(g.rc).map(Number).filter(r=>g.rc[r].on).sort((a,b)=>a-b);
// SCORE → 景品名（何かのR／AR／SR／SAR／PSA、または固定カード）
const psaFor=(st,score)=>score<(st.psa.min||0)?null:score;
const psaName=(st,v)=>{if(st.psa.fixed&&st.psa.fixed[v])return st.psa.fixed[v];let n="";st.psa.tiers.forEach(([f,nm])=>{if(v>=f)n=nm});return n};
// 全レート1周ずつ完売した場合の還元率
function allRet(g){let s=0,p=0;rates(g).forEach(r=>{const x=gen(g,r);s+=g.rc[r].N*r;p+=x.tot*r/10});return s?p/s:0}
// 補完（何かのカード）で出うるSCORE
function allScores(gachas){const m=new Map();gachas.forEach(g=>rates(g).forEach(r=>gen(g,r).items.filter(x=>x.t==="f").forEach(x=>{const sc=Math.round(x.u*r/10);if(!m.has(sc))m.set(sc,[]);m.get(sc).push({g:g.id,r,m:x.u/10})})));return m}
window.RS={ALLR,LS,NOTICE,STYLES,defState,load,save,reset,mkGacha,defRate,gen,regCheck,rates,allRet,allScores,psaFor,psaName,tierMin,rng};
})();
