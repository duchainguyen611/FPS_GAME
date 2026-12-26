/**
 * Đo khựng hình lúc vào ải, phim ra mắt và phim chết của boss Vực Đá, ở nhịp màn hình thật (có khoá 60 khung/giây).
 *   URL=http://localhost:5317/ node scripts/vuc-da-hitch.mjs
 * AI=5: chỉ đo ải 5 (mặc định 2,3,5).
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
for(const n of (process.env.AI??'2,3,5').split(',').map(Number)){
  console.log('— vào ải',n); console.log(await p.evaluate(n=>window.__m(2.5,()=>{const m=window.__game.vuc;m.attempt=0;m.phase='wave';m.enterStage(n,true);}),n));
  if(process.env.PROF)await cdp.send('Profiler.start');
  console.log('— phim boss',n); console.log(await p.evaluate(n=>window.__m(n===5?10.5:8,()=>window.__game.vuc.startBoss()),n));
  if(process.env.PROF){const {profile}=await cdp.send('Profiler.stop');const self=new Map(),by=new Map(profile.nodes.map(x=>[x.id,x]));profile.samples.forEach((s,i)=>{const x=by.get(s),k=x.callFrame.functionName+' '+x.callFrame.url.split('/').pop().split('?')[0]+':'+x.callFrame.lineNumber;self.set(k,(self.get(k)??0)+profile.timeDeltas[i]/1000);});console.log([...self].sort((a,b)=>b[1]-a[1]).slice(0,9).map(([k,v])=>`   ${v.toFixed(0)} ms ${k}`).join('\n'));}
  await p.evaluate(()=>window.__game.vuc.boss.skipIntro());
  console.log('— phim chết',n);console.log(await p.evaluate(n=>window.__m(n===5?8:4,()=>{const b=window.__game.vuc.boss;b.state='ready';b.hurt(1e9);}),n));
}
await b.close();
