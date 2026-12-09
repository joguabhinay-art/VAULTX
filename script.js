const BINANCE_REST="https://data-api.binance.vision/api/v3";
const BINANCE_WS="wss://data-stream.binance.vision:443/ws/!ticker_1d@arr";
const home=document.getElementById("homeCoins"), market=document.getElementById("marketCoins");
const search=document.getElementById("coinSearch"), more=document.getElementById("loadMoreButton");
const coinNames={BTC:"Bitcoin",ETH:"Ethereum",BNB:"BNB",XRP:"XRP",SOL:"Solana",TRX:"TRON",DOGE:"Dogecoin",ADA:"Cardano",AVAX:"Avalanche",LINK:"Chainlink",DOT:"Polkadot",LTC:"Litecoin",BCH:"Bitcoin Cash",ATOM:"Cosmos",ETC:"Ethereum Classic",XLM:"Stellar",NEAR:"NEAR Protocol",APT:"Aptos",SUI:"Sui",TON:"Toncoin",SHIB:"Shiba Inu",UNI:"Uniswap",AAVE:"Aave",FIL:"Filecoin",ICP:"Internet Computer",ALGO:"Algorand",VET:"VeChain",HBAR:"Hedera",OP:"Optimism",ARB:"Arbitrum",PEPE:"Pepe",WIF:"dogwifhat",RENDER:"Render",FET:"Artificial Superintelligence",INJ:"Injective",SEI:"Sei",TIA:"Celestia",MKR:"Maker",EOS:"EOS",XMR:"Monero",ZEC:"Zcash",DASH:"Dash",KAVA:"Kava",GRT:"The Graph",SAND:"The Sandbox",MANA:"Decentraland",AXS:"Axie Infinity",THETA:"Theta Network",RUNE:"THORChain",JUP:"Jupiter",BONK:"Bonk",FLOKI:"FLOKI",CRV:"Curve DAO",SNX:"Synthetix",DYDX:"dYdX",COMP:"Compound",ENS:"Ethereum Name Service",PENDLE:"Pendle",ONDO:"Ondo",ENA:"Ethena",TAO:"Bittensor",QNT:"Quant",EGLD:"MultiversX",IOTA:"IOTA",XTZ:"Tezos",NEO:"NEO",ZIL:"Zilliqa",CHZ:"Chiliz", "1INCH":"1inch"};
let coins=[], allMarketCoins=[], coinById=new Map(), trending=[], positions=[], page=1, filter="all", query="", busy=false, positionView="open", marketView="market", marketSocket=null, reconnectDelay=1500, marketRefreshQueued=false, marketConnected=false, lastMarketSort=0;
const usd=n=>n==null?"—":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",minimumFractionDigits:n<1?4:2,maximumFractionDigits:n<1?6:2}).format(n);
const pct=n=>n==null?"—":(n>0?"+":"")+Number(n).toFixed(2)+"%";
function row(c,priority=false){const el=document.createElement("div");el.className="coin-row";el.dataset.coinId=c.id;el.tabIndex=0;el.setAttribute("role","button");el.setAttribute("aria-label","Open "+c.name+" trading chart");const who=document.createElement("div");who.className="coin-identity";const img=document.createElement("img");img.className="coin-logo";img.alt=c.name+" logo";img.decoding="async";img.loading=priority?"eager":"lazy";img.fetchPriority=priority?"high":"auto";img.src=c.image;img.onerror=()=>{if(img.dataset.genericFallback!=="1"){img.dataset.genericFallback="1";img.src="https://cdn.jsdelivr.net/npm/cryptocurrency-icons@0.18.1/128/color/generic.png";return}const mark=document.createElement("span");mark.className="coin-logo-fallback";mark.textContent=String(c.baseSymbol||c.symbol||"?").slice(0,3);img.replaceWith(mark)};const names=document.createElement("div");names.className="coin-name";const title=document.createElement("strong");title.textContent=c.name;const ticker=document.createElement("small");ticker.textContent=c.symbol;names.append(title,ticker);who.append(img,names);const price=document.createElement("div");price.className="coin-price";price.textContent=usd(c.current_price);const change=document.createElement("div");change.className="coin-change "+(Number(c.price_change_percentage_24h)>=0?"positive":"negative");change.textContent=pct(c.price_change_percentage_24h);el.append(who,price,change);return el}
function updateCoinRow(el,c){
  const price=el.querySelector(".coin-price");if(price)price.textContent=usd(c.current_price);
  const change=el.querySelector(".coin-change");if(change){change.className="coin-change "+(Number(c.price_change_percentage_24h)>=0?"positive":"negative");change.textContent=pct(c.price_change_percentage_24h)}
  const logo=el.querySelector(".coin-logo");if(logo&&c.image&&logo.dataset.logoUrl!==c.image){logo.dataset.logoUrl=c.image;logo.dataset.genericFallback="0";logo.src=c.image}
}
function render(target,list){
  if(!list.length){target.replaceChildren();const e=document.createElement("div");e.className="empty-state";e.textContent="No matching Binance USDT markets found.";target.append(e);return}
  const current=Array.from(target.querySelectorAll(".coin-row"));
  const sameOrder=current.length===list.length&&current.every((el,i)=>el.dataset.coinId===list[i].id);
  const existing=new Map(current.map(el=>[el.dataset.coinId,el]));
  const fragment=document.createDocumentFragment();
  list.forEach((c,index)=>{
    let el=existing.get(c.id);
    if(el){existing.delete(c.id);updateCoinRow(el,c)}
    else el=row(c,index<20);
    if(!sameOrder)fragment.append(el);
  });
  if(!sameOrder)target.replaceChildren(fragment);
}
function renderPositions(){
  const host=document.getElementById("positionsList");
  const list=positions.filter(p=>positionView==="open"?!p.closed:!!p.closed);
  host.replaceChildren();
  if(!list.length){const empty=document.createElement("div");empty.className="position-empty";const icon=document.createElement("div");icon.className="empty-icon";icon.textContent="↗";const title=document.createElement("strong");title.textContent=positionView==="open"?"No open positions yet":"No trade history yet";const note=document.createElement("p");note.textContent="Your executed trades will appear here with entry price, current price and profit or loss.";empty.append(icon,title,note);host.append(empty);return}
  list.forEach(p=>{const card=document.createElement("article");card.className="position-card";const top=document.createElement("div");top.className="position-top";const coin=document.createElement("div");coin.className="position-coin";const name=document.createElement("span");name.textContent=(p.symbol||"").toUpperCase()+" / USD";coin.append(name);const side=document.createElement("span");side.className="position-side"+(p.side==="SHORT"?" short":"");side.textContent=p.side||"LONG";coin.append(side);const pnl=document.createElement("div");pnl.className="position-pnl "+(Number(p.pnl)>=0?"positive":"negative");pnl.textContent=usd(p.pnl);const percent=document.createElement("small");percent.textContent=pct(p.pnlPercent);pnl.append(percent);top.append(coin,pnl);const metrics=document.createElement("div");metrics.className="position-metrics";[["Entry Price",usd(p.entryPrice)],["Current Price",usd(p.currentPrice)],["Size",String(p.size||"—")],["Status",p.closed?"Closed":"Open"]].forEach(([label,value])=>{const item=document.createElement("div");item.className="position-metric";const l=document.createElement("span");l.textContent=label;const v=document.createElement("strong");v.textContent=value;item.append(l,v);metrics.append(item)});card.append(top,metrics);host.append(card)});
}
function draw(){
  render(home,coins.slice(0,15));
  const positionsMode=marketView==="positions";
  document.getElementById("marketScreen").classList.toggle("positions-mode",positionsMode);
  document.querySelectorAll(".market-view-tab").forEach(b=>b.classList.toggle("active",b.dataset.marketView===marketView));
  document.getElementById("positionSwitch").hidden=!positionsMode;document.getElementById("positionsList").hidden=!positionsMode;document.getElementById("coinSearch").hidden=positionsMode;document.getElementById("filterRow").hidden=positionsMode;document.getElementById("marketColumns").hidden=positionsMode;market.hidden=positionsMode;more.hidden=positionsMode||filter==="trending"||!!query;document.querySelector(".data-note").hidden=positionsMode;
  if(positionsMode){renderPositions();return}
  let list=[...coins];
  if(filter==="gainers")list.sort((a,b)=>(b.price_change_percentage_24h??-Infinity)-(a.price_change_percentage_24h??-Infinity));
  if(filter==="losers")list.sort((a,b)=>(a.price_change_percentage_24h??Infinity)-(b.price_change_percentage_24h??Infinity));
  if(filter==="trending")list=list.slice(0,20);
  if(query)list=list.filter(c=>c.name.toLowerCase().includes(query)||c.symbol.toLowerCase().includes(query));
  render(market,list);more.hidden=filter==="trending"||!!query||page*100>=allMarketCoins.length;
}
function setMarketStatus(message,connected=false){const el=document.getElementById("marketDataStatus");if(el)el.textContent=message;marketConnected=connected}
function toCoin(t){
  if(!t||typeof t!=="object")return null;
  // Binance REST /ticker/24hr uses long field names; the WebSocket ticker uses short names.
  const symbol=String(t.symbol??t.s??"").toUpperCase();
  if(!symbol.endsWith("USDT"))return null;
  const base=symbol.slice(0,-4);
  if(!base||/(UP|DOWN|BULL|BEAR)$/.test(base))return null;
  const price=Number(t.lastPrice??t.c);
  const open=Number(t.openPrice??t.o);
  const high=Number(t.highPrice??t.h);
  const low=Number(t.lowPrice??t.l);
  const volume=Number(t.quoteVolume??t.q);
  if(!Number.isFinite(price)||price<=0||!Number.isFinite(volume))return null;
  const change=Number(t.priceChangePercent??t.P);
  const iconBase=base.toLowerCase();
  const image="https://cdn.jsdelivr.net/npm/cryptocurrency-icons@0.18.1/128/color/generic.png";
  return {id:symbol,name:coinNames[base]||base,symbol:iconBase,baseSymbol:base,image,current_price:price,price_change_percentage_24h:Number.isFinite(change)?change:(Number.isFinite(open)&&open>0?((price-open)/open)*100:null),high_24h:Number.isFinite(high)?high:null,low_24h:Number.isFinite(low)?low:null,total_volume:volume,quoteVolume:volume,binanceSymbol:symbol};
}

const coinLogoAliases={FET:["Artificial Superintelligence Alliance","Fetch.ai"],RNDR:["Render"],MATIC:["Polygon"],FTM:["Fantom"],XBT:["Bitcoin"]};
const logoCacheKey="vaultx-cmc-logos-v1";
const normalizeAssetName=value=>String(value||"").toLowerCase().replace(/[^a-z0-9]/g,"");
function applyLogoMetadata(payload){
  const data=payload&&payload.data;if(!data||typeof data!=="object")return;
  Object.entries(data).forEach(([symbol,entries])=>{
    const list=Array.isArray(entries)?entries:[entries];
    const wanted=allMarketCoins.filter(c=>c.baseSymbol===symbol);
    wanted.forEach(coin=>{
      const acceptedNames=[coin.name,...(coinLogoAliases[coin.baseSymbol]||[])].map(normalizeAssetName);
      const match=list.find(item=>item&&item.logo&&acceptedNames.includes(normalizeAssetName(item.name)));
      if(!match)return;
      coin.image=String(match.logo).replace("/64x64/","/128x128/");
      [home,market].forEach(host=>{
        if(!host)return;
        host.querySelectorAll(".coin-row").forEach(el=>{if(el.dataset.coinId===coin.id)updateCoinRow(el,coin)});
      });
      if(selectedCoin&&selectedCoin.id===coin.id){
        const icon=document.getElementById("chartCoinIcon");
        icon.style.backgroundImage="url('"+coin.image+"')";
        icon.style.backgroundSize="cover";
        icon.style.color="transparent";
      }
    });
  });
}
async function loadCoinLogos(){
  const symbols=[...new Set(allMarketCoins.map(c=>c.baseSymbol))];if(!symbols.length)return;
  let cached={};
  try{const saved=JSON.parse(localStorage.getItem(logoCacheKey)||"{}");if(saved&&saved.savedAt>Date.now()-7*86400000)cached=saved.logos||{}}catch(error){}
  Object.entries(cached).forEach(([symbol,items])=>{
    const coin=allMarketCoins.find(c=>c.baseSymbol===symbol);if(!coin||!Array.isArray(items))return;
    const accepted=[coin.name,...(coinLogoAliases[symbol]||[])].map(normalizeAssetName);
    const match=items.find(item=>item&&item.logo&&accepted.includes(normalizeAssetName(item.name)));
    if(match)coin.image=String(match.logo).replace("/64x64/","/128x128/");
  });
  draw();
  const missing=symbols.filter(symbol=>!cached[symbol]);
  for(let start=0;start<missing.length;start+=80){
    const batch=missing.slice(start,start+80);
    try{
      const url="https://pro-api.coinmarketcap.com/public-api/v2/cryptocurrency/info?symbol="+encodeURIComponent(batch.join(","));
      const response=await fetch(url,{headers:{Accept:"application/json"},cache:"force-cache"});
      if(!response.ok)throw Error("Coin logo metadata request failed: "+response.status);
      const payload=await response.json();
      if(payload.status&&payload.status.error_code)throw Error(payload.status.error_message||"Coin logo metadata unavailable");
      const data=payload.data||{};
      Object.entries(data).forEach(([symbol,items])=>{cached[symbol]=Array.isArray(items)?items:[items]});
      applyLogoMetadata(payload);
      try{localStorage.setItem(logoCacheKey,JSON.stringify({savedAt:Date.now(),logos:cached}))}catch(error){}
    }catch(error){console.warn("VAULTX coin logo metadata batch unavailable",error);break}
  }
  applyLogoMetadata({data:cached});
}

function applyTicker(t){
  const coin=toCoin(t);if(!coin)return;
  const existing=coinById.get(coin.id);
  if(existing)Object.assign(existing,coin);
  else{coinById.set(coin.id,coin);allMarketCoins.push(coin)}
}
function refreshVisibleMarket(){
  if(marketRefreshQueued)return;marketRefreshQueued=true;
  setTimeout(()=>{
    marketRefreshQueued=false;
    const now=Date.now();
    if(now-lastMarketSort>=10000){
      allMarketCoins.sort((a,b)=>(b.quoteVolume||0)-(a.quoteVolume||0));
      coins=allMarketCoins.slice(0,page*100);lastMarketSort=now;draw();
    }else{
      const visibleIds=new Set();
      [home,market].forEach(host=>{
        if(!host||host.hidden)return;
        host.querySelectorAll(".coin-row").forEach(el=>{
          const coin=coinById.get(el.dataset.coinId);
          if(coin){updateCoinRow(el,coin);visibleIds.add(coin.id)}
        });
      });
    }
    if(selectedCoin){const fresh=coinById.get(selectedCoin.id);if(fresh){selectedCoin=fresh;updateChartMarketStats(fresh)}}
  },1000);
}
async function loadBinanceMarket(){
  setMarketStatus("Connecting to live Binance market data…");
  try{
    const response=await fetch(BINANCE_REST+"/ticker/24hr");
    if(!response.ok)throw Error("Binance market request failed: "+response.status);
    const data=await response.json();
    allMarketCoins=data.map(toCoin).filter(Boolean).sort((a,b)=>(b.quoteVolume||0)-(a.quoteVolume||0));coinById.clear();allMarketCoins.forEach(c=>coinById.set(c.id,c));lastMarketSort=Date.now();
    if(!allMarketCoins.length)throw Error("No Binance USDT spot markets returned");
    page=1;coins=allMarketCoins.slice(0,100);draw();
    loadCoinLogos();
    setMarketStatus("Live Binance Spot feed · USDT≈USD · connecting stream",false);
    connectBinanceStream();
  }catch(error){console.error(error);setMarketStatus("Binance live market unavailable. Please retry later.",false);home.textContent="Live market temporarily unavailable. Please try again.";market.textContent="Live market temporarily unavailable. Please try again."}
}
function connectBinanceStream(){
  try{
    marketSocket=new WebSocket(BINANCE_WS);
    marketSocket.onopen=()=>{reconnectDelay=1500;setMarketStatus("LIVE · Binance Spot · USDT≈USD",true)};
    marketSocket.onmessage=event=>{
      try{const payload=JSON.parse(event.data);if(Array.isArray(payload)){payload.forEach(applyTicker)}else if(payload.data&&Array.isArray(payload.data)){payload.data.forEach(applyTicker)}refreshVisibleMarket()}catch(error){console.warn("Invalid Binance ticker update",error)}
    };
    marketSocket.onerror=()=>setMarketStatus("Reconnecting to Binance live feed…",false);
    marketSocket.onclose=()=>{setMarketStatus("Reconnecting to Binance live feed…",false);const delay=reconnectDelay;reconnectDelay=Math.min(reconnectDelay*2,30000);setTimeout(connectBinanceStream,delay)};
  }catch(error){console.error(error);setMarketStatus("Binance live feed connection failed.",false);setTimeout(connectBinanceStream,reconnectDelay)}
}
async function loadMore(){if(busy)return;busy=true;more.disabled=true;more.textContent="Loading…";try{page++;coins=allMarketCoins.slice(0,page*100);draw();more.textContent=page*100<allMarketCoins.length?"Load more coins":"All available markets loaded";more.disabled=page*100>=allMarketCoins.length}catch(error){page=Math.max(1,page-1);more.textContent="Try again";console.error(error)}finally{busy=false}}
function screen(name){document.querySelectorAll(".screen").forEach(s=>s.classList.remove("active"));document.getElementById(name+"Screen").classList.add("active");document.querySelectorAll(".nav-button").forEach(b=>b.classList.toggle("active",b.dataset.screen===name));window.scrollTo({top:0,behavior:"smooth"})}
document.querySelectorAll(".nav-button").forEach(b=>b.addEventListener("click",()=>screen(b.dataset.screen)));
document.getElementById("viewAllButton").addEventListener("click",()=>screen("market"));
document.getElementById("marketScreen").addEventListener("click",e=>{const tab=e.target.closest("[data-market-view]");if(tab){marketView=tab.dataset.marketView;draw();return}const b=e.target.closest("[data-filter]");if(!b)return;filter=b.dataset.filter;document.querySelectorAll("#filterRow .filter-chip").forEach(x=>x.classList.toggle("active",x===b));draw()});
search.addEventListener("input",e=>{query=e.target.value.trim().toLowerCase();draw()});more.addEventListener("click",loadMore);
document.getElementById("positionSwitch").addEventListener("click",e=>{const b=e.target.closest("[data-position-view]");if(!b)return;positionView=b.dataset.positionView;document.querySelectorAll(".position-tab").forEach(x=>x.classList.toggle("active",x===b));renderPositions()});
const backdrop=document.getElementById("menuBackdrop");document.getElementById("menuButton").addEventListener("click",()=>backdrop.classList.add("open"));document.getElementById("closeMenu").addEventListener("click",()=>backdrop.classList.remove("open"));backdrop.addEventListener("click",e=>{if(e.target===backdrop)backdrop.classList.remove("open")});

function initEarth3D(){
  const host=document.getElementById("earth3d");
  if(!host||!window.THREE){console.warn("3D globe could not load: Three.js unavailable");return}
  const THREE=window.THREE;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(38,1,.1,100);
  camera.position.z=4.2;
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.setSize(host.clientWidth,host.clientHeight,false);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000,0);
  host.replaceChildren(renderer.domElement);
  const globe=new THREE.Group();scene.add(globe);
  const geometry=new THREE.SphereGeometry(1.35,96,96);
  const loader=new THREE.TextureLoader();
  loader.setCrossOrigin("anonymous");
  loader.load("https://threejs.org/examples/textures/planets/earth_atmos_2048.jpg",texture=>{
    texture.colorSpace=THREE.SRGBColorSpace;
    const material=new THREE.MeshPhongMaterial({map:texture,shininess:12,specular:new THREE.Color(0x24466b)});
    globe.add(new THREE.Mesh(geometry,material));
  },undefined,error=>console.warn("Earth texture failed to load",error));
  const ambient=new THREE.AmbientLight(0x9bbce8,1.45);scene.add(ambient);
  const sun=new THREE.DirectionalLight(0xffffff,2.4);sun.position.set(-3,2,4);scene.add(sun);
  const rim=new THREE.Mesh(new THREE.SphereGeometry(1.39,64,64),new THREE.MeshBasicMaterial({color:0x258ce8,transparent:true,opacity:.12,side:THREE.BackSide}));
  globe.add(rim);
  let dragging=false,lastX=0,lastY=0,velocity=.003;
  renderer.domElement.addEventListener("pointerdown",e=>{dragging=true;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId)});
  renderer.domElement.addEventListener("pointermove",e=>{if(!dragging)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;globe.rotation.y+=dx*.008;globe.rotation.x=Math.max(-.8,Math.min(.8,globe.rotation.x+dy*.005));velocity=dx*.0008;lastX=e.clientX;lastY=e.clientY});
  const stopDrag=()=>{dragging=false};renderer.domElement.addEventListener("pointerup",stopDrag);renderer.domElement.addEventListener("pointercancel",stopDrag);
  const resize=()=>{const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false)};
  if("ResizeObserver" in window){new ResizeObserver(resize).observe(host)}else{window.addEventListener("resize",resize)}
  const animate=()=>{requestAnimationFrame(animate);if(!dragging){globe.rotation.y+=velocity;velocity+=(.0018-velocity)*.012}renderer.render(scene,camera)};
  resize();animate();
}

loadBinanceMarket();initEarth3D();

let selectedCoin=null, returnScreen="market", chartInterval="60", orderType="market";
const compactUsd=n=>n==null?"—":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",notation:"compact",maximumFractionDigits:2}).format(n);
function tradingViewSymbol(coin){
  const sym=String(coin.symbol||"").toUpperCase();
  if(sym==="USDT")return "BINANCE:USDTUSDC";
  if(sym==="USDC")return "BINANCE:USDCUSDT";
  return "BINANCE:"+sym+"USDT";
}
function loadTradingViewChart(){
  const host=document.getElementById("tradingViewChart");
  if(!host||!selectedCoin)return;
  host.replaceChildren();
  const wrap=document.createElement("div");wrap.className="tradingview-widget-container";
  const widget=document.createElement("div");widget.className="tradingview-widget-container__widget";
  wrap.append(widget);host.append(wrap);
  const config={autosize:true,symbol:tradingViewSymbol(selectedCoin),interval:chartInterval,timezone:"Etc/UTC",theme:"dark",style:"1",locale:"en",allow_symbol_change:false,hide_side_toolbar:true,hide_top_toolbar:false,hide_legend:false,save_image:false,calendar:false,support_host:"https://www.tradingview.com"};
  const script=document.createElement("script");script.type="text/javascript";script.async=true;script.src="https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";script.text=JSON.stringify(config);wrap.append(script);
}
function updateChartMarketStats(coin){
  const sym=String(coin.symbol||"").toUpperCase();
  document.getElementById("chartCoinName").textContent=coin.name||sym;
  document.getElementById("chartCoinPair").textContent=sym+" / USDT";
  document.getElementById("chartPrice").textContent=usd(coin.current_price);
  const change=document.getElementById("chartChange");
  change.textContent=pct(coin.price_change_percentage_24h);
  change.className=Number(coin.price_change_percentage_24h)>=0?"positive":"negative";
  document.getElementById("chartHigh").textContent=usd(coin.high_24h);
  document.getElementById("chartLow").textContent=usd(coin.low_24h);
  document.getElementById("chartVolume").textContent=compactUsd(coin.total_volume);
}
function openCoinChart(coin){
  if(!coin)return;
  selectedCoin=coin;returnScreen=document.getElementById("marketScreen").classList.contains("active")?"market":"home";chartInterval="60";
  const sym=String(coin.symbol||"").toUpperCase();
  document.getElementById("chartCoinName").textContent=coin.name||sym;
  document.getElementById("chartCoinPair").textContent=sym+" / USDT";
  const icon=document.getElementById("chartCoinIcon");
  icon.textContent=sym.slice(0,1)||"•";
  if(coin.image){icon.style.backgroundImage="url('"+coin.image.replace(/'/g,"%27")+"')";icon.style.backgroundSize="cover";icon.style.color="transparent"}else{icon.style.backgroundImage="none";icon.style.color="var(--gold)"}
  document.getElementById("chartPrice").textContent=usd(coin.current_price);
  const change=document.getElementById("chartChange");change.textContent=pct(coin.price_change_percentage_24h);change.className=Number(coin.price_change_percentage_24h)>=0?"positive":"negative";
  document.getElementById("chartHigh").textContent=usd(coin.high_24h);
  document.getElementById("chartLow").textContent=usd(coin.low_24h);
  document.getElementById("chartVolume").textContent=compactUsd(coin.total_volume);
  document.querySelectorAll("#chartTimeframes button").forEach(b=>b.classList.toggle("active",b.dataset.interval==="60"));
  document.querySelector(".app-shell").classList.add("chart-open");
  document.querySelectorAll(".screen").forEach(x=>x.classList.remove("active"));
  document.getElementById("chartScreen").classList.add("active");
  window.scrollTo({top:0,behavior:"instant"});
  loadTradingViewChart();
}
function closeCoinChart(){
  document.querySelector(".app-shell").classList.remove("chart-open");
  document.getElementById("chartScreen").classList.remove("active");
  screen(returnScreen);
}
document.addEventListener("click",e=>{
  const rowEl=e.target.closest(".coin-row");
  if(rowEl){const id=rowEl.dataset.coinId;const coin=coins.find(x=>x.id===id);if(coin)openCoinChart(coin)}
});
document.getElementById("chartBack").addEventListener("click",closeCoinChart);
document.getElementById("chartTimeframes").addEventListener("click",e=>{
  const b=e.target.closest("[data-interval]");if(!b)return;
  chartInterval=b.dataset.interval;
  document.querySelectorAll("#chartTimeframes button").forEach(x=>x.classList.toggle("active",x===b));
  loadTradingViewChart();
});
document.querySelectorAll("[data-order-type]").forEach(b=>b.addEventListener("click",()=>{
  orderType=b.dataset.orderType;
  document.querySelectorAll("[data-order-type]").forEach(x=>x.classList.toggle("active",x===b));
}));
function showTradeNotice(){const note=document.querySelector(".trade-notice");note.textContent="VAULTX order execution is not connected yet. This button will place real orders only after the matching engine and liquidity routing are ready."}
document.getElementById("chartBuy").addEventListener("click",showTradeNotice);
document.getElementById("chartSell").addEventListener("click",showTradeNotice);
document.getElementById("chartWatch").addEventListener("click",e=>{e.currentTarget.textContent=e.currentTarget.textContent==="☆"?"★":"☆"});
