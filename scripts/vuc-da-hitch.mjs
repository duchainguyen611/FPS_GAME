/**
 * Đo khựng hình lúc chiếu phim ra mắt boss Vượt ải, ở nhịp màn hình thật (có khoá 60 khung/giây).
 *   URL=http://localhost:5317/ node scripts/vuc-da-hitch.mjs
 * AI=5: chỉ đo ải 5 (mặc định 1,3,5,8,10,12).
 * In ra mọi khung trên 25 ms kèm shader, lưới, ảnh mới nạp. PROF=1: thêm hàm nào ăn thời gian. THA=1: bỏ khoá khung (số khung chậm khi đó không đáng tin).
 */
import { chromium } from 'playwright'; 
const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio','--disable-renderer-backgrounding','--disable-background-timer-throttling',...(process.env.THA?['--disable-gpu-vsync','--disable-frame-rate-limit']:[])]});
const p=await b.newPage({viewport:{width:1920,height:1080}}); p.setDefaultTimeout(90000); p.on('pageerror',e=>console.log('LOI',e.stack?.slice(0,300)));
await p.addInitScript(()=>localStorage.setItem('diem-nong-settings',JSON.stringify({quality:'high',voice:'off',music:'off',ambient:'off',volume:0.5,difficulty:'normal'})));
await p.goto((process.env.URL ?? 'http://localhost:5317/')+'play/'); await p.waitForFunction(()=>!!window.__game); await p.click('#tab-fun'); await p.click('#vucda');
for(let q=0;q<3;){const t=Date.now();await p.waitForTimeout(700);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));q=Date.now()-t<1000?q+1:0;}
await p.click('#dm-start'); await p.waitForFunction(()=>window.__game.running&&window.__game.vuc); await p.waitForTimeout(4000);
await p.evaluate(()=>{const g=window.__game;g.paused=false;setInterval(()=>{for(const c of g.chars)if(g.vuc)g.vuc.slot(c).guard=g.time+9;},50);
 window.__m=(secs,f)=>new Promise(done=>{const r=g.renderer,o=[];let l=performance.now(),t0=l,pg=r.info.programs.length,ge=r.info.memory.geometries,tx=r.info.memory.textures,n=0,film='';f?.();const go=(now)=>{const d=now-l,b=g.vuc.boss;n++;if(d>25){const q=[r.info.programs.length,r.info.memory.geometries,r.info.memory.textures];o.push(`khung ${n} lúc ${((now-t0)/1000).toFixed(2)}s: ${d.toFixed(0)} ms | shader +${q[0]-pg} lưới +${q[1]-ge} ảnh +${q[2]-tx} | ${g.vuc.phase} ${b?.state??''} phim ${b?.introT?.toFixed(2)??''}`);} pg=r.info.programs.length;ge=r.info.memory.geometries;tx=r.info.memory.textures;l=now;if(now-t0<secs*1000)requestAnimationFrame(go);else done(o.join('\n')||'không khung nào trên 25 ms');};requestAnimationFrame(go);});});
const cdp=await p.context().newCDPSession(p); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval',{interval:500});
for(const n of (process.env.AI??'1,3,5,8,10,12').split(',').map(Number)){
  await p.evaluate(async n=>{const {BOSS_IDS}=await import('/src/game/vucDa/zodiac.ts');const m=window.__game.vuc;window.__boss=BOSS_IDS[n-1];m.jump(n,BOSS_IDS[n-1]);m.startWave(0);},n); await p.waitForTimeout(1500);
  if(process.env.PROF)await cdp.send('Profiler.start');
  console.log('— phim boss',n,await p.evaluate(()=>window.__boss)); console.log(await p.evaluate(g=>window.__m(g,()=>{const m=window.__game.vuc;m.startStation();m.startBoss();}),+(process.env.GIAY??8.5)));
  if(process.env.PROF){   // đoạn chạy liền không nghỉ dài nhất: tổng thời gian mỗi hàm kể cả hàm con
    const {profile}=await cdp.send('Profiler.stop'),by=new Map(profile.nodes.map(x=>[x.id,x])),up=new Map(); for(const x of profile.nodes)for(const c of x.children??[])up.set(c,x.id);
    let t=0,run=[],best=[],len=0,top=0; profile.samples.forEach((id,i)=>{const d=profile.timeDeltas[i+1]??0;t+=d;if(by.get(id).callFrame.functionName==='(idle)'){run=[];len=0;}else{run.push([id,d]);len+=d;if(len>top){top=len;best=[...run];}}});
    const sum=new Map(); for(const [id,d] of best){const seen=new Set();for(let k=id;k;k=up.get(k)){const f=by.get(k).callFrame,n=f.functionName+' '+f.url.split('/').pop().split('?')[0]+':'+f.lineNumber;if(!seen.has(n)){seen.add(n);sum.set(n,(sum.get(n)??0)+d/1000);}}}
    console.log(`   đoạn dài nhất ${(top/1000).toFixed(0)} ms`); console.log([...sum].sort((a,b)=>b[1]-a[1]).slice(0,26).map(([k,v])=>`   ${v.toFixed(0)} ms ${k}`).join('\n'));}
}
await b.close();
