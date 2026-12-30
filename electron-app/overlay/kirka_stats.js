(() => {
  'use strict';
  if(window.__KS_KIRKA_STATS__ || !window.__KS_PUBLIC_STATS__)return;
  const api=window.__KS_PUBLIC_STATS__, players=new Map();
  const hu={
    Players:'Játékosok',Clans:'Klánok',Leaderboard:'Ranglista',Market:'Piac',Servers:'Szerverek',Search:'Keresés',
    'Player ID or known name':'Játékosazonosító vagy ismert név', 'Search skins or weapons':'Skin vagy fegyver keresése',
    'Player ID works for any public profile. Names are matched against the leaderboard and opened clan rosters.':'Azonosítóval bármely nyilvános profilt megkereshetsz. Név szerint a ranglistán és a megnyitott klánok tagjai között kereshetsz.',
    'No results':'Nincs találat','Source unavailable. Try again.':'Az adatforrás nem érhető el. Próbáld újra.',
    Loading:'Betöltés', 'Last successful read':'Utolsó sikeres lekérés', 'Cached data':'Korábbi adat',
    Refresh:'Frissítés',Back:'Vissza',Close:'Bezárás',Next:'Következő',Previous:'Előző',Filter:'Szűrés',
    name:'Név',shortId:'Játékosazonosító',level:'Szint',clan:'Klán',role:'Rang',createdAt:'Létrehozva',
    coins:'Arany',diamonds:'Gyémánt',games:'Mérkőzések',wins:'Győzelmek',kills:'Ölések',deaths:'Halálok',
    headshots:'Fejlövések',scores:'Pont',membersCount:'Tagok',monthScores:'Havi pont',allScores:'Összpont',
    currentClanWarPosition:'Klánháborús helyezés',lastSeen:'Utolsó megfigyelt aktivitás',bio:'Bemutatkozás',
    totalXp:'Összes XP',xpSinceLastLevel:'XP ezen a szinten',xpUntilNextLevel:'XP a következő szintig',
    body:'Karakterkinézet',weapon:'Fegyverkinézet',description:'Leírás',Inventory:'Felszerelés',
    rarity:'Ritkaság',type:'Típus',amount:'Darabszám',average:'Átlagár',inventory:'Nyilvántartott darabszám',
    min:'Korábbi minimum',max:'Korábbi maximum',trend:'Árváltozás (%)',position:'Helyezés',rating:'Értékelés',
    kdr:'KDR (közzétett)',totalKD:'K/D (összes ölés és halál)',rankedRating:'Rangsorolt értékelés',
    'Win rate (%)':'Győzelmi arány (%)','Estimated inventory value':'Becsült felszerelésérték',
    'Priced entries':'Beárazott tételek','Item value':'Tétel összértéke','Filter inventory':'Leltár szűrése','Equipped skins':'Felszerelt skinek','Loading inventory':'Leltár betöltése','Published rooms':'Nyilvános szobák','Total players':'Összes játékos',
    'Reported subtotal':'Elérhető régiók részösszege',region:'Régió',count:'Játékosok',map:'Pálya',mode:'Játékmód',
    id:'Azonosító','Unavailable':'Nincs adat','Season ends':'Szezon vége',Rewards:'Jutalmak',Solo:'Egyéni',
    'Price details':'Ár részletei','Clan details':'Klánstatisztika','All rarities':'Minden ritkaság','Sort':'Rendezés',
    'Profile':'Profil','Members':'Tagok','Season':'Szezon','Price estimates in coins':'Becsült árak aranyban',
    'Average level':'Átlagos szint','Activity observed (24h)':'Megfigyelt aktivitás (24 óra)',Banned:'Kitiltva',discordLink:'Discord',
    'Regional sample':'Regionális mintavétel','Public matches':'Nyilvános mérkőzések','Joined':'Csatlakozott',
    'Account':'Fiók','Progression':'Előrehaladás','Performance':'Teljesítmény','Other details':'További adatok'
  };
  const english={shortId:'Player ID',createdAt:'Created',membersCount:'Members',monthScores:'Monthly score',allScores:'Lifetime score',
    kdr:'KDR (published)',totalKD:'K/D (total kills and deaths)',rankedRating:'Ranked rating',
    currentClanWarPosition:'Clan war position',lastSeen:'Last observed activity',totalXp:'Total XP',xpSinceLastLevel:'XP this level',
    xpUntilNextLevel:'XP until next level',body:'Body skin',weapon:'Weapon skin',inventory:'Recorded supply',min:'Historical low',
    max:'Historical high',trend:'Price change (%)',klo1V1:'1v1 KLO',kloRanked:'Ranked KLO',kloPOINT2V2:'2v2 Point KLO',kloSAD:'S&D KLO',klo:'KLO'};
  function t(k){
    const key=english[k]||k[0].toUpperCase()+k.slice(1);
    const translated=window.__KS_CLIENT__?.translate?.(key)||key;
    return translated===key&&language==='hu'?(hu[k]||key):translated;
  }
  function readLanguage(){try{return JSON.parse(localStorage.getItem('ksclient.settings.alpha')||'{}').language||'en';}catch{return 'en';}}
  let language=readLanguage(),state,timer,generation=0,previousFocus,busy=false,stack=[];
  const host=document.createElement('section');host.id='ks-public-stats';host.hidden=true;
  const root=host.attachShadow({mode:'open'});document.body.append(host);
  root.innerHTML=`
    <style>
      :host{all:initial;position:fixed;inset:0;z-index:2147483646;background:#020307d4;
        width:calc(100vw * var(--ks-game-view-scale,1));height:calc(100dvh * var(--ks-game-view-scale,1));
        zoom:calc(1 / var(--ks-game-view-scale,1));container:ks-stats / size;
        color:var(--ks-visual-text,#f7f7fb);font:calc(14px * var(--ks-visual-scale,1))/1.45 var(--ks-visual-font,'Segoe UI',Arial,sans-serif);display:grid;place-items:center}
      :host([hidden]){display:none}
      *,*::before,*::after{box-sizing:border-box}
      article{--accent:var(--ks-visual-accent,#ff9200);--accent-contrast:var(--ks-visual-accent-contrast,#0b0906);
        --muted:var(--ks-visual-muted,#adafbc);--line:var(--ks-visual-border,#ffffff16);
        --card:var(--ks-visual-card,#15161c);--panel:var(--ks-visual-bg,#080a0e);
        --text:var(--ks-visual-text,#f7f7fb);
        --primary:linear-gradient(110deg,var(--accent),color-mix(in srgb,var(--accent) 84%,var(--text)));
        --selected:var(--ks-visual-selected,linear-gradient(107deg,#ff7700,#ffb900));
        width:min(1560px,calc(100cqw - 26px));height:min(915px,calc(100cqh - 24px));
        color:var(--text);font-family:var(--ks-visual-font,'Segoe UI',Arial,sans-serif);
        overflow:hidden;display:grid;grid-template-rows:auto minmax(0,1fr) auto;
        border:1px solid var(--line);border-radius:var(--ks-visual-radius,12px);color-scheme:dark;
        background:
          var(--ks-visual-pattern,none) 0 0 / var(--ks-visual-pattern-size,auto),
          linear-gradient(132deg,transparent 0 28%,color-mix(in srgb,var(--accent) 30%,transparent) 28.1% 33.5%,transparent 33.6%) bottom left / 21% 31% no-repeat,
          linear-gradient(132deg,transparent 0 63%,color-mix(in srgb,var(--accent) 30%,transparent) 63.1% 65%,transparent 65.1%) top right / 17% 46% no-repeat,
          radial-gradient(ellipse at 90% 12%,color-mix(in srgb,var(--ks-visual-bar,#3c4e74) 45%,transparent),transparent 55%),
          radial-gradient(ellipse at 12% 90%,color-mix(in srgb,var(--accent) 15%,transparent),transparent 55%),var(--panel);
        box-shadow:0 35px 120px #000e,0 0 var(--ks-visual-glow,0px) color-mix(in srgb,var(--accent) 24%,transparent)}
      header{display:flex;align-items:center;justify-content:space-between;gap:14px;
        min-width:0;padding:17px clamp(14px,3cqw,43px);background:var(--ks-visual-bar,#08090d80)}
      .brand,.actions,.tools,.pager,.detail-title{display:flex;align-items:center;gap:9px}
      .brand{min-width:0;gap:clamp(9px,2cqw,26px)}
      .brand strong{border-left:2px solid var(--line);padding-left:clamp(9px,2cqw,26px);
        font-size:clamp(20px,3cqw,35px);line-height:1.04;font-weight:840;letter-spacing:-.9px;overflow-wrap:anywhere}
      .logo{display:grid;place-items:center;flex:none;width:60px;height:60px;object-fit:contain;
        color:var(--accent);font-size:30px;font-weight:900;font-style:italic}
      .actions{flex-wrap:wrap;justify-content:end}
      .workspace{min-height:0;display:grid;grid-template-columns:clamp(170px,21cqw,294px) minmax(0,1fr)}
      nav{min-height:0;overflow:auto;display:flex;flex-direction:column;gap:2px;padding:12px 18px 16px clamp(9px,2.3cqw,32px);
        border-right:1px solid var(--line);border-radius:0 18px 18px 0;
        background:var(--ks-visual-bar,linear-gradient(90deg,#0b0c10ef,#141419e6));box-shadow:15px 0 45px #0004}
      button,input,select{min-width:0;font:inherit;color:inherit;min-height:36px;border:1px solid var(--line);
        border-radius:var(--ks-visual-radius,11px);padding:8px 14px;background:var(--ks-visual-control,#25262d)}
      button{cursor:pointer;font-size:calc(13px * var(--ks-visual-scale,1));font-weight:750}
      button:hover:not(:disabled){background:var(--ks-visual-hover,#40404a);border-color:color-mix(in srgb,var(--accent) 53%,transparent)}
      button:focus-visible,input:focus-visible,select:focus-visible,[tabindex]:focus-visible{
        outline:2px solid var(--accent);outline-offset:2px}
      button:disabled{opacity:.42;cursor:default}
      .close{background:var(--ks-visual-control,#0e0d0d);border-color:color-mix(in srgb,var(--accent) 60%,transparent)}
      .primary,form button[type=submit]{background:var(--primary);color:var(--accent-contrast);
        border-color:var(--accent);font-weight:860;box-shadow:0 4px 17px color-mix(in srgb,var(--accent) 22%,transparent)}
      .primary:hover:not(:disabled),form button[type=submit]:hover{background:var(--primary);filter:brightness(1.14)}
      nav button{width:100%;text-align:left;display:flex;align-items:center;gap:18px;min-height:57px;
        border-color:transparent;border-bottom-color:var(--line);background:none;overflow-wrap:anywhere;font-size:15px}
      nav svg{width:25px;height:25px;flex:none}
      nav [aria-current=true]{color:var(--text);border-color:var(--accent);background:var(--selected);
        clip-path:polygon(0 0,calc(100% - 15px) 0,100% 50%,calc(100% - 15px) 100%,0 100%);
        padding-right:19px;box-shadow:inset 0 1px 2px #ffffff72}
      nav [aria-current=true]:hover{background:var(--selected);filter:brightness(1.12)}
      .tools [aria-pressed=true]{color:var(--accent);border-color:var(--accent);background:var(--ks-visual-selected,#513315)}
      .content{display:grid;grid-template-rows:auto minmax(0,1fr);min-width:0;min-height:0}
      .context{padding:18px clamp(12px,2.6cqw,34px) 11px}
      .context h1{font-size:clamp(20px,3cqw,28px);line-height:1.08;letter-spacing:-.45px;margin:0}
      aside:empty{display:none}
      aside{display:grid;gap:10px;margin-top:12px}
      form,.tools,.detail-title{display:flex;flex-wrap:wrap}
      form{gap:8px;align-items:center}
      input,select{background:var(--ks-visual-input,#12141b)}
      input[type=search]{flex:1 1 200px;max-width:480px}
      input[type=number]{flex:1 1 125px;max-width:155px}
      select{max-inline-size:100%}
      input::placeholder{color:var(--muted)}
      main{overflow:auto;min-width:0;min-height:0;padding:0 clamp(12px,2.6cqw,34px) 22px;
        scrollbar-color:var(--line) var(--panel);overflow-wrap:anywhere;overscroll-behavior:contain}
      main h2{margin:8px 0 10px;font-size:21px;line-height:1.2}
      .detail-title{justify-content:space-between;margin-bottom:8px}
      .detail-title h2{margin:0}
      small{color:var(--muted)}
      footer{min-width:0;padding:8px clamp(12px,2cqw,27px);border-top:1px solid var(--line);background:var(--ks-visual-bar,#0b0d12);
        color:var(--muted);font-size:12px;overflow-wrap:anywhere}
      .stat-card,details,.data-table{background:linear-gradient(180deg,var(--card),var(--ks-visual-panel,#232329e3));
        border:1px solid var(--line);border-radius:var(--ks-visual-radius,16px);margin:0 0 15px;box-shadow:inset 0 1px #fff1,0 12px 30px #0004}
      .stat-card,details{padding:11px 20px 15px}
      .stat-card h3{margin:0 0 11px;font-size:16px}
      .stat-card h3::before{content:"▰";color:var(--accent);margin-right:9px}
      .stat-card dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:7px;margin:0}
      .stat-card dl div{min-width:0;padding:var(--ks-visual-row-padding,8px) 10px;border-radius:7px;background:var(--ks-visual-input,#0d0f159c);border:1px solid var(--line)}
      dt{color:var(--muted);font-size:12px}
      dd{margin:2px 0 0;font-weight:700;font-variant-numeric:tabular-nums}
      .data-table{overflow:auto;max-height:min(56cqh,540px);scrollbar-color:var(--line) var(--panel)}
      table{border-collapse:separate;border-spacing:0;width:100%;text-align:left}
      th,td{padding:9px 11px;border-bottom:1px solid var(--line);text-align:left}
      th{background:var(--ks-visual-bar,#20222b);color:var(--ks-visual-link,#ffc36f);position:sticky;top:0;z-index:1;font-size:12px}
      td{background:var(--card)}
      tr:nth-child(even) td{background:var(--ks-visual-panel,#1b1d25)}
      tr:hover td{background:var(--ks-visual-hover,#28231f)}
      td button{max-width:100%;text-align:left;overflow-wrap:anywhere;min-height:32px}
      .number{text-align:right;font-variant-numeric:tabular-nums}
      th[aria-sort]{padding:4px 6px}
      .sort-column{display:inline-flex;align-items:center;gap:6px;min-height:30px;padding:4px 6px;
        border-color:transparent;background:none;font:inherit;font-weight:750;white-space:nowrap;color:inherit}
      .sort-column span{color:var(--muted)}
      th:is([aria-sort=ascending],[aria-sort=descending]) .sort-column span{color:var(--accent)}
      .market-data :is(th,td):first-child{min-width:118px}
      .market-data :is(th,td):nth-child(2){min-width:135px;max-width:210px}
      .market-data .number{white-space:nowrap}
      .trend-up{color:var(--ks-visual-link,#c4edaa)}
      .trend-down{color:#ffac9e}
      .pager{justify-content:flex-end;flex-wrap:wrap;margin:0 0 12px}
      @container ks-stats (max-width:720px){
        article{width:calc(100cqw - 12px);height:calc(100cqh - 12px)}
        header{padding:9px 10px;gap:8px}
        .brand{gap:7px}.logo{width:31px;height:31px;font-size:19px}
        .actions{gap:4px}button{padding-inline:7px}
        .workspace{grid-template-columns:1fr;grid-template-rows:auto minmax(0,1fr)}
        nav{flex-direction:row;padding:6px;gap:4px;border-right:0;border-bottom:1px solid var(--line)}
        nav button{width:auto;flex:none;min-height:35px;gap:6px;font-size:13px}nav svg{width:14px;height:14px}
        nav [aria-current=true]{clip-path:none;padding-right:7px}
        .context{padding-top:10px}.context h1{font-size:19px}
        th,td{padding:7px;min-width:82px}
      }
    </style>
    <article role="dialog" aria-modal="true" aria-label="KirkaStats">
      <header></header>
      <div class="workspace">
        <nav aria-label="KirkaStats"></nav>
        <section class="content">
          <div class="context"><h1></h1><aside></aside></div>
          <main></main>
        </section>
      </div>
      <footer role="status"></footer>
    </article>`;
  const at=s=>root.querySelector(s),main=at('main'),aside=at('aside'),status=at('[role=status]');
  function el(tag,content){const n=document.createElement(tag);if(content!=null)n.textContent=content;return n;}
  function btn(label,fn){const n=el('button',label);n.type='button';n.onclick=fn;return n;}
  function fmt(x){if(x==null||x==='')return '—';if(typeof x==='number')return x.toLocaleString(language,{maximumFractionDigits:2});
    if(typeof x==='string'&&/^\d{4}-\d\d-\d\dT/.test(x)&&Number.isFinite(Date.parse(x)))return new Date(x).toLocaleString(language);
    return String(x);}
  function display(n,x){if(x instanceof Node)n.append(x);else n.textContent=fmt(x);}
  function stats(parent,obj,title){
    const entries=Object.entries(obj);
    if(!entries.length)return;
    const card=el('section'),dl=el('dl');
    card.className='stat-card';
    if(title)card.append(el('h3',t(title)));
    for(const [k,v] of entries){
      const item=el('div'),dd=el('dd');display(dd,v);item.append(el('dt',t(k)),dd);dl.append(item);
    }
    card.append(dl);parent.append(card);
  }
  const marketLabels={name:'Skin',origin:'Acquisition',type:'Type',rarity:'Rarity',average:'Avg price',
    min:'Min price',max:'Max price',bros:'Bros price',bolt:'Bolt price',fate:'Fate price',trend:'Trend',inventory:'Item count'};
  const marketCols=Object.keys(marketLabels);
  const clanCols=['name','level','role','monthScores','allScores','Joined','lastSeen'];
  const rarityNames={C:'Common',R:'Rare',E:'Epic',L:'Legendary',M:'Mythical',P:'Paranormal'};
  const rarityLevels=Object.keys(rarityNames);
  const rarityLabel=rarity=>Object.hasOwn(rarityNames,rarity)?t(rarityNames[rarity]):rarity;
  const categoryNames={all:'All',character:'Characters',weapon:'Weapons',spray:'Sprays'};
  const itemType=type=>type==='Spray'?t('Spray'):type;
  const numeric=new Set(['position','level','score','scores','monthScores','allScores','membersCount',
    'count','rating','Published rooms','HTTP (ms)','average','min','max','bros','bolt','fate','trend','inventory','amount','Item value']);
  const dateColumns={Joined:'createdAt',lastSeen:'lastSeen'};
  function orderRows(rows){
    const {key,direction}=state.order;
    const collator=new Intl.Collator(language,{numeric:true,sensitivity:'base'});
    function value(row){
      if(Object.hasOwn(dateColumns,key)){
        const date=row[dateColumns[key]],timestamp=typeof date==='number'?date:Date.parse(date);
        return Number.isFinite(timestamp)?timestamp:null;
      }
      if(key==='rarity'){
        const rank=rarityLevels.indexOf(row.rarity);
        return rank>=0?rank:null;
      }
      if(numeric.has(key))return Number.isFinite(row[key])?row[key]:null;
      return row[key]||null;
    }
    const compare=(a,b)=>a===null?Number(b!==null):b===null?-1:
      direction*(typeof a==='number'&&typeof b==='number'?a-b:collator.compare(a,b));
    return rows.map(row=>({row,value:value(row)})).sort((a,b)=>compare(a.value,b.value)||
      collator.compare(a.row.name,b.row.name)||collator.compare(a.row.type||'',b.row.type||'')).map(item=>item.row);
  }
  function changeOrder(key,direction,header){
    const {order}=state,scroll=main.scrollTop;
    const left=header?.closest('.data-table').scrollLeft??main.querySelector('.data-table')?.scrollLeft??0;
    state.order={key,direction:direction??(order.key===key?-order.direction:numeric.has(key)||Object.hasOwn(dateColumns,key)?-1:1)};
    state.page=0;
    draw();
    syncMarketControls();
    const next=main.querySelector('.data-table');
    if(next)next.scrollLeft=left;
    if(header)next?.querySelector('[data-sort-column="'+CSS.escape(key)+'"]')?.focus({preventScroll:true});
    main.scrollTop=scroll;
  }
  function table(cols,rows,{labels={},sortable=false,wide=false}={}){
    const section=el('section'),tab=el('table'),thead=el('thead'),tr=el('tr'),body=el('tbody');
    section.className=wide?'data-table market-data':'data-table';
    section.tabIndex=0;
    const label=key=>t(labels[key]||key);
    section.setAttribute('aria-label',cols.map(label).join(', '));
    for(const c of cols){
      const th=el('th');th.scope='col';
      if(numeric.has(c))th.className='number';
      if(sortable){
        const direction=state.order.key===c?state.order.direction:0;
        th.setAttribute('aria-sort',direction===1?'ascending':direction===-1?'descending':'none');
        const sort=btn(label(c),()=>changeOrder(c,null,sort));
        sort.className='sort-column';sort.dataset.sortColumn=c;
        const arrow=el('span',direction===1?'↑':direction===-1?'↓':'↕');
        arrow.setAttribute('aria-hidden','true');sort.append(arrow);th.append(sort);
      }else th.textContent=label(c);
      tr.append(th);
    }
    thead.append(tr);tab.append(thead,body);
    for(const row of rows){
      const tr=el('tr');
      row.forEach((v,i)=>{const td=el('td');if(numeric.has(cols[i]))td.className='number';display(td,v);tr.append(td);});
      body.append(tr);
    }
    section.append(tab);main.append(section);
  }
  function remember(r){const id=r.shortId||r.userId;if(r.name&&id){players.set(id,r.name);if(players.size>6000)players.delete(players.keys().next().value);}}
  function profileButton(r){remember(r);const id=r.shortId||r.userId;return id?btn(r.name,()=>go('player',id)):r.name;}
  function page(rows,cols,convert,options){const size=32;state.page=Math.min(state.page,Math.max(0,Math.ceil(rows.length/size)-1));
    if(!rows.length){main.append(el('p',t('No results')));return;}
    table(cols,rows.slice(state.page*size,(state.page+1)*size).map(convert),options);
    if(rows.length>size){const bar=el('div');bar.className='pager';for(const [label,delta] of [['Previous',-1],['Next',1]]){
      const b=btn(t(label),()=>{state.page+=delta;draw();if(options?.afterPage)options.afterPage();else main.scrollTop=0;});b.disabled=(state.page+delta)<0||(state.page+delta)*size>=rows.length;bar.append(b);}
      bar.append(el('small',(state.page+1)+' / '+Math.ceil(rows.length/size)));main.append(bar);}}
  const tabs={search:'Players',clans:'Clans',leaderboard:'Leaderboard',market:'Market',servers:'Servers'};
  const parentTab={player:'search',inventory:'search',clan:'clans',skin:'market',ranked1V1:'leaderboard',ranked2V2:'leaderboard',rankedSAD:'leaderboard'};
  const titles={player:'Profile',inventory:'Inventory',clan:'Clan details',skin:'Skin details'};
  const tabIcon={
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
    clans:'<path d="M12 22c5-2 8-7 8-12V5l-8-3-8 3v5c0 5 3 10 8 12Z"/><path d="m9 12 2 2 4-5"/>',
    leaderboard:'<path d="M7 3h10v5a5 5 0 0 1-10 0V3Zm5 10v6m-4 2h8M7 5H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4"/>',
    market:'<path d="M4 9h16l-2-5H6L4 9Zm1 0v11h14V9M9 20v-6h6v6"/>',
    servers:'<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h1m-1 9h1"/>'
  };
  function settingsBrand(){
    const appearance=window.__KS_CLIENT__?.settingsAppearance?.();
    const mark=appearance?.logo ? el('img') : el('span','K');
    mark.className='logo';mark.setAttribute('aria-hidden','true');
    if(mark.tagName==='IMG'){mark.src=appearance.logo;mark.alt='';}
    return mark;
  }
  function marketSelect(key,label,options,change){
    const select=el('select');select.dataset.marketFilter=key;select.setAttribute('aria-label',t(label));
    for(const [value,name] of options){const option=el('option',name);option.value=value;select.append(option);}
    select.onchange=()=>change(select.value);
    return select;
  }
  function syncMarketControls(){
    if(state.kind!=='market')return;
    for(const button of aside.querySelectorAll('[data-market-category]'))
      button.setAttribute('aria-pressed',String(button.dataset.marketCategory===state.category));
    const types=[...new Set((state.payload?.data??[]).filter(row=>row.category==='weapon').map(row=>row.type))]
      .sort((a,b)=>a.localeCompare(b,language,{numeric:true}));
    const weapon=aside.querySelector('[data-market-filter="weapon"]');
    if(!weapon)return;
    const current=[...weapon.options].slice(1).map(o=>o.value);
    if(types.length!==current.length||types.some((type,i)=>type!==current[i])){
      weapon.length=1;
      for(const type of types){const option=el('option',type);option.value=type;weapon.append(option);}
    }
    if(state.payload!=null&&!types.includes(state.weaponType))state.weaponType='';
    weapon.value=state.weaponType;
    aside.querySelector('[data-market-filter="rarity"]').value=state.rarity;
    aside.querySelector('[data-market-filter="sort"]').value=state.order.key;
    aside.querySelector('[data-market-filter="direction"]').value=String(state.order.direction);
  }
  function marketFilters(form){
    const categories=el('div');categories.className='tools';
    categories.setAttribute('role','group');categories.setAttribute('aria-label',t('Item category'));
    function update(){state.page=0;syncMarketControls();draw();}
    for(const [key,label] of Object.entries(categoryNames)){
      const button=btn(t(label),()=>{
        state.category=key;
        if(key==='character'||key==='spray')state.weaponType='';
        update();
      });
      button.dataset.marketCategory=key;categories.append(button);
    }
    aside.append(categories);
    form.append(
      marketSelect('weapon','Weapon type',[['',t('All weapon types')]],value=>{
        state.weaponType=value;
        if(value&&(state.category==='character'||state.category==='spray'))state.category='all';
        update();
      }),
      marketSelect('rarity','Rarity',[['',t('All rarities')],...rarityLevels.map(value=>[value,rarityLabel(value)])],
        value=>{state.rarity=value;update();}),
      marketSelect('sort','Sort',marketCols.map(key=>[key,t(marketLabels[key])]),key=>changeOrder(key,null)),
      marketSelect('direction','Sort direction',[['1',t('Ascending')],['-1',t('Descending')]],
        value=>changeOrder(state.order.key,Number(value)))
    );
  }
  function chrome(){
    const back=btn('‹ '+t('Back'),()=>{const old=stack.pop();if(old)enter(old);});back.disabled=!stack.length;
    const brand=el('div'),actions=el('div'),closeButton=btn('× '+t('Close'),close);
    brand.className='brand';brand.append(settingsBrand(),el('strong','Kirka Stats'));
    actions.className='actions';closeButton.className='close';
    const refresh=btn(t('Refresh'),()=>reload());refresh.className='primary';
    actions.append(back,refresh,closeButton);
    at('header').replaceChildren(brand,actions);
    at('.context h1').textContent=t(titles[state.kind]||tabs[parentTab[state.kind]||state.kind]||'Leaderboard');
    const nav=at('nav');nav.replaceChildren();for(const [kind,label] of Object.entries(tabs)){
      const b=btn('',()=>go(kind));
      b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+tabIcon[kind]+'</svg>';
      b.append(el('span',t(label)));
      b.setAttribute('aria-current',String(kind===(parentTab[state.kind]||state.kind)));nav.append(b);}
    aside.replaceChildren();const k=state.kind;
    if(['search','clans','clan','market','inventory','player','leaderboard','ranked1V1','ranked2V2','rankedSAD'].includes(k)){
      const form=el('form'),input=el('input');input.type='search';input.maxLength=80;
      input.placeholder=t(k==='search'?'Player ID or known name':k==='market'?'Search skins, sprays or origins':['player','inventory'].includes(k)?'Filter inventory':'Filter');
      input.setAttribute('aria-label',input.placeholder);input.value=state.filter;
      input.oninput=()=>{state.filter=input.value;state.page=0;draw();};
      form.onsubmit=e=>{e.preventDefault();const q=input.value.trim();if(k==='search'&&/^#?[a-z\d]{6}$/i.test(q))go('player',q);};
      form.append(input);if(k==='search'){const b=el('button',t('Search'));b.type='submit';form.append(b);}
      if(k==='market')marketFilters(form);
      if(k==='inventory'||k==='player')inventoryFilters(form);
      aside.append(form);syncMarketControls();}
    if(k==='leaderboard'||k.startsWith('ranked')){const modes=el('div');modes.className='tools';for(const [a,b] of Object.entries({leaderboard:'Solo',ranked1V1:'1v1',ranked2V2:'2v2',rankedSAD:'S&D'})){
      const button=btn(t(b),()=>go(a));button.setAttribute('aria-pressed',String(k===a));modes.append(button);
    }aside.append(modes);}
  }
  function trendValue(value){
    if(!Number.isFinite(value))return null;
    const span=el('span',(value>0?'+':'')+fmt(value)+'%');
    if(value!==0)span.className=value>0?'trend-up':'trend-down';
    return span;
  }
  const inventorySorts=[
    ['value-desc','Value: high to low'],['value-asc','Value: low to high'],
    ['price-desc','Unit price: high to low'],['price-asc','Unit price: low to high'],
    ['name','Name'],['rarity','Rarity'],['type','Type'],['amount','Amount'],['favorites','Favorites']
  ];
  function inventoryFilters(form){
    function filter(key,label,options){
      const select=marketSelect(key,label,options,value=>{
        state[key]=value;state.page=0;draw();
      });
      delete select.dataset.marketFilter;
      select.value=state[key]??options[0][0];form.append(select);
    }
    filter('category','Item category',[['all','All'],['weapon','Weapons'],['character','Characters'],['other','Other']]
      .map(([value,label])=>[value,t(label)]));
    filter('rarity','Rarity',[['',t('All rarities')],...rarityLevels.map(value=>[value,rarityLabel(value)])]);
    filter('sort','Sort',inventorySorts.map(([value,label])=>[value,t(label)]));
    filter('coverage','Coverage',[['all','All'],['priced','Priced'],['missing','Missing price'],['equipped','Equipped'],['favorites','Favorites']]
      .map(([value,label])=>[value,t(label)]));
    for(const key of ['Minimum price','Maximum price']){
      const box=el('input');box.type='number';box.min='0';
      box.placeholder=t(key);box.setAttribute('aria-label',box.placeholder);box.value=state[key]??'';
      box.oninput=()=>{state[key]=box.value;state.page=0;draw();};form.append(box);
    }
  }
  function inventoryValue(row){
    if(Number.isFinite(row.value)&&row.value>0)return row.value;
    return row.average>0&&row.amount!=null?row.average*row.amount:null;
  }
  function drawInventory(payload,has){
    const inventory=payload.data;
    const priced=inventory.filter(x=>inventoryValue(x)!=null);
    const estimate=payload.estimatedTotal ?? (priced.length?priced.reduce((sum,x)=>sum+inventoryValue(x),0):null);
    stats(main,{'Estimated inventory value':estimate,'Priced entries':(payload.priced??priced.length)+' / '+inventory.length});
    const favorites=new Set((window.__KS_WORKSHOP__?.getConfig()?.inventory||[]).filter(x=>x.favorite).map(x=>x.item.toLowerCase()));
    const fav=row=>favorites.has(row.name.toLowerCase());
    const collator=new Intl.Collator(language,{numeric:true,sensitivity:'base'});
    const nameOrder=(a,b)=>collator.compare(a.name,b.name);
    const rows=inventory.filter(row=>{
      const category=row.category || (row.type==='Character'?'character':'other');
      return has(row.name,row.type,rarityLabel(row.rarity)) &&
        (state.category==='all'||category===state.category) &&
        (!state.rarity||row.rarity===state.rarity) &&
        (state.coverage!=='favorites'||fav(row)) &&
        (state.coverage!=='equipped'||row.equipped) &&
        (state.coverage!=='priced'||row.average>0) &&
        (state.coverage!=='missing'||!row.average) &&
        (!state['Minimum price']||row.average>0&&row.average>=Number(state['Minimum price'])) &&
        (!state['Maximum price']||row.average>0&&row.average<=Number(state['Maximum price']));
    });
    const ordering={
      'value-desc':{read:inventoryValue,direction:-1},'value-asc':{read:inventoryValue,direction:1},
      'price-desc':{read:r=>r.average,direction:-1},'price-asc':{read:r=>r.average,direction:1},
      rarity:{read:r=>rarityLevels.indexOf(r.rarity),direction:-1},
      amount:{read:r=>r.amount,direction:-1},
      favorites:{read:r=>Number(fav(r)),direction:-1}
    };
    const by=ordering[state.sort];
    rows.sort((a,b)=>{
      if(by){
        const x=by.read(a),y=by.read(b);
        return (Number(x==null)-Number(y==null)) || (x!=null&&y!=null?(x-y)*by.direction:0) || nameOrder(a,b);
      }
      if(state.sort==='type')return collator.compare(a.type,b.type)||nameOrder(a,b);
      return nameOrder(a,b);
    });
    main.append(el('small',t('Price estimates in coins')+' · '+payload.source+' · '+(payload.stale?t('Cached data')+' · ':'')+new Date(payload.stamp).toLocaleString(language)));
    page(rows,['name','type','rarity','amount','average','Item value'],r=>[
      btn((fav(r)?'★ ':'')+r.name,()=>go('skin',JSON.stringify([r.name,r.type]))),itemType(r.type),
      rarityLabel(r.rarity),r.amount,r.average??t('Unavailable'),inventoryValue(r)??t('Unavailable')
    ],{afterPage:()=>{
      const heading=main.querySelector('#ks-profile-inventory');
      if(heading)heading.scrollIntoView({block:'start'});
      else main.scrollTop=0;
    }});
  }
  function draw(){
    const k=state.kind,d=state.payload?.data,q=state.filter.trim().toLowerCase(),has=(...vs)=>vs.some(v=>String(v??'').toLowerCase().includes(q));
    main.replaceChildren();
    if(k==='search'){
      main.append(el('p',t('Player ID works for any public profile. Names are matched against the leaderboard and opened clan rosters.')));
      for(const r of d?.rows||[])remember(r);
      const rows=[...players].filter(([id,name])=>has(id,name));page(rows,['name','id'],([id,name])=>[btn(name,()=>go('player',id)),id]);return;
    }
    if(!d)return;
    if(k==='player'){
      const title=el('div');title.className='detail-title';
      title.append(el('h2',d.name+'  #'+d.shortId),btn(t('Inventory'),()=>{
        main.querySelector('#ks-profile-inventory')?.scrollIntoView({block:'start'});
      }));main.append(title);
      if(d.rank){const badge=el('strong',t('rank')+' · '+d.rank);badge.className='rank';main.append(badge);}
      const ratio=(a,b,f=1)=>a!=null&&b>0?a/b*f:null;
      const {id,name,shortId,banReported,...details}=d;if(banReported)main.append(el('strong',t('Banned')));
      const values={...details,clan:d.clan?btn(d.clan,()=>go('clan',d.clan)):null,
        'Win rate (%)':ratio(d.wins,d.games,100)};
      // Overall kills may include bots. Never present their ratio as Kirka's KDR.
      if(values.kdr==null){delete values.kdr;values.totalKD=ratio(d.kills,d.deaths);}
      if(values.rankedRating==null)delete values.rankedRating;
      const groups={
        Account:['clan','createdAt','bio','coins','diamonds'],
        Performance:['games','wins','kills','deaths','headshots','scores','kdr','totalKD','Win rate (%)'],
        Progression:['level','totalXp','xpSinceLastLevel','xpUntilNextLevel','rank','rankedRating','klo','klo1V1','kloRanked','kloPOINT2V2','kloSAD'],
        'Equipped skins':['body','weapon']
      };
      for(const [label,keys] of Object.entries(groups)){
        const group={};for(const key of keys)if(Object.hasOwn(values,key)){group[key]=values[key];delete values[key];}
        stats(main,group,label);
      }
      stats(main,values,'Other details');
      const heading=el('h2',t('Inventory'));heading.id='ks-profile-inventory';main.append(heading);
      if(state.inventory?.data)drawInventory(state.inventory,has);
      else {
        const message=el('p',t(state.inventoryFailed?'Source unavailable. Try again.':'Loading inventory'));
        message.setAttribute('role','status');main.append(message);
      }
      return;
    }
    if(k==='inventory'){drawInventory(state.payload,has);return;}
    if(k==='clan'){
      const {members,name,...detail}=d;main.append(el('h2',name));const levels=members.map(m=>m.level).filter(Number.isFinite);
      stats(main,{...detail,Members:members.length,'Average level':levels.length?levels.reduce((a,b)=>a+b,0)/levels.length:null,
        'Activity observed (24h)':members.filter(m=>Date.parse(m.lastSeen)>=Date.now()-86400000).length});members.forEach(remember);
      const rows=orderRows(members.filter(m=>has(m.name,m.shortId,m.role)));
      const date=value=>typeof value==='number'&&Number.isFinite(value)?new Date(value).toLocaleString(language):value;
      page(rows,clanCols,m=>[profileButton(m),m.level,m.role,m.monthScores,m.allScores,date(m.createdAt),date(m.lastSeen)],
        {sortable:true});return;}
    if(k==='market'||k==='skin'){
      if(k==='skin'){
        const [name,type]=JSON.parse(state.arg);
        const matches=d.filter(row=>skinKey(row.name)===skinKey(name));
        const r=matches.find(row=>type&&skinKey(row.type)===skinKey(type))||
          (matches.length===1?matches[0]:null);
        if(r){
          main.append(el('h2',r.name),el('small',t('Price estimates in coins')));
          const values=Object.fromEntries(marketCols.slice(1).map(key=>[marketLabels[key],
            key==='type'?itemType(r.type):key==='rarity'?rarityLabel(r.rarity):key==='trend'?trendValue(r.trend):r[key]]));
          stats(main,values);
        }else if(matches.length){
          page(matches,['name','type','rarity','average'],row=>[
            btn(row.name,()=>go('skin',JSON.stringify([row.name,row.type]))),itemType(row.type),
            rarityLabel(row.rarity),row.average
          ]);
        }else main.append(el('p',t('No results')));
        return;
      }
      const rows=orderRows(d.filter(r=>has(r.name,r.type,r.origin)&&
        (state.category==='all'||state.category===r.category)&&
        (!state.weaponType||state.weaponType===r.type)&&(!state.rarity||state.rarity===r.rarity)));
      page(rows,marketCols,r=>[btn(r.name,()=>go('skin',JSON.stringify([r.name,r.type]))),r.origin,itemType(r.type),
        rarityLabel(r.rarity),r.average,r.min,r.max,r.bros,r.bolt,r.fate,trendValue(r.trend),r.inventory],
        {sortable:true,wide:true,labels:marketLabels});
      return;
    }
    if(k==='servers'){
      const regions=d.regions;
      if(d.sample){main.append(el('h2',t('Regional sample')),el('small',new Date(d.sampledAt).toLocaleString(language)));stats(main,{'Total players':d.sample.every(Number.isFinite)?d.sample.reduce((a,b)=>a+b,0):null,...Object.fromEntries(regions.map((r,i)=>[r.region.toUpperCase(),d.sample[i]]))});}
      main.append(el('h2',t('Public matches')));const counts=regions.map(r=>r.rooms?r.rooms.reduce((n,x)=>n+x.count,0):r.sample??null);
      stats(main,{[counts.every(x=>x!=null)?'Total players':'Reported subtotal']:counts.some(x=>x!=null)?counts.reduce((n,x)=>n+(x||0),0):null});
      main.append(el('small',t('Regional HTTPS room-list response time, including transfer. In-match network latency can differ.')));
      table(['region','count','Published rooms','HTTP (ms)','Last successful read'],regions.map((r,i)=>[r.region.toUpperCase(),counts[i],r.rooms?.length??null,r.httpMs??t('Unavailable'),r.lastSuccess?new Date(r.lastSuccess).toLocaleTimeString(language):null]));
      const rooms=regions.flatMap(r=>(r.rooms||[]).map(x=>[r.region.toUpperCase(),x.mode,x.map,x.id,x.count]));
      if(rooms.length){main.append(el('h2',t('Public matches')));page(rooms,['region','mode','map','id','count'],x=>x);}return;}
    if(k==='clans'||k==='leaderboard'){
      if(d.endsAt)main.append(el('small',t('Season ends')+' · '+new Date(d.endsAt).toLocaleString(language)));
      if(d.rewards){const rewards=el('details');rewards.append(el('summary',t('Rewards')));for(const [rank,items] of Object.entries(d.rewards)){if(Array.isArray(items))rewards.append(el('p','#'+rank+' · '+items.map(x=>fmt(x.amount)+' × '+(x.item?.name||x.type)).join(', ')));}main.append(rewards);}
      const rows=d.rows.filter(r=>has(r.name));
      if(k==='clans')page(rows,['position','name','membersCount','scores'],r=>[r.position,btn(r.name,()=>go('clan',r.name)),r.membersCount,r.scores]);
      else page(rows,['position','name','scores'],r=>[r.position,profileButton(r),r.scores]);return;}
    page(d.filter(r=>has(r.name)),['position','name','rating'],r=>[r.position,profileButton(r),r.rating]);}
  function redrawPreservingPosition(){
    const scroll=main.scrollTop,focus=main.contains(root.activeElement)?root.activeElement?.textContent:null;
    const positions=Array.from(main.querySelectorAll('.data-table'),table=>[table.scrollLeft,table.scrollTop]);
    draw();main.scrollTop=scroll;
    main.querySelectorAll('.data-table').forEach((table,index)=>{
      if(positions[index])table.scrollTo(...positions[index]);
    });
    if(focus){
      const next=[...main.querySelectorAll('button,summary')].find(n=>n.textContent===focus);
      (next||at('header button:last-child')).focus({preventScroll:true});
    }
  }
  async function reload(){
    if(busy||host.hidden||document.hidden||inMatch())return;
    busy=true;const version=generation,view=state,k=view.kind;
    clearTimeout(timer);if(!view.payload)status.textContent=t('Loading')+'…';
    try{
      const source=k==='skin'?'market':k==='search'?'leaderboard':k;
      const data=await api.get(source,k==='skin'?'':view.arg);
      if(version!==generation)return;
      view.payload=data;syncMarketControls();
      status.textContent=data.source+' · '+t(data.stale?'Cached data':'Last successful read')+' · '+new Date(data.stamp).toLocaleString(language);
      redrawPreservingPosition();
      if(k==='player'){
        try{
          const payload=await api.get('inventory',data.data.shortId||view.arg);
          if(version!==generation)return;
          if(!Array.isArray(payload.data))throw Error('Missing inventory data');
          view.inventory=payload;view.inventoryFailed=false;
        }catch{
          view.inventoryFailed=true;
          if(view.inventory)view.inventory={...view.inventory,stale:true};
        }
        if(version===generation)redrawPreservingPosition();
      }
    }catch{if(version===generation){status.textContent=t('Source unavailable. Try again.');if(view.payload)status.textContent+=' · '+t('Cached data');}}
    finally{if(version===generation){busy=false;if(!host.hidden&&!document.hidden)timer=setTimeout(reload,k==='inventory'?120000:['market','skin'].includes(k)||k.startsWith('ranked')?60000:30000);}}
  }
  function enter(view){clearTimeout(timer);generation++;busy=false;state=view;chrome();status.textContent='';draw();main.scrollTop=0;(aside.querySelector('input')||at('header button:last-child')).focus({preventScroll:true});reload();}
  function go(kind,arg='',filter=''){if(state)stack.push(state);if(stack.length>14)stack.shift();
    const key=kind==='market'?'average':'monthScores';
    enter({kind,arg,filter,page:0,rarity:'',sort:'value-desc',coverage:'all',category:'all',weaponType:'',
      order:{key,direction:-1},payload:null});}
  function open(kind='search',arg='',filter=''){
    if(inMatch())return;
    if(host.hidden){previousFocus=document.activeElement;stack=[];state=null;}
    language=readLanguage();
    host.lang=language;
    window.__KS_CLIENT__?.close?.();host.hidden=false;window.dispatchEvent(new Event('ks-stats-visibility'));go(kind,arg,filter);(aside.querySelector('input')||at('header button:last-child')).focus();
  }
  function close(){if(host.hidden)return;clearTimeout(timer);generation++;busy=false;host.hidden=true;window.dispatchEvent(new Event('ks-stats-visibility'));state=null;stack=[];main.replaceChildren();
    if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});}
  // Refreshes can replace the focused button, moving focus back to the page.
  window.addEventListener('keydown',e=>{
    if(host.hidden || e.key!=='Escape' || e.isComposing)return;
    e.preventDefault();e.stopImmediatePropagation();close();
  },true);
  host.addEventListener('keydown',e=>{e.stopPropagation();
    if(e.key==='Tab'){const nodes=[...root.querySelectorAll('button:not(:disabled),input,select,summary,[tabindex="0"]')];
      if(e.shiftKey&&root.activeElement===nodes[0]){e.preventDefault();nodes.at(-1)?.focus();}
      if(!e.shiftKey&&root.activeElement===nodes.at(-1)){e.preventDefault();nodes[0]?.focus();}}});
  host.addEventListener('click',e=>{if(e.composedPath()[0]===host)close();});
  document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement)close();});
  document.addEventListener('visibilitychange',()=>{clearTimeout(timer);if(!document.hidden&&!host.hidden)reload();});
  window.__KS_KIRKA_STATS__=Object.freeze({open,close,isOpen:()=>!host.hidden});
  const surfaces=[
    ['.clans,.my-clan,.clan-profile,.clan-details,.champions-container,.list-top:has(.clan-name)','clans','Clans'],
    ['.trade-window,.trade,.inventory,.store,.shop,.marketplace,.market','market','Market'],
    ['.friends,.profile-cont,.profile-page,.card-profile,.player-profile','search','Players'],
    ['.servers','servers','Servers'],['.leaderboard-cont','leaderboard','Leaderboard']
  ];
  const clanNames='.clans .clan-name,.my-clan .clan-name,.list-top .clan-name,.champions-list .clan-name';
  const nativeRank='.champions-list .lists .items > .item';
  const clanAtRank=row=>Array.from(row.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
  function selectRank(event){
    const row=event.target.closest?.(nativeRank);if(!row||event.target.closest('[data-ks-public-action]'))return;
    const name=clanAtRank(row);if(!name||name==='~')return;
    if(event.type==='keydown'&&!['Enter',' '].includes(event.key))return;
    event.preventDefault();open('clan',name);
  }
  for(const ev of ['click','keydown'])document.addEventListener(ev,selectRank);
  const skinKey=value=>String(value??'').trim().normalize('NFKC').toLowerCase();
  const auctionRoute=()=>/^\/(?:hub\/)?auctions(?:\/|$)/i.test(location.pathname);
  const auctionCards='.auctions .lots > .lot,.auctions > .detail > .d-stage';
  const auctionNames='.auctions .lot > .lot-name,.auctions > .detail > .d-name';
  const auctionImages='.auctions .lot > .lot-img,.auctions .d-stage > .d-img';
  const skinCards=[
    ':is(.inventory,.trade-window,.trade) :is(.item-card,.inv-item,.inventory-item,.offer-item,.skin-card,.spray-card,.spray-item,[data-spray-name],.subject,.item)',
    ':is(.store,.shop,.market,.marketplace) :is(.skin-card,.item-card,.product-card,.market-card,.listing,.spray-card,.spray-item,[data-spray-name],[data-skin-name],.subject)',
    ':is(.store,.shop,.market,.marketplace) :is(.items,.skins,.product-list,.listings) > .item'
  ].join(',');
  const skinNames='.oi-name,.ii-name,.name-skin,.skin-name,.spray-name,.item-name,.listing-name,.name,.subj-title,.subject-name,[data-skin-name],[data-item-name],[data-spray-name]';
  const skinSurfaces=/^\/(?:inventory|trades?|store|shop|(?:hub\/)?market)(?:\/|$)/;
  const routeCards='.item-card,.skin-card,.product-card,.market-card,.listing,.inv-item,.inventory-item,.offer-item,.spray-card,.spray-item,[data-spray-name],[data-skin-name]';
  // Anchored buttons sit outside the game's cards, including cards implemented as native buttons.
  const cardActions=el('div');cardActions.id='ks-public-card-actions';
  const shortcuts=el('div');shortcuts.id='ks-public-shortcuts';
  const actions=el('div');actions.className='ks-public-actions';
  const shortcutStyle=el('style',`
    [data-ks-profile-anchor]{anchor-name:--ks-profile-id}
    #ks-profile-stats{position:absolute;position-anchor:--ks-profile-id;position-visibility:anchors-visible;
      left:calc(anchor(right) + .25rem);top:anchor(center);transform:translateY(-50%);
      width:1.55rem;height:1.55rem;display:grid;place-items:center;pointer-events:auto;
      background:var(--ks-visual-accent,#ffad00)!important;color:var(--ks-visual-accent-contrast,#110d08)!important;
      border:1px solid var(--ks-visual-accent-top,#ffbd21);box-shadow:0 1px 5px #0006;
      border-radius:50%;margin:0;padding:0;cursor:pointer;z-index:1}
    #ks-profile-stats svg{height:1.05rem;width:1.05rem;pointer-events:none}
    #ks-profile-stats svg path{stroke:var(--ks-visual-accent-contrast,#110d08)!important;fill:none!important}
    #ks-profile-stats:is(:hover,:focus-visible){outline:2px solid var(--ks-visual-text,#fff)}
    #ks-public-shortcuts{position:fixed;right:12px;bottom:12px;left:12px;z-index:2147483644;
      display:flex;justify-content:flex-end;align-items:flex-end;gap:8px;pointer-events:none}
    #ks-public-shortcuts[hidden],#ks-public-card-actions[hidden],#ks-public-card-actions button[hidden]{display:none}
    #ks-public-shortcuts .ks-public-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px;min-width:0}
    :is(#ks-public-shortcuts,#ks-public-card-actions) button{pointer-events:auto;font:750 calc(12px * var(--ks-visual-scale,1))/1.3 var(--ks-visual-font,"Segoe UI",sans-serif);
      color:var(--ks-visual-text,#f8f8fb);background:var(--ks-visual-control,#24252c);border:1px solid var(--ks-visual-border,#ff9a3266);
      border-radius:var(--ks-visual-radius,11px);box-shadow:0 4px 14px #0007;padding:8px 13px;cursor:pointer}
    :is(#ks-public-shortcuts,#ks-public-card-actions) button:is(:hover,:focus-visible){
      border-color:var(--ks-visual-accent,#ffa951);outline:1px solid var(--ks-visual-accent,#ffa951)}
    #ks-public-shortcuts button[data-ks-public-action=profile]{
      color:var(--ks-visual-accent-contrast,#110d08);background:var(--ks-visual-accent,#ff9600);padding:10px 16px}
    #ks-public-card-actions{position:fixed;inset:0;pointer-events:none;z-index:2147483643}
    #ks-public-card-actions button{position:fixed;position-visibility:anchors-visible;
      left:calc(anchor(left) + 5px);bottom:calc(anchor(bottom) + 5px);padding:3px 7px;
      color:var(--ks-visual-accent-contrast,#110d08);background:var(--ks-visual-accent,#ff9600);border-color:var(--ks-visual-accent,#ffbc26)}
    #ks-public-card-actions [data-ks-public-action=profile]{
      bottom:auto;top:calc(anchor(top) + 6px);left:calc(anchor(left) + 6px)}
    #ks-public-card-actions button[data-trade-card]{
      top:calc(anchor(top) + 4px);bottom:auto;left:auto;right:calc(anchor(right) + 4px);
      padding:3px 5px}
    #ks-public-card-actions button svg{display:block;width:17px;height:17px}
    /* Lots and the preview are positioned containers. Keep each button in
       its own card so ticking prices don't relayout fixed anchors. */
    .auctions button[data-auction-card]{
      position:absolute;right:3px;top:50%;transform:translateY(-50%);z-index:2;
      box-sizing:border-box;width:min(28px,12%);height:auto;aspect-ratio:1;cursor:pointer;
      color:var(--ks-visual-accent-contrast,#110d08)!important;background:var(--ks-visual-accent,#ff9600)!important;
      border:1px solid var(--ks-visual-accent,#ffbc26);box-shadow:0 2px 6px #0006;
      padding:0;display:grid;place-items:center;border-radius:50%}
    .auctions button[data-auction-card] svg{width:70%;height:auto;pointer-events:none}
    .auctions button[data-auction-card]:is(:focus-visible,:hover){outline:2px solid var(--ks-visual-text,#fff)}
    .auctions button[data-auction-card][hidden]{display:none}
  `);
  document.head.append(shortcutStyle);
  // Only watch modal visibility while there are floating buttons to hide.
  // A permanent html:has(...) rule invalidated unrelated server and store
  // buttons on every Vue mount, even when no card actions were present.
  const modalStyle=el('style',`
    /* A private trade is itself a modal. Limit the exception to its
       own cards and hide them as soon as another dialog opens. */
    html:has(:is(.vm--container,.modals-container):not([hidden],[style*="display: none"],[style*="display:none"])
      :is(.vm--overlay,.vm--modal):not([hidden],[aria-hidden="true"],[style*="display: none"],[style*="display:none"]),
      .trade-overlay .trade-window,dialog[open],[role="dialog"][aria-modal="true"]:not([hidden],[aria-hidden="true"],[style*="display: none"],[style*="display:none"]))
      :is(#ks-public-card-actions button:not([data-trade-card]),.auctions button[data-auction-card]) { display:none }
    html:has(.vm--container:not([hidden],[style*="display: none"],[style*="display:none"]) .vm--modal:not([data-ks-trade-owner],[hidden],[aria-hidden="true"],[style*="display: none"],[style*="display:none"]),
      dialog[open]:not([data-ks-trade-owner]),[role="dialog"][aria-modal="true"]:not([data-ks-trade-owner],[hidden],[aria-hidden="true"],[style*="display: none"],[style*="display:none"]))
      #ks-public-card-actions button[data-trade-card] { display:none }
    html:has(.trade-window :is(.confirm-overlay,.confirm-dialog,.trade-confirmation,.confirm-modal),
      #view :is(.input .selected.open,.input .items.open,.input .items[style*="display: flex"],.multi-select.open,.multiselect.open,[aria-expanded="true"][role="combobox"],[role="listbox"]:not([hidden]))) #ks-public-card-actions {display:none}
  `);
  const auctionButtons=new Set();
  function syncModalStyle(){
    const needed=cardActions.childElementCount||auctionButtons.size;
    if(needed && !modalStyle.isConnected)document.head.append(modalStyle);
    else if(!needed)modalStyle.remove();
  }
  new MutationObserver(syncModalStyle).observe(cardActions,{childList:true});
  let pickedDetail=null,actionSignature='',anchorSerial=0;
  const attached=new Map();
  const itemVisibilityThreshold=0.99;
  const cardVisibility=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const record=attached.get(entry.target);
      if(!record)continue;
      if(entry.isIntersecting&&entry.intersectionRatio>=itemVisibilityThreshold){
        showCardButton(entry.target,record);
      }else hideCardButton(entry.target,record);
    }
  },{threshold:itemVisibilityThreshold});
  const profileVisibility=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const record=attached.get(entry.target);
      if(!record)continue;
      if(entry.isIntersecting)showCardButton(entry.target,record);
      else hideCardButton(entry.target,record);
    }
  });
  shortcuts.append(actions);document.body.append(shortcuts,cardActions);
  const lowMode=()=>document.documentElement.hasAttribute('data-ks-ultra-low');
  // The Performance preset skips lobby-wide discovery. A mounted profile
  // needs only its two player actions, even with custom cosmetics disabled.
  const controlsVisible=()=>!document.hidden&&(!lowMode()||auctionRoute()||window.__KS_GAME_RUNTIME__?.scene==='profile')&&!inMatch()&&!document.documentElement.matches('[data-ks-settings-open],[data-ks-native-menu-open]');
  function visibleNode(node){
    return !!node?.getClientRects().length&&getComputedStyle(node).visibility==='visible';
  }
  function inMatch(){
    return !!document.pointerLockElement||/^\/games(?:\/|$)/.test(location.pathname)||
      window.__KS_GAME_RUNTIME__?.scene==='match';
  }
  let inlineProfile=null;
  function clearInlineProfile(){
    if(!inlineProfile)return;
    inlineProfile.anchor.removeAttribute('data-ks-profile-anchor');
    inlineProfile.button.remove();
    inlineProfile=null;
  }
  function setActionsVisibility(){
    shortcuts.hidden=cardActions.hidden=!host.hidden||!controlsVisible();
    for(const button of auctionButtons)button.hidden=cardActions.hidden;
    if(shortcuts.hidden)clearInlineProfile();
  }
  window.addEventListener('ks-stats-visibility',syncDiscovery);
  window.addEventListener('ks-settings-visibility',syncDiscovery);
  window.addEventListener('ks-native-menu-visibility',syncDiscovery);
  function routeChanged(){
    pickedDetail=null;
    syncDiscovery();
  }
  window.__KS_GAME_RUNTIME__?.on?.('route',routeChanged);
  window.navigation?.addEventListener('currententrychange',routeChanged);
  window.addEventListener('popstate',routeChanged);
  let lobbyButton=null,lobbyRegion='';
  async function lobbyLatency(manual=false){
    const rt=window.__KS_GAME_RUNTIME__;
    const target=rt?.scene==='lobby'&&controlsVisible()?document.querySelector('.select-region'):null;
    let region=target?.getClientRects().length?target.textContent.trim().toLowerCase():'';
    if(region==='oce')region='oceania';
    if(!['eu','na','sa','asia','india','oceania'].includes(region)){lobbyButton?.remove();lobbyButton=null;lobbyRegion='';return;}
    if(!lobbyButton?.isConnected||lobbyRegion!==region){
      lobbyButton?.remove();lobbyRegion=region;
      lobbyButton=btn('HTTP —',()=>lobbyLatency(true));lobbyButton.dataset.ksPublicAction='latency';
      lobbyButton.title=t('Regional room-list HTTP response time.')+' '+t('Click to refresh (30-second cache).');
      target.after(lobbyButton);
    }
    if(!manual)return;
    const button=lobbyButton;
    if(button.disabled)return;
    button.disabled=true;
    try{
      const {data}=await api.get('latency',region);
      button.textContent=data.httpMs==null?'HTTP —':'HTTP '+data.httpMs+' ms';
      button.title=t('Regional room-list HTTP response time.')+' '+t('Last successful read')+' · '+(data.lastSuccess?new Date(data.lastSuccess).toLocaleTimeString(language):'—')+'. '+t('Click to refresh (30-second cache).');
    }catch{button.textContent='HTTP —';button.title=t('Regional measurement unavailable');}
    finally{button.disabled=false;}
  }
  let lobbyCheck=0;
  window.__KS_GAME_RUNTIME__?.on?.('refresh',()=>{if(Date.now()>lobbyCheck){lobbyCheck=Date.now()+3000;void lobbyLatency();}});
  const modalProfile='#profile-modal-modal,.profile-modal-cont,.vm--modal .profile-cont,.vm--modal .profile-page';
  const profilePanels='.profile-cont,.profile-page,.card-profile,.player-profile,.profile-modal,.profile-holder';
  const clanPanels='.my-clan,.clan-profile,.clan-details';
  const profileIds='.friends .friend-id,.friends [data-friend-id],.member-shortid';
  function readPublicId(text){
    const value=String(text||'').trim();
    return /^#?[a-z\d]{6}$/i.test(value)?value.replace(/^#/,''):'';
  }
  function profileId(panel){
    const onPanel=readPublicId(panel.dataset.playerId||panel.dataset.shortId);
    if(onPanel)return onPanel;
    for(const node of panel.querySelectorAll('.card-profile .copy-cont .value,.short-id,.shortid,.profile-id,.player-id,.profile-code,[data-player-id],[data-short-id]')){
      if(!visibleNode(node))continue;
      const direct=readPublicId(node.dataset.playerId||node.dataset.shortId||node.textContent);
      const marked=readPublicId(node.textContent.match(/#[a-z\d]{6}(?![a-z\d])/i)?.[0]);
      if(direct||marked)return direct||marked;
    }
    // Never use a background route or unrelated card while the modal loads.
    if(panel.closest(modalProfile))return '';
    const visibleId=readPublicId(panel.textContent.match(/#[a-z\d]{6}(?![a-z\d])/i)?.[0]);
    const path=location.pathname.match(/^\/(?:profile|player)\/([a-z\d]{6})\/?$/i);
    return visibleId||readPublicId(path?.[1]);
  }
  function skinData(card,selector){
    const label=[...card.querySelectorAll(skinNames)].find(label=>label.closest(selector)===card);
    const spray=card.dataset.sprayName||label?.dataset.sprayName;
    const name=spray||card.dataset.skinName||card.dataset.itemName||label?.dataset.skinName||label?.dataset.itemName||label?.textContent;
    const type=spray||card.matches('.spray-card,.spray-item')?'Spray':
      card.dataset.weaponType||card.dataset.skinType||card.querySelector('.weapon-type,.skin-type,.item-type')?.textContent||'';
    return {name:name?.trim(),type:type.trim()};
  }
  // The selected item's name is a sibling of the stage. Anchor to the
  // image area so a tall bid history cannot push the button off screen.
  function auctionItem(card){
    const lot=card.matches('.lot');
    const container=lot?card:card.parentElement;
    const name=container?.querySelector(lot?':scope > .lot-name':':scope > .d-name')?.textContent.trim();
    const img=card.querySelector(lot?':scope > .lot-img':':scope > .d-img');
    if(!name||!img)return null;
    const type=Array.from(img.classList).find(s=>/^(?:AR-9|Bayonet|LAR|M60|MAC-10|Revolver|SCAR|Shark|Tomahawk|VITA|Weatie)$/i.test(s));
    return {name,arg:JSON.stringify([name,type||(img.classList.length===1?'Character':'')])};
  }
  function updateAuctions(used){
    for(const card of document.querySelectorAll(auctionCards)){
      const item=auctionItem(card);
      if(item)attachCardButton(card,'item',['skin',item.arg],t('Skin details')+' · '+item.name,used,true);
    }
  }
  function labelCardButton(record){
    if(record.button&&record.button.title!==record.label){
      record.button.title=record.label;
      record.button.setAttribute('aria-label',record.label);
    }
  }
  function showCardButton(card,record){
    if(record.button||!card.isConnected)return;
    const button=btn('',event=>{
      if(record.auction){
        event.stopPropagation();
        // A live lot can change before the batched observer runs.
        if(!auctionRoute()||!controlsVisible()||!host.hidden||!visibleNode(card)||
           record.button!==button||auctionItem(card)?.arg!==record.args[1]){schedule();return;}
      }
      open(...record.args);
    });
    if(record.auction){
      button.dataset.auctionCard='';
      // Auction cards live inside Kirka's theme cascade, unlike the market
      // portal. Resolve the current palette even when Kirka restyles buttons.
      button.style.setProperty('background','var(--ks-visual-accent,#ff9600)','important');
      button.style.setProperty('color','var(--ks-visual-accent-contrast,#110d08)','important');
      button.style.setProperty('border-color','var(--ks-visual-accent,#ff9600)','important');
    }
    button.dataset.ksPublicAction=record.action;
    if(card.closest('.trade-window')&&card.matches('.inv-item,.offer-item')&&card.closest('.trade-overlay,.vm--modal,dialog,[role="dialog"]')){
      button.dataset.tradeCard='';
      // Teleported anchors must precede the fixed action layer.
      if(cardActions.compareDocumentPosition(card)&Node.DOCUMENT_POSITION_FOLLOWING)document.body.append(cardActions);
    }
    if(record.action==='item')button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 20h16M6 17v-5m6 5V8m6 9V4"/></svg>';
    else button.textContent='Kirka Stats';
    record.button=button;
    labelCardButton(record);
    if(record.auction){
      for(const path of button.querySelectorAll('svg,svg path')){
        path.style.setProperty('stroke','var(--ks-visual-accent-contrast,#110d08)','important');
        path.style.setProperty('fill','none','important');
      }
      button.hidden=cardActions.hidden;
      button.onkeydown=event=>{
        if(event.key==='Enter'||event.key===' ')event.stopPropagation();
      };
      auctionButtons.add(button);
      syncModalStyle();
      card.append(button);
      return;
    }
    const anchor='--ks-stat-'+(++anchorSerial);
    record.previous=card.style.getPropertyValue('anchor-name');
    record.priority=card.style.getPropertyPriority('anchor-name');
    button.style.setProperty('position-anchor',anchor);
    record.anchorValue=record.previous&&record.previous!=='none'?record.previous+', '+anchor:anchor;
    card.style.setProperty('anchor-name',record.anchorValue,record.priority);
    cardActions.append(button);
  }
  function hideCardButton(card,record){
    if(!record.button)return;
    record.button.remove();
    if(record.auction){
      auctionButtons.delete(record.button);
      record.button=null;
      syncModalStyle();
      return;
    }
    record.button=null;
    if(card.style.getPropertyValue('anchor-name')!==record.anchorValue)return;
    if(record.previous)card.style.setProperty('anchor-name',record.previous,record.priority);
    else card.style.removeProperty('anchor-name');
  }
  function removeCard(card,record){
    record.observer.unobserve(card);
    hideCardButton(card,record);
    attached.delete(card);
  }
  function attachCardButton(card,action,args,label,used,auction=false){
    used.add(card);
    let record=attached.get(card);
    if(!record){
      const observer=action==='item'?cardVisibility:profileVisibility;
      record={action,observer,auction};attached.set(card,record);
      observer.observe(card);
    }
    if(auction&&record.button&&!card.contains(record.button)){
      hideCardButton(card,record);
      record.observer.unobserve(card);
      record.observer.observe(card);
    }
    record.args=args;
    record.label=label;
    labelCardButton(record);
  }
  function updateCardActions(route){
    const trade=document.querySelector('.trade-window');
    const owner=trade?.closest('.vm--modal,dialog,[role="dialog"]');
    for(const node of document.querySelectorAll('[data-ks-trade-owner]')){
      if(node!==owner)node.removeAttribute('data-ks-trade-owner');
    }
    if(owner)owner.toggleAttribute('data-ks-trade-owner',true);
    const used=new Set();
    if(auctionRoute()){
      updateAuctions(used);
      if(!trade){
        for(const [card,record] of attached)if(!used.has(card))removeCard(card,record);
        return;
      }
    }
    const profiles=[...document.querySelectorAll(profilePanels)].filter(visibleNode);
    for(const panel of profiles){
      if(panel.closest(modalProfile))continue;
      if(profiles.some(child=>child!==panel&&panel.contains(child)))continue;
      const id=profileId(panel),name=panel.querySelector('.nickname,.username,.player-name')?.textContent.trim()||'';
      attachCardButton(panel,'profile',id?['player',id]:['search','',name],
        t('Open player statistics')+(name?' · '+name:''),used);
    }
    const selector=skinSurfaces.test(route)?skinCards+','+routeCards:skinCards;
    for(const card of document.querySelectorAll(selector)){
      const {name,type}=skinData(card,selector);
      if(name)attachCardButton(card,'item',['skin',JSON.stringify([name,type])],t('Skin details')+' · '+name,used);
    }
    for(const [card,record] of attached)if(!used.has(card))removeCard(card,record);
  }
  let actionProfile;
  // Keep the native copy target, its text and its hit area intact. An
  // anchored sibling follows the profile when the dialog moves or zooms.
  function syncInlineProfile(profile,id){
    const value=id && [...profile.querySelectorAll('.card-profile .copy-cont .value,.short-id,.shortid,.profile-id,.player-id,.profile-code')]
      .find(node=>visibleNode(node)&&readPublicId(node.textContent)===id);
    const anchor=value && (value.closest('.copy-cont,button,a')||value);
    if(anchor && inlineProfile?.anchor===anchor && inlineProfile.id===id &&
       inlineProfile.button.isConnected)return;
    clearInlineProfile();
    if(!anchor || !profile.contains(anchor))return;
    const button=btn('',event=>{
      event.stopPropagation();
      if(inlineProfile?.button!==button||!controlsVisible()||!host.hidden||
        !visibleNode(anchor)||profileId(profile)!==id){schedule();return;}
      // Use the same top-modal check and player route as the corner action.
      actions.querySelector('[data-ks-public-action="profile"]')?.click();
    });
    button.id='ks-profile-stats';
    button.title='Kirka Stats · #'+id;
    button.setAttribute('aria-label',button.title);
    button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M3 20h18M6 16v-6m6 6V4m6 12V8"/></svg>';
    anchor.setAttribute('data-ks-profile-anchor','');
    inlineProfile={anchor,button,id};
    anchor.after(button);
  }
  function nativeLinks(){
    setActionsVisibility();
    if(!host.hidden||!controlsVisible())return;
    const available=new Map();
    const add=(key,kind,label,arg='',filter='')=>available.set(key,{kind,label,arg,filter});
    // Vue teleports the current profile into a modal. The usual anchored
    // card buttons are deliberately hidden there to protect confirmations.
    // Both profile entry points must follow only the active modal.
    const profile=[...document.querySelectorAll(modalProfile)].filter(visibleNode).at(-1);
    if(!profile&&lowMode()&&auctionRoute())updateCardActions(location.pathname);
    if(!profile&&!lowMode()){
      const route=location.pathname.toLowerCase();
      for(const [selector,kind,label] of surfaces){
        const onPage=[...document.querySelectorAll(selector)].some(visibleNode);
        if(onPage||({clans:/\/clans(?:\/|$)/,market:skinSurfaces,
          search:/^\/(?:profile|friends|player)(?:\/|$)/,servers:/^\/servers(?:\/|$)/,
          leaderboard:/\/(?:ranked|leaderboard)(?:\/|$)/})[kind]?.test(route))add(kind,kind,'Kirka Stats · '+t(label));
      }
      updateCardActions(route);
      const clan=[...document.querySelectorAll(clanPanels)].find(visibleNode);
      if(clan){
        const name=clan.querySelector('.clan-name,.clan-title,.name')?.textContent.trim();
        add('clan',name?'clan':'clans',t('Clan details'),name||'');
      }
      if(pickedDetail&&!visibleNode(pickedDetail.node))pickedDetail=null;
      if(pickedDetail&&!available.has(pickedDetail.key)){
        add(pickedDetail.key,pickedDetail.kind,pickedDetail.label,pickedDetail.arg);
      }
    }
    if(profile){
      const id=profileId(profile);
      const owner=profile.closest('.vm--modal,dialog,[role="dialog"]');
      const top=[...document.querySelectorAll('.vm--modal,dialog[open],[role="dialog"][aria-modal="true"]')].filter(visibleNode).at(-1);
      if(id&&(!top||top===owner))add('profile','player','Kirka Stats · #'+id,id);
    }
    const signature=JSON.stringify([...available]);
    if(signature!==actionSignature||actionProfile!==profile){
      actionProfile=profile;
      actionSignature=signature;
      actions.replaceChildren(...[...available].map(([key,{kind,label,arg,filter}])=>{
        const shortcut=btn(label,()=>{
          if(key==='profile'){
            if(!visibleNode(profile)||profileId(profile)!==arg){schedule();return;}
            const top=[...document.querySelectorAll('.vm--modal,dialog[open],[role="dialog"][aria-modal="true"]')].filter(visibleNode).at(-1);
            if(top&&!top.contains(profile))return;
          }
          open(kind,arg,filter);
        });shortcut.dataset.ksPublicAction=key;return shortcut;
      }));
    }
    syncInlineProfile(profile,available.get('profile')?.arg);
    if(profile||lowMode())return;
    for(const row of document.querySelectorAll(nativeRank)){
      const name=clanAtRank(row);if(!name||name==='~')continue;
      const label=t('Clan details')+' · '+name;
      if(row.getAttribute('aria-label')===label)continue;
      row.tabIndex=0;row.setAttribute('role','button');row.setAttribute('aria-label',label);row.style.cursor='pointer';
    }
  }
  function offerContext(event){
    const n=event.target;
    if(!(n instanceof Element)||!observing||!host.hidden||shortcuts.contains(n)||cardActions.contains(n))return;
    const clan=n.closest(clanNames);
    const name=clan?.textContent.trim();
    if(name&&name!=='~'){
      if(pickedDetail?.node!==clan||pickedDetail.arg!==name){
        pickedDetail={node:clan,key:'clan',kind:'clan',arg:name,label:t('Clan details')};
        schedule();
      }
      return;
    }
    const friend=n.closest(profileIds);
    const id=friend&&readPublicId(friend.dataset.friendId||friend.textContent);
    if(id&&(pickedDetail?.node!==friend||pickedDetail.arg!==id)){pickedDetail={node:friend,key:'friend-profile',kind:'player',arg:id,label:t('Profile')};schedule();}
  }
  let scheduled=false;
  function schedule(){
    if(scheduled||document.hidden||document.pointerLockElement)return;
    scheduled=true;setTimeout(()=>{scheduled=false;nativeLinks();},100);
  }
  const discoverySurfaces=surfaces.map(([selector])=>selector).concat(profilePanels,clanPanels).join(',');
  const changedRoots=['#view',discoverySurfaces,routeCards,modalProfile,'.vm--modal,dialog,[role="dialog"]'].join(',');
  const auctionRoots=['.auctions','.lots','.lot','.d-stage','.trade-window',modalProfile].join(',');
  const auctionChanges=[auctionRoots,'.detail',auctionNames,auctionImages].join(',');
  const watch=new MutationObserver(changes=>{
    if(scheduled)return;
    // Auction clocks and bids tick in batches. Ignore them even when the
    // browser delivers more than twelve changes at once.
    if(auctionRoute()){
      if(changes.some(({type,target,addedNodes,removedNodes,attributeName})=>{
        if(target===cardActions||target===actions)return false;
        if(type==='childList'&&addedNodes.length+removedNodes.length===1){
          const el=addedNodes[0]||removedNodes[0];
          // Ignore our own scroll-in/out. Rediscover a button removed by Vue.
          if(el.matches?.('[data-auction-card]')&&(!removedNodes.length||!auctionButtons.has(el)))return false;
        }
        const node=target.nodeType===1?target:target.parentElement;
        if(!node||node.matches('[data-auction-card]'))return false;
        if(node.closest(modalProfile))return true;
        if(type==='characterData')return !!node.closest(auctionNames+',.trade-window .ii-name,.trade-window .oi-name');
        if(node.closest('.trade-window'))return true;
        if(type==='attributes')return node.matches(auctionImages+','+modalProfile)||attributeName==='hidden';
        return node.matches(auctionNames+',.lots,.d-stage,.lot,.detail')||
          [...addedNodes,...removedNodes].some(el=>el.nodeType===1&&(
            el.matches(auctionChanges)||(el.childElementCount&&el.querySelector(auctionRoots))));
      }))schedule();
      return;
    }
    // A page or dialog mount can produce hundreds of nested mutations.
    // Coalesce before running descendant selectors, not after scanning them.
    if(changes.length>12){
      // IntersectionObserver adds and removes a batch of our own anchors
      // on scroll. Only a game-side mutation can require card discovery.
      if(changes.some(({target})=>target!==cardActions&&target!==actions))schedule();
      return;
    }
    if(changes.some(({type,target,addedNodes,removedNodes,attributeName})=>{
      const element=target.nodeType===1?target:target.parentElement;
      if(!element||element.closest('#right-interface,#lobby-group,#ks-public-card-actions,#ks-public-shortcuts,#settings-modal,.settings-holder,#mode-selection-modal'))return false;
      if(element.closest(modalProfile))return true;
      if(type==='characterData')return !!element.closest(skinNames+','+nativeRank+','+profilePanels+','+clanNames);
      if(type==='attributes')return element.matches(changedRoots)||
        (attributeName.startsWith('data-')&&!!element.closest(discoverySurfaces));
      if(element.closest(discoverySurfaces)&&element.matches(skinNames+','+nativeRank))return true;
      return [...addedNodes,...removedNodes].some(node=>node.nodeType===1&&(
        node.matches(changedRoots+','+skinCards+','+nativeRank+','+skinNames)||
        (node.childElementCount && !!node.querySelector(changedRoots+','+nativeRank+','+skinNames))
      ));
    }))schedule();
  });
  let observing=false;
  function syncDiscovery(){
    if(inMatch()&&!host.hidden){close();return;}
    setActionsVisibility();
    const needed=host.hidden&&controlsVisible();
    if(needed!==observing){
      observing=needed;
      if(needed)watch.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,
        attributeFilter:['class','hidden','data-player-id','data-short-id','data-skin-name','data-item-name','data-weapon-type','data-skin-type','data-spray-name']});
      else watch.disconnect();
      for(const event of ['pointerover','focusin','click']){
        if(needed)document.addEventListener(event,offerContext,{passive:true});
        else document.removeEventListener(event,offerContext);
      }
    }
    if((lowMode()&&!auctionRoute())||inMatch()){
      for(const [card,record] of attached)removeCard(card,record);
      lobbyButton?.remove();lobbyButton=null;
    }
    if(needed)schedule();
  }
  document.addEventListener('visibilitychange',syncDiscovery);
  document.addEventListener('pointerlockchange',syncDiscovery);
  window.addEventListener('ks-performance-mode',syncDiscovery);
  window.__KS_GAME_RUNTIME__?.on?.('scene',syncDiscovery);
  window.addEventListener('ks-language-changed',()=>{
    language=readLanguage();
    nativeLinks();
  });
  syncDiscovery();
  nativeLinks();
})();
