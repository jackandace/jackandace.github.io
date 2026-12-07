/* TORAMI RUSH v9（還元率から作るBOX）
   ・レートごとに「口数（固定）・希望還元率・最大倍率（内部の指標・非表示）」を決める
   ・S〜D賞に個別の景品（実物カード）を今のガチャと同じ形で登録（交換pt・個数・キリ番）
   ・残りの口は「何かのカード（R／AR／SR／SAR／PSA）」で自動補完して、希望還元率に合わせる → 確定還元率と構成を確認、嫌ならシャッフルし直す
   ・SCOREはレート×0.1刻み（A案：刻みに乗らない景品は警告して入れない）。最小はレート×0.3（最低3連）、最大は最大倍率まで */
(function(){
const ALLR=[500,1000,2000,3000,5000,10000,20000,30000,50000,100000,200000,300000,500000,750000,1000000];
const LS="toraRush.v11";
const NOTICE="表示している還元率は、BOX全体（1周分）の設計値です。BOXはレートごとに用意し、販売開始時に全口をシャッフルしています。販売中のBOXでは上位の景品がすでに排出されている場合があります。一部の景品は、キリ番（決まった順番）で排出されます。完売したレートは、再販まで購入できません。";
const STYLES={"マイルド":{cap:50,txt:"補完は×5まで。当たりが平らで荒れにくい"},"通常":{cap:100,txt:"補完は×10まで"},"荒め":{cap:200,txt:"補完は×20まで（通常と極の間）"},"極":{cap:9999,txt:"補完も最大倍率まで使う。ハズレ寄りが増え、上が厚い"}};
const TIERU=[1,2,3,5,10,20,30,50,100,200,300,500,1000]; // 補完に使う倍率（単位：×0.1）
const UMIN=1; // 12/5：最低1連 → レート×0.1（最低保証10%。ゆうぽんさん・入江さん）
/* 12/7 J4：最低保証をRUSHごとに管理画面①で選べるようにする（g.umin＝レート×0.1の何倍。未設定は1＝レート×0.1） */
const UMINS=[1,2,3,5,10];const um=g=>{const v=Math.round(+((g&&g.umin)||UMIN));return UMINS.includes(v)?v:UMIN};
// 乱数（シード付き：シャッフルし直す＝シードを変える）
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// レートごとの初期値
function defRate(r){return{on:true,style:r>=500000?"極":"通常",N:r<=50000?1000:r<=300000?100:50,tgt:r<=50000?97.5:r<=300000?98:101,max:r<=50000?30:r<=300000?10:5,top:true,seed:1,reg:[]}}
const P=(rank,card,cond,pt,qty,no)=>({rank,card,cond,pt,qty,no:no||0});
// レート別の初期景品（メニュー「レート別 初期景品」で登録。ガチャ作成時にコピーされる）
function defBase(){const base={};ALLR.forEach(r=>base[r]=[]);const add=(r,...x)=>base[r].push(P(...x));
  add(1000,"A","テラパゴス ex SAR","美品",10000,3);add(1000,"B","何かのSR（固定）","美品",3000,10);
  add(5000,"S","リザードン SAR","PSA10",150000,1,800);add(5000,"A","ピカチュウ ex SAR","PSA10",50000,3);add(5000,"B","ナンジャモ SAR","美品",15000,10);
  add(10000,"S","ブラッキー SAR","PSA10",300000,1,700);add(10000,"A","ミュウ ex SAR","PSA10",100000,2);
  add(50000,"S","ルギア V SA","PSA10",1500000,1,900);
  add(100000,"S","マリオピカチュウ","PSA10",1000000,1,80);
  add(1000000,"S","ポケモンイラストレーター","PSA",5000000,1,40);return base}
// v11（12/3 管理画面を簡単に）：景品はRUSHごとに「SCORE帯（from〜to）＋在庫」で持つ（g.prizes）。新規作成時は共通の「初期景品」（st.init）を写す。
// キリ番はレートごとに「何番目・どの景品・交換pt」（g.kiri[r]）。BOXを作る仕組み（rc[r].reg）にはキリ番の口だけを入れる
let PID=1;const mkP=(rank,name,from,to,stock)=>({id:"p"+Date.now().toString(36)+(PID++),rank,name,from,to,stock});
function defInit(){return[mkP("S","リザードン SAR PSA10",250000,300000,1),mkP("A","ピカチュウ ex SAR PSA10",40000,60000,3),mkP("B","ナンジャモ SAR",9000,15000,10)]}
function syncKiri(g){Object.keys(g.rc).forEach(r=>{g.rc[r].reg=((g.kiri||{})[r]||[]).map(k=>{const p=(g.prizes||[]).find(x=>x.id===k.pid);return p?{rank:p.rank,card:p.name,cond:"",pt:k.pt,qty:1,no:k.no,pid:p.id,img:p.img}:null}).filter(Boolean)});return g}
function mkGacha(id,charge,init,initR){const rc={};(charge?[5000]:ALLR).forEach(r=>{rc[r]=defRate(r)});
  if(charge){rc[5000].tgt=99}
  const prizes=(init||defInit()).map(p=>({...p,id:"p"+id+"_"+(PID++)}));const g={id,name:charge?"虎拳ATTACK GOLD":"虎拳ATTACK",charge:!!charge,pub:true,style:"通常",rc,prizes,kiri:{}};if(initR)fromInitR(g,initR).forEach(p=>{p.id="p"+id+"_"+(PID++);prizes.push(p)});
  if(!charge&&prizes[0]&&rc[10000])g.kiri[10000]=[{no:700,pid:prizes[0].id,pt:300000}];
  return syncKiri(g)}
// 当たったSCOREに合う景品（上から順・在庫あり）。take=true なら在庫を1つ減らす（pt交換でも戻さない）
// 12/5：キリ番でまだ出ていない分の在庫は取っておく（通常の口で先に出し切って、キリ番の時に在庫が無い、を防ぐ）
function kiriHeld(st,g){const h={};Object.entries((st&&st.boxes)||{}).forEach(([k,b])=>{if(k.split(":")[0]!==String(g.id)||b.status==="soldout"||!b.meta)return;for(let i=b.pos||0;i<b.meta.length;i++){const m=b.meta[i];if(m>=0&&b.regs&&b.regs[m]&&b.regs[m].pid)h[b.regs[m].pid]=(h[b.regs[m].pid]||0)+1}});
  /* 12/5夜：まだBOXが作られていないレートのキリ番も取り置きに数える（管理画面の④・商品一覧・払い出しで同じ結果にするため） */
  Object.entries(g.kiri||{}).forEach(([r,ks])=>{const b=st&&st.boxes&&st.boxes[g.id+":"+r];if(b||!g.rc[r]||!g.rc[r].on)return;(ks||[]).forEach(k=>{if(k.pid)h[k.pid]=(h[k.pid]||0)+1})});return h}
/* 12/7 J3（じぇい：共通景品だけレート別S〜D）：共通景品の「初期景品」はレート×S〜Dで登録（st.initR={レート:[{rank,name,stock}]}）。
   RUSHを作ると、そのレート専用の景品（p.r＝レート）としてRUSHの②に入る。SCORE帯はそのRUSHの最大倍率からランクの区切りで自動
   （S＝最大倍率の口／A＝最大の1/2以上／B＝1/5以上／C＝×1以上／D＝×1未満）。p.r のある景品はそのレートでしか出ない */
const okR=(p,r)=>p.r==null||r==null||+p.r===+r;
function rankBand(r,max,rank,g){const U=r/10,M=r*max,up=x=>Math.ceil(x/U-1e-9)*U,lo={S:M,A:up(M/2),B:up(M/5),C:r,D:U*um(g)}[rank],hi={S:M,A:M-U,B:up(M/2)-U,C:up(M/5)-U,D:r-U}[rank];return lo!=null&&hi>=lo?[Math.round(lo),Math.round(hi)]:null}
function defInitR(){const b=defBase(),o={};Object.keys(b).forEach(r=>{if(b[r].length)o[r]=b[r].map(x=>({rank:x.rank,name:(x.card+" "+(x.cond||"")).trim(),stock:x.qty}))});return o}
function fromInitR(g,initR){const out=[];Object.entries(initR||{}).forEach(([r,L])=>{const c=g.rc[r];if(!c)return;(L||[]).forEach(x=>{if(!x.name)return;const bd=rankBand(+r,c.max,x.rank,g);if(!bd)return;out.push({...mkP(x.rank,x.name,bd[0],bd[1],x.stock),r:+r,auto:1,img:x.img})})});return out}
function pickPrize(g,score,take,st,r){const held=kiriHeld(st,g);for(const p of (g.prizes||[])){if(p.name&&okR(p,r)&&score>=p.from&&score<=p.to&&(p.stock==null||p.stock-(held[p.id]||0)>0)){if(take&&p.stock!=null)p.stock--;return p}}return null}
// 平均継続数（目安）：各口の倍率から、シナリオごとのゲーム数の範囲（プレイ画面と同じ）で見積もる
const SCNG=[[8,12],[6,10],[5,8],[8,12],[4,6],[4,7],[6,10],[5,8],[6,10],[3,5],[4,10],[4,10]];
function avgGames(st,g,r){const x=gen(g,r);const w=(st.scnw||[]).map((v,i)=>SCNG[i]?v:0);const sw=w.reduce((a,b)=>a+b,0)||1;let tot=0;
  x.items.forEach(it=>{const u=it.u,gmin=Math.max(1,Math.ceil(u/20)),gmax=Math.min(20,u);let e=0;SCNG.forEach((gr,i)=>{if(!w[i])return;let m;if(gmin>gr[1])m=Math.min(gmax,gmin+4.5);else{let s=0,n=0;for(let k=gr[0];k<=gr[1];k++){s+=Math.min(Math.max(k,gmin),gmax);n++}m=s/n}e+=w[i]*m});tot+=e/sw});
  return x.items.length?tot/x.items.length:0}
// 登録景品のチェック（A案：刻み・範囲）
function regCheck(r,c,p,g){const M0=um(g);const U=r/10;if(!(p.pt>0))return"交換ptを入力";if(Math.abs(p.pt/U-Math.round(p.pt/U))>1e-9)return`${fmt(U)}pt刻みにしてください（SCOREはレート×0.1刻み）`;
  const u=Math.round(p.pt/U);if(u<M0)return`最小 ${fmt(r*0.1*M0)}pt（最低保証 レート×${(M0/10).toFixed(1)} のため）`;if(u>c.max*10)return`最大倍率×${c.max}（${fmt(r*c.max)}pt）を超えています`;
  if(p.no&&(p.no<1||p.no>c.N))return`キリ番は1〜${fmt(c.N)}`;if(p.no&&p.qty!==1)return"キリ番の景品は個数1";return""}
const fmt=v=>Math.round(v).toLocaleString();
// 生成：登録景品＋補完（何かのカード）で、希望還元率に合わせた口の並び（倍率単位×0.1）を作る
function gen(g,r){const c=g.rc[r],M0=um(g);const R0=Math.round(c.N*10*c.tgt/100),maxU=c.max*10;const items=[],err=[];let regN=0,regU=0;
  c.reg.forEach((p,i)=>{if(regCheck(r,c,p,g))return;const u=Math.round(p.pt/(r/10));for(let k=0;k<(p.qty||0);k++){items.push({u,t:"r",i});regN++;regU+=u}});
  let M=c.N-regN,R=R0-regU;if(M<0){err.push("登録景品の個数が口数を超えています");return{items,err,ret:0,regN,fillN:0}}
  if(c.top&&M>0&&!items.some(x=>x.u===maxU)){items.push({u:maxU,t:"f",top:1});M--;R-=maxU}
  if(M===0){return fin()}
  if(R<M0*M){err.push(`希望還元率が低すぎます（登録景品だけで ${(regU/c.N/10*100).toFixed(1)}%）`);R=M0*M}
  let cap=Math.min(maxU,(STYLES[c.style||g.style]||STYLES["通常"]).cap);const mu=R/M;while(cap<maxU&&mu>cap*0.6)cap=Math.min(maxU,cap*2);
  if(R>maxU*M){err.push("希望還元率が高すぎます（最大倍率の範囲で作れません）");R=maxU*M}
  const T=TIERU.filter(u=>u<=cap&&u>=M0);if(!T.includes(cap))T.push(cap);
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
    if(guard>3000){const k=fil.findIndex(x=>x+diff>=M0&&x+diff<=cap);if(k>=0){fil[k]+=diff;diff=0}}}
  fil.forEach(u=>items.push({u,t:"f"}));return fin();
  function fin(){const tot=items.reduce((x,y)=>x+y.u,0);return{items,err,ret:tot/(c.N*10),regN,fillN:items.filter(x=>x.t==="f").length,max:Math.max(...items.map(x=>x.u))/10,tot}}}
const TIERS=[[0,"何かのR"],[1000,"何かのAR"],[3000,"何かのSR"],[5000,"何かのSAR"],[10000,"何かのPSA"]];
const tierMin=t=>{const x=t.filter(r=>r[1]||(r[2]&&r[2].length)).map(r=>r[0]);return x.length?Math.min(...x):Infinity};
// 12/3 pt別 景品登録：帯＝[from, 表示名, 候補[], to]。to=null は上限なし。帯が重なった時は幅の狭い帯を優先（1点だけの帯で特定のptを指定できる）。
// 旧データ（fromだけの帯／ptごとの固定カード）は読み込み時にこの形へ直す
function normPsa(st){const P=st.psa;P.tiers=P.tiers||[];P.tiers.sort((a,b)=>a[0]-b[0]);
  P.tiers.forEach((t,i)=>{if(!t[2]||!t[2].length)t[2]=t[1]?[{name:t[1],stock:null,pri:1}]:[];if(t.length<4){const nx=P.tiers.slice(i+1).find(x=>x[0]>t[0]);t[3]=nx?nx[0]-1:null}});
  Object.keys(P.fixed||{}).forEach(k=>{const n=P.fixed[k],v=+k;if(n){const sk=(P.fstock||{})[k];P.tiers.push([v,n,[{name:n,stock:sk==null?null:sk,pri:1}],v])}});P.fixed={};P.fstock={};
  P.tiers.sort((a,b)=>a[0]-b[0]||((a[3]==null?Infinity:a[3])-(b[3]==null?Infinity:b[3])));P.min=tierMin(P.tiers);return st}
function defState(){const base={},init=defInit(),initR=defInitR();const gs=[mkGacha(1301,false,init,initR),mkGacha(1302,true,init,initR)];return{v:9,base,init,initR,psa:{name:"何かのカード",cap:0,fixed:{},tiers:TIERS.map(r=>r.slice()),min:tierMin(TIERS),vals:[]},scnw:[10,10,10,10,10,10,10,10,10,10,0,0],revFake:0,freezeP:0,reviveP:10,revV:2,chTxt:10,chSnd:10,notice:NOTICE,showStock:false,gachas:gs,boxes:{},rounds:[],hist:[],acc:{}}}
function load(){try{const s=JSON.parse(localStorage.getItem(LS));if(s&&s.v===9&&s.gachas&&s.base){if(s.revV!==2){s.reviveP=10;s.revV=2} /* 12/3：復活の初期値を10%に（保存済みの設定も一度だけ10%に直す。その後は管理画面の値を使う） */s.init=s.init||defInit();s.initR=s.initR||defInitR();s.gachas.forEach(g=>{g.prizes=g.prizes||[];g.kiri=g.kiri||{}});tick(s);normPsa(s);return s}}catch(e){}return normPsa(defState())}
function save(s){try{localStorage.setItem(LS,JSON.stringify(s))}catch(e){}}
function reset(){try{localStorage.removeItem(LS)}catch(e){}}
const rates=g=>Object.keys(g.rc).map(Number).filter(r=>g.rc[r].on).sort((a,b)=>a-b);
// SCORE → 景品名（何かのR／AR／SR／SAR／PSA、または固定カード）
const psaFor=(st,score)=>score<(st.psa.min||0)?null:score;
const psaName=(st,v)=>{const c=tierCands(st,v);return c.length?c[0].name:""};
// v10 追加①：補完カードの候補を帯ごとに複数持てる（保険）。候補＝{name,img,stock(null=無制限),pri}。帯の [min,name] は互換のため残し、候補が無ければ name を使う
const tierW=t=>(t[3]==null?Infinity:t[3])-t[0];
const tierOf=(st,v)=>{let t=null;st.psa.tiers.forEach(x=>{if(v>=x[0]&&(x[3]==null||v<=x[3])&&(!t||tierW(x)<tierW(t)))t=x});return t};
const tiersOf=(st,v)=>st.psa.tiers.filter(x=>v>=x[0]&&(x[3]==null||v<=x[3])).sort((a,b)=>tierW(a)-tierW(b));
// 候補の並び：幅の狭い帯の候補（優先順）→ 重なっている広い帯の候補。狭い帯が全部在庫切れなら広い帯の景品に回る
const tierCands=(st,v)=>tiersOf(st,v).flatMap(t=>((t[2]&&t[2].length)?t[2]:(t[1]?[{name:t[1],stock:null,pri:1}]:[])).filter(c=>c.name).slice().sort((a,b)=>(a.pri||99)-(b.pri||99)));
// 払い出し先を決める：固定カード（在庫あり）→ 帯の候補（優先順・在庫あり）→ 無ければ null（ポイントのみ）。take=true なら在庫を1減らす
function pickFiller(st,v,take){st.psa.fixed=st.psa.fixed||{};st.psa.fstock=st.psa.fstock||{};
  const fx=st.psa.fixed[v];if(fx){const sk=st.psa.fstock[v];if(sk==null||sk>0){if(take&&sk!=null)st.psa.fstock[v]=sk-1;return{name:fx,fixed:true}}}
  for(const c of tierCands(st,v)){if(c.stock==null||c.stock>0){if(take&&c.stock!=null)c.stock=c.stock-1;return{name:c.name,img:c.img||null,fixed:false}}}
  return null}
// 全レート1周ずつ完売した場合の還元率
function allRet(g){let s=0,p=0;rates(g).forEach(r=>{const x=gen(g,r);s+=g.rc[r].N*r;p+=x.tot*r/10});return s?p/s:0}
// 補完（何かのカード）で出うるSCORE
function allScores(gachas){const m=new Map();gachas.forEach(g=>rates(g).forEach(r=>gen(g,r).items.filter(x=>x.t==="f").forEach(x=>{const sc=Math.round(x.u*r/10);if(!m.has(sc))m.set(sc,[]);m.get(sc).push({g:g.id,r,m:x.u/10})})));return m}
// BOX：生成結果をシャッフル → キリ番の景品はその番目。景品の中身はBOXに写しておく（販売中に設定を変えても、そのBOXは変わらない）
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function newBox(g,r,prev){const c=g.rc[r];const all=gen(g,r).items.map(x=>({...x}));
  const kir=all.filter(x=>x.t==="r"&&c.reg[x.i].no>0&&c.reg[x.i].no<=all.length).sort((a,b)=>c.reg[a.i].no-c.reg[b.i].no);const rest=shuffle(all.filter(x=>!kir.includes(x)));
  kir.forEach(x=>rest.splice(c.reg[x.i].no-1,0,x));const kmap={};kir.forEach(x=>kmap[c.reg[x.i].no]=c.reg[x.i].card);
  return{r,k:g.id+":"+r,gid:g.id+":"+r,status:"selling",round:prev?prev.round+1:1,items:rest.map(x=>x.u),meta:rest.map(x=>x.t==="r"?x.i:-1),regs:c.reg.map(p=>({rank:p.rank,card:p.card,cond:p.cond,pt:p.pt,img:p.img,pid:p.pid})),ret:gen(g,r).ret,
    pos:0,sold:0,paid:0,worst:0,topOut:false,max:Math.max(...rest.map(x=>x.u)),done:prev?prev.done+1:0,start:Date.now(),kiri:kir.map(x=>c.reg[x.i].no),kmap}}
// 再販予約の時刻が来たBOXを新しい中身で再販
function tick(s){let ch=false;Object.entries(s.boxes||{}).forEach(([k,b])=>{if(b.status==="soldout"&&b.resaleAt&&Date.now()>=b.resaleAt){const [gid,r]=k.split(":");const g=s.gachas.find(x=>String(x.id)===gid);if(g&&g.rc[r]){s.boxes[k]=newBox(g,+r,b);ch=true}}});return ch}
function resale(s,g,r){const k=g.id+":"+r;s.boxes[k]=newBox(g,r,s.boxes[k])}
// 購入できるか：完売したBOXは再販まで買えない
const status=(s,g,r)=>{const b=(s.boxes||{})[g.id+":"+r];return !b?"before":b.status||"selling"};
// 景品の画像：登録した画像（なければ仮のカード画像）
function cardImg(p){if(p&&p.img)return p.img;const col={S:"#d4a017",A:"#e0457b",B:"#3b82f6",C:"#10b981",D:"#8b5cf6"}[p&&p.rank]||"#64748b";const nm=String(p&&p.card||"").replace(/[<&>"]/g,"");
  const svg=`<svg xmlns='http://www.w3.org/2000/svg' width='150' height='210' viewBox='0 0 150 210'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${col}'/><stop offset='1' stop-color='#1e1b2e'/></linearGradient></defs><rect x='3' y='3' width='144' height='204' rx='10' fill='url(#g)' stroke='#fff' stroke-opacity='.5' stroke-width='2'/><rect x='14' y='30' width='122' height='110' rx='6' fill='#fff' fill-opacity='.15'/><text x='75' y='92' font-size='34' text-anchor='middle' fill='#fff' fill-opacity='.8' font-family='sans-serif' font-weight='900'>${p&&p.rank||""}</text><text x='75' y='22' font-size='11' text-anchor='middle' fill='#fff' font-family='sans-serif' font-weight='700'>${(p&&p.cond)||""}</text><text x='75' y='165' font-size='12' text-anchor='middle' fill='#fff' font-family='sans-serif' font-weight='700'>${nm.slice(0,11)}</text><text x='75' y='182' font-size='12' text-anchor='middle' fill='#fff' font-family='sans-serif' font-weight='700'>${nm.slice(11,22)}</text><text x='75' y='200' font-size='9' text-anchor='middle' fill='#fff' fill-opacity='.7' font-family='sans-serif'>仮の画像</text></svg>`;
  return"data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg)}
/* 12/5夜：景品に固定のランクは持たせない。ランクは「当たった口」で決める（じぇいさん）。
   S＝そのレートで設定した最大倍率の口／A＝最大の1/2以上／B＝最大の1/5以上／C＝×1以上／D＝×1未満（区切りはたたき台） */
const RANKS=["S","A","B","C","D"];
function slotRank(u,mxU){if(u>=mxU-1e-6)return"S";if(u>=mxU/2)return"A";if(u>=mxU/5)return"B";if(u>=10)return"C";return"D"}
/* 空いたランクは詰める（例：最大×30で「最大の1/2〜最大」の口が無い時は、S賞の次をA賞にする）。そのレートの設定（口の並び）から決めるので、販売中に表記は変わらない */
const _rm={};function rankMap(g,r){const c=g.rc[r];const key=g.id+":"+r+":"+JSON.stringify(c)+":"+JSON.stringify((g.kiri||{})[r]||[]);if(_rm[key])return _rm[key];
  const mx=c.max*10,have=new Set(gen(g,r).items.map(x=>slotRank(x.u,mx)));have.add("S");const m={};let i=0;RANKS.forEach(k=>{if(have.has(k))m[k]=RANKS[i++]});RANKS.forEach(k=>{if(!m[k])m[k]=RANKS[Math.min(i,4)]});return _rm[key]=m}
function rankOf(g,r,score){const c=g&&g.rc&&g.rc[r];if(!c)return"";return rankMap(g,r)[slotRank(score*10/r,c.max*10)]}
function rankMin(g,r,k){const m=g.rc[r].max*r;return k==="S"?m:k==="A"?m/2:k==="B"?m/5:k==="C"?r:0}
/* 各レートの最大賞（S）：最大倍率の口のSCOREで出る景品（登録景品 → 補完カードの順）と、S以上のキリ番 */
function sPrizes(g,r,st){const c=g.rc[r];const v=r*c.max;const held=kiriHeld(st,g);
  const reg=(g.prizes||[]).filter(p=>p.name&&okR(p,r)&&v>=p.from&&v<=p.to).map(p=>({name:p.name,img:p.img,left:p.stock==null?null:Math.max(0,p.stock-(held[p.id]||0))}));
  const fx=st.psa.fixed&&st.psa.fixed[v];const fill=fx?[{name:fx,fixed:true}]:tierCands(st,v).map(x=>({name:x.name,img:x.img,left:x.stock==null?null:x.stock}));
  const kiri=((g.kiri||{})[r]||[]).filter(k=>k.pt>=v&&!regCheck(r,c,{pt:k.pt,qty:1,no:k.no},g)).map(k=>{const p=(g.prizes||[]).find(x=>x.id===k.pid);return{name:p?p.name:"（未選択）",no:k.no,pt:k.pt}});
  return{v,reg,fill,kiri}}
window.RS={okR,rankBand,defInitR,fromInitR,um,UMINS,RANKS,slotRank,rankOf,rankMap,rankMin,sPrizes,kiriHeld,cardImg,newBox,tick,resale,status,defBase,ALLR,LS,NOTICE,STYLES,defState,load,save,reset,mkGacha,defRate,gen,regCheck,rates,allRet,allScores,psaFor,psaName,tierMin,rng,tierCands,pickFiller,tierOf,normPsa,defInit,syncKiri,pickPrize,avgGames,mkP};
})();
