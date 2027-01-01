/* KS Client 1.1.18 – Electron unified game overlay. */
(() => {
  'use strict';
  if (window.__KS_CLIENT__) return;
  // Single build label for all current-version UI and settings exports.
  // Historical changelog items deliberately retain their original version.
  const CLIENT_VERSION='1.1.18';
  const CLIENT_LABEL=CLIENT_VERSION;
  const previewOS=['darwin','linux'].includes(window.__KS_RUNTIME__?.platform);

  const allowedHosts = new Set([
    'kirka.io',
    'www.kirka.io',
    'kirka-stats.lovable.app',
    'kirka-clan-tracker-notpro9.lovable.app'
  ]);
  if (!allowedHosts.has(location.hostname) || location.protocol !== 'https:') return;

  const isGamePage = location.hostname === 'kirka.io' || location.hostname === 'www.kirka.io';
  const legacyWindows=window.__KS_LEGACY_WINDOWS__===true;
  const KEY = 'ksclient.settings.alpha';
  const baseColors = {
    customAccent:['accent','Custom accent color'],customBackground:['bg','Background color'],
    customPanel:['panel','Panel color'],customText:['text','Text color'],customMuted:['muted','Muted text color']
  };
  const surfaceColors = {
    customBar:['bar','Navigation background'],customCard:['card','Card background'],
    customControl:['control','Button background'],customHover:['hover','Hover background'],
    customSelected:['selected','Selected background'],customInput:['input','Input background'],
    customBorder:['border','Border color']
  };
  const detailColors = {
    customPrimaryText:['accent-contrast','Primary button text'],
    customLink:['link','Link color'],customProgress:['progress','Progress color'],
    customBadge:['badge','Badge background'],customLobbyGlow:['lobby-glow','Lobby lighting color']
  };
  const extraColors={...surfaceColors,...detailColors};
  const colorSettings={...baseColors,...extraColors};
  const extraColorDefaults=Object.fromEntries(Object.keys(extraColors).map(key=>[key,'']));
  const fonts=['Segoe UI','Arial','Verdana','Tahoma','Consolas','KS Custom Font'];
  const amberPalette=Object.freeze({
    accent:'#ff9d05',bg:'#090a0f',panel:'#181920',text:'#f7f7fa',muted:'#b2b1bb',
    bar:'#111217',card:'#1e1f26',control:'#282930',hover:'#3b3532',
    selected:'#583a1d',input:'#0e0e13',border:'#303039',
    'accent-contrast':'#100d08',link:'#ffb33c',progress:'#ff9b0a',
    badge:'#19181a','lobby-glow':'#ffb438'
  });
  const projectiles=window.__KS_PROJECTILE_STYLES__;
  const vfx=projectiles?.presets||{};
  const vfxDefaults=projectiles?.vfxDefaults||{};
  const vfxFields=group=>Object.values(vfx[group]||{}).flat();
  const isVfx=(group,style)=>!!vfx[group]&&Object.hasOwn(vfx[group],style);
  const vfxKeys=(group,style)=>isVfx(group,style)?vfx[group][style]:[group+'Color',group+'SecondColor'];
  const soundKeys=['menuSound','closeSound','tabSound','startSound','endSound','weaponSound','hitSound','killSound','streakSound','deathSound'];
  const soundBank=window.__KS_SOUND_BANK__||{};
  delete window.__KS_SOUND_BANK__;
  const soundDefaults=Object.fromEntries(soundKeys.flatMap(k=>[[k+'Enabled',false],[k+'Volume',k==='tabSound'?18:35],[k+'Cue','']]));
  const defaults = Object.freeze({
    ...soundDefaults,
    ...vfxDefaults,markerVfxSize:64,killVfxSize:88,
    crosshairEnabled: false,
    shape: 'cross',
    color: '#f4a61c',
    size: 14,
    gap: 6,
    thickness: 2,
    opacity: 100,
    centerDot: false,
    previewBackground: 'default',
    centerDotShape: 'circle', centerDotSize: 3, centerDotColor: '#ffffff',
    centerDotOutline: false, centerDotOutlineColor: '#000000', centerDotOutlineThickness: 1,
    outlineEnabled: false, outlineColor: '#000000', outlineThickness: 2,
    shadowEnabled: false, shadowColor: '#000000', shadowBlur: 4, shadowOffsetX: 1, shadowOffsetY: 2,
    showFPS: false,
    killStyle:'Game', killColor:'#ffb839', killSize:34, killDuration:480, markerStyle:'Game', markerColor:'#ffffff',
    indicatorStyle:'Game', indicatorColor:'#ff4242', indicatorSize:100, indicatorWidth:2, indicatorOpacity:100,
    indicatorOutline:false, indicatorGlow:0, indicatorMotion:'Instant', indicatorDuration:400,
    markerOpacity:100, markerRotation:0, markerOutline:false, markerOutlineColor:'#000000',
    markerOutlineWidth:1, markerMotion:'Instant', markerDuration:220, markerSize:28, markerWidth:3, markerGap:4, shotStyle:'Game', shotColor:'#ffffff',
    holeStyle:'Game', holeColor:'#ed803c', holeSize:90, holeOpacity:100, holeTexture:'Solid', holeOutline:0, holeGlow:0,
    shotSecondColor:'#ff8b38', shotBrightness:100, shotGlow:0, shotSize:100, shotOpacity:100, shotAnimation:100,
    trailStyle:'Game', trailColor:'#00cbff', trailSecondColor:'#9b7aff', trailGradient:0, trailWidth:100, trailLength:100, trailOpacity:100, trailGlow:0, trailFade:15, trailAnimation:100, damageStyle:'Game', damageFont:'Impact', damageColor:'#ffb839', damageSize:166,
    damageWeight:700, damageOutlineColor:'#161616', damageOutlineWidth:0, damageShadow:0, damageGlow:0, damageOpacity:100, damageSecondColor:'#ffffff', damageMotion:'Game',
    fpsSource: 'browser',
    showHUD: true,
    showBadge: true,
    fpsPosition: 'top-left',
    uiScale: 100,
    reduceMotion: false,
    uiAnimations: true,
    customCSSEnabled: false,
    customCSSNativeBase: true,
    customCSS: '',
    menuResolution: 'native',
    smoothGameEdges: false, temporalAA:false, taaSharpness:25,
    gameResolution: 'native',stretchMode:'native',stretchCustom:'1440x1080',supersampling:100,fsrMode:0,fsrSharpness:75,msaaSamples:4,casEnabled:false,casStrength:35,
    fpsLimit: 0, fpsMode:'fixed', lobbyCap:30, settingsCap:20, backgroundCap:30,
    gpuPreference:'default', qualityProfile:'Custom', qualityRevision:1, customGraphics:{},
    textureFiltering:8, mipmapLODBias:0, collectMatchTiming:false,
    smoothPreset: 'Native',
    showGraph: true, frametimeHUD:false,
    limitSettingsFPS: true,
    limitLobbyFPS: true,
    protectUnlockedMenus: true,
    limitUnfocusedFPS: false,
    eyeEnabled: false, eyePreset: 'Normal', eyeBrightness: 100, eyeContrast: 100, eyeSaturation: 100, eyeWarmth: 0, eyeSoftness: 0,
    comfortStillMenus:false, comfortReading:false,
    breakReminderMinutes: 0,
    lowLatency: false, prioritizeMatchInput: true,
    customVisualsEnabled:true, themePreset:'Amber',
    playerColorsEnabled:false,playerHeadSeparate:false,playerBodyColor:'#2fd1af',playerHeadColor:'#ffb32e',
    ...Object.fromEntries(Object.entries(baseColors).map(([key,[role]])=>[key,amberPalette[role]])),
    ...extraColorDefaults, gameThemeEnabled: true,
    themeSurface:'Solid',themeGlow:0,themeRadius:12,themePattern:'None',themeDensity:'Comfortable',
    fontFamily: 'Segoe UI', fontSize: 110, gameFontEnabled: true,
    menuImageEnabled: true, menuSelector: '', uiImageSelector: '', menuSoundEnabled: false,
    hitSoundEnabled:false,killSoundEnabled:false,menuSoundVolume:28,hitSoundVolume:40,killSoundVolume:45,
    effectKits:[],
    minimalHUD: false, minimalSelectors: '', customCrosshairPresets: [],
    language: 'en', shortcuts: {}, communityThemes: [],
    gameKeystrokes: false, gameListFilters: true, gameScreenshotKey: false,
    gameAutoMouseCapture: true, gameQuickJoin: true, lookInputMode:'game',
    gameKeysPosition:'bottom-left', gameKeysScale:100,
    autoCheckUpdates: true, autoDownloadUpdates: true, autoInstallUpdates: true, updateChannel: 'stable'
  });

  function stored() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (_) { return {}; } }
  const fpsOptions=[30,60,75,90,120,144,165,180,200,240,280,300,360,480,500,600,1000,2000];
  const menuCaps=[20,30,45,...fpsOptions.slice(1)];
  const capOptions=menuCaps.map(value=>({value,label:value+' FPS'}));
  const optionNames=names=>names.map(value=>({value,label:value}));
  const graphicsProfiles = {
    Performance:{
      description:'720p, uncapped match FPS, no extra edge smoothing or texture filtering. Pauses custom visuals and limits lobby, Settings and background rendering to 30 FPS.',
      settings:{gameResolution:'720',fpsMode:'fixed',fpsLimit:0,smoothGameEdges:false,textureFiltering:0,
        customVisualsEnabled:false,lowLatency:true,uiAnimations:false,lobbyCap:30,settingsCap:30,backgroundCap:30,
        collectMatchTiming:false,frametimeHUD:false,showFPS:false},
    },
    Balanced:{
      description:'Native resolution, monitor refresh rate cap, edge smoothing off and 2× texture filtering. Keeps the KS theme and simple combat effects.',
      settings:{gameResolution:'native',fpsMode:'monitor',fpsLimit:0,smoothGameEdges:false,textureFiltering:2,
        customVisualsEnabled:true,gameThemeEnabled:true,gameFontEnabled:true,lowLatency:true,uiAnimations:false,
        lobbyCap:45,settingsCap:30,backgroundCap:30,killStyle:'Ripple',markerStyle:'Classic',shotStyle:'Game',
        trailStyle:'Game',damageStyle:'Game',indicatorStyle:'Game',holeStyle:'Game'},
    },
    High:{
      description:'Native resolution and a monitor refresh rate cap, with edge smoothing and up to 8× texture filtering. Enables the KS theme, crosshair, animations and all seven custom combat effects. Lobby, Settings and background: 60, 60 and 30 FPS.',
      settings:{gameResolution:'native',fpsMode:'monitor',fpsLimit:0,smoothGameEdges:true,textureFiltering:8,
        customVisualsEnabled:true,gameThemeEnabled:true,gameFontEnabled:true,crosshairEnabled:true,menuImageEnabled:true,
        reduceMotion:false,lowLatency:false,uiAnimations:true,lobbyCap:60,settingsCap:60,backgroundCap:30},
    },
    'Ultra High':{
      description:'Up to 200% supersampling, 16× filtering, Smooth edges and TAA with 35% sharpening. Reduces distant shimmer. Requires a powerful GPU.',
      settings:{gameResolution:'native',supersampling:200,smoothGameEdges:true,temporalAA:true,taaSharpness:35,textureFiltering:16,mipmapLODBias:0.25},
    },
    Custom:{description:'Restore your manual graphics settings and adjust each option independently.',settings:{}},
  };
  const qualityPacing={smoothPreset:'Native',prioritizeMatchInput:true,temporalAA:false,mipmapLODBias:0,
    supersampling:100,fsrMode:0,fsrSharpness:75,msaaSamples:4,casEnabled:false,casStrength:35,
    limitSettingsFPS:true,limitLobbyFPS:true,protectUnlockedMenus:true,limitUnfocusedFPS:true};
  // Help users keep hand-picked settings when trying a preset.
  const qualityKeys=new Set([...Object.keys(qualityPacing),
    ...Object.values(graphicsProfiles).flatMap(profile=>Object.keys(profile.settings))]);
  const fsrLevels=[0,1.3,1.5,1.7,2];
  const ssLevels=[100,125,150,175,200],sampleLevels=[2,4,8];
  function splitResolution(prefs){
    if(!prefs||typeof prefs!=='object')return false;
    if(!/^ss(?:125|150|175|200)$/.test(prefs.gameResolution))return false;
    prefs.supersampling=Number(prefs.gameResolution.slice(2));
    prefs.gameResolution='native';
    return true;
  }
  const previousSettings=stored();
  // Discard the retired setting before loading either the active or saved Custom profile.
  const retiredSMAA=Object.hasOwn(previousSettings,'smaaEnabled')||
    Object.hasOwn(previousSettings.customGraphics??{},'smaaEnabled');
  if(retiredSMAA){
    delete previousSettings.smaaEnabled;
    delete previousSettings.customGraphics?.smaaEnabled;
  }
  const splitMain=splitResolution(previousSettings);
  const splitCustom=splitResolution(previousSettings.customGraphics);
  // Check before migrations write defaults. Existing installs never get a new preset.
  const offerKey='ksclient.first-graphics';
  let canOfferProfile=false,profileRequested=false;
  try {
    const seen=localStorage.getItem(offerKey);
    canOfferProfile=isGamePage && (seen==='pending' || (seen===null && localStorage.getItem(KEY)===null));
  } catch {}
  let state={...defaults,...previousSettings,updateChannel:'stable'};
  // Keep the unaccelerated preference from 1.0.73 without its timing override.
  if(state.lookInputMode==='raw4k'){
    state.lookInputMode='raw';
    try{localStorage.setItem(KEY,JSON.stringify({...previousSettings,lookInputMode:'raw'}));}catch(_){}
  }
  for(const key of ['lobbyCap','settingsCap','backgroundCap']){
    const value=Number(state[key]);
    state[key]=menuCaps.includes(value)?value:defaults[key];
  }
  delete state.performancePreset;
  projectiles?.migrateBullet(state,previousSettings);
  try {
    if(localStorage.getItem('ksclient.menu-pacing-1046')!=='1'){
      // Upgrade the old automatic lobby defaults; retain explicit performance profiles.
      if(previousSettings.limitLobbyFPS===false && previousSettings.lobbyCap===60 &&
          previousSettings.performancePreset==='Automatic'){
        state.lobbyCap=defaults.lobbyCap;
        state.limitLobbyFPS=defaults.limitLobbyFPS;
        if(previousSettings.limitSettingsFPS!==false && previousSettings.settingsCap===30)state.settingsCap=defaults.settingsCap;
        localStorage.setItem(KEY,JSON.stringify(state));
      }
      localStorage.setItem('ksclient.menu-pacing-1046','1');
    }
  } catch {}
  // Earlier versions stored disabled values for the limited button-only overrides.
  try {
    if(localStorage.getItem('ksclient.shared-appearance')!=='1'){
      state.gameThemeEnabled=state.gameFontEnabled=true;
      localStorage.setItem(KEY,JSON.stringify(state));
      localStorage.setItem('ksclient.shared-appearance','1');
    }
  } catch {}
  // Older quality buttons wrote the matching resolution into the same setting.
  // Manual resolution changes were saved under Custom and keep their value.
  const legacyPresetResolutions={Low:'720',Medium:'1080',High:'1440',Ultra:'2160',Adaptive:'adaptive'};
  try {
    if(localStorage.getItem('ksclient.independent-quality')!=='1'){
      const oldProfile=previousSettings.qualityProfile;
      if(Object.hasOwn(legacyPresetResolutions,oldProfile) && previousSettings.gameResolution===legacyPresetResolutions[oldProfile])
        state.gameResolution='native';
      if(oldProfile==='Adaptive')state.qualityProfile='Low';
      if(oldProfile==='Native')state.smoothGameEdges=false;
      if(!Object.hasOwn(previousSettings,'qualityProfile') &&
          (Object.hasOwn(previousSettings,'smoothGameEdges')||Object.hasOwn(previousSettings,'gameResolution')))
        state.qualityProfile='Custom';
      localStorage.setItem(KEY,JSON.stringify(state));
      localStorage.setItem('ksclient.independent-quality','1');
    }
  } catch {}
  if(previousSettings.qualityRevision!==defaults.qualityRevision){
    if(state.qualityProfile==='Ultra Low')state.customVisualsEnabled=false;
    state.textureFiltering=({Medium:2,High:4,Ultra:8})[state.qualityProfile] ?? defaults.textureFiltering;
    state.qualityProfile='Custom';
    try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}
  }
  function normalizeGraphicsProfile(prefs){
    if(!fsrLevels.includes(prefs.fsrMode)||prefs.supersampling>100)prefs.fsrMode=0;
    if(prefs.qualityProfile!=='Balanced')return false;
    const {gameResolution,smoothGameEdges,textureFiltering}=graphicsProfiles.Balanced.settings;
    const changed=prefs.gameResolution!==gameResolution||prefs.smoothGameEdges!==smoothGameEdges||prefs.textureFiltering!==textureFiltering;
    Object.assign(prefs,{gameResolution,smoothGameEdges,textureFiltering});
    return changed;
  }
  // The early WebGL hooks have already read the stored settings.
  const storedTextureQuality={smoothGameEdges:state.smoothGameEdges,textureFiltering:state.textureFiltering};
  const migratedBalanced=normalizeGraphicsProfile(state);
  if(retiredSMAA||splitMain||splitCustom||migratedBalanced||(previousSettings.shotStyle!==undefined&&state.shotStyle!==previousSettings.shotStyle)){
    try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}
  }
  const ultraLow=()=>state.qualityProfile==='Performance';
  let advancedQualityBrowser;
  function graphicsReloadNeeded(){
    return performanceMode(state)!==performanceMode(atGameLoad)||bootOptions.some(k=>state[k]!==atGameLoad[k]);
  }

  let lookResult='';
  let importedCapture='', captureGeneration=0, compositorResult='Unavailable';
  let monitorInfo=null,availableBackends=[],lastMatchIntervals=[];
  const currentHz=()=>monitorInfo?.current?.hz || 0;
  const gameTarget=()=>state.fpsMode==='monitor' ? currentHz() : state.fpsLimit;
  function applyGameTarget(){window.__KS_FRAME_PACER__?.setLimit(gameTarget());}
  // One-time Beta 1.0.0 migration: undo the previous forced 150% default.
  // Non-150% choices remain unchanged. Users can select 150% again afterwards.
  try {
    if (localStorage.getItem('ksclient.menu-scale-alpha109') !== '1') {
      if (Number(state.uiScale) === 150) state.uiScale = 100;
      localStorage.setItem('ksclient.menu-scale-alpha109','1');
      localStorage.setItem(KEY,JSON.stringify(state));
    }
  } catch (_) { /* Use in-memory defaults if storage is blocked. */ }
  // Earlier builds defaulted to 1080p. Upgrade only those legacy defaults to
  // monitor matching once; explicit 720p/1440p/4K selections are preserved.
  // Users can reselect fixed 1080p afterwards if they prefer it.
  try {
    if (localStorage.getItem('ksclient.resolution-auto-alpha105') !== '1') {
      if (state.menuResolution === '1080') state.menuResolution = 'native';
      if (state.gameResolution === '1080') state.gameResolution = 'native';
      localStorage.setItem('ksclient.resolution-auto-alpha105', '1');
      localStorage.setItem(KEY, JSON.stringify(state));
    }
  } catch (_) { /* Storage may be disabled: use in-memory defaults. */ }
  // Clear settings belonging to removed features from existing profiles.
  const removedSettings = ['buttonSounds','discordEnabled','discordAppId','hitmarkerEnabled','hitmarkerShape','hitmarkerColor','hitmarkerSize','hitmarkerDuration','updateFeed','autoCheck','gameHitmarker','gameHitmarkerColor','gameHitmarkerSize','gameHitmarkerImage','gameKillfeedColors'];
  if (removedSettings.some(k => Object.prototype.hasOwnProperty.call(state,k))) {
    for (const key of removedSettings) delete state[key];
    try { localStorage.setItem(KEY,JSON.stringify(state)); } catch (_) {}
  }
  delete state.gameStats; // Retired match HUD preference from older profiles.
  const visualsEnabled=()=>state.customVisualsEnabled!==false;
  const gameVisualsEnabled=()=>visualsEnabled()&&!ultraLow();
  let selectedTab = 'Quick Settings';
  let open = false;
  let pendingEffectInput=null,effectInputTimer=0;

  let activeEngine = window.__KS_RUNTIME__?.engine ||
    'Detecting native engine…';
  let engineSwitchStatus = '';
  let engineSwitchAcknowledged=false;
  let crashStatus = 'Checking local logs...';
  let sharingStatus = 'Settings stay on your device until you export them.';
  let diagnostics = null;
  let gpuInfo = { status: 'Not checked', renderer: '—', note: 'Press Check GPU to test WebGL' };
  const fpsHistory = [];
  const frameHistory = [];
  let displayedGameFPS = 0;
  let displayedFrameMs = 0;
  let measuredLabel = 'Waiting for page animation callbacks';
  // Named presets are complete visual palettes; they never touch gameplay settings.
  const effectThemes=Object.freeze({
    // accent, light, backdrop, panel, emblem
    'Fire VFX':['#ff8242','#ffd16a','#180909','#41201c','M16 2C21 11 12 11 15 18Q20 16 22 9C33 21 24 30 16 30C4 30 2 17 10 11Q10 17 12 16Q10 9 16 2Z'],
    'Plasma VFX':['#37daff','#adfbff','#030e21','#0b304a','M3 16Q16 3 29 16Q16 29 3 16ZM10 27Q4 14 22 5Q28 18 10 27Z'],
    'Toxic VFX':['#abed36','#deff82','#0b1206','#233819','M16 17C7 17 4 5 13 3Q9 11 16 11Q23 11 19 3C28 5 25 17 16 17ZM14 17C8 13 0 20 5 27Q8 19 15 23ZM18 17C24 13 32 20 27 27Q24 19 17 23ZM16 23V30'],
    'Lightning VFX':['#9b93ff','#b8e3ff','#080920','#252053','M19 2L5 19H15L12 30L27 12H17Z'],
    'Cryo VFX':['#87ddff','#ecfeff','#091b2b','#214563','M16 2V30M4 9L28 23M4 23L28 9M12 5L16 9L20 5M12 27L16 23L20 27M5 14L10 13L9 8M23 24L22 19L27 18M5 18L10 19L9 24M23 8L22 13L27 14'],
    'Void VFX':['#bc85ff','#f2a4ff','#0c041a','#2e1141','M29 12C18 -4 0 10 8 21S28 22 22 12Q18 7 12 13M3 21C9 35 27 32 29 17'],
    'Explosive VFX':['#ffb448','#ffe2a4','#160f0c','#393030','M16 2L20 11L29 6L24 16L30 21L21 22L20 30L14 24L4 28L9 19L2 14L11 12L9 4Z'],
    'Laser VFX':['#ff5366','#ffb8a7','#170309','#410f21','M3 25L29 7M7 17L21 7M11 25L25 15M21 7H29V15'],
    'Standard VFX':['#ffddbd','#fff6eb','#151416','#312a29','M4 4L12 12M20 20L28 28M4 28L12 20M20 12L28 4M8 11Q4 16 8 21M24 11Q28 16 24 21'],
    'Critical VFX':['#ff6756','#ffbc75','#1d0709','#491c20','M4 4L16 11L28 4L21 16L28 28L16 21L4 28L11 16ZM16 13L19 16L16 19L13 16Z'],
    'Headshot VFX':['#ffd656','#fff6ba','#151106','#3f3014','M16 5A11 11 0 1 1 15.99 5M16 1V11M16 21V31M1 16H11M21 16H31M15 16H17'],
    'Armor Break VFX':['#56e4df','#ffab60','#07181f','#143743','M14 4L4 8L7 21L15 29L11 17L16 13L11 8ZM18 3L28 8L25 20L18 27L21 16L17 12L21 8Z'],
    'Multi-kill VFX':['#4ce9ff','#ffd570','#0f0b22','#322853','M16 2L19 9L27 10L21 15L22 22L16 18L10 22L11 15L5 10L13 9ZM3 20L16 29L29 20']
  });
  const seasonalThemes=Object.freeze({
    'Christmas VFX':['#ffd582','#fff1be','#071713','#14342b','M16 2L8 13H12L5 21H11L6 26H26L21 21H27L20 13H24ZM16 26V31'],
    'Santa VFX':['#ff6572','#c0eeff','#081626','#1e3348','M4 20Q16 19 24 22L22 26Q12 23 3 25ZM6 19Q9 1 21 7L28 16L20 13L22 21M28 15A3 3 0 1 0 28.1 15'],
    'Easter VFX':['#ffb6d5','#ffdf94','#101a21','#253f43','M6 20Q7 7 16 3Q25 7 26 20C26 32 6 32 6 20ZM7 17L11 14L16 18L21 14L25 17M7 22Q16 26 25 22'],
    'Halloween VFX':['#ff8735','#bdf24e','#100a16','#302034','M16 9C-2 2 0 29 16 26C32 29 34 2 16 9ZM16 9L13 3H17ZM8 14L12 16M24 14L20 16M10 20L13 22L16 20L19 22L22 20']
  });
  const featuredThemes=Object.freeze({...seasonalThemes,...effectThemes});
  const featuredPalettes=Object.fromEntries(Object.entries(featuredThemes).map(([name,[accent,light,bg,panel]])=>[
    name,{accent,bg,panel,text:blendColors('#ffffff',light,.13),muted:blendColors('#b9becc',accent,.18),
      border:blendColors(panel,accent,.37),'lobby-glow':light,progress:light,link:light}
  ]));
  const themePalettes = Object.freeze({
    ...featuredPalettes,
    Amber:amberPalette,
    Ember:{accent:'#ef7958',bg:'#151012',panel:'#251a20',text:'#fff0e9',muted:'#bea5a1'},
    Ice:{accent:'#74cce8',bg:'#0b1620',panel:'#172a37',text:'#e9f8ff',muted:'#9cb9c7'},
    Forest:{accent:'#78c99c',bg:'#0e1815',panel:'#1a2b23',text:'#e9f8ee',muted:'#a3c0b0'},
    Violet:{accent:'#b7a0f2',bg:'#151221',panel:'#241d37',text:'#f2edff',muted:'#b4aac9'},
    Midnight:{accent:'#738fff',bg:'#0a1021',panel:'#171f39',text:'#e9eeff',muted:'#a5b5d5'},
    Ocean:{accent:'#39d0ce',bg:'#09191c',panel:'#142f33',text:'#e4ffff',muted:'#91bec2'},
    Crimson:{accent:'#f36b8b',bg:'#1a1017',panel:'#321b2a',text:'#fff0f4',muted:'#cea4b2'},
    Cyber:{accent:'#b9ff4b',bg:'#10150b',panel:'#222e18',text:'#f4ffe5',muted:'#b6cb9b'},
    Rose:{accent:'#ff9fc7',bg:'#1b1420',panel:'#2e2036',text:'#fff0f8',muted:'#ccb1c7'},
    Sand:{accent:'#efbf81',bg:'#1b1713',panel:'#2c251d',text:'#fff2db',muted:'#c6b29c'},
    Monochrome:{accent:'#d9e2ed',bg:'#101214',panel:'#24282e',text:'#f5f7fa',muted:'#a9b4be'},
    Copper:{accent:'#ef9d65',bg:'#17130e',panel:'#2b211a',text:'#f9f0e7',muted:'#c5aa96'},
    Obsidian:{accent:'#d8dce2',bg:'#08090c',panel:'#14161a',text:'#f6f7fa',muted:'#a8aeb9'},
    Graphite:{accent:'#9caeba',bg:'#131619',panel:'#242a2e',text:'#f1f3f5',muted:'#a8b2bc'},
    'Silver Mist':{accent:'#c9d4dc',bg:'#191d23',panel:'#303740',text:'#f4f7fa',muted:'#bfcbd4'},
    Moss:{accent:'#a8b883',bg:'#121610',panel:'#222922',text:'#edf3e6',muted:'#b9c3ac'},
    Ink:{accent:'#8ba2b4',bg:'#10151c',panel:'#202b35',text:'#f0f3f7',muted:'#a4b4c5'},
    Parchment:{accent:'#e5d0aa',bg:'#1a1713',panel:'#2e2921',text:'#f8f2e7',muted:'#c9bdab'},
    Sakura:{accent:'#f2adbd',bg:'#1c141b',panel:'#342730',text:'#fff1f5',muted:'#d0b4bf'},
    Lavender:{accent:'#c9b9ee',bg:'#191726',panel:'#2b293d',text:'#f5efff',muted:'#c0b9d1'},
    'Sea Glass':{accent:'#99ddc9',bg:'#10211f',panel:'#203934',text:'#edfdf7',muted:'#aecdc2'},
    Dune:{accent:'#f1c593',bg:'#1d1714',panel:'#382a23',text:'#fff1dd',muted:'#d0bba9'},
    Aurora:{accent:'#97dcea',bg:'#121928',panel:'#24364a',text:'#eefaff',muted:'#afc8db'},
    Twilight:{accent:'#f2a6d9',bg:'#1b172b',panel:'#332a47',text:'#faf0fc',muted:'#c5b8d7'},
    Acid:{accent:'#d5ff35',bg:'#0a1005',panel:'#223011',text:'#f1ffd6',muted:'#b8cc92'},
    Volt:{accent:'#52deff',bg:'#06121b',panel:'#0f293c',text:'#e6faff',muted:'#91bed1'},
    Plasma:{accent:'#ff53d8',bg:'#18091a',panel:'#341233',text:'#fff0fc',muted:'#d6a5cb'},
    Circuit:{accent:'#40ff9e',bg:'#07140e',panel:'#102c20',text:'#e9fff0',muted:'#a0cdb1'},
    Ultraviolet:{accent:'#a992ff',bg:'#100721',panel:'#241444',text:'#f6f0ff',muted:'#baa9d9'},
    Synthwave:{accent:'#ff7ba6',bg:'#150b25',panel:'#30204c',text:'#fff2fa',muted:'#c4acd9'},
    Inferno:{accent:'#ff7b32',bg:'#160a06',panel:'#351911',text:'#fff0dd',muted:'#d0a38b'},
    'Blood Moon':{accent:'#ff5262',bg:'#160a0e',panel:'#351622',text:'#ffeef0',muted:'#d6a7af'},
    Tiger:{accent:'#ffc751',bg:'#11100c',panel:'#2c2112',text:'#fff4d8',muted:'#cdb78d'},
    Alloy:{accent:'#c5f0ff',bg:'#0c151b',panel:'#203039',text:'#f1faff',muted:'#b3c9d1'},
    'Toxic Waste':{accent:'#b8f450',bg:'#121906',panel:'#29310f',text:'#f4ffd8',muted:'#b7c894'},
    Blackout:{accent:'#ffffff',bg:'#050607',panel:'#111317',text:'#f5f6f8',muted:'#a7aab0'}
  });
  // Keep the old preview selection as a regular preset on upgrade. Never
  // activate a matching set of combat effects without the user's consent.
  if(Object.hasOwn(effectThemes,state.lobbyEffectTheme)){
    state.themePreset=state.lobbyEffectTheme;
    Object.assign(state,extraColorDefaults);
  }
  delete state.lobbyEffectTheme;
  const themeFamilies = [
    {label:'Seasonal themes',names:Object.keys(seasonalThemes),featured:true,
      effects:{themeSurface:'Neon',themePattern:'Dots',themeGlow:23,themeRadius:15}},
    {label:'Combat effect themes',names:Object.keys(effectThemes),featured:true,
      effects:{themeSurface:'Neon',themePattern:'None',themeGlow:27,themeRadius:10}},
    {label:'Classic themes',names:['Amber','Ember','Ice','Forest','Violet','Midnight','Ocean','Crimson','Cyber','Rose','Sand','Monochrome','Copper']},
    {label:'Minimal themes',names:['Obsidian','Graphite','Silver Mist','Moss','Ink','Parchment'],
      effects:{themeSurface:'Solid',themePattern:'None',themeGlow:0,themeRadius:8}},
    {label:'Soft themes',names:['Sakura','Lavender','Sea Glass','Dune','Aurora','Twilight'],
      effects:{themeSurface:'Frosted',themePattern:'Dots',themeGlow:13,themeRadius:17}},
    {label:'Neon themes',names:['Acid','Volt','Plasma','Circuit','Ultraviolet','Synthwave'],
      effects:{themeSurface:'Neon',themePattern:'Grid',themeGlow:45,themeRadius:11}},
    {label:'Bold themes',names:['Inferno','Blood Moon','Tiger','Alloy','Toxic Waste','Blackout'],
      effects:{themeSurface:'Neon',themePattern:'Stripes',themeGlow:29,themeRadius:7}}
  ];
  // Each effect uses a style supported by its game renderer and its own
  // palette-derived colors. Typography and visibility stay readable in play.
  const themeCombatLooks={
    amber:['Burst','Classic','Fire','Fire Trail','Glow','Classic','Burn'],
    ice:['Diamond','Diamond','Neon','Ice Trail','Outline','Triangle','Ice'],
    natural:['Ripple','Ring','Energy','Gradient Trail','Solid','Arrow','Cracked'],
    soft:['Ripple','Heart','Energy','Gradient Trail','Gradient','Pulse','Classic'],
    cosmic:['Diamond','Star','Rainbow','Cosmic Trail','Gradient','Arrow','Plasma'],
    electric:['Burst','Neon','Energy','Electric Trail','Neon','Neon','Electric'],
    plasma:['Burst','Double Cross','Neon','Plasma Trail','Neon','Warning','Plasma'],
    dark:['Diamond','Thin Cross','Pixel','Solid','Minimal','Minimal','Dark'],
    alloy:['Diamond','Square','Laser','Laser Beam','Outline','Screen Edge','Classic']
  };
  const combatThemeGroups={
    amber:['Amber','Ember','Copper','Inferno','Tiger','Blood Moon'],
    ice:['Ice','Alloy'],
    natural:['Forest','Moss','Parchment','Sand','Dune'],
    soft:['Rose','Crimson','Sakura','Lavender','Sea Glass','Twilight'],
    cosmic:['Violet','Midnight','Ultraviolet','Aurora'],
    electric:['Cyber','Acid','Volt','Circuit','Toxic Waste'],
    plasma:['Plasma','Synthwave','Ocean'],
    dark:['Monochrome','Obsidian','Graphite','Ink','Blackout'],
    alloy:['Silver Mist']
  };
  // Some themes originate in only one of the effect catalogs. Choose a
  // compatible silhouette for the other slots, using the theme's colors.
  const companionStyles={
    Plasma:['Lightning','Armor Break'],Void:['Lightning','Lightning'],
    Explosive:['Critical','Armor Break'],Laser:['Critical','Critical','Critical'],
    Standard:['Standard','Standard','Explosive','Explosive'],
    Critical:['Critical','Critical','Critical','Laser'],
    Headshot:['Headshot','Headshot','Explosive','Fire'],
    'Armor Break':['Lightning','Armor Break','Plasma','Plasma'],
    'Multi-kill':['Multi-kill','Armor Break','Plasma','Plasma']
  };
  function themeCombatSettings(name,palette){
    if(Object.hasOwn(featuredThemes,name)){
      const kind=name.slice(0,-4),[kill,marker,damage,projectile]=companionStyles[kind]||[];
      const selected={kill,marker,damage,shot:projectile,trail:projectile,hole:projectile};
      const patch={indicatorColor:palette.accent,indicatorStyle:'Neon',damageOutlineColor:palette.bg};
      for(const [group,alternative] of Object.entries(selected)){
        const style=alternative?alternative+' VFX':name;
        patch[group+'Style']=style;
        const keys=vfx[group]?.[style];
        if(keys){
          const [first,second]=keys;
          patch[first]=alternative?palette.accent:vfxDefaults[first];
          patch[second]=alternative?palette['lobby-glow']:vfxDefaults[second];
        }
      }
      return patch;
    }
    const group=Object.keys(combatThemeGroups).find(key=>combatThemeGroups[key].includes(name));
    const [killStyle,markerStyle,shotStyle,trailStyle,damageStyle,indicatorStyle,holeStyle]=themeCombatLooks[group||'amber'];
    const accent=palette.accent;
    const pale=blendColors(accent,palette.text,.52),deep=blendColors(accent,palette.bg,.22);
    return {killStyle,markerStyle,shotStyle,trailStyle,damageStyle,indicatorStyle,holeStyle,
      killColor:accent,markerColor:pale,shotColor:pale,shotSecondColor:accent,
      trailColor:accent,trailSecondColor:pale,damageColor:pale,damageSecondColor:accent,
      damageOutlineColor:palette.bg,indicatorColor:accent,holeColor:deep};
  }
  const themeColors = Object.freeze({...Object.fromEntries(Object.entries(themePalettes).map(([k,v])=>[k,v.accent])),Custom:null});
  const assetKeys = ['menuBackground','uiImage','localFont',...soundKeys];
  const assets = Object.create(null);
  const assetURLs = Object.create(null);
  let resourceStatus = 'Assets are stored locally in this browser profile.';
  const crosshairFields = ['shape','color','size','gap','thickness','opacity','centerDot','centerDotShape','centerDotSize','centerDotColor','centerDotOutline','centerDotOutlineColor','centerDotOutlineThickness','outlineEnabled','outlineColor','outlineThickness','shadowEnabled','shadowColor','shadowBlur','shadowOffsetX','shadowOffsetY'];
  const crosshairLabels = {
    cross:'Cross (4 arms)', plus:'Plus (connected)', x:'X (diagonal)', t:'T-shaped', chevron:'Chevron (4 corners)',
    circle:'Circle', square:'Square', diamond:'Diamond', triangle:'Triangle', bullseye:'Bullseye',
    'four-dots':'Four dots', dot:'Single dot', 'halo-dot':'Halo and dot', 'ring-cross':'Ring and cross',
    'split-diamond':'Split diamond', brackets:'Square brackets', 'arc-sight':'Four arcs',
    'double-chevron':'Double chevron', 'three-spoke':'Three spokes',
    'tapered-cross':'Tapered cross', 'ring-ticks':'Ring with ticks', 'corner-sight':'Four corners',
    'dotted-ring-cross':'Dotted ring and cross', 'segmented-halo':'Segmented halo',
    'concentric-sight':'Concentric segments', 'framed-cross':'Framed cross',
    'dotted-cross':'Dotted cross', 'halo-arms':'Circle with long arms', 'inward-arrows':'Inward arrows',
    'graduated-cross':'Graduated cross', 'segmented-plus':'Segmented ring with plus',
    'calibration-cross':'Cross with side ticks', 'boxed-cross':'Box and cross',
    'bracket-plus':'Corner brackets and plus', 'tactical-double-ring':'Tactical double ring'
  };
  const crosshairShapes = Object.keys(crosshairLabels);
  const centerShapes={
    circle:['Circle','<circle r="1"/>'],
    square:['Square','<rect x="-1" y="-1" width="2" height="2"/>'],
    diamond:['Diamond','<path d="M0 -1 1 0 0 1 -1 0Z"/>'],
    heart:['Heart','<path d="M0 .97C-.5 .67-1 .22-1-.31-1-.97-.28-1.09 0-.58.28-1.09 1-.97 1-.31 1 .22.5 .67 0 .97Z"/>'],
    ring:['Ring','<path fill-rule="evenodd" d="M0-1a1 1 0 1 1 0 2 1 1 0 1 1 0-2Zm0 .45a.55.55 0 1 0 0 1.1.55.55 0 1 0 0-1.1Z"/>'],
    triangle:['Triangle','<path d="M0-1 1 .83H-1Z"/>'],
    'down-triangle':['Down triangle','<path d="M0 1 1-.83H-1Z"/>'],
    star:['Star','<path d="M0-1 .28-.31 1-.3 .44 .17 .63 .95 0 .54-.63 .95-.44 .17-1-.3-.28-.31Z"/>'],
    plus:['Plus','<path d="M-.3-1H.3V-.3H1V.3H.3V1H-.3V.3H-1V-.3H-.3Z"/>'],
    x:['X (diagonal)','<path d="M-.7-1 0-.3.7-1 1-.7.3 0 1 .7.7 1 0 .3-.7 1-1 .7-.3 0-1-.7Z"/>'],
    hexagon:['Hexagon','<path d="M-.5-.9H.5L1 0 .5 .9H-.5L-1 0Z"/>'],
    chevron:['Chevron','<path d="M-1 .43 0-.75 1 .43 .61 .73 0 0-.61 .73Z"/>'],
    'small-diamond':['Small diamond','<path d="M0-.62 .62 0 0 .62-.62 0Z"/>'],
    capsule:['Capsule','<rect x="-1" y="-.45" width="2" height=".9" rx=".45"/>'],
    'four-dots':['Four dots','<circle cx="-.62" cy="-.62" r=".3"/><circle cx=".62" cy="-.62" r=".3"/><circle cx=".62" cy=".62" r=".3"/><circle cx="-.62" cy=".62" r=".3"/>']
  };
  function reticleChoices(key,labels){
    const tiles=Object.entries(labels).map(([id,label])=>{
      const name=esc(L(Array.isArray(label)?label[0]:label));
      const art=key==='centerDotShape'?'<g fill="currentColor">'+label[1]+'</g>':'';
      return `<button type="button" class="ks-btn" data-reticle-field="${key}" data-reticle-value="${id}" aria-label="${name}" title="${name}" aria-pressed="${state[key]===id}"><svg aria-hidden="true" viewBox="${key==='centerDotShape'?'-1.45 -1.45 2.9 2.9':'0 0 80 80'}">${art}</svg>${key==='centerDotShape'?'<span>'+name+'</span>':''}</button>`;
    }).join('');
    return `<div class="ks-reticle-grid ${key==='centerDotShape'?'ks-center-grid':''}" role="group" aria-label="${esc(L(key==='shape'?'Crosshair shape':'Center shape'))}">${tiles}</div>`;
  }


  const effectFields = {
    'Player colors':['playerColorsEnabled','playerBodyColor','playerHeadSeparate','playerHeadColor'],
    'Kill Animation':['killStyle','killColor','killSize','killDuration','killVfxSize',...vfxFields('kill')],
    Hitmarker:['markerStyle','markerColor','markerSize','markerWidth','markerGap','markerOpacity','markerRotation','markerOutline','markerOutlineColor','markerOutlineWidth','markerMotion','markerDuration','markerVfxSize',...vfxFields('marker')],
    Bullet:['shotStyle','shotColor','shotSecondColor','shotBrightness','shotGlow','shotSize','shotOpacity','shotAnimation',...vfxFields('shot')],
    'Bullet Trail':['trailStyle','trailColor','trailSecondColor','trailGradient','trailWidth','trailLength','trailOpacity','trailGlow','trailFade','trailAnimation',...vfxFields('trail')],
    'Damage numbers':['damageStyle','damageFont','damageSize','damageColor','damageWeight','damageOutlineColor','damageOutlineWidth','damageShadow','damageGlow','damageOpacity','damageSecondColor','damageMotion',...vfxFields('damage')],
    'Damage Indicator':['indicatorStyle','indicatorColor','indicatorSize','indicatorWidth','indicatorOpacity','indicatorOutline','indicatorGlow','indicatorMotion','indicatorDuration'],
    'Bullet Holes':['holeStyle','holeColor','holeSize','holeOpacity','holeTexture','holeOutline','holeGlow',...vfxFields('hole')]
  };
  // Compare with the running WebGL context, Chromium process and game hooks,
  // not just the snapshot from opening Settings. "Later" may span many visits.
  const atGameLoad={...state,...(migratedBalanced?storedTextureQuality:{})};
  const initialTexture=window.__KS_NO_TEXTURE__?.enabled();
  const bootEffects=['Bullet','Bullet Trail','Bullet Holes','Damage numbers'];
  const bootOptions=['fsrMode','smoothGameEdges','msaaSamples','casEnabled','temporalAA','textureFiltering','gpuPreference','customVisualsEnabled'];
  const bootBrowser=['gpu','angle','adapter','fullscreenOnStartup'];
  const performanceMode=s=>s.qualityProfile==='Performance';
  let driverPending=false;
  function workshopActivation(){
    try{
      const gl=JSON.parse(localStorage.getItem(graphicsKey)||'{}')||{};
      // Saving a preset or toggling discovery doesn't replace a loaded texture.
      return {
        freeze:JSON.parse(localStorage.getItem(advancedKey)||'{}')?.freezeGuard===true,
        swap:JSON.parse(localStorage.getItem(workshopKey)||'{}')?.swapEnabled===true,
        cosmetics:JSON.stringify([gl.enabled?[gl.assetURL,gl.skinURL,gl.hue,gl.saturation,gl.brightness]:null,
          gl.slots||[],(gl.weaponPoses||[]).filter(p=>p?.auto)])
      };
    }catch{return {}}
  }
  function pendingActivation(){
    const keys=new Set(bootOptions.filter(k=>state[k]!==atGameLoad[k]));
    if(!state.smoothGameEdges&&!atGameLoad.smoothGameEdges)keys.delete('msaaSamples');
    if(performanceMode(state)!==performanceMode(atGameLoad))keys.add('qualityProfile');
    if(atGameLoad.playerColorsEnabled||state.playerColorsEnabled){
      for(const field of effectFields['Player colors']){
        if(field==='playerHeadColor'&&!state.playerHeadSeparate&&!atGameLoad.playerHeadSeparate)continue;
        if(state[field]!==atGameLoad[field])keys.add(field);
      }
    }
    for(const group of bootEffects){
      const fields=effectFields[group],style=fields[0];
      if(state[style]==='Game'&&atGameLoad[style]==='Game')continue;
      const activeColors=vfxKeys(style.slice(0,-5),state[style]);
      for(const k of fields){
        if(Object.hasOwn(vfxDefaults,k)&&!activeColors.includes(k))continue;
        if(state[k]!==atGameLoad[k])keys.add(k);
      }
    }
    if(browserPrefsLoaded){
      for(const k of bootBrowser)if(browserActive[k]!==undefined&&browserActive[k]!==browserPrefs[k])keys.add(k);
      const fixed=state.fpsMode==='monitor'||gameTarget()>0;
      const unlock=browserPrefs.gpu!=='disabled'&&(fixed?!!currentHz()&&gameTarget()>currentHz()+0.5:browserPrefs.uncapFps);
      if(!!browserActive.uncapFps!==unlock)keys.add('fpsLimit');
    }
    if(initialTexture!==window.__KS_NO_TEXTURE__?.enabled())keys.add('noTexture');
    if(driverPending)keys.add('driver');
    for(const k of Object.keys(workshopLoaded))if(workshopLoaded[k]!==workshopCurrent[k])keys.add(k);
    return keys;
  }
  function newlyPending(){
    if(!settingsSnapshot)return pendingActivation().size>0;
    for(const k of pendingActivation()){
      if(k==='fpsLimit'&&(state.fpsMode!==settingsSnapshot.state.fpsMode||
          browserPrefs.uncapFps!==settingsSnapshot.browser.uncapFps))return true;
      if(bootBrowser.includes(k)){
        if(browserPrefs[k]!==settingsSnapshot.browser[k])return true;
      }else if(Object.hasOwn(workshopCurrent,k)){
        if(workshopCurrent[k]!==settingsSnapshot.workshop[k])return true;
      }else if(k==='driver'){
        if(!settingsSnapshot.driver)return true;
      }else if(state[k]!==settingsSnapshot.state[k])return true;
    }
    return false;
  }
  let activationView='';
  function syncActivation(redraw=false){
    if(!open)return;
    const pending=pendingActivation();
    const label=state.language==='hu'?'Újraindítás szükséges':L('Restart required');
    const footer=$('ks-autosave-status');
    const text=pending.size?label:L('Changes preview instantly');
    if(footer.textContent!==text)footer.textContent=text;
    footer.toggleAttribute('data-pending',!!pending.size);
    // Don't disturb focus or rebuild notices on every slider or colour input.
    const fingerprint=[state.language,...pending].join(':');
    if(!redraw&&fingerprint===activationView)return;
    activationView=fingerprint;
    const body=$('ks-body');
    for(const hint of body.querySelectorAll('[data-activation]'))hint.remove();
    if(!pending.size)return;
    const anchors=new Map();
    function add(el,key){
      if(el&&!anchors.has(el))anchors.set(el,key);
    }
    for(const k of pending){
      const control=body.querySelector('[data-setting="'+k+'"],[data-browser="'+k+'"]');
      const tile=body.querySelector('[data-effect-key="'+k+'"]');
      if(effectFields['Player colors'].includes(k))add(control?.closest('.ks-card'),k);
      else add(control?.closest('.ks-row')||tile?.parentElement,k);
    }
    if(pending.has('fpsLimit')){
      if(state.fpsMode==='custom')add(body.querySelector('[data-custom-cap]'),'fpsLimit');
      if(!gameTarget())add(body.querySelector('[data-browser="uncapFps"]')?.closest('.ks-row'),'fpsLimit');
    }
    if(state.qualityProfile!==atGameLoad.qualityProfile&&[...pending].some(k=>qualityKeys.has(k)||k==='qualityProfile'))
      add(body.querySelector('.ks-graphic-presets'),'qualityProfile');
    for(const [key,selector] of Object.entries({noTexture:'[data-map-no-texture]',driver:'[data-action="driver-limit"]',freeze:'#ks-wk-freeze-on',
        swap:'#ks-wk-swap-on',cosmetics:'[data-action="wk-gl-apply"],[data-action="wk-gl-auto-bind"]'})){
      if(!pending.has(key))continue;
      const el=body.querySelector(selector);
      add(el?.closest('.ks-row')||el,key);
    }
    if(pending.has('cosmetics')){
      add(body.querySelector('[data-action="wk-pose-auto"]'),'cosmetics');
      add(body.querySelector('#ks-creative [data-id="info"]'),'cosmetics');
    }
    for(const [anchor,key] of anchors){
      const hint=document.createElement('div');
      hint.dataset.activation=key;
      hint.setAttribute('role','note');
      hint.textContent=label;
      const button=document.createElement('button');
      button.type='button';button.className='ks-btn';button.dataset.action='browser-restart';
      button.textContent=L('Restart KS Client now');
      hint.append(button);
      anchor.after(hint);
    }
  }


  let themeEffectsOffer=null,effectsApplyPending=false;
  function updateThemeEffectsOffer(){
    if(themeEffectsOffer?.preset!==state.themePreset)themeEffectsOffer=null;
    const prompt=$('ks-theme-restart');
    if(open&&(themeEffectsOffer||effectsApplyPending)){
      if(!prompt.open){
        const hungarian=state.language==='hu';
        $('ks-theme-restart-text').textContent=effectsApplyPending
          ? (hungarian?'A módosítások érvényesítéséhez indítsd újra a KS Clientet. Az újraindítással kilépsz az aktuális meccsből.':
            L('Restart KS Client to apply the changes. Restarting will leave your current match.'))
          : L('Apply the selected theme’s effects and restart KS Client?');
        $('ks-theme-restart-now').textContent=effectsApplyPending?L('Restart KS Client now'):L('Yes');
        $('ks-theme-restart-later').textContent=effectsApplyPending?(hungarian?'Mentés későbbre':L('Save for later')):L('No');
        $('ks-theme-restart-error').hidden=true;
        prompt.showModal();
      }
    }else if(prompt.open)prompt.close();
  }
  const resetSections = Object.freeze({
    ...effectFields, General: [],
    'Frame Stability': ['showGraph','collectMatchTiming'],
    Display: ['fsrMode','fsrSharpness','smoothGameEdges','msaaSamples','casEnabled','casStrength','supersampling','temporalAA','taaSharpness','menuResolution','gameResolution','stretchMode','stretchCustom','uiScale','showFPS','fpsSource','fpsPosition','frametimeHUD','fpsLimit','fpsMode'],
    Performance: ['textureFiltering','mipmapLODBias','customGraphics','customVisualsEnabled','lobbyCap','settingsCap','backgroundCap','qualityProfile','smoothPreset','limitSettingsFPS','limitLobbyFPS','protectUnlockedMenus','limitUnfocusedFPS','lowLatency','prioritizeMatchInput','uiAnimations'],
    Controls:['lookInputMode','gameKeystrokes','gameKeysPosition','gameKeysScale','gameAutoMouseCapture','shortcuts'],
    Lobby:['gameQuickJoin','gameListFilters','gameScreenshotKey'],
    'Eye Comfort': ['eyeEnabled','eyePreset','eyeBrightness','eyeContrast','eyeSaturation','eyeWarmth','eyeSoftness','comfortStillMenus','comfortReading','breakReminderMinutes'],
    Crosshair: [...crosshairFields,'previewBackground','customCrosshairPresets'],
    Appearance: ['themePreset',...Object.keys(colorSettings),'themeSurface','themeGlow','themeRadius','themePattern','themeDensity','fontFamily','fontSize','uiAnimations','gameThemeEnabled','gameFontEnabled'],
    Interface: ['showHUD','showBadge','reduceMotion','minimalHUD'],
    Resources: ['menuImageEnabled','menuSelector','uiImageSelector',...Object.keys(soundDefaults)],
    'CSS Editor': ['menuSelector','uiImageSelector','minimalSelectors','customCSSEnabled','customCSSNativeBase','customCSS'],
    Diagnostics: []
  });
  function resetCurrentSection() {
    const keys = resetSections[selectedTab] || [];
    if (!keys.length) return;
    if (!confirm(L('Reset only the settings in this section? Other sections will stay unchanged.'))) return;
    for (const key of keys) state[key] = Array.isArray(defaults[key]) ? [] : defaults[key];
    if (keys.includes('fpsLimit')) applyGameTarget();
    if (keys.includes('gameResolution')||keys.includes('supersampling')) applySelectedResolution();
    if (keys.includes('menuResolution')) {
      notify('menu-resolution',{preset:state.menuResolution});
      if(browserPrefsLoaded){
        browserPrefs={...browserPrefs,fullscreenOnStartup:true};
        notify('browser-reset',{section:'display'});
      }
    }
    save(); renderTab(); apply();
  }
  function sectionResetMarkup() {
    if (!(resetSections[selectedTab] || []).length) return ''; // Informational-only sections have nothing to reset.
    return `<div class="ks-section-reset"><span>${L('This resets only the open settings section.')}</span><button class="ks-btn danger" data-action="reset-section">${L('Reset section settings')}</button></div>`;
  }
  const assetMeta = Object.create(null);
  let lastSentUpdatePreferences='';
  function save() {
    let persisted=false;
    try { localStorage.setItem(KEY, JSON.stringify(state));persisted=true; } catch (_) {}
    syncUpdatePreferences();
    if(open)syncActivation();
    return persisted;
  }
  function syncUpdatePreferences() {
    if(previewOS)return;
    const prefs={automatic:state.autoCheckUpdates===true,autoDownload:state.autoDownloadUpdates===true,autoInstall:state.autoInstallUpdates!==false,
      prioritizeMatchInput:state.prioritizeMatchInput!==false,
      channel:'stable'};
    const fingerprint=JSON.stringify(prefs);
    if(fingerprint!==lastSentUpdatePreferences && notify('update-config',prefs)) lastSentUpdatePreferences=fingerprint;
  }
  let latestWorkshopRequest=null,workshopTimeout=null;
  function workshopNotify(type,payload={}){
    if(!['resource-save','resource-scan'].includes(type))return notify(type,payload);
    const requestId=Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
    latestWorkshopRequest=requestId;
    clearTimeout(workshopTimeout);
    workshopTimeout=setTimeout(()=>{
      if(latestWorkshopRequest===requestId){
        latestWorkshopRequest=null;
        window.__KS_CLIENT__?.setWorkshopStatus('The native resource swapper did not respond. Retry the operation.');
      }
    },6000);
    return notify(type,{...payload,requestId});
  }
  function notify(type, payload = {}) {
    try {
      const data={ type, ...payload };
      if(window.__KS_NATIVE__?.post){window.__KS_NATIVE__.post(data);return true;}
    } catch (_) {}
    return false;
  }

  function openTrustedExternal(kind) {
    return notify(kind==='discord'?'discord-community':'update-open-release');
  }

  // Beta 1.0.6: voluntary transfer of an existing Kirka session.
  // Never send the bearer token to native IPC, logs, our settings or any server.
  function importKirkaSession() {
    const source=arguments[0]||{};
    const input=source.input||$('ks-account-session-token');
    const consent=source.consent||$('ks-account-session-consent');
    const status=source.status||$('ks-account-session-status');
    if(!input||!consent||!status)return false;
    const token=String(input.value||'').trim();
    input.value='';
    const report=message=>{status.textContent=L(message);};
    if(!isGamePage || location.protocol!=='https:' ||
       !['kirka.io','www.kirka.io'].includes(location.hostname)){
      report('Only the Kirka.io game page can import its own session.');
      return false;
    }
    if(!consent.checked){report('Confirm the security warning first.');return false;}
    if(token.length<12 || token.length>8192 || /\s/.test(token) ||
       /^(?:Bearer\s|https?:\/\/)/i.test(token)){
      report('Invalid session format. Nothing was changed.');
      return false;
    }
    try {
      const previous=localStorage.getItem('token');
      if(previous && !confirm(L('Replace the current Kirka.io session on this engine?'))){
        report('Cancelled. Current session preserved.');
        return false;
      }
      localStorage.setItem('token',token);
      if(localStorage.getItem('token')!==token)throw new Error('Local storage rejected the session');
      report('Session stored locally. Reloading so Kirka can validate it.');
      location.reload();
      return true;
    }catch(_){
      report('Local import failed. No credentials were transmitted.');
      return false;
    }
  }

  const host = document.createElement('div');
  host.id = 'ks-client-root';
  host.style.cssText = 'all:initial!important;position:fixed!important;top:0!important;left:0!important;width:0!important;height:0!important;z-index:2147483647!important;pointer-events:none!important;overflow:visible!important;';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
  <style>
    :host { all: initial; width:0!important; height:0!important; pointer-events:none!important; }
    *, *::before, *::after { box-sizing: border-box; }
    button, input, select, textarea { font: inherit; }
    #ks-screen {
      position: fixed; inset: 0; pointer-events: none;
      --ks-window-width:var(--ks-stretch-w,calc(100vw * var(--ks-game-view-scale,1)));
      --ks-window-height:var(--ks-stretch-h,calc(100dvh * var(--ks-game-view-scale,1)));
      color: var(--ks-text,#f5f1e7); font: 13px/1.5 'Segoe UI', Arial, sans-serif;
      --ks-bg:#0d1015; --ks-panel:#171c23; --ks-text:#edf0f6; --ks-muted:#97a3b2; --ks-soft:#0f1318;
      text-rendering: geometricPrecision; -webkit-font-smoothing: antialiased;
    }
    #ks-fps {
      position: absolute; top: 68px; left: 18px; display: none;
      background: rgba(0,0,0,.9); color: var(--ks-accent, #f0aa35); border: 1px solid rgba(244,166,28,.32);
      border-radius: 10px; padding: 8px 12px; font: 700 13px 'Consolas', monospace;
      letter-spacing: .35px; box-shadow: 0 10px 28px rgba(0,0,0,.45);
    }
    #ks-badge {
      position: absolute; bottom: 18px; left: 20px; display: none;
      border: 1px solid rgba(244,166,28,.28); border-radius: 10px;
      background: rgba(0,0,0,.9); color: var(--ks-accent, #f0aa35);
      font: 800 10px 'Segoe UI', sans-serif; letter-spacing: 2px; padding: 7px 10px;
      box-shadow: 0 8px 24px rgba(0,0,0,.35);
    }
    #ks-crosshair {
      position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
      display: none; line-height: 0; pointer-events: none;
    }
    /* The crosshair container is positioned in render-buffer coordinates. */
    #ks-crosshair svg {display:block;}
    #ks-crosshair svg,.ks-kill-popup,#ks-fps,#ks-frame-hud,#ks-quick,#ks-badge,#ks-break-reminder,#ks-community-status {
      zoom:calc(1 / var(--ks-game-view-scale,1));
    }
    #ks-quick {
      position: absolute; top: 16px; left: 18px; display: flex; gap: 10px; pointer-events: auto;
    }
    .ks-quick-btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      min-height: 38px; padding: 0 14px; cursor: pointer;
      background: rgba(0,0,0,.86); color: var(--ks-accent, #f0aa35);
      border: 1px solid rgba(244,166,28,.46); border-radius: 8px;
      font-weight: 700; box-shadow: 0 10px 26px rgba(0,0,0,.35);
      transition: background .12s ease, color .12s ease, border-color .12s ease, transform .12s ease;
    }
    .ks-quick-btn:hover { background: var(--ks-accent, #f0aa35); color: #090909; border-color: #f6ba49; }
    #ks-gear { width: 38px; min-width: 38px; height: 38px; min-height: 38px; padding: 0; }
    .ks-gear-icon { font-size: 20px; line-height: 1; }
    #ks-dimmer {
      display: none; pointer-events: auto; position: fixed; inset: 0;
      width:var(--ks-window-width);height:var(--ks-window-height);max-width:none;max-height:none;
      zoom:calc(1 / var(--ks-game-view-scale,1));
      container:ks-settings / size;
      margin:0;padding:0;border:0;color:inherit;overflow:hidden;
      background: rgba(0,0,0,.70); backdrop-filter: none;
    }
    #ks-dimmer::backdrop {background:transparent;}
    #ks-dimmer .ks-select-popup {position:absolute;}
    #ks-first-graphics {
      pointer-events:auto;width:min(840px,calc(var(--ks-window-width) * .94));
      max-width:none;max-height:calc(var(--ks-window-height) * .92);margin:auto;
      zoom:calc(1 / var(--ks-game-view-scale,1));container-type:inline-size;
      box-sizing:border-box;overflow:auto;overscroll-behavior:contain;color:#f6f7fa;background:#12141b;
      border:1px solid #363942;border-radius:20px;padding:clamp(16px,calc(var(--ks-window-width) * .03),32px);text-align:left;
      box-shadow:0 24px 80px #0009;scrollbar-width:thin;color-scheme:dark;
    }
    #ks-first-graphics::backdrop {background:rgba(5,6,9,.82);pointer-events:auto;}
    #ks-first-graphics header {display:flex;align-items:center;justify-content:space-between;gap:14px;}
    #ks-first-graphics small {color:var(--ks-accent);font-weight:800;letter-spacing:2px;}
    #ks-first-title {font-size:clamp(20px,4cqw,29px);line-height:1.2;margin:4px 0 0;}
    #ks-first-options {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:22px;}
    #ks-first-graphics button {font:inherit;cursor:pointer;background:#20232d;color:inherit;border:1px solid #393c47;
      border-radius:12px;padding:9px 14px;min-height:40px;}
    #ks-first-graphics button:hover,#ks-first-graphics button:focus-visible {
      outline:2px solid var(--ks-accent);outline-offset:1px;background:#282c37;}
    #ks-first-graphics [data-first-profile] {display:flex;flex-direction:column;align-items:flex-start;text-align:left;
      gap:6px;padding:18px;line-height:1.45;overflow-wrap:anywhere;}
    #ks-first-options [data-first-profile="Custom"] {grid-column:1/-1;}
    #ks-first-options strong {font-size:19px;line-height:1.2;}
    #ks-first-options b {color:var(--ks-accent);font-size:14px;}
    #ks-first-options span {color:#ced1db;font-size:14px;}
    #ks-first-graphics [hidden]{display:none!important}
    #ks-first-graphics :is(select,input){font:inherit;accent-color:var(--ks-accent);cursor:pointer}
    #ks-first-graphics :is(select,input[type=number]){min-width:0;max-width:54%;padding:7px 8px;
      color:inherit;background:#101118;border:1px solid #444854;border-radius:8px;font-size:14px}
    #ks-first-graphics input[type=checkbox]{width:19px;height:19px;flex-shrink:0;margin:0}
    #ks-first-graphics label{display:flex;align-items:center;justify-content:space-between;gap:12px;
      min-height:40px;padding:4px 0;font-size:14px;line-height:1.35;overflow-wrap:anywhere}
    #ks-first-language-row{margin-top:14px;border-bottom:1px solid #343744}
    #ks-first-language{width:205px}
    #ks-first-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:18px}
    #ks-first-form section{padding:16px;background:#1c1e27;border:1px solid #343744;border-radius:14px}
    #ks-first-form .ks-first-gpu{grid-column:1/-1}
    .ks-first-note{color:#ced1db;font-size:13px;margin:0 0 8px}
    #ks-first-form h3{margin:0 0 8px;font-size:16px;color:var(--ks-accent)}
    #ks-first-form label+label{border-top:1px solid #30323e}
    #ks-first-form label:has(:disabled){color:#a7abba}
    #ks-first-graphics .ks-first-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:12px;grid-column:1/-1}
    #ks-first-graphics .ks-first-primary{background:var(--ks-accent);color:var(--ks-accent-contrast,#111);font-weight:750;min-width:146px}
    #ks-first-graphics #ks-first-unlock{width:100%;margin-top:6px;border-color:var(--ks-accent);font-size:14px}
    #ks-first-unlock[aria-pressed=true]::before{content:'✓ '}
    #ks-first-restart p{margin:20px 0;color:#d9dce6}
    #ks-first-error:not(:empty){margin-top:10px;color:#ffae9f}
    @container(max-width:580px){#ks-first-options,#ks-first-form {grid-template-columns:1fr;}}
    #ks-panel #ks-adapter-row .ks-row {display:grid;grid-template-columns:minmax(0,1fr);align-items:stretch;gap:8px;}
    #ks-panel #ks-adapter-row .ks-select-shell {width:100%;min-width:0;max-width:100%;}
    #ks-adapter-row .ks-hint {overflow-wrap:anywhere;}
    #ks-dimmer.visible { display: flex; align-items: center; justify-content: center; }
    #ks-panel {
      width: min(980px, calc(100cqw - 46px)); max-height: min(820px, calc(100cqh - 46px));
      display: flex; flex-direction: column; overflow: hidden;
      border: 1px solid rgba(255,255,255,.08); border-radius: 14px;
      background: var(--ks-bg,#0d1015);
      box-shadow: 0 28px 100px rgba(0,0,0,.66), 0 0 0 1px rgba(244,166,28,.08) inset;
      color: var(--ks-text,#ece6d8);
      --ks-ui-scale:min(var(--ks-requested-ui-scale,1),max(1,100cqh / 540px),max(1,100cqw / 840px));
      zoom:var(--ks-ui-scale);
    }
    #ks-top {
      display: flex; justify-content: space-between; align-items: center; gap: 18px;
      padding: 18px 22px 16px; background: var(--ks-soft,#0f1318);
      border-bottom: 1px solid rgba(255,255,255,.07);
    }
    #ks-brand { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
    #ks-brand-main { font-size: 23px; font-weight: 900; letter-spacing: 1px; color: var(--ks-accent, #f0aa35); }
    #ks-brand-sub { font-size: 11px; color: var(--ks-muted,#e7d7b3); letter-spacing: 1.6px; text-transform: uppercase; }
    .ks-stack { display: flex; align-items: center; gap: 9px; }
    .ks-pill {
      display: inline-flex; align-items: center; gap: 7px; min-height: 30px;
      background: rgba(11,11,11,.92); color: var(--ks-accent, #f0aa35); border: 1px solid rgba(244,166,28,.34);
      border-radius: 7px; padding: 0 11px; font-size: 11px; font-weight: 800; letter-spacing: .55px;
    }
    .ks-alpha {
      display: inline-flex; align-items: center; justify-content: center;
      min-height: 24px; padding: 0 8px; border-radius: 999px;
      background: var(--ks-accent, #f0aa35); color: #090909; border: 1px solid var(--ks-accent, #f0aa35);
      font-size: 10px; font-weight: 900; letter-spacing: .8px;
    }
    #ks-close {
      min-width: 36px; min-height: 36px; border-radius: 9px; cursor: pointer;
      background: rgba(0,0,0,.88); color: var(--ks-accent, #f0aa35); border: 1px solid rgba(244,166,28,.34);
    }
    #ks-close:hover { background: var(--ks-accent, #f0aa35); color: #090909; }
    #ks-main { display:grid; grid-template-columns:190px minmax(0,1fr); min-height:0; overflow:hidden; }
    #ks-nav {
      display: flex; flex-direction:column; gap:5px; padding:18px 12px;
      overflow:auto; background:var(--ks-soft,#101418); border-right:1px solid rgba(255,255,255,.07);
    }
    .ks-tab {
      background:transparent; border:1px solid transparent;
      border-radius:8px; padding:11px 13px; color:var(--ks-muted,#b6b5ae); text-align:left;
      cursor: pointer; white-space: nowrap; font-size: 12px; font-weight: 700;
    }
    .ks-tab:hover { color:#fff; background:#1a2028; border-color:#2f3640; }
    .ks-tab.active {background:linear-gradient(180deg,rgba(255,255,255,.04),rgba(255,255,255,.02));color:var(--ks-accent,#f0aa35);border-color:rgba(240,170,53,.35);box-shadow:inset 3px 0 0 var(--ks-accent,#f0aa35); }
    #ks-body { padding: 23px 27px; overflow: auto; min-height: 290px; max-height: min(510px, calc(100cqh - 220px)); background: var(--ks-bg,#0d1015); scrollbar-width: thin; scrollbar-color: var(--ks-accent,#f4a61c) var(--ks-soft,#101418); }
    .ks-title { font-size: 20px; font-weight: 900; margin: 0 0 5px; color: var(--ks-accent, #f0aa35); letter-spacing: .3px; }
    .ks-sub { color: var(--ks-muted,#aaa9a2); margin: 0 0 18px; font-size: 12px; }
    .ks-grid { display: grid; grid-template-columns: 1.25fr 1fr; gap: 20px; }
    .ks-card {
      background: var(--ks-panel,#171c23); border: 1px solid rgba(255,255,255,.07);
      border-radius: 10px; padding: 0 14px;
    }
    .ks-preview {
      display: grid; place-items: center; min-height: 210px; border-radius: 10px;
      background: rgba(255,255,255,.02);
      border: 1px solid rgba(255,255,255,.06);
    }
    #ks-preview-svg { width: 130px; height: 130px; shape-rendering: geometricPrecision; }
    .ks-row {
      display: flex; justify-content: space-between; gap: 14px; align-items: center;
      padding: 12px 0; border-bottom: 1px solid rgba(255,255,255,.08);
    }
    .ks-row:last-child { border-bottom: 0; }
    .ks-label { font-weight: 800; font-size: 13px; color: var(--ks-text,#f0eee9); }
    .ks-desc { color: var(--ks-muted,#97a3b2); font-size: 11px; margin-top: 3px; line-height: 1.42; }
    .ks-input {
      background: var(--ks-soft,#0f1318); border: 1px solid rgba(255,255,255,.08); color: var(--ks-text,#edf0f6);
      padding: 8px 11px; border-radius: 8px; outline: none; max-width: 100%;
    }
    .ks-input:focus { border-color: var(--ks-accent, #f0aa35); box-shadow: 0 0 0 2px rgba(244,166,28,.12); }
    .ks-field { display: flex; flex-direction: column; gap: 6px; margin: 8px 0 13px; }
    textarea.ks-input { width: 100%; min-height: 95px; resize: vertical; font: 12px/1.5 Consolas, monospace; }
    select.ks-input {
      min-width: 190px; appearance: none; -webkit-appearance: none; -moz-appearance: none;
      padding-right: 38px; cursor: pointer;
      background-color: #0d0d0d;
      background-image: linear-gradient(45deg, transparent 50%, #f4a61c 50%), linear-gradient(135deg, #f4a61c 50%, transparent 50%);
      background-position: calc(100% - 18px) calc(50% - 3px), calc(100% - 12px) calc(50% - 3px);
      background-size: 6px 6px, 6px 6px; background-repeat: no-repeat;
    }
    select.ks-input:hover { border-color:#f4a61c; background-color:#111111; }
    select.ks-input:focus { border-color:#f4a61c; box-shadow: 0 0 0 2px rgba(244,166,28,.12); }
    select.ks-input option { background:#0c0c0c; color:#f3ead6; }

    input[type='range'] { accent-color: var(--ks-accent, #f0aa35); width: 170px; cursor: pointer; }
    input[type='checkbox'] { accent-color: var(--ks-accent, #f0aa35); width: 18px; height: 18px; cursor: pointer; }
    input[type='color'] { width: 44px; height: 32px; border-radius: 7px; border: 1px solid rgba(244,166,28,.34); background: rgba(4,4,4,.96); padding: 2px; cursor: pointer; }
    .ks-val { font: 700 12px Consolas, monospace; color: var(--ks-accent, #f0aa35); min-width: 46px; text-align: right; }
    .ks-btn {
      background: var(--ks-panel,#181818); color: var(--ks-accent, #f0aa35); border: 1px solid rgba(255,255,255,.15);
      border-radius: 8px; padding: 9px 14px; font-weight: 800; cursor: pointer;
    }
    .ks-btn:hover { background: var(--ks-accent, #f0aa35); color: #090909; }
    .ks-btn.primary { background: var(--ks-accent, #f0aa35); color: #090909; border-color: var(--ks-accent, #f0aa35); }
    .ks-btn.primary:hover { background: var(--ks-accent, #f0aa35); }
    .ks-btn.danger { background: rgba(30,10,10,.9); color: #ffb0a8; border-color: rgba(255,125,106,.55); }
    .ks-btn.danger:hover { background: #5e211b; color: #fff2ee; }
    .ks-code { font: 12px Consolas, monospace; color: var(--ks-accent,#f5d185); word-break: break-all; }
    .ks-status { font-size: 11px; color: var(--ks-muted,#f7d48b); margin-top: 10px; min-height: 18px; word-break: break-word; }
    .ks-hint {
      font-size: 11px; color: var(--ks-muted,#d9c8a5); background: var(--ks-panel,#151515);
      border: 1px solid rgba(244,166,28,.2); border-radius: 9px; padding: 11px 13px; margin: 14px 0 0;
    }
    #ks-foot {
      display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap;
      padding: 12px 22px; background: var(--ks-soft,#0f1318); border-top: 1px solid rgba(244,166,28,.2);
      color: var(--ks-muted,#b8ab8d); font-size: 11px;
    }
    /* Performance monitor: same black / amber card layout as KirkaStats. */
    .ks-metric-grid { display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:12px 0; }
    .ks-metric { border:1px solid rgba(244,166,28,.25);border-radius:9px;background:var(--ks-panel,#171c23);padding:11px; }
    .ks-metric-name { font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:var(--ks-muted,#bbae91); }
    .ks-metric-value { font:800 23px 'Segoe UI',Arial,sans-serif;color:var(--ks-text,#f7e9cb);margin-top:4px; }
    .ks-stat-details { font-size:11px;color:var(--ks-muted,#c5b494);line-height:1.65;margin:12px 0; }
    :is(#ks-graph-fps,#ks-graph-ms)[hidden] {display:none;}
    #ks-graph-fps,#ks-graph-ms { display:block;width:100%;height:145px;background:#060606;border:1px solid rgba(244,166,28,.23);border-radius:8px;margin:10px 0 16px; }
    .ks-section-heading { margin-top:18px;font-size:12px;letter-spacing:1.4px;color:var(--ks-accent, #f0aa35);font-weight:800;text-transform:uppercase; }
    #ks-screen.no-motion *, #ks-screen.no-motion *::before, #ks-screen.no-motion *::after { transition:none!important;animation:none!important; }
    #ks-screen.comfort-reading #ks-panel :is(.ks-desc,.ks-hint,.ks-sub) {color:#f3f3f3!important;background-color:#181818!important;line-height:1.55!important;white-space:normal;overflow-wrap:anywhere;}
    #ks-screen.no-motion #ks-dimmer { backdrop-filter:none!important; }
    @container ks-settings (max-width:600px) {.ks-metric-grid{grid-template-columns:1fr 1fr;} }
    #ks-screen { --ks-accent:#f0aa35; --ks-font-scale:1.1; --ks-font-family:'Segoe UI', Arial, sans-serif; }
    #ks-panel { font-family:var(--ks-font-family); font-size:calc(13px * var(--ks-font-scale)); }
    #ks-panel button, #ks-panel input, #ks-panel textarea, #ks-panel select { font-family:inherit; }
    .ks-label {font-size:calc(13px * var(--ks-font-scale));}
    .ks-desc,.ks-sub,.ks-hint {font-size:calc(11px * var(--ks-font-scale));}
    .ks-tab {font-size:calc(12px * var(--ks-font-scale));}
    .ks-row {min-height:56px;}
    .ks-asset-summary {font:11px/1.5 var(--ks-font-family); color:var(--ks-muted,#bab8b2); padding:7px 0 0;}
    #ks-brand-icon {width:28px;height:28px;object-fit:contain;display:none;flex:0 0 auto;}
    .ks-note {padding:11px;background:var(--ks-panel,#171c23);border:1px solid rgba(255,255,255,.12);border-radius:8px;color:var(--ks-muted,#c9c3b8);margin-top:10px;font-size:12px;line-height:1.5;}
    .ks-swatch {width:20px;height:20px;display:inline-block;border:1px solid #666;border-radius:50%;vertical-align:middle;margin-left:7px;}
    #ks-panel .ks-btn:disabled {opacity:.45;cursor:not-allowed;}
    @container ks-settings (max-width: 800px) {
      .ks-grid { grid-template-columns: 1fr; }
      #ks-panel { width: min(920px,calc((100cqw - 18px) / var(--ks-ui-scale,1))); }
      #ks-main {grid-template-columns:1fr;}
      #ks-nav {display:flex;flex-direction:row;flex-wrap:nowrap;border-right:0;border-bottom:1px solid #2a2418;padding:7px;max-height:58px;}
      .ks-tab {white-space:nowrap;}
      #ks-body { padding: 16px; }
      #ks-top { padding: 14px 16px; }
    }

    /* Beta 1.0.0: native CSS zoom (layout-level, vector-sharp), responsive bounds. */
    #ks-panel {width:min(1180px,calc((100cqw - 24px) / var(--ks-ui-scale,1)));max-height:min(920px,calc((100cqh - 24px) / var(--ks-ui-scale,1)));border-radius:12px;}
    #ks-main {grid-template-columns:174px minmax(0,1fr);flex:1;}
    #ks-nav {overflow-y:auto; gap:5px; padding:17px 10px; background:var(--ks-soft,#101217); min-height:0;}
    .ks-sidebar-caption {font-size:9px;letter-spacing:2px;color:var(--ks-muted,#98a3ae);font-weight:800;padding:4px 12px 13px;opacity:.8;}
    .ks-sidebar-foot {margin-top:auto;padding:17px 9px 6px;font-size:10px;letter-spacing:.2px;color:var(--ks-muted,#98a3ae);border-top:1px solid rgba(255,255,255,.06);}
    .ks-tab {display:flex;align-items:center;gap:11px;min-height:42px;border-radius:7px;font-size:12px;font-weight:750;padding:9px 12px;letter-spacing:.1px;}
    .ks-tab-icon {width:19px;text-align:center;color:var(--ks-accent,#f0aa35);font-size:17px;opacity:.86;flex:0 0 19px;}
    .ks-tab.active {box-shadow:inset 3px 0 0 var(--ks-accent,#f0aa35);border-color:rgba(255,255,255,.08);background:rgba(255,255,255,.07);color:var(--ks-text,#edf0f6);}
    #ks-body {min-height:0;max-height:none;padding:22px 25px 20px; scrollbar-width:thin; scrollbar-color:var(--ks-accent,#f0aa35) var(--ks-bg,#0d1015);}
    #ks-body .ks-title {font-size:19px;letter-spacing:.1px;}
    #ks-body .ks-sub {margin-bottom:14px;}
    #ks-body .ks-quick-star:not(:has(.ks-pin))::after {content:"★";font-size:.8em;margin-inline-start:.45em;color:var(--ks-accent);}
    #ks-body .ks-pin {display:inline-grid;place-items:center;vertical-align:middle;line-height:1;width:22px;height:22px;margin:-3px 0 -3px 4px;padding:0;border:none;border-radius:6px;cursor:pointer;background:transparent;color:var(--ks-muted);font:17px/1 "Segoe UI Symbol",sans-serif}
    #ks-body .ks-pin::before {content:"☆"}
    #ks-body .ks-pin[aria-pressed=true]::before {content:"★";color:var(--ks-accent)}
    #ks-body .ks-pin:hover,#ks-body .ks-pin:focus-visible {color:var(--ks-accent);background:color-mix(in srgb,var(--ks-accent) 15%,transparent)}
    #ks-body .ks-fav-list {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:10px}
    #ks-body .ks-fav-item,#ks-body .ks-smart {display:flex;align-items:center;gap:12px;background:var(--ks-panel);border:1px solid color-mix(in srgb,var(--ks-muted) 24%,transparent);border-radius:12px;padding:12px}
    #ks-body .ks-fav-item [data-fav-go] {flex:1;display:grid;grid-template-columns:1fr auto;gap:3px;background:none;border:0;text-align:left;cursor:pointer;font-size:13px;color:var(--ks-text);overflow-wrap:anywhere}
    #ks-body .ks-fav-item small {grid-column:1;color:var(--ks-muted);font-size:11px}
    #ks-body .ks-fav-item [data-fav-go]::after {content:"›";grid-area:1/2/3/3;align-self:center;color:var(--ks-accent);font-size:22px}
    #ks-body .ks-fav-focus,#ks-body .ks-fav-item:hover {outline:1px solid var(--ks-accent);outline-offset:3px}
    #ks-body .ks-smart {flex-wrap:wrap;margin:0 0 14px;padding:14px 16px;justify-content:space-between;font-size:13px}
    #ks-body .ks-smart>div:first-child {flex:1 1 270px}
    #ks-body .ks-smart em {color:var(--ks-accent);font-style:normal;font-size:12px}
    #ks-body .ks-smart p {font-size:12px;color:var(--ks-muted);line-height:1.45;margin:4px 0 0}
    #ks-body .ks-smart-actions {display:flex;flex-wrap:wrap;gap:8px}
    #ks-smart-status {flex:1 0 100%;font-size:12px;line-height:1.65;white-space:pre-line}
    #ks-smart-status:empty {display:none}
    #ks-body .ks-comparison {white-space:pre-line;width:100%;font-size:12px;line-height:1.75;color:var(--ks-muted)}
    #ks-body .ks-comparison summary {cursor:pointer;color:var(--ks-accent)}
    #ks-quick-themes,#ks-quick-crosshair {margin-top:24px;scroll-margin-block-start:12px;}
    .ks-subtabs {display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding-bottom:17px;margin-bottom:17px;border-bottom:1px solid rgba(255,255,255,.065);}
    .ks-subtab {background:transparent;color:var(--ks-muted,#9ba6b4);border:1px solid rgba(255,255,255,.08);border-radius:7px;padding:7px 12px;cursor:pointer;font-size:11px;font-weight:800;min-height:33px;}
    .ks-subtab:hover {background:rgba(255,255,255,.055);color:var(--ks-text,#edf0f6);}
    .ks-subtab.active {background:color-mix(in srgb,var(--ks-accent,#f0aa35) 13%,#11141a);border-color:color-mix(in srgb,var(--ks-accent,#f0aa35) 37%,#12141a);color:var(--ks-accent,#f0aa35);}
    .ks-settings-columns {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start;}
    .ks-settings-columns .ks-card {min-width:0;}
    .ks-grid {grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;}
    .ks-card {border-radius:8px;padding:2px 15px 4px;}
    .ks-row {padding:12px 0;min-height:58px;gap:10px;}
    .ks-label {font-size:12px;font-weight:760;color:var(--ks-text,#edf0f6);}
    .ks-desc {font-size:10px;line-height:1.48;}
    .ks-hint {border-color:rgba(255,255,255,.075);background:var(--ks-panel,#171c23);color:var(--ks-muted,#9ba6b4);}
    .ks-input {background:var(--ks-bg,#0d1015);border-color:rgba(255,255,255,.13);}
    /* Native <select> elements remain in the DOM for existing change handlers,
       but are visually replaced by fully styled, keyboard-usable dropdowns. */
    .ks-select-shell {position:relative;display:inline-flex;min-width:155px;max-width:100%;flex:0 1 215px;}
    .ks-select-shell>select {position:absolute!important;opacity:0!important;pointer-events:none!important;width:1px!important;height:1px!important;overflow:hidden!important;clip-path:inset(50%);}
    .ks-select-trigger {width:100%;display:flex;justify-content:space-between;align-items:center;gap:9px;min-height:36px;min-width:0;text-align:left;background:rgba(8,10,14,.82);color:var(--ks-text,#edf0f6);border:1px solid rgba(255,255,255,.14);border-radius:7px;padding:7px 10px 7px 12px;font-size:11px;font-weight:700;cursor:pointer;}
    .ks-select-trigger:hover,.ks-select-trigger[aria-expanded="true"] {border-color:var(--ks-accent,#f0aa35);background:#15191f;}
    .ks-select-trigger:focus-visible {outline:2px solid var(--ks-accent,#f0aa35);outline-offset:2px;}
    .ks-select-value {white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;}
    .ks-select-chevron {flex:0 0 auto;color:var(--ks-accent,#f0aa35);font-size:11px;}
    .ks-select-popup {position:fixed;z-index:2147483647;background:#151a21;color:#f4f4f5;border:1px solid rgba(247,169,42,.45);border-radius:9px;padding:5px;box-shadow:0 20px 54px rgba(0,0,0,.85);max-height:min(275px,55cqh);overflow:auto;scrollbar-width:thin;scrollbar-color:var(--ks-accent,#f0aa35) #151a21;pointer-events:auto;}
    .ks-select-popup button {display:flex;justify-content:space-between;gap:10px;align-items:center;width:100%;min-height:34px;border:0;border-radius:5px;background:transparent;color:#dfdfdf;padding:7px 10px;white-space:nowrap;text-align:left;font-size:11px;cursor:pointer;}
    .ks-select-popup.ks-with-hints button {white-space:normal;line-height:1.35;font-size:12px;font-weight:700}
    .ks-select-popup small {display:block;color:#bbc1cc;font-size:11px;font-weight:450;margin-top:3px}
    #ks-body .ks-gpu-cost {display:block;font-size:10px;font-weight:700;color:var(--ks-accent);margin-top:4px}
    #ks-body .ks-image-range .ks-stack {min-width:132px}
    #ks-body .ks-image-range input {width:clamp(78px,11cqw,136px);min-width:0}
    .ks-select-popup button:hover,.ks-select-popup button:focus-visible {outline:0;background:#2e3137;color:white;}
    .ks-select-popup button[aria-selected="true"] {background:rgba(242,162,37,.12);color:var(--ks-accent,#f0aa35);}
    .ks-select-popup button[aria-selected="true"]::after {content:'✓';font-weight:900;}
    /* Electron / Chromium scrollbar track and arrows; no native white arrow buttons. */
    #ks-nav::-webkit-scrollbar,#ks-body::-webkit-scrollbar,.ks-select-popup::-webkit-scrollbar,#ks-panel textarea::-webkit-scrollbar {width:7px;height:7px;}
    #ks-nav::-webkit-scrollbar-track,#ks-body::-webkit-scrollbar-track,.ks-select-popup::-webkit-scrollbar-track,#ks-panel textarea::-webkit-scrollbar-track {background:transparent;}
    #ks-nav::-webkit-scrollbar-thumb,#ks-body::-webkit-scrollbar-thumb,.ks-select-popup::-webkit-scrollbar-thumb,#ks-panel textarea::-webkit-scrollbar-thumb {background:color-mix(in srgb,var(--ks-accent,#f0aa35) 65%,#252b33);border-radius:20px;border:1px solid transparent;background-clip:padding-box;}
    #ks-nav::-webkit-scrollbar-thumb:hover,#ks-body::-webkit-scrollbar-thumb:hover {background:var(--ks-accent,#f0aa35);}
    #ks-nav::-webkit-scrollbar-button,#ks-body::-webkit-scrollbar-button,.ks-select-popup::-webkit-scrollbar-button,#ks-panel textarea::-webkit-scrollbar-button {display:none!important;width:0!important;height:0!important;}

    /* Beta 1.0.0: scale is committed only after releasing the slider.
       CSS zoom reflows text sharply; never raster-stretch with transform. */
    #ks-panel {transform:none!important;transform-origin:center center;}
    #ks-preview-svg {width:162px;height:162px;max-width:100%;}
    .ks-crosshair-preview {position:sticky;top:2px;}
    .ks-preview-inline {min-height:122px;margin:7px 0 12px;}
    .ks-preview-inline #ks-preview-svg {height:118px;width:118px;}
    .ks-advanced-caption {font-size:11px;font-weight:850;letter-spacing:.7px;color:var(--ks-accent,#f0aa35);margin:12px 0 4px;}
    .ks-crosshair-card {padding-bottom:12px;}
    @container ks-settings (max-width:1250px) {
      .ks-settings-columns,.ks-grid {grid-template-columns:minmax(0,1fr);}
    }
    .ks-history {margin-top:16px;border:1px solid rgba(255,255,255,.08);border-radius:9px;background:var(--ks-panel,#171c23);overflow:hidden;}
    .ks-history-heading {font-size:12px;font-weight:850;padding:12px 15px;border-bottom:1px solid rgba(255,255,255,.06);color:var(--ks-text,#edf0f6);}
    .ks-release {border-bottom:1px solid rgba(255,255,255,.07);}
    .ks-release:last-child {border-bottom:0;}
    .ks-release>summary {cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 15px;color:var(--ks-text,#edf0f6);font-size:12px;font-weight:750;}
    .ks-release>summary::-webkit-details-marker {display:none;}
    .ks-release>summary::after {content:'⌄';color:var(--ks-accent,#f0aa35);font-size:18px;line-height:1;transition:transform .15s;}
    .ks-release[open]>summary::after {transform:rotate(180deg);}
    .ks-release>summary:hover {background:rgba(255,255,255,.035);}
    .ks-release-body {padding:2px 16px 15px;color:var(--ks-muted,#9ba6b4);font-size:11px;line-height:1.7;}
    .ks-release-body ul {margin:0;padding-left:18px;}
    .ks-release-body li {padding:2px 0;}
    #ks-changes {display:none!important;}
    #ks-break-reminder {position:absolute;bottom:74px;right:18px;z-index:30;pointer-events:auto;display:flex;align-items:center;gap:12px;max-width:340px;background:#171c23;color:#f0f2f5;border:1px solid var(--ks-accent,#f0aa35);border-radius:10px;padding:13px 15px;font-size:12px;box-shadow:0 10px 40px rgba(0,0,0,.6);}
    #ks-break-reminder[hidden] {display:none!important;}
    #ks-break-dismiss {border:0;color:var(--ks-accent,#f0aa35);background:transparent;font-size:19px;cursor:pointer;}
    .ks-comfort-grid {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start;}
    .ks-comfort-grid .ks-card {min-width:0;}
    .ks-comfort-preview {padding:16px 18px;border:1px solid rgba(255,255,255,.12);border-radius:9px;background:linear-gradient(135deg,#152436,#445572 58%,#c9a577);color:#fff;font-weight:850;text-shadow:0 2px 5px #000;min-height:86px;display:flex;align-items:center;justify-content:space-between;}
    .ks-comfort-grid .ks-row {flex-wrap:wrap;}
    .ks-stability-grid {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:13px 0 17px;}
    .ks-stability-stat {border:1px solid rgba(255,255,255,.09);border-radius:9px;background:var(--ks-panel,#171c23);padding:13px 10px;}
    .ks-stability-stat .ks-metric-value {font-size:20px;}
    .ks-stability-stat .ks-metric-name {font-size:10px;}
    @container ks-settings (max-width:950px){.ks-comfort-grid{grid-template-columns:1fr;}.ks-stability-grid{grid-template-columns:repeat(2,1fr);}}
    @container ks-settings (max-width:900px) {
      #ks-panel {width:min(99cqw,980px);}
      #ks-main {grid-template-columns:155px minmax(0,1fr);}
      #ks-body {padding:16px;}
      #ks-nav {display:flex;flex-direction:column;max-height:none;overflow-y:auto;}
      .ks-settings-columns,.ks-grid {grid-template-columns:minmax(0,1fr);}
    }
    @container ks-settings (max-width:650px) {
      #ks-main {display:flex;flex-direction:column;}
      #ks-nav {display:flex;flex-direction:row;flex-wrap:nowrap;overflow:auto;max-height:61px;border-right:0;border-bottom:1px solid rgba(255,255,255,.07);}
      .ks-sidebar-caption,.ks-sidebar-foot {display:none;}
      .ks-tab {white-space:nowrap;flex-shrink:0;}
      #ks-body {min-height:0;}
      #ks-top {padding:11px 13px;}
    }

    .ks-crosshair-editor { display:grid;grid-template-columns:minmax(0,1.35fr) minmax(265px, .85fr);gap:14px;align-items:start; }
    .ks-reticle-grid {display:grid;grid-template-columns:repeat(auto-fill,36px);gap:5px;margin:9px 0;}
    .ks-reticle-grid button {width:36px;height:36px;min-width:0;padding:4px;display:grid;place-items:center;}
    .ks-reticle-grid:not(.ks-center-grid) {grid-template-columns:repeat(auto-fill,56px);gap:6px;}
    #ks-panel .ks-reticle-grid button[data-reticle-field="shape"] {width:56px;height:56px;padding:3px;}
    .ks-reticle-grid button[aria-pressed="true"] {border-color:var(--ks-accent,#ffad37);background:var(--ks-visual-card-raised,#302010);}
    .ks-center-grid {grid-template-columns:repeat(auto-fill,minmax(102px,1fr));}
    .ks-center-grid button {width:100%;height:auto;min-height:34px;display:flex;justify-content:flex-start;gap:6px;text-align:start;padding:4px 6px;}
    .ks-center-grid button svg {width:20px;height:20px;flex:none;}
    .ks-reticle-grid svg {width:100%;height:100%;pointer-events:none;color:#ffffff;}
    :is(#ks-theme-restart,#ks-reset-dialog) {
      box-sizing:border-box;width:min(410px,calc(100cqw - 32px));margin:auto;padding:20px;
      border:1px solid var(--ks-visual-border,#48495a);border-radius:14px;
      background:var(--ks-visual-panel,#1a1b22);color:var(--ks-visual-text,#f7f7fa);
      box-shadow:0 12px 40px #0009;
    }
    :is(#ks-theme-restart,#ks-reset-dialog)::backdrop {background:#08090bbd;}
    #ks-theme-restart-text,#ks-reset-dialog-text {margin:0 0 18px;font-size:17px;font-weight:700;line-height:1.35;}
    :is(#ks-theme-restart,#ks-reset-dialog) .ks-stack {justify-content:flex-end;}
    #ks-theme-restart .ks-btn {min-width:78px;}
    #ks-theme-restart-error {margin:0 0 12px;}
    .ks-effects-restart {display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;border-inline-start:4px solid var(--ks-accent,#ffad37);font-weight:600;}
    .ks-crosshair-controls { display:grid;gap:12px;min-width:0; }
    .ks-crosshair-preview-column { position:sticky;top:8px;align-self:start;min-width:0; }
    .ks-preview-sticky { padding:12px 14px; }
    .ks-preview-large {min-height:158px;display:grid;place-items:center;border-radius:9px;margin:12px 0;}
    .ks-preview-large #ks-preview-svg {width:142px;height:142px;max-width:100%;}
    .ks-crosshair-advice { margin:0 0 14px;background:rgba(240,170,53,.06);color:var(--ks-text,#f0ece4);border:1px solid rgba(240,170,53,.30);}
    .ks-section-reset {display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:16px;padding:13px 14px;border:1px solid rgba(255,255,255,.09);border-radius:10px;background:var(--ks-panel,#171c23);color:var(--ks-muted,#9aa4b4);font-size:11px;}
    @container ks-settings (max-width:760px){.ks-crosshair-editor{grid-template-columns:minmax(0,1fr);} .ks-crosshair-preview-column{position:relative;top:auto;grid-row:1;} .ks-preview-large{min-height:145px;} .ks-preview-large #ks-preview-svg{width:130px;height:130px;} .ks-section-reset{flex-wrap:wrap;} }

    /* Alpha 1.0.0: calm, consistent settings design. Existing controls and bindings unchanged. */
    #ks-panel {
      width:min(1120px,calc((100cqw - 32px) / var(--ks-ui-scale,1)));
      max-height:min(860px,calc((100cqh - 32px) / var(--ks-ui-scale,1)));
      border-radius:18px;
      border:1px solid rgba(186,196,213,.16);
      box-shadow:0 34px 100px rgba(0,0,0,.63),0 1px 0 rgba(255,255,255,.045) inset;
    }
    #ks-top {padding:16px 23px;gap:16px;background:color-mix(in srgb,var(--ks-bg,#0d1015) 86%,white 14%);border-color:rgba(185,196,210,.10);}
    #ks-brand {align-items:center;gap:10px;}
    #ks-brand-main {font-size:20px;font-weight:820;letter-spacing:.3px;}
    #ks-brand-sub {font-size:10px;line-height:1.6;letter-spacing:.15px;text-transform:none;}
    #ks-brand-icon {width:26px;height:26px;}
    #ks-panel .ks-alpha {background:transparent;border:1px solid rgba(180,193,208,.16);border-radius:6px;color:var(--ks-muted,#aeb8c5);font-size:10px;font-weight:600;letter-spacing:0;}
    #ks-panel .ks-pill {border:1px solid rgba(185,195,210,.12);border-radius:6px;background:rgba(130,143,162,.065);min-height:28px;font-weight:650;letter-spacing:.15px;}
    #ks-close {background:rgba(140,157,178,.08);border:1px solid rgba(180,193,210,.13);color:var(--ks-text,#edf0f6);border-radius:9px;}
    #ks-close:hover {background:rgba(190,206,222,.14);color:var(--ks-text,#edf0f6);}
    #ks-main {grid-template-columns:206px minmax(0,1fr);}
    #ks-nav {padding:19px 12px 13px;gap:10px;min-height:0;background:color-mix(in srgb,var(--ks-soft,#101217) 92%,white 8%);border-color:rgba(190,198,210,.085);}
    .ks-sidebar-caption {padding:2px 10px 1px;letter-spacing:1.15px;font-size:10px;color:var(--ks-muted,#9ba6b4);opacity:.85;}
    #ks-menu-search-wrap {padding:0 1px 6px;}
    #ks-menu-search {
      display:block;width:100%;min-height:38px;border-radius:10px;
      background:rgba(6,10,15,.35);border:1px solid rgba(175,189,207,.17);
      outline:none;color:var(--ks-text,#edf0f6);padding:9px 11px;
      font:500 12px/1.4 var(--ks-font-family,'Segoe UI',sans-serif);
    }
    #ks-menu-search::placeholder {color:var(--ks-muted,#97a3b2);opacity:.88;}
    #ks-menu-search:focus-visible {border-color:var(--ks-accent,#f0aa35);box-shadow:0 0 0 2px rgba(240,170,53,.12);}
    #ks-sidebar-groups {display:flex;flex-direction:column;gap:5px;}
    #ks-sidebar-groups[hidden],#ks-search-results[hidden] {display:none!important;}
    #ks-search-results {display:grid;gap:6px;align-content:start;}
    .ks-search-result {min-height:49px;display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:8px 10px;border-radius:9px;background:transparent;border:1px solid transparent;color:var(--ks-text,#edf0f6);text-align:left;cursor:pointer;}
    .ks-search-result:hover,.ks-search-result:focus-visible {background:rgba(170,185,205,.09);border-color:rgba(178,191,207,.16);}
    .ks-search-path {font-size:10px;font-weight:500;color:var(--ks-muted,#97a3b2);}
    .ks-search-empty {font-size:11px;line-height:1.5;color:var(--ks-muted,#97a3b2);padding:10px;}
    .ks-tab {min-height:44px;padding:10px 12px;border-radius:10px;gap:12px;color:var(--ks-muted,#aeb8c7);font-size:12px;font-weight:620;letter-spacing:.1px;transition:background .14s ease,color .14s ease,border-color .14s ease;}
    .ks-tab-icon {font-size:16px;width:18px;flex-basis:18px;opacity:.76;}
    .ks-tab:hover {background:rgba(180,194,213,.085);border-color:rgba(185,195,210,.13);color:var(--ks-text,#edf0f6);}
    .ks-tab.active {background:color-mix(in srgb,var(--ks-accent,#f0aa35) 9%,var(--ks-panel,#171c23));border-color:color-mix(in srgb,var(--ks-accent,#f0aa35) 21%,transparent);box-shadow:inset 2px 0 0 var(--ks-accent,#f0aa35);color:var(--ks-text,#edf0f6);}
    .ks-tab.active .ks-tab-icon {opacity:1;}
    .ks-sidebar-foot {font-size:10px;line-height:1.65;padding:11px 10px 3px;color:var(--ks-muted,#9ba6b4);border-color:rgba(185,196,210,.09);}
    #ks-body {padding:24px 28px 27px;}
    .ks-subtabs {gap:7px;margin-bottom:23px;padding-bottom:15px;border-color:rgba(185,196,210,.105);}
    .ks-subtab {min-height:36px;border-radius:9px;padding:8px 12px;border-color:rgba(175,188,206,.13);background:rgba(185,197,214,.028);font-size:11px;font-weight:650;}
    .ks-subtab:hover {background:rgba(177,193,212,.09);}
    .ks-subtab.active {background:color-mix(in srgb,var(--ks-accent,#f0aa35) 10%,var(--ks-panel,#171c23));border-color:color-mix(in srgb,var(--ks-accent,#f0aa35) 28%,transparent);}
    #ks-body .ks-title {font-size:22px;line-height:1.23;letter-spacing:-.35px;margin:0 0 8px;color:var(--ks-text,#edf0f6);font-weight:760;}
    #ks-body .ks-sub {font-size:12px;line-height:1.6;margin:0 0 20px;max-width:76ch;color:var(--ks-muted,#9ba6b4);}
    .ks-settings-columns,.ks-grid {gap:16px;}
    .ks-card {border:1px solid rgba(182,196,214,.105);border-radius:13px;background:color-mix(in srgb,var(--ks-panel,#171c23) 94%,white 6%);padding:4px 18px 7px;}
    .ks-row {min-height:62px;gap:17px;padding:13px 0;border-bottom-color:rgba(175,190,207,.09);}
    .ks-row>div:first-child {min-width:0;}
    .ks-label {font-weight:685;font-size:12px;line-height:1.45;}
    .ks-desc {font-size:11px;line-height:1.55;max-width:67ch;}
    .ks-input,.ks-select-trigger {min-height:38px;border-radius:9px;border-color:rgba(176,193,211,.19);font-weight:575;}
    .ks-btn {border-radius:9px;padding:10px 14px;font-weight:650;transition:background .14s ease,border-color .14s ease;}
    .ks-hint,.ks-note {border-radius:10px;line-height:1.6;}
    .ks-section-heading {letter-spacing:.5px;text-transform:none;font-size:13px;margin-top:20px;font-weight:700;}
    .ks-section-reset {border-radius:11px;}
    #ks-foot {padding:9px 22px;border-color:rgba(185,198,210,.075);font-size:10px;line-height:1.5;color:var(--ks-muted,#98a3ae);}
    #ks-foot>span:last-child {opacity:.6;}
    #ks-panel :is(button,input,textarea,select):focus-visible {outline:2px solid var(--ks-accent,#f0aa35);outline-offset:2px;}
    #ks-badge {
      left:7px!important;bottom:5px!important;padding:0!important;
      border:0!important;border-radius:0!important;background:transparent!important;
      color:#d1d8e1!important;box-shadow:none!important;text-shadow:0 1px 3px rgba(0,0,0,.58);
      opacity:.36;font:500 9px/1.1 'Segoe UI',Arial,sans-serif!important;letter-spacing:.15px!important;
      pointer-events:none;
    }
    @container ks-settings (max-width:950px) {
      #ks-panel {width:min(99cqw,920px);}
      #ks-main {grid-template-columns:175px minmax(0,1fr);}
      #ks-body {padding:19px;}
      .ks-settings-columns,.ks-grid {grid-template-columns:minmax(0,1fr);}
    }
    @container ks-settings (max-width:650px) {
      #ks-main {display:flex;flex-direction:column;}
      #ks-nav {flex-direction:column;gap:7px;padding:10px;overflow:visible;border-right:0;border-bottom:1px solid rgba(185,198,210,.09);}
      #ks-sidebar-groups {flex-direction:row;overflow-x:auto;gap:5px;padding-bottom:2px;}
      #ks-menu-search-wrap {padding:0;}
      #ks-menu-search {min-height:35px;}
      .ks-tab {flex-shrink:0;min-height:36px;padding:8px 10px;gap:7px;}
      .ks-sidebar-caption,.ks-sidebar-foot {display:none;}
      #ks-body {min-height:0;padding:15px;}
      #ks-top {padding:11px 14px;}
      #ks-brand-sub {display:none;}
      .ks-subtabs {flex-wrap:nowrap;overflow-x:auto;}
      .ks-subtab {flex-shrink:0;}
    }
    @media (prefers-reduced-motion:reduce) {
      .ks-tab,.ks-btn,.ks-subtab {transition:none!important;}
    }

    /* Alpha 1.0.0 — full gamer-style orange/black settings dashboard.
       Applied last to fully replace the previous tiny four-column visual system.
       The controls and native settings integration remain unchanged. */
    #ks-dimmer {
      background:rgba(2,3,7,.83);
      backdrop-filter:none;
      -webkit-backdrop-filter:none;
    }
    #ks-panel {
      position:relative;isolation:isolate;
      width:min(1560px,calc((100cqw - 26px) / var(--ks-ui-scale,1)));
      height:min(915px,calc((100cqh - 24px) / var(--ks-ui-scale,1)));
      max-height:calc((100cqh - 24px) / var(--ks-ui-scale,1));
      border:1px solid color-mix(in srgb,var(--ks-accent) 13%,transparent);border-radius:12px;
      background-color:var(--ks-bg);
      box-shadow:0 0 0 1px rgba(0,0,0,.8),0 35px 120px rgba(0,0,0,.92);
      color:#f7f7fb;overflow:hidden;font-family:'Segoe UI',Arial,sans-serif;
    }
    #ks-panel::before {
      content:"";position:absolute;inset:0;z-index:0;pointer-events:none;
      background:
        radial-gradient(ellipse 50% 60% at 90% 12%,color-mix(in srgb,var(--ks-panel) 65%,transparent),transparent 77%),
        radial-gradient(ellipse 60% 70% at 12% 90%,color-mix(in srgb,var(--ks-accent) 16%,transparent),transparent 72%),
        linear-gradient(145deg,color-mix(in srgb,var(--ks-bg) 80%,transparent),color-mix(in srgb,var(--ks-bg) 45%,transparent)),
        repeating-linear-gradient(90deg,transparent 0 128px,rgba(158,170,194,.02) 130px 132px),
        transparent;
    }
    #ks-panel::after {
      content:"";position:absolute;inset:0;z-index:0;pointer-events:none;
      background:
        linear-gradient(132deg,transparent 0 10%,color-mix(in srgb,var(--ks-accent) 42%,transparent) 10.1% 10.7%,transparent 10.8% 100%) bottom left / 33% 40% no-repeat,
        linear-gradient(132deg,transparent 0 28%,color-mix(in srgb,var(--ks-accent) 48%,transparent) 28.1% 33.5%,transparent 33.6% 100%) bottom left / 21% 31% no-repeat,
        linear-gradient(132deg,transparent 0 63%,color-mix(in srgb,var(--ks-accent) 49%,transparent) 63.1% 65%,transparent 65.1% 100%) top right / 17% 46% no-repeat,
        radial-gradient(circle at 16% 100%,color-mix(in srgb,var(--ks-accent) 10%,transparent),transparent 27%);
      opacity:.78;
    }
    #ks-panel>*,#ks-panel #ks-top,#ks-panel #ks-main,#ks-panel #ks-foot {
      position:relative;z-index:1;
    }
    #ks-top {
      height:110px;flex:none;padding:17px 32px 14px 43px;gap:24px;
      background:linear-gradient(180deg,rgba(5,6,9,.56),transparent 92%);
      border:0;
    }
    #ks-brand {display:flex;align-items:center;gap:26px;flex-wrap:nowrap;min-width:0;}
    #ks-brand-icon {display:block;width:65px!important;height:65px!important;object-fit:contain;}
    #ks-brand-rule {display:block;flex:none;width:2px;height:67px;background:rgba(249,249,251,.72);}
    #ks-brand-copy {min-width:0;display:flex;flex-direction:column;gap:4px;}
    #ks-brand-main {font-size:35px;line-height:1.05;font-weight:840;letter-spacing:-1.2px;color:#fff;text-transform:none;}
    #ks-brand-sub {font-size:13px;line-height:1.5;font-weight:400;letter-spacing:0;text-transform:none;color:#bfc0ca;}
    #ks-panel #ks-close {
      width:50px;height:50px;border:0;border-radius:13px;
      background:rgba(4,5,9,.84);color:#f8f8fb;font:400 30px/1 'Segoe UI',sans-serif;
      box-shadow:0 3px 16px rgba(0,0,0,.22);
    }
    #ks-panel #ks-close:hover {background:color-mix(in srgb,var(--ks-accent) 23%,transparent);color:#fff;}
    #ks-panel .ks-top-discord {
      min-height:38px;border:1px solid color-mix(in srgb,var(--ks-accent) 26%,transparent);border-radius:11px;
      background:rgba(13,16,24,.76);color:var(--ks-accent);padding:9px 14px;
      font-size:12px;font-weight:750;cursor:pointer;
    }
    #ks-panel .ks-top-discord:hover {color:#fff;border-color:var(--ks-accent);background:color-mix(in srgb,var(--ks-accent) 18%,transparent);}
    #ks-main {
      display:grid;grid-template-columns:294px minmax(0,1fr);
      flex:1;min-height:0;overflow:hidden;
    }
    #ks-nav {
      display:flex;flex-direction:column;min-height:0;max-height:none;overflow-y:auto;
      padding:12px 18px 16px 32px;gap:0;
      border-right:1px solid rgba(255,255,255,.055);
      border-radius:0 18px 18px 0;
      background:linear-gradient(90deg,rgba(11,12,16,.94),rgba(20,20,25,.90));
      box-shadow:15px 0 45px rgba(0,0,0,.28);
    }
    #ks-nav .ks-sidebar-caption {
      font-size:10px;letter-spacing:1.2px;color:#b7b9c4;padding:0 12px 9px;
      opacity:.72;
    }
    #ks-menu-search-wrap {padding:0 9px 13px;}
    #ks-menu-search {
      min-height:38px;width:100%;
      border:1px solid rgba(255,255,255,.12);border-radius:10px;
      background:rgba(1,2,6,.62);color:#f5f6fa;padding:9px 12px;
      font:500 12px 'Segoe UI',Arial,sans-serif;
    }
    #ks-menu-search:focus {border-color:color-mix(in srgb,var(--ks-accent) 80%,transparent);box-shadow:0 0 0 3px color-mix(in srgb,var(--ks-accent) 11%,transparent);}
    #ks-sidebar-groups {display:flex;flex-direction:column;gap:1px;padding-right:7px;}
    #ks-panel .ks-tab {
      position:relative;display:flex;align-items:center;gap:12px;
      width:100%;min-height:34px;flex:none;padding:5px 11px;
      background:transparent;border:1px solid transparent;border-bottom-color:rgba(255,255,255,.065);
      border-radius:0;color:#f0f0f4;font-size:15px;font-weight:700;letter-spacing:-.1px;
      transition:background .12s,color .12s,transform .12s;white-space:nowrap;
    }
    #ks-panel .ks-tab-icon {width:20px;flex:0 0 20px;display:grid;place-items:center;opacity:1;}
    #ks-panel .ks-tab-icon svg {width:18px;height:18px;stroke:currentColor;}
    #ks-panel .ks-tab:hover:not(.active) {
      background:rgba(255,255,255,.075);color:#fff;border-color:rgba(255,255,255,.10);border-radius:11px;
    }
    #ks-panel .ks-tab.active {
      transform:translateX(-4px);width:calc(100% + 9px);min-height:34px;
      background:linear-gradient(107deg,var(--ks-accent) 5%,var(--ks-accent) 67%,var(--ks-accent) 100%);
      border:1px solid color-mix(in srgb,var(--ks-accent) 90%,transparent);border-radius:12px;
      clip-path:polygon(0 0,calc(100% - 18px) 0,100% 50%,calc(100% - 18px) 100%,0 100%);
      color:#fff;font-weight:830;box-shadow:inset 0 1px 2px rgba(255,255,255,.45);
      padding-left:15px;
    }
    #ks-panel .ks-tab.active .ks-tab-icon {color:#fff;}
    #ks-nav .ks-sidebar-foot {
      margin-top:auto;padding:15px 12px 0;border-top:1px solid rgba(255,255,255,.085);
      color:#a3a5b2;font-size:10px;letter-spacing:.45px;line-height:1.5;
    }
    #ks-nav .ks-sidebar-foot span {color:var(--ks-accent);font-weight:800;}
    #ks-body {
      min-width:0;min-height:0;max-height:none;overflow-y:auto;
      padding:10px 46px 29px 40px;
      background:transparent;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--ks-accent) 50%,transparent) transparent;
    }
    #ks-panel .ks-subtabs {
      display:flex;gap:8px;align-items:center;flex-wrap:wrap;
      padding:0 0 16px;margin:0 0 15px;min-height:45px;
      border-bottom:1px solid rgba(255,255,255,.065);
    }
    #ks-panel .ks-subtab {
      min-height:32px;padding:7px 14px;border:1px solid rgba(255,255,255,.12);
      border-radius:9px;background:rgba(23,24,31,.82);
      color:#bdbec8;font-size:12px;font-weight:650;white-space:nowrap;
    }
    #ks-panel .ks-subtab:hover {border-color:color-mix(in srgb,var(--ks-accent) 45%,transparent);color:#fff;}
    #ks-panel .ks-subtab.active {
      color:#fff;border-color:color-mix(in srgb,var(--ks-accent) 72%,transparent);
      background:linear-gradient(180deg,color-mix(in srgb,var(--ks-accent) 26%,transparent),color-mix(in srgb,var(--ks-accent) 7%,transparent));
      box-shadow:inset 0 -2px 0 var(--ks-accent);
    }
    #ks-body .ks-title {
      display:flex;align-items:center;gap:15px;
      margin:0 0 3px;font-size:23px;font-weight:850;letter-spacing:-.45px;
      color:#f9f9fb;line-height:1.2;
    }
    #ks-body .ks-title::before {
      content:"";width:27px;height:22px;flex:none;display:block;
      background:linear-gradient(108deg,transparent 0 16%,var(--ks-accent) 16% 33%,transparent 33% 44%,var(--ks-accent) 44% 63%,transparent 63% 100%);
    }
    #ks-body .ks-sub {
      margin:0 0 19px;padding-left:42px;
      font-size:12px;line-height:1.55;max-width:none;color:#adaebb;
    }
    #ks-body .ks-section-heading {
      color:#f5f6fb;font-size:16px;line-height:1.3;
      font-weight:800;letter-spacing:-.2px;text-transform:none;margin:13px 0 11px;
    }
    #ks-body .ks-section-heading::before {content:"▰";color:var(--ks-accent);margin-right:9px;}
    #ks-body .ks-card,#ks-body .ks-metric,#ks-body .ks-stability-stat {
      min-width:0;
      background:linear-gradient(180deg,rgba(35,35,41,.89),rgba(21,22,28,.91));
      border:1px solid rgba(198,201,213,.075);border-radius:16px;
      box-shadow:inset 0 1px 0 rgba(255,255,255,.025),0 15px 38px rgba(0,0,0,.25);
    }
    #ks-body .ks-card {padding:9px 20px 13px;margin-bottom:15px;}
    #ks-body .ks-card:has(> .ks-section-heading) {padding-top:7px;}
    #ks-body .ks-settings-columns,#ks-body .ks-grid,#ks-body .ks-comfort-grid {
      gap:16px;align-items:start;
    }
    #ks-body .ks-settings-columns {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));margin-top:16px;}
    #ks-body .ks-related-groups {margin-top:16px;}
    #ks-body .ks-related-groups>.ks-card {margin-bottom:0;}
    #ks-body .ks-settings-column {display:grid;align-content:start;gap:inherit;min-width:0;}
    #ks-body .ks-settings-column>.ks-card {min-width:0;margin:0;}
    #ks-body [data-map-texture-status]:empty {display:none;}
    #ks-body .ks-row {
      gap:15px;padding:11px 2px;min-height:55px;
      border-bottom:1px solid rgba(199,206,223,.075);flex-wrap:wrap;
    }
    #ks-body .ks-row>:is(div,span):first-child {min-width:0;flex:1 1 180px;}
    #ks-body label.ks-row > span > :is(.ks-label,.ks-desc) {display:block;}
    #ks-body .ks-label {font-size:12px;font-weight:760;color:#fff;line-height:1.45;letter-spacing:-.08px;}
    #ks-body .ks-desc {font-size:11px;line-height:1.5;color:#adafbc;max-width:72ch;}
    #ks-body .ks-code {color:var(--ks-accent);font-size:11px;}
    #ks-body .ks-input {
      min-height:36px;background:#121217;color:#f2f2f5;
      border:1px solid rgba(195,197,207,.25);border-radius:10px;
      padding:7px 12px;font-size:12px;font-weight:575;
    }
    #ks-body input[type="checkbox"] {
      -webkit-appearance:none;appearance:none;display:block;flex:0 0 47px;
      width:47px;height:26px;border:0;border-radius:999px;cursor:pointer;
      background:var(--ks-visual-control,#4b4c55);position:relative;transition:background .16s ease;
    }
    #ks-body input[type="checkbox"]::before {
      content:"";display:block;position:absolute;left:4px;top:3px;
      width:20px;height:20px;border-radius:50%;background:var(--ks-text,#f7f7fa);
      box-shadow:0 2px 5px rgba(0,0,0,.25);transition:transform .16s ease;
    }
    #ks-body input[type="checkbox"]:checked {background:var(--ks-accent);}
    #ks-body input[type="checkbox"]:checked::before {transform:translateX(20px);}
    #ks-body input[type="checkbox"]:focus-visible {outline:2px solid var(--ks-accent);outline-offset:3px;}
    #ks-body input[type="range"] {accent-color:var(--ks-visual-progress,var(--ks-accent));cursor:pointer;}
    #ks-body .ks-image-layout .ks-card {container-type:inline-size}
    #ks-body .ks-image-layout .ks-section-heading {
      display:flex;align-items:center;gap:10px;margin:9px 0 0;padding-bottom:12px;
      border-bottom:1px solid color-mix(in srgb,var(--ks-accent) 24%,transparent);
    }
    #ks-body .ks-image-layout .ks-section-heading::before {content:none}
    #ks-body .ks-image-layout svg {width:19px;height:19px;flex:none;stroke:var(--ks-accent);fill:none;
      stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
    #ks-body .ks-image-layout .ks-row {
      display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;
      padding:11px 0;gap:5px 12px;min-width:0;min-height:0;
    }
    #ks-body .ks-image-layout .ks-row>div:first-child {display:contents}
    #ks-body .ks-image-layout .ks-label {grid-area:1/1;min-width:0;overflow-wrap:anywhere}
    #ks-body .ks-image-layout .ks-desc {grid-row:2;grid-column:1/-1;max-width:none;line-height:1.45}
    #ks-body .ks-image-layout .ks-row>:is(input,.ks-select-shell,.ks-stack) {grid-area:1/2;justify-self:end}
    #ks-body .ks-image-layout .ks-select-shell {width:clamp(125px,45cqw,208px);min-width:0}
    #ks-body .ks-image-layout .ks-select-shell>select {min-width:0;min-height:0;padding:0;inset:0 auto auto 0}
    #ks-body .ks-image-layout .ks-select-value {white-space:normal;overflow-wrap:anywhere}
    #ks-body .ks-image-layout .ks-select-trigger {min-height:32px;line-height:1.25;padding:6px 10px}
    #ks-body .ks-image-layout .ks-stack input {width:clamp(84px,26cqw,150px)}
    #ks-body .ks-image-layout .ks-row:has([data-setting="msaaSamples"],[data-setting="casStrength"]) {
      border-inline-start:2px solid color-mix(in srgb,var(--ks-accent) 55%,transparent);
      padding-inline-start:12px;background:color-mix(in srgb,var(--ks-accent) 4%,transparent);
    }
    #ks-body .ks-image-layout .ks-row:last-child {padding-bottom:4px;border-bottom:none}
    #ks-body .ks-image-layout .ks-gpu-cost:not([role]) {
      display:flex;align-items:center;gap:6px;color:inherit;font-weight:600;letter-spacing:.08px;
    }
    #ks-body .ks-image-layout .ks-gpu-cost:not([role])::before {
      content:"";width:28px;height:7px;flex:none;
      background:linear-gradient(to right,var(--ks-accent) var(--ks-load),color-mix(in srgb,currentColor 34%,transparent) var(--ks-load));
      mask:repeating-linear-gradient(to right,#000 0 4px,transparent 4px 6px);
    }
    @container (max-width:320px) {
      #ks-body .ks-image-layout .ks-row:has(.ks-select-shell,.ks-stack) {grid-template-columns:minmax(0,1fr)}
      #ks-body .ks-image-layout .ks-row>:is(.ks-select-shell,.ks-stack) {grid-area:2/1;width:100%}
      #ks-body .ks-image-layout .ks-row:has(.ks-select-shell,.ks-stack) .ks-desc {grid-area:3/1}
    }
    #ks-body .ks-select-trigger {
      min-height:35px;border-radius:11px;color:#f7f7f9;
      border:1px solid rgba(175,181,194,.24);
      background:linear-gradient(180deg,rgba(19,20,25,.95),rgba(8,9,13,.98));
      box-shadow:inset 0 1px 0 rgba(255,255,255,.04);
      font-size:12px;font-weight:625;
    }
    #ks-body .ks-select-trigger:hover {border-color:color-mix(in srgb,var(--ks-accent) 68%,transparent);}
    .ks-select-popup {background:#16171d!important;border-color:color-mix(in srgb,var(--ks-accent) 55%,transparent)!important;border-radius:11px!important;box-shadow:0 14px 50px rgba(0,0,0,.75)!important;}
    .ks-select-popup button:hover,.ks-select-popup button[aria-selected="true"] {background:color-mix(in srgb,var(--ks-accent) 16%,transparent)!important;color:var(--ks-accent)!important;}
    #ks-panel .ks-btn {
      min-height:37px;border-radius:11px;padding:8px 15px;
      color:#f6f6fa;font-size:12px;font-weight:750;
      border:1px solid rgba(190,192,205,.13);
      background:linear-gradient(180deg,rgba(42,43,49,.98),rgba(31,32,40,.98));
      box-shadow:0 4px 14px rgba(0,0,0,.16);
    }
    #ks-panel .ks-btn:hover {background:#40404a;border-color:color-mix(in srgb,var(--ks-accent) 43%,transparent);color:#fff;}
    #ks-panel .ks-btn.primary {
      color:#0b0906;font-weight:880;
      background:linear-gradient(110deg,var(--ks-accent),var(--ks-accent));
      border:1px solid var(--ks-accent);box-shadow:0 4px 17px color-mix(in srgb,var(--ks-accent) 22%,transparent);
    }
    #ks-panel .ks-btn.primary:hover {background:linear-gradient(110deg,var(--ks-accent),#ffd050);color:#120a00;}
    #ks-body .ks-note,#ks-body .ks-hint {
      color:#bbc0cb;font-size:11px;line-height:1.55;
      border:1px solid rgba(183,189,201,.10);border-radius:11px;
      background:rgba(26,27,34,.85);padding:12px 14px;
    }
    #ks-body .ks-stat-details {color:#b9b9c5;font-size:11px;}
    #ks-body .ks-metric-name {color:#b6b8c5;}
    #ks-body .ks-metric-value {color:#fff;}
    #ks-body #ks-graph-fps,#ks-body #ks-graph-ms {border-radius:11px;border-color:color-mix(in srgb,var(--ks-accent) 22%,transparent);background:rgba(7,8,12,.85);}
    #ks-body .ks-graphic-presets {margin:9px 0 20px;}
    #ks-body .ks-graphic-presets-label {
      display:flex;gap:10px;align-items:center;margin:0 0 12px;
      color:#f4f4f7;font-size:14px;font-weight:780;
    }
    #ks-body .ks-graphic-presets-label::before {content:"▰▰";color:var(--ks-accent);letter-spacing:-6px;margin-right:6px;}
    #ks-body .ks-graphic-preset-grid {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px;}
    #ks-body .ks-graphic-preset {
      min-height:130px;position:relative;overflow:hidden;text-align:center;
      display:flex;flex-direction:column;justify-content:flex-start;
      border:2px solid rgba(143,149,169,.14);border-radius:17px;
      color:#f5f4f8;cursor:pointer;
      background:linear-gradient(180deg,#373b4d,#202129 75%,#191a20);
      box-shadow:0 12px 26px rgba(0,0,0,.26);
      padding:0;
    }
    #ks-body .ks-preset-landscape {
      display:block;width:100%;height:86px;
      background:
        linear-gradient(135deg,transparent 0 32%,color-mix(in srgb,var(--ks-accent) 38%,transparent) 32% 38%,transparent 39%),
        linear-gradient(115deg,rgba(24,32,48,.15),color-mix(in srgb,var(--ks-accent) 27%,transparent)),
        repeating-linear-gradient(90deg,rgba(28,43,66,.90) 0 17px,rgba(58,68,84,.74) 17px 30px,rgba(22,31,49,.9) 30px 42px);
      mask-image:linear-gradient(black,rgba(0,0,0,.45));
    }
    #ks-body .ks-graphic-preset:nth-child(1) .ks-preset-landscape {filter:brightness(.52) saturate(.55);}
    #ks-body .ks-graphic-preset:nth-child(2) .ks-preset-landscape {filter:brightness(.75) saturate(.8);}
    #ks-body .ks-graphic-preset:nth-child(3) .ks-preset-landscape {filter:brightness(1.25) saturate(1.2);}
    #ks-body .ks-graphic-preset[data-preset="Ultra High"] .ks-preset-landscape {
      filter:brightness(1.25) saturate(1.45);box-shadow:inset 0 -18px 35px color-mix(in srgb,var(--ks-accent) 24%,transparent);
    }
    #ks-body .ks-graphic-preset[data-preset="Custom"] {grid-column:1/-1;min-height:0;}
    #ks-body .ks-graphic-preset[data-preset="Custom"] .ks-preset-landscape {display:none;}
    #ks-body .ks-graphic-preset[data-preset="Custom"] .ks-preset-detail {text-align:center;align-self:center;}
    #ks-body .ks-preset-name {
      display:flex;align-items:center;justify-content:center;gap:9px;
      width:100%;min-height:43px;padding:9px;
      font-size:14px;font-weight:800;line-height:1.2;
      background:linear-gradient(180deg,#202127,#191a20);
    }
    #ks-body .ks-preset-detail {
      display:block;text-align:start;padding:0 12px 12px;color:#cdd0d9;font-size:12px;line-height:1.45;
    }
    #ks-body .ks-graphic-preset.active {
      border-color:var(--ks-accent);box-shadow:0 0 0 1px color-mix(in srgb,var(--ks-accent) 50%,transparent),0 0 23px color-mix(in srgb,var(--ks-accent) 46%,transparent);
    }
    #ks-body .ks-graphic-preset:hover {border-color:var(--ks-accent);}
    #ks-body .ks-preset-check {
      display:none;position:absolute;right:7px;top:7px;
      width:29px;height:29px;border-radius:50%;background:var(--ks-accent);
      color:#fff;font-size:20px;line-height:29px;font-weight:950;text-align:center;
      box-shadow:0 2px 9px rgba(0,0,0,.38);
    }
    #ks-body .ks-graphic-preset.active .ks-preset-check {display:block;}
    #ks-foot {
      min-height:91px;flex:none;display:flex;justify-content:space-between;align-items:center;
      gap:20px;padding:14px 43px 18px 39px;
      background:linear-gradient(180deg,rgba(13,14,19,.92),rgba(9,9,14,.98));
      border-top:1px solid rgba(255,255,255,.085);
    }
    #ks-foot-actions {display:flex;align-items:center;gap:14px;margin-inline-start:auto;}
    #ks-body [data-activation] {
      display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;
      padding:9px 12px;margin:6px 0 12px;border-inline-start:4px solid #ffac19;
      color:#ffcd75;background:#251c10;border-radius:6px;font-size:13px;font-weight:700;
    }
    #ks-body [data-activation] button.ks-btn {white-space:normal;min-height:32px;padding:5px 10px;}
    #ks-body .ks-image-layout [data-activation] {
      padding:5px 9px;margin:4px 0 6px;font-size:11px;border-inline-start-width:2px;
    }
    #ks-body .ks-image-layout [data-activation] button.ks-btn {min-height:28px;font-size:11px}
    #ks-body .ks-image-layout #ks-display-buffer:not(:empty) {
      display:block;margin-top:8px;color:var(--ks-accent);font-variant-numeric:tabular-nums;
    }
    #ks-panel #ks-autosave-status[data-pending] {color:#ffb732!important;font-weight:800;}
    #ks-autosave-status {font-size:11px;color:#a0a2ae;margin-right:6px;}
    #ks-panel :is(#ks-bug-report,#ks-reset-main) {width:100%;margin-top:7px;min-height:36px;white-space:normal;}
    #ks-panel #ks-cancel {min-width:150px;min-height:48px;font-size:14px;}
    #ks-panel #ks-apply {min-width:177px;min-height:48px;font-size:14px;}
    #ks-discord-quick {
      /* Sit next to the existing KS gear, not over Kirka's bottom-right lobby buttons. */
      position:absolute;left:66px;top:16px;right:auto;bottom:auto;z-index:2;
      display:none;align-items:center;justify-content:center;
      min-height:35px;padding:8px 13px;border:1px solid color-mix(in srgb,var(--ks-accent) 60%,transparent);
      border-radius:10px;color:#fff;background:rgba(14,13,13,.92);
      font:760 12px 'Segoe UI',Arial,sans-serif;
      pointer-events:auto;cursor:pointer;box-shadow:0 6px 25px rgba(0,0,0,.38);
    }
    #ks-discord-quick:hover {background:linear-gradient(105deg,var(--ks-accent),var(--ks-accent));border-color:var(--ks-accent);color:#17100a;}
    #ks-community-status {
      position:absolute;right:16px;bottom:60px;max-width:310px;
      padding:10px 14px;border-radius:10px;
      border:1px solid color-mix(in srgb,var(--ks-accent) 57%,transparent);background:rgba(10,11,16,.97);
      box-shadow:0 8px 30px rgba(0,0,0,.5);
      color:#fff;font:600 11px/1.5 'Segoe UI',Arial,sans-serif;
      pointer-events:none;z-index:4;
    }
    #ks-community-status[hidden] {display:none!important;}
    #ks-panel #ks-nav {overflow-x:hidden;overflow-y:auto;scrollbar-width:thin;}
    #ks-sidebar-content {min-height:94px;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--ks-visual-border,#72573f) transparent;padding:0 5px;}
    #ks-sidebar-bottom {flex:none;margin-top:auto;padding:9px 9px 0;min-width:0;}
    #ks-sidebar-bottom .ks-sidebar-foot {padding:8px 0 0;}
    .ks-sidebar-language {display:grid;gap:4px;padding-bottom:4px;}
    .ks-sidebar-language label {color:var(--ks-muted,#a3a5b2);font-size:12px;font-weight:650;}
    #ks-language {width:100%;min-width:0;min-height:36px;color-scheme:dark;}
    @container ks-settings (max-width:650px){
      #ks-sidebar-bottom {padding:4px 0 0;}
      .ks-sidebar-language {grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);align-items:center;padding:0;}
      #ks-language {min-height:32px;}
    }
    @container ks-settings (max-width:1250px){
      #ks-panel {width:min(calc(100cqw - 20px),calc((100cqw - 20px)/var(--ks-ui-scale,1)));height:min(calc(100cqh - 20px),calc((100cqh - 20px)/var(--ks-ui-scale,1)));}
      #ks-top {height:94px;padding:12px 24px;}
      #ks-brand-icon {width:52px!important;height:52px!important;}
      #ks-brand-rule {height:52px;}
      #ks-brand-main {font-size:28px;}
      #ks-main {grid-template-columns:229px minmax(0,1fr);}
      #ks-nav {padding:12px 10px 12px 14px;}
      #ks-panel .ks-tab {font-size:13px;min-height:34px;}
      #ks-body {padding:9px 24px 25px;}
      #ks-body .ks-settings-columns {grid-template-columns:repeat(2,minmax(0,1fr));}
      #ks-foot {padding:12px 24px;}
    }
    @container ks-settings (max-width:900px){
      #ks-main {display:grid;grid-template-columns:183px minmax(0,1fr);}
      #ks-nav {display:flex;flex-direction:column;max-height:none;overflow-y:auto;padding:10px 7px;}
      #ks-panel .ks-tab {gap:8px;min-height:34px;padding:5px 7px;font-size:12px;}
      #ks-panel .ks-tab-icon {width:18px;flex-basis:18px;}
      #ks-panel .ks-tab-icon svg {width:17px;height:17px;}
      #ks-body .ks-settings-columns,#ks-body .ks-grid,#ks-body .ks-comfort-grid {grid-template-columns:1fr;}
      #ks-body .ks-graphic-preset-grid {gap:8px;}
      #ks-body .ks-graphic-preset {min-height:112px;}
      #ks-body .ks-preset-landscape {height:65px;}
      #ks-panel :is(#ks-bug-report,#ks-reset-main) {min-height:40px;}
      #ks-panel #ks-cancel,#ks-panel #ks-apply {min-width:95px;}
      #ks-autosave-status {display:none;}
    }
    @container ks-settings (max-width:650px){
      #ks-panel {width:min(calc(100cqw - 12px),calc((100cqw - 12px)/var(--ks-ui-scale,1)));height:min(calc(100cqh - 12px),calc((100cqh - 12px)/var(--ks-ui-scale,1)));}
      #ks-top {height:69px;padding:8px 13px;}
      #ks-brand {gap:10px;}
      #ks-brand-icon {width:37px!important;height:37px!important;}
      #ks-brand-rule {height:32px;width:1px;}
      #ks-brand-main {font-size:22px;}
      #ks-brand-sub {font-size:10px;}
      #ks-panel #ks-close {width:36px;height:36px;font-size:21px;}
      #ks-panel .ks-top-discord {font-size:10px;padding:6px 8px;}
      #ks-main {display:flex;flex-direction:column;}
      #ks-nav {display:flex;flex-direction:column;max-height:178px;overflow-y:auto;flex:none;padding:6px 9px;}
      #ks-sidebar-bottom {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:8px;}
      .ks-sidebar-language {grid-column:1/-1;}
      #ks-sidebar-content {min-height:82px;}
      #ks-sidebar-groups {display:flex;flex-direction:row;gap:5px;overflow-x:auto;}
      #ks-panel .ks-tab {flex:0 0 auto;min-height:36px;width:auto;border-radius:9px;gap:6px;padding:6px 9px;font-size:11px;}
      #ks-panel .ks-tab.active {width:auto;transform:none;min-height:36px;clip-path:none;border-radius:9px;padding:6px 9px;}
      #ks-nav .ks-sidebar-caption,#ks-nav .ks-sidebar-foot {display:none;}
      #ks-menu-search-wrap {padding:0 0 6px;}
      #ks-menu-search {min-height:32px;}
      #ks-body {padding:10px 11px 18px;}
      #ks-body .ks-graphic-preset-grid {gap:6px;}
      #ks-body .ks-graphic-preset {min-height:87px;}
      #ks-body .ks-preset-landscape {height:45px;}
      #ks-body .ks-preset-name {font-size:10px;min-height:35px;padding:4px;}
      #ks-body .ks-card {padding:8px 12px;}
      #ks-body .ks-row {flex-wrap:wrap;}
      #ks-foot {min-height:65px;padding:8px 12px;gap:6px;}
      #ks-panel :is(#ks-bug-report,#ks-reset-main) {min-height:32px;padding:5px 8px;font-size:10px;margin-top:4px;}
      #ks-foot-actions {gap:6px;}
      #ks-panel #ks-cancel,#ks-panel #ks-apply {min-width:65px;min-height:35px;padding:5px 9px;font-size:11px;}
    }
    @container ks-settings (min-width:651px) and (max-height:720px){
      #ks-nav .ks-sidebar-caption,#ks-sidebar-bottom .ks-sidebar-foot {display:none;}
      #ks-sidebar-bottom {padding:5px 2px 0;}
      #ks-panel :is(#ks-bug-report,#ks-reset-main) {min-height:32px;padding:5px 6px;font-size:12px;margin-top:4px;}
      #ks-menu-search-wrap {padding:0 0 6px;}
    }
    @media(prefers-reduced-motion:reduce){
      #ks-panel .ks-tab,#ks-body .ks-graphic-preset,#ks-body input[type="checkbox"],
      #ks-body input[type="checkbox"]::before {transition:none;}
    }

    /* KS 1.0.0 — both Kirka-lobby quick buttons are one matched component. */
    #ks-quick {display:var(--ks-lobby-quick-display,flex)!important;align-items:center;gap:8px;max-width:calc(100vw - 28px);}
    #ks-quick #ks-gear,#ks-quick #ks-discord-quick {
      position:relative;inset:auto;right:auto;bottom:auto;left:auto;top:auto;
      min-height:36px;height:36px;
      border:1px solid color-mix(in srgb,var(--ks-accent) 60%,transparent);border-radius:10px;
      background:rgba(14,13,13,.92);color:#fff;
      font:760 12px/1 'Segoe UI',Arial,sans-serif;
      box-shadow:0 6px 25px rgba(0,0,0,.38);
      cursor:pointer;pointer-events:auto;
      align-items:center;justify-content:center;
      transition:none;
    }
    #ks-quick #ks-gear {width:36px;min-width:36px;padding:0;}
    #ks-quick #ks-gear .ks-gear-icon {font-size:18px;line-height:1;color:inherit;}
    #ks-quick #ks-discord-quick {min-width:91px;width:auto;padding:0 13px;}
    #ks-quick #ks-gear:hover,#ks-quick #ks-discord-quick:hover {
      background:linear-gradient(105deg,var(--ks-accent),var(--ks-accent));border-color:var(--ks-accent);
      color:#17100a;
    }
    #ks-quick :is(#ks-gear,#ks-discord-quick):focus-visible {outline:2px solid var(--ks-accent);outline-offset:3px;}

    /* Animate opening and tab entry without animating pointer feedback. */
    @keyframes ks123-panel-in {
      from {opacity:0;transform:translateY(13px) scale(.982);}
      to {opacity:1;transform:translateY(0) scale(1);}
    }
    @keyframes ks123-content-in {
      from {opacity:0;transform:translateY(9px);}
      to {opacity:1;transform:translateY(0);}
    }
    @keyframes ks123-pop-in {
      from {opacity:0;transform:translateY(-5px) scale(.985);}
      to {opacity:1;transform:translateY(0) scale(1);}
    }
    #ks-dimmer.visible #ks-panel {animation:ks123-panel-in .24s cubic-bezier(.2,.72,.25,1) both;}
    #ks-body .ks-title,#ks-body .ks-subtabs {animation:ks123-content-in .20s cubic-bezier(.22,.78,.34,1) both;}
    #ks-screen .ks-select-popup {animation:ks123-pop-in .16s ease-out both;}
    /* With Chromium unlocked a single full-panel entrance can request
       hundreds of repaints outside the frame pacer. Keep previews functional. */
    #ks-screen.ks-paced-settings :is(#ks-panel,.ks-title,.ks-subtabs,.ks-select-popup) {
      animation:none!important;
    }
    #ks-panel :is(button,input,select,textarea,summary,label.ks-btn,[role="button"],.ks-tab,.ks-subtab) {
      transition:none !important;
    }

    /* Honor both in-app controls (Low Latency / UI Animations / Reduced Motion)
       and the operating system's reduced-motion preference. */
    #ks-screen.no-motion *,#ks-screen.no-motion *::before,#ks-screen.no-motion *::after {
      animation:none!important;transition:none!important;
    }
    @media(prefers-reduced-motion:reduce){
      #ks-screen *,#ks-screen *::before,#ks-screen *::after{
        animation:none!important;transition:none!important;
      }
    }

    /* Beta 1.0.0: unified unobtrusive HUD / KS shortcut visual language. */
    #ks-fps,#ks-break-reminder,#ks-community-status {
      border:1px solid rgba(255,157,24,.60)!important;
      background:rgba(14,13,13,.92)!important;
      color:#f8f8fa!important;
      border-radius:10px!important;
      box-shadow:0 6px 25px rgba(0,0,0,.38)!important;
      font-family:'Segoe UI',Arial,sans-serif!important;
      font-size:12px!important;font-weight:760!important;letter-spacing:0!important;
    }
    #ks-fps {
      display:none;min-height:36px;line-height:18px;padding:8px 13px!important;
      pointer-events:none!important;font-variant-numeric:tabular-nums;
      border-left:3px solid #ff9200!important;
    }
    #ks-break-reminder {max-width:min(340px,calc(100vw - 36px));}
    #ks-break-text {line-height:1.5;}
    #ks-break-dismiss {
      display:grid;place-items:center;flex:0 0 29px;width:29px;height:29px;
      background:#171513!important;color:#fff!important;
      border:1px solid rgba(255,157,24,.60)!important;border-radius:8px!important;
      font:750 16px 'Segoe UI',sans-serif!important;transition:background .16s,color .16s,transform .16s;
    }
    #ks-break-dismiss:hover {background:#ff9200!important;color:#151009!important;transform:scale(1.05);}
    #ks-panel #ks-close {
      display:grid;place-items:center;flex:0 0 38px;
      width:38px!important;min-width:38px;height:38px!important;min-height:38px;
      padding:0!important;border:1px solid rgba(255,157,24,.60)!important;
      border-radius:10px!important;background:rgba(14,13,13,.92)!important;color:#fff!important;
      font:760 20px/1 'Segoe UI',Arial,sans-serif!important;
      box-shadow:0 6px 25px rgba(0,0,0,.38)!important;
    }
    #ks-panel #ks-close:hover {
      background:linear-gradient(105deg,#ff7900,#ffad00)!important;
      color:#17100a!important;border-color:#ffc146!important;
    }
    #ks-panel #ks-close:focus-visible {outline:2px solid #ffb838;outline-offset:3px;}
    #ks-panel .ks-tab[data-group="Workshop"] {gap:9px;flex-wrap:wrap;}
    #ks-panel .ks-tab[data-group="Workshop"]>span:nth-child(2) {margin-right:auto;}
    #ks-panel .ks-experimental-badge {
      flex:none;display:inline-flex;align-items:center;justify-content:center;
      padding:4px 6px;border:1px solid rgba(255,184,68,.46);
      border-radius:6px;background:rgba(255,147,0,.14);
      color:#ffb83b;font:780 8px/1 'Segoe UI',sans-serif;letter-spacing:.5px;
    }
    #ks-panel .ks-tab.active .ks-experimental-badge {border-color:rgba(255,255,255,.65);background:rgba(0,0,0,.2);color:#fff;}
    #ks-fps-advice{
      position:fixed;inset:12px auto auto 50%;translate:-50% 0;z-index:2147483647;
      width:min(385px,84vw);padding:16px 42px 14px 18px;font:500 15px/1.4 'Segoe UI',sans-serif;
      color:#f8f8fc;background:#17191ff5;border:1px solid #ffffff26;
      border-left:4px solid var(--ks-accent,#ffa719);border-radius:14px;box-shadow:0 12px 35px #0006;
      box-sizing:border-box;pointer-events:none;text-align:left;
    }
    #ks-fps-advice strong{font-size:17px;color:var(--ks-accent,#ffb238)}
    #ks-fps-advice p{margin:5px 0 0;color:#e3e5ec}
    #ks-fps-advice button{position:absolute;right:5px;top:6px;pointer-events:auto;
      background:transparent;color:inherit;font:23px/32px system-ui;width:34px;padding:0;border:0;cursor:pointer}
    #ks-body.ks-effect-page{--ks-sample-height:clamp(128px,29cqh,264px)}
    #ks-body .ks-effect-layout{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(248px,.9fr);gap:16px;align-items:start}
    #ks-body .ks-effect-controls{min-width:0}
    #ks-body .ks-effect-tools{position:sticky;top:3px;min-width:0;align-self:start;z-index:3}
    #ks-body .ks-effect-tools .ks-card{padding:10px 14px 14px;margin:0}
    #ks-body .ks-effect-tools .ks-section-heading{margin:2px 0 11px}
    #ks-body .ks-effect-tools .ks-preview{
      display:grid;place-items:center;min-height:0!important;height:var(--ks-sample-height)!important;
      background:radial-gradient(ellipse at center,#252631,#101117 76%);isolation:isolate;
      border:1px solid #ffffff14;overflow:hidden;grid-template-rows:minmax(0,1fr);margin:0;
    }
    #ks-body .ks-effect-tools .ks-preview > :is(canvas,svg,span){max-width:100%;max-height:100%;object-fit:contain;min-height:0}
    #ks-body .ks-effect-tools .ks-player-stage{grid-template-columns:minmax(0,1fr);padding:0}
    #ks-body #ks-player-sample{display:block;width:100%;height:100%;min-width:0;pointer-events:none}
    #ks-body .ks-effect-tools .ks-preview > #ks-material-preview:not([data-group=hole]){height:100%!important}
    #ks-body .ks-effect-name{text-align:center;font-size:14px;font-weight:750;margin:11px 0;color:var(--ks-accent)}
    #ks-body .ks-effect-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:6px}
    #ks-body .ks-effect-actions .ks-btn{flex:1 1 auto;padding:8px;white-space:normal;line-height:1.25}
    #ks-body .ks-effect-actions [role=group]{display:flex;gap:4px}
    #ks-body .ks-effect-controls>.ks-note{margin:0 0 12px}
    #ks-body .ks-effect-controls>.ks-card{padding:14px}
    #ks-body .ks-effect-controls .ks-section-reset{flex-wrap:wrap;gap:8px}
    #ks-body .ks-effect-controls .ks-row{gap:9px}
    #ks-body .ks-effect-controls .ks-row>:first-child{flex-basis:110px}
    #ks-body .ks-effect-controls .ks-card:has(>[data-effect-choice]){justify-content:space-evenly}
    #ks-body .ks-effect-controls [aria-pressed=true]:is([data-effect-choice],[data-marker-choice]){
      border-color:var(--ks-accent)!important;box-shadow:inset 0 0 0 1px var(--ks-accent)}
    @container ks-settings (max-height:620px){
      #ks-body.ks-effect-page{--ks-sample-height:clamp(88px,25cqh,138px)}
    }
    @container ks-settings (max-width:760px){
      #ks-body .ks-effect-layout{grid-template-columns:minmax(0,1fr);gap:10px}
      #ks-body .ks-effect-tools{grid-row:1;top:0;background:var(--ks-panel);border-radius:14px}
      #ks-body .ks-effect-tools .ks-card{display:grid;grid-template-columns:1.2fr 1fr;gap:6px;padding:8px}
      #ks-body .ks-effect-tools .ks-preview{grid-row:1/3;height:clamp(84px,21cqh,138px)!important}
      #ks-body .ks-effect-tools .ks-effect-name{margin:0;align-self:end}
      #ks-body .ks-effect-tools .ks-section-heading{display:none}
      #ks-body .ks-effect-tools .ks-effect-actions{align-content:start}
    }
    #ks-body .ks-trail-picks{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:16px}
    #ks-panel .ks-trail-picks .ks-btn{display:grid;justify-items:center;align-content:center;gap:4px;
      background:#101118;color:#f6f7ff;min-width:0;padding:6px 6px 9px;white-space:normal;
      font-size:14px;line-height:1.2;overflow-wrap:anywhere;box-shadow:none}
    #ks-panel .ks-trail-picks .ks-btn:is(:hover,:focus-visible){border-color:var(--ks-accent);background:#191a22}
    #ks-screen #ks-panel .ks-trail-picks .ks-btn[aria-pressed=true]{border-color:var(--ks-accent)!important;box-shadow:inset 0 0 0 1px var(--ks-accent)}
    #ks-body.ks-effect-page :is(#ks-kill-preview,#ks-marker-preview) img{
      display:block;object-fit:contain;max-height:calc(var(--ks-sample-height) - 12px);width:auto;margin:auto;
    }
    #ks-panel .ks-trail-picks img{width:100%;height:68px;object-fit:contain}
    #ks-panel .ks-trail-picks canvas{width:100%;height:auto;max-height:68px;object-fit:contain}
    @container ks-settings (max-width:980px){#ks-body .ks-trail-picks{grid-template-columns:repeat(2,minmax(0,1fr))}}
    #ks-panel #ks-wk-status{position:sticky;top:0;z-index:5;overflow-wrap:anywhere;max-height:6em;overflow:auto;
      background:var(--ks-panel);border:1px solid #ffffff25;border-left:4px solid var(--ks-accent);
      padding:10px 15px;border-radius:10px;font-size:14px;color:var(--ks-text);box-shadow:0 6px 12px #0002}
    #ks-panel #ks-wk-status[data-error]{border-color:#f77670}
    #ks-panel .ks-wk-card{scroll-margin:74px;overflow-wrap:anywhere}
    #ks-panel .ks-wk-card .ks-row{flex-wrap:wrap;gap:8px;align-items:center}
    #ks-panel .ks-wk-card .ks-row>div:first-child{min-width:100px;flex:1}
    #ks-panel .ks-wk-card .ks-row:has(input[type=range]){display:grid;grid-template-columns:minmax(105px,1fr) minmax(60px,1.3fr) minmax(78px,96px)}
    #ks-panel .ks-wk-card input[type=range],#ks-panel .ks-wk-card input[type=number]{min-width:0;width:100%;accent-color:var(--ks-accent)}
    #ks-panel .ks-wk-card input[type=checkbox]{width:21px;height:21px;cursor:pointer;accent-color:var(--ks-accent)}
    #ks-panel .ks-wk-card .ks-btn{margin:4px 4px 4px 0;white-space:normal;height:auto;max-width:100%;padding:9px 14px}
    #ks-panel .ks-wk-card input[type=file]{max-width:100%;margin-block:10px;color:var(--ks-text)}
    #ks-panel .ks-wk-card input[type=file]::file-selector-button,#ks-panel .ks-wk-jump button,#ks-panel .ks-wk-card select{
      background:var(--ks-soft);border:1px solid #ffffff30;color:var(--ks-text);border-radius:8px;padding:8px 12px;font:600 13px 'Segoe UI';cursor:pointer}
    #ks-panel .ks-wk-card textarea{min-height:145px;width:100%;font:14px/1.45 Consolas,monospace}
    #ks-panel .ks-wk-card pre{max-height:220px;overflow:auto}
    #ks-panel .ks-wk-card summary{cursor:pointer;color:var(--ks-accent);margin:10px 0}
    #ks-panel .ks-wk-jump,.ks-wk-disabled{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-block:12px}
    #ks-panel .ks-wk-jump button:is(:hover,:focus-visible){border-color:var(--ks-accent);color:var(--ks-accent)}
    #ks-studio{container-type:inline-size;display:block;padding-bottom:8px}
    #ks-studio [hidden],#ks-panel #ks-wk-status:empty{display:none!important}
    #ks-studio .ks-studio-head{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:14px;
      padding:14px 18px;background:var(--ks-soft);border-radius:14px;border:1px solid var(--ks-visual-border)}
    #ks-panel #ks-studio > .ks-hint{margin:8px 0 0;padding:0 4px;background:none;border:0;font-size:13px}
    #ks-studio .ks-studio-head label{font-size:15px;font-weight:700;color:var(--ks-text)}
    #ks-panel #ks-studio #ks-wk-target{color:var(--ks-text);font-size:16px;background:var(--ks-panel);color-scheme:dark;
      padding:10px 14px;min-width:0;width:100%;border:1px solid var(--ks-accent);outline-offset:3px}
    #ks-studio .ks-studio-nav{margin:14px 0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;
      padding:4px;background:var(--ks-soft);border-radius:12px}
    #ks-panel #ks-studio [data-studio-tab]{border:0;border-radius:9px;padding:10px 4px;cursor:pointer;background:transparent;
      font:650 14px/1.3 'Segoe UI',sans-serif;color:var(--ks-muted);overflow-wrap:anywhere}
    #ks-panel #ks-studio [data-studio-tab]:hover{color:var(--ks-text);background:var(--ks-visual-hover)}
    #ks-panel #ks-studio [data-studio-tab][aria-pressed=true]{color:var(--ks-accent-contrast);background:var(--ks-accent)}
    #ks-studio .ks-studio-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px}
    #ks-panel #ks-studio .ks-studio-actions .ks-btn{margin:0;font-size:14px;min-height:40px;padding:10px 16px}
    #ks-studio .ks-studio-live{display:grid;grid-template-columns:minmax(0,1fr);align-items:start;gap:14px}
    #ks-studio .ks-studio-live>.ks-card{margin-top:0;min-width:0}
    #ks-studio #ks-studio-3d{background:var(--ks-soft);border-radius:14px;padding:14px;border:1px solid var(--ks-visual-border)}
    #ks-studio .ks-skin-upload input{max-width:100%}
    @container(min-width:710px){
      #ks-studio .ks-studio-live:has(#ks-studio-3d:not([hidden])){grid-template-columns:minmax(0,1.12fr) minmax(340px,1fr)}
      #ks-studio #ks-studio-3d{position:sticky;top:8px}
    }
    #ks-studio .ks-pos-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}
    #ks-studio h4{font-size:15px;color:var(--ks-muted);margin:14px 0 2px}
    #ks-panel #ks-studio .ks-pos-grid .ks-row{grid-template-columns:42px minmax(42px,1fr) 76px}
    #ks-panel #ks-studio input[type=number]{padding:7px 8px;min-height:32px}
    #ks-panel #ks-studio .ks-label{font-size:14px}
    #ks-studio .ks-skin-upload{display:grid;font-size:14px;font-weight:600;gap:4px}
    #ks-studio details{border-top:1px solid var(--ks-visual-border);margin-top:16px;padding-top:6px}
    #ks-studio summary{font-weight:600;font-size:14px}
    @container (max-width:1130px){
      #ks-studio .ks-pos-grid{grid-template-columns:1fr;gap:8px}
      #ks-panel #ks-studio .ks-row:has(input[type=range]){grid-template-columns:minmax(0,1fr) 78px}
      #ks-panel #ks-studio .ks-row:has(input[type=range]) .ks-label{grid-column:span 2}
    }
    @container(max-width:670px){
      #ks-studio .ks-studio-nav{grid-template-columns:repeat(2,minmax(0,1fr))}
      #ks-studio .ks-studio-head{grid-template-columns:minmax(0,1fr);gap:8px}
    }
    #ks-panel .ks-workshop-experimental {
      display:flex;align-items:center;gap:12px;flex-wrap:wrap;
      padding:12px 15px;margin-bottom:17px;background:rgba(255,144,0,.08);
      border:1px solid rgba(255,159,25,.38);border-radius:12px;
      color:#e6d1b3;font:500 11px/1.6 'Segoe UI',sans-serif;
    }
    #ks-panel .ks-workshop-experimental strong {
      color:#ffb83b;font-size:10px;font-weight:850;letter-spacing:.6px;
    }
    @container ks-settings (max-width:1250px) {#ks-panel .ks-experimental-badge {font-size:7px;padding:3px 5px;}}
    @container ks-settings (max-width:900px) {#ks-panel .ks-tab[data-group="Workshop"] {gap:6px;}}
    @container ks-settings (max-width:650px) {#ks-panel #ks-close {width:35px!important;min-width:35px;height:35px!important;min-height:35px;}}
    @media(prefers-reduced-motion:reduce){#ks-panel #ks-close,#ks-break-dismiss {transition:none!important;}}
    #ks-panel .ks-palette-family{margin-block:17px}
    #ks-panel .ks-palette-family h4{margin:0 0 10px;font-size:13px;color:var(--ks-text)}
    #ks-panel .ks-theme-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(150px,100%),1fr));gap:10px}
    #ks-panel .ks-theme-tile{position:relative;display:grid;min-width:0;cursor:pointer;background:var(--sw-bg);border-radius:11px;overflow:hidden;padding:0;border:1px solid var(--ks-visual-border);text-align:left}
    #ks-panel .ks-theme-tile:is(:hover,:focus-visible,[aria-pressed=true]){
      border-color:var(--sw-accent);outline:1px solid var(--sw-accent);outline-offset:1px}
    #ks-panel .ks-theme-tile[aria-pressed=true] .ks-theme-name::before{content:'✓';color:var(--sw-accent)}
    #ks-panel .ks-theme-name{display:flex;align-items:center;gap:6px;min-width:0;padding:8px 11px;color:#f8f9ff;font:600 13px/1.3 "Segoe UI",sans-serif;overflow-wrap:anywhere}
    #ks-panel .ks-theme-name i{height:9px;width:9px;flex:none;border-radius:50%;margin-left:auto}
    #ks-panel .ks-theme-scene{display:block;width:100%;overflow:hidden}
    #ks-panel .ks-theme-scene svg{width:100%;height:auto;display:block}
    #ks-panel .ks-shared-theme{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:10px 0}
    #ks-panel .ks-shared-theme .ks-theme-scene{flex:0 1 136px;border-radius:7px}
    #ks-panel .ks-shared-theme b{flex:1;overflow-wrap:anywhere}
    #ks-panel #ks-easy-theme{margin-bottom:14px;container-type:inline-size}
    #ks-panel .ks-easy-layout{display:grid;grid-template-columns:minmax(0, .87fr) minmax(0,1.3fr);gap:22px;align-items:center}
    #ks-panel .ks-easy-sample{border:1px solid var(--ks-visual-border);border-radius:12px;overflow:hidden}
    #ks-panel .ks-easy-controls{display:grid;gap:11px}
    #ks-panel .ks-easy-row,#ks-panel .ks-easy-colors{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
    #ks-panel .ks-easy-row :is(input,select){color-scheme:dark;box-sizing:border-box;font:inherit;width:100%;background:var(--ks-visual-input);color:var(--ks-text);border:1px solid var(--ks-visual-border);border-radius:8px;padding:8px}
    #ks-panel .ks-easy-colors{grid-template-columns:repeat(auto-fit,minmax(min(105px,100%),1fr))}
    #ks-panel .ks-easy-colors label{display:flex;align-items:center;gap:6px;cursor:pointer;font-size:13px;overflow-wrap:anywhere}
    #ks-panel .ks-easy-colors input[type=color]{box-sizing:border-box;cursor:pointer;flex:none;width:32px;height:32px;padding:2px;border-radius:7px;border:1px solid var(--ks-visual-border)}
    #ks-panel #ks-easy-status{margin:0}
    @container(max-width:650px){#ks-panel .ks-easy-layout{grid-template-columns:1fr;gap:12px}#ks-panel .ks-easy-sample{width:min(310px,100%);margin:auto}}
    @container(max-width:330px){#ks-panel .ks-easy-row{grid-template-columns:1fr}}
    /* Shared settings layout. Let custom themes supply all surfaces and accents. */
    #ks-panel #ks-top{height:auto;min-height:74px;padding:12px clamp(16px,2.1vw,32px);border-bottom:1px solid var(--ks-visual-border)}
    #ks-panel #ks-brand{gap:14px}
    #ks-panel #ks-brand-rule{display:none}
    #ks-panel #ks-brand-icon{width:44px!important;height:44px!important}
    #ks-panel #ks-brand-main{font-size:23px;letter-spacing:-.7px;font-weight:780}
    #ks-panel #ks-brand-sub{font-size:12px;color:var(--ks-muted);line-height:1.2}
    #ks-panel #ks-nav{box-shadow:none;padding:15px 10px 12px;border-radius:0}
    #ks-panel #ks-menu-search-wrap{padding:0 2px 12px}
    #ks-panel #ks-sidebar-groups{gap:3px;padding-right:2px}
    #ks-screen #ks-panel #ks-nav .ks-tab{border-radius:9px;min-height:36px;border:0;gap:10px;font-size:14px;font-weight:620;clip-path:none;white-space:normal;text-align:start}
    #ks-screen #ks-panel #ks-nav .ks-tab.active{background:color-mix(in srgb,var(--ks-accent) 15%,var(--ks-bg))!important;box-shadow:inset 3px 0 var(--ks-accent);color:var(--ks-text)!important}
    #ks-panel #ks-nav .ks-tab.active:before,#ks-panel #ks-nav .ks-tab.active:after{display:none}
    #ks-screen #ks-panel #ks-nav .ks-tab.active .ks-tab-icon{color:var(--ks-accent)!important}
    #ks-panel #ks-nav .ks-sidebar-caption{display:none}
    #ks-panel #ks-sidebar-bottom{padding:10px 7px 0}
    #ks-panel #ks-body{padding:15px clamp(15px,1.8vw,30px) 25px;scroll-padding-block:10px}
    #ks-screen #ks-panel #ks-body .ks-subtabs{gap:4px;padding-block:0 10px;margin-bottom:12px;min-height:0;border-bottom:1px solid var(--ks-visual-border)}
    #ks-screen #ks-panel #ks-body .ks-subtab{background:transparent!important;border:1px solid transparent!important;box-shadow:none!important;font-size:13px;font-weight:630;min-height:34px;padding:6px 11px}
    #ks-screen #ks-panel #ks-body .ks-subtab:is(:hover,.active){background:var(--ks-visual-selected)!important;border-color:color-mix(in srgb,var(--ks-accent) 50%,transparent)!important}
    #ks-panel #ks-body :is(.ks-hint,.ks-desc,.ks-note,.ks-label){overflow-wrap:anywhere;white-space:normal}
    #ks-panel #ks-body .ks-title{font-size:20px;letter-spacing:-.35px;line-height:1.25}
    #ks-panel #ks-body .ks-title:before{display:none}
    #ks-panel #ks-body .ks-sub{padding:0;margin:3px 0 15px;line-height:1.5}
    #ks-panel #ks-body .ks-section-heading{font-size:15px;font-weight:720;letter-spacing:0;line-height:1.35}
    #ks-panel #ks-body .ks-section-heading:before{display:inline-block;content:"";vertical-align:-2px;border-radius:5px;width:3px;height:15px;background:var(--ks-accent);margin-right:9px}
    #ks-panel #ks-body .ks-row{column-gap:13px;row-gap:7px;min-height:49px;align-items:center}
    #ks-panel #ks-body .ks-label{font-size:13px;line-height:1.4;font-weight:640}
    #ks-panel #ks-body .ks-desc{font-size:12px;line-height:1.45;max-width:62ch;margin-top:3px}
    #ks-panel #ks-body .ks-row:last-child{border-bottom-color:transparent}
    #ks-panel #ks-body .ks-settings-columns{gap:14px;margin-top:12px}
    #ks-panel #ks-body .ks-settings-column{gap:14px}
    #ks-panel .ks-foldable>.ks-section-heading{display:flex;align-items:center;gap:0;cursor:pointer;margin-block:8px;min-height:30px}
    #ks-panel .ks-foldable>.ks-section-heading:before{flex:none}
    #ks-panel button.ks-fold{display:grid;place-items:center;flex:none;margin-inline-start:auto;width:28px;height:27px;border:0;background:transparent;color:var(--ks-muted);cursor:pointer;border-radius:7px}
    #ks-panel button.ks-fold:hover{color:var(--ks-accent);background:var(--ks-soft)}
    #ks-panel button.ks-fold[aria-expanded=false] svg{transform:rotate(-90deg)}
    #ks-screen #ks-panel #ks-body .ks-folded>:not(.ks-section-heading){display:none!important}
    #ks-screen #ks-panel #ks-body .ks-folded{padding-block:3px!important;min-height:0}
    #ks-panel #ks-body .ks-creator-rail{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding:4px;border-radius:11px;background:var(--ks-soft);margin-bottom:12px}
    #ks-panel #ks-body .ks-creator-rail button{display:flex;align-items:center;justify-content:center;gap:8px;min-height:36px;padding:7px 5px;color:var(--ks-muted);border:1px solid transparent;border-radius:8px;background:transparent;cursor:pointer;font:650 13px/1.3 var(--ks-font-family,'Segoe UI');min-width:0;overflow-wrap:anywhere}
    #ks-panel #ks-body .ks-creator-rail button:hover{border-color:var(--ks-accent)}
    #ks-panel #ks-body .ks-creator-rail button[aria-pressed=true]{color:var(--ks-bg);background:var(--ks-accent)}
    #ks-panel #ks-body .ks-creator-rail svg{flex:none}
    #ks-panel #ks-foot{padding-block:12px;min-height:0;height:auto}
    #ks-panel #ks-foot .ks-btn{min-height:42px}
    @container(max-width:1100px){
      #ks-panel #ks-nav .ks-tab{padding:6px 7px}
      #ks-panel #ks-top{min-height:62px;padding:9px 16px}
      #ks-panel #ks-brand-main{font-size:20px}
      #ks-panel #ks-brand-icon{width:36px!important;height:36px!important}
      #ks-panel #ks-nav{padding:10px 6px}
      #ks-panel #ks-body{padding:12px 14px 20px}
    }
    @container(max-width:720px){
      #ks-panel #ks-body .ks-creator-rail button{font-size:12px;flex-direction:column;gap:3px}
      #ks-panel #ks-body .ks-creator-rail svg,#ks-panel #ks-brand-sub{display:none}
    }
    #ks-panel #ks-guide-open{display:flex;align-items:center;gap:8px;min-height:38px;border:1px solid var(--ks-accent);border-radius:11px;background:color-mix(in srgb,var(--ks-accent) 14%,var(--ks-bg));color:var(--ks-text);font-size:13px;font-weight:700;white-space:nowrap;padding:7px 13px;cursor:pointer}
    #ks-panel #ks-guide-open svg{color:var(--ks-accent-contrast,#111);background:var(--ks-accent);border-radius:50%;width:20px;height:20px}
    #ks-panel #ks-guide-open:is(:hover,:focus-visible){background:var(--ks-accent);color:var(--ks-accent-contrast,#111)}
    #ks-panel #ks-guide-open:is(:hover,:focus-visible) svg{background:var(--ks-accent-contrast,#111);color:var(--ks-accent)}
    #ks-panel #ks-guide-open[hidden],#ks-panel #ks-guide:not([open]){display:none!important}
    /* A top-layer dialog inherits panel zoom. Viewport units would scale
       the overlay a second time and put navigation outside the window. */
    #ks-panel #ks-guide{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;box-sizing:border-box;background:none;padding:0;border:none;margin:0;color:var(--ks-text);overflow:clip;font-family:inherit}
    #ks-guide::backdrop{background:transparent}
    #ks-guide .ks-spot{position:absolute;box-sizing:border-box;border:2px solid var(--ks-accent);border-radius:12px;box-shadow:0 0 0 200vmax #02030acc,0 0 0 5px color-mix(in srgb,var(--ks-accent) 18%,transparent);pointer-events:none}
    #ks-guide .ks-coach{display:grid;grid-template-columns:minmax(0,1fr);position:absolute;gap:11px;box-sizing:border-box;width:342px;max-width:96%;max-height:92%;overflow:auto;overscroll-behavior:contain;overflow-wrap:anywhere;padding:18px;border:1px solid color-mix(in srgb,var(--ks-accent) 42%,var(--ks-bg));background:color-mix(in srgb,var(--ks-bg) 92%,var(--ks-text));color:var(--ks-text);border-radius:17px;box-shadow:0 16px 54px #0006;isolation:isolate}
    #ks-guide .ks-coach-head,#ks-guide .ks-coach-foot,#ks-guide .ks-path{display:flex;align-items:center;gap:9px}
    #ks-guide .ks-step-symbol{display:grid;place-items:center;flex:none;color:var(--ks-accent)}
    #ks-guide .ks-step-symbol svg{width:22px;height:22px}
    #ks-guide .ks-coach-head strong{font-size:12px;letter-spacing:.3px;line-height:1.35;color:var(--ks-text)}
    #ks-guide .ks-coach-head small{margin-left:auto;font-size:12px;white-space:nowrap;font-variant-numeric:tabular-nums}
    #ks-guide .ks-coach h3{font-size:21px;letter-spacing:-.4px;margin:0;line-height:1.2}
    #ks-guide .ks-coach p{margin:0;font-size:14px;line-height:1.5;color:color-mix(in srgb,var(--ks-text) 86%,var(--ks-bg))}
    #ks-guide button{cursor:pointer;font:inherit;color:inherit;background:transparent;border:0;border-radius:7px}
    #ks-guide #ks-guide-exit{min-width:28px;min-height:28px;padding:4px 7px;font-size:12px;white-space:nowrap;border:1px solid color-mix(in srgb,var(--ks-text) 20%,transparent)}
    #ks-guide #ks-guide-exit span:not(:empty){margin-right:6px}
    #ks-guide .ks-path{gap:4px}
    #ks-guide .ks-path button{flex:1;padding:6px 0}
    #ks-guide .ks-path button:after{display:block;content:"";height:4px;border-radius:3px;background:color-mix(in srgb,var(--ks-text) 22%,transparent)}
    #ks-guide .ks-path button.past:after{background:color-mix(in srgb,var(--ks-accent) 53%,transparent)}
    #ks-guide .ks-path button:is(:hover,[aria-current=step]):after{background:var(--ks-accent)}
    #ks-guide .ks-coach-foot{justify-content:space-between;margin-top:6px}
    #ks-guide .ks-coach-foot button{font-size:13px;font-weight:700;padding:10px 15px}
    #ks-guide button:disabled{opacity:.42;cursor:default}
    #ks-guide #ks-guide-next{background:var(--ks-accent);color:var(--ks-accent-contrast,#111)}
    #ks-guide #ks-guide-prev:hover,#ks-guide #ks-guide-exit:hover{background:#8882}
    #ks-guide .ks-coach.ks-narrow{padding:12px;gap:8px}
    #ks-guide .ks-narrow .ks-coach-head{gap:5px}
    #ks-guide .ks-narrow .ks-step-symbol{display:none}
    #ks-guide .ks-narrow .ks-coach-foot button{padding:9px 7px}
    #ks-guide .ks-narrow h3{font-size:18px}
    #ks-screen #ks-panel #ks-body .ks-foldable>.ks-section-heading:has(svg:not(.ks-fold svg)):before{display:none}
    #ks-panel .ks-foldable>.ks-section-heading>svg{margin-inline-end:9px}
    @container(max-width:720px){#ks-panel #ks-guide-open span{display:none}#ks-panel #ks-guide-open{padding:7px}#ks-panel #ks-top{gap:7px}#ks-panel #ks-top .ks-stack{gap:4px}}
  </style>
  <div id="ks-screen">
    <div id="ks-fps" aria-label="Estimated frame rate"></div><canvas id="ks-frame-hud" aria-label="Frame interval history" hidden style="position:fixed;left:18px;bottom:18px;width:250px;height:100px;background:#14171dee;pointer-events:none;border-radius:6px"></canvas>
    <div id="ks-break-reminder" role="status" aria-live="polite" hidden><span id="ks-break-text"></span><button type="button" id="ks-break-dismiss" aria-label="Dismiss">✕</button></div>
    <div id="ks-crosshair"></div>
    <div id="ks-badge" aria-label="KS Client ${CLIENT_LABEL}">KS · ${CLIENT_VERSION}</div>
    <div id="ks-quick">
      <button id="ks-gear" class="ks-quick-btn" aria-label="Open KS Client settings" title="KS Client Settings"><span class="ks-gear-icon" aria-hidden="true">⚙</span></button>
      <button type="button" id="ks-discord-quick" class="ks-quick-btn" aria-label="Open KS Client Discord in default browser">KS Discord</button>
    </div>
    <div id="ks-community-status" role="status" aria-live="polite" hidden></div>
    <dialog id="ks-first-graphics" aria-labelledby="ks-first-title">
      <header><div><small>KS CLIENT</small><h2 id="ks-first-title"></h2></div>
        <button type="button" id="ks-first-skip" autofocus></button></header>
      <label id="ks-first-language-row"><span></span><select id="ks-first-language"></select></label>
      <div id="ks-first-options"></div>
      <form id="ks-first-form" hidden></form>
      <div id="ks-first-restart" hidden></div>
      <div role="status" id="ks-first-error"></div>
    </dialog>
    <dialog id="ks-dimmer" aria-label="KS Client Settings"><div id="ks-panel">
      <div id="ks-top">
        <div id="ks-brand"><img id="ks-brand-icon" alt="KS Client Logo"><span id="ks-brand-rule"></span><div id="ks-brand-copy"><div id="ks-brand-main">Settings</div><div id="ks-brand-sub">Customize your game experience</div></div></div>
        <div class="ks-stack"><button id="ks-guide-open" type="button" hidden><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 6.5 18 12 9 17.5Z"/></svg><span></span></button><button id="ks-discord-menu" class="ks-top-discord" type="button" aria-label="Open KS Client Discord in default browser">KS Discord</button><button id="ks-close" aria-label="Close Settings">✕</button></div>
      </div>
      <dialog id="ks-theme-restart" role="alertdialog" aria-labelledby="ks-theme-restart-text">
        <p id="ks-theme-restart-text"></p>
        <p id="ks-theme-restart-error" role="status" hidden></p>
        <div class="ks-stack"><button type="button" class="ks-btn" id="ks-theme-restart-later" autofocus></button>
        <button type="button" class="ks-btn primary" id="ks-theme-restart-now"></button></div>
      </dialog>
      <dialog id="ks-reset-dialog" role="alertdialog" aria-labelledby="ks-reset-dialog-text" aria-describedby="ks-reset-dialog-description">
        <p id="ks-reset-dialog-text"></p><p id="ks-reset-dialog-description" class="ks-hint"></p>
        <div class="ks-stack"><button type="button" class="ks-btn" id="ks-reset-cancel" autofocus></button>
        <button type="button" class="ks-btn danger" id="ks-reset-confirm"></button></div>
      </dialog>
      <dialog id="ks-guide" aria-labelledby="ks-step-title" aria-describedby="ks-step-detail" translate="no">
        <div class="ks-spot" aria-hidden="true"></div>
        <section class="ks-coach">
          <div class="ks-coach-head"><span class="ks-step-symbol"></span><strong id="ks-step-type"></strong><small id="ks-step-count"></small><button type="button" id="ks-guide-exit"><span></span>✕</button></div>
          <div class="ks-path"></div>
          <h3 id="ks-step-title"></h3><p id="ks-step-detail"></p>
          <div class="ks-coach-foot"><button type="button" id="ks-guide-prev"></button><button type="button" id="ks-guide-next" autofocus></button></div>
        </section>
      </dialog>
      <div id="ks-main"><div id="ks-nav"><div id="ks-sidebar-content"></div><div id="ks-sidebar-bottom"></div></div>
      <div id="ks-body"></div></div>
      <div id="ks-foot"><div id="ks-foot-actions"><span id="ks-autosave-status">Settings preview instantly</span><button type="button" id="ks-cancel" class="ks-btn">Cancel</button><button type="button" id="ks-apply" class="ks-btn primary">✓ &nbsp; Apply</button></div></div>
    </div></dialog>
  </div>`;

  const DEFAULT_LOGO_DATA = 'data:image/png;base64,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';
  const $ = id => shadow.getElementById(id);
  // Topic-first navigation: every existing settings tab appears exactly once.
  // Icon paths are local SVG markup and never originate from game content.
  const navIcons=Object.freeze({
    'Quick Settings':'<path d="M12 2.5 15 9l7 .8-5.2 4.8 1.4 7L12 18l-6.2 3.6 1.4-7L2 9.8 9 9Z"/>',
    Effects:'<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z"/>',
    Graphics:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
    Display:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m5 17 5-6 4 4 3-3 3 4"/><circle cx="8" cy="8" r="1"/>',
    Other:'<path d="M6 7h12l3 11-3 2-4-4h-4l-4 4-3-2L6 7Z"/><path d="M7 11h6M10 8v6"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="15.5" cy="13" r="1"/>',
    Workshop:'<path d="M15 4a5 5 0 0 0-6 6L3 16l5 5 6-6a5 5 0 0 0 6-6l-4 3-4-4 3-4Z"/>',
    Controls:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
    UI:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    Updates:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
    'Diagnostics / Info':'<path d="M3 12h4l3-6 4 12 3-6h4"/>',
    'KS Client Settings':'<circle cx="12" cy="12" r="3.3"/><path d="m10 2-.6 2.1-2 1-2.1-.7-2 3.5 1.5 1.5v2.3L3.4 13l2 3.5 2.1-.7 2 1L10 19h4l.6-2.2 2-1 2.1.7 2-3.5-1.5-1.5V9.3L20.6 8l-2-3.5-2.1.7-2-1L14 2Z"/>'
  });
  const groupIcon=key=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+navIcons[key]+'</svg>';
  const groups = [
    {key:'Quick Settings', items:['Quick Settings','Favorites']},
    {key:'Display', items:['Display','Eye Comfort']},
    {key:'Graphics', items:['Performance','Browser Graphics']},
    {key:'UI', items:['Crosshair','Appearance','Interface','Resources','CSS Editor']},
    {key:'Controls', items:['Controls']},
    {key:'Effects', items:Object.keys(effectFields)},
    {key:'Workshop', items:[...(window.__KS_CREATE_STUDIO__?['Creative Studio','Weapon Studio']:['Weapon Studio']),'Resource Swapper','Plugins','Inventory & Market','KS Analytics']},
    {key:'KS Client Settings', items:['General','Sharing']},
    {key:'Updates', items:['Updates','Version History']},
    {key:'Diagnostics / Info', items:['Frame Stability','Browser GPU Info','Diagnostics']},
    {key:'Other', items:['Lobby','Friends & Profiles','Other']}
  ];
  const sectionLabels={'General':'Settings','Browser Graphics':'Browser Settings','Appearance':'Appearance & Themes'};
  const workshopTabs=new Set(['Weapon Studio','Resource Swapper','Plugins','Friends & Profiles','Inventory & Market','KS Analytics']);
  const tabs = groups.flatMap(group=>group.items);
  const currentGroup = () => groups.find(group=>group.items.includes(selectedTab)) || groups[0];
  // Complete English/Hungarian KS Client interface translation. Internal
  // preference values and game data are deliberately not translated.
  const languageNames = {
    en:'English',hu:'Magyar',de:'Deutsch',fr:'Français',es:'Español',
    pt:'Português',it:'Italiano',ru:'Русский',zh:'简体中文',ja:'日本語',
    hi:'हिन्दी',bn:'বাংলা',id:'Bahasa Indonesia',ko:'한국어',tr:'Türkçe'
  };
  let graphicsAdapters=[];
  let browserPrefs = { gpu:'enabled', adapter:'default', angle:'default', devTools:false, contextMenu:false, uncapFps:false, fullscreenOnStartup:true };
  let browserActive = { ...browserPrefs };
  let browserPrefsLoaded = false;
  let browserPendingRestart = false;
  let updateStatus={state:'idle',message:'Updates have not been checked yet.',current:CLIENT_LABEL,channel:'stable'};
  let updateRequestId=0;
  let lastUpdateNotice='';
  let updateNoticeTimer=null;
  function announceAvailableUpdate(release) {
    if(!release || release===lastUpdateNotice)return;
    lastUpdateNotice=release;
    let note=shadow.querySelector('#ks-update-notice');
    if(!note){note=document.createElement('div');note.id='ks-update-notice';note.setAttribute('role','status');
      note.style.cssText='position:fixed;bottom:20px;left:18px;max-width:330px;padding:11px 14px;border:1px solid rgba(255,157,24,.65);border-radius:10px;background:rgba(14,13,13,.94);color:#f5eadd;font:600 12px Segoe UI,Arial,sans-serif;box-shadow:0 8px 25px rgba(0,0,0,.35);z-index:2147483647;pointer-events:none;';shadow.appendChild(note);}
    note.textContent=formatText('KS Client {0} available · F1 → Updates',release);note.hidden=false;
    if(updateNoticeTimer)clearTimeout(updateNoticeTimer);
    updateNoticeTimer=setTimeout(()=>{if(note)note.hidden=true;},13000);
  }
  function updateStateText(){
    if(updateStatus.state==='available')return formatText('New release available: {0}',String(updateStatus.version||''));
    if(updateStatus.state==='current')return 'You are up to date.';
    if(updateStatus.state==='checking')return 'Checking GitHub Releases…';
    return String(updateStatus.message||'Not checked');
  }
  let browserStatus = 'Waiting for native Electron settings…';
  let fpsNativeInfo=null;
  function fpsDiagnosticText(){
    if(!fpsNativeInfo)return L('Native startup flags: waiting for engine response');
    const x=fpsNativeInfo;
    return String(x.engine||'Unknown')+
      ' · '+L('Chromium uncap switches:')+' '+L(x.frameRateLimitSwitch?'REQUESTED':'OFF')+
      ' · '+L('Applied at launch:')+' '+L(x.activeAtStartup?'ON':'OFF')+
      ' · '+L('Saved setting:')+' '+L(x.requested?'ON':'OFF');
  }
  let browserWebGL = { webgl:'Not tested', webgl2:'Not tested', renderer:'Not checked', compositing:'Not accessible from WebGL' };
  const browserGroups = new Set(['Browser Graphics','Browser GPU Info','Display','Quick Settings','Performance']);
  function browserSelect(label, description, key, options) {
    return `<div class="ks-row"><div><div class="ks-label">${label}</div><div class="ks-desc">${description}</div></div><select class="ks-input" data-browser="${key}" ${!browserPrefsLoaded?'disabled':''}>${options.map(o=>`<option value="${esc(o.value)}" ${o.disabled?'disabled':''} ${browserPrefs[key]===o.value?'selected':''}>${esc(o.label)}</option>`).join('')}</select></div>`;
  }
  const gpuHeading='GPU hardware acceleration';
  const gpuControls=[
    {key:'adapter',label:'Graphics card',
      description:'Automatic keeps your current GPU preference. Restart KS Client after switching.',
      options:adapterOptions},
    {key:'gpu',label:gpuHeading,
      description:'Disable GPU acceleration only to troubleshoot rendering defects; Kirka.io 3D can become slow or stop working.',
      options:t=>[{value:'enabled',label:t('Enabled (recommended)')},{value:'disabled',label:t('Disabled (compatibility test)')}]}
  ];
  function adapterOptions(t){
    const choices=[{value:'default',label:t('Automatic – Recommended')}];
    const current=graphicsAdapters.find(d=>d.id===browserPrefs.adapter);
    for(const device of graphicsAdapters){
      const kind=device.kind==='integrated'?'Integrated':device.kind==='dedicated'?'Dedicated':'';
      const index=graphicsAdapters.filter(d=>d.name===device.name).length>1 ? ' #'+(graphicsAdapters.indexOf(device)+1) : '';
      choices.push({value:device.id,label:device.name+index+(kind?' · '+t(kind):'')});
    }
    if(!current && browserPrefs.adapter!=='default')choices.push({value:browserPrefs.adapter,label:t('Unavailable')+' · '+t('Automatic'),disabled:true});
    return choices;
  }
  function gpuSettings(){
    const software=browserPrefs.gpu==='disabled'||browserPrefs.angle==='software';
    return gpuControls.filter(({key})=>!previewOS||key!=='adapter').map(({key,label,description,options})=>{
      const row=browserSelect(label,description,key,options(L));
      if(key!=='adapter')return row;
      const hint=software?'<p class="ks-hint">'+esc(L('Hardware acceleration required.'))+'</p>':'';
      return '<div id="ks-adapter-row">'+row+hint+'</div>';
    }).join('');
  }
  function browserCheckbox(label, description, key) {
    return `<div class="ks-row"><div><div class="ks-label">${label}</div><div class="ks-desc">${description}</div></div><input type="checkbox" data-browser="${key}" ${browserPrefs[key]?'checked':''} ${!browserPrefsLoaded?'disabled':''} aria-label="${label}"></div>`;
  }
  function browserStatusBox() {
    return `<div class="ks-status" id="ks-browser-status">${esc(L(browserStatus))}</div>`;
  }
  function browserResetButton(section) {
    return `<div class="ks-section-reset"><span>${L('Restore only these browser settings to defaults.')}</span><button class="ks-btn danger" data-action="browser-reset" data-browser-section="${esc(section)}">${L('Reset browser settings')}</button></div>`;
  }
  const hu = {
    'Quick Settings':'Gyorsbeállítások',
    'Uses the bundled image in Kirka Mods → Map → Custom Texture. Changing this reloads the game page.':'A mellékelt képet használja a Kirka Mods → Map → Custom Texture beállításnál. Módosításkor a játék újratöltődik.',
    'Finish setup':'Kezdő beállítások','Back':'Vissza','Later':'Később',
    'Settings saved':'A beállítások mentve',
    'Restart to activate all settings.':'Az összes beállítás érvényesítéséhez indítsd újra a klienst.',
    'Menus and background':'Menük és háttér','Match':'Meccs',
    'Custom FPS':'Egyéni FPS','Display language':'Megjelenítési nyelv',
    "Effects previews render the same materials used in matches for bullets, bullet trails and bullet holes. The previews respond to the selected style and its settings.":"Az effektek előnézete ugyanazokat az anyagokat rajzolja, mint a meccsben a lövedékek, a lövedéknyomvonalak és a becsapódásnyomok. Az előnézet követi a kiválasztott stílust és a beállításokat.",
    "Kirka Stats card buttons hide while native inventory and market dialogs are open, including Inspect, Sell and Add Market.":"A Kirka Stats kártyagombjai eltűnnek, amíg a leltár vagy a piac felugró ablaka nyitva van, például a Megtekintés, az Eladás vagy a Piacra helyezés ablakában.",
    "Play, Hub and Continue use the theme's accent gradient with white labels and a smooth finish.":"A Play, Hub és Continue gombok a téma színátmenetét használják. A felirat fehér, az árnyalás egyenletes.",
    "Display and Graphics settings arrange their sections in two columns on wide screens.":"A Kijelző és Grafika beállításai széles képernyőn két oszlopba rendeződnek.",
    "WebGL unavailable":"A WebGL nem érhető el",
    'Match effects':'Meccseffektek','Kill animation':'Ölési animáció','Kill animation color':'Ölési animáció színe',
    'Hitmarker shape':'Találatjelző alakja','Hitmarker color':'Találatjelző színe','Marker size':'Jelző mérete',
    'Line width':'Vonalvastagság','Center gap':'Középső hézag','Bullet and trail':'Lövedék és nyomvonal',
    'Projectile color':'Lövedék színe','Trail color':'Nyomvonal színe','Damage numbers':'Sebzésszámok',
    'Damage font':'Sebzésszám betűtípusa','Damage color':'Sebzésszám színe','Digit texture size':'Számjegy mérete',
    'Enable the hitmarker in Kirka settings.':'Kapcsold be a találatjelzőt a Kirka beállításaiban.',
    'Enable Render Bullets in Kirka. Reload after changing bullet or damage styles.':'Kapcsold be a Kirkában a lövedékrajzolást. A lövedék vagy a sebzésszám módosítása után töltsd újra a játékot.',
    'Enable Damage Numbers in Kirka. Reload after changing the digits.':'Kapcsold be a sebzésszámokat a Kirkában. A számjegyek módosítása után töltsd újra a játékot.',
    "KS Engine coming soon":"Hamarosan érkezik a KS saját motorja",
  "Live preview":"Élő előnézet",
  "Crosshair shape":"Célkereszt formája",
  "Choose a shape with a preview":"Válassz célkeresztformát az előnézet alapján",
  "Halo and dot":"Gyűrű ponttal",
  "Ring and cross":"Gyűrű kereszttel",
  "Split diamond":"Nyitott rombusz",
  "Square brackets":"Szögletes zárójelek",
  "Four arcs":"Négy ív",
  "Double chevron":"Dupla ék",
  "Three spokes":"Három szár",
  "Cross (4 arms)":"Kereszt (4 szár)",
  "Plus (connected)":"Plusz (összefüggő)",
  "X (diagonal)":"X (átlós)",
  "T-shaped":"T alakú",
  "Chevron (4 corners)":"Négy saroknyíl",
  "Square":"Négyzet",
  "Diamond":"Rombusz",
  "Triangle":"Háromszög",
  "Bullseye":"Körös célkereszt",
  "Four dots":"Négy pont",
  "Single dot":"Egyetlen pont",
  "Crosshair color":"Célkereszt színe",
  "Center shape":"Középpont formája",
  "Choose the center point shape":"Válaszd ki a középpont alakját",
  "Center dot color":"Középpont színe",
  "Center dot size":"Középpont mérete",
  "Center dot outline":"Középpont körvonala",
  "Separate dark/light outline for the center":"Különálló sötét vagy világos körvonal a középpontnak",
  "Center outline color":"Középpont körvonalának színe",
  "Center outline thickness":"Középpont körvonalvastagsága",
  "Outline & shadow":"Körvonal és árnyék",
  "Crosshair outline":"Célkereszt körvonala",
  "Add a separate outline color around the main shape":"Külön színű körvonal a fő alakzat köré",
  "Outline color":"Körvonal színe",
  "Outline thickness":"Körvonal vastagsága",
  "Drop shadow":"Vetett árnyék",
  "Add a soft shadow to improve visibility":"Lágy árnyék a jobb láthatóságért",
  "Shadow color":"Árnyék színe",
  "Shadow blur":"Árnyék elmosása",
  "Shadow X offset":"Árnyék vízszintes eltolása",
  "Shadow Y offset":"Árnyék függőleges eltolása",
  "Independent color, size and shape.":"Külön állítható szín, méret és forma.",
  "Create a fully customized visual overlay. No aim assistance or gameplay automation.":"Teljesen személyre szabható célkereszt. Nem biztosít célzássegítést vagy játékautomatizálást.",
  "Restore the original reticle by switching this off.":"Kapcsold ki a Kirka.io saját célkeresztjét, hogy ne legyen két jelölés.",
  "Saved profiles":"Elmentett profilok",
  "Save, load or delete up to 12 complete presets, including outlines and shadows.":"Legfeljebb 12 teljes profilt menthetsz, betölthetsz vagy törölhetsz, körvonallal és árnyékkal együtt.",
  "Preview uses the same vector drawing as the in-game overlay. Center dot and outlines are independent.":"Az előnézet ugyanazt a vektoros rajzolást használja, mint a játék feletti jelölés. A középpont és a körvonal külön beállítható.",
  "Beta 1.0.0":"Beta 1.0.0",
    "Gameplay":"Játékmenet","Personalization":"Testreszabás","Client":"Kliens",
    "Graphics":"Grafika","Controls":"Vezérlés","Advanced":"Haladó","Workshop":"Műhely","Interface":"Felület",
    "Customize accent, surface, text and typography for the client interface.":"A kliens kiemelőszíneinek, hátterének, szövegének és betűtípusának testreszabása.",
    "Color palette":"Színpaletta","Accent color of active elements":"Az aktív elemek kiemelőszíne",
    "Ready-made color palettes":"Előre összeállított színpaletták",
    "Complete ready-made color palettes and optional visual-only effects. Your gameplay settings never change.":"Teljes színpaletták és különleges megjelenési effektek. A játékbeállítások nem változnak.",
    "Apply a complete palette or keep custom colors":"Teljes színpaletta kiválasztása vagy egyéni színek megőrzése",
    "Custom colors":"Egyéni színek","Extra visual effects":"Extra megjelenési effektek",
    "Surface style":"Felület stílusa","Flat, frosted glass or subtle neon frame":"Sima, üveghatású vagy neonos megjelenés",
    "Solid / Classic":"Egyszerű / klasszikus","Frosted Glass":"Matt üveghatás",
    "Neon Edge":"Neonkeret","Background texture":"Háttérminta",
    "Pattern inside KS Settings only":"Csak a KS Beállításokon belüli minta",
    "Classic themes":"Klasszikus témák","Minimal themes":"Letisztult témák","Soft themes":"Visszafogott témák",
    "Neon themes":"Neon témák","Bold themes":"Karakteres témák","Diagonal Stripes":"Átlós csíkok",
    "Tapered cross":"Hegyes kereszt","Ring with ticks":"Gyűrű jelölővonásokkal","Four corners":"Négy sarok",
    "Dotted ring and cross":"Pontozott gyűrű kereszttel","Segmented halo":"Szakaszos gyűrű",
    "Concentric segments":"Koncentrikus ívek","Framed cross":"Keretbe foglalt kereszt","Dotted cross":"Pontozott kereszt",
    "Circle with long arms":"Kör hosszú karokkal","Inward arrows":"Befelé mutató nyilak","Graduated cross":"Beosztásos kereszt",
    "Segmented ring with plus":"Szakaszos gyűrű pluszjellel","Cross with side ticks":"Kereszt oldaljelölésekkel",
    "Box and cross":"Négyzet és kereszt","Corner brackets and plus":"Sarkok és pluszjel","Tactical double ring":"Taktikai dupla gyűrű",
    "None":"Nincs","Fine Grid":"Finom rács","Soft Dots":"Finom pontminta",
    "Spacing density":"Menü elrendezésének sűrűsége",
    "Only adjusts menu row spacing":"Csak a menü sorainak távolságát módosítja",
    "Compact":"Kompakt","Comfortable":"Kényelmes","Spacious":"Tágas",
    "Accent glow":"Kiemelés ragyogása","Corner rounding":"Sarkok lekerekítése",
    "Visual-only effects: no changes to game rendering, mouse control, hit detection, network or performance presets.":"Csak a kinézetet módosítja: az egérkezelés, a játék, a hálózat és a teljesítményprofilok változatlanok.",
    "Background color":"Háttérszín","Panel color":"Panelek színe","Text color":"Szöveg színe","Muted text color":"Másodlagos szöveg színe",
    "Typography & motion":"Betűk és animációk","Colors update instantly. Settings are saved automatically on this device.":"A színek azonnal változnak. A beállításokat a kliens helyben automatikusan menti.",
  "General": "Általános",
  "Sharing": "Megosztás",
  "Display": "Kijelző",
  "Performance": "Teljesítmény",
  "Diagnostics": "Diagnosztika",
  "Crosshair": "Célkereszt",
  "Appearance": "Megjelenés",
  "Resources": "Erőforrások",
  "CSS Editor": "CSS-szerkesztő",
  "Interface": "Felület",
  "Settings": "Beállítások",
  "Updates": "Frissítések",
  "Software Updates": "Szoftverfrissítések",
  "Check for updates": "Frissítések keresése",
  "Install update & restart": "Frissítés telepítése és újraindítás",
  "Automatically check for updates": "Frissítések automatikus keresése",
  "Download updates automatically": "Frissítések automatikus letöltése",
  "Update channel": "Frissítési csatorna",
  "Stable only": "Csak stabil kiadások",
  "Alpha / Beta": "Alfa / béta",
  "Current version": "Jelenlegi verzió",
  "Update status": "Frissítés állapota",
  "Quality presets keep your game resolution. Native uses Kirka’s own filtering. Medium, High and Ultra add up to 2×, 4× and 8× texture filtering. Reload the game to apply WebGL changes.": "A minőségi profilok megtartják a játék felbontását. A Native a Kirka saját szűrését használja. A Medium, a High és az Ultra legfeljebb 2×-es, 4×-es és 8×-os textúraszűrést ad. A WebGL-módosításokhoz töltsd újra a játékot.",
  "Ultra Low suspends custom game styles, extra HUDs, cosmetics and background integrations. Choose another quality preset to restore those features.": "Az Ultra Low szünetelteti az egyedi játékfelületet, az extra HUD-elemeket, a kozmetikai módosításokat és a háttérintegrációkat. Másik profil választásával visszakapcsolhatod őket.",
  "Open KS Client settings": "KS Client beállításainak megnyitása",
  "KS Client Settings": "KS Client beállítások",
  "Custom Kirka.io Client · Beta 1.0.7": "Egyedi Kirka.io-kliens · Beta 1.0.7",
  "F1 Settings · F10 Hide Client HUD · F11 Fullscreen": "F1 Beállítások · F10 Kliens-HUD elrejtése · F11 Teljes képernyő",
  "Unofficial client inspired by your KirkaStats / clan tracker theme · Beta 1.0.7": "Nem hivatalos kliens a KirkaStats / klánkövető stílusában · Beta 1.0.7",
  "Close Settings": "Beállítások bezárása",
  "● ACTIVE": "● AKTÍV",
  "Client Overview": "A kliens áttekintése",
  "KS Client is a separate Windows app with an embedded Chromium Electron engine.": "A KS Client önálló Windows-alkalmazás, beépített Chromium Electron motorral.",
  "Active browser engine": "Aktív böngészőmotor",
  "Experimental engine, not available in this release": "Kísérleti motor, ebben a kiadásban még nem használható",
  "Borderless fullscreen": "Keret nélküli teljes képernyő",
  "Toggle fullscreen · F11": "Teljes képernyő be/ki · F11",
  "Reset client settings": "Kliensbeállítások visszaállítása",
  "Reset all settings": "Összes beállítás visszaállítása",
  "This build uses the visible label Beta 1.0.5. Game files and player data still come from Kirka.io.": "Ez a kiadás az Beta 1.0.5 verziójelzést használja. A játékfájlok és a játékosadatok továbbra is a Kirka.io-ról érkeznek.",
  "Settings Backup & Language": "Beállításmentés és nyelv",
  "Save and share your own KS Client preferences. JSON only; never import settings from an unknown person.": "Mentsd el és oszd meg a KS Client beállításait. Csak JSON-fájl használható; ismeretlen személy mentését ne importáld.",
  "Language": "Nyelv",
  "Choose the complete English or Hungarian KS Client interface.": "Válassz a teljes angol vagy magyar KS Client felület közül.",
  "English": "Angol",
  "Settings import/export": "Beállítások importálása és exportálása",
  "Export a JSON backup, including crosshair presets and visual settings. Uploaded binary assets are excluded.": "JSON-mentés készítése a célkeresztprofilokról és a megjelenési beállításokról. A feltöltött fájlok nem kerülnek bele.",
  "Export settings": "Beállítások exportálása",
  "Import settings": "Beállítások importálása",
  "Settings stay on your device until you export them.": "A beállítások a gépeden maradnak, amíg nem exportálod őket.",
  "Export leaves out the update-feed URL and local image/audio/font files. Imported CSS stays disabled until you review and enable it.": "A mentés nem tartalmazza a frissítési URL-t, sem a helyi kép-, hang- vagy betűkészletfájlokat. Az importált CSS ellenőrzésig kikapcsolva marad.",
  "Settings JSON exported. No account token or local image/audio/font was included.": "A beállítások JSON-mentése elkészült. Fióktoken és helyi kép-, hang- vagy betűkészletfájl nem került bele.",
  "Display & Resolution": "Kijelző és felbontás",
  "Separate presets for the KS Client menu area and the Kirka.io game rendering density.": "Külön felbontásbeállítások a KS Client ablakához és a Kirka.io megjelenítési részletességéhez.",
  "Menu resolution preset": "Menüfelbontás",
  "Controls the client window preset used for the KS menu and browsing pages.": "A kliensablak célméretét állítja be a menühöz és a weboldalakhoz.",
  "Game resolution preset": "Játékfelbontás",
  "Controls the Electron rasterization target for Kirka.io rendering.": "A Kirka.io Electron-megjelenítésének célfelbontását állítja be.",
  "Native / automatic": "Natív / automatikus",
  "Settings menu scale": "Beállításmenü méretezése",
  "Show FPS counter": "FPS-számláló megjelenítése",
  "Approximate browser animation-frame rate (not direct GPU FPS)": "A böngésző animációs képkockáinak becsült száma (nem közvetlen GPU-FPS).",
  "FPS position": "FPS-számláló helye",
  "Top left": "Bal felső sarok",
  "Top right": "Jobb felső sarok",
  "Bottom right": "Jobb alsó sarok",
  "Performance Settings": "Teljesítménybeállítások",
  "Best-effort game animation pacing, measured frametimes, and client-side performance profiles.": "Kísérleti képkocka-időzítés, mért képkockaidők és kliensoldali teljesítményprofilok.",
  "FPS Limiter": "FPS-korlátozó",
  "Attempts to pace game requestAnimationFrame callbacks. The game engine, WebGL and monitor may ignore the target.": "Megpróbálja szabályozni a játék requestAnimationFrame-hívásait. A játékmotor, a WebGL vagy a monitor figyelmen kívül hagyhatja a célt.",
  "Unlimited / Native": "Korlátlan / natív",
  "Performance Preset": "Teljesítményprofil",
  "Low targets 1080p / 60 FPS; Balanced uses native resolution; High Performance reduces client effects.": "Az Alacsony profil 1080p/60 FPS-t céloz, a Kiegyensúlyozott natív felbontást használ, a Nagy teljesítmény csökkenti a kliens effektjeit.",
  "Low": "Alacsony",
  "Balanced": "Kiegyensúlyozott",
  "High Performance": "Nagy teljesítmény",
  "Prioritize match input and network": "Meccs közbeni bemenet és hálózat előnyben",
  "Reduce input delays and postpone automatic update downloads while playing.": "Csökkenti a kliensoldali bemeneti késést, és a meccs végéig elhalasztja az automatikus frissítésletöltést.",
  "Low Latency Mode": "Alacsony késleltetésű mód",
  "Removes client blur and animation effects; cannot guarantee lower game input or network latency.": "Kikapcsolja a kliens elmosási és animációs effektjeit; nem garantál alacsonyabb bemeneti vagy hálózati késleltetést.",
  "UI Animations": "Felületi animációk",
  "Allow animations and blur in the KS Client interface.": "Animációk és elmosási effektusok engedélyezése a KS Clientben.",
  "Real-time FPS & Frametime graphs": "Valós idejű FPS- és képkockaidő-grafikonok",
  "Show live sampled browser/game callback timing graphs while this tab is open.": "Élő, mintavételezett böngészős/játékos időzítési grafikonok megjelenítése, amíg ez a fül nyitva van.",
  "Measured callback rate": "Mért animációs hívási gyakoriság",
  "Browser animation ticks (not game GPU FPS)": "Böngésző-animációs ütem (nem a játék GPU-FPS-e)",
  "Estimated game rAF callback rate (not presented GPU frames)": "Becsült játékon belüli animációs hívási gyakoriság (nem GPU-képkockaszám)",
  "Most recent callback interval": "Legutóbbi hívások közötti idő",
  "FPS history (last ~60 samples)": "FPS-előzmények (utolsó ~60 mérés)",
  "Frametime history (milliseconds)": "Képkockaidő-előzmények (ezredmásodperc)",
  "The FPS limit is a best-effort JavaScript frame pacing mechanism, not a driver-level cap. Graphs display animation callback timings, not confirmed GPU presentation times. For stable gameplay try 120 or 144 FPS.": "Az FPS-korlát kísérleti JavaScript-időzítés, nem illesztőprogram-szintű korlátozás. A grafikonok animációs hívási időket mutatnak, nem igazolt GPU-megjelenítési adatokat. Stabil játékhoz próbáld a 120 vagy 144 FPS-t.",
  "Advanced Diagnostics": "Részletes diagnosztika",
  "Live measurements of KS Client and its Chromium/Electron child processes. Refreshes every two seconds.": "A KS Client és a Chromium/Electron alfolyamatainak élő mérései. Két másodpercenként frissülnek.",
  "Browser CPU": "Böngésző CPU-használata",
  "Browser RAM": "Böngésző memóriahasználata",
  "Browser Processes": "Böngészőfolyamatok",
  "Client CPU": "Kliens CPU-használata",
  "Client RAM": "Kliens memóriahasználata",
  "Renderer": "Megjelenítő",
  "Not checked": "Még nincs ellenőrizve",
  "Hardware Acceleration Check": "Hardveres gyorsítás ellenőrzése",
  "Inspect WebGL context and software-renderer indicators. Electron uses GPU acceleration by default.": "A WebGL-környezet és a szoftveres megjelenítés jeleinek vizsgálata. A Electron alapból GPU-gyorsítást használ.",
  "Check GPU": "GPU ellenőrzése",
  "WebGL renderer": "WebGL-megjelenítő",
  "Press Check GPU to test WebGL": "Kattints a GPU ellenőrzése gombra a WebGL teszteléséhez",
  "Local Crash Reporter": "Helyi hibajelentések",
  "Logs app errors and identifies previously unclean shutdowns. Reports remain on your PC.": "Naplózza a programhibákat, és jelzi a korábbi szabálytalan leállásokat. A jelentések a gépeden maradnak.",
  "Open log folder": "Naplómappa megnyitása",
  "Checking local logs...": "Helyi naplók ellenőrzése…",
  "A visible WebGL renderer is not conclusive proof of full GPU acceleration. Fatal native crashes may not yield a full dump. Diagnostics are not uploaded.": "A WebGL-megjelenítő neve önmagában nem bizonyítja a teljes GPU-gyorsítást. Súlyos natív összeomlásnál nem mindig keletkezik teljes hibadump. A diagnosztikai adatok nem kerülnek feltöltésre.",
  "Custom Crosshair": "Egyedi célkereszt",
  "A visual center overlay. No aim assistance or game automation.": "Képernyőközépre rajzolt célkereszt. Nem nyújt célzási segítséget és nem automatizálja a játékot.",
  "Enable custom crosshair": "Egyedi célkereszt engedélyezése",
  "Turn off the in-game crosshair first if you see two.": "Ha két célkeresztet látsz, először kapcsold ki a játék saját célkeresztjét.",
  "Shape": "Forma",
  "Cross": "Kereszt",
  "Dot": "Pont",
  "Circle": "Kör",
  "Color": "Szín",
  "Size": "Méret",
  "Gap": "Rés",
  "Thickness": "Vastagság",
  "Opacity": "Átlátszatlanság",
  "Center dot": "Középpont",
  "Add a small dot in the middle": "Kis pont megjelenítése középen",
  "Crosshair drawing aligns to the center of the embedded page. Hide the original crosshair to avoid doubling.": "A célkereszt a beágyazott oldal közepére igazodik. A kettőződés elkerüléséhez rejtsd el az eredeti célkeresztet.",
  "Crosshair Presets": "Célkeresztprofilok",
  "Save, load and delete up to 12 custom presets.": "Legfeljebb 12 egyedi profil mentése, betöltése és törlése.",
  "Select a saved preset": "Válassz egy mentett profilt",
  "Save": "Mentés",
  "Load": "Betöltés",
  "Delete": "Törlés",
  "New preset name": "Új profil neve",
  "Appearance & Themes": "Megjelenés és témák",
  "Personalize the KS Client menu and, optionally, HTML elements of the game interface.": "Szabd testre a KS Client menüjét, valamint igény szerint a játék HTML-elemeit.",
  "Client theme": "Kliens témája",
  "Accent color used on KS menus and controls": "A KS menüiben és kezelőelemein használt kiemelőszín",
  "Amber / Gold": "Borostyán / arany",
  "Ember": "Parázs",
  "Ice Blue": "Jégkék",
  "Forest Green": "Erdőzöld",
  "Violet": "Lila",
  "Custom": "Egyéni",
  "Custom accent color": "Egyedi kiemelőszín",
  "Font family": "Betűtípus",
  "Fonts already available on this system": "A rendszeren elérhető betűtípusok",
  "Uploaded font (Resources)": "Feltöltött betűkészlet (Erőforrások)",
  "Client font size": "Kliens betűmérete",
  "Menu animations": "Menüanimációk",
  "Enable client transitions and blur effects.": "Kliensátmenetek és elmosási effektusok engedélyezése.",
  "The KS Client theme applies instantly. Game menu styling is limited to accessible HTML controls; Kirka.io may render some interface parts on canvas.": "A KS Client témája azonnal érvényesül. A játék menüstílusa csak az elérhető HTML-elemekre hat; a Kirka.io egyes részeket vászonra rajzolhat.",
  "Resource Swapper": "Erőforráscsere",
  "Load local UI image, background, sound or font. Files stay on your device.": "Helyi felületkép, háttér, hang vagy betűtípus betöltése. A fájlok a gépeden maradnak.",
  "Menu Background": "Menü háttérképe",
  "Image applied behind KS Client settings; optional game selector in CSS Editor.": "A KS Client beállításmenüje mögött látható kép; a játékhoz tartozó célzót a CSS-szerkesztőben találod.",
  "No local file selected": "Nincs kiválasztott helyi fájl",
  "Browse": "Tallózás",
  "Remove": "Eltávolítás",
  "Use custom settings background": "Egyéni beállításmenü-háttér használata",
  "Shows your uploaded background behind the dark menu overlay.": "A feltöltött háttérkép megjelenítése a sötét menü mögött.",
  "UI Image / Logo": "Felületkép / logó",
  "Replaces the KS Client header logo; optional game selector in CSS Editor.": "Lecseréli a KS Client fejlécének logóját; a játékhoz tartozó célzót a CSS-szerkesztőben találod.",
  "Menu Sound": "Menühang",
  "A short local sound played when opening Settings, if enabled.": "Rövid, helyi hang lejátszása a beállítások megnyitásakor, ha engedélyezett.",
  "Play custom menu sound": "Egyéni menühang lejátszása",
  "Requires a selected sound; browser playback policy applies.": "Kiválasztott hangfájl szükséges; a böngésző lejátszási szabályai érvényesek.",
  "Custom Font": "Egyedi betűkészlet",
  "Upload a .woff or .woff2 font for use in Appearance.": "Tölts fel .woff vagy .woff2 betűkészletet a Megjelenés fülhöz.",
  "Some local resources could not be loaded.": "Néhány helyi erőforrást nem sikerült betölteni.",
  "Assets are stored locally in this browser profile.": "Az erőforrásokat a böngészőprofil helyben tárolja.",
  "Local resource removed.": "A helyi erőforrás eltávolítva.",
  "Resource swapping here affects KS Client UI and optionally selected game HTML elements via CSS. It does not intercept Kirka.io network assets, replace 3D textures, or alter game data. Upload rights-cleared assets only.": "Az erőforráscsere a KS Client felületére és a CSS-sel kiválasztott játékbeli HTML-elemekre hat. Nem cseréli a Kirka.io hálózati fájljait, 3D textúráit vagy játékadatait. Csak jogtisztán használható fájlokat tölts fel.",
  "Client HUD & Style": "Kliens-HUD és stílus",
  "Choose which KS Client widgets appear over the game.": "Válaszd ki, hogy a KS Client mely elemei jelenjenek meg a játék fölött.",
  "Client HUD enabled": "Kliens-HUD engedélyezése",
  "Master switch for FPS counter, badge, crosshair and quick settings button": "Főkapcsoló az FPS-számlálóhoz, jelvényhez, célkereszthez és gyorsbeállításokhoz",
  "Show KS Client badge": "KS Client jelvény megjelenítése",
  "Small KS Client label in the lower-left corner": "Kis KS Client jelvény a bal alsó sarokban",
  "Reduce client animations": "Kliensanimációk csökkentése",
  "Disable blur and decorative transitions in the KS interface": "Elmosás és díszítő átmenetek kikapcsolása a KS felületén",
  "Minimal HUD": "Minimális HUD",
  "Hide nonessential KS overlays while keeping Settings accessible.": "A nem szükséges KS-elemek elrejtése, a Beállítások megtartásával.",
  "Quick hide / show": "Gyors elrejtés / megjelenítés",
  "Toggle client HUD · F10": "Kliens-HUD be/ki · F10",
  "The KS menu theme now follows your black / orange KirkaStats and clan tracker style, including the darker panel cards and outlined action buttons.": "A KS Client menüje a fekete–narancs KirkaStats és klánkövető stílust használja, sötétebb panelekkel és körvonalas gombokkal.",
  "Custom CSS Editor": "Egyedi CSS-szerkesztő",
  "Personalize HTML-based Kirka.io menus with your own stylesheet.": "Szabd testre a Kirka.io HTML-alapú menüit saját CSS-stíluslappal.",
  "Game HTML styling options": "A játék HTML-felületének beállításai",
  "Apply theme to game HTML menus": "Téma alkalmazása a játék HTML-menüire",
  "Best effort CSS styling of HTML buttons only; does not recolor WebGL-rendered menus.": "Csak a HTML-gombok megjelenésének kísérleti módosítása; a WebGL-menük színét nem változtatja meg.",
  "Apply font to game HTML menus": "Betűtípus alkalmazása a játék HTML-menüire",
  "Optional HTML-only font override; not WebGL textures.": "Opcionális betűtípus-felülírás csak HTML-hez, nem WebGL-textúrákhoz.",
  "Game menu CSS selector (advanced)": "Játékmenü CSS-szelektora (haladó)",
  "UI image target selector (advanced)": "Felületkép célpontjának szelektora (haladó)",
  "Optional game HTML elements to hide (CSS selector)": "Elrejthető játékbeli HTML-elemek (CSS-szelektor)",
  "Custom stylesheet editor": "Egyedi stíluslap szerkesztése",
  "Enable custom CSS": "Egyedi CSS engedélyezése",
  "Applies only on pages using the KS Client overlay.": "Csak a KS Client felülettel megnyitott oldalakra vonatkozik.",
  "Custom stylesheet (256 KiB file limit)": "Egyedi stíluslap (legfeljebb 256 KiB-os fájl)",
  "Apply CSS": "CSS alkalmazása",
  "Clear CSS": "CSS törlése",
  "Styles can change or break page layouts. Use Clear CSS to undo custom changes. Script execution is not supported by this editor.": "A CSS megváltoztathatja vagy elronthatja az oldalak elrendezését. A CSS törlése gombbal visszavonhatod a módosításokat. Ez a szerkesztő nem futtat JavaScriptet.",
  "Optional HTML element selector e.g. .menu-background": "Opcionális HTML-szelektor, pl. .menu-background",
  "Optional HTML element selector": "Opcionális HTML-szelektor",
  "e.g. .optional-panel": "pl. .optional-panel",
  "Reset all KS Client settings?": "Visszaállítod a KS Client összes beállítását?",
  "Import this settings backup? Personal CSS will remain disabled for safety. Local assets will not be changed.": "Importálod ezt a beállításmentést? A saját CSS biztonsági okból kikapcsolva marad. A helyi fájlok nem változnak.",
  "Download the SHA-256-verified update into your Downloads folder?": "Letöltöd az SHA-256-tal ellenőrzött frissítést a Letöltések mappába?",
  "Install the verified update and restart KS Client? The old EXE will be backed up.": "Telepíted az ellenőrzött frissítést, majd újraindítod a KS Clientet? A régi EXE-ről biztonsági másolat készül.",
  "Maximum 12 crosshair presets. Remove one first.": "Legfeljebb 12 célkeresztprofil menthető. Előbb törölj egyet.",
  "Please choose a JSON backup smaller than 2.2 MB.": "Válassz egy 256 KB-nál kisebb JSON-mentést.",
  "Unsupported KS Client settings format.": "Nem támogatott KS Client beállításformátum.",
  "WebGL unavailable": "WebGL nem érhető el",
  "Unknown": "Ismeretlen",
  "No WebGL context could be created": "Nem sikerült WebGL-környezetet létrehozni",
  "Software renderer detected": "Szoftveres megjelenítő észlelve",
  "WebGL available (GPU unconfirmed)": "WebGL elérhető (GPU nem ellenőrzött)",
  "The renderer reports software rendering.": "A megjelenítő szoftveres feldolgozást jelez.",
  "WebGL works; check Edge DevTools for compositing and all GPU feature status.": "A WebGL működik; az Edge fejlesztői eszközeiben ellenőrizheted a GPU-funkciókat.",
  "Not available": "Nem érhető el",
  "Collecting data…": "Adatok gyűjtése…",
  "Frame interval": "Képkockák közötti idő",
  "Personalize the KS Client menu colors and fonts. Advanced game HTML styling is under CSS Editor.": "Szabd testre a KS Client menüjének színeit és betűtípusait. A haladó játékbeli HTML-stílusok a CSS-szerkesztőben találhatók.",
  "The KS Client theme applies instantly. Game HTML styling is available in the CSS Editor at the bottom of the menu.": "A KS Client témája azonnal érvényesül. A játék HTML-felületének testreszabását a menü alján található CSS-szerkesztőben éred el.",
  "What's new": "Mi újság",
  "Background color": "Háttérszín",
  "Panel color": "Panelszín",
  "Text color": "Szövegszín",
  "Muted text color": "Másodlagos szövegszín",
  "Layout style": "Elrendezési stílus",
  "Inspired by the clean double-column layout you requested.": "A kért letisztult, kéthasábos elrendezés ihlette.",
  "REFRESHED": "FRISSÍTVE",
  "Personalize the KS Client menu colors, panels and fonts. Advanced game HTML styling is under CSS Editor.": "Szabd testre a KS Client menüjének színeit, paneljeit és betűtípusait. A haladó játékbeli HTML-stílusok a CSS-szerkesztőben találhatók.",
  "Match monitor / automatic": "Monitorhoz igazítás / automatikus",
  "Auto-fit the current monitor work area, or select a fixed window size.": "Az aktuális monitor használható területéhez igazítja az ablakot, vagy fix méretet állít be.",
  "Automatic uses monitor DPI and engine native scaling; fixed modes set a raster target.": "Automatikusan a monitor DPI- és Electron-skálázását használja; a fix módok megjelenítési célméretet állítanak.",
  "Audio test": "Hang tesztelése",
  "Play the uploaded menu sound now to confirm Electron allows playback.": "A feltöltött menühang lejátszásával ellenőrizheted, hogy a Electron engedélyezi-e a hangot.",
  "Test sound": "Hang kipróbálása",
  "Local assets check": "Helyi erőforrások ellenőrzése",
  "Verify which uploaded resources are currently available in this profile.": "Ellenőrzi, hogy a profilban mely feltöltött erőforrások érhetők el.",
  "Verify assets": "Erőforrások ellenőrzése",
  "No menu sound uploaded. Choose an audio file first.": "Nincs feltöltött menühang. Először válassz ki egy hangfájlt.",
  "Menu sound playback started successfully.": "A menühang lejátszása sikeresen elindult.",
  "No local asset loaded. Add a file above.": "Nincs betöltött helyi erőforrás. Fent adj hozzá egy fájlt.",
  "Protect menus with Unlimited active": "Menük kímélő módja korlátlan FPS mellett",
  "Cap loaded game menus at 60 page callbacks/s when the native Chromium unlock is active.": "A felismert játékmenükben másodpercenként legfeljebb 60 animációs képkocka kérhető, amikor a Chromium FPS-feloldása aktív.",
  "Limit page animation callbacks to 30 per second while browsing Settings. This includes the Frame Stability tab.": "A Beállítások minden lapján legfeljebb 30 animációs képkocka kérhető másodpercenként.",
  "Paces browser requestAnimationFrame callbacks. This can limit games using the main-thread rAF loop, but is not a GPU driver cap.": "A böngésző requestAnimationFrame hívásait ütemezi. Ez korlátozhatja az ezen alapuló játékokat, de nem videokártya-szintű FPS-limit.",
  "Disables KS Client menu blur and animations. This reduces interface overhead only, not game network latency.": "Kikapcsolja a KS Client menüelmosását és animációit. Csak a felület terhelését csökkenti, a hálózati késleltetést nem.",
  "Limit lobby rendering":"Renderelés korlátozása az előszobában",
  "Cap page animation callbacks at 60 in the visible lobby.":"A látható előszobában legfeljebb 60 animációs hívás másodpercenként.",
  "Limit unfocused rendering":"Renderelés korlátozása inaktív ablakban",
  "Cap page animation callbacks at 30 when another window has focus.":"Ha másik ablak aktív, legfeljebb 30 animációs hívás másodpercenként.",
  "Reduce rendering in Settings":"Renderelés visszafogása a beállításokban",
  "Limit page animation callbacks to 30 per second while browsing Settings. This includes the Frame Stability tab.":"A beállításokban a lap animációi legfeljebb 30-szor futnak másodpercenként. A Képkockastabilitás lap a játékhoz megadott korlát mellett mér.",
  "99th-percentile interval":"99. percentilis képkockaköz",
  "Game WebGL draws/s":"Játék WebGL rajzolási hívásai/s",
  "Measured requestAnimationFrame callback rate, not presented GPU FPS.": "Mért requestAnimationFrame hívási gyakoriság, nem a GPU által megjelenített FPS.",

  "Tip: disable the default crosshair elements in Kirka.io settings to prevent a double crosshair.": "Tipp: kapcsold ki a Kirka.io beállításaiban az alap célkereszt elemeit, hogy ne látszódjon két célkereszt!",
  "Preview background": "Előnézet háttere",
  "Change only the preview background; this does not affect the game.": "Csak az előnézet hátterét állítja; a játék hátterét nem módosítja.",
  "Default": "Alapértelmezett",
  "Black": "Fekete",
  "White": "Fehér",
  "Reset section settings": "Ezen rész beállításainak visszaállítása",
  "This resets only the open settings section.": "Csak az aktuális rész beállításait állítja vissza.",
  "Reset only the settings in this section? Other sections will stay unchanged.": "Csak az aktuális rész beállításait állítod vissza? A többi rész változatlan marad.",
  };

  Object.assign(hu, {
    'Browser':'Böngésző',
    'Saving browser settings…':'Böngészőbeállítások mentése…',
    'chrome://settings/system — the equivalent settings for this embedded runtime are here.':'chrome://settings/system — a beépített Electron megfelelő beállításai itt találhatók.',
    'chrome://flags/#use-angle — applies only when Electron starts.':'chrome://flags/#use-angle — csak a Electron indításakor alkalmazható.',
    'Browser settings loaded':'Böngészőbeállítások betöltve',
    'Browser settings saved. Live options applied.':'A böngészőbeállítások mentve. A közvetlenül módosítható opciók alkalmazva.',
    'Saved. Restart KS Client to apply GPU/ANGLE changes.':'Mentve. A GPU/ANGLE módosítások alkalmazásához indítsd újra a KS Clientet.',
    'Applied on browser startup':'A böngésző indításakor alkalmazva',
    'Disabled GPU may prevent Kirka.io from loading.':'Kikapcsolt GPU mellett a Kirka.io esetleg nem töltődik be.',
    'Browser Graphics':'Grafika bongeszo grafika hardvergyorsitas',
    'Browser Controls':'Böngészőfunkciók bongeszo vezerles eszkozok',
    'Browser GPU Info':'GPU diagnosztika videokartya gpu',
    'Graphics engine':'Grafikus motor',
    'Chromium / Electron Graphics':'Chromium / Electron grafika',
    'GPU hardware acceleration':'GPU-hardvergyorsítás',
    'Enabled (recommended)':'Bekapcsolva (ajánlott)',
    'Disabled (compatibility test)':'Kikapcsolva (hibakereséshez)',
    'ANGLE graphics backend':'ANGLE grafikus háttérrendszer',
    'Automatic / Default':'Automatikus / Alapértelmezett',
    'D3D11 (DirectX 11)':'D3D11 (DirectX 11)',
    'OpenGL (experimental)':'OpenGL (kísérleti)',
    'Chrome flags are applied to the embedded Electron process, not your installed Google Chrome.':'A Chromium-indítási opciók a beépített Electron folyamatra vonatkoznak, nem a telepített Google Chrome-ra.',
    'Disable GPU acceleration only to troubleshoot rendering defects; Kirka.io 3D can become slow or stop working.':'Csak grafikai hibakereséshez kapcsold ki a GPU-gyorsítást; a Kirka.io 3D lassulhat vagy működésképtelenné válhat.',
    'ANGLE changes and GPU startup flags require restarting KS Client.':'Az ANGLE és a GPU indítási beállításai a KS Client újraindítását igénylik.',
    'Restart KS Client now':'KS Client újraindítása',
    'Restart and apply changes?':'Újraindítod a klienst a grafikai módosítások alkalmazásához?',
    'Reset browser settings':'Böngészőbeállítások visszaállítása',
    'Restore only these browser settings to defaults.':'A Electron beállításainak visszaállítása az alapértékekre.',
    'Reset all browser settings?':'Visszaállítod az összes böngészőbeállítást?',
    'Waiting for native Electron settings…':'A Electron beállításainak lekérése…',
    'GPU or ANGLE changes are pending a restart. The old backend is still active.':'A GPU- vagy ANGLE-módosítás újraindításra vár. A korábbi grafikus motor még aktív.',
    'Electron Browser Controls':'Electron böngészőfunkciók',
    'Context menu':'Jobb kattintásos menü',
    'Enable the native Electron right-click menu.':'A Electron saját jobb kattintásos menüjének bekapcsolása.',
    'Developer tools (F12)':'Fejlesztői eszközök (F12)',
    'Allow opening Chromium DevTools for debugging.':'A Chromium fejlesztői eszközeinek engedélyezése hibakereséshez.',
    'These settings use the native Electron Settings API. Some changes become fully visible after reloading the page.':'Ezek a Electron natív beállítási API-ját használják. Egyes módosítások oldalfrissítés után válnak teljesen láthatóvá.',
    'Electron GPU Diagnostics':'Electron GPU-diagnosztika',
    'Run WebGL checks on this exact embedded browser process.':'WebGL-teszt futtatása a kliens saját beépített böngészőjében.',
    'Run GPU check':'GPU-ellenőrzés indítása',
    'WebGL status':'WebGL állapota',
    'WebGL2 status':'WebGL2 állapota',
    'WebGL renderer':'WebGL megjelenítő',
    'Compositing status':'Kompozitálás állapota',
    'WebGL does not expose the Chromium compositing feature status. edge://gpu in standalone Edge is not a measurement of this KS Client process.':'A WebGL nem szolgáltat adatot a Chromium kompozitálási állapotáról. A külön futó Edge edge://gpu oldala nem a KS Client folyamatát méri.',
    'Supported':'Elérhető',
    'Unavailable':'Nem érhető el',
    'Not tested':'Nincs ellenőrizve',
    'Not checked':'Nincs ellenőrizve',
    'Not accessible from WebGL':'WebGL-ből nem lekérdezhető',
    'FPS indicator source':'FPS-mutató forrása',
    'Choose the browser callback counter or use the in-game counter supplied by Kirka.io.':'Válaszd a böngészős képkockahívás-mérést vagy a Kirka.io saját játékbeli FPS-mutatóját.',
    'KS Client browser FPS (rAF)':'KS Client böngészős FPS (rAF)',
    'Kirka.io own FPS (game setting)':'Kirka.io saját FPS (játékbeállítás)',
    'The Kirka.io FPS reader recognizes visible HTML text only, not FPS painted inside a WebGL canvas. If unavailable it shows no value; use the in-game counter.':'A KS Client nem tudja kiolvasni a Kirka.io belső FPS-adatát. Kirka.io módban a kliens FPS-kijelzője eltűnik; kapcsold be a játék saját FPS-mutatóját a játék beállításaiban.',
    'Browser animation callback FPS':'Böngészős animációhívások FPS-értéke',
    'Game engine FPS (Kirka.io)':'Játékmotor FPS (Kirka.io)',
    'Available only in the Kirka.io game settings, not accessible through Electron.':'Csak a Kirka.io játékbeállításaiban érhető el; Electron-n keresztül nem olvasható ki.',
    'Applied on browser startup':'Böngészőindításkor alkalmazva',
    'The Chromium engine chooses automatically.':'A Chromium motor automatikusan választ.',
    'Enable the ANGLE D3D11 graphics path.':'Az ANGLE D3D11 grafikus útvonalának engedélyezése.',
    'Try the ANGLE OpenGL graphics path; it may fail or be slower.':'Az ANGLE OpenGL útvonalának kipróbálása; hibát vagy lassulást okozhat.',
    'Changes are stored per user. GPU, ANGLE and Unlimited FPS changes can require a restart.':'A beállítások felhasználónként tárolódnak. A GPU, az ANGLE és a korlátlan FPS módosítása újraindítást igényelhet.',
  });

  Object.assign(hu, {
    "Frame Stability": "Képkockastabilitás",
    "Eye Comfort": "Szemkomfort",
    "Smooth Rendering": "Egyenletes megjelenítés",
    "Native / no extra cap": "Natív / külön korlátozás nélkül",
    "Comfort – 120 FPS": "Kényelmes – 120 FPS",
    "Balanced – 144 FPS": "Kiegyensúlyozott – 144 FPS",
    "High Smoothness – 165 FPS": "Folyamatos – 165 FPS",
    "Smoothness profile": "Megjelenítési profil",
    "Choose a browser callback pacing target. It cannot guarantee the displayed GPU frame rate.": "Válassz böngészős képkockahívási célértéket. A kijelző tényleges GPU-FPS-ét nem garantálja.",
    "Native resolution / Pixel Perfect": "Natív felbontás / Pixel Perfect",
    "Use native monitor scaling": "Natív monitorméretezés alkalmazása",
    "Resets page zoom to 100%; does not change the game engine framebuffer.": "A böngésző oldalnagyítását 100%-ra állítja; a játékmotor képkockapufferét nem módosítja.",
    "Frame Stability Monitor": "Képkockastabilitás-figyelő",
    "Measures browser animation intervals, not GPU presentation or Kirka.io engine frames.": "A böngésző animációs időközeit méri, nem a GPU megjelenített képkockáit vagy a Kirka.io motorját.",
    "Median frame interval": "Medián képkockaidő",
    "95th-percentile interval": "95. percentilis idő",
    "Browser interval jitter": "Böngészős időingadozás",
    "Long intervals": "Hosszú képkockaidők",
    "Not enough samples": "Még nincs elég mérési adat",
    "Intervals over 1.5× median during visible playback. A browser measurement, not confirmed stutter in the game.": "Látható lejátszás közben a medián 1,5-szeresénél hosszabb időközök. Böngészős mérés, nem igazolt játékbeli akadozás.",
    "Anti-aliasing / WebGL inspector": "Élsimítás / WebGL-vizsgálat",
    "Inspect observed game WebGL contexts": "A játék észlelt WebGL-környezetének vizsgálata",
    "AA requested": "Kért élsimítás",
    "AA reported": "Jelzett élsimítás",
    "Canvas resolution": "Canvas-felbontás",
    "No game WebGL context observed yet": "A játék WebGL-környezete még nem észlelhető",
    "Unknown (not observed)": "Ismeretlen (nincs adat)",
    "Enabled": "Bekapcsolva",
    "Disabled": "Kikapcsolva",
    "No game engine AA override is applied.": "A játék élsimítását a kliens nem írja felül.",
    "Adaptive Sync & Camera Comfort": "Adaptív szinkron és kamerakényelem",
    "Check G-SYNC Compatible / FreeSync in your monitor and GPU driver settings; the client cannot switch these on itself.": "A G-SYNC Compatible / FreeSync funkciót a monitor és a videokártya illesztőprogramjának beállításaiban ellenőrizd; a kliens nem tudja helyetted bekapcsolni.",
    "For more comfortable camera movement, test a lower in-game mouse sensitivity and FOV if Kirka.io offers it. The client does not alter your camera input.": "Kényelmesebb kameramozgáshoz próbálj alacsonyabb játékbeli egérérzékenységet és FOV-ot, ha a Kirka.io támogatja. A kliens nem módosítja a kamera bemenetét.",
    "Color and Softness": "Színek és lágyítás",
    "Optional canvas-only CSS filters; not true anti-aliasing and may lower performance.": "Opcionális, csak a játék canvasára ható CSS-szűrők; nem valódi élsimítás, és csökkenthetik a teljesítményt.",
    "Enable comfort filters": "Szemkomfort-szűrők engedélyezése",
    "Changes color and optional softness of the game canvas only.": "Csak a játék canvasának színeit és opcionális lágyítását módosítja.",
    "Comfort preset": "Szemkomfortprofil",
    "Normal (no filter)": "Normál (szűrő nélkül)",
    "Soft": "Lágy",
    "Warm": "Meleg",
    "Custom settings": "Egyéni beállítások",
    "Brightness": "Fényerő",
    "Contrast": "Kontraszt",
    "Saturation": "Színtelítettség",
    "Warmth": "Meleg tónus",
    "Softness (CSS blur)": "Lágyítás (CSS-elmosás)",
    "Off": "Kikapcsolva",
    "Every 20 minutes": "20 percenként",
    "Every 30 minutes": "30 percenként",
    "Every 45 minutes": "45 percenként",
    "Every 60 minutes": "60 percenként",
    "Optional break reminder": "Opcionális szünetemlékeztető",
    "Counts visible gameplay minutes only; does not interrupt the game or collect data.": "Csak a látható játékmenet perceit számolja; nem szakítja meg a játékot és nem gyűjt adatot.",
    "Comfort filter preview": "Szemkomfort-szűrő előnézete",
    "Filter preview is illustrative. It does not apply until enabled.": "A szűrő-előnézet szemléltető jellegű. Engedélyezésig nem változik a játék.",
    "Take a short visual break. Look away from the screen for a moment.": "Tarts egy rövid szemkímélő szünetet! Nézz el a képernyőről egy kis időre.",
    "Settings menu scale": "Beállításmenü mérete",
    "Scale updates only when you release the slider to avoid repeated repaints.": "Az új méret csak a csúszka elengedésekor lép életbe, hogy ne akadjon a felület.",
    "Pixel-perfect mode uses native display scaling. WebGL anti-aliasing and internal render scale remain controlled by Kirka.io.": "A Pixel Perfect mód natív kijelzőskálázást használ. A WebGL élsimítását és a belső renderfelbontást továbbra is a Kirka.io szabályozza.",
    "Frame pacing, gentle canvas color filters, optional break reminders and visual diagnostics.": "Képkocka-időzítés, enyhe canvas-színszűrők, opcionális szünetemlékeztetők és képi diagnosztika.",
    "Use cautiously: CSS blur can make text less sharp and may add GPU work. Start with softness 0.": "Óvatosan használd: a CSS-elmosás életlenebbé teheti a szöveget és növelheti a GPU terhelését. Kezdd 0-s lágyítással.",
    "Browser timing spikes may indicate frame pacing problems; they do not prove the game actually stuttered.": "A böngészős időzítési kiugrások képkockaütemezési problémát jelezhetnek, de önmagukban nem bizonyítják a játék akadozását.",
    "Use this to compare FPS settings in the same scene; do not treat it as GPU frame presentation data.": "Azonos jelenetben összehasonlíthatod az FPS-beállításokat; ez nem a GPU tényleges megjelenítési adata."
});

  Object.assign(hu, {
    'Experimental Unlimited FPS (Chromium)': 'Kísérleti korlátlan FPS (Chromium)',
    'Activate Unlimited FPS': 'Korlátlan FPS aktiválása',
    'Enable experimental unlock': 'Kísérleti feloldás engedélyezése',
    'Requests Chromium FPS unlocking and removes the KS JavaScript callback cap. ${unlimitedRestartNote}': 'Kéri a Chromium FPS-feloldását és megszünteti a KS JavaScript-korlátját. Újraindítás kell; a Kirka.io tényleges FPS-értéke nem garantált a monitor Hz-e fölött.',
    'Attempts to remove Chromium rAF/vsync limits. Requires a restart and may cause tearing, higher CPU load or network input delays.': 'Megpróbálja feloldani a Chromium rAF/VSync korlátját. Újraindítást igényel; képtörést, nagyobb CPU-terhelést vagy hálózati/egérkésést okozhat.',
    'Unlimited here only removes the KS JavaScript cap. For above-monitor-Hz FPS enable Experimental Chromium Uncap below and restart.': 'A korlátlan mód itt csak a KS JavaScript-korlátját oldja fel. A monitor Hz-értéke fölötti FPS kipróbálásához engedélyezd lent a kísérleti Chromium-feloldást, majd indítsd újra a klienst.',
    'Experimental uncap is a Electron startup request; the browser may ignore it. Test the Kirka.io in-game FPS counter (Show FPS, typically I).': 'A kísérleti feloldás a Electron-nek küldött indítási kérés; a böngésző figyelmen kívül hagyhatja. Ellenőrizd a Kirka.io saját FPS-mutatójával (Show FPS, általában I).',
    'Requested on startup': 'Indításkor kérve',
    'Off / normal sync': 'Ki / normál szinkron',
    'Kirka.io HUD FPS (HTML only, experimental)': 'Kirka.io HUD FPS (csak HTML, kísérleti)',
    'Kirka.io game FPS (native HUD)': 'Kirka.io játékbeli FPS (saját HUD)',
    'The Kirka.io FPS reader recognizes visible HTML text only, not FPS painted inside a WebGL canvas. If unavailable it shows no value; use the in-game counter.': 'A Kirka.io FPS-olvasó csak látható HTML-szöveget ismer fel, WebGL-canvasra rajzolt FPS-t nem. Ha nem érhető el, nem mutat számot; használd a játék saját kijelzőjét.',
    'Game FPS detected from HTML': 'Játék-FPS HTML-ből felismerve',
    'Kirka.io HUD FPS unavailable (possibly drawn on canvas)': 'A Kirka.io HUD FPS nem olvasható (lehet, hogy canvasra rajzolt)',
    'The game FPS indicator can be enabled in Kirka.io (Show FPS, usually I). Auto-reading only works for DOM/HTML text, not WebGL canvas.': 'A Kirka.io saját FPS-mutatója a játékban bekapcsolható (Show FPS, általában I). Automatikus kiolvasás csak DOM/HTML-szövegből működik, WebGL-canvasból nem.',
    'Browser FPS unlock': 'Böngészős FPS-feloldás',
    'Your selected engine startup request': 'A jelenlegi Electron indítási kérés',
    'Kirka HUD FPS value': 'Kirka HUD FPS-érték',
    'Searching visible HTML for FPS…': 'Látható HTML-ben FPS keresése…',
    'Enable experimental uncapped FPS in Performance or Browser Graphics. Restart required.': 'Kapcsold be a kísérleti korlátlan FPS-t a Teljesítmény vagy a Böngésző grafika részben. Újraindítás szükséges.'
  });

  Object.assign(hu,{
    'Workshop':'Műhely',
    'Weapon Studio':'Fegyverstúdió',
    'Customize the appearance of KS Client and Kirka menus.':'Állítsd be a KS Client és a Kirka menüinek megjelenését.',
    'Seasonal themes':'Ünnepi témák','Combat effect themes':'Effekttémák','Colors & Theme':'Színek és téma',
    'Import a look':'Megjelenés importálása','Choose CSS or theme':'CSS vagy téma kiválasztása',
    'Drop one CSS file or KS theme here to preview it. Apply keeps the change.':'Húzz ide egy CSS-fájlt vagy KS-témát. Az Alkalmaz gombbal megtarthatod.',
    'Animations':'Animációk','Accent glow':'Kiemelés ragyogása',
    'Creative Studio':'Alkotóműhely',
    'Skin Editor':'Skin szerkesztése','Animated Weapon Skins':'Animált skinek','Custom Sound Studio':'Hangstúdió',
    'Resource Swapper':'Erőforráscsere',
    'Plugins':'Bővítmények',
    'Lobby':'Lobby',
    'Friends & Profiles':'Barátok és profilok',
    'Inventory & Market':'Leltár és piac',
    'Keystroke position':'Billentyűkijelző helye',
    'Keystroke size':'Billentyűkijelző mérete',
    'Colored killfeed':'Színes találatlista',
    'Optional hitmarker image (HTTPS)':'Egyedi találatjelző-kép (HTTPS)'
  });
  Object.assign(hu,{
    'Import Kirka.io session (advanced)':'Kirka.io munkamenet importálása (haladó)',
    'Import session locally':'Munkamenet helyi importálása',
    'Kirka.io token (keep secret)':'Kirka.io token (titkos)',
    'I understand that a session token grants access to my Kirka account.':'Tudom, hogy a munkamenet-token hozzáférést ad a Kirka-fiókomhoz.',
    'Only the Kirka.io game page can import its own session.':'Csak a Kirka.io játékoldal importálhat munkamenetet.',
    'Confirm the security warning first.':'Előbb fogadd el a biztonsági figyelmeztetést.',
    'Invalid session format. Nothing was changed.':'Érvénytelen munkamenet-formátum. Semmi nem változott.',
    'Replace the current Kirka.io session on this engine?':'Felülírjuk az aktuális Kirka-munkamenetet ennél a motornál?',
    'Cancelled. Current session preserved.':'Megszakítva. A jelenlegi munkamenet megmaradt.',
    'Session stored locally. Reloading so Kirka can validate it.':'Munkamenet elmentve. Újratöltés után a Kirka ellenőrzi.',
    'Local import failed. No credentials were transmitted.':'Helyi importálás sikertelen. Nincs továbbított hitelesítő adat.'
  });
  // Embedded fallbacks for settings rendered without the packaged catalogs.
  const extraLocales={"de":{"Settings":"Einstellungen","SETTINGS":"EINSTELLUNGEN","Graphics":"Grafik","Display":"Anzeige","Gameplay":"Spiel","Workshop":"Werkstatt","Controls":"Steuerung","Interface":"Oberfläche","Advanced":"Erweitert","Performance":"Leistung","Frame Stability":"Bildstabilität","Browser Graphics":"Browsergrafik","Browser GPU Info":"Browser-GPU-Info","Eye Comfort":"Augenschonung","Crosshair":"Fadenkreuz","Game Integration":"Spielintegration","Lobby":"Lobby","Friends & Profiles":"Freunde & Profile","Weapon Studio":"Waffenstudio","Resource Swapper":"Ressourcenaustausch","Plugins":"Plugins","Inventory & Market":"Inventar & Markt","Browser Controls":"Browsersteuerung","Appearance":"Darstellung","Resources":"Ressourcen","CSS Editor":"CSS-Editor","General":"Allgemein","Updates":"Updates","Sharing":"Teilen","Diagnostics":"Diagnose","Language":"Sprache","Current version":"Aktuelle Version","Settings Backup & Language":"Sicherung & Sprache","Settings import/export":"Einstellungen importieren/exportieren","Export settings":"Einstellungen exportieren","Import settings":"Einstellungen importieren","Reset to Default":"Zurücksetzen","Cancel":"Abbrechen","Apply":"Übernehmen","Changes preview instantly":"Änderungen sofort sichtbar","Customize your game experience":"Passe dein Spielerlebnis an","Search settings":"Einstellungen suchen","No matching settings. Try another term.":"Keine Treffer. Anderes Wort versuchen.","FPS Limiter":"FPS-Begrenzung","Unlimited / Native":"Unbegrenzt / Nativ","Activate Unlimited FPS":"Unbegrenzte FPS aktivieren","Enable experimental unlock":"Experimentelle Freigabe aktivieren","Experimental Unlimited FPS (Chromium)":"Experimentelle unbegrenzte FPS","Restart KS Client now":"KS Client jetzt neu starten","FPS unlock verification":"FPS-Freigabe prüfen","Observed browser animation rate":"Gemessene Animationsrate","Low":"Niedrig","Medium":"Mittel","High":"Hoch","Balanced":"Ausgeglichen","High Performance":"Hohe Leistung","Low Latency Mode":"Modus mit geringer Latenz","UI Animations":"Oberflächenanimationen","Show FPS":"FPS anzeigen","Custom Crosshair":"Eigenes Fadenkreuz","Enable custom crosshair":"Fadenkreuz aktivieren","Crosshair color":"Fadenkreuzfarbe","Shape":"Form","Size":"Größe","Color":"Farbe","Opacity":"Deckkraft","Brightness":"Helligkeit","Contrast":"Kontrast","Saturation":"Sättigung","Warmth":"Wärme","Optional break reminder":"Pausenerinnerung","Client theme":"Client-Design","Color palette":"Farbpalette","Background color":"Hintergrundfarbe","Text color":"Textfarbe","Font family":"Schriftart","Menu animations":"Menüanimationen","Automatic updates":"Automatische Updates","Check for updates":"Nach Updates suchen","Install update & restart":"Update installieren und neu starten","Automatically check for updates":"Automatisch nach Updates suchen","Download updates automatically":"Updates automatisch herunterladen","Update channel":"Update-Kanal","Borderless fullscreen":"Randloses Vollbild","Toggle fullscreen · F11":"Vollbild umschalten · F11","Open log folder":"Protokollordner öffnen"},"fr":{"Settings":"Paramètres","SETTINGS":"PARAMÈTRES","Graphics":"Graphismes","Display":"Affichage","Gameplay":"Jeu","Workshop":"Atelier","Controls":"Commandes","Interface":"Interface","Advanced":"Avancé","Performance":"Performances","Frame Stability":"Stabilité des images","Browser Graphics":"Graphismes du navigateur","Browser GPU Info":"Infos GPU du navigateur","Eye Comfort":"Confort visuel","Crosshair":"Réticule","Game Integration":"Intégration au jeu","Lobby":"Salon","Friends & Profiles":"Amis et profils","Weapon Studio":"Studio d'armes","Resource Swapper":"Remplacement de ressources","Plugins":"Extensions","Inventory & Market":"Inventaire et marché","Browser Controls":"Contrôles du navigateur","Appearance":"Apparence","Resources":"Ressources","CSS Editor":"Éditeur CSS","General":"Général","Updates":"Mises à jour","Sharing":"Partage","Diagnostics":"Diagnostics","Language":"Langue","Current version":"Version actuelle","Settings Backup & Language":"Sauvegarde et langue","Settings import/export":"Importer/exporter les paramètres","Export settings":"Exporter les paramètres","Import settings":"Importer les paramètres","Reset to Default":"Réinitialiser","Cancel":"Annuler","Apply":"Appliquer","Changes preview instantly":"Aperçu instantané","Customize your game experience":"Personnalisez votre jeu","Search settings":"Rechercher un paramètre","No matching settings. Try another term.":"Aucun résultat. Essayez un autre mot.","FPS Limiter":"Limiteur de FPS","Unlimited / Native":"Illimité / Natif","Activate Unlimited FPS":"Activer les FPS illimités","Enable experimental unlock":"Activer le déverrouillage expérimental","Experimental Unlimited FPS (Chromium)":"FPS illimités expérimentaux","Restart KS Client now":"Redémarrer KS Client","FPS unlock verification":"Vérification du déverrouillage FPS","Observed browser animation rate":"Fréquence d'animation mesurée","Low":"Faible","Medium":"Moyen","High":"Élevé","Balanced":"Équilibré","High Performance":"Performances élevées","Low Latency Mode":"Mode faible latence","UI Animations":"Animations de l'interface","Show FPS":"Afficher les FPS","Custom Crosshair":"Réticule personnalisé","Enable custom crosshair":"Activer le réticule","Crosshair color":"Couleur du réticule","Shape":"Forme","Size":"Taille","Color":"Couleur","Opacity":"Opacité","Brightness":"Luminosité","Contrast":"Contraste","Saturation":"Saturation","Warmth":"Chaleur","Optional break reminder":"Rappel de pause","Client theme":"Thème du client","Color palette":"Palette de couleurs","Background color":"Couleur d'arrière-plan","Text color":"Couleur du texte","Font family":"Police","Menu animations":"Animations du menu","Automatic updates":"Mises à jour automatiques","Check for updates":"Rechercher des mises à jour","Install update & restart":"Installer et redémarrer","Automatically check for updates":"Vérifier les mises à jour automatiquement","Download updates automatically":"Télécharger automatiquement les mises à jour","Update channel":"Canal de mise à jour","Borderless fullscreen":"Plein écran sans bordure","Toggle fullscreen · F11":"Activer le plein écran · F11","Open log folder":"Ouvrir les journaux"},"es":{"Settings":"Configuración","SETTINGS":"CONFIGURACIÓN","Graphics":"Gráficos","Display":"Pantalla","Gameplay":"Juego","Workshop":"Taller","Controls":"Controles","Interface":"Interfaz","Advanced":"Avanzado","Performance":"Rendimiento","Frame Stability":"Estabilidad de fotogramas","Browser Graphics":"Gráficos del navegador","Browser GPU Info":"Información de GPU","Eye Comfort":"Confort visual","Crosshair":"Mira","Game Integration":"Integración del juego","Lobby":"Sala","Friends & Profiles":"Amigos y perfiles","Weapon Studio":"Estudio de armas","Resource Swapper":"Intercambio de recursos","Plugins":"Complementos","Inventory & Market":"Inventario y mercado","Browser Controls":"Controles del navegador","Appearance":"Apariencia","Resources":"Recursos","CSS Editor":"Editor CSS","General":"General","Updates":"Actualizaciones","Sharing":"Compartir","Diagnostics":"Diagnóstico","Language":"Idioma","Current version":"Versión actual","Settings Backup & Language":"Copia de seguridad e idioma","Settings import/export":"Importar/exportar ajustes","Export settings":"Exportar ajustes","Import settings":"Importar ajustes","Reset to Default":"Restablecer","Cancel":"Cancelar","Apply":"Aplicar","Changes preview instantly":"Vista previa inmediata","Customize your game experience":"Personaliza tu juego","Search settings":"Buscar ajustes","No matching settings. Try another term.":"Sin resultados. Prueba otra palabra.","FPS Limiter":"Límite de FPS","Unlimited / Native":"Ilimitado / Nativo","Activate Unlimited FPS":"Activar FPS ilimitados","Enable experimental unlock":"Activar desbloqueo experimental","Experimental Unlimited FPS (Chromium)":"FPS ilimitados experimentales","Restart KS Client now":"Reiniciar KS Client","FPS unlock verification":"Verificar desbloqueo FPS","Observed browser animation rate":"Frecuencia de animación","Low":"Bajo","Medium":"Medio","High":"Alto","Balanced":"Equilibrado","High Performance":"Alto rendimiento","Low Latency Mode":"Modo de baja latencia","UI Animations":"Animaciones de interfaz","Show FPS":"Mostrar FPS","Custom Crosshair":"Mira personalizada","Enable custom crosshair":"Activar mira","Crosshair color":"Color de mira","Shape":"Forma","Size":"Tamaño","Color":"Color","Opacity":"Opacidad","Brightness":"Brillo","Contrast":"Contraste","Saturation":"Saturación","Warmth":"Calidez","Optional break reminder":"Recordatorio de descanso","Client theme":"Tema del cliente","Color palette":"Paleta de colores","Background color":"Color de fondo","Text color":"Color del texto","Font family":"Fuente","Menu animations":"Animaciones de menú","Automatic updates":"Actualizaciones automáticas","Check for updates":"Buscar actualizaciones","Install update & restart":"Instalar y reiniciar","Automatically check for updates":"Buscar actualizaciones automáticamente","Download updates automatically":"Descargar actualizaciones automáticamente","Update channel":"Canal de actualización","Borderless fullscreen":"Pantalla completa sin bordes","Toggle fullscreen · F11":"Alternar pantalla completa · F11","Open log folder":"Abrir carpeta de registros"},"pt":{"Settings":"Configurações","SETTINGS":"CONFIGURAÇÕES","Graphics":"Gráficos","Display":"Ecrã","Gameplay":"Jogo","Workshop":"Oficina","Controls":"Controlos","Interface":"Interface","Advanced":"Avançado","Performance":"Desempenho","Frame Stability":"Estabilidade dos fotogramas","Browser Graphics":"Gráficos do navegador","Browser GPU Info":"Informações da GPU","Eye Comfort":"Conforto visual","Crosshair":"Mira","Game Integration":"Integração do jogo","Lobby":"Lobby","Friends & Profiles":"Amigos e perfis","Weapon Studio":"Estúdio de armas","Resource Swapper":"Troca de recursos","Plugins":"Plugins","Inventory & Market":"Inventário e mercado","Browser Controls":"Controlos do navegador","Appearance":"Aparência","Resources":"Recursos","CSS Editor":"Editor CSS","General":"Geral","Updates":"Atualizações","Sharing":"Partilha","Diagnostics":"Diagnóstico","Language":"Idioma","Current version":"Versão atual","Settings Backup & Language":"Cópia e idioma","Settings import/export":"Importar/exportar definições","Export settings":"Exportar definições","Import settings":"Importar definições","Reset to Default":"Repor padrões","Cancel":"Cancelar","Apply":"Aplicar","Changes preview instantly":"Pré-visualização imediata","Customize your game experience":"Personaliza o teu jogo","Search settings":"Pesquisar definições","No matching settings. Try another term.":"Sem resultados. Tenta outra palavra.","FPS Limiter":"Limite de FPS","Unlimited / Native":"Ilimitado / Nativo","Activate Unlimited FPS":"Ativar FPS ilimitados","Enable experimental unlock":"Ativar desbloqueio experimental","Experimental Unlimited FPS (Chromium)":"FPS ilimitados experimentais","Restart KS Client now":"Reiniciar KS Client","FPS unlock verification":"Verificar desbloqueio FPS","Observed browser animation rate":"Frequência de animação","Low":"Baixo","Medium":"Médio","High":"Alto","Balanced":"Equilibrado","High Performance":"Alto desempenho","Low Latency Mode":"Modo de baixa latência","UI Animations":"Animações da interface","Show FPS":"Mostrar FPS","Custom Crosshair":"Mira personalizada","Enable custom crosshair":"Ativar mira","Crosshair color":"Cor da mira","Shape":"Forma","Size":"Tamanho","Color":"Cor","Opacity":"Opacidade","Brightness":"Brilho","Contrast":"Contraste","Saturation":"Saturação","Warmth":"Calor","Optional break reminder":"Lembrete de pausa","Client theme":"Tema do cliente","Color palette":"Paleta de cores","Background color":"Cor de fundo","Text color":"Cor do texto","Font family":"Tipo de letra","Menu animations":"Animações do menu","Automatic updates":"Atualizações automáticas","Check for updates":"Procurar atualizações","Install update & restart":"Instalar e reiniciar","Automatically check for updates":"Procurar atualizações automaticamente","Download updates automatically":"Transferir atualizações automaticamente","Update channel":"Canal de atualização","Borderless fullscreen":"Ecrã inteiro sem bordas","Toggle fullscreen · F11":"Alternar ecrã inteiro · F11","Open log folder":"Abrir pasta de registos"},"it":{"Settings":"Impostazioni","SETTINGS":"IMPOSTAZIONI","Graphics":"Grafica","Display":"Schermo","Gameplay":"Gioco","Workshop":"Laboratorio","Controls":"Controlli","Interface":"Interfaccia","Advanced":"Avanzate","Performance":"Prestazioni","Frame Stability":"Stabilità fotogrammi","Browser Graphics":"Grafica browser","Browser GPU Info":"Informazioni GPU","Eye Comfort":"Comfort visivo","Crosshair":"Mirino","Game Integration":"Integrazione gioco","Lobby":"Lobby","Friends & Profiles":"Amici e profili","Weapon Studio":"Studio armi","Resource Swapper":"Sostituzione risorse","Plugins":"Plugin","Inventory & Market":"Inventario e mercato","Browser Controls":"Controlli browser","Appearance":"Aspetto","Resources":"Risorse","CSS Editor":"Editor CSS","General":"Generale","Updates":"Aggiornamenti","Sharing":"Condivisione","Diagnostics":"Diagnostica","Language":"Lingua","Current version":"Versione attuale","Settings Backup & Language":"Backup e lingua","Settings import/export":"Importa/esporta impostazioni","Export settings":"Esporta impostazioni","Import settings":"Importa impostazioni","Reset to Default":"Ripristina","Cancel":"Annulla","Apply":"Applica","Changes preview instantly":"Anteprima immediata","Customize your game experience":"Personalizza il gioco","Search settings":"Cerca impostazioni","No matching settings. Try another term.":"Nessun risultato. Prova un altro termine.","FPS Limiter":"Limite FPS","Unlimited / Native":"Illimitato / Nativo","Activate Unlimited FPS":"Attiva FPS illimitati","Enable experimental unlock":"Abilita sblocco sperimentale","Experimental Unlimited FPS (Chromium)":"FPS illimitati sperimentali","Restart KS Client now":"Riavvia KS Client","FPS unlock verification":"Verifica sblocco FPS","Observed browser animation rate":"Frequenza animazione","Low":"Basso","Medium":"Medio","High":"Alto","Balanced":"Bilanciato","High Performance":"Prestazioni elevate","Low Latency Mode":"Modalità bassa latenza","UI Animations":"Animazioni interfaccia","Show FPS":"Mostra FPS","Custom Crosshair":"Mirino personalizzato","Enable custom crosshair":"Attiva mirino","Crosshair color":"Colore mirino","Shape":"Forma","Size":"Dimensione","Color":"Colore","Opacity":"Opacità","Brightness":"Luminosità","Contrast":"Contrasto","Saturation":"Saturazione","Warmth":"Calore","Optional break reminder":"Promemoria pausa","Client theme":"Tema del client","Color palette":"Tavolozza colori","Background color":"Colore sfondo","Text color":"Colore testo","Font family":"Tipo di carattere","Menu animations":"Animazioni menu","Automatic updates":"Aggiornamenti automatici","Check for updates":"Controlla aggiornamenti","Install update & restart":"Installa e riavvia","Automatically check for updates":"Controllo automatico aggiornamenti","Download updates automatically":"Scarica aggiornamenti automaticamente","Update channel":"Canale aggiornamenti","Borderless fullscreen":"Schermo intero senza bordi","Toggle fullscreen · F11":"Attiva schermo intero · F11","Open log folder":"Apri cartella log"},"ru":{"Settings":"Настройки","SETTINGS":"НАСТРОЙКИ","Graphics":"Графика","Display":"Экран","Gameplay":"Игра","Workshop":"Мастерская","Controls":"Управление","Interface":"Интерфейс","Advanced":"Дополнительно","Performance":"Производительность","Frame Stability":"Стабильность кадров","Browser Graphics":"Графика браузера","Browser GPU Info":"Информация о GPU","Eye Comfort":"Комфорт для глаз","Crosshair":"Прицел","Game Integration":"Интеграция с игрой","Lobby":"Лобби","Friends & Profiles":"Друзья и профили","Weapon Studio":"Оружейная студия","Resource Swapper":"Замена ресурсов","Plugins":"Плагины","Inventory & Market":"Инвентарь и рынок","Browser Controls":"Управление браузером","Appearance":"Внешний вид","Resources":"Ресурсы","CSS Editor":"Редактор CSS","General":"Общие","Updates":"Обновления","Sharing":"Обмен","Diagnostics":"Диагностика","Language":"Язык","Current version":"Текущая версия","Settings Backup & Language":"Резервная копия и язык","Settings import/export":"Импорт и экспорт настроек","Export settings":"Экспорт настроек","Import settings":"Импорт настроек","Reset to Default":"Сбросить","Cancel":"Отмена","Apply":"Применить","Changes preview instantly":"Предпросмотр сразу","Customize your game experience":"Настройте свою игру","Search settings":"Поиск настроек","No matching settings. Try another term.":"Ничего не найдено. Попробуйте другое слово.","FPS Limiter":"Ограничение FPS","Unlimited / Native":"Без ограничений / Стандарт","Activate Unlimited FPS":"Включить FPS без ограничений","Enable experimental unlock":"Включить экспериментальный режим","Experimental Unlimited FPS (Chromium)":"Экспериментальный FPS без ограничений","Restart KS Client now":"Перезапустить KS Client","FPS unlock verification":"Проверка снятия лимита FPS","Observed browser animation rate":"Частота анимации браузера","Low":"Низкий","Medium":"Средний","High":"Высокий","Balanced":"Сбалансированный","High Performance":"Высокая производительность","Low Latency Mode":"Режим низкой задержки","UI Animations":"Анимации интерфейса","Show FPS":"Показать FPS","Custom Crosshair":"Настраиваемый прицел","Enable custom crosshair":"Включить прицел","Crosshair color":"Цвет прицела","Shape":"Форма","Size":"Размер","Color":"Цвет","Opacity":"Непрозрачность","Brightness":"Яркость","Contrast":"Контраст","Saturation":"Насыщенность","Warmth":"Теплота","Optional break reminder":"Напоминание о перерыве","Client theme":"Тема клиента","Color palette":"Палитра цветов","Background color":"Цвет фона","Text color":"Цвет текста","Font family":"Шрифт","Menu animations":"Анимации меню","Automatic updates":"Автообновление","Check for updates":"Проверить обновления","Install update & restart":"Установить и перезапустить","Automatically check for updates":"Автоматически проверять обновления","Download updates automatically":"Автоматически загружать обновления","Update channel":"Канал обновлений","Borderless fullscreen":"Полный экран без рамок","Toggle fullscreen · F11":"Полный экран · F11","Open log folder":"Открыть папку журналов"},"zh":{"Settings":"设置","SETTINGS":"设置","Graphics":"图形","Display":"显示","Gameplay":"游戏","Workshop":"工坊","Controls":"控制","Interface":"界面","Advanced":"高级","Performance":"性能","Frame Stability":"帧稳定性","Browser Graphics":"浏览器图形","Browser GPU Info":"浏览器 GPU 信息","Eye Comfort":"护眼","Crosshair":"准星","Game Integration":"游戏集成","Lobby":"大厅","Friends & Profiles":"好友与资料","Weapon Studio":"武器工坊","Resource Swapper":"资源替换","Plugins":"插件","Inventory & Market":"背包与市场","Browser Controls":"浏览器控制","Appearance":"外观","Resources":"资源","CSS Editor":"CSS 编辑器","General":"常规","Updates":"更新","Sharing":"共享","Diagnostics":"诊断","Language":"语言","Current version":"当前版本","Settings Backup & Language":"设置备份与语言","Settings import/export":"导入/导出设置","Export settings":"导出设置","Import settings":"导入设置","Reset to Default":"恢复默认","Cancel":"取消","Apply":"应用","Changes preview instantly":"即时预览更改","Customize your game experience":"自定义游戏体验","Search settings":"搜索设置","No matching settings. Try another term.":"无结果，请换个关键词。","FPS Limiter":"FPS 限制","Unlimited / Native":"无限制 / 原生","Activate Unlimited FPS":"启用无限 FPS","Enable experimental unlock":"启用实验性解锁","Experimental Unlimited FPS (Chromium)":"实验性无限 FPS","Restart KS Client now":"立即重启 KS Client","FPS unlock verification":"FPS 解锁验证","Observed browser animation rate":"浏览器动画速率","Low":"低","Medium":"中","High":"高","Balanced":"平衡","High Performance":"高性能","Low Latency Mode":"低延迟模式","UI Animations":"界面动画","Show FPS":"显示 FPS","Custom Crosshair":"自定义准星","Enable custom crosshair":"启用自定义准星","Crosshair color":"准星颜色","Shape":"形状","Size":"大小","Color":"颜色","Opacity":"不透明度","Brightness":"亮度","Contrast":"对比度","Saturation":"饱和度","Warmth":"色温","Optional break reminder":"休息提醒","Client theme":"客户端主题","Color palette":"调色板","Background color":"背景颜色","Text color":"文本颜色","Font family":"字体","Menu animations":"菜单动画","Automatic updates":"自动更新","Check for updates":"检查更新","Install update & restart":"安装并重启","Automatically check for updates":"自动检查更新","Download updates automatically":"自动下载更新","Update channel":"更新频道","Borderless fullscreen":"无边框全屏","Toggle fullscreen · F11":"切换全屏 · F11","Open log folder":"打开日志文件夹"},"ja":{"Settings":"設定","SETTINGS":"設定","Graphics":"グラフィック","Display":"表示","Gameplay":"ゲーム","Workshop":"ワークショップ","Controls":"操作","Interface":"インターフェース","Advanced":"詳細","Performance":"パフォーマンス","Frame Stability":"フレーム安定性","Browser Graphics":"ブラウザー描画","Browser GPU Info":"ブラウザー GPU 情報","Eye Comfort":"目の快適さ","Crosshair":"クロスヘア","Game Integration":"ゲーム連携","Lobby":"ロビー","Friends & Profiles":"フレンドとプロフィール","Weapon Studio":"武器スタジオ","Resource Swapper":"リソース置換","Plugins":"プラグイン","Inventory & Market":"インベントリと市場","Browser Controls":"ブラウザー操作","Appearance":"外観","Resources":"リソース","CSS Editor":"CSS エディター","General":"一般","Updates":"更新","Sharing":"共有","Diagnostics":"診断","Language":"言語","Current version":"現在のバージョン","Settings Backup & Language":"設定バックアップと言語","Settings import/export":"設定のインポート・エクスポート","Export settings":"設定を書き出す","Import settings":"設定を読み込む","Reset to Default":"初期設定に戻す","Cancel":"キャンセル","Apply":"適用","Changes preview instantly":"変更をすぐにプレビュー","Customize your game experience":"ゲーム体験をカスタマイズ","Search settings":"設定を検索","No matching settings. Try another term.":"見つかりません。別の単語を試してください。","FPS Limiter":"FPS 上限","Unlimited / Native":"無制限 / 標準","Activate Unlimited FPS":"無制限 FPS を有効化","Enable experimental unlock":"実験的解除を有効化","Experimental Unlimited FPS (Chromium)":"実験的な無制限 FPS","Restart KS Client now":"KS Client を再起動","FPS unlock verification":"FPS 制限解除の確認","Observed browser animation rate":"ブラウザー描画頻度","Low":"低","Medium":"中","High":"高","Balanced":"バランス","High Performance":"高パフォーマンス","Low Latency Mode":"低遅延モード","UI Animations":"UI アニメーション","Show FPS":"FPS を表示","Custom Crosshair":"カスタムクロスヘア","Enable custom crosshair":"クロスヘアを有効化","Crosshair color":"クロスヘアの色","Shape":"形","Size":"サイズ","Color":"色","Opacity":"不透明度","Brightness":"明るさ","Contrast":"コントラスト","Saturation":"彩度","Warmth":"暖かさ","Optional break reminder":"休憩リマインダー","Client theme":"クライアントのテーマ","Color palette":"カラーパレット","Background color":"背景色","Text color":"文字色","Font family":"フォント","Menu animations":"メニューアニメーション","Automatic updates":"自動更新","Check for updates":"更新を確認","Install update & restart":"更新をインストールして再起動","Automatically check for updates":"自動更新チェック","Download updates automatically":"更新を自動ダウンロード","Update channel":"更新チャンネル","Borderless fullscreen":"ボーダーレス全画面","Toggle fullscreen · F11":"全画面切り替え · F11","Open log folder":"ログフォルダーを開く"}};
  Object.assign(extraLocales.de,{
    "No extra load": "Keine Mehrbelastung",
    "Low to medium": "Gering bis mittel",
    "Moderate load": "Mittel",
    "High load": "Hoch",
    "Very high": "Sehr hoch",
    "Estimated GPU load": "Geschätzte GPU-Last",
    "Base resolution before supersampling. More pixels increase GPU load.": "Grundauflösung vor dem Supersampling. Mehr Pixel erhöhen die GPU-Last.",
    "Lowers the base when FPS stays low.": "Senkt die Grundauflösung bei anhaltend niedrigen FPS.",
    "Uses the physical window size.": "Verwendet die tatsächliche Fenstergröße.",
    "Faster, less fine detail.": "Mehr Leistung, weniger feine Details.",
    "Balanced detail and speed.": "Gute Balance zwischen Details und Leistung.",
    "Finer detail than 1080p.": "Feinere Details als bei 1080p.",
    "Four times the pixels of 1080p.": "Viermal so viele Pixel wie bei 1080p.",
    "Supersampling": "Supersampling",
    "Renders the match above the chosen base, then fits it to the screen. 1080p at 200% renders at 4K. Limited to about 16.8 MP.": "Rendert über der gewählten Auflösung und passt das Bild an den Bildschirm an. 1080p bei 200 % ergibt 4K. Obergrenze ca. 16,8 Megapixel.",
    "Use the base resolution.": "Grundauflösung beibehalten.",
    "Slightly smoother edges · 1.56× pixels": "Glattere Kanten · 1,56× so viele Pixel",
    "More detail · 2.25× pixels": "Mehr Details · 2,25× so viele Pixel",
    "Finer small objects · 3.06× pixels": "Feinere kleine Objekte · 3,06× so viele Pixel",
    "Maximum detail · 4× pixels": "Maximale Details · 4× so viele Pixel",
    "Smooth edges": "Kantenglättung",
    "MSAA samples each pixel at several points while drawing the map, players, hands and weapons. Best for 3D outlines.": "MSAA prüft beim Zeichnen mehrere Punkte pro Pixel. Es glättet 3D-Konturen von Karte, Spielern, Händen und Waffen.",
    "TAA detail sharpening": "TAA-Detailschärfung",
    "CAS is selected. Turn it off to adjust TAA sharpening.": "CAS ist ausgewählt. Deaktiviere CAS, um die TAA-Schärfung anzupassen.",
    "Restart KS Client to activate TAA and its sharpening.": "Starte KS Client neu, um TAA und seine Schärfung zu aktivieren.",
    "Inactive. Turn off No Texture to use LOD Bias.": "Inaktiv. Deaktiviere „Keine Texturen“, um den LOD-Bias zu nutzen.",
    "Inactive. Choose 2× or higher texture filtering to use LOD Bias.": "Inaktiv. Wähle mindestens 2× Texturfilterung für den LOD-Bias.",
    "Restart KS Client to activate filtered map textures.": "Starte KS Client neu, um die Texturfilterung der Karte zu aktivieren.",
    "Uses the closest supported sample count when needed.": "Falls nötig, wird die nächstmögliche unterstützte Abtastrate verwendet.",
    "Light smoothing for higher FPS.": "Leichte Glättung für höhere FPS.",
    "Recommended": "Empfohlen",
    "Balanced edge quality and speed.": "Gute Balance zwischen Kantenglättung und Leistung.",
    "Smoother silhouettes, more video memory.": "Glattere Konturen, höherer Grafikspeicherbedarf.",
    "Reduces shimmer in motion using past frames. Skips the first-person model to avoid trails.": "Verringert Flimmern in Bewegung mithilfe früherer Bilder. Die eigenen Hände und Waffen sind ausgenommen, um Schlieren zu vermeiden.",
    "Sharpens the map and players after TAA. 0% is off. Start at 25–40%. Strong sharpening can amplify shimmer.": "Schärft die Karte und Spieler nach TAA. 0 % deaktiviert die Schärfung. Starte mit 25–40 %. Starke Schärfung kann Flimmern verstärken.",
    "Adaptive sharpening (CAS)": "Adaptive Schärfung (CAS)",
    "Enhances soft detail after smoothing, including on weapons. Replaces TAA sharpening.": "Hebt weiche Details nach der Glättung hervor, auch an Waffen. Ersetzt die TAA-Schärfung.",
    "CAS strength": "CAS-Stärke",
    "0% preserves the image. Try 25–40% first. Strong sharpening can create halos.": "Bei 0 % bleibt das Bild unverändert. Starte mit 25–40 %. Übermäßiges Schärfen kann helle Säume erzeugen.",
    "Preserves detail at oblique angles. Reload Kirka after changing the filter.": "Erhält Details auf schrägen Flächen. Lade Kirka nach Änderungen neu.",
    "Keep the game’s own filtering.": "Verwendet den Filter des Spiels.",
    "Light filtering for nearby surfaces.": "Leichte Filterung naher Flächen.",
    "Clearer floors at an angle.": "Klarere Böden bei schräger Sicht.",
    "More detail at steep angles.": "Mehr Details bei flachen Blickwinkeln.",
    "Most detail on distant angled surfaces.": "Maximale Details auf entfernten, schrägen Flächen.",
    "Reduces shimmer on distant floors and slanted walls. Higher values look softer. Leaves close-up textures and cutouts unchanged.": "Verringert Flimmern auf entfernten Böden und schrägen Wänden. Höhere Werte wirken weicher. Nahe Texturen, Blätter und Gitter bleiben unverändert.",
    "Original level of detail.": "Ursprünglicher Detailgrad.",
    "Mild shimmer reduction, sharp detail.": "Weniger Flimmern bei scharfen Details.",
    "Stronger shimmer reduction.": "Stärkere Flimmerreduktion.",
    "Steadier, slightly softer distant textures.": "Ruhigere, etwas weichere Texturen in der Ferne.",
    "Strongest smoothing. Distant detail may blur.": "Stärkste Glättung. Entfernte Details können unscharf wirken.",
    "Change No Texture from the lobby.": "Ändere die Option „Keine Texturen“ in der Lobby."
  });
  Object.assign(hu,{
    'Reset to Default':'Alapértékek visszaállítása',
    'Cancel':'Mégse','Apply':'Alkalmaz',
    'Changes preview instantly':'A változások azonnal látszanak',
    'Customize your game experience':'Szabd személyre a játékélményt',
    'Search settings':'Beállítások keresése',
    'SETTINGS':'BEÁLLÍTÁSOK',
    'No matching settings. Try another term.':'Nincs találat. Próbálj másik kifejezést.'
  });
  const unlimitedRestartNote = "If you turn off Unlimited FPS or change the FPS limit, restart KS Client when you enable Unlimited FPS again. The game will restart with the client.";
  Object.assign(extraLocales.hi ??= {}, {
    "Settings": "सेटिंग्स",
    "SETTINGS": "सेटिंग्स",
    "KS Client Settings": "KS Client सेटिंग्स",
    "Open KS Client settings": "KS Client सेटिंग्स खोलें",
    "Close Settings": "सेटिंग्स बंद करें",
    "Customize your game experience": "अपने गेम का अनुभव बदलें",
    "Graphics": "ग्राफ़िक्स",
    "Display": "डिस्प्ले",
    "Gameplay": "गेमप्ले",
    "Workshop": "वर्कशॉप",
    "Controls": "नियंत्रण",
    "Interface": "इंटरफ़ेस",
    "Advanced": "उन्नत",
    "Performance": "प्रदर्शन",
    "Frame Stability": "फ़्रेम स्थिरता",
    "Browser Graphics": "ब्राउज़र ग्राफ़िक्स",
    "Browser GPU Info": "ब्राउज़र GPU जानकारी",
    "Eye Comfort": "आँखों की सुविधा",
    "Crosshair": "निशाना",
    "Game Integration": "गेम एकीकरण",
    "Lobby": "लॉबी",
    "Friends & Profiles": "दोस्त और प्रोफ़ाइल",
    "Weapon Studio": "हथियार स्टूडियो",
    "Resource Swapper": "संसाधन बदलें",
    "Plugins": "प्लगइन",
    "Inventory & Market": "इन्वेंट्री और बाज़ार",
    "Browser Controls": "ब्राउज़र नियंत्रण",
    "Appearance": "दिखावट",
    "Resources": "संसाधन",
    "CSS Editor": "CSS संपादक",
    "General": "सामान्य",
    "Updates": "अपडेट",
    "Sharing": "साझाकरण",
    "Diagnostics": "निदान",
    "Display language": "इंटरफ़ेस की भाषा",
    "Choose the KS Client interface language. Some advanced text remains in English.": "KS Client की भाषा चुनें। कुछ उन्नत विकल्प अंग्रेज़ी में हैं।",
    "Client HUD & Style": "क्लाइंट HUD और शैली",
    "Choose which KS Client widgets appear over the game.": "गेम पर दिखने वाले KS Client विजेट चुनें।",
    "Client HUD enabled": "क्लाइंट HUD चालू",
    "Show KS Client badge": "KS Client बैज दिखाएँ",
    "Reduce client animations": "क्लाइंट ऐनिमेशन कम करें",
    "Minimal HUD": "न्यूनतम HUD",
    "Search settings": "सेटिंग्स खोजें",
    "No matching settings. Try another term.": "कोई सेटिंग नहीं मिली। दूसरा शब्द आज़माएँ।",
    "Reset to Default": "डिफ़ॉल्ट पर रीसेट करें",
    "Cancel": "रद्द करें",
    "Apply": "लागू करें",
    "Changes preview instantly": "बदलाव तुरंत दिखाई देते हैं",
    "FPS Limiter": "FPS सीमा",
    "Unlimited / Native": "असीमित / मूल",
    "Activate Unlimited FPS": "असीमित FPS सक्रिय करें",
    "Enable experimental unlock": "प्रयोगात्मक अनलॉक चालू करें",
    "Experimental Unlimited FPS (Chromium)": "प्रयोगात्मक असीमित FPS (Chromium)",
    "Restart KS Client now": "KS Client अभी पुनः शुरू करें",
    "Restart and apply changes?": "पुनः शुरू करके बदलाव लागू करें?",
    "Show FPS counter": "FPS काउंटर दिखाएँ",
    "Low": "कम",
    "Medium": "मध्यम",
    "High": "उच्च",
    "Custom Crosshair": "कस्टम निशाना",
    "Enable custom crosshair": "कस्टम निशाना चालू करें",
    "Check for updates": "अपडेट जाँचें",
    "Install update & restart": "अपडेट लगाएँ और पुनः शुरू करें",
    "Automatic updates": "स्वचालित अपडेट",
    "Current version": "वर्तमान संस्करण",
    "Settings Backup": "सेटिंग्स बैकअप",
    "Settings import/export": "सेटिंग्स आयात/निर्यात",
    "Export settings": "सेटिंग्स निर्यात करें",
    "Import settings": "सेटिंग्स आयात करें",
    [unlimitedRestartNote]: "असीमित FPS बंद करने या सीमा बदलने के बाद उसे फिर चालू करें तो KS Client पुनः शुरू करें। गेम भी पुनः शुरू होगा।",
  });
  Object.assign(extraLocales.bn ??= {}, {
    "Settings": "সেটিংস",
    "SETTINGS": "সেটিংস",
    "KS Client Settings": "KS Client সেটিংস",
    "Open KS Client settings": "KS Client সেটিংস খুলুন",
    "Close Settings": "সেটিংস বন্ধ করুন",
    "Customize your game experience": "আপনার গেমের অভিজ্ঞতা সাজান",
    "Graphics": "গ্রাফিক্স",
    "Display": "ডিসপ্লে",
    "Gameplay": "গেমপ্লে",
    "Workshop": "ওয়ার্কশপ",
    "Controls": "নিয়ন্ত্রণ",
    "Interface": "ইন্টারফেস",
    "Advanced": "উন্নত",
    "Performance": "পারফরম্যান্স",
    "Frame Stability": "ফ্রেমের স্থিতিশীলতা",
    "Browser Graphics": "ব্রাউজারের গ্রাফিক্স",
    "Browser GPU Info": "ব্রাউজারের GPU তথ্য",
    "Eye Comfort": "চোখের আরাম",
    "Crosshair": "ক্রসহেয়ার",
    "Game Integration": "গেম ইন্টিগ্রেশন",
    "Lobby": "লবি",
    "Friends & Profiles": "বন্ধু ও প্রোফাইল",
    "Weapon Studio": "অস্ত্র স্টুডিও",
    "Resource Swapper": "রিসোর্স বদল",
    "Plugins": "প্লাগইন",
    "Inventory & Market": "ইনভেন্টরি ও বাজার",
    "Browser Controls": "ব্রাউজার নিয়ন্ত্রণ",
    "Appearance": "চেহারা",
    "Resources": "রিসোর্স",
    "CSS Editor": "CSS সম্পাদক",
    "General": "সাধারণ",
    "Updates": "আপডেট",
    "Sharing": "শেয়ারিং",
    "Diagnostics": "ডায়াগনস্টিকস",
    "Display language": "ইন্টারফেসের ভাষা",
    "Choose the KS Client interface language. Some advanced text remains in English.": "KS Client-এর ভাষা বেছে নিন। কিছু উন্নত লেখা ইংরেজিতে থাকবে।",
    "Client HUD & Style": "ক্লায়েন্ট HUD ও স্টাইল",
    "Choose which KS Client widgets appear over the game.": "গেমের উপরে কোন KS Client উইজেট দেখাবে তা বেছে নিন।",
    "Client HUD enabled": "ক্লায়েন্ট HUD চালু",
    "Show KS Client badge": "KS Client ব্যাজ দেখান",
    "Reduce client animations": "ক্লায়েন্টের অ্যানিমেশন কমান",
    "Minimal HUD": "ন্যূনতম HUD",
    "Search settings": "সেটিংস অনুসন্ধান করুন",
    "No matching settings. Try another term.": "কোনো সেটিংস মেলেনি। অন্য শব্দ দিয়ে চেষ্টা করুন।",
    "Reset to Default": "ডিফল্টে ফিরিয়ে নিন",
    "Cancel": "বাতিল",
    "Apply": "প্রয়োগ করুন",
    "Changes preview instantly": "পরিবর্তন সঙ্গে সঙ্গে দেখা যায়",
    "FPS Limiter": "FPS সীমা",
    "Unlimited / Native": "সীমাহীন / নেটিভ",
    "Activate Unlimited FPS": "সীমাহীন FPS চালু করুন",
    "Enable experimental unlock": "পরীক্ষামূলক আনলক চালু করুন",
    "Experimental Unlimited FPS (Chromium)": "পরীক্ষামূলক সীমাহীন FPS (Chromium)",
    "Restart KS Client now": "এখনই KS Client পুনরায় চালু করুন",
    "Restart and apply changes?": "পুনরায় চালু করে পরিবর্তন প্রয়োগ করবেন?",
    "Show FPS counter": "FPS কাউন্টার দেখান",
    "Low": "নিম্ন",
    "Medium": "মাঝারি",
    "High": "উচ্চ",
    "Custom Crosshair": "কাস্টম ক্রসহেয়ার",
    "Enable custom crosshair": "কাস্টম ক্রসহেয়ার চালু করুন",
    "Check for updates": "আপডেট খুঁজুন",
    "Install update & restart": "আপডেট ইনস্টল করে আবার চালু করুন",
    "Automatic updates": "স্বয়ংক্রিয় আপডেট",
    "Current version": "বর্তমান সংস্করণ",
    "Settings Backup": "সেটিংস ব্যাকআপ",
    "Settings import/export": "সেটিংস আমদানি/রপ্তানি",
    "Export settings": "সেটিংস রপ্তানি করুন",
    "Import settings": "সেটিংস আমদানি করুন",
    [unlimitedRestartNote]: "সীমাহীন FPS বন্ধ করার বা সীমা পরিবর্তন করার পর আবার চালু করলে KS Client পুনরায় চালু করুন। গেমটিও পুনরায় চালু হবে।",
  });
  Object.assign(extraLocales.id ??= {}, {
    "Settings": "Pengaturan",
    "SETTINGS": "PENGATURAN",
    "KS Client Settings": "Pengaturan KS Client",
    "Open KS Client settings": "Buka pengaturan KS Client",
    "Close Settings": "Tutup pengaturan",
    "Customize your game experience": "Sesuaikan pengalaman bermain",
    "Graphics": "Grafis",
    "Display": "Tampilan",
    "Gameplay": "Permainan",
    "Workshop": "Lokakarya",
    "Controls": "Kontrol",
    "Interface": "Antarmuka",
    "Advanced": "Lanjutan",
    "Performance": "Performa",
    "Frame Stability": "Stabilitas frame",
    "Browser Graphics": "Grafis browser",
    "Browser GPU Info": "Info GPU browser",
    "Eye Comfort": "Kenyamanan mata",
    "Crosshair": "Bidikan",
    "Game Integration": "Integrasi game",
    "Lobby": "Lobi",
    "Friends & Profiles": "Teman dan profil",
    "Weapon Studio": "Studio senjata",
    "Resource Swapper": "Pengganti aset",
    "Plugins": "Plugin",
    "Inventory & Market": "Inventaris dan pasar",
    "Browser Controls": "Kontrol browser",
    "Appearance": "Penampilan",
    "Resources": "Aset",
    "CSS Editor": "Editor CSS",
    "General": "Umum",
    "Updates": "Pembaruan",
    "Sharing": "Berbagi",
    "Diagnostics": "Diagnostik",
    "Display language": "Bahasa antarmuka",
    "Choose the KS Client interface language. Some advanced text remains in English.": "Pilih bahasa KS Client. Sebagian teks lanjutan tetap dalam bahasa Inggris.",
    "Client HUD & Style": "HUD dan gaya klien",
    "Choose which KS Client widgets appear over the game.": "Pilih widget KS Client yang tampil di atas game.",
    "Client HUD enabled": "Aktifkan HUD klien",
    "Show KS Client badge": "Tampilkan lencana KS Client",
    "Reduce client animations": "Kurangi animasi klien",
    "Minimal HUD": "HUD minimal",
    "Search settings": "Cari pengaturan",
    "No matching settings. Try another term.": "Tidak ada pengaturan yang cocok. Coba kata lain.",
    "Reset to Default": "Atur ulang ke default",
    "Cancel": "Batal",
    "Apply": "Terapkan",
    "Changes preview instantly": "Pratinjau perubahan langsung",
    "FPS Limiter": "Pembatas FPS",
    "Unlimited / Native": "Tanpa batas / bawaan",
    "Activate Unlimited FPS": "Aktifkan FPS tanpa batas",
    "Enable experimental unlock": "Aktifkan pembuka batas eksperimental",
    "Experimental Unlimited FPS (Chromium)": "FPS tanpa batas eksperimental (Chromium)",
    "Restart KS Client now": "Mulai ulang KS Client sekarang",
    "Restart and apply changes?": "Mulai ulang dan terapkan perubahan?",
    "Show FPS counter": "Tampilkan penghitung FPS",
    "Low": "Rendah",
    "Medium": "Sedang",
    "High": "Tinggi",
    "Custom Crosshair": "Bidikan kustom",
    "Enable custom crosshair": "Aktifkan bidikan kustom",
    "Check for updates": "Periksa pembaruan",
    "Install update & restart": "Instal pembaruan dan mulai ulang",
    "Automatic updates": "Pembaruan otomatis",
    "Current version": "Versi saat ini",
    "Settings Backup": "Cadangan pengaturan",
    "Settings import/export": "Impor atau ekspor pengaturan",
    "Export settings": "Ekspor pengaturan",
    "Import settings": "Impor pengaturan",
    [unlimitedRestartNote]: "Jika FPS tanpa batas diaktifkan kembali setelah dinonaktifkan atau setelah batas diubah, mulai ulang KS Client. Game juga akan dimulai ulang.",
  });
  Object.assign(extraLocales.ko ??= {}, {
    "Settings": "설정",
    "SETTINGS": "설정",
    "KS Client Settings": "KS Client 설정",
    "Open KS Client settings": "KS Client 설정 열기",
    "Close Settings": "설정 닫기",
    "Customize your game experience": "게임 환경을 맞춤 설정하세요",
    "Graphics": "그래픽",
    "Display": "디스플레이",
    "Gameplay": "게임 플레이",
    "Workshop": "워크숍",
    "Controls": "조작",
    "Interface": "인터페이스",
    "Advanced": "고급",
    "Performance": "성능",
    "Frame Stability": "프레임 안정성",
    "Browser Graphics": "브라우저 그래픽",
    "Browser GPU Info": "브라우저 GPU 정보",
    "Eye Comfort": "눈 편안함",
    "Crosshair": "조준점",
    "Game Integration": "게임 연동",
    "Lobby": "로비",
    "Friends & Profiles": "친구 및 프로필",
    "Weapon Studio": "무기 스튜디오",
    "Resource Swapper": "리소스 교체",
    "Plugins": "플러그인",
    "Inventory & Market": "보관함 및 시장",
    "Browser Controls": "브라우저 조작",
    "Appearance": "외관",
    "Resources": "리소스",
    "CSS Editor": "CSS 편집기",
    "General": "일반",
    "Updates": "업데이트",
    "Sharing": "공유",
    "Diagnostics": "진단",
    "Display language": "표시 언어",
    "Choose the KS Client interface language. Some advanced text remains in English.": "KS Client 언어를 선택하세요. 일부 고급 설정은 영어로 표시됩니다.",
    "Client HUD & Style": "클라이언트 HUD 및 스타일",
    "Choose which KS Client widgets appear over the game.": "게임 화면에 표시할 KS Client 위젯을 선택하세요.",
    "Client HUD enabled": "클라이언트 HUD 사용",
    "Show KS Client badge": "KS Client 배지 표시",
    "Reduce client animations": "클라이언트 애니메이션 줄이기",
    "Minimal HUD": "간소화된 HUD",
    "Search settings": "설정 검색",
    "No matching settings. Try another term.": "일치하는 설정이 없습니다. 다른 검색어를 입력하세요.",
    "Reset to Default": "기본값으로 재설정",
    "Cancel": "취소",
    "Apply": "적용",
    "Changes preview instantly": "변경 사항 즉시 미리 보기",
    "FPS Limiter": "FPS 제한",
    "Unlimited / Native": "무제한 / 기본값",
    "Activate Unlimited FPS": "무제한 FPS 활성화",
    "Enable experimental unlock": "실험적 제한 해제 사용",
    "Experimental Unlimited FPS (Chromium)": "실험적 무제한 FPS (Chromium)",
    "Restart KS Client now": "지금 KS Client 다시 시작",
    "Restart and apply changes?": "다시 시작하고 변경 사항을 적용할까요?",
    "Show FPS counter": "FPS 표시",
    "Low": "낮음",
    "Medium": "중간",
    "High": "높음",
    "Custom Crosshair": "사용자 지정 조준점",
    "Enable custom crosshair": "사용자 지정 조준점 사용",
    "Check for updates": "업데이트 확인",
    "Install update & restart": "업데이트 설치 후 다시 시작",
    "Automatic updates": "자동 업데이트",
    "Current version": "현재 버전",
    "Settings Backup": "설정 백업",
    "Settings import/export": "설정 가져오기/내보내기",
    "Export settings": "설정 내보내기",
    "Import settings": "설정 가져오기",
    [unlimitedRestartNote]: "무제한 FPS를 끄거나 제한을 변경한 뒤 다시 켜면 KS Client를 재시작하세요. 게임도 함께 재시작됩니다.",
  });
  Object.assign(extraLocales.tr ??= {}, {
    "Settings": "Ayarlar",
    "SETTINGS": "AYARLAR",
    "KS Client Settings": "KS Client Ayarları",
    "Open KS Client settings": "KS Client ayarlarını aç",
    "Close Settings": "Ayarları kapat",
    "Customize your game experience": "Oyun deneyimini özelleştir",
    "Graphics": "Grafik",
    "Display": "Ekran",
    "Gameplay": "Oynanış",
    "Workshop": "Atölye",
    "Controls": "Kontroller",
    "Interface": "Arayüz",
    "Advanced": "Gelişmiş",
    "Performance": "Performans",
    "Frame Stability": "Kare kararlılığı",
    "Browser Graphics": "Tarayıcı grafikleri",
    "Browser GPU Info": "Tarayıcı GPU bilgisi",
    "Eye Comfort": "Göz konforu",
    "Crosshair": "Nişangâh",
    "Game Integration": "Oyun entegrasyonu",
    "Lobby": "Lobi",
    "Friends & Profiles": "Arkadaşlar ve profiller",
    "Weapon Studio": "Silah stüdyosu",
    "Resource Swapper": "Kaynak değiştirici",
    "Plugins": "Eklentiler",
    "Inventory & Market": "Envanter ve pazar",
    "Browser Controls": "Tarayıcı kontrolleri",
    "Appearance": "Görünüm",
    "Resources": "Kaynaklar",
    "CSS Editor": "CSS düzenleyici",
    "General": "Genel",
    "Updates": "Güncellemeler",
    "Sharing": "Paylaşım",
    "Diagnostics": "Tanılama",
    "Display language": "Arayüz dili",
    "Choose the KS Client interface language. Some advanced text remains in English.": "KS Client dilini seçin. Bazı gelişmiş açıklamalar İngilizce kalır.",
    "Client HUD & Style": "İstemci HUD'u ve stil",
    "Choose which KS Client widgets appear over the game.": "Oyunun üzerinde görünecek KS Client araçlarını seçin.",
    "Client HUD enabled": "İstemci HUD'u etkin",
    "Show KS Client badge": "KS Client rozetini göster",
    "Reduce client animations": "İstemci animasyonlarını azalt",
    "Minimal HUD": "Sade HUD",
    "Search settings": "Ayarlarda ara",
    "No matching settings. Try another term.": "Eşleşen ayar yok. Başka bir sözcük deneyin.",
    "Reset to Default": "Varsayılana sıfırla",
    "Cancel": "İptal",
    "Apply": "Uygula",
    "Changes preview instantly": "Değişiklikleri anında önizle",
    "FPS Limiter": "FPS sınırlayıcı",
    "Unlimited / Native": "Sınırsız / Yerel",
    "Activate Unlimited FPS": "Sınırsız FPS'yi etkinleştir",
    "Enable experimental unlock": "Deneysel kilit açmayı etkinleştir",
    "Experimental Unlimited FPS (Chromium)": "Deneysel sınırsız FPS (Chromium)",
    "Restart KS Client now": "KS Client'ı şimdi yeniden başlat",
    "Restart and apply changes?": "Yeniden başlatıp değişiklikler uygulansın mı?",
    "Show FPS counter": "FPS sayacını göster",
    "Low": "Düşük",
    "Medium": "Orta",
    "High": "Yüksek",
    "Custom Crosshair": "Özel nişangâh",
    "Enable custom crosshair": "Özel nişangâhı etkinleştir",
    "Check for updates": "Güncellemeleri denetle",
    "Install update & restart": "Güncellemeyi yükle ve yeniden başlat",
    "Automatic updates": "Otomatik güncellemeler",
    "Current version": "Geçerli sürüm",
    "Settings Backup": "Ayar yedeği",
    "Settings import/export": "Ayarları içe/dışa aktar",
    "Export settings": "Ayarları dışa aktar",
    "Import settings": "Ayarları içe aktar",
    [unlimitedRestartNote]: "Sınırsız FPS'yi kapattıktan veya sınırı değiştirdikten sonra yeniden açarsan KS Client'ı yeniden başlat. Oyun da yeniden başlar.",
  });
  Object.assign(hu, {
    "Display language": "Felület nyelve",
    "Choose the KS Client interface language. Some advanced text remains in English.": "Válaszd ki a KS Client nyelvét. Néhány speciális szöveg angolul marad.",
    "Settings Backup": "Beállításmentés",
    [unlimitedRestartNote]: "A korlátlan FPS kikapcsolása vagy a limit módosítása után indítsd újra a KS Clientet, amikor visszakapcsolod a korlátlan módot. A játék a klienssel együtt újraindul.",
  });
  Object.assign(extraLocales.de ??= {}, {
    "Display language": "Anzeigesprache",
    "Choose the KS Client interface language. Some advanced text remains in English.": "Wähle die Sprache des KS Client. Einige erweiterte Texte bleiben auf Englisch.",
    "Settings Backup": "Einstellungssicherung",
    [unlimitedRestartNote]: "Wenn du Unlimited FPS wieder aktivierst, nachdem du es deaktiviert oder das Limit geändert hast, starte KS Client neu. Das Spiel startet dabei ebenfalls neu.",
  });
  Object.assign(extraLocales.fr ??= {}, {
    "Display language": "Langue d’affichage",
    "Choose the KS Client interface language. Some advanced text remains in English.": "Choisis la langue de KS Client. Certains textes avancés restent en anglais.",
    "Settings Backup": "Sauvegarde des paramètres",
    [unlimitedRestartNote]: "Si tu réactives les FPS illimités après les avoir désactivés ou après avoir modifié la limite, redémarre KS Client. Le jeu redémarrera aussi.",
  });
  Object.assign(extraLocales.es ??= {}, {
    "Display language": "Idioma de la interfaz",
    "Choose the KS Client interface language. Some advanced text remains in English.": "Elige el idioma de KS Client. Algunos textos avanzados siguen en inglés.",
    "Settings Backup": "Copia de seguridad de ajustes",
    [unlimitedRestartNote]: "Si vuelves a activar los FPS ilimitados después de desactivarlos o cambiar el límite, reinicia KS Client. El juego también se reiniciará.",
  });
  Object.assign(extraLocales.pt ??= {}, {
    "Display language": "Idioma da interface",
    "Choose the KS Client interface language. Some advanced text remains in English.": "Escolhe o idioma do KS Client. Alguns textos avançados permanecem em inglês.",
    "Settings Backup": "Cópia das definições",
    [unlimitedRestartNote]: "Se voltares a ativar os FPS ilimitados após os desativares ou alterares o limite, reinicia o KS Client. O jogo também será reiniciado.",
  });
  Object.assign(extraLocales.it ??= {}, {
    "Display language": "Lingua di visualizzazione",
    "Choose the KS Client interface language. Some advanced text remains in English.": "Scegli la lingua di KS Client. Alcuni testi avanzati rimangono in inglese.",
    "Settings Backup": "Backup delle impostazioni",
    [unlimitedRestartNote]: "Se riattivi gli FPS illimitati dopo averli disattivati o dopo aver modificato il limite, riavvia KS Client. Anche il gioco verrà riavviato.",
  });
  Object.assign(extraLocales.ru ??= {}, {
    "Display language": "Язык интерфейса",
    "Choose the KS Client interface language. Some advanced text remains in English.": "Выберите язык KS Client. Некоторые расширенные настройки описаны по-английски.",
    "Settings Backup": "Резервная копия настроек",
    [unlimitedRestartNote]: "Если вы снова включаете неограниченный FPS после отключения или изменения лимита, перезапустите KS Client. Игра тоже перезапустится.",
  });
  Object.assign(extraLocales.zh ??= {}, {
    "Display language": "界面语言",
    "Choose the KS Client interface language. Some advanced text remains in English.": "选择 KS Client 的界面语言。部分高级设置仍以英语显示。",
    "Settings Backup": "设置备份",
    [unlimitedRestartNote]: "关闭无限帧率或更改帧率上限后，若重新启用无限帧率，请重启 KS Client。游戏会一同重启。",
  });
  Object.assign(extraLocales.ja ??= {}, {
    "Display language": "表示言語",
    "Choose the KS Client interface language. Some advanced text remains in English.": "KS Client の言語を選択します。一部の詳細設定は英語で表示されます。",
    "Settings Backup": "設定のバックアップ",
    [unlimitedRestartNote]: "無制限 FPS をオフにしたり上限を変更したりした後で再び有効にする場合は、KS Client を再起動してください。ゲームも再起動します。",
  });
  Object.assign(hu,{
    "No extra load": "nincs többlet",
    "Low to medium": "alacsony–közepes",
    "Moderate load": "közepes",
    "High load": "magas",
    "Very high": "nagyon magas",
    "Estimated GPU load": "Becsült GPU-terhelés",
    "Base resolution before supersampling. More pixels increase GPU load.": "A túlmintavételezés alapja. Nagyobb felbontásnál több képpontot rajzol a videokártya.",
    "Lowers the base when FPS stays low.": "Tartósan alacsony FPS-nél csökkenti az alapfelbontást.",
    "Uses the physical window size.": "A játékablak fizikai méretét használja.",
    "Faster, less fine detail.": "Gyorsabb, kevesebb apró részlettel.",
    "Balanced detail and speed.": "Jó egyensúly a részletesség és a sebesség között.",
    "Finer detail than 1080p.": "Finomabb részletek, mint 1080p-n.",
    "Four times the pixels of 1080p.": "Az 1080p képpontszámának négyszerese.",
    "Supersampling": "Túlmintavételezés",
    "Renders the match above the chosen base, then fits it to the screen. 1080p at 200% renders at 4K. Limited to about 16.8 MP.": "A játék a kiválasztott felbontás többszörösén rajzol, majd a képernyőhöz igazítja a képet. Az 1080p 200%-on 4K-t ad. A felső határ kb. 16,8 megapixel.",
    "Use the base resolution.": "Az alapfelbontás marad.",
    "Slightly smoother edges · 1.56× pixels": "Simább élek · 1,56× annyi képpont",
    "More detail · 2.25× pixels": "Több részlet · 2,25× annyi képpont",
    "Finer small objects · 3.06× pixels": "Részletesebb apró tárgyak · 3,06× annyi képpont",
    "Maximum detail · 4× pixels": "Maximális részletesség · 4× annyi képpont",
    "Smooth edges": "Élsimítás",
    "MSAA samples each pixel at several points while drawing the map, players, hands and weapons. Best for 3D outlines.": "Az MSAA rajzolás közben képpontonként több pontot vizsgál. A pálya, a játékosok, a kéz és a fegyver körvonalait simítja.",
    "TAA detail sharpening": "TAA részletélesítés",
    "CAS is selected. Turn it off to adjust TAA sharpening.": "A CAS van kiválasztva. Kapcsold ki a TAA saját élesítésének beállításához.",
    "Restart KS Client to activate TAA and its sharpening.": "A TAA és a hozzá tartozó élesítés az újraindítás után működik.",
    "Inactive. Turn off No Texture to use LOD Bias.": "Inaktív. A LOD Bias használatához kapcsold ki a No Texture módot.",
    "Inactive. Choose 2× or higher texture filtering to use LOD Bias.": "Inaktív. A LOD Bias használatához válassz legalább 2×-es textúraszűrést.",
    "Restart KS Client to activate filtered map textures.": "A pálya textúraszűrése újraindítás után lép életbe.",
    "Uses the closest supported sample count when needed.": "Ha a kért szint nem érhető el, a kliens támogatott mintaszámot használ.",
    "Light smoothing for higher FPS.": "Enyhe simítás a magasabb FPS érdekében.",
    "Recommended": "Ajánlott",
    "Balanced edge quality and speed.": "Jó egyensúly az élsimítás és a sebesség között.",
    "Smoother silhouettes, more video memory.": "Simább körvonalak, nagyobb videomemória-igény.",
    "Reduces shimmer in motion using past frames. Skips the first-person model to avoid trails.": "Korábbi képkockákkal csökkenti a vibrálást mozgás közben. A saját kéz és fegyver kimarad, hogy ne hagyjon szellemképet.",
    "Sharpens the map and players after TAA. 0% is off. Start at 25–40%. Strong sharpening can amplify shimmer.": "A TAA után élesíti a pályát és a játékosokat. 0%-on kikapcsol. Kezdetnek 25–40% ajánlott. Túl magas értéknél erősödhet a vibrálás.",
    "Adaptive sharpening (CAS)": "Adaptív képélesítés (CAS)",
    "Enhances soft detail after smoothing, including on weapons. Replaces TAA sharpening.": "Élsimítás után kiemeli az elmosódott részleteket a fegyveren is. Kiváltja a TAA saját élesítését.",
    "CAS strength": "A CAS erőssége",
    "0% preserves the image. Try 25–40% first. Strong sharpening can create halos.": "0%-on változatlan a kép. Kezdetnek 25–40% ajánlott. Túl erős élesítésnél fényudvar jelenhet meg.",
    "Preserves detail at oblique angles. Reload Kirka after changing the filter.": "Ferde szögből nézve is megőrzi a részleteket. Módosítás után töltsd újra a játékot.",
    "Keep the game’s own filtering.": "A Kirka saját szűrését használja.",
    "Light filtering for nearby surfaces.": "Enyhe szűrés a közeli felületeken.",
    "Clearer floors at an angle.": "Ferdén nézve is tisztább padló.",
    "More detail at steep angles.": "Több részlet lapos látószögnél.",
    "Most detail on distant angled surfaces.": "A legtöbb részlet távoli, ferdén látszó felületeken.",
    "Reduces shimmer on distant floors and slanted walls. Higher values look softer. Leaves close-up textures and cutouts unchanged.": "A távoli padló és a ferdén látszó falak vibrálását csökkenti. Nagyobb értéknél lágyabb a kép. A közeli textúrákat, leveleket és rácsokat változatlanul hagyja.",
    "Original level of detail.": "Eredeti részletesség.",
    "Mild shimmer reduction, sharp detail.": "Enyhe vibráláscsökkentés, éles részletek.",
    "Stronger shimmer reduction.": "Erősebb vibráláscsökkentés.",
    "Steadier, slightly softer distant textures.": "Nyugodtabb, kissé lágyabb távoli textúrák.",
    "Strongest smoothing. Distant detail may blur.": "Legerősebb simítás. A távoli részletek elmosódhatnak.",
    "Change No Texture from the lobby.": "A textúrák kikapcsolását a lobbyban állíthatod át."
  });
  const bundledLocales = window.__KS_LOCALES__ || {};
  delete window.__KS_LOCALES__;
  function formatText(message,...values) {
    return L(message).replace(/\{(\d+)\}/g,(token,index)=>values[index] ?? token);
  }
  const translatedStatusPrefixes = [
    'Import failed: ', 'Export failed: ', 'Update check failed: ', 'Download failed: ',
    'Installation could not start: ', 'Unsupported file or too large. Limit: ',
    'Unable to store the file: ', 'Unable to delete local file: ', 'Quick join: ',
    'Could not save: ', 'Could not save frame policy: ', 'Could not open swapper folder: ',
    'Cannot save workshop data: ', 'Plugin message: '
  ];
  function L(input) {return translate(input,state.language);}
  function translate(input,language) {
    const str=String(input ?? '');
    if(language==='en')return str;
    const v=str.trim();
    const bundled=bundledLocales[language];
    const key=v.replace(/\s+/g,' ');
    if(bundled && Object.hasOwn(bundled,key))return str.replace(v,()=>bundled[key]);
    if(bundled){
      const prefix=translatedStatusPrefixes.find(part=>v.startsWith(part));
      const localizedPrefix=prefix && bundled[prefix.trim()];
      if(localizedPrefix)return str.replace(v,()=>localizedPrefix+' '+v.slice(prefix.length));
    }
    if(language!=='hu') {
      const dict=extraLocales[language];
      return dict && Object.hasOwn(dict,v) ? str.replace(v,()=>dict[v]) : str;
    }
    if(Object.hasOwn(hu,v))return str.replace(v,()=>hu[v]);
    let m;
    if((m=/^Imported (\d+) settings\. Review Custom CSS before enabling it\.$/.exec(v)))
      return `${m[1]} beállítás importálva. Engedélyezés előtt ellenőrizd az egyedi CSS-t.`;
    if((m=/^Import failed: (.+)$/.exec(v)))return 'Sikertelen importálás: '+L(m[1]);
    if((m=/^Update check failed: (.+)$/.exec(v)))return 'Frissítéskeresési hiba: '+m[1];
    if((m=/^Download failed: (.+)$/.exec(v)))return 'Letöltési hiba: '+m[1];
    if((m=/^Installation could not start: (.+)$/.exec(v)))return 'A telepítés nem indítható: '+m[1];
    if((m=/^Unsupported file or too large\. Limit: (.+)$/.exec(v)))return 'Nem támogatott vagy túl nagy fájl. Korlát: '+m[1];
    if((m=/^Unable to store the file: (.+)$/.exec(v)))return 'A fájl nem menthető: '+m[1];
    if((m=/^Unable to delete local file: (.+)$/.exec(v)))return 'A helyi fájl nem törölhető: '+m[1];
    if((m=/^(.+) saved locally\.$/.exec(v)))return m[1]+' helyben elmentve.';
    return str;
  }
  function localizePanel(root) {
    if (!root || state.language === 'en') return;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    let node;
    while((node=walker.nextNode())) {
      const source=node.nodeValue.trim();
      if(source && !node.parentElement?.closest('code,pre,textarea,[translate=no]'))node.nodeValue=L(node.nodeValue);
    }
    for(const el of root.querySelectorAll('[placeholder],[aria-label],[title],img[alt]')) {
      for(const attr of ['placeholder','aria-label','title','alt']) {
        const v=el.getAttribute(attr);
        if(v && !el.closest('[translate=no]') && !(attr==='placeholder' && /^(?:\/\*|document\.)/.test(v)))el.setAttribute(attr,L(v));
      }
    }
  }
  function translateTab(tab) {
    if(tab==='Version History'&&state.language==='en')return 'Update History';
    if(tab==='Version History'&&state.language==='hu')return 'Frissítési előzmények';
    return L(sectionLabels[tab]||tab);
  }


  const releaseHistory = [
    {v:'1.1.18',stable:true,en:["Added 10 skins to the KS collection in the Skin Editor — Black Hole, Solar Flare, Frostbite, Dragon Soul, Void Walker, Blood Moon, Dark Matter, Supernova, Venom and God Slayer.","Added seven Japanese-inspired designs — Sakura, Oni, Ronin, Kitsune, Shinigami, Tokyo Nights and Great Wave. The original Sakura is still available as Sakura Classic.","Added eight more finishes — Whiteout, Obsidian, Carbon X, Royal Gold, Ice Chrome, Monochrome, Phantom and Blueprint.","Added 12 graphic skins — Glitch, Comic Boom, Origami, X-Ray, Aquarium, Circuit, Candy Rush, Graffiti, Doodle, Retro Arcade, Porcelain and Holographic. The original Circuit is now called Circuit Classic.","All 45 skins can be previewed, edited and saved.","Fixed a brief black flash that could hide the map and weapon while the HUD stayed visible with an FPS limit and anti-aliasing off."],hu:["10 új skin került a Skin szerkesztése menü KS kollekciójába — Black Hole, Solar Flare, Frostbite, Dragon Soul, Void Walker, Blood Moon, Dark Matter, Supernova, Venom és God Slayer.","Hét új japán ihletésű minta érkezett — Sakura, Oni, Ronin, Kitsune, Shinigami, Tokyo Nights és Great Wave. A korábbi Sakura a Sakura Classic nevet kapta.","Nyolc új felület és minta érkezett a kollekcióba — Whiteout, Obsidian, Carbon X, Royal Gold, Ice Chrome, Monochrome, Phantom és Blueprint.","12 új minta érkezett — Glitch, Comic Boom, Origami, X-Ray, Aquarium, Circuit, Candy Rush, Graffiti, Doodle, Retro Arcade, Porcelain és Holographic. A korábbi Circuit a Circuit Classic nevet kapta.","Mind a 45 skin előnézetben megtekinthető, szerkeszthető és menthető.","Javítottuk a rövid fekete villanást, amely FPS-korlát mellett, kikapcsolt élsimításnál eltüntethette a pályát és a fegyvert, miközben a HUD látható maradt."]},
    {v:'1.1.17',stable:true,en:["The Skin Editor now renders 3D previews at up to 2048 pixels and supports finer brush strokes on 2048 × 2048 textures.","All eleven KS Apex finishes now use higher-resolution artwork with smoother stripes, outlines and logos.","Weapon Studio keeps imported textures up to 2048 pixels. Older skins now align correctly with new high-resolution paint layers in previews and matches.","Fill connected colors on factory or custom skins, paint whole parts or individual faces, and mirror edits to the other side.","Paint animated RGB details and add stickers, your own images or text. Animation controls are always visible in the Skin Editor.","Brushes and shapes now support adjustable strength. Retracing a stroke keeps the selected opacity until you release the brush.","Choose from eleven fill patterns, including Camo, Digital Camo, Carbon and Tiger. Adjust the colors, scale and angle or generate matching shades automatically.","Try seven new finishes in the Skin Editor — Aurora, Wildfire, Sakura, Glacier, Viper, Circuit and Rally.","The Skin Editor now groups drawing, fills, stickers and image wrapping next to the integrated 3D preview. Export your design as a PNG or save an editable copy in My Skins.","Import PNG, JPEG or WebP weapon textures in the Skin Editor and save them in My Skins. Transparent paint layers keep the original weapon visible underneath.","Pattern fills and KS finish previews respond faster. Fixed a missing 3D preview when opening the editor as the lobby loads.","Weapon Studio is now between the Skin Editor and Sound Studio in Creative Studio. A skippable tutorial opens on your first visit. Select Tutorial in any of the three studios to replay its guide.","Settings now have a more compact layout, collapsible sections and direct search results for controls on the current page."],hu:["A skinszerkesztő 3D előnézete akár 2048 képpont széles. A 2048 × 2048 képpontos textúrákra finomabb ecsetvonásokkal rajzolhatsz.","Mind a tizenegy KS Apex minta részletesebb lett, simább csíkokkal, körvonalakkal és emblémákkal.","A Fegyverstúdió 2048 képpontig megőrzi az importált textúrák felbontását. A régebbi skinekre festett új réteg az előnézetben és meccs közben is a helyére kerül.","A gyári és a saját skineken is kitölthetsz összefüggő színeket, teljes alkatrészeket és külön felületeket. A festést a másik oldalra is tükrözheted.","Az új RGB festék mellett matricákat, saját képeket és feliratokat is használhatsz. Az animáció beállításai mindig láthatók a szerkesztőben.","Állítható a festés erőssége. Egy ecsetvonáson belül akkor is megmarad a választott fedés, ha többször áthúzod ugyanazt a részt.","Tizenegy kitöltési minta közül választhatsz, köztük terepminta, digitális terepminta, karbon és tigriscsíkok. A színek, a méret és a szög állíthatók, az árnyalatokat a szerkesztő is kiválaszthatja.","Hét új skin érhető el a szerkesztőben — Aurora, Wildfire, Sakura, Glacier, Viper, Circuit és Rally.","A rajzolás, kitöltés, matricázás és képfelhelyezés külön fület kapott a beépített 3D előnézet mellett. A mintát PNG-ként exportálhatod, a szerkeszthető változatot a saját skinek közé mentheted.","PNG, JPEG és WebP fegyvertextúrákat tölthetsz be a skinszerkesztőbe és menthetsz a saját skinek közé. Az átlátszó festékrétegek alatt látható marad az eredeti felület.","Gyorsabb a mintás kitöltés és a KS skinek előnézete. Javítottuk a főmenü betöltése közben megnyitott szerkesztő hiányzó 3D nézetét.","Az Alkotóműhelyben a Fegyverstúdió a skinszerkesztő és a Hangstúdió közé került. Az Alkotóműhely első megnyitásakor kihagyható bemutató indul. Mindhárom stúdió saját bemutatóját újraindíthatod az Útmutató gombbal.","A beállítások tömörebb elrendezést és összecsukható szakaszokat kaptak. A keresőből az aktuális oldal beállításaihoz is közvetlenül ugorhatsz."]},
    {v:'1.1.16',stable:true,en:["Added Native, 4:3, 5:4 and custom stretched resolutions. Your chosen ratio or size stays in place when you resize the match window.","The Discord activity panel now shows whether Discord confirmed the Discord and Download buttons and lets you open both links.","Custom Sound Studio now supports closing Settings, switching tabs, match start, results, weapon changes, quick successive kills and deaths.","Added ten original KS sound effects. Enable the full pack or choose a sound and volume for each event."],hu:["Natív, 4:3, 5:4 és egyéni nyújtott felbontás választható. A megadott képarány vagy méret az ablak átméretezésekor is megmarad a meccsben.","A Discord-aktivitás paneljén látható, hogy a Discord visszaigazolta-e a Discord és a Download gombot. Mindkét hivatkozás megnyitható innen is.","A Hangstúdióban már a beállítások bezárásához, a fülváltáshoz, a meccskezdéshez, az eredményjelzőhöz, a fegyverváltáshoz, a gyors egymást követő ölésekhez és a halálhoz is választhatsz hangot.","Tíz új KS-hangeffekt került a kliensbe. Az egész csomag egyszerre bekapcsolható, a hang és a hangerő eseményenként is beállítható."]},
    {v:'1.1.15',stable:true,en:["Fixed an issue that could hide players and gift boxes when weapon animations were enabled.","Player colors now work on higher-resolution skins and more skins with transparent details. Separate head and body colors are preserved.","Light Sweep now follows the 3D weapon continuously across texture seams in matches, the Skin Editor and Weapon Studio.","Reduced per-frame processing for custom weapon skins and animations."],hu:["Javítottuk a hibát, amely bekapcsolt fegyveranimációknál eltüntethette a játékosokat és az ajándékcsomagokat.","A játékosszín már nagyobb felbontású és többféle átlátszó részletet tartalmazó skinen is működik. A fej és a test továbbra is külön színezhető.","A fénycsík a fegyver 3D-s formáját követi, így a textúra határainál is egyben marad. A skinszerkesztőben és a Fegyverstúdióban is ezt látod.","Az egyedi fegyverskinek és animációk megjelenítése kevesebb képkockánkénti számítást igényel."]},
    {v:'1.1.14',stable:true,en:["Added a rotatable 3D weapon viewer and live previews in Weapon Studio. You can also import your own OBJ, GLB and glTF models.", "Paint directly on weapons in the Skin Editor. Position, rotate and mirror an image across both sides, or erase your edits to reveal the original finish.", "Added KS Apex finishes for 11 weapons with smoother stripes and edges. HD skins keep their 1024 × 1024 resolution in matches.", "Save and switch between static and animated designs in My skins. Restore the factory skin without deleting saved designs.", "Save up to 10 colors, enter HEX codes and replace matching shades. The editor now shows the active tool and supports keyboard shortcuts for undo and redo.", "Added Custom Sound Studio for menu, hit and kill sounds, plus theme previews and an Easy Theme Creator in Appearance & Themes.", "Reduced rendering work for hidden lobby previews and improved FSR 1 sharpness and frame pacing.", "Smart Auto Optimize (Experimental) now tests native rendering up to 1440p with MSAA and no longer recommends FSR."],hu:["A Fegyverstúdióban forgatható 3D fegyvernézet és élő előnézet érhető el. Saját OBJ, GLB és glTF modelleket is megnyithatsz.", "A skinszerkesztőben közvetlenül a fegyverre festhetsz. A képeket elhelyezheted, elforgathatod és tükrözheted a két oldalra. A festést leradírozva újra látható az eredeti felület.", "Tizenegy fegyverre érkezett KS Apex minta simább csíkokkal és élekkel. A HD skinek meccs közben is megtartják az 1024 × 1024 képpontos felbontást.", "A Saját skinek között elmentheted és cserélheted az álló és animált mintákat. A gyári skin visszaállítása megőrzi a mentett változatokat.", "Akár 10 színt is elmenthetsz, HEX-kódot adhatsz meg és lecserélheted a hasonló árnyalatokat. Jobban látszik, hogy forgatsz vagy festesz. A visszavonás és az ismétlés billentyűvel is működik.", "A Hangstúdióban saját menü-, találati és ölési hangokat állíthatsz be. A Megjelenés és témák menüben minden témát előnézetben láthatsz, és saját témát is készíthetsz.", "Csökkent a takart lobbyelőnézetek terhelése. Javult az FSR 1 képélessége és a képkockák ütemezése.", "A Smart Auto Optimize (Experimental) már 1440p-ig vizsgálja a natív felbontásokat MSAA élsimítással is. Az FSR-t már nem ajánlja."]},
    {v:'1.1.13',stable:true,en:["Added Smart Auto Optimize (Experimental) to Quick Settings and Graphics. Test six rendering modes in the lobby, review the recommendation, then apply or undo it.", "Added AMD FSR 1 upscaling with Ultra Quality, Quality, Balanced and Performance modes for the 3D game view. Menus and HUD keep their original resolution.", "Added Favorites to Quick Settings. Star settings to save shortcuts and jump directly to their controls."],hu:["A Gyorsbeállításokban és a Grafika menüben elérhető a Smart Auto Optimize (Experimental). A lobbyban hat megjelenítési módot mérhetsz össze, majd alkalmazhatod vagy visszavonhatod a javaslatot.", "Az AMD FSR 1 felskálázás négy fokozatban érhető el a 3D-s játéknézethez. A menük és a HUD felbontása változatlan marad.", "A Gyorsbeállítások új Kedvencek fülén a csillaggal megjelölt beállításokat közvetlenül elérheted."]},
    {v:'1.1.12',stable:true,en:["Added experimental Linux installers for x64 and ARM64, and experimental macOS installers for Apple silicon and Intel.", "Added an X11 launch option on Linux for desktops with Wayland display or mouse issues.", "Improved Unlimited FPS pacing on macOS when the GPU falls behind.", "Fixed a startup failure when the Workshop folder is unavailable. Linux and macOS now save new Workshop settings in the system’s app data folder.", "Brought the latest graphics settings, effects, themes and Weapon Studio updates to Linux and macOS. The Updates screen now opens the matching release."],hu:["Kísérleti Linux-telepítők érkeztek x64 és ARM64 gépekre, valamint macOS-telepítők Apple chipes és Intel processzoros gépekre.", "Linuxon külön X11-indítás választható, ha Waylanden gond van a képpel vagy az egérrel.", "Macen javult a korlátlan FPS ütemezése, amikor a GPU lemarad a rajzolással.", "Javítottuk az indítási hibát, amely elérhetetlen Workshop-mappánál jelentkezhetett. Linuxon és macOS-en az új Workshop-beállítások a rendszer alkalmazásadat-mappájába kerülnek.", "A legújabb grafikai beállítások, effektek, témák és a Fegyverstúdió fejlesztései Linuxon és macOS-en is elérhetők. A Frissítések oldal a megfelelő kiadást nyitja meg."]},
    {v:'1.1.11',stable:true,en:["Moved Texture Filtering and Mipmap LOD Bias from Display to Graphics, directly above No Texture. Both remain available in Quick Settings.", "Redesigned the Player Colors preview with a centered, proportional character and clearer head and body colors.", "Removed the SMAA switch and disabled SMAA for previously saved profiles."],hu:["A Textúraszűrés és a Mipmap LOD Bias a Kijelző lapról a Grafika lapra került, közvetlenül a No Texture fölé. Mindkettő elérhető maradt a Gyorsbeállításokban.", "A játékosszín előnézetében középre igazított, arányos karakter mutatja a fej és a test színét.", "Az SMAA kapcsolóját eltávolítottuk, és az SMAA a korábban mentett profilokban is kikapcsolt állapotba került."]},
    {v:'1.1.10',stable:true,en:["Improved frame pacing during high-FPS play with anti-aliasing, including the 1000 FPS limit.","Reduced TAA processing on flat surfaces and during camera rotation. At native resolution the renderer now recovers sooner after a brief GPU slowdown.","Restored Kirka’s in-game menu and weapon selection sizing. The Settings close button stays accessible when scaling the game view.","Weapon Studio now applies selected pose presets with the main Apply button and restores the saved manual calibration for each weapon.","Workshop keeps market and friend searches separate. Saved items can be sorted by price, and empty inventory views clear stale entries.","Unsaved item and player notes are preserved when a required name is missing."],hu:["Javult a képkockák ütemezése élsimítás mellett magas FPS-en, az 1000 FPS-es korlátnál is.","A TAA kevesebb munkát végez az egyszínű felületeken és a kamera elfordításakor. Natív felbontáson a kliens hamarabb visszaáll a normál működésre rövid GPU-lassulás után.","Visszaállt a Kirka meccs közbeni menüinek és fegyverválasztójának méretezése. A Beállítások bezárógombja átméretezett játéknézetben is elérhető.","A Fegyverstúdióban a kiválasztott pozíciósablon a fő Alkalmaz gombbal is érvényesül, és fegyverenként betöltődik a mentett kézi kalibráció.","A piaci és a barátlistás keresés külön működik. A mentett tárgyak ár szerint rendezhetők, és az üres leltárban eltűnnek a korábbi találatok.","Ha hiányzik a tárgy vagy a játékos neve, a beírt jegyzet megmarad."]},
    {v:'1.1.9',stable:true,en:["The new Ultra High preset combines up to 200% supersampling, 16× texture filtering, Smooth edges and TAA with 35% sharpening. Existing presets remain available.", "Game resolution and supersampling now have separate controls. Choose 100% to keep the base resolution or 125%, 150%, 175% or 200% for additional detail. At 200%, a 1080p game renders at 4K. The internal image is capped at about 16.8 megapixels.", "Texture filtering now reaches 16× on supported graphics cards. It improves detail on angled map surfaces, player models, hands and weapons.", "Mipmap LOD Bias lets you reduce shimmer on distant terrain, including when supersampling is active. Higher values give distant textures a softer appearance.", "Fixed missing terrain, steps, foliage and grates after restarting or switching texture filtering back to Game default.", "Smooth edges now offers 2×, 4× and 8× MSAA where supported. The recommended 4× setting balances edge quality and GPU load.", "SMAA smooths jagged edges in the current frame, including on hands and weapons. It uses less GPU time at high supersampling levels.", "Temporal anti-aliasing (TAA) reduces shimmer during movement. Improved stability during fast turns and strafing, with less ghosting on moving objects. The first-person model stays outside the temporal filter.", "Adjust TAA sharpening for the map and players, or choose contrast-adaptive sharpening (CAS) for the full scene, including your weapon. CAS replaces TAA sharpening and skips processing at 0% strength.", "Improved TAA performance and reduced camera stutter when high frame rates overload the GPU queue, including at native resolution.", "Fixed scaling of KS kill animations, crosshairs, FPS counters and the match HUD when game resolution differs from window size or supersampling is enabled. Custom kill icons now keep their selected size even at 100% supersampling.", "Quick Settings and Display group resolution, textures, anti-aliasing and sharpening together. Each graphics option includes a short explanation and an estimated GPU load.", "Discord Rich Presence now includes Discord and Download buttons.", "Updated the KS Client license and EULA to version 1.1 and revised the third-party notices."],hu:["Az új Ultra High profil akár 200%-os túlmintavételezést, 16×-os textúraszűrést, élsimítást és 35%-os élesítéssel kiegészített TAA-t kínál. A korábbi profilok továbbra is elérhetők.", "A játék felbontása és a túlmintavételezés külön állítható. A 100% megtartja az alapfelbontást, a 125%, 150%, 175% és 200% részletesebb képet ad. A 1080p 200%-on 4K-ban készül. A belső kép felső határa körülbelül 16,8 megapixel.", "A támogatott videokártyákon már 16×-os textúraszűrés is választható. Részletesebbek a ferdén látszó felületek, a játékosok, a kéz és a fegyverek.", "A Mipmap LOD Bias a távoli pályatextúrák vibrálását csökkenti, túlmintavételezés mellett is. A magasabb értékek lágyabbá teszik a távoli részleteket.", "Javítottuk az újraindítás vagy a játék alapértelmezett textúraszűrésének visszaállítása után eltűnő pályát, lépcsőket, leveleket és rácsokat.", "Az élsimítás a hardvertől függően 2×, 4× és 8× MSAA-t kínál. A javasolt 4× beállítás egyensúlyt tart a minőség és a GPU-terhelés között.", "Az SMAA az aktuális képkocka recés éleit simítja, a kézen és a fegyvereken is. Magas túlmintavételezés mellett csökkent a GPU-igénye.", "Az időbeli élsimítás (TAA) csökkenti a vibrálást mozgás közben. Stabilabb lett a kép gyors fordulásnál és oldalazásnál, kevesebb szellemkép marad a mozgó tárgyak után. A saját kéz és fegyver kimarad az időbeli szűrésből.", "Külön állítható a TAA utáni élesítés a pályán és a játékosokon. A kontrasztfüggő adaptív élesítés (CAS) a fegyvert is élesíti. A CAS átveszi a TAA-élesítés helyét, 0%-on pedig kihagyja a feldolgozást.", "Gyorsabb lett a TAA, és csökkent a kamera akadozása, amikor magas FPS mellett túl sok képkocka várt a videokártyára. A javítás a natív felbontásra is kiterjed.", "Javítottuk a KS ölési animációk, célkeresztek, FPS-kijelzők és a játékfelület méretezését eltérő ablak- és játékfelbontás, illetve túlmintavételezés mellett. Az egyedi ölési ikonok 100%-on is megtartják a beállított méretüket.", "A Gyorsbeállítások és a Kijelző lapon áttekinthető csoportokba került a felbontás, a textúraszűrés, az élsimítás és az élesítés. Rövid magyarázat és becsült GPU-terhelés segíti a választást.", "A Discord-játékállapotban megjelent a Discord és a letöltés gombja.", "A KS Client licence és végfelhasználói szerződése az 1.1-es verzióra frissült. Megújult a külső összetevőkre vonatkozó tájékoztató is."]},
    {v:'1.1.8',stable:true,en:["Effects now shows controls on the left and a live preview on the right. Reset this effect restores the selected style’s defaults and keeps your other custom palettes.", "Reduced stuttering when opening effect galleries, switching styles and adjusting colors.", "Kirka Stats buttons on auction listings and item details now follow the client’s accent color."],hu:["Az Effektek menüben balra kerültek a beállítások, jobbra az élő előnézet. Az Effekt visszaállítása gomb a kiválasztott stílus alapértékeit állítja vissza, a többi egyéni színpalettát megtartja.", "Kevesebb akadozás az effektoldalak megnyitásakor, stílusváltáskor és a színek beállításakor.", "Az aukciós listán és a tárgyak részletes nézetében a Kirka Stats gomb mostantól a kliens kiemelőszínét használja."]},
    {v:'1.1.7',stable:true,en:["Added eight animated bullet trails with individual color controls and previews. Choose Fire, Plasma, Toxic, Lightning, Cryo, Void, Explosive or Laser in Effects → Bullet Trail.","Added eight styles each for bullets, bullet holes, hitmarkers, damage numbers and kill animations. Each style has a preview and two customizable colors.","Added 13 combat themes that style the client, lobby and menus. You can also apply the matching effects in a match.","Added Christmas, Santa, Easter and Halloween themes with 24 new effects across all six categories.","Reduced in-match stutters when new skins and objects appear with custom bullet holes enabled."],hu:["Nyolc új animált lövedékcsík külön színbeállításokkal és előnézettel. Az Effektek → Lövedékcsík menüben elérhető a Tűz, a Plazma, a Mérgező, a Villám, a Jég, a Sötétség, a Robbanó és a Lézer.","Nyolc-nyolc új stílus érhető el a lövedékekhez, a becsapódási nyomokhoz, a találatjelzőkhöz, a sebzésszámokhoz és az ölési animációkhoz. Minden stílushoz előnézet és két állítható szín tartozik.","13 új harci téma színezi át a klienst, a lobbit és a menüket. A hozzájuk illő meccseffekteket is bekapcsolhatod.","Négy új ünnepi téma érhető el Karácsony, Mikulás, Húsvét és Halloween néven, összesen 24 új effekttel a hat kategóriában.","Csökkent a játék közbeni akadozás, amikor egyéni becsapódási nyomok mellett új skinek vagy tárgyak jelennek meg."]},
    {v:'1.1.6',stable:true,en:["Improved frame pacing when the FPS limit is below the display refresh rate.", "Reduced repeated frame delays in capped matches with Chromium's frame rate unlocked.", "Added Kirka Stats buttons to auction listings and the selected skin preview."],hu:["Egyenletesebb képkockaütemezés a kijelző képfrissítésénél alacsonyabb FPS-korlátoknál.", "Ritkábban ismétlődnek a képkockakésések FPS-korláttal játszott meccseken, ha a Chromium korlátja fel van oldva.", "Az aukciós tételeknél és a kiválasztott kinézet előnézeténél is elérhető a Kirka Stats gomb."]},
    {v:'1.1.5',stable:true,en:["Balanced now turns off edge smoothing and uses 2× texture filtering.", "Graphics presets now include controls for the graphics card and GPU hardware acceleration.", "Quick Settings now includes the graphics card and GPU hardware acceleration controls.", "Choose your graphics card and GPU hardware acceleration during first launch.", "The language selector stays available throughout first-launch setup and keeps your choices when you switch languages."],hu:["A Balanced profil kikapcsolja az élsimítást és 2× textúraszűrést használ.", "A grafikai profilok mellől elérhető a videokártya és a GPU-hardvergyorsítás beállítása.", "A Gyorsbeállításokban is választható a videokártya és a GPU-hardvergyorsítás.", "A videokártya és a GPU-hardvergyorsítás már az első indításkor beállítható.", "Az első indítás során végig elérhető a nyelvválasztó, és nyelvváltáskor megmaradnak a megadott beállítások."]},
    {v:'1.1.4',stable:true,en:["Reduced recurring frame stalls at the 1,000 FPS limit during active play with hardware acceleration and Chromium unlocked.", "The new timing adjustment stops when you leave the match, switch away or open Settings. Lower FPS limits and Unlimited keep their previous scheduling.", "Weapon Studio skips inventory checks while rendering weapons with automatic size and position settings.", "Animated textures take a shorter path through the renderer. Reusing a weapon texture still clears its previous size adjustment.", "Tests covered player colors, VITA skins at 50% size and weapon tinting. We could not reproduce the reported 500 ms ping spikes. Network behavior is unchanged."],hu:["Hardveres gyorsítás és feloldott Chromium mellett ritkábbak lettek az ismétlődő képkockaakadások az 1000 FPS-es korlátnál.", "Az új időzítés kikapcsol, ha kilépsz a meccsből, másik ablakra váltasz vagy megnyitod a beállításokat. Az alacsonyabb korlátok és a korlátlan mód ütemezése változatlan.", "A Fegyverstúdió automatikus méret- és pozícióbeállításoknál kihagyja a felszerelésmenü ellenőrzését rajzolás közben.", "Az animált textúrák frissítése kevesebb munkával jár. Egy fegyver textúrájának újrafelhasználásakor a korábbi méretezés továbbra is törlődik.", "Teszteltük a játékosszíneket, az 50%-os méretű skines VITA-t és a fegyverszínezést. A jelzett 500 ms-os pingkiugrásokat nem sikerült előidézni. A hálózatkezelés változatlan."]},
    {v:'1.1.3',stable:true,en:["Weapon Studio now applies a weapon’s color, replacement texture, size and position across its recognized skins.", "Open Inventory once for newly acquired skins. The client remembers the weapon locally for future matches.", "Use Inspect to give a skin its own settings. These take priority over the weapon defaults.", "Effects → Player colors lets you choose one solid color for all players or set a separate head color.", "Player colors are off by default. Keep player textures enabled in Kirka Mods and restart after applying changes."],hu:["A Fegyverstúdió a fegyver színét, cseretextúráját, méretét és pozícióját a hozzá tartozó felismert skinekre is alkalmazza.", "Új skineknél nyisd meg egyszer a leltárt. A kliens a következő meccsekre is megjegyzi a hozzájuk tartozó fegyvert.", "Az Inspect gombbal külön beállításokat adhatsz egy skinnek. Ezek elsőbbséget élveznek a fegyver alapértékeivel szemben.", "Az Effektek → Játékosok színei menüben egységes színt adhatsz minden játékosnak, és külön színt választhatsz a fejhez.", "A játékosok színezése alapból ki van kapcsolva. A Kirka Mods menüben hagyd bekapcsolva a játékosok textúráit, és az alkalmazás után indítsd újra a klienst."]},
    {v:'1.1.2',stable:true,en:["Custom CSS now starts from the original Kirka.io appearance by default. Turn off this option in CSS Editor to layer styles over the KS theme.", "Weapon Studio groups 3D skins, position and size, inventory previews and HUD controls into separate tabs.", "Choose a weapon directly or inspect another skin in the Kirka inventory. The studio lists inspected skins when it recognizes a single texture.", "Save individual weapon sizes, positions and colors with Apply. Color adjustments also work on the original texture without a replacement file.", "The live preview stays at the top as you scroll through each of the seven effect editors."],hu:["Az egyedi CSS alapértelmezés szerint a Kirka.io eredeti felületére kerül. A CSS-szerkesztőben kikapcsolhatod ezt az opciót, ha a KS témát szeretnéd alapnak.", "A Fegyverstúdióban külön lapon találod a 3D kinézetet, a pozíciót és méretet, a leltári képet és a HUD beállításait.", "Válassz fegyvert közvetlenül, vagy nézz meg egy másik fegyverskint a Kirka leltárában az Inspect gombbal. Ha a stúdió egyetlen textúrát azonosít, a skin megjelenik a listában.", "Az Alkalmaz gomb fegyverenként menti a méretet, a pozíciót és a színeket. Az eredeti textúrát külön képfájl nélkül is átszínezheted.", "Mind a hét effekt szerkesztőjében felül marad az élő előnézet görgetés közben."]},
    {v:'1.1.1',stable:true,en:["The Workshop now keeps unfinished edits and selected files while you switch sections. Use the section shortcuts, sliders and inline feedback to set up your presets.", "Weapon Studio recognizes the current Kirka inventory and supports more WebGL texture uploads. Resetting the weapon preview keeps saved presets.", "Fixed HUD styling, saved item filters, scoped CSS persistence and the resource folder shortcut. Plugins still require an explicit start.", "Choosing Unlimited FPS now shows a tip about small frame rate adjustments. The tip never changes your limit.", "The Windows installer now supports German. Updated German settings, Workshop labels and in-app release notes."],hu:["A Műhely lapváltáskor megőrzi a szerkesztett mezőket és a kiválasztott fájlokat. A gyorshivatkozások, csúszkák és állapotüzenetek segítik a beállítást.", "A Fegyverstúdió felismeri a Kirka jelenlegi leltárát, és több WebGL-textúrafeltöltést támogat. Az előnézet visszaállítása megtartja a mentett profilokat.", "Javult a HUD megjelenése, a mentett tárgyak szűrése, a korlátozott CSS-színezés és az erőforrásmappa megnyitása. A bővítményeket továbbra is kézzel kell elindítani.", "Korlátlan FPS választásakor tanácsot kapsz a kisebb FPS-korlátozásról. Az ajánlás nem változtatja meg a beállításodat.", "A Windows-telepítő németül is használható. Frissült a beállítások, a Műhely és a kiadási megjegyzések német szövege."]},
    {v:'1.1.0',stable:true,en:["KS Client 1.1.0 is the first stable Windows release. The launcher, loading screen, Settings and exported settings files use the new version name.", "One Inno Setup installer handles both new Windows installations and upgrades. Select the same installation scope to keep your current folder and settings.", "The 1.0.87 updater can find the stable installer. Once installed, 1.1.0 follows stable releases and keeps your automatic check, download and install preferences.", "Windows checks the exact release tag, installer name and SHA-256 digest. Linux and Mac packages are excluded from Windows updates.", "Experimental Linux and macOS installers are available for this release only. These builds store settings in your operating system’s application data folder and use manual installation.", "On Mac and Linux, the first launch offers the license for review. Windows-specific update and graphics controls are hidden."],hu:["A KS Client 1.1.0 az első stabil Windows-kiadás. Az indító, a betöltőképernyő, a beállítások és az exportált beállításfájlok az új verziónevet használják.", "Ugyanaz az Inno Setup telepítő használható új Windows-telepítéshez és frissítéshez. Frissítéskor válaszd a korábbi telepítési módot a mappa és a beállítások megtartásához.", "Az 1.0.87 frissítője felismeri a stabil telepítőt. Az 1.1.0 a stabil kiadásokat követi, és megtartja az automatikus keresésre, letöltésre és telepítésre vonatkozó beállításokat.", "A Windows-frissítő ellenőrzi a kiadás címkéjét, a fájlnevet és az SHA-256-értéket. A Linux- és Mac-csomagokat kihagyja.", "Csak ehhez a verzióhoz készültek kísérleti Linux- és macOS-telepítők. Ezek a rendszer alkalmazásadat-mappájában tárolják a beállításokat, telepítésük kézi.", "Macen és Linuxon az első indításkor elolvasható a licenc. A csak Windows alatt működő frissítési és grafikai vezérlők rejtve maradnak."]},
    {v:'Beta 1.0.87',en:["Quick Settings opens above Display. Set startup fullscreen, menu and game resolutions, Smooth edges, texture filtering, Custom visuals and No Texture in one place.", "Choose an FPS limit or enable the experimental Chromium unlock. Adjust rendering in Settings, menu protection with Unlimited active, lobby and background limiting, and all three menu and background FPS targets.", "Jump to the full Custom Crosshair editor, including live preview and saved presets, or pick a built-in color palette. The original pages are still available. Stars identify the shared controls and groups.", "The Kirka Stats button next to a player ID uses the KS accent on your own and other players’ profiles. It follows theme changes and stays separate from the ID copy button.", "During matches, KS skips repeated WebGL texture unpack settings when the same values already apply. Changes still reach WebGL, and the cache resets after context loss. The FPS limit, resolution, simulation and hit registration are unchanged.", "Unlimited FPS can still drop below 1,600 in busy scenes. The slowest frames improved in the two tests below, but the average rate was similar."],hu:["A Gyorsbeállítások a Kijelző fölött nyílik meg. Egy helyen állíthatod a teljes képernyős indítást, a menü és a játék felbontását, az élsimítást, a textúraszűrést, az egyedi megjelenést és a Textúra nélkül módot.", "Állíts be FPS-korlátot, vagy engedélyezd a Chromium kísérleti feloldását. Itt szabályozhatod a Beállítások terhelését, a menük védelmét korlátlan módban, a lobby és a háttér korlátozását, valamint mindhárom FPS-célértéket.", "Külön gomb vezet a teljes célkereszt-szerkesztőhöz, az élő előnézethez és a mentett profilokhoz, illetve a gyári színpalettákhoz. Az eredeti menük is megmaradtak. A közös beállításokat és csoportokat csillag jelzi.", "A saját és más játékosok profilján az azonosító melletti Kirka Stats gomb a KS kiemelőszínét használja. Követi a témaváltást, és az azonosító másolása külön kattintható marad.", "A kliens kihagyja a WebGL-textúrafeltöltés már érvényes beállításainak ismétlését. Az értékváltozások továbbra is érvényesülnek, a grafikus környezet elvesztésekor a gyorsítótár kiürül. Az FPS-korlát, a felbontás, a szimuláció és a találatkezelés változatlan.", "Mozgalmas jelenetekben korlátlan módban még előfordulhat 1600 alatti FPS. A két mérésben a leglassabb képkockák átlaga javult, az átlagos FPS hasonló maradt."]},
    {v:'Beta 1.0.86',en:["Reduced periodic stalls during unlocked, hardware-accelerated matches. The fix is active only while the game has focus and pointer lock. It stops in the lobby and when an FPS limit takes effect.","First launch now starts with language selection and four graphics presets. Balanced shows the correct native-resolution description in each supported language.","Review Custom visuals, No Texture, the FPS limiter and the experimental Unlimited FPS unlock before applying the preset. No Texture waits for Apply so the page stays open during setup.","Choose whether to reduce rendering in Settings, protect menus with Unlimited active, limit lobby rendering and limit unfocused rendering. Set separate FPS limits for the lobby, Settings and the background.","Apply saves your choices together. If a change requires a restart, you can restart KS Client immediately or later. Upgrading keeps existing settings.","Open Kirka Stats directly beside the player ID on your profile or another player’s profile. The bottom-right shortcut remains available and the original copy button still works."],hu:["Csökkentek a rendszeres megakadások korlátlan FPS mellett, hardveres gyorsítású meccsben. A javítás csak az aktív játékablakban, rögzített egérrel működik. A lobbyban és FPS-korlát mellett kikapcsol.","Első indításkor kiválaszthatod a nyelvet és a négy grafikai profil egyikét. A Kiegyensúlyozott profil leírása minden támogatott nyelven a natív felbontást jelzi.","Jóváhagyás előtt beállíthatod az egyedi megjelenést, a No Texture módot, az FPS-korlátot és a kísérleti FPS-feloldást. A No Texture megvárja az Alkalmaz gombot, így a játék közben nem tölti újra az oldalt.","Külön szabályozhatod a beállítások, a lobby és az inaktív ablak terhelését, valamint a menük védelmét korlátlan FPS mellett. A három területhez külön FPS-határt választhatsz.","Az Alkalmaz gomb együtt menti a beállításokat. Szükség esetén azonnal vagy később is újraindíthatod a KS Clientet. Frissítéskor a meglévő beállítások megmaradnak.","A saját és más játékosok profilján az azonosító melletti ikon is megnyitja a Kirka Stats adatlapot. A jobb alsó gomb és az azonosító másolása továbbra is használható."]},
    {v:'Beta 1.0.85',en:["Windows Setup selects the desktop shortcut by default on new installations and upgrades, even if you skipped it last time. You can still uncheck it.", "At startup, KS Client clears cached installers for installed or older releases. It keeps newer downloads and leaves your Downloads folder, settings and sign-in data alone.", "Obsolete updater helpers and interrupted downloads become eligible for cleanup after 48 hours.", "Open your own profile or another player’s profile in Kirka to see a Kirka Stats button with the active player ID. The button hides when a confirmation covers the profile.", "KS Settings highlights changes that need a restart below the affected controls, including anti-aliasing, texture filtering, graphics hardware and startup effects. Choose Restart now or Save for later. Restarting leaves the current match.", "No Texture now uses the original lossless map texture. Removing the old edge sampling correction fixes the offset lines on walls and floors. Existing KS textures migrate automatically without replacing custom map URLs."],hu:["A telepítő új telepítéskor és frissítéskor is bejelöli az asztali parancsikont, akkor is, ha legutóbb kihagytad. A pipát továbbra is kiveheted.", "A kliens indításkor eltávolítja a már telepített és a régebbi verziók gyorsítótárazott telepítőit. Az újabb letöltéseket, a Letöltések mappát, a beállításokat és a bejelentkezési adatokat megőrzi.", "A régi frissítőprogramokat és a megszakadt letöltések ideiglenes fájljait 48 óra elteltével takarítja ki.", "A saját és más játékosok profilján újra elérhető a Kirka Stats gomb az éppen megnyitott játékos azonosítójával. Megerősítő ablak mögött a gomb eltűnik.", "A KS Settings az érintett kapcsolók alatt jelzi, ha például az élsimítás, a textúraszűrés, a videókártya vagy egy betöltéskor aktiválódó effekt módosítása újraindítást igényel. Azonnal újraindíthatod a klienst, vagy elmentheted a beállításokat későbbre. Az újraindítással kilépsz az aktuális meccsből.", "A No Texture az eredeti veszteségmentes képet használja. A korábbi szélkorrekció eltávolításával megszűntek az elcsúszott vonalak a falakon és a padlón. A régi KS-textúra automatikusan frissül, az egyéni térképtextúrákat megőrizzük."]},
    {v:'Beta 1.0.84',en:["Restored public room counts, maps, room IDs and regional response times after Kirka 0.44.6 changed its room list. All six regions returned readable lists during testing.", "Fixed player profiles opened from leaderboard and clan links. Inventory lookup now also works when the first request uses a long player ID.", "Kirka Stats distinguishes published KDR from the ratio of total kills to deaths. Ranked tables prefer an explicit rating when the data source supplies one.", "Opening Ranked directly now respects the lobby FPS setting. Entering a match still uses the selected game limit.", "Kirka TV starts the main player first and loads visible previews in sequence to reduce CPU spikes when opening the tab and scrolling.", "Uncapped match tests found occasional 17–18 ms gaps with both original and custom shot effects. These gaps remain under investigation."],hu:["A Kirka 0.44.6 átnevezett szobamezői miatt kiesett a játékosszám, a pályanév, a szobaazonosító és a regionális válaszidő. A javítás után mind a hat régió listája betöltődött.", "Javítottuk a ranglistáról és a klántagok közül megnyitott profilokat. A leltár első lekérése hosszú játékosazonosítóval is működik.", "A Kirka Stats külön jelöli a közölt KDR-t és az összes ölésből, illetve halálból számolt arányt. A rangsorolt táblázat a közzétett értékelést részesíti előnyben.", "A Ranked oldal közvetlen megnyitáskor is a lobby FPS-beállítását követi. A meccsben a játékhoz választott korlát érvényes.", "A Kirka TV először a fő lejátszót indítja el. A látható előnézetek egymás után töltődnek be, így kisebb a CPU-terhelés csúcsa megnyitáskor és görgetéskor.", "Korlátlan FPS mellett az eredeti és a saját lövéseffektekkel is előfordultak 17–18 ms-os szünetek. A kiváltó ok további vizsgálatot igényel."]},
    {v:'Beta 1.0.83',en:["One Windows x64 installer handles both new installs and beta updates. Desktop shortcuts and taskbar pinning are separate choices. Windows asks you to confirm the pin.", "Bullet, Bullet Trail and Bullet Holes now work with Kirka’s new material pipeline. The projectile head keeps its own color and opacity as the trail fades.", "Texture filtering now covers blended mipmaps used by Kirka 0.44.6. Choose Game default, 2×, 4× or 8× independently of edge smoothing. Reload Kirka after changing the setting.", "Lobby themes now cover private trades, clan lists, auctions, news, terms, quests, chest odds, the live feed and native settings.", "Trade inventory and offer cards have Kirka Stats shortcuts. Market filters and confirmation dialogs take priority over card shortcuts.", "Opening large menus takes less styling work. Scrolling past Kirka Stats buttons no longer rescans the whole item list.", "The newest patch notes open first in KS Settings under Updates → Update History."],hu:["Egyetlen Windows x64 telepítő szolgál az új telepítésre és a béta frissítésére. Az asztali parancsikon és a tálcára rögzítés külön választható. A rögzítést a Windowsban kell jóváhagyni.", "A lövedék, a lövéscsík és a becsapódás a Kirka új rajzolási módjához igazodik. A lövedék fejének színe és átlátszósága független a csík elhalványulásától.", "A 2×, 4× és 8× szűrés a Kirka 0.44.6 több textúráján működik, az élsimítástól függetlenül. A játék alapértéke is választható. Módosítás után töltsd újra a Kirkát.", "A téma a cserére, a klánlistára, az aukciókra, a hírekre, a feltételekre, a küldetésekre, a ládaesélyekre, az élő listára és a Kirka beállításaira is kiterjed.", "A csereablak tárgyain és ajánlatain is elérhető a Kirka Stats. Piaci szűrő vagy megerősítő ablak megnyitásakor a gombok nem takarják el a tartalmat.", "A nagy menük megnyitásakor kevesebb stílust kell kiértékelni. A Kirka Stats gombjainak görgetés közbeni cseréje már nem indítja újra a teljes tárgylista ellenőrzését.", "A frissítési előzményekben a legutóbbi kiadás leírása automatikusan megnyílik."]},
    {v:'Beta 1.0.82',en:["The Windows x64 installer now uses Inno Setup for installation, upgrades and removal, preserving player data on upgrade."],hu:["A Windows x64 telepítést, frissítést és eltávolítást az Inno Setup végzi. Frissítéskor a játékos adatai megmaradnak."]},
    {v:'Beta 1.0.80',en:["KS Settings and Kirka Stats stay readable at lower game resolutions."],hu:[]},
    {v:'Beta 1.0.79',en:["Choose a GPU by name in Graphics → Browser Settings.", "Pick a graphics preset on first launch.", "Bug report opens KS Discord."],hu:[]},
    {v:'Beta 1.0.78',en:["The FPS limiter leaves the game thread free to process input and network events between frames. Menu previews can no longer pause a shared match callback.","Reduced idle CPU use in the lobby and menus. KS settings reclaim focus over game dialogs and can be closed from the search field."],hu:[]},
    {v:'Beta 1.0.77',en:["Matches skip unchanged data texture uploads and pause covered previews while the game captures the mouse.", "Adaptive resolution avoids redundant resizes and tests a further step sooner if 720p helps but remains slow.", "Fixed FPS pacing accounts for time spent reaching Electron. Mouse timing includes the final movement in each sample."],hu:[]},
    {v:'Beta 1.0.76',en:["Adaptive resolution responds sooner to sustained low FPS. Spatial audio skips repeated updates while stationary.", "Mouse input now reaches capped frames sooner. Diagnostics show how recent the movement is at draw time.", "Setup and Portable ask you to review the KS Client license once per license version. You can reopen it in Settings under Other."],hu:[]},
    {v:'Beta 1.0.75',en:["Matches reuse texture storage and batch spatial audio updates to reduce frame time spikes.", "Software rendering can now slow down submissions when the GPU queue fills up. Adaptive resolution has two extra steps.", "The client improves recovery from WebGL loss and retries a crashed match renderer once per minute at most."],hu:[]},
    {v:'Beta 1.0.74',en:["Damage indicators update at a limited rate to reduce frame drops during turns.", "Adaptive resolution now considers frame time spikes and avoids unnecessary buffer resets.", "High polling rate mice use the same frame pacing automatically. The separate 4000 Hz option is gone."],hu:[]},
    {v:'Beta 1.0.73',en:["Kirka menus and loading indicators use less rendering time when switching tabs.", "Controls now offers a nonblocking raw input mode for 4000 Hz mice.", "Performance mode simplifies HUD updates. The client avoids unnecessary render buffer resets."],hu:[]},
    {v:'Beta 1.0.72',en:["Lobby and Settings FPS limits stay active while menus load, including Play Settings.", "Covered 3D previews update less often. Kirka menus and the Hub leaderboard use less rendering time."],hu:[]},
    {v:'Beta 1.0.71',en:["The bullet preview returns to the angled in-flight view.", "Applying changed effects offers to restart KS Client."],hu:[]},
    {v:'Beta 1.0.70',en:["Bullets have a larger, angled 3D preview. The trail animation can be replayed.", "Seven bullet styles remain. Saved settings and built-in themes use matching replacements for retired styles."],hu:[]},
    {v:'Beta 1.0.69',en:["The preview shows the bullet and its trail together, with perspective, flight and fade.", "Display and Graphics use independent columns. Graphics sections are merged and the Performance profile menu has been removed."],hu:[]},
    {v:'Beta 1.0.68',en:["Effects previews render the same materials used in matches for bullets, bullet trails and bullet holes. The previews respond to the selected style and its settings.", "Kirka Stats card buttons hide while native inventory and market dialogs are open, including Inspect, Sell and Add Market.", "Play, Hub and Continue use the theme's accent gradient with white labels and a smooth finish.", "Display and Graphics settings arrange their sections in two columns on wide screens."],hu:[]},
    {v:'Beta 1.0.67',en:["Health and stamina bars animate at about 60 updates per second. Automatic installer downloads wait until after the match."],hu:["Az életerő- és állóképességsáv animációja másodpercenként körülbelül 60-szor frissül. Az automatikus telepítőletöltés a meccs végéig vár."]},
    {v:'Beta 1.0.66',en:['Updated match frame pacing, spread out HUD checks and stopped public Stats transfers during matches.'],hu:['Javult a meccs képkockaütemezése, a HUD ellenőrzése több képkockára oszlik, és meccs közben szünetel a nyilvános statisztikák letöltése.']},
    {v:'Beta 1.0.65',en:['Reduced HUD scans during play, deferred background network work and extended menu FPS limits to the native Esc panel.'],hu:['Kevesebb HUD-ellenőrzés és háttérkérés meccs közben. A játék Esc-menüjére is érvényes a beállítások FPS-korlátja.']},
    {v:'Beta 1.0.64',en:['Balanced uses native resolution. Fixed first fullscreen startup and desktop shortcut placement.'],hu:['A Balanced natív felbontást használ. Javult a teljes képernyős indítás és az asztali parancsikon helye.']},
    {v:'Beta 1.0.63',en:['Improved No Texture sampling, completed more translations, and added four graphics profiles.'],hu:['Javult a No Texture mintavételezése, bővültek a fordítások, és négy grafikai profil választható.']},
    {v:'Beta 1.0.62',en:['Fixed the equipped inventory row and added a master custom visuals switch in Graphics.'],hu:['Javított felszereléssor a leltárban és közös kapcsoló az egyedi megjelenéshez a Grafika menüben.']},
    {v:'Beta 1.0.61',en:['Reorganized Settings and moved the full reset under the language selector.'],hu:['Átrendezett beállítások és teljes visszaállítás a nyelvválasztó alatt.']},
    {v:'Beta 1.0.60',en:['Restored native menu themes and clipped inventory Stats buttons to visible cards. Added a reversible No Texture mode.'],hu:['Javított menütémák és a látható leltárkártyákhoz igazított Stats-gombok. Visszaállítható No Texture mód.']},
    {v:'Beta 1.0.59',en:['Simplified lobby controls and a confirmation dialog for theme effects.'],hu:['Letisztult lobbygombok és külön jóváhagyó ablak a téma effektjeihez.']},
    {v:'Beta 1.0.58',en:['Updates before the game opens, more room for lobby controls, and an opt-in for theme effects.'],hu:['Frissítés a játék megnyitása előtt, tágasabb lobbygombok és jóváhagyás a témához illő effektekhez.']},
    {v:'Beta 1.0.57',en:['Larger crosshair thumbnails, matching pause controls, and theme colors on the match HUD and results.'],hu:['Nagyobb célkereszt-ikonok, egységes ESC-menü és témához illő játékbeli HUD és eredményképernyő.']},
    {v:'Beta 1.0.56',en:['Kirka Stats lobby button, inventory sorting and filters, and a theme restart notice.'],hu:['Kirka Stats gomb a lobbyban, leltárrendezés és szűrők, valamint újraindítási jelzés témaváltáskor.']},
    {v:'Beta 1.0.55',en:['Automatic startup updates, matching Effects for built-in themes, smaller Settings zoom, and the KS lobby logo.'],hu:['Automatikus frissítés indításkor, témához illő effektek, kisebb beállítási menü és KS-logó a lobbyban.']},
    {v:'Beta 1.0.54',en:['Visual crosshair grids, more center points, inventory values on player profiles, and Right Shift for Settings.'],hu:['Képes célkeresztválasztó, több középső forma, leltárérték a játékosprofilon és jobb Shift a beállításokhoz.']},
    {v:'Beta 1.0.53',en:['Separate Effects editors for hit feedback, custom tracers and impact marks.'],hu:['Külön effektbeállítások a találatjelzéshez, a lövedékcsíkhoz és a becsapódásnyomokhoz.']},
    {v:'Beta 1.0.52',en:['Match-only FPS, kill animations, hitmarker editor, bullet trails and damage fonts.'],hu:['Meccs közbeni FPS, ölésanimációk, találatjelző, lövedéknyomok és sebzésszámok.']},
    {v:'Beta 1.0.51',en:['Lighter match HUD updates and camera capture. Match input priority uses adaptive frame timing and defers automatic installer downloads during play.'],hu:['Kevesebb kliensoldali munka HUD-frissítéskor és egérrögzítéskor. A meccsprioritás a mért képkockaidőkhöz igazítja az ütemezést, és elhalasztja az automatikus telepítőletöltést.']},
    {v:'Beta 1.0.50',en:['Automatic Discord Rich Presence shows the KS Client logo and elapsed session time.'],hu:['Az automatikus Discord-aktivitás a KS Client logóját és a kliens indítása óta eltelt időt mutatja.']},
    {v:'Beta 1.0.49',en:['Lighter menus, cleaner Play and Daily Streak buttons, and 16 new reticles.'],hu:['Kisebb menüterhelés, letisztultabb PLAY és Daily Streak gomb, valamint 16 új célkereszt.']},
    {v:'Beta 1.0.45',en:['Themed native Kirka panels and match menus, a native-looking Settings shortcut, and 37 built-in themes.'],hu:['Témázható natív Kirka-panelek és meccsmenük, egységes KS-beállításgomb és 37 beépített téma.']},
    {v:'Beta 1.0.44',en:['Graphite and orange default theme, quiet optional button clicks, and fullscreen startup.'],hu:['Grafit és narancs alapértelmezett téma, halk és kikapcsolható gombhangok, valamint teljes képernyős indítás.']},
    {v:'Beta 1.0.43',en:['A blue night courtyard with two gold floor rings and reflections beneath the lobby character.'],hu:['Kék éjszakai udvar két aranyszínű fénygyűrűvel és padlótükröződéssel a karakter talpa alatt.']},
    {v:'Beta 1.0.42',en:['New lobby artwork and coordinated colors, fonts and textures for KS Client and Kirka menus.'],hu:['Új lobbyháttér és egységes színek, betűtípusok és textúrák a KS Client és a Kirka menüiben.']},
    {v:'Beta 1.0.41',en:['Improved native menu transitions and textures, added consistent hover sounds, and moved skin details to the bottom left.'],hu:['Simább Kirka-menük, egységesebb textúrák és rámutatási hang. A skinstatisztika gombja a bal alsó sarokba került.']},
    {v:'Beta 1.0.40',en:['Aligned the lobby floor with the character, restored profile and skin statistics shortcuts, and expanded translations.'],hu:['A lobby talaja a karakterhez igazodik. Visszatértek a profilok és skinek Kirka Stats gombjai, és bővültek a fordítások.']},
    {v:'Beta 1.0.34',en:['Added a 2000 FPS target and fixed sub-millisecond pacing.'],hu:['Új 2000 FPS-es cél és javított ütemezés egy ezredmásodperces vagy rövidebb képkockaidőhöz.']},
    {v:'Beta 1.0.33',en:['Display-rate pacing, selectable mouse look input, motion diagnostics and smoother mip transitions.'],hu:['Kijelzőhöz igazított ütemezés, választható egérbevitel, egérmozgás-mérés és finomabb textúraátmenetek.']},
    {v:'Beta 1.0.32',en:['Updated high-refresh frame pacing and reduced match HUD overhead.'],hu:['Javított magas FPS-es ütemezés és kisebb HUD-terhelés.']},
    {v:'Beta 1.0.31',en:['Native animation pacing, verified backend selection and separate performance and quality profiles.'],hu:['Natív képkockaütemezés, ellenőrzött grafikus módok és külön teljesítmény- és képminőségi profilok.']},
    {v:'Beta 1.0.30',en:['New lobby and Kirka settings shortcuts, Discord activity support and drag-and-drop styles.'],hu:['Új lobbygombok és Kirka-beállításfül, Discord-jelenlét és behúzható stílusok.']},
    {v:'Beta 1.0.29',en:['NVIDIA driver frame limit, weapon texture detection and friend list updates.'],hu:['NVIDIA FPS-korlát, fegyvertextúra-felismerés és barátlista-frissítés.']},
    {v:'Beta 1.0.28',en:['Foreground play analytics, regional HTTP timings, inventory sorting, shortcut recording, shared themes and the Workshop media gallery.'],hu:['Aktív játékidő, régiós HTTP-válaszidők, rendezhető felszerelés, gyorsbillentyűk, megosztható témák és médiagaléria.']},
    {v:'Beta 1.0.27',en:['Audited MIT-licensed KS Client source and Windows build instructions are now available with the release.'],hu:['A kiadáshoz letölthető az ellenőrzött, MIT-licencű KS Client-forráskód és a windowsos fordítási útmutató.']},
    {v:'Beta 1.0.26',en:['Explore public player profiles, clans, skin prices, inventories, ranked boards and regional room counts inside Kirka.'],hu:['Játékosprofilok, klánok, skinárak, felszerelések, ranglisták és régiónkénti szobalétszámok közvetlenül a játékban.']},
    {v:'Beta 1.0.25',en:['Local resource packs, weapon texture bindings, observed prices, player tags and versioned plugins.'],hu:['Helyi erőforráscsomagok, fegyvertextúrák hozzárendelése, megfigyelt árak, játékoscímkék és verziózott bővítmények.']},
    {v:'Beta 1.0.24',en:['Pinned the language picker to the Settings sidebar and expanded the interface translations.'],hu:['A nyelvválasztó fix helyet kapott a beállítások oldalsávjában, és bővültek a felület fordításai.']},
    {v:'Beta 1.0.23',en:['Moved Display language to Interface and added Hindi, Bengali, Indonesian, Korean and Turkish.','Added restart guidance for re-enabling Unlimited FPS.'],hu:['Új helyen a nyelvválasztó. Hindi, bengáli, indonéz, koreai és török felület.','A korlátlan FPS-nél újraindítási tájékoztató jelenik meg.']},
    {v:'Beta 1.0.22',en:['Three graphics profiles, fitted render targets and automatic native crosshair suppression.'],hu:['Három grafikai profil, választható renderfelbontás és a Kirka-célkereszt automatikus elrejtése.']},
    {v:'Beta 1.0.21',en:['Electron is now the installed engine. Legacy engine choices open Electron. Added game-canvas edge smoothing and retained the engine selector.'],hu:['Az Electron az egyetlen telepített motor. A régi motorválasztás is Electronnal indul. Új játékvászon-élsimítás és megőrzött motorválasztó.']},
    {v:'Beta 1.0.20',en:['Display-aligned frame pacing, measured callback averages per limit and a match-only crosshair centered on the game canvas.'],hu:['Kijelzőhöz igazított időzítés, limitenként újramért átlag és a játékvászon közepére igazított, csak meccsen látható célkereszt.']},
    {v:'Beta 1.0.19',en:['Reduced per-frame and HUD overhead. Added a 90 FPS smoothness profile and reading and motion options.'],hu:['Kevesebb képkockánkénti munka, 90 FPS-es profil, olvasást és mozgáscsökkentést segítő beállítások.']},
    {v:'Beta 1.0.18',en:['Pace fixed game-loop targets independently of monitor Hz. Reduced Settings and lobby rendering work and removed the independent FPS sampling loop.'],hu:['A fix játékciklus-célérték független a monitor Hz-étől. A menük és az FPS-mérő kevesebb képkockát kérnek.']},
    {v:'Beta 1.0.17',en:['Search the native Friends and Servers lists. Hide locked rooms or enable F2 screenshots in Game Integration.'],hu:['Keresés a játék saját barát- és szobalistájában. A zárolt szobák szűrése és az F2-es képernyőmentés is elérhető.']},
    {v:'Beta 1.0.16',en:['Transfer Workshop profiles and media between engines. Inspect observed asset paths, friends and listings. CEF screenshots capture the game surface.'],hu:['A Workshop-profil és a médiafájlok átvihetők a motorok között. Megnézhetők az észlelt fájlok, barátok és hirdetések. A CEF a játék felületéről ment képet.']},
    {v:'Beta 1.0.15',en:['Game views and visible HUD values now share one event source across both engines.','Settings can reduce animation work, and WebGL diagnostics run on demand.'],hu:['A két motor közös eseményforrásból olvassa a játék látható nézeteit és HUD-adatait.','A Settings csökkentheti az animációk terhelését, a WebGL-diagnosztika igény szerint fut.']},
    {v:'Beta 1.0.14',en:['Fixed the Discord opening indicator so it automatically disappears even when CEF does not send an external-browser reply.','Repaired CEF borderless fullscreen using a trusted native navigation command, a Chromium F11 keyboard handler and Windows UI-thread marshaling.','Expanded fixed FPS targets to 200, 240, 300 and 360; selecting any finite cap now disables persistent Chromium uncap flags and clearly requests restart to reduce uncapped GPU work.','Reduced expensive Settings GPU compositing by removing full-screen backdrop blur, capping graph canvas resolution and avoiding unnecessary client RAF callbacks while settings tabs are open.','Added German, French, Spanish, Portuguese, Italian, Russian, Simplified Chinese and Japanese to Settings; English fallback for rare technical strings, with Windows Setup and Uninstaller remaining English.','Preserved both engines, Kirka native login, user settings, Workshop Experimental, local profiles and verified GitHub releases.']},
    {v:'Beta 1.0.13',en:['Fixed the Settings and sidebar version labels by using the current build version instead of old hard-coded 1.0.5 and 1.0.9 strings.','Protected CEF JavaScript calls when Chromium has not initialized or its IBrowser has been disposed; no uncaught WinForms browser-null dialog after game navigation.','CEF Discord and manual GitHub Releases use fixed client-owned same-origin navigation commands intercepted by the native host, without relying on a potentially dropped JavaScript bridge. Electron sign-in and external links are unchanged.','Clarified engine selection: CEF may provide more FPS but can be less stable; Electron generally favors stability at potentially lower FPS. Actual performance varies.']},
    {v:'Beta 1.0.12',en:['Replaced KS-managed Electron OAuth popup overrides and provider hostname allowlists with the default native Chromium window.open and navigation behavior, following the simpler Redline model.','Removed the CEF account popup lifetime handler, Google/Firebase domain allowlist and authentication-chain tracking; normal HTTP(S) sign-in navigation now belongs to CEF. Kept browser sandboxing, safe renderer preferences, local-file blocking, game pointer lock and only the exact KS-owned Discord invite.','Preserved original Kirka Google, Discord and email login buttons, native login passthrough, HUD, Workshop Experimental, themes, both engines, saved profiles and auto/manual updates. Google may still independently reject embedded OAuth under its official policies.']},
    {v:'Beta 1.0.11',en:['Kirka first-party sign-in is now left untouched: before a game session exists, Electron and CEF skip all injected KS overlays, input listeners and WebGL instrumentation. This allows the original email/password and provider buttons to receive their own browser events.','After Kirka itself creates its game session, the client reloads once and restores the full KS HUD, Workshop, presets, cosmetics, performance features and both browser engines. No user-entered tokens or passwords are required by KS.','Only explicit Discord invitation links open the KS community: game provider buttons with a plain Discord label can no longer be hijacked. Added browser-click and account-gate regression tests; Google may still reject embedded OAuth under its own policy.']},
    {v:'Beta 1.0.10',en:['Kept Kirka account login buttons separate from KS Discord community invitations in both Electron and CEF. Discord OAuth authorization pages now follow the normal allowed provider flow.','Preserved trusted Kirka-initiated Google/Firebase popup and main-frame navigation without opening Settings or requiring a manual session import for regular in-game sign-in. Google can still deny embedded OAuth due to provider policy.','Kept existing settings, Workshop Experimental, both browser engines, user profiles, pointer lock, HUD, in-place updater and complete earlier version history.']},
    {v:'Beta 1.0.9',en:['Google sign-in clicks no longer open the full KS Settings menu. A compact in-game dialog explains the embedded Google OAuth restriction and offers a quick Kirka.io session import.','Quick session recovery reuses the existing local-only importer: masked secret, explicit consent, Kirka origin validation, overwrite confirmation and in-game reload. No tokens are sent over native IPC.','Preserved both browser engines, account provider popups, update feed, Workshop, user settings and game controls. Direct Google OAuth still requires a supported Kirka return flow.']},
    {v:'Beta 1.0.8',en:['Kept allowlisted Kirka account popups inside Electron and CEF, including popup redirects, instead of forcing the user into Windows Chrome. Both engines preserve their own sessions and the original game window.','Supported identity providers can complete their native popup callbacks inside the client. Google OAuth may still reject embedded user agents under provider policy; this is not a guaranteed direct Google login.','Account help now opens KS Settings locally, and the existing user-consented Kirka session import remains available without sending tokens over native IPC.']},
    {v:'Beta 1.0.7',en:['Checks GitHub releases from the native startup screen even if Kirka.io loads slowly. Manual checks, release notes and verified update downloads remain available in Settings.','The updater honors saved auto-check, auto-download and release-channel choices across Electron and CEF. Both engines use the same SHA-256-verified offline installer.','Aligned network timeouts, kept in-place profile/Workshop upgrades, and preserved all previous gameplay and appearance features.']},
    {v:'Beta 1.0.6',en:['Added optional local Kirka.io session transfer for users logged in via their normal browser. The imported bearer token is never sent to native IPC or logs.','Google embedded OAuth remains unsupported; Kirka validates the imported session and may reject or expire it. Existing providers, engines, Workshop, HUD and settings are preserved.','Public release archives now exclude source code while keeping the source repository private.']},
    {v:'Beta 1.0.5',en:['Researched Google embedded OAuth restrictions affecting Gmail/YouTube account login. Google does not support login inside CEF or Electron embedded windows.','Added explicit secure Windows browser sign-in assistance; never copy account credentials, OAuth codes or cookies back to KS Client.','Preserved native non-Google sign-in popups and added safer Google redirect handling, sanitized diagnostics and regression tests. Full in-client Google login needs official Kirka OAuth callback support.']},
    {v:'Beta 1.0.4',en:['All new GitHub release notes, in-client update descriptions and version-history patch notes are in English.','Adjusted Electron and CEF loading screens with English text and complete, unclipped layouts.','Setup now reads the version from the actual bundled Electron/CEF release metadata; Windows install and uninstall dialogs no longer show a hard-coded version.']},
    {v:'Beta 1.0.3',en:['Improved GitHub update checks: reduced API payload, safer retry and corrected updater-process timeout.','13 complete ready-made visual themes plus advanced appearance-only patterns, corners, surface materials and glow.','Redesigned Electron/CEF splash screens and native Windows Setup/Uninstall windows to match the modern charcoal-amber Settings UI.'],hu:['Javított GitHub-frissítéskeresés kisebb lekérdezéssel, biztonságos újrapróbálkozással és hosszabb időkerettel.','13 teljes színpaletta és extra megjelenési beállítások: minták, lekerekítés, felületek és ragyogás.','Az Electron/CEF betöltőképernyő és a Windows telepítő/eltávolító megjelenése illeszkedik a sötét-narancssárga Beállításokhoz.']},
    {v:'Beta 1.0.2',en:['Fixed account selection completing in Google but not returning the sign-in to Kirka: trusted nested OAuth popup handling and scoped browser storage permissions.','Expanded Google/Firebase callback routing in both Electron and CEF without changing cross-origin security.','Added privacy-safe OAuth redirect diagnostics and dedicated regression tests.'],hu:['Javítva a Google-fiók kiválasztása utáni elakadás: hitelesítési ablakok továbbnyitása és célzott tárolóhozzáférési engedélyek.','Bővített Google/Firebase visszairányítás Electronban és CEF-ben a biztonsági korlátozások megtartásával.','Adatvédelmi szempontból biztonságos OAuth-naplózás és célzott tesztek.']},
    {v:'Beta 1.0.1',en:['Restored trusted Kirka OAuth popups and provider redirects in Electron and CEF while retaining security restrictions.','Enabled custom accent, surface and text colors across the refreshed HUD and Settings interface.','Improved live color selection, text contrast and font customization; existing profiles remain intact.'],hu:['Javított Kirka bejelentkezési ablakok és átirányítások Electronban és CEF-ben, a biztonsági korlátozások megtartásával.','Egyéni akcentus-, háttér-, panel- és szövegszínek a HUD-on és a Beállításokban.','Javított színválasztás, szövegkontraszt és betűtípusok, a meglévő profilok megtartásával.']},
    {v:'Beta 1.0.0',en:['Promoted KS Client to Beta with matching black/orange FPS, keystrokes, game statistics and break reminder widgets.','Matched the Settings X button to the KS gear and Discord shortcuts and marked the Workshop Experimental.','Added real verified public GitHub beta update checks, optional automatic download and manual installation with explicit approval.'],hu:['KS Client Beta: egységes fekete–narancssárga FPS-, billentyű-, játékstatisztika- és emlékeztető kijelzők.','Egységes X, fogaskerék és Discord gomb, Workshop Experimental jelölés.','Valódi, ellenőrzött nyilvános GitHub Beta frissítéskeresés, automatikus letöltés és kézi telepítés jóváhagyással.']},
    {v:'1.1.23',en:['Fixed the Electron Discord ReferenceError by sharing one native default-browser opener with the IPC and popup handlers.','Unified the upper-left settings gear and KS Discord buttons with the same styling and spacing.','Introduced motion for opening settings, tab changes, buttons, switches and option cards, respecting motion preferences.','Explained why private GitHub releases cannot serve anonymous auto-updates and improved publisher diagnostics.'],hu:['Javítva az Electron Discord ReferenceError: a főfolyamat és a felugróablakkezelő ugyanazt a natív böngészőmegnyitót használja.','Egységes megjelenésű bal felső fogaskerék és KS Discord-gomb.','Animált menünyitás, váltások, gombok, kapcsolók és kártyák, a mozgáscsökkentési beállításokat tiszteletben tartva.','Átláthatóbb magyarázat a privát GitHub-kiadások automatikus letöltési korlátjáról.']},
    {v:'1.1.22',en:['Rebuilt settings UI with full-window orange/black gamer dashboard, clear left navigation and topic-specific cards.','Seven related navigation categories and visual graphics presets with saved choices and functional footer actions.','Reliable KS Discord in the Windows default browser; protected CEF frame lifecycle on match/page transitions.'],hu:['A teljes beállításfelület új fekete-narancssárga gamer megjelenést, kategóriák szerinti oldalsávot és áttekinthető kártyákat kapott.','Hét tematikus kategória, grafikai presetkártyák, működő alsó műveletgombok.','Megbízható KS Discord-meghívó a Windows alapértelmezett böngészőjében és javított CEF IFrame-élettartam kezelés.']},
    {v:'1.1.21',en:['Prevent diagnostics errors from breaking the Settings gear.','Show actual Electron/CEF CPU, RAM and process counters.','Electron default, clearer update errors and removal of inactive hitmarker/colored killfeed options.'],hu:['A diagnosztika többé nem akadályozhatja a beállítások megnyitását.','Valódi Electron/CEF CPU-, memória- és folyamatadatok.','Electron az alapértelmezett motor, javított frissítési üzenetek, felesleges hitmarker és killfeed beállítások eltávolítva.']},
    {v:'1.1.20',en:['A calmer, more consistent menu layout with clearer categories, improved typography and responsive spacing.','Quick settings search finds existing sections without removing or resetting any options.','Subtle bottom-left version label and KS Client Discord community link in Kirka.io.'],hu:['Letisztultabb, egységesebb menü, jól áttekinthető kategóriák és kényelmesebb elrendezés.','Gyorskereső a meglévő beállításokhoz; semmi nem tűnik el és a mentett opciók nem változnak.','Visszafogott verziófelirat a bal alsó sarokban és a KS Client Discord-közössége a Kirka.io-ban.']},
    {v:'1.1.19',en:['Added GitHub release update checking and in-client installation requests.','Opt-in background downloads and Alpha/Stable release channels.','Files are checked against SHA256 and installed after user confirmation, preserving data.'],hu:['Kliensből elérhető GitHub-verzióellenőrzés és frissítés.','Választható automatikus letöltés és Alpha/Stable kiadási csatornák.','SHA256 ellenőrzés és felhasználói jóváhagyás a telepítés előtt.']},
    {v:'1.1.17',en:['CEF mouse fixes: Chrome-style embedded browser and native activation instead of passive Alloy focus.','Replaced competing manual Windows cursor hiding/focus with Chromium-owned pointer lock and game-first click ordering.','CEF mouse recovery only after trusted click when Kirka did not request lock; improved native input diagnostics.','Eye Comfort no longer applies compositor filters to the live CEF #game canvas; Electron settings remain unchanged.'],hu:['CEF egér: Chrome-stílusú böngésző és valódi natív ablakaktiválás.','A Windows-kurzor kézi elrejtése/fókusz-erőltetése megszűnt, a tényleges egérbefogást Chromium kezeli.','A Kirka saját kattintásos egérbefogása élvez elsőbbséget; CEF-ben csak szükség esetén lép életbe a kiegészítő kérés.','Szemkímélő CSS-szűrő CEF-ben nem vonatkozik a #game vászonra; az Electron működése nem változik.']},
    {v:'1.1.16',en:['Added Game Integration Runtime 2.0: shared visible game scenes, HUD/killfeed events, scoped observers and compatibility fingerprints.','Added passive GPU draw-call and matrix diagnostics, without changing opponent visibility or network/game state.','Kirka compatibility fingerprints, live shared runtime information and GPU diagnostics appear in Game Integration settings.','Direct ZIP and EXE distribution through a verified GitHub Release with SHA256 and truthful publisher-signing reports; Chrome warnings cannot be bypassed.'],hu:['Új Game Integration Runtime 2.0: közös játékállapotok, HUD/killfeed események, felszabaduló megfigyelők és kompatibilitási ujjlenyomatok.','Passzív WebGL-rajzolási és mátrixdiagnosztika; a játékadatokhoz és az ellenfelek láthatóságához nem nyúl.','A kompatibilitás és a közös játék-integráció állapota a Game Integration menüben is látszik.','Ellenőrzött, külön letölthető ZIP és EXE a GitHub Releases oldaláról, SHA256- és kiadói aláírásjelentéssel; a Chrome figyelmeztetéseit nem kerüli meg.']},
    {v:'1.1.15',en:['New animated dark-and-gold KS logo startup screen on both Electron and CEF.','CEF mouse: genuine game canvas pointer-lock request, native Chromium focus/cursor synchronization, and relative-motion diagnostics. Real-game behavior remains to be confirmed.','Single shared WebGL context observer; removes duplicate FPS watcher that previously prevented new integration subscribers from connecting.','Transparent optional publisher signing, unsigned-build warnings, and removal of encoded PowerShell shortcut commands.'],hu:['Új, sötét-arany KS logós betöltőanimáció Electronban és CEF-ben.','CEF egér: valódi játékbeli egérbefogás-kérés, natív Chromium-fókusz és kurzorállapot, relatív mozgás diagnosztikával. Az élő játékbeli működést még ellenőrizni kell.','Egyetlen közös WebGL-környezetfigyelő; a korábbi FPS-megfigyelő ütközésének megszüntetése.','Valódi kiadói aláírás támogatása, átlátható aláírásállapot és a kódolt PowerShell parancs eltávolítása.']},
    {v:'1.1.14',en:['Added optional WebGL exact-texture cosmetics and calibrated 3D viewmodel transforms; game compatibility varies by asset and CORS.','Earlier CEF V8 game integration and better native browser focus; pointer lock still needs live gameplay verification.','Native Kirka Join/Spectate UI, read-only game-event snapshots, visible profile/inventory/market data and sandboxed plugin snapshot API.','More local resource asset folders and optional mouse-held frame-yield workaround; all nonessential modules are opt-in.'],hu:['Választható WebGL 3D textúracsere és kalibrált fegyvermegjelenítés; az eredmény a játékfájloktól és a CORS-tól függ.','Korábbi CEF V8-integráció és jobb böngészőfókusz; az egérrögzítést élő játékban még ellenőrizni kell.','A Kirka saját Join/Spectate felülete, látható statisztika-, profil-, inventory- és marketadatok, korlátozott JS-plugin adatelérés.','További helyi erőforrásmappák és opcionális egérnyomásos fagyáscsökkentés.']},
    {v:'1.1.13',en:['Shared Kirka.io game-integration modules for match, lobby, profile, friends and inventory views.','HUD statistics augmentation, validated drag-and-drop Quick Join, and optional friend spectating when the game exposes a valid room URL.','Passive WebGL diagnostics, pointer lock event logging and improved CEF browser focus; 3D skin replacement and live CEF pointer lock still require testing.','Richer Workshop room presets for visible mode, map and weapon selectors.'],hu:['Közös Kirka.io-integrációs modulok a meccs, lobby, profil, barátlista és inventory képernyőkhöz.','HUD-statisztikák, ellenőrzött behúzható szobalink és feltételes megfigyelési gomb, ha a játék szobalinket mutat.','Passzív WebGL-diagnosztika, egérbefogási naplózás és CEF-fókuszjavítás; a 3D skincsere és a CEF éles egértesztje még hátravan.','Részletes szobapresetek a látható játékmód-, pálya- és fegyverválasztókhoz.']},
    {v:'1.1.12',en:['Local Workshop with weapon cosmetics, Custom Skin Link, room presets, player notes, inventory favorites and manual plugin previews.','Opt-in exact-path image/audio/CSS resource swapper in Electron and CEF.','Gameplay stat and quick-join improvements without changing server state.'],hu:['Helyi Workshop: fegyverkinézet, Custom Skin Link, szobapresetek, játékosjegyzetek, inventory-kedvencek és biztonságos plugin-előnézet.','Választható kép-, hang- és CSS-erőforráscsere Electronban és CEF-ben.','Játék-HUD és gyorscsatlakozás, a szerveradatok módosítása nélkül.']},
    {v:'1.1.12',en:['Fix Kirka.io mouse capture and game cursor release on both browser engines.','Add separate safe gameplay overlays for keystrokes, hitmarker style, game stats, quick join and screenshots in Electron.','Add feature status and native input diagnostics.'],hu:['Egérbefogás és egérkurzor-felszabadítás javítása mindkét motorban.','Biztonságos játékbeli kiegészítők: billentyűzet, találatjelzés, statisztika, gyorscsatlakozás és Electron-képernyőkép.','Funkció- és beviteli diagnosztika.']},
    {v:'1.1.10',en:['Fix CEF engine switching with a navigation fallback when JavaScript postMessage acknowledgement is missing.','Test the real CEF renderer-to-native bridge on Windows, not just the launcher.','Show actionable timeout feedback instead of an endless Requesting state.'],hu:['Javított CEF motorváltás tartalék natív útvonallal, ha a JavaScript üzenet nem jut el a programhoz.','Valódi CEF JavaScript→natív kommunikáció tesztje Windows alatt.','Végtelen kérésállapot helyett használható hibaüzenet.']},
    {v:'1.1.9',en:['Launcher supervises CEF/Electron native readiness and only then commits switches.','Native switch probes on Windows for both engine directions.','FPS startup flag verification and browser callback diagnostics, without promising GPU FPS.'],hu:['A launcher a natív indulásig felügyeli a CEF/Electron váltást.','Mindkét motorirány valódi Windowsos próbaindítása.','FPS-indítási kapcsolók és böngészős animációs ütem diagnosztikája, GPU-FPS ígérete nélkül.']},
    {v:'1.1.8',en:['Fixed active engine identification and acknowledged engine switching.','Unlimited FPS now enables the experimental Chromium uncapping request.','Preserves the old engine on restart failures.'],hu:['Javított motorfelismerés és visszaigazolt motorváltás.','Korlátlan FPS választásakor kísérleti Chromium-feloldás és újraindítás.','A régi motor nyitva marad hiba esetén.']},
    {v:'1.1.7',en:['Bundle both .NET 10 runtimes for CEF offline startup.','Fix CEF Windows smoke diagnostics and optional Electron graphics DLL.','Require passing engine tests before release packaging.'],hu:['A CEF mellé mindkét .NET 10 futtatókörnyezet bekerül.','Javított CEF-indítási hibakeresés és Electron-függőségek.','Csak mindkét motorteszt után készül telepítő.']},
    {v:'1.1.6',en:['Replaced the empty PowerShell window with a native English engine installer with visible logs.','Setup now automatically installs both engines online; CEF starts by default.','Switch between CEF and Electron in Client > General; changing engines restarts KS Client.'],hu:['Üres terminál helyett saját angol nyelvű motortelepítő ablak naplóval.','Telepítés után mindkét motor automatikusan települ az internetről; az alapmotor CEF.','Motorváltás a Kliens > Általános menüben, automatikus újraindítással.']},
    {v:'1.1.2',en:['Fixed existing-installation detection for upgrades, including previous WebView2 releases.','Reworked setup file replacement with rollback and Retry / Cancel recovery.','English-labelled native setup and uninstaller buttons, independent of Windows display language.'],hu:['Javított telepítési hely felismerés és verziófrissítés, régebbi WebView2 kiadásokról is.','Biztonságosabb fájlcsere visszaállítással és Újra / Mégse választással.','Saját angol feliratú telepítő- és eltávolító gombok a Windows nyelvétől függetlenül.']},
    {v:'1.1.1',en:['English-only Windows installer, engine selector, engine setup and maintenance messages.','Added Windows Installed apps registration and an English uninstaller with optional settings and profile removal.','Electron and CEF options and existing in-game settings are preserved.'],hu:['Angol nyelvű Windows-telepítő, motorválasztó és motortelepítő.','Windowsos eltávolító beállításmegtartással és opcionális profiltörléssel.','Az Electron/CEF motorok és korábbi beállítások megmaradtak.']},
    {v:'1.1.0',en:['Switched to selectable Electron and CEF engines.','Migrated the KS Client overlay and browser settings bridge.','The WebView2 host is no longer used.'],hu:['Választható Electron és CEF motorokra váltottunk.','Átkerült a KS Client menüje és a böngészőbeállítások kezelése.','A WebView2 motort az új kiadás már nem használja.']},
    {v:'1.0.11', en:['Removed nonfunctional Hitmarker, update downloader and Discord detection menu.','Moved version history to Client Overview.','Preserved Unlimited FPS, Eye Comfort and other gameplay settings.'], hu:['Eltávolítottuk a nem működő találatjelzőt, frissítésletöltőt és Discord-felismerés menüpontot.','A verziótörténet az Általános menübe került.','Megmaradt a korlátlan FPS, a Szemkomfort és a többi játékbeállítás.']},
    {v:'1.0.10',en:['Opt-in experimental Chromium FPS unlock with restart and recovery.','Restart clears stale Chromium launch flags when disabling the unlock.','Optional Kirka.io FPS reader for visible HTML HUD elements only.'],hu:['Külön kapcsolható kísérleti Chromium FPS-feloldás újraindítással és biztonságos visszaállítással.','Kikapcsoláskor az újraindítás eltávolítja a korábbi FPS-feloldó kapcsolókat.','Opcionális Kirka.io FPS-kiolvasás a látható HTML HUD-elemekből.']},
    {v:'1.0.9', en:['Reset default menu size to 100% and defer resizing until slider release to reduce redraw stutter.','Added Eye Comfort canvas color/softness filters, presets and optional break reminders.','Added Frame Stability diagnostics, measured WebGL antialiasing status and Pixel Perfect native-scaling action.','Added browser callback smoothness profiles and Adaptive Sync / camera comfort guidance.'], hu:['A menü alapmérete újra 100%, a méretezés csak a csúszka elengedésekor történik a szaggatás csökkentéséhez.','Szemkomfort-szín- és lágyítószűrők, profilok és opcionális szünetemlékeztetők.','Képkockastabilitás-diagnosztika, WebGL-élsimítás állapotának kijelzése és natív Pixel Perfect mód.','Böngészős képkockaütemezési profilok és útmutató az adaptív szinkronhoz és kamerakényelemhez.']},
    {v:'1.0.8',en:['Dedicated Electron/CEF browser graphics, controls and GPU diagnostics menus.','GPU acceleration and ANGLE backend settings with persistent per-user preferences.','Clearly differentiated browser rAF FPS and Kirka.io own in-game FPS.'],hu:['Külön Electron/CEF grafikai, böngészőfunkciós és GPU-diagnosztikai menük.','GPU-gyorsítás és ANGLE-választó felhasználónként mentve.','Böngészős rAF FPS és Kirka.io játékbeli FPS egyértelmű elkülönítése.']},
    {v:'1.0.7', en:['Added menu sound playback testing and local resource verification.','Fixed retry downloads and added a release-manifest generator for publishers.','Added Windows uninstaller support and improved crash-log handling.','Made theme colors more consistent and clarified browser callback FPS labels.'], hu:['Menühang-lejátszás tesztelése és helyi erőforrások ellenőrzése.','Ismételt frissítésletöltés javítása, valamint verziófájl-készítő segédeszköz a kiadónak.','Windowsos eltávolítóprogram és továbbfejlesztett hibanaplózás.','Egységesebb témaszínek és pontosabb böngészős FPS-feliratok.']},
    {v:'1.0.6', en:['Moved Performance under Gameplay and Interface under Personalization.','Increased the default settings menu size to 150% with crisp layout scaling.','Added 12 crosshair shapes, center-dot options, colored outlines and shadows.'], hu:['A Teljesítmény a Játékmenet, a Felület a Testreszabás csoportba került.','A beállításmenü alapmérete 150%-ra nőtt, éles elrendezési nagyítással.','12 célkeresztforma, állítható középpont, színes körvonalak és árnyékok.']},
    {v:'1.0.5', en:['Renamed the Windows window and application identity to KS Client for clearer Discord detection.','Added automatic monitor matching and 720p presets for both display modes.','Removed the unused browser-engine switch from the menu.'], hu:['Az ablak neve és a Windows-alkalmazásazonosító KS Client lett a Discord jobb felismeréséhez.','Automatikus monitorhoz igazítás és 720p a menü- és játékfelbontáshoz.','Eltávolítottuk a nem működő motorválasztó menüpontot.']},
    {v:'1.0.4', en:['Reorganized Settings into five main categories with related submenus.','Replaced native option popups with a custom dark selection menu.','Unified narrow scrollbars; moved the expandable release history into Updates.'], hu:['A beállítások öt áttekinthető főkategóriába és kapcsolódó almenükbe kerültek.','A natív választólistákat egyedi, sötét lenyíló menük váltották fel.','Egységes, keskeny görgetősávok; a lenyitható verziótörténet a Frissítések fülre került.']},
    {v:'1.0.3', en:['Refreshed dark interface and extended custom theme colors.','Added a built-in change summary and improved the EXE replacement workflow.'], hu:['Frissített sötét felület és több testreszabható témaszín.','Újdonságösszegzés és továbbfejlesztett EXE-csere a frissítőben.']},
    {v:'1.0.3', en:['Added the embedded orange K application icon and desktop shortcut installer.','Expanded Hungarian language support and simplified the Discord section.'], hu:['Beépített narancssárga K-ikon és asztali parancsikont készítő telepítő.','Bővített magyar nyelv és egyszerűsített Discord-rész.']},
    {v:'1.0.3', en:['Removed the native top menu and status bar from the game view.','Moved display settings first and updated the original selector styling.'], hu:['Eltűnt a natív felső menü- és állapotsor a játékablakból.','Előre kerültek a kijelzőbeállítások, és javult a választók megjelenése.']},
    {v:'1.0.0', en:['Introduced the Beta 1.0.0 branded KS Client build with the K logo.'], hu:['Megjelent az Beta 1.0.0 feliratú KS Client kiadás a K-logóval.']}
  ];
  function historyHTML() {
    return `<section class="ks-history" aria-label="Release history"><div class="ks-history-heading">${state.language==='hu'?'Frissítési előzmények':esc(L('Update History'))}</div>`+
      releaseHistory.map((r,index)=>`<details class="ks-release"${index===0?" open":""}><summary>${r.stable||r.v.startsWith("Beta ")?"KS Client ":"KS Client alpha "}${esc(r.v)}</summary><div class="ks-release-body"><ul>`+
        (state.language==='hu'&&r.hu?.length?r.hu:r.en).map(item=>`<li>${esc(L(item))}</li>`).join('')+
      `</ul></div></details>`).join('')+`</section>`;
  }

  function updateShellLanguage() {
    // Only the gear icon is visible; its localized accessible name remains below.
    $('ks-gear').setAttribute('aria-label',L('Open KS Client settings'));
    $('ks-panel').lang=Object.hasOwn(languageNames,state.language)?state.language:'en';
    $('ks-panel').setAttribute('aria-label',L('KS Client Settings'));

    $('ks-close').setAttribute('aria-label',L('Close Settings'));
    $('ks-brand-main').textContent=L('Settings');
    const section=L(currentGroup().key),page=translateTab(selectedTab);
    $('ks-brand-sub').textContent=section===page?section:selectedTab==='Weapon Studio'&&creative?section+'  /  '+L('Creative Studio')+'  /  '+page:section+'  /  '+page;
    $('ks-reset-main').textContent=L('Reset all settings');
    $('ks-reset-dialog-text').textContent=L('Reset all KS Client settings?');
    $('ks-reset-dialog-description').textContent=L('This restores defaults across all sections. Saved presets, notes and files are kept. Some changes apply on restart.');
    $('ks-reset-cancel').textContent=L('Cancel');
    $('ks-reset-confirm').textContent=L('Reset all settings');
    $('ks-cancel').textContent=L('Cancel');
    $('ks-apply').textContent='✓  '+L('Apply');
    if(!$('ks-autosave-status').hasAttribute('data-pending'))$('ks-autosave-status').textContent=L('Changes preview instantly');
  }

  const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const toggleRow = (label, desc, key) => `<div class="ks-row"><div><div class="ks-label">${label}</div><div class="ks-desc">${desc}</div></div><input type="checkbox" data-setting="${key}" ${state[key] ? 'checked' : ''} aria-label="${label}"></div>`;
  const rangeRow = (label, key, min, max, suffix = '%') => `<div class="ks-row"><div class="ks-label">${label}</div><div class="ks-stack"><input aria-label="${label}" data-setting="${key}" type="range" min="${min}" max="${max}" value="${Number(state[key])}"><span class="ks-val" data-for="${key}" data-unit="${suffix}">${state[key]}${suffix}</span></div></div>`;
  const selectRow = (label, desc, key, options, selected=state[key]) => `<div class="ks-row"><div><div class="ks-label">${label}</div><div class="ks-desc">${desc}</div></div><select class="ks-input" data-setting="${key}">${options.map(o => `<option value="${o.value}" ${o.hint?'data-hint="'+esc(o.hint)+'"':''} ${String(selected) === String(o.value) ? 'selected' : ''}>${o.label}</option>`).join('')}</select></div>`;
  const title = (t, s) => `<h2 class="ks-title">${t}</h2><p class="ks-sub">${s}</p>`;

  function themeScene(p,style={},glyph='',large=false){
    const r=Math.max(2,Math.floor((style.themeRadius??12)/3));
    const mark=glyph?'<path d="'+glyph+'" fill="none" stroke="'+p.accent+'" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>':
      '<path d="M2 1L9 6V25L2 31ZM11 14L31 2L10 27ZM15 20L20 15L31 30H23Z" fill="'+p.accent+'"/>';
    const pattern=style.themePattern==='Grid'?'linear-gradient('+p.accent+'10 1px,transparent 1px),linear-gradient(90deg,'+p.accent+'10 1px,transparent 1px)':
      style.themePattern==='Dots'?'radial-gradient('+p.accent+'24 1px,transparent 1px)':style.themePattern==='Stripes'?'linear-gradient(135deg,'+p.accent+'10 25%,transparent 25% 75%,'+p.accent+'10 75%)':'none';
    const glow=Math.round(100*(style.themeGlow??16)/100).toString(16).padStart(2,'0');
    const label=(x,y,line,text,color=p.text)=>large?
      '<text font-size="5.6" font-family="Segoe UI, sans-serif" font-weight="650" x="'+x+'" y="'+(y+2)+'" fill="'+color+'">'+esc(L(text))+'</text>':
      '<path d="M'+x+' '+y+'h'+line+'" stroke="'+color+'" stroke-width="3.5" stroke-linecap="round"/>';
    return `<span class="ks-theme-scene" style="background:radial-gradient(ellipse at 75% 85%,${p['lobby-glow']}${glow},transparent 70%),${p.bg}" aria-hidden="true">
      <svg viewBox="0 0 196 98" fill="none" style="background-image:${pattern};background-size:13px 13px">
        <rect width="196" height="19" fill="${p.bar}"/>
        <g transform="translate(7 3) scale(.40)">${mark}</g>
        ${label(25,9,38,'KS CLIENT')}
        <circle cx="158" cy="9" r="3" fill="${p.muted}"/><rect x="167" y="5" width="21" height="9" rx="3" fill="${p.accent}"/>
        <rect x="6" y="24" width="50" height="67" rx="${r}" fill="${p.panel}"/>
        <rect x="9" y="29" width="44" height="12" rx="3" fill="${p.selected}"/>
        ${label(14,35,28,'UI',p.accent)}${label(14,49,26,'Graphics',p.muted)}
        ${label(14,62,31,'Effects',p.muted)}${label(14,75,22,'Workshop',p.muted)}
        <rect x="62" y="24" width="127" height="44" rx="${r}" fill="${p.card}" stroke="${p.border}" stroke-width=".7"/>
        ${label(72,35,45,'Animations')}${label(72,48,29,'Accent glow',p.muted)}
        <rect x="161" y="30" width="20" height="10" rx="5" fill="${p.accent}"/><circle cx="176" cy="35" r="3.6" fill="${p['accent-contrast']}"/>
        <path d="M72 58H178" stroke="${p.input}" stroke-width="5"/><path d="M72 58H142" stroke="${p.progress}" stroke-width="5"/><circle cx="142" cy="58" r="4" fill="${p.text}"/>
        <rect x="96" y="74" width="40" height="17" rx="${r}" fill="${p.control}"/>
        <rect x="141" y="74" width="48" height="17" rx="${r}" fill="${p.accent}"/>
        ${label(103,82,24,'Cancel')}${label(151,82,26,'Apply',p['accent-contrast'])}
      </svg></span>`;
  }
  function paletteTiles() {
    return themeFamilies.map(({label,names,featured,effects})=>
      `<section class="ks-palette-family"><h4>${esc(L(label))}</h4>
        <div class="${featured?'ks-fx-grid':'ks-palette-grid'} ks-theme-grid" role="group" aria-label="${esc(L(label))}">
        ${names.map(name=>{
          const p=resolvedPalette({themePreset:name});
          const glyph=featured?featuredThemes[name][4]:'';
          return `<button type="button" class="${featured?'ks-fx-swatch':'ks-palette-tile'} ks-theme-tile"
            style="--sw-accent:${p.accent};--sw-bg:${p.bg}" data-palette="${esc(name)}" aria-pressed="${state.themePreset===name}">
            ${themeScene(p,effects,glyph)}<span class="ks-theme-name">${esc(featured?L(name).replace(/ VFX$/,''):name)}<i style="background:${p.accent}"></i></span>
          </button>`;
        }).join('')}
        </div></section>`
    ).join('');
  }
  function easyTheme(){
    const t=(en,hu)=>esc(state.language==='hu'?hu:L(en));
    const list=(state.communityThemes||[]).map(parseTheme).filter(Boolean);
    const options=Object.keys(themePalettes).map(name=>'<option value="p'+esc(name)+'">'+esc(L(name))+'</option>').join('');
    const saved=list.map((d,i)=>'<option value="s'+i+'">'+esc(d.name)+'</option>').join('');
    const labels={accent:t('Accent','Kiemelés'),bg:t('Background','Háttér'),panel:t('Panels','Panelek'),text:t('Text','Szöveg')};
    const p=resolvedPalette();
    return `<section class="ks-card" id="ks-easy-theme" translate="no">
      <h3 class="ks-section-heading">${t('Easy Theme Creator','Egyszerű témakészítő')}</h3>
      <div class="ks-easy-layout">
        <div class="ks-easy-sample">${themeScene(p,state,'',true)}</div>
        <div class="ks-easy-controls">
          <div class="ks-easy-row"><select aria-label="${t('Base theme','Kiinduló téma')}" id="ks-easy-base">
          <option value="">${t('Current colors','Jelenlegi színek')}</option>${saved}${options}</select>
          <input type="text" maxlength="60" id="ks-easy-name" aria-label="${t('Theme name','Téma neve')}" placeholder="${t('Theme name','Téma neve')}"></div>
          <div class="ks-easy-colors">${Object.entries(labels).map(([k,label])=>`<label><input data-tone="${k}" type="color" value="${p[k]}">${label}</label>`).join('')}</div>
          <div class="ks-easy-row"><button type="button" class="ks-btn" data-easy="save">${t('Save theme','Téma mentése')}</button>
          <button type="button" class="ks-btn primary" data-easy="use">${t('Apply colors','Színek alkalmazása')}</button></div>
          <div class="ks-hint" id="ks-easy-status" role="status">${t('Other shades update automatically.','A többi árnyalat automatikusan igazodik.')}</div>
        </div>
      </div>
    </section>`;
  }
  function bindEasyTheme(){
    const box=$('ks-easy-theme');if(!box)return;
    const base=$('ks-easy-base'),name=$('ks-easy-name'),status=$('ks-easy-status');
    const inputs=[...box.querySelectorAll('[data-tone]')];
    const t=(en,hu)=>state.language==='hu'?hu:L(en);
    const saved=()=>(state.communityThemes||[]).map(parseTheme).filter(Boolean);
    function colors(){
      const {accent,bg,panel,text}=Object.fromEntries(inputs.map(el=>[el.dataset.tone,el.value]));
      const p=resolvedPalette({themePreset:'Custom',customAccent:accent,customPanel:panel,customBackground:bg,
        customText:text,customMuted:blendColors(panel,text,.69)});
      return Object.fromEntries(Object.entries(colorSettings).map(([key,[role]])=>[key,p[role]]));
    }
    function preview(){
      const p=resolvedPalette(colors());
      box.querySelector('.ks-easy-sample').innerHTML=themeScene(p,state,'',true);
      const light=color=>color.slice(1).match(/../g).reduce((sum,code,i)=>{
        const v=parseInt(code,16)/255;
        return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
      },.05);
      const a=light(p.text),b=light(p.panel),ratio=Math.max(a/b,b/a);
      status.textContent=t('Text contrast','Szövegkontraszt')+' '+ratio.toFixed(1)+'∶1'+
        (ratio<4.5?t(' · Choose more distinct text and panel colors.',' · Válassz jobban elkülönülő szöveg- és panelszínt.'):'');
    }
    base.onchange=()=>{
      const key=base.value,item=key.startsWith('s')?saved()[+key.slice(1)]:null;
      const p=resolvedPalette(item?.colors||(key?{themePreset:key.slice(1)}:state));
      for(const field of inputs)field.value=p[field.dataset.tone];
      name.value=item&&!item.author?item.name:'';
      preview();
    };
    for(const input of inputs)input.oninput=preview;
    box.addEventListener('click',event=>{
      const action=event.target.closest('[data-easy]')?.dataset.easy;
      if(!action)return;
      try{
        if(action==='use'){
          Object.assign(state,colors(),{themePreset:'Custom'});
          themeEffectsOffer=null;updateThemeEffectsOffer();save();apply();renderTab();
          $('ks-easy-status').textContent=t('Colors applied.','Színek alkalmazva.');
          return;
        }
        const item=parseTheme({format:'ks-theme',api:1,name:name.value,colors:colors()});
        if(!item){status.textContent=t('Enter a theme name.','Adj nevet a témának.');name.focus();return;}
        const list=saved(),key=list.findIndex(d=>d.name===item.name&&!d.author);
        if(key>=0&&base.value!=='s'+key){status.textContent=t('Choose this saved theme first or enter another name.','Előbb válaszd ki ezt a mentett témát, vagy adj másik nevet.');return;}
        if(key>=0)list[key]=item;
        else if(list.length<24)list.push(item);
        else{status.textContent=t('Maximum 24 saved themes.','Legfeljebb 24 téma menthető.');return;}
        commitStudio({communityThemes:list});renderTab();
        const select=$('ks-easy-base');
        select.value='s'+list.indexOf(item);select.dispatchEvent(new Event('change'));
        $('ks-easy-status').textContent=t('Saved locally.','Helyben mentve.');
      }catch(err){status.textContent=err.message;}
    });
  }
  function currentAccent() {
    const candidate = themeColors[state.themePreset] || state.customAccent;
    return /^#[0-9a-f]{6}$/i.test(String(candidate)) ? candidate : amberPalette.accent;
  }
  const isHexColor = color => typeof color==='string' && /^#[0-9a-f]{6}$/i.test(color);
  const themeColor = (color,fallback) => isHexColor(color) ? color : fallback;
  function blendColors(background, foreground, fraction) {
    return '#'+[1,3,5].map(offset=>{
      const start=parseInt(background.slice(offset,offset+2),16),end=parseInt(foreground.slice(offset,offset+2),16);
      return Math.round(start+(end-start)*fraction).toString(16).padStart(2,'0');
    }).join('');
  }
  function themeContrast(hex) {
    const rgb=[1,3,5].map(offset=>parseInt(hex.slice(offset,offset+2),16)/255)
      .map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4);
    return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722 > .19 ? '#101115' : '#ffffff';
  }
  function resolvedPalette(prefs=state) {
    const preset=Object.hasOwn(themePalettes,prefs.themePreset)?themePalettes[prefs.themePreset]:null;
    const base=Object.fromEntries(Object.entries(baseColors).map(([key,[role]])=>[
      role,preset?.[role]||themeColor(prefs[key],defaults[key])
    ]));
    const {accent,bg,panel,text}=base;
    const derived={
      bar:blendColors(bg,panel,.45),card:blendColors(panel,text,.035),control:blendColors(panel,text,.085),
      hover:blendColors(panel,accent,.19),selected:blendColors(panel,accent,.29),input:blendColors(bg,panel,.20),
      border:blendColors(panel,text,.26),'accent-contrast':themeContrast(accent),link:blendColors(accent,text,.29),
      progress:accent,badge:blendColors(panel,accent,.17),'lobby-glow':accent
    };
    for(const [key,[role]] of Object.entries(extraColors))derived[role]=themeColor(prefs[key],preset?.[role]||derived[role]);
    return {...base,...derived};
  }
  // These are Kirka's persisted UI preferences. Missing and unfamiliar values
  // are intentionally distinct from an explicit Off.
  const nativeEffects = {
    'Player colors':['Mods → Players → Texture','PLAYERS___SETTING/RENDER_TEXTURE___SETTING'],
    Hitmarker:['Hitmarker','HITMARKER___SETTING/HITMARKER_ENABLED___SETTING'],
    Bullet:['Effects → Bullets','EFFECTS___SETTING/RENDER_BULLETS___SETTING'],
    'Bullet Trail':['Effects → Bullets','EFFECTS___SETTING/RENDER_BULLETS___SETTING'],
    'Damage numbers':['Damage Numbers','GRAPHICS___SETTING/DAMAGE_NUMBERS___SETTING'],
    'Damage Indicator':['Damage Indicator','GRAPHICS___SETTING/DAMAGE_INDICATOR___SETTING'],
    'Bullet Holes':['Effects → Holes','EFFECTS___SETTING/RENDER_DECALS___SETTING']
  };
  function nativeFlag(key) {
    try {
      const value=localStorage.getItem('SETTINGS___SETTING/'+key);
      if(value==='1')return true;
      if(value==='0')return false;
    } catch {}
    return null;
  }
  function confirmedMarkersEnabled() {
    return nativeFlag(nativeEffects.Hitmarker[1])===true &&
      nativeFlag('HITMARKER___SETTING/HITMARKER_PREDICT___SETTING')===false;
  }
  function nativeEffectStatus(section) {
    const entry=nativeEffects[section];
    if(!entry)return '';
    const enabled=nativeFlag(entry[1]);
    let status=enabled===null?'Unknown':enabled?'On':'Off';
    let detail='';
    if(section==='Hitmarker' && enabled && !confirmedMarkersEnabled())detail=' · '+L('Disable hit prediction in Kirka to use a confirmed hitmarker.');
    const resource=section==='Damage numbers'?'damage':section==='Bullet'?'shot':section==='Bullet Trail'?'trail':section==='Bullet Holes'?'hole':null;
    if(resource && enabled){
      const stage=window.__KS_COMBAT_GRAPHICS__?.status?.(resource,state,defaults) || 'Unknown';
      detail+=' · '+L(stage);
    }
    return `<p class="ks-note" role="status">${esc(L(entry[0]))} · ${esc(L(status))}${esc(detail)}</p>`;
  }
  // Static vector badges. Cache only the equipped kill badge and let the
  // compositor move it as one image. No particle timers or game-frame hooks.
  const svgUrl=svg=>'data:image/svg+xml,'+encodeURIComponent(svg);
  function badgeArtwork(group,style,prefs){
    const [a,b]=projectiles.colorsFor(group,style,prefs);
    const kind=style.slice(0,-4),kill=group==='kill';
    const dark='#100e1a',metal='url(#metal)',gem='url(#gem)';
    const path=(d,fill=metal,stroke='none',w=1)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
    const ring=(r,col=b,w=2)=>`<circle r="${r}" fill="none" stroke="${col}" stroke-width="${w}"/>`;
    const wrap=(t,body)=>`<g transform="${t}">${body}</g>`;
    const radial=(n,body,offset=0)=>Array.from({length:n},(_,i)=>wrap('rotate('+(offset+i*360/n)+')',body)).join('');
    const mirror=body=>body+wrap('scale(-1 1)',body);
    const flares=radial(4,path('M-3 -38L0 -93L3 -38Z',b)+path('M-6 -57L0 -74L6 -57Z',a));
    const burst=radial(8,path('M-8 -39L-1 -93L9 -44L6 -19Z',metal,dark,1)+path('M8 -60L23 -77L16 -54Z',a));
    const target=ring(46,b,4)+ring(55,a,2)+ring(69,b,1)+flares+radial(12,path('M-3 -81L0 -73L3 -81Z',b),15);
    const ice=radial(8,path('M0 -95L13 -56L0 -25L-13 -56Z',metal,b,1.8)+
      path('M0 -95L0 -30L-11 -56Z',a)+path('M0 -33L-20 -50L0 -21L20 -50Z',b)+path('M13 -42L26 -68L22 -48Z',metal));
    const bolts=radial(8,path('M0 -18L-12 -52L1 -47L-5 -72L17 -94L3 -69L12 -37L-2 -41Z',metal,b,1.6)+
      path('M-6 -46L-20 -58L-17 -71L-30 -80M8 -46L24 -54L25 -64','none',a,2));
    const flame=path('M-12 -28C-46 -50 -12 -64 -19 -90Q-3 -82 -10 -60C9 -74 -6 -78 8 -97C7 -69 27 -67 17 -47Q28 -50 24 -65Q36 -43 10 -28Z',metal,a,2)+
      path('M-10 -31Q-18 -47 -3 -59Q-6 -49 1 -47L9 -67Q21 -43 5 -30Z',b)+path('M-24 -60Q-35 -69 -26 -77Z',a);
    const bio=radial(3,path('M-6 -10C-69 -20 -45 -80 -19 -87C-56 -44 -15 -25 0 -45C15 -25 56 -44 19 -87C45 -80 69 -20 6 -10L4 -16L-4 -16Z',gem,b,2))+
      ring(42,a,9)+ring(42,b,2)+ring(13,b,4);
    const wings=mirror(path('M22 -13L87 -60L79 -35L43 -10L82 -27L72 -7L43 7L72 1L58 17L23 24Z',metal,b,2)+
      path('M26 -9L77 -43L33 -6L70 -17L32 6L63 9L29 14Z',a));
    const star=path('M0 -12L3 -4L12 -4L5 2L8 10L0 5L-8 10L-5 2L-12 -4L-3 -4Z',metal,b,1);
    const eyes=kind==='Fire'||kind==='Lightning'?b:dark;
    const skull=path('M0 -47C-24 -47 -43 -32 -39 -6L-34 6L-37 16L-30 22L-22 22L-18 40L-10 46H10L18 40L22 22L30 22L37 16L34 6L39 -6C43 -32 24 -47 0 -47Z',metal,dark,5)+
      mirror(path('M-31 -16Q-12 -1 -4 -3Q-3 16 -22 14Q-35 12 -31 -16Z',eyes,dark,3)+
        path('M-33 14L-19 18L-13 25L-17 19Z',dark)+path('M-18 32L-5 35H0M-12 28L-11 39M-6 28L-5 42','none',dark,2.4))+
      path('M0 5L-8 23L0 19L8 23Z',dark)+path('M0 29V42M-14 -44L-8 -32L-12 -30L-4 -20','none',dark,2.5);
    let artwork;
    if(Object.hasOwn(seasonalThemes,style)&&kill){
      const disk=(x,y,r,fill,line=dark,w=2)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${line}" stroke-width="${w}"/>`;
      const shield=(fill,line)=>path('M0 -77Q26 -56 60 -56L54 11Q50 55 0 83Q-50 55 -54 11L-60 -56Q-26 -56 0 -77Z',fill,line,5);
      const ribbon=(fill,title)=>mirror(path('M43 40L93 28L82 44L91 56L48 68Z',fill,dark,3))+
        path('M-67 34Q0 55 67 34L68 62Q0 82 -68 62Z',fill,dark,3)+
        `<text x="0" y="63" text-anchor="middle" fill="#26160f" font-family="Arial,sans-serif" font-weight="900" font-size="17">${title}</text>`;
      switch(kind){
        case 'Christmas':{
          const bell=path('M-24 18Q-19 13 -20 -6Q-21 -31 0 -31Q21 -31 20 -6Q19 13 24 18Z',metal,dark,3)+
            path('M-13 9Q-21 -9 -7 -23Q-12 -7 -7 8Z',b)+path('M-20 8Q0 2 20 8','none','#865024',3)+
            path('M-25 19C-25 5 25 5 25 19C25 31 -25 31 -25 19Z','#683316',b,3)+disk(0,22,6,metal);
          const leaf=path('M0 -46Q10 -64 22 -65L22 -73L49 -88L44 -69L51 -65L33 -60L38 -52Q18 -55 0 -40Z','#33954b',dark,2)+
            path('M5 -47L42 -78','none','#a0d05c',2);
          artwork=shield('#792025',a)+mirror(wrap('translate(26 -4) rotate(-23)',bell)+leaf)+
            disk(0,-53,9,'#fe3538')+mirror(disk(10,-41,8,'#da1824')+disk(8,-44,2,'#fff','none'))+ribbon(metal,'XMAS KILL');
          break;
        }
        case 'Santa':
          artwork=disk(0,-6,61,a,b,4)+mirror(
            path('M55 39Q84 7 72 -31M66 21L87 7L78 23L61 29M73 -3L88 -20L83 -2L72 7M67 -16L60 -29L75 -16','none',b,4)+
            path('M18 -38Q49 -52 50 -86M37 -56Q27 -61 33 -76M45 -65Q66 -61 64 -80','none',b,5))+
            path('M-38 -19Q-54 15 -14 33L0 41L14 33Q54 15 38 -19Z',b,dark,3)+disk(0,-11,28,'#ffb187')+
            mirror(disk(12,-12,4,dark)+path('M0 -1Q13 -12 30 1L41 -2Q34 20 0 7Z','#fff','#b9ccdc',2))+
            disk(0,-4,7,'#ef4a39')+path('M-37 -29Q-17 -88 32 -60L48 -38Q29 -48 32 -28Z',a,dark,3)+
            path('M-36 -18Q-40 -24 -34 -33Q0 -47 34 -33Q40 -24 36 -18Q0 -29 -36 -18Z',b,dark,2)+
            disk(45,-38,9,b)+ribbon(b,'HO-HO-HO!');
          break;
        case 'Easter':
          artwork=shield('#31877e',b)+mirror(
            wrap('translate(65 8) rotate(14)',path('M-16 0C-12 -38 12 -38 16 0C22 34 -22 34 -16 0Z',metal,dark,2)+
              path('M-16 -7L0 2L16 -7M-15 5L0 14L15 5','none','#65e8c1',5))+
            path('M4 -25Q25 -94 39 -91Q51 -79 24 -14Z',b,dark,3)+path('M12 -22Q24 -65 37 -81Q39 -55 19 -16Z',a))+
            disk(0,3,33,b,dark,3)+mirror(disk(14,0,4,dark)+disk(19,11,5,a,'none')+
              path('M0 10Q5 23 14 14','none',dark,2.4))+path('M-6 7Q0 2 6 7L0 13Z',dark)+ribbon(metal,'EASTER KILL');
          break;
        case 'Halloween':
          artwork=shield('#3b1a13','#ca8462')+mirror(
            path('M26 -30Q65 -64 95 -13Q68 -23 71 8Q54 -6 46 21L23 10Z','#291923','#c0896c',3)+
            path('M34 -23Q65 -36 71 8M35 -23Q51 -18 46 20','none','#7a4340',3))+
            wrap('translate(0 -10) scale(1.05)',skull)+disk(34,26,18,a)+
            path('M34 10L32 3L38 -1M25 25L31 24L24 19ZM42 25L36 24L43 19ZM24 29L32 32L35 29L44 28Q33 44 24 29Z',dark,dark,2)+ribbon(a,'KILL');
          break;
      }
    }else if(Object.hasOwn(seasonalThemes,style)){
      const dot=c=>`<circle r="6" fill="${c}" stroke="${dark}" stroke-width="2"/>`;
      const arcs=c=>radial(8,path('M10 -55Q22 -53 32 -46','none',c,5));
      switch(kind){
        case 'Christmas':
          artwork=arcs(a)+radial(8,path('M0 -93L6 -73L4 -48L0 -30L-4 -48L-6 -73Z',metal,dark,2))+dot('#f13231');
          break;
        case 'Santa':
          artwork=radial(8,path('M0 -18V-85M-13 -50L0 -36L13 -50M-12 -70L0 -56L12 -70','none',a,6)+
            path('M0 -94L7 -73L0 -67L-7 -73Z',metal,b,2)+path('M0 -82V-21','none',b,2.8))+dot(b);
          break;
        case 'Easter':
          artwork=radial(4,path('M8 -52Q36 -47 49 -20','none',a,5)+path('M-48 -20L-38 -36','none','#89f4d0',5))+
            radial(4,path('M0 -91V-35','none','#95f3ce',8)+path('M0 -90V-65','none',b,7))+
            radial(4,path('M0 -87V-55','none',a,7),45);
          break;
        case 'Halloween':
          artwork=arcs(a)+radial(4,path('M0 -93L7 -61L0 -33L-7 -61Z',metal,dark,2))+
            radial(4,path('M0 -94L-10 -64L-4 -66L-7 -38L11 -66L5 -65Z',b,dark,2),45)+dot(a);
          break;
      }
    }else if(kill){
      let front='',back='';
      switch(kind){
        case 'Standard':
          back=path('M0 -76L54 -52V25L0 71L-54 25V-52Z',dark,b,4)+wings+
            mirror(path('M-46 17L47 53C64 51 59 64 54 62Q48 73 42 61L-49 25Q-64 27 -58 15Q-53 6 -46 17Z',b,dark,2));
          break;
        case 'Headshot':
          back=target;
          front=path('M-26 -45L-35 -75L-14 -62L0 -90L14 -62L35 -75L26 -45Z',metal,b,2)+
            path('M18 -17L71 -72L26 -11Z',b)+wrap('translate(17 -17) scale(.24)',burst);
          break;
        case 'Critical':back=burst+flares;front=path('M5 -46L-4 -27L4 -25L-7 -6L18 -31L7 -32L19 -46Z',dark);break;
        case 'Toxic':back=bio;front=wrap('translate(0 -25) scale(.16)',bio);break;
        case 'Fire':back=flame+mirror(wrap('rotate(45) scale(.91)',flame))+wrap('translate(0 76) scale(1.46)',flame);break;
        case 'Cryo':back=ice+ring(49,b);break;
        case 'Lightning':back=bolts+ring(44,b,5);break;
        case 'Multi-kill':
          back=path('M0 -56L50 -32V38L0 75L-50 38V-32Z',dark,a,4)+wings+
            path('M-49 29L0 62L49 29L46 49L0 83L-46 49Z',gem,b,2)+
            wrap('translate(0 -75) scale(1.5)',star)+mirror(wrap('translate(29 -65)',star)+wrap('translate(61 34) scale(.7)',star));
          front=wrap('translate(0 -24)',star);break;
      }
      artwork=back+skull+front;
    }else{
      switch(kind){
        case 'Standard':artwork=ring(53,a,1.6)+radial(4,path('M0 -94L8 -40L0 -23L-8 -40Z')+path('M0 -94L-4 -43L0 -29Z',b)+path('M9 -46L18 -78L13 -45Z',a),45);break;
        case 'Critical':artwork=ring(53,a,3)+radial(4,path('M0 -98L15 -45L40 -23L9 -32L0 -18L-9 -32L-40 -23L-15 -45Z',metal,b,1.6)+path('M0 -82L5 -47L0 -40L-5 -47Z',a)+path('M18 -54L30 -68L21 -45Z',b),45);break;
        case 'Headshot':artwork=target+wrap('scale(.62)',skull);break;
        case 'Toxic':artwork=bio+radial(3,path('M-9 -53Q-24 -78 -10 -85Q-3 -87 -9 -53Z',a),60);break;
        case 'Fire':artwork=radial(4,wrap('scale(.82)',flame),45)+flares;break;
        case 'Cryo':artwork=ice;break;
        case 'Lightning':artwork=bolts;break;
        case 'Armor Break':artwork=radial(4,path('M-17 -53L-26 -79L-8 -71L-4 -37ZM5 -39L11 -64L28 -70L25 -55ZM26 -46L35 -57L38 -37L24 -25Z',gem,a,3)+path('M0 -96L6 -54L0 -24L-6 -54Z',b)+path('M32 -65L40 -82L43 -71Z',a));break;
      }
      artwork+=radial(4,path('M0 -21V-9M0 -72V-45','none',b,2.5));
    }
    const opacity=kill?1:bound(prefs.markerOpacity,0,100,100)/100;
    const turn=kill?0:bound(prefs.markerRotation,-180,180,0);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="-100 -100 200 200">
      <defs>
        <linearGradient id="metal" x2="0" y2="1"><stop stop-color="${b}"/><stop offset=".37" stop-color="${kind==='Multi-kill'?a:'#fff'}"/><stop offset=".64" stop-color="${kill&&kind==='Standard'?'#d7c7c7':a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
        <radialGradient id="gem"><stop stop-color="${dark}"/><stop offset=".7" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>
        <radialGradient id="aura"><stop stop-color="${a}" stop-opacity="0"/><stop offset=".55" stop-color="${a}" stop-opacity=".38"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></radialGradient>
      </defs><g opacity="${opacity}" transform="rotate(${turn})"><circle r="99" fill="url(#aura)"/>${artwork}</g></svg>`;
  }
  function markerPixels(){
    return isVfx('marker',state.markerStyle)?bound(state.markerVfxSize,24,96,64):bound(state.markerSize,12,96,28);
  }
  function markerArtwork(style, prefs) {
    if(isVfx('marker',style))return badgeArtwork('marker',style,prefs);
    const gap = bound(prefs.markerGap, 1, 14, 4);
    const inner = 16 - gap, outer = 16 + gap;
    const cross = `M2 2L${inner} ${inner}M30 2L${outer} ${inner}M2 30L${inner} ${outer}M30 30L${outer} ${outer}`;
    const plus = `M1 16H${inner}M31 16H${outer}M16 1V${inner}M16 31V${outer}`;
    const radius = Math.min(13, 4 + gap);
    const paths = {
      Classic: cross + 'M16 15v2', Cross: cross, 'Thin Cross': cross, 'Thick Cross': cross,
      Plus: plus, Ring: `M${16-radius} 16a${radius} ${radius} 0 1 0 ${2*radius} 0a${radius} ${radius} 0 1 0 -${2*radius} 0`,
      Diamond: `M16 ${16-radius}l${radius} ${radius}-${radius} ${radius}-${radius}-${radius}Z`,
      Square: 'M6 6h20v20H6Z', Triangle: 'M16 4L29 27H3Z',
      Heart: 'M16 28C11 24 2 17 2 10C2 4 11 1 16 9C21 1 30 4 30 10C30 17 21 24 16 28Z',
      Star: 'M16 2l4 10 11 1-8 7 3 10-10-6-10 6 3-10-8-7 11-1Z',
      'Double Cross': cross + plus, Arrows: 'M2 7l7 2-2-7M25 2l-2 7 7-2M2 25l7-2-2 7M25 30l-2-7 7 2',
      Minimal: 'M14 16h4', Neon: cross
    };
    if (!Object.hasOwn(paths,style)) return '';
    const color = themeColor(prefs.markerColor,'#ffffff');
    const outline = themeColor(prefs.markerOutlineColor,'#000000');
    const width = bound(prefs.markerWidth,1,8,3) * (style==='Thin Cross' ? 0.6 : style==='Thick Cross' ? 1.5 : 1);
    const line = (stroke,w,opacity) => `<path d="${paths[style]}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="-4 -4 40 40"><g transform="rotate(${bound(prefs.markerRotation,-180,180,0)} 16 16)" opacity="${bound(prefs.markerOpacity,0,100,100)/100}">`+
      (prefs.markerOutline ? line(outline,width+2*bound(prefs.markerOutlineWidth,1,5,1),1) : '')+
      (style==='Neon' ? line(color,width+4,.3) : '') + line(color,width,1) + '</g></svg>';
  }
  function bound(value,min,max,fallback) {
    return Number.isFinite(Number(value)) ? Math.max(min,Math.min(max,Number(value))) : fallback;
  }
  const markerStyles = ['Game','Classic','Cross','Thin Cross','Thick Cross','Plus','Ring','Diamond','Square','Triangle','Heart','Star','Double Cross','Arrows','Minimal','Neon'];
  const markerMotions = {
    Instant: [{opacity:1},{opacity:1}], 'Fade Out': [{opacity:1},{opacity:0}],
    Pop: [{transform:'scale(.55)'},{transform:'scale(1.25)',offset:.6},{transform:'scale(1)'}],
    Pulse: [{transform:'scale(1)'},{transform:'scale(1.4)',offset:.5},{transform:'scale(1)'}],
    Expand: [{transform:'scale(.55)'},{transform:'scale(1.5)',opacity:0}],
    Shrink: [{transform:'scale(1.35)'},{transform:'scale(.45)',opacity:0}],
    Ripple: [{transform:'scale(.4)',opacity:.6},{transform:'scale(1)',opacity:1,offset:.35},{transform:'scale(1.65)',opacity:0}]
  };
  function effectColor(label,key) {
    return `<label class="ks-row"><span class="ks-label">${L(label)}</span><input aria-label="${esc(L(label))}" type="color" data-setting="${key}" value="${themeColor(state[key],defaults[key])}"></label>`;
  }
  function playerEditor(){
    // All parts share a projection and a fixed viewBox. Only the two fills change on input.
    function block(x,y,w,h,depth){
      const rise=depth*.55;
      const front=`M0 0h${w}v${h}H0Z`;
      const top=`M0 0l${depth} -${rise}h${w}l-${depth} ${rise}Z`;
      const side=`M${w} 0l${depth} -${rise}v${h}l-${depth} ${rise}Z`;
      return `<g transform="translate(${x} ${y})">
        <path d="${front} ${side} ${top}"/>
        <path d="${side}" fill="#000" opacity=".29"/>
        <path d="${top}" fill="#fff" opacity=".26"/>
        <path d="${front}" fill="url(#ks-player-light)"/>
        <path d="${front} ${side} ${top}" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width=".8"/>
      </g>`;
    }
    const sample=`<div class="ks-preview ks-player-stage">
      <svg id="ks-player-sample" viewBox="0 0 180 184" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(L('Player colors'))}">
        <defs>
          <linearGradient id="ks-player-light" x2="0" y2="1">
            <stop stop-color="#fff" stop-opacity=".10"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/>
            <stop offset="1" stop-color="#000" stop-opacity=".10"/>
          </linearGradient>
          <radialGradient id="ks-player-shadow">
            <stop stop-color="#000" stop-opacity=".65"/><stop offset="1" stop-color="#000" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <ellipse cx="90" cy="164" rx="64" ry="12" fill="url(#ks-player-shadow)"/>
        <g transform="matrix(1 .09 0 1 0 -7.65)" data-player-model>
          <g fill="var(--player-body)">
            ${block(87,111,20,55,10)}${block(63,111,20,55,10)}
            ${block(110,62,18,53,9)}${block(62,60,46,49,11)}${block(42,62,18,53,9)}
          </g>
          <g fill="var(--player-head)">${block(64,20,40,38,14)}</g>
        </g>
      </svg></div>`;
    return sample+(visualsEnabled()?'':'<p class="ks-note">Custom visuals are off. Saved appearance changes are paused.</p>')+
      '<div class="ks-card">'+
      toggleRow('Solid player colors','Use the same colors on all players in a match.','playerColorsEnabled')+
      effectColor('Body color','playerBodyColor')+
      toggleRow('Separate head color','When off, the head uses the body color.','playerHeadSeparate')+
      effectColor('Head color','playerHeadColor')+'</div>'+
      '<p class="ks-hint">Keep player textures enabled in Kirka Mods. Restart to update loaded skins.</p>';
  }
  function updatePlayerPreview(){
    const sample=$('ks-player-sample');if(!sample)return;
    const body=themeColor(state.playerBodyColor,defaults.playerBodyColor);
    sample.style.setProperty('--player-body',body);
    sample.style.setProperty('--player-head',state.playerHeadSeparate?themeColor(state.playerHeadColor,defaults.playerHeadColor):body);
    const head=$('ks-body').querySelector('[data-setting="playerHeadColor"]');
    head.disabled=!state.playerHeadSeparate;
    head.closest('label').style.opacity=state.playerHeadSeparate?'1':'.48';
  }
  function markerEditor() {
    const tiles = markerStyles.map(style => `<button type="button" class="ks-btn" data-marker-choice="${style}" aria-pressed="${state.markerStyle===style}" title="${esc(L(style))}" aria-label="${esc(L(style))}" style="width:46px;height:46px;padding:8px;${state.markerStyle===style?'border-color:var(--ks-accent,#ffad37)':''}">${style==='Game'?'↺':markerArtwork(style,{...defaults,markerColor:'#ffffff'})}</button>`).join('');
    const badge=isVfx('marker',state.markerStyle);
    return vfxPicker('marker')+`<div class="ks-card"><div style="display:grid;grid-template-columns:repeat(auto-fill,46px);gap:6px">${tiles}</div>
      <div class="ks-preview" style="height:110px;display:grid;place-items:center"><span id="ks-marker-preview"></span></div>
      <button class="ks-btn" data-action="marker-test">${L('Test hit')}</button></div>` +
      (badge?vfxColors('marker')+rangeRow('Size','markerVfxSize',24,96,'px'):
        effectColor('Color','markerColor') + rangeRow('Size','markerSize',12,96,'px')+
      rangeRow('Thickness','markerWidth',1,8,'') + rangeRow('Center gap','markerGap',1,14,''))+
      rangeRow('Opacity','markerOpacity',0,100,'%') + rangeRow('Rotation','markerRotation',-180,180,'°')+
      (badge?'':toggleRow('Outline','','markerOutline')+effectColor('Outline color','markerOutlineColor')+
      rangeRow('Outline thickness','markerOutlineWidth',1,5,''))+
      selectRow('Animation','', 'markerMotion',optionNames(Object.keys(markerMotions)))+
      rangeRow('Duration','markerDuration',40,1000,'ms');
  }
  function updateMarkerPreview(test=false) {
    const node=$('ks-marker-preview');
    if(!node)return;
    const size=markerPixels();
    node.style.cssText=`display:grid;place-items:center;width:${size}px;height:${size}px`;
    node.innerHTML=isVfx('marker',state.markerStyle)
      ? `<img width="${size}" height="${size}" alt="" src="${svgUrl(markerArtwork(state.markerStyle,state))}">`
      : state.markerStyle==='Game'?markerArtwork('Cross',{...defaults,markerColor:'#ffffff'}):markerArtwork(state.markerStyle,state);
    if(test)node.animate(markerMotions[state.markerMotion] || markerMotions.Instant,{duration:bound(state.markerDuration,40,1000,220)});
  }
  // Coordinates use Kirka's displayed 200 × 200 indicator. The enclosing
  // group retains its native bearing, lifetime and simultaneous-hit stacking.
  const indicatorPaths={
    Classic:'M55 32 Q100 1 145 32 Q100 15 55 32Z',
    'Red Arc':'M45 37 Q100 -4 155 37 Q100 11 45 37Z',
    Arrow:'M100 6 L114 28 100 21 86 28Z',
    Triangle:'M100 5 L113 23 H87Z',
    Warning:'M100 4 L117 29 H83Z M99 12 H101 V20 H99Z M99 23 H101 V25 H99Z',
    Neon:'M57 30 Q100 4 143 30 Q100 13 57 30Z',
    Pulse:'M51 34 Q100 0 149 34 Q100 13 51 34Z',
    Minimal:'M91 13 H109 V16 H91Z',
    'Screen Edge':'M45 2 H155 L143 8 H57Z'
  };
  const indicatorStyles=['Game',...Object.keys(indicatorPaths)];
  function indicatorArtwork(style,prefs) {
    if(!Object.hasOwn(indicatorPaths,style))return '';
    const color=themeColor(prefs.indicatorColor,'#ff4242');
    const outline=prefs.indicatorOutline ? '#171717' : color;
    return `<path d="${indicatorPaths[style]}" fill-rule="evenodd" fill="${color}" stroke="${outline}" stroke-width="${bound(prefs.indicatorWidth,1,8,2)}" opacity="${bound(prefs.indicatorOpacity,0,100,100)/100}"/>`;
  }
  function indicatorFilter(prefs) {
    const glow=bound(prefs.indicatorGlow,0,12,0);
    const color=themeColor(prefs.indicatorColor,'#ff4242');
    return 'opacity('+bound(prefs.indicatorOpacity,0,100,100)+'%)'+(glow?' drop-shadow(0 0 '+glow+'px '+color+')':'');
  }
  function indicatorEditor() {
    const tiles=indicatorStyles.map(style=>effectTile('indicatorStyle',style,style==='Game'?'↺':
      `<svg viewBox="38 -6 124 54">${indicatorArtwork(style,{...defaults,indicatorColor:'#ffffff'})}</svg>`)).join('');
    return tileGrid(tiles)+`<div class="ks-preview" style="height:140px"><svg id="ks-indicator-preview" viewBox="0 0 200 200" height="100%"></svg></div>
      <div role="group">${[0,90,180,270].map((deg,i)=>`<button class="ks-btn" data-bearing="${deg}" aria-label="${deg}°">${['↑','→','↓','←'][i]}</button>`).join('')}</div>`+
      effectColor('Color','indicatorColor')+rangeRow('Size','indicatorSize',50,140,'%')+
      rangeRow('Thickness','indicatorWidth',1,8,'')+rangeRow('Opacity','indicatorOpacity',0,100,'%')+
      toggleRow('Outline','','indicatorOutline')+rangeRow('Glow','indicatorGlow',0,12,'px')+
      selectRow('Animation','','indicatorMotion',optionNames(['Instant','Fade Out','Pulse']))+rangeRow('Duration','indicatorDuration',60,1500,'ms');
  }
  const indicatorSheet=document.createElement('style');
  let indicatorSignature='',previewBearing=0;
  // Only the edge style needs viewport geometry. Kirka already stores the
  // visible bearing in the SVG group's transform.
  let edgeSvg=null,edgeObserver=null,edgeResize=null;
  function edgeDistance(m,rect) {
    const cx=m.a*100+m.c*100+m.e,cy=m.b*100+m.d*100+m.f;
    const dx=-m.c,dy=-m.d;
    const horizontal=Math.abs(dx)<1e-6?Infinity:((dx>0?rect.right:rect.left)-cx)/dx;
    const vertical=Math.abs(dy)<1e-6?Infinity:((dy>0?rect.bottom:rect.top)-cy)/dy;
    return Math.min(horizontal,vertical);
  }
  function refreshEdges() {
    if(!edgeSvg?.isConnected)return;
    const groups=edgeSvg.querySelectorAll('g.damage-group');
    if(!groups.length)return;
    // One viewport read per batch. A path write can force the next matrix
    // read to synchronously update the SVG layout during a camera turn.
    const rect=edgeSvg.parentElement.getBoundingClientRect();
    const distances=Array.from(groups,group=>{
      const matrix=group.getScreenCTM();
      return matrix ? edgeDistance(matrix,rect) : null;
    });
    groups.forEach((group,index)=>{
      const distance=distances[index];
      if(!Number.isFinite(distance) || distance<=0)return;
      const path=group.querySelector(':scope > path');
      const shift=(94-distance)+'px';
      if(path && path.style.getPropertyValue('--ks-indicator-edge')!==shift){
        path.style.setProperty('--ks-indicator-edge',shift);
      }
    });
  }
  function bindEdge() {
    if(gameVisualsEnabled()&&state.indicatorStyle==='Screen Edge' && edgeSvg?.isConnected)return;
    edgeObserver?.disconnect();edgeResize?.disconnect();edgeSvg=null;
    if(!gameVisualsEnabled()||state.indicatorStyle!=='Screen Edge')return;
    edgeSvg=document.querySelector('.damage-indicator-container svg.damage-svg[viewBox="0 0 200 200"]');
    if(!edgeSvg)return;
    edgeObserver=new MutationObserver(refreshEdges);
    edgeObserver.observe(edgeSvg,{childList:true,subtree:true,attributes:true,attributeFilter:['transform']});
    edgeResize=new ResizeObserver(refreshEdges);edgeResize.observe(edgeSvg.parentElement);
    refreshEdges();
  }
  function configureIndicator() {
    const style=gameVisualsEnabled()?state.indicatorStyle:'Game';
    bindEdge();
    if(!Object.hasOwn(indicatorPaths,style)){
      indicatorSheet.remove();indicatorSignature='';return;
    }
    const signature=effectFields['Damage Indicator'].map(key=>state[key]).join('|');
    if(signature===indicatorSignature)return;
    indicatorSignature=signature;
    if(!CSS.supports('d','path("M0 0 L1 1")'))return;
    const target='.damage-indicator-container svg.damage-svg[viewBox="0 0 200 200"] .damage-group > path';
    const color=themeColor(state.indicatorColor,'#ff4242');
    const scale=bound(state.indicatorSize,50,140,100)/100;
    const animation=state.indicatorMotion==='Fade Out'?'ks-indicator-fade':state.indicatorMotion==='Pulse'?'ks-indicator-pulse':'none';
    indicatorSheet.textContent=`@keyframes ks-indicator-fade{to{opacity:0}}@keyframes ks-indicator-pulse{50%{opacity:.35}}
      ${target}{d:path("${indicatorPaths[style]}");fill:${color};fill-rule:evenodd;stroke:${state.indicatorOutline?'#171717':color};stroke-width:${bound(state.indicatorWidth,1,8,2)};scale:${scale};translate:0 ${style==='Screen Edge'?'var(--ks-indicator-edge,0px)':'0px'};transform-origin:100px 20px;filter:${indicatorFilter(state)};animation:${animation} ${bound(state.indicatorDuration,60,1500,400)}ms ease-out both}`;
    if(!indicatorSheet.isConnected)document.head.append(indicatorSheet);
  }
  function updateIndicatorPreview(test=false) {
    const svg=$('ks-indicator-preview');
    if(!svg)return;
    const native=state.indicatorStyle==='Game';
    const prefs=native?defaults:state;
    const scale=bound(prefs.indicatorSize,50,140,100)/100;
    const edge=state.indicatorStyle==='Screen Edge';
    svg.innerHTML=`<g transform="rotate(${previewBearing} 100 100)"><g transform="translate(0 ${edge?-6:0}) translate(100 20) scale(${scale}) translate(-100 -20)">${indicatorArtwork(native?'Classic':state.indicatorStyle,{...prefs,indicatorOpacity:100})}</g></g><circle cx="100" cy="100" r="3" fill="currentColor"/>`;
    const path=svg.querySelector('path');
    if(!path)return;
    path.style.filter=indicatorFilter(prefs);
    if(test&&!native)path.animate(prefs.indicatorMotion==='Pulse'?[{opacity:1},{opacity:.35},{opacity:1}]:
      prefs.indicatorMotion==='Fade Out'?[{opacity:1},{opacity:0}]:[{opacity:1},{opacity:1}],
      {duration:bound(prefs.indicatorDuration,60,1500,400),easing:'ease-out'});
  }
  function effectTile(key,style,art,width=48,height=width) {
    return `<button type="button" class="ks-btn" data-effect-key="${key}" data-effect-choice="${esc(style)}" aria-pressed="${state[key]===style}" title="${esc(L(style))}" aria-label="${esc(L(style))}" style="width:${width}px;height:${height}px;padding:7px;${state[key]===style?'border-color:var(--ks-accent,#ffad37)':''}">${art}</button>`;
  }
  function tileGrid(tiles,width=48) {
    return `<div class="ks-card" style="display:grid;grid-template-columns:repeat(auto-fill,${width}px);gap:6px">${tiles}</div>`;
  }
  const killSymbols={Game:'↺',Burst:'✷',Ripple:'◎',Diamond:'◆'};
  const digitStyles=['Game','Classic','Solid','Bold','Outline','Neon','Glow','Pixel','Shadow','Gradient','Minimal'];
  const digitFonts=['Game Default','Arial','Impact','Roboto','Orbitron','Rajdhani','Exo 2','Consolas','Montserrat','Barlow','Pixel','Arcade','Georgia'];
  function damageEditor() {
    const tiles=digitStyles.map(style=>effectTile('damageStyle',style,style==='Game'?'↺':
      `<canvas width="76" height="76" style="width:100%;height:100%" data-digit-tile="${style}"></canvas>`)).join('');
    return vfxPicker('damage')+tileGrid(tiles)+`<div class="ks-preview" style="height:100px;display:grid;place-items:center"><canvas id="ks-damage-preview" width="510" height="100" style="max-width:100%"></canvas></div>`+
      selectRow('Damage font','','damageFont',optionNames(digitFonts))+rangeRow('Size','damageSize',90,190,'px')+
      selectRow('Font weight','','damageWeight',[{value:'400',label:'400'},{value:'700',label:'700'}])+
      vfxColors('damage')+
      effectColor('Outline color','damageOutlineColor')+rangeRow('Outline thickness','damageOutlineWidth',0,12,'px')+
      rangeRow('Shadow','damageShadow',0,12,'px')+rangeRow('Glow','damageGlow',0,18,'px')+
      rangeRow('Opacity','damageOpacity',0,100,'%')+
      selectRow('Animation','','damageMotion',optionNames(['Game','Fade Out','Pulse']));
  }
  function updateDamagePreview() {
    const canvas=$('ks-damage-preview');
    if(!canvas)return;
    const art=window.__KS_DAMAGE_ART__;
    if(!art)return;
    function paint(target,values,style,source=state){
      const ctx=target.getContext('2d');ctx.clearRect(0,0,target.width,target.height);
      const prefs={...source,damageStyle:style};
      const scale=target.height/228,step=target.width/values.length;
      for(let i=0;i<values.length;i++){
        const digits=values[i];
        ctx.save();ctx.translate(step*(i+.5),target.height/2);ctx.scale(scale,scale);
        ctx.font='600 166px "Exo 2", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
        for(let j=0;j<digits.length;j++){
          const x=(j-(digits.length-1)/2)*104;
          if(style==='Game'){ctx.fillStyle='#fff';ctx.fillText(digits[j],x,0);}
          else art.draw(ctx,digits[j],x,0,prefs,CanvasRenderingContext2D.prototype.fillText);
        }
        ctx.restore();
      }
    }
    const samples=['148','235','42','310','194','407','520','1240','250','325','180','666'];
    const image=decodeSheet('damage',updateDamagePreview);
    if(!image||image.complete)for(const tile of $('ks-body').querySelectorAll('[data-vfx-damage]:not([data-painted])')){
      const rect=swatches?.damage?.boxes[tile.dataset.vfxDamage];
      if(rect&&image.naturalWidth){
        tile.getContext('2d').drawImage(image,...rect,0,0,tile.width,tile.height);
        tile.dataset.painted='';
        continue;
      }
      const id='damage:'+tile.dataset.vfxDamage;
      if(!materialTiles.has(id)){
        const sample=document.createElement('canvas');
        sample.width=tile.width;sample.height=tile.height;
        paint(sample,[samples[tile.dataset.sample]],tile.dataset.vfxDamage,defaults);
        materialTiles.set(id,sample);
      }
      tile.getContext('2d').drawImage(materialTiles.get(id),0,0);
      tile.dataset.painted='';
    }
    paint(canvas,['7','32','105'],state.damageStyle);
    if(canvas.dataset.motion!==state.damageMotion || canvas.dataset.style!==state.damageStyle){
      canvas.dataset.motion=state.damageMotion;canvas.dataset.style=state.damageStyle;
      canvas.getAnimations().forEach(animation=>animation.cancel());
      if(state.damageStyle!=='Game' && state.damageMotion!=='Game'){
        const frames=state.damageMotion==='Pulse'?[1,.35,1,.35,1,0]:[1,.46,.1,0];
        canvas.animate(frames.map(opacity=>({opacity})),{duration:900});
      }
    }
    for(const tile of $('ks-body').querySelectorAll('[data-digit-tile]:not([data-painted])')){
      paint(tile,['8'],tile.dataset.digitTile,defaults);tile.dataset.painted='';
    }
  }
  const shotLookNames=projectiles?.bulletNames||['Game','Pixel','Rainbow','Energy','Neon','Laser','Fire'];
  const trailLookNames=['Game','Solid','Laser Beam','Fire Trail','Neon Trail','Plasma Trail','Electric Trail','Ice Trail','Energy Trail','Spark Trail','Rainbow Trail','Gradient Trail','Pixel Trail','Cosmic Trail','Pulse Trail'];
  function vfxColors(group){
    const [main,second]=vfxKeys(group,state[group+'Style']);
    return effectColor('Color',main)+effectColor('Secondary color',second);
  }
  function vfxPicker(group){
    if(!vfx[group])return '';
    const key=group+'Style';
    const note=['marker','kill','damage'].includes(group)
      ? `<p class="ks-note">${esc(L('The selected style applies to every event, regardless of hit type.'))}</p>` : '';
    return note+'<div class="ks-trail-picks">'+Object.keys(vfx[group]).map((style,i)=>{
      const [width,height]=group==='hole'?[164,164]:group==='shot'?[256,136]:[336,112];
      const art=group==='kill'||group==='marker'
        ? `<img src="${svgUrl(badgeArtwork(group,style,defaults))}" alt="">`
        : group==='damage'
        ? `<canvas width="336" height="144" data-vfx-damage="${esc(style)}" data-sample="${i}" aria-hidden="true"></canvas>`
        : `<canvas width="${width}" height="${height}" data-material-style="${esc(style)}" aria-hidden="true"></canvas>`;
      return `<button type="button" class="ks-btn" data-effect-key="${key}" data-effect-choice="${esc(style)}" aria-pressed="${state[key]===style}">
        ${art}<span>${esc(L(style))}</span></button>`;
    }).join('')+'</div>';
  }
  const holeLookNames=['Game','Classic','Dark','Burn','Neon','Energy','Plasma','Ice','Electric','Cracked','Pixel','Minimal'];
  function materialPreview(group,choices){
    const impact=group==='hole',tileWidth=impact?48:92,tileHeight=impact?48:66;
    const tiles=choices.map(style=>effectTile(group+'Style',style,
      `<canvas width="${(tileWidth-14)*2}" height="${(tileHeight-14)*2}" data-material-style="${style}" aria-hidden="true" style="width:100%;height:100%"></canvas>`,tileWidth,tileHeight)).join('');
    const width=impact?260:720,height=260;
    return vfxPicker(group)+tileGrid(tiles,tileWidth)+`<div class="ks-preview" style="min-height:${impact?100:252}px;display:grid;place-items:center">
      <canvas id="ks-material-preview" data-group="${group}" width="${width}" height="${height}" style="width:${impact?130:width}px;height:auto;max-width:100%" role="img"></canvas>
      <span id="ks-material-unavailable" class="ks-note" hidden>${esc(L('WebGL unavailable'))}</span>
      </div>`+(group==='trail'?`<button type="button" class="ks-btn" data-action="replay-trail">${esc(L('Replay shot'))}</button>`:'');
  }
  function projectileEditor(group){
    const isShot=group==='shot';
    return materialPreview(group,isShot?shotLookNames:trailLookNames)+
      vfxColors(group)+
      (isShot?rangeRow('Brightness','shotBrightness',20,180,'%')+rangeRow('Size','shotSize',35,100,'%'):
        rangeRow('Gradient','trailGradient',0,100,'%')+rangeRow('Thickness','trailWidth',25,100,'%')+
        rangeRow('Length','trailLength',10,100,'%')+rangeRow('Fade','trailFade',0,100,'%'))+
      rangeRow('Opacity',group+'Opacity',0,100,'%')+rangeRow('Glow',group+'Glow',0,100,'%')+
      rangeRow('Animation',group+'Animation',0,150,'%');
  }
  function holeEditor(){
    return materialPreview('hole',holeLookNames)+
      (isVfx('hole',state.holeStyle)?vfxColors('hole'):effectColor('Color','holeColor'))+selectRow('Texture','','holeTexture',optionNames(['Solid','Grain','Grid','Rings']))+
      rangeRow('Size','holeSize',25,100,'%')+rangeRow('Opacity','holeOpacity',0,100,'%')+
      rangeRow('Outline','holeOutline',0,100,'%')+rangeRow('Glow','holeGlow',0,100,'%');
  }
  let materialPreviewTimer;
  // Only immutable preset thumbnails go into this bounded cache. The large
  // preview always renders the user's current settings.
  const materialTiles=new Map();
  // Static thumbnails use the factory palette and never need a shader.
  // Decode each sheet lazily, then blit it only once per mounted tile.
  const swatches=window.__KS_SWATCHES__;
  delete window.__KS_SWATCHES__;
  const sheets=new Map();
  function decodeSheet(group,ready){
    const sheet=swatches?.[group];
    let image=sheets.get(group);
    if(sheet&&!image){
      image=new Image();sheets.set(group,image);
      image.onload=image.onerror=ready;
      image.src=sheet.url;
    }
    return image;
  }
  function paintMaterialTiles(canvas,group,render){
    const sheet=swatches?.[group];
    const image=decodeSheet(group,()=>{
      const active=$('ks-material-preview');
      if(active?.dataset.group===group)paintMaterialTiles(active,group,render);
    });
    if(image&&!image.complete)return;
    const key=group+'Style';
    for(const tile of $('ks-body').querySelectorAll('[data-material-style]:not([data-painted])')){
      const name=tile.dataset.materialStyle, id=group+':'+name;
      const rect=sheet?.boxes[name];
      if(rect&&image.naturalWidth)tile.getContext('2d').drawImage(image,...rect,0,0,tile.width,tile.height);
      else{
        // Development builds can also regenerate a sheet from the renderer.
        if(!materialTiles.has(id)){
          const sample=document.createElement('canvas');
          sample.width=tile.width;sample.height=tile.height;
          if(!render(sample,group,{...defaults,[key]:name},group==='trail'&&isVfx(group,name) ? .107 : .077))continue;
          materialTiles.set(id,sample);
        }
        tile.getContext('2d').drawImage(materialTiles.get(id),0,0);
      }
      tile.dataset.painted='';
    }
    canvas.dataset.ready='';
    if(sheet&&image.naturalWidth&&!canvas.dataset.rendered&&!workerFailed){
      const rect=sheet.boxes[state[key]];
      if(rect){
        const ctx=canvas.getContext('2d'),scale=Math.min(canvas.width/rect[2],canvas.height/rect[3]);
        const w=rect[2]*scale,h=rect[3]*scale;
        ctx.drawImage(image,...rect,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
      }
    }
  }
  let previewWorker=null,workerFailed=false,renderingFrame=null,nextFrame=null,previewRevision=0;
  let previewExpiry=0;
  function stopPreviewWorker(){
    clearTimeout(previewExpiry);
    previewWorker?.terminate();previewWorker=null;
    nextFrame=renderingFrame=null;
  }
  function displayFrame(job,bitmap){
    const {canvas,group,settings,age,revision}=job;
    if(!canvas.isConnected||!open||revision!==previewRevision){bitmap?.close();return;}
    let ok=true;
    if(bitmap){
      const ctx=canvas.getContext('2d');
      ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0);bitmap.close();
    }else ok=window.__KS_EFFECT_PREVIEW__(canvas,group,settings,age);
    canvas.hidden=!ok;
    $('ks-material-unavailable').hidden=ok;
    if(ok)canvas.dataset.rendered=String(revision);
  }
  function fallbackPreview(){
    const job=nextFrame||renderingFrame;
    stopPreviewWorker();workerFailed=true;
    if(job)displayFrame(job,null);
  }
  function queueFrame(job){
    // Do not queue unbounded work during a drag on a slow GPU.
    if(renderingFrame){nextFrame=job;return;}
    if(workerFailed){displayFrame(job,null);return;}
    renderingFrame=job;
    try{
      if(!previewWorker){
        const worker=previewWorker=window.__KS_EFFECT_PREVIEW__.startWorker?.();
        if(!worker){fallbackPreview();return;}
        worker.onerror=worker.onmessageerror=()=>{if(previewWorker===worker)fallbackPreview();};
        worker.onmessage=({data})=>{
          if(worker!==previewWorker){data?.close();return;}
          if(!data){fallbackPreview();return;}
          displayFrame(renderingFrame,data);
          renderingFrame=null;
          const queued=nextFrame;nextFrame=null;
          if(queued&&queued.revision===previewRevision&&queued.canvas.isConnected)queueFrame(queued);
        };
      }
      const {canvas,group,age,settings}=job;
      previewWorker.postMessage({width:canvas.width,height:canvas.height,group,settings,age});
    }catch{fallbackPreview();}
  }
  function updateMaterialPreview(replay=false){
    clearTimeout(materialPreviewTimer);
    const canvas=$('ks-material-preview');
    const revision=++previewRevision;
    nextFrame=null;clearTimeout(previewExpiry);
    if(!canvas){
      if(previewWorker)previewExpiry=setTimeout(stopPreviewWorker,12000);
      return;
    }
    const group=canvas.dataset.group,key=group+'Style',style=state[key];
    const render=window.__KS_EFFECT_PREVIEW__;
    canvas.setAttribute('aria-label',L(style)+' · '+L(selectedTab));
    const speed=isVfx(group,style)?(group==='shot'?8150:1400):1000;
    const still=group==='trail'&&isVfx(group,style) ? 0.107 : 0.077;
    const settings={};
    for(const g of group==='hole'?['hole']:['shot','trail']){
      const fields=effectFields[g==='hole'?'Bullet Holes':g==='shot'?'Bullet':'Bullet Trail'];
      for(const field of fields)if(!Object.hasOwn(vfxDefaults,field))settings[field]=state[field];
      for(const field of vfx[g]?.[state[g+'Style']]||[])settings[field]=state[field];
    }
    canvas.dataset.requested=String(revision);
    const animatedPreview=!!(swatches?.[group]&&render?.startWorker);
    function draw(age){
      if(!animatedPreview)return render?.(canvas,group,settings,age)===true;
      queueFrame({canvas,group,settings,age,revision});return true;
    }
    const drawn=draw(still);
    canvas.hidden=!drawn;
    $('ks-material-unavailable').hidden=drawn;
    if(!drawn)return;
    if(!canvas.hasAttribute('data-ready'))paintMaterialTiles(canvas,group,render);
    if(group==='hole'||(state.reduceMotion&&!replay))return;
    const start=performance.now();
    function frame(){
      if(!canvas.isConnected||!open||document.hidden)return;
      const elapsed=performance.now()-start;
      draw(elapsed<1720?Math.min((elapsed%860)/speed,.65):still);
      if(elapsed<1720)materialPreviewTimer=setTimeout(frame,previewDelay());
    }
    function previewDelay(){
      const cap=window.__KS_FRAME_PACER__?.getStats?.().effectiveLimit;
      return cap ? Math.max(34,Math.ceil(1000/cap)) : 34;
    }
    materialPreviewTimer=setTimeout(frame,previewDelay());
  }

  function killEditor() {
    return vfxPicker('kill')+tileGrid(Object.entries(killSymbols).map(([style,symbol])=>effectTile('killStyle',style,symbol)).join(''))+
      `<div class="ks-preview" style="height:142px;display:grid;place-items:center"><span id="ks-kill-preview" style="font-size:34px"></span></div>`+
      (isVfx('kill',state.killStyle)?vfxColors('kill')+rangeRow('Size','killVfxSize',32,140,'px'):
        effectColor('Color','killColor')+rangeRow('Size','killSize',16,72,'px'))+rangeRow('Duration','killDuration',120,1000,'ms');
  }
  let killImage,killImageKey;
  function equippedBadge(){
    const style=state.killStyle;
    if(!isVfx('kill',style))return null;
    const size=bound(state.killVfxSize,32,140,88);
    const [main,second]=vfx.kill[style];
    const key=style+size+state[main]+state[second];
    if(key!==killImageKey){
      killImageKey=key;
      killImage=new Image(size,size);killImage.alt='';killImage.style.display='block';
      killImage.src=svgUrl(badgeArtwork('kill',style,state));
      killImage.decode().catch(()=>{});
    }
    return killImage;
  }
  function styleKillSymbol(el) {
    const badge=equippedBadge();
    if(badge){
      el.replaceChildren(badge.cloneNode());
      if(!el.id)el.style.top='61%';
      return;
    }
    el.textContent=killSymbols[state.killStyle]||killSymbols.Game;
    el.style.fontSize=bound(state.killSize,16,72,34)+'px';
    el.style.color=themeColor(state.killColor,'#ffb839');
  }
  function animateKillSymbol(el) {
    if(isVfx('kill',state.killStyle)){
      const [from,peak,to]={
        Standard:['scale(.32)','scale(1.13)','translateY(-28%)'],
        Headshot:['rotate(-30deg) scale(1.6)','scale(.94)','scale(1.2)'],
        Critical:['scale(.28) rotate(15deg)','scale(1.27) rotate(-6deg)','scale(1.65)'],
        Toxic:['rotate(-80deg) scale(.5)','rotate(9deg)','rotate(18deg) translateY(12%)'],
        Fire:['translateY(25%) scale(.6)','scale(1.16)','translateY(-44%) scale(.86)'],
        Cryo:['scale(.25)','scale(1.14)','scale(1.4) rotate(14deg)'],
        Lightning:['translateX(-10%)','translateX(6%) scale(1.2)','translateX(-4%) scale(1.2)'],
        Christmas:['rotate(-28deg) scale(.5)','rotate(12deg) scale(1.13)','rotate(-9deg) translateY(-24%)'],
        Santa:['translateY(-45%) scale(.6)','translateY(6%) scale(1.1)','translateY(26%) scale(.75)'],
        Easter:['translateY(46%) scale(.64)','translateY(-16%) scale(1.14)','translateY(-32%)'],
        Halloween:['scaleX(.25) rotate(8deg)','scaleX(1.23)','scale(1.46)'],
        'Multi-kill':['scaleX(.22) translateY(36%)','scale(1.14)','translateY(-28%) scale(1.3)']
      }[state.killStyle.slice(0,-4)];
      const frames=[{opacity:.55,transform:from},{opacity:1,transform:peak,offset:.21},
        {opacity:1,transform:'none',offset:.43},{opacity:1,transform:'none',offset:.7},{opacity:0,transform:to}];
      return el.animate(state.reduceMotion?[{opacity:1},{opacity:1},{opacity:0}]:frames,
        {duration:bound(state.killDuration,120,1000,480),easing:'ease-out'});
    }
    return el.animate([{opacity:1,transform:'scale(.6)'},{opacity:0,transform:'translateY(-45%) scale(1.7)'}],
      {duration:bound(state.killDuration,120,1000,480),easing:'ease-out'});
  }
  function updateKillPreview(test=false) {
    const el=$('ks-kill-preview');
    if(!el)return;
    if(state.killStyle==='Game'){el.textContent=L('Game');el.style.fontSize='';el.style.color='';return;}
    styleKillSymbol(el);
    if(test){
      el.getAnimations().forEach(animation=>animation.cancel());
      animateKillSymbol(el);
    }
  }
  function colorRows(group,palette) {
    return Object.entries(group).map(([key,[role,label]])=>
      `<label class="ks-row"><span class="ks-label">${label}</span>
        <input data-setting="${key}" aria-label="${label}" type="color" value="${palette[role]}"></label>`
    ).join('');
  }
  const savedPresets = () => Array.isArray(state.customCrosshairPresets) ? state.customCrosshairPresets : [];
  const assetLabel = key => assetMeta[key] || 'No local file selected';
  const uploadRow = (titleText, description, key, accept) => `<div class="ks-row"><div><div class="ks-label">${titleText}</div><div class="ks-desc">${description}</div><div class="ks-asset-summary" data-asset-summary="${key}">${esc(assetLabel(key))}</div></div><div class="ks-stack"><label class="ks-btn" style="cursor:pointer">Browse<input type="file" data-asset="${key}" accept="${accept}" hidden></label><button class="ks-btn" data-clear-asset="${key}">Remove</button></div></div>`;

  function parseTheme(doc){
    if(doc?.format!=='ks-theme'||doc.api!==1||typeof doc.name!=='string'||!doc.name.trim()||
       !Object.keys(baseColors).every(k=>isHexColor(doc.colors?.[k])))return null;
    return {format:'ks-theme',api:1,name:doc.name.trim().slice(0,60),author:String(doc.author||'').slice(0,60),version:String(doc.version||'1').slice(0,24),
      colors:Object.fromEntries(Object.keys(colorSettings).map(k=>[k,themeColor(doc.colors[k],'')]))};
  }
  const CSS_LIMIT=262144;
  let styleMessage='',discordActivity={status:'waiting',enabled:true};
  const discordLabels={active:'Discord confirmed the activity.',waiting:'Waiting for Discord desktop.',off:'Activity sharing is off.',
    confirmed:'Discord confirmed both buttons.',partial:'Discord did not confirm both links. Reconnect Discord and check activity sharing.',
    rejected:'Discord rejected the activity.', 'missing-id':'Missing bundled Discord configuration.',
    'another-instance':'Another KS Client window is sharing activity.'};
  function discordStatus(){
    if(state.language==='hu'&&discordActivity.status==='confirmed')return 'A Discord mindkét gombot visszaigazolta.';
    if(state.language==='hu'&&discordActivity.status==='partial')return 'A Discord nem igazolta vissza mindkét linket. Csatlakozz újra, és ellenőrizd az aktivitás megosztását.';
    return L(discordLabels[discordActivity.status]||discordLabels.waiting);
  }
  function discordCard(){
    return '<div class="ks-card">'+
      '<label class="ks-row"><span class="ks-label">'+esc(L('Discord Rich Presence'))+'</span><span class="ks-stack">'+
      '<span id="ks-activity-choice" aria-hidden="true">'+esc(L(discordActivity.enabled?'On':'Off'))+'</span>'+
      '<input id="ks-activity-on" type="checkbox" role="switch" '+(discordActivity.enabled?'checked':'')+'></span></label>'+
      '<p class="ks-hint" role="status" id="ks-activity-status">'+esc(discordStatus())+'</p>'+
      '<p class="ks-hint">'+esc(state.language==='hu'?'A gombokat mások láthatják a Discord-profilodon, ha megosztod az aktivitásodat. Itt kipróbálhatod a linkeket.':'Discord shows the buttons to other viewers when you share your activity. Test the links here.')+'</p>'+
      '<div class="ks-stack"><button class="ks-btn" data-action="presence-discord">Discord</button><button class="ks-btn" data-action="presence-download">Download</button></div></div>';
  }
  function styleImporter(){
    return '<div class="ks-card" id="ks-style-drop"><h3 class="ks-section-heading">'+esc(L('Import a look'))+'</h3>'+
      '<p class="ks-desc">'+esc(L('Drop one CSS file or KS theme here to preview it. Apply keeps the change.'))+'</p>'+
      '<button type="button" class="ks-btn primary" data-action="pick-style">'+esc(L('Choose CSS or theme'))+'</button>'+
      '<input type="file" id="ks-style-file" accept=".css,.json,text/css,application/json" hidden>'+
      '<p id="ks-style-result" role="status" class="ks-hint">'+esc(styleMessage)+'</p></div>';
  }
  async function importLook(files,zone){
    const status=zone.querySelector('[role="status"]');
    try{
      if(files.length!==1)throw Error(L('Choose one file at a time.'));
      const f=files[0], css=/\.css$/i.test(f.name);
      if(!css&&!/\.json$/i.test(f.name))throw Error(L('Choose a .css or KS theme .json file.'));
      if(!f.size||f.size>(css?CSS_LIMIT:16384))throw Error(L('Empty or oversized file. CSS limit 256 KiB, theme limit 16 KiB.'));
      const data=await f.text();if(!zone.isConnected||!open)return;
      let patch;
      if(css){
        if(!data.trim()||data.includes('\u0000'))throw Error(L('Invalid stylesheet.'));
        patch={customCSS:data,customCSSEnabled:true};
      }else{
        let d;try{d=parseTheme(JSON.parse(data));}catch{}
        if(!d)throw Error(L('Incompatible theme.'));
        const kept=(state.communityThemes||[]).map(parseTheme).filter(t=>t&&(t.name!==d.name||t.author!==d.author));
        if(kept.length>=24)throw Error(L('Maximum 24 themes.'));
        patch={communityThemes:[...kept,d],...d.colors,themePreset:'Custom'};
      }
      const next={...state,...patch};
      localStorage.setItem(KEY,JSON.stringify(next));state=next;
      styleMessage=L('Preview')+' · '+f.name;apply();renderTab();
    }catch(e){if(zone.isConnected)status.textContent=String(e.message);}
  }
  $('ks-body').addEventListener('change', async event=>{
    if(event.target.id!=='ks-capture-file')return;
    const file=event.target.files?.[0];
    if(!file)return;
    const generation=++captureGeneration;
    let message;
    try {
      if(file.size>32768)throw Error();
      const r=JSON.parse(await file.text());
      if(r.format!=='ks-presentmon-v1'||!Number.isSafeInteger(r.pid)||r.pid<=0||
        !/^0x[0-9a-f]+$/i.test(r.swapchain)||typeof r.capture!=='string'||!r.metrics)throw Error();
      const format=k=>{
        const v=r.metrics[k];
        if(v===null)return L('Unavailable');
        if(!Number.isFinite(v)||v<0)throw Error();
        return Number(v.toFixed(2));
      };
      message=[r.capture.slice(0,160),'PID '+r.pid,r.swapchain,'Present FPS '+format('application_fps'),
        'Displayed FPS '+format('fps'),'Displayed P99 (ms) '+format('p99_ms'),'Dropped '+format('dropped')].join(' · ');
    }catch{message='Invalid KS PresentMon report. Export one process and swap chain with --output.';}
    if(generation!==captureGeneration)return;
    importedCapture=message;
    if($('ks-capture-result'))$('ks-capture-result').textContent=message;
  });
  $('ks-body').addEventListener('change',e=>{
    if(e.target.id==='ks-style-file'&&e.target.files.length)void importLook([...e.target.files],e.target.closest('#ks-style-drop'));
  });
  for(const kind of ['dragover','drop']){
    $('ks-body').addEventListener(kind,e=>{
      const zone=e.target.closest('#ks-style-drop');
      if(!zone||!Array.from(e.dataTransfer?.types||[]).includes('Files'))return;
      e.preventDefault();e.stopPropagation();
      if(kind==='drop')void importLook([...e.dataTransfer.files],zone);
      else e.dataTransfer.dropEffect='copy';
    });
  }

  function communityCard(){
    const themes=Array.isArray(state.communityThemes)?state.communityThemes.map(parseTheme).filter(Boolean):[];
    return '<details><summary>Shared themes</summary><p>Import a local KS theme to preview its palette. Importing the same author and name updates it.</p>'+
      '<input id="ks-theme-file" type="file" accept=".json"><button data-action="theme-import">Import</button><input id="ks-theme-name" placeholder="Theme name"><input id="ks-theme-author" placeholder="Author"><button data-action="theme-export">Export current palette</button>'+
      themes.map((d,i)=>'<div class="ks-shared-theme">'+themeScene(resolvedPalette(d.colors),state)+'<b>'+esc(d.name)+(d.author?' · '+esc(d.author):'')+'</b><button class="ks-btn" data-action="theme-use-'+i+'">Apply</button><button class="ks-btn" data-action="theme-remove-'+i+'">Remove</button></div>').join('')+'<p id="ks-theme-status"></p></details>';
  }
  async function sharedThemeAction(action){
    const list=(state.communityThemes||[]).map(parseTheme).filter(Boolean);
    try{
      if(action==='theme-import'){
        const f=$('ks-theme-file').files[0];if(!f||f.size>16384)throw Error('Choose a KS theme under 16 KiB.');
        const d=parseTheme(JSON.parse(await f.text()));if(!d)throw Error('Incompatible theme.');
        const kept=list.filter(x=>x.name!==d.name||x.author!==d.author);if(kept.length>=24)throw Error('Maximum 24 themes.');
        state.communityThemes=[...kept,d];
      }else if(action==='theme-export'){
        const palette=resolvedPalette();
        const colors=Object.fromEntries(Object.entries(colorSettings).map(([key,[role]])=>[key,palette[role]]));
        const d=parseTheme({format:'ks-theme',api:1,name:$('ks-theme-name').value,author:$('ks-theme-author').value,version:'1',colors});
        if(!d)throw Error('Enter a theme name.');const url=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:'application/json'}));
        const link=document.createElement('a');link.href=url;link.download='KS-theme.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;
      }else{
        const i=Number(action.split('-').pop());if(!list[i])return;
        if(action.startsWith('theme-use-'))Object.assign(state,list[i].colors,{themePreset:'Custom'});
        else{list.splice(i,1);state.communityThemes=list;}
      }
      save();apply();renderTab();
    }catch(e){$('ks-theme-status').textContent=e.message;}
  }

  const settingsCard=(heading,content)=>`<section class="ks-card"><h3 class="ks-section-heading">${heading}</h3>${content}</section>`;
  function frameRateSettings(quick=false){
    return selectRow('FPS Limiter','In-game limit. Each delivered callback uses a Chromium animation frame. Changes to the Chromium startup policy require a restart.','fpsLimit',[
            {value:0,label:'Native / normal sync'},{value:'unlimited',label:'Unlimited FPS'},{value:'monitor',label:'Monitor Refresh Rate'},
            ...capOptions,{value:'custom',label:'Custom FPS'}
          ],state.fpsMode!=='fixed'?state.fpsMode:state.fpsLimit===0&&browserPrefs.uncapFps?'unlimited':fpsOptions.includes(state.fpsLimit)||!state.fpsLimit?state.fpsLimit:'custom')+
          (quick||previewOS ? "" :
            '<div class="ks-row"><div><div class="ks-label">NVIDIA · Max Frame Rate</div><div class="ks-desc">'+(state.language==='hu'?'A fenti értéket a KS videokártya-profiljába is beírja. Korlátlan értékkel visszaállítható. Utána indítsd újra a klienst.':'Apply the selected FPS to the KS driver profile. Apply Unlimited to restore the inherited limit. Restart afterwards.')+'</div></div><button class="ks-btn" data-action="driver-limit">'+(state.language==='hu'?'NVIDIA-profil beállítása':'Set NVIDIA profile')+'</button></div>' +
            (nativeGameCap(gameTarget())?'<button class="ks-btn" data-action="native-game-cap">Apply to visible game FPS control</button>':'')) +
          `<label class="ks-row">Custom callback limit (1–2000, 0 = Unlimited)<input class="ks-input" type="number" min="0" max="2000" step="1" data-custom-cap value="${Number(state.fpsLimit)||0}"></label>` +
          `<div class="ks-row"><div><div class="ks-label">Activate Unlimited FPS</div><div class="ks-desc">Requests Chromium FPS unlocking and removes the KS JavaScript callback cap.</div><div class="ks-desc" id="ks-unlimited-restart-note">${unlimitedRestartNote}</div></div><button class="ks-btn primary" data-action="enable-unlimited-fps" ${!browserPrefsLoaded?'disabled':''}>Enable experimental unlock</button></div>` +
          `<div class="ks-row"><div><div class="ks-label">Experimental Unlimited FPS (Chromium)</div><div class="ks-desc">Uses Chromium startup settings to unlock FPS.</div></div><input type="checkbox" data-browser="uncapFps" ${browserPrefs.uncapFps?'checked':''} ${!browserPrefsLoaded?'disabled':''}></div>` +
          (quick ? "" :
            `<div class="ks-row"><div><div class="ks-label">FPS unlock verification</div><div class="ks-desc">Reports native startup requests, NOT measured Kirka.io GPU FPS.</div></div><span class="ks-code" id="ks-fps-native-diag">${esc(fpsDiagnosticText())}</span></div>`+
            `<div class="ks-row"><div class="ks-label">${state.language==='hu'?'Ezen a képernyőn érvényes cél':'Active target on this screen'}</div><span class="ks-code" id="ks-fps-effective">—</span></div>`+
            `<div class="ks-row"><div><div class="ks-label">Observed browser animation rate</div><div class="ks-desc">JavaScript requestAnimationFrame callbacks; not necessarily the game's render rate.</div></div><span class="ks-code" id="ks-fps-callback-diag">Measuring…</span></div>`+
            `<p class="ks-hint">For a 144 Hz display and a 180 target, compare the game counter, application presents and displayed frames separately.</p>`+
            `<div class="ks-row"><div><div class="ks-label">Browser FPS unlock</div><div class="ks-desc">Your selected engine startup request</div></div><span class="ks-code">${browserActive.uncapFps ? L('Requested on startup') : L('Off / normal sync')}</span></div>`+
            `<p class="ks-hint">${state.language==='hu'?'Normál szinkron mellett a limiter a kijelző frissítéséhez igazítja a játék animációit. A képernyő frissítését és a GPU-fogyasztást külön mérd.':'With normal sync, fixed targets align game animation steps with repaints where possible. Display refresh and GPU power are separate measurements.'}</p>`+
            `<div class="ks-row"><div><div class="ks-label">Measured callback rate</div><div class="ks-desc" id="ks-fps-source">${esc(measuredLabel)}</div></div><b class="ks-code" id="ks-current-gamefps">${displayedGameFPS} FPS</b></div>` +
            `<div class="ks-row"><div class="ks-label">${state.language==='hu'?'Mért átlag az aktuális korláttal (rAF/s)':'Measured average under current limit (rAF/s)'}</div><b class="ks-code" id="ks-average-callback">—</b></div>` +
            `<div class="ks-row"><div class="ks-label">Most recent callback interval</div><b class="ks-code" id="ks-current-ms">${displayedFrameMs.toFixed(1)} ms</b></div>` +
            `<div class="ks-row"><div><div class="ks-label">Kirka HUD FPS value</div><div class="ks-desc">HTML HUD reading if exposed; otherwise use the game's own counter.</div></div><span class="ks-code" id="ks-kirka-fps-value">—</span></div>` +
            `<p class="ks-hint">The FPS limit is a best-effort JavaScript frame pacing mechanism. The optional Chromium uncap may allow FPS above monitor Hz, but Electron may ignore it or introduce mouse/network stalls. Verify with the game's own FPS HUD.</p>`);
  }

  // The same descriptions and per-option costs are used in both panels.
  const costs=['No extra load','Low','Low to medium','Moderate load','High load','Very high'];
  function loadText(i){return L('Estimated GPU load')+' · '+L(costs[i]);}
  const choice=(value,label,hint,load)=>({value,label,hint:L(hint)+(load!==undefined?' · '+loadText(load):'')});
  function qualityHelp(text,load){
    return esc(L(text))+'<span class="ks-gpu-cost" style="--ks-load:'+load*20+'%">'+esc(loadText(load))+'</span>';
  }
  function detailSlider(label,k,desc,load){
    return rangeRow(label,k,0,100).replace('class="ks-row"','class="ks-row ks-image-range"')
      .replace('<div class="ks-label">','<div><div class="ks-label">')
      .replace('</div><div class="ks-stack">','</div><div class="ks-desc">'+qualityHelp(desc,load)+'</div></div><div class="ks-stack">');
  }
  function graphicsNotice(message){
    return message?'<span class="ks-gpu-cost" role="note">'+esc(L(message))+'</span>':'';
  }
  function cleanStretch(value){
    const m=typeof value==='string'&&value.length<=24&&/^(\d{1,5})\s*([:x×])\s*(\d{1,5})$/i.exec(value.trim());
    if(!m)return '';
    const x=+m[1],y=+m[3];
    if(!x||!y||x/y<.5||x/y>4)return '';
    if(m[2]===':')return x+':'+y;
    return x>=320&&y>=240&&x<=8192&&y<=8192&&x*y<=4096*4096?x+'x'+y:'';
  }
  function selectedShape(){
    if(state.stretchMode==='custom')return cleanStretch(state.stretchCustom)||'native';
    return ['4:3','5:4'].includes(state.stretchMode)?state.stretchMode:'native';
  }
  function stretchControls(){
    const t=(en,hu)=>esc(state.language==='hu'?hu:L(en));
    const label=t('Stretched resolution','Nyújtott felbontás');
    return selectRow(label,t('Fills the match window at the selected aspect ratio. The lobby stays unchanged.','A választott képarány kitölti a meccs ablakát. A lobby változatlan marad.'),'stretchMode',[
      {value:'native',label:t('Native','Natív')},{value:'4:3',label:'4:3'},{value:'5:4',label:'5:4'},
      {value:'custom',label:t('Custom ratio or size','Egyéni arány vagy méret')}
    ])+(state.stretchMode==='custom'?'<div class="ks-row"><div><div class="ks-label">'+t('Ratio or size','Arány vagy méret')+'</div><div class="ks-desc">'+
      t('4:3 uses the game resolution height. 1440x1080 fixes both dimensions before supersampling.','A 4:3 a játékfelbontás magasságát használja. Az 1440x1080 mindkét méretet rögzíti a túlmintavételezés előtt.')+
      '</div></div><input class="ks-input" aria-label="'+label+'" maxlength="24" type="text" data-setting="stretchCustom" placeholder="4:3 / 1440x1080" value="'+esc(cleanStretch(state.stretchCustom))+'"></div>':'');
  }
  function resolutionControls(){
    return browserCheckbox('Start in fullscreen','Applies on the next launch. Use F11 to change the current window.','fullscreenOnStartup') +
    selectRow('Menu resolution preset', 'Auto-fit the current monitor work area, or select a fixed window size.', 'menuResolution', [
      { value: 'native', label: 'Match monitor / automatic' },
      { value: '720', label: '1280 × 720 (720p)' },
      { value: '1080', label: '1920 × 1080 (1080p)' },
      { value: '1440', label: '2560 × 1440 (1440p)' },
      { value: '2160', label: '3840 × 2160 (4K)' }
    ]) +
    selectRow('Game resolution preset',L('Base resolution before supersampling. More pixels increase GPU load.'),'gameResolution',[
      choice('adaptive','Adaptive · reduce match resolution under sustained load','Lowers the base when FPS stays low.'),
      choice('native','Match monitor / automatic','Uses the physical window size.'),
      choice('720','1280 × 720 (720p)','Faster, less fine detail.',1),
      choice('1080','1920 × 1080 (1080p)','Balanced detail and speed.',3),
      choice('1440','2560 × 1440 (1440p)','Finer detail than 1080p.',4),
      choice('2160','3840 × 2160 (4K)','Four times the pixels of 1080p.',5)
    ])+
    stretchControls()+fsrControl()+
    selectRow('Supersampling',qualityHelp('Renders the match above the chosen base, then fits it to the screen. 1080p at 200% renders at 4K. Limited to about 16.8 MP.',
      [0,3,4,5,5][ssLevels.indexOf(state.supersampling)]),'supersampling',
      ssLevels.map((n,i)=>choice(n,n+'%',[
        'Use the base resolution.','Slightly smoother edges · 1.56× pixels','More detail · 2.25× pixels',
        'Finer small objects · 3.06× pixels','Maximum detail · 4× pixels'][i],[0,3,4,5,5][i])));
  }
  function edgeControls(){
    const taaNote=state.temporalAA&&!atGameLoad.temporalAA?'Restart KS Client to activate TAA and its sharpening.':'';
    const casNote=!state.fsrMode&&state.temporalAA&&state.casEnabled?'CAS is selected. Turn it off to adjust TAA sharpening.':'';
    return toggleRow(esc(L('Smooth edges'))+' (MSAA)',qualityHelp('MSAA samples each pixel at several points while drawing the map, players, hands and weapons. Best for 3D outlines.',3),'smoothGameEdges')+
    (state.smoothGameEdges?selectRow('MSAA',qualityHelp('Uses the closest supported sample count when needed.',state.msaaSamples===8?4:state.msaaSamples===2?2:3),'msaaSamples',[
      choice(2,'2×','Light smoothing for higher FPS.',2),
      choice(4,'4× · '+L('Recommended'),'Balanced edge quality and speed.',3),
      choice(8,'8×','Smoother silhouettes, more video memory.',4)
    ]):'')+
    toggleRow('Temporal anti-aliasing (TAA)',qualityHelp('Reduces shimmer in motion using past frames. Skips the first-person model to avoid trails.',3)+graphicsNotice(taaNote)+graphicsNotice(casNote),'temporalAA');
  }
  function sharpeningControls(){
    if(state.fsrMode)return detailSlider('FSR sharpening','fsrSharpness','Increase fine detail after upscaling. High values can create halos.',1)+'<div class="ks-desc">'+esc(L('FSR uses its own sharpening (RCAS). Your CAS and TAA sharpening settings are saved.'))+'</div>';
    return (state.temporalAA&&!state.casEnabled?detailSlider('TAA detail sharpening','taaSharpness','Sharpens the map and players after TAA. 0% is off. Start at 25–40%. Strong sharpening can amplify shimmer.',1):'')+
    toggleRow('Adaptive sharpening (CAS)',qualityHelp('Enhances soft detail after smoothing, including on weapons. Replaces TAA sharpening.',2),'casEnabled')+
    (state.casEnabled?detailSlider('CAS strength','casStrength','0% preserves the image. Try 25–40% first. Strong sharpening can create halos.',1):'');
  }

  function imageSettings(){
    const card=(title,icon,body)=>settingsCard(
      '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icon+'"/></svg>'+esc(L(title)),body);
    return '<div class="ks-settings-columns ks-image-layout"><div class="ks-settings-column">'+
      card('Window & Resolution','M3 4h18v13H3z M12 17v4 M8 21h8',resolutionControls()+
        (selectedTab==='Display'?'<span class="ks-hint" id="ks-display-buffer"></span>':''))+
      (selectedTab==='Quick Settings'?card('Textures','M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',filterControls()):'')+
      '</div><div class="ks-settings-column">'+
      card('Anti-aliasing','M3 16h6v-6h6V4h6 M5 21L21 5',edgeControls())+
      card('Image sharpening','M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',sharpeningControls())+
      '</div></div>';
  }

  function visualControls(){
    return toggleRow('Custom visuals','Apply KS themes, crosshair, effects and cosmetic resources. Your visual settings are saved when this is off.','customVisualsEnabled')+
    (selectedTab==='Performance'?filterControls():'')+
    (window.__KS_NO_TEXTURE__ ? `<label class="ks-row">
      <span><span class="ks-label">${esc(L('No Texture'))}</span>
      <span class="ks-desc">${esc(L('Uses the bundled image in Kirka Mods → Map → Custom Texture. Changing this reloads the game page.'))}</span>
      </span>
      <input type="checkbox" data-map-no-texture ${window.__KS_NO_TEXTURE__.enabled()?'checked':''} ${visualsEnabled()&&window.__KS_NO_TEXTURE__.writable()?'':'disabled'}>
      </label><p class="ks-hint" data-map-texture-status role="status">${!visualsEnabled()?esc(L('Enable custom visuals to change No Texture.')):window.__KS_NO_TEXTURE__.writable()?'':esc(L('Change No Texture from the lobby.'))}</p>` : '');
  }

  const mapBiasValues=[0,0.25,0.5,0.75,1];
  function filterControls(){
    const noTexture=window.__KS_NO_TEXTURE__?.enabled?.();
    const lodNotice=noTexture?'Inactive. Turn off No Texture to use LOD Bias.':
      !state.textureFiltering?'Inactive. Choose 2× or higher texture filtering to use LOD Bias.':
      !atGameLoad.textureFiltering?'Restart KS Client to activate filtered map textures.':'';
    return selectRow('Texture filtering',qualityHelp('Preserves detail at oblique angles. Reload Kirka after changing the filter.',state.textureFiltering>=8?2:state.textureFiltering?1:0),'textureFiltering',[
      choice(0,'Game default','Keep the game’s own filtering.',0),
      choice(2,'2×','Light filtering for nearby surfaces.',1),
      choice(4,'4×','Clearer floors at an angle.',1),
      choice(8,'8×','More detail at steep angles.',2),
      choice(16,'16×','Most detail on distant angled surfaces.',2)])+
    selectRow('Mipmap LOD Bias',qualityHelp('Reduces shimmer on distant floors and slanted walls. Higher values look softer. Leaves close-up textures and cutouts unchanged.',lodNotice?0:1)+graphicsNotice(lodNotice),'mipmapLODBias',
      mapBiasValues.map((value,i)=>choice(value,(value?'+':'')+value.toFixed(2).replace('.',state.language==='hu'?',':'.'),[
        'Original level of detail.','Mild shimmer reduction, sharp detail.','Stronger shimmer reduction.',
        'Steadier, slightly softer distant textures.','Strongest smoothing. Distant detail may blur.'][i])))+
    (!browserPendingRestart&&isGamePage&&graphicsReloadNeeded()?
      '<button type="button" class="ks-btn" data-action="reload-visuals" '+(window.__KS_NO_TEXTURE__?.writable()?'':'disabled')+'>'+esc(L('Reload Kirka'))+'</button>':'');
  }

  function menuPacingControls(){
    return toggleRow('Reduce rendering in Settings', 'Use the Settings FPS limit while the panel is open.', 'limitSettingsFPS') +
    toggleRow('Protect menus with Unlimited active','Use the lobby limit while Chromium is unlocked.','protectUnlockedMenus') +
    toggleRow('Limit lobby rendering', 'Use the lobby target in lobby, inventory, market and KirkaStats.', 'limitLobbyFPS') +
    toggleRow('Limit unfocused rendering', 'Use the background target when unfocused or minimized.', 'limitUnfocusedFPS') +
    selectRow('Lobby FPS limit','Used when lobby limiting or unlocked menu protection is enabled.','lobbyCap',capOptions)+
    selectRow('Settings FPS limit','Upper bound while Settings is open.','settingsCap',capOptions)+
    selectRow('Background FPS limit','Chromium may further throttle a hidden window.','backgroundCap',capOptions);
  }

  function crosshairEditor(){
    return title('Custom Crosshair', 'Create a fully customized visual overlay. No aim assistance or gameplay automation.') +
      `<div class="ks-note ks-crosshair-advice">${state.language==='hu'?'A KS-célkereszt automatikusan elrejti a játék pontját, vonalait és körvonalát.':'The KS crosshair automatically hides the game dot, lines and outline.'}</div>` +
      `<div class="ks-crosshair-editor">` +
      `<div class="ks-crosshair-controls">` +
      `<div class="ks-card"><h3 class="ks-section-heading">Crosshair shape</h3>` +
      toggleRow('Enable custom crosshair','Restore the original reticle by switching this off.','crosshairEnabled') +
      reticleChoices('shape',crosshairLabels) +
      `<div class="ks-row"><div class="ks-label">Crosshair color</div><input data-setting="color" type="color" value="${esc(state.color)}"></div>` +
      rangeRow('Size','size',4,36,'px') + rangeRow('Gap','gap',0,24,'px') + rangeRow('Thickness','thickness',1,9,'px') + rangeRow('Opacity','opacity',20,100,'%') +
      `</div><div class="ks-card"><h3 class="ks-section-heading">Center dot</h3>` +
      toggleRow('Center dot','Independent color, size and shape.','centerDot') +
      `${state.centerDot ? (
        reticleChoices('centerDotShape',centerShapes) +
        `<div class="ks-row"><div class="ks-label">Center dot color</div><input data-setting="centerDotColor" type="color" value="${esc(state.centerDotColor)}"></div>` +
        rangeRow('Center dot size','centerDotSize',1,14,'px') +
        toggleRow('Center dot outline','Separate dark/light outline for the center','centerDotOutline') +
        (state.centerDotOutline ? `<div class="ks-row"><div class="ks-label">Center outline color</div><input data-setting="centerDotOutlineColor" type="color" value="${esc(state.centerDotOutlineColor)}"></div>` + rangeRow('Center outline thickness','centerDotOutlineThickness',1,5,'px') : '')
      ) : ''}` +
      `</div><div class="ks-card"><h3 class="ks-section-heading">Outline & shadow</h3>` +
      toggleRow('Crosshair outline','Add a separate outline color around the main shape','outlineEnabled') +
      `${state.outlineEnabled ? `<div class="ks-row"><div class="ks-label">Outline color</div><input data-setting="outlineColor" type="color" value="${esc(state.outlineColor)}"></div>` + rangeRow('Outline thickness','outlineThickness',1,6,'px') : ''}` +
      toggleRow('Drop shadow','Add a soft shadow to improve visibility','shadowEnabled') +
      `${state.shadowEnabled ? `<div class="ks-row"><div class="ks-label">Shadow color</div><input data-setting="shadowColor" type="color" value="${esc(state.shadowColor)}"></div>` + rangeRow('Shadow blur','shadowBlur',0,12,'px') + rangeRow('Shadow X offset','shadowOffsetX',-8,8,'px') + rangeRow('Shadow Y offset','shadowOffsetY',-8,8,'px') : ''}` +
      `</div>` +
      `<div class="ks-card"><h3 class="ks-section-heading">Crosshair Presets</h3>` +
      `<div class="ks-row"><div><div class="ks-label">Saved profiles</div><div class="ks-desc">Save, load or delete up to 12 complete presets, including outlines and shadows.</div></div></div>` +
      `<div class="ks-row"><select id="ks-preset-select" class="ks-input"><option value="">Select a saved preset</option>${savedPresets().map((p,i)=>`<option value="${i}">${esc(p.name)}</option>`).join('')}</select></div>` +
      `<div class="ks-row"><input id="ks-preset-name" class="ks-input" placeholder="New preset name" maxlength="30"><div class="ks-stack"><button class="ks-btn primary" data-action="preset-save">Save</button><button class="ks-btn" data-action="preset-load">Load</button><button class="ks-btn danger" data-action="preset-delete">Delete</button></div></div>` +
      `</div></div>` +
      `<aside class="ks-crosshair-preview-column"><div class="ks-card ks-preview-sticky">` +
      `<h3 class="ks-section-heading">Live preview</h3>` +
      `<div id="ks-preview-background" class="ks-preview ks-preview-large"><svg id="ks-preview-svg" viewBox="0 0 160 160"></svg></div>` +
      selectRow('Preview background','Change only the preview background; this does not affect the game.','previewBackground',[
        {value:'default',label:'Default'},{value:'black',label:'Black'},{value:'white',label:'White'}]) +
      `<p class="ks-hint">Preview uses the same vector drawing as the in-game overlay. Center dot and outlines are independent.</p>` +
      `</div></aside></div>`;
  }

  function paletteControls(quick=false){
    return paletteTiles() +
    `<p class="ks-hint">${esc(L('Presets set matching styles and colors for all seven Effects. Restart KS Client to apply all effect changes.'))}</p>`+ (quick ? "" : communityCard()+styleImporter()) +
    selectRow('Client theme','Apply a complete palette or keep custom colors','themePreset',Object.keys(themePalettes).map(name=>({value:name,label:Object.hasOwn(featuredThemes,name)?esc(L(name)):name})).concat([{value:'Custom',label:'Custom colors'}])) +
    toggleRow('Apply theme to game HTML menus','Share the palette, textures and corner styling with Kirka menus.','gameThemeEnabled');
  }

  // Only one tab is mounted. Both paths use the same controls, listeners,
  // preview, native settings and pending restart state.
  const probeGraphics=window.__KS_GRAPHICS_PROBE__;
  delete window.__KS_GRAPHICS_PROBE__;
  const fsrNames=['Off','Ultra Quality','Quality','Balanced','Performance'];
  const fsrOptions=()=>fsrLevels.map((n,i)=>({
    value:n,label:L(fsrNames[i])+(n?' · '+Math.round(100/n)+'%':'')
  }));
  function fsrControl(){
    return selectRow('AMD FSR 1',L('Render 3D at a lower resolution and upscale to the game resolution. Replaces supersampling and separate sharpening. Restart required.'),'fsrMode',fsrOptions());
  }
  let suggestion=null,previousGraphics=null,smartMessage='',runNumber=0;
  const smartTarget=()=>Math.round(gameTarget()||currentHz()||60);
  const inMatch=()=>window.__KS_GAME_RUNTIME__?.scene==='match';
  function smartCard(){
    const btn=(id,name,primary=false)=>`<button class="ks-btn${primary?' primary':''}" data-smart="${id}" type="button">${esc(L(name))}</button>`;
    const hint=L('Compares 720p, 1080p and 1440p with supported MSAA levels. FSR is never recommended. Match FPS may vary.');
    const ready=suggestion&&suggestion.goal===smartTarget();
    return `<section class="ks-smart">
      <div><strong>Smart Auto Optimize <em>(Experimental)</em></strong>
      <p>${esc(hint)}</p></div>
      <div class="ks-smart-actions">${btn('test','Run test',!ready)}${ready?btn('use','Apply recommendation',true):''}${previousGraphics?btn('undo','Undo optimization'):''}</div>
      <div id="ks-smart-status" role="status">${esc(ready?suggestion.message:L(smartMessage))}</div>
      ${ready?'<details class="ks-comparison"><summary>'+esc(L('GPU test'))+'</summary>'+esc(suggestion.comparison)+'</details>':''}</section>`;
  }
  function recommend(scores,goal){
    // Use measured sizes, not a pixel-count extrapolation. Keep headroom for
    // input, simulation and effects, including the slow end of the sample.
    const options=scores.filter(s=>[720,1080,1440].includes(s.h)&&[0,2,4].includes(s.samples)&&
      s.ms>0&&Number.isFinite(s.p90)&&s.p90>=s.ms);
    if(!options.length)throw Error('Missing GPU samples');
    const budget=1000/goal;
    const stable=options.filter(s=>s.ms<=budget*.65&&s.p90<=budget*.8);
    const best=stable.sort((a,b)=>b.h-a.h||b.samples-a.samples)[0]||
      options.filter(s=>!s.samples).sort((a,b)=>a.p90-b.p90)[0];
    if(!best)throw Error('No safe recommendation');
    const changes={gameResolution:String(best.h),supersampling:100,fsrMode:0,smoothGameEdges:!!best.samples,
      msaaSamples:best.samples||4,temporalAA:false,casEnabled:false,qualityProfile:'Custom'};
    const mode=s=>s.w+' × '+s.h+' · MSAA '+(s.samples?s.samples+'×':L('Off'));
    const message=L('Target')+' '+goal+' FPS · '+mode(best)+' · '+best.ms.toFixed(2)+' ms · P90 '+best.p90.toFixed(2)+' ms'+
      '\nSS 100% · FSR / TAA / CAS '+L('Off')+(stable.length?'':' · '+L('Target above measured capacity.'));
    const comparison=options.map(s=>mode(s)+' · '+s.ms.toFixed(2)+' ms · P90 '+s.p90.toFixed(2)+' ms').join('\n');
    return {goal,changes,message,comparison};
  }
  $('ks-body').addEventListener('click',async event=>{
    const button=event.target.closest('[data-smart]');
    if(!button)return;
    const id=++runNumber,action=button.dataset.smart;
    if(action==='test'){
      const status=$('ks-smart-status');
      if(inMatch()){status.textContent=L('Return to the lobby to run the test.');return;}
      if(browserPrefs.gpu==='disabled'||browserPrefs.angle==='software'||!probeGraphics){
        status.textContent=L('GPU test unavailable. Check hardware acceleration.');return;
      }
      button.disabled=true;
      const goal=smartTarget(),dpr=window.devicePixelRatio||1;
      const current=()=>id===runNumber&&open&&button.isConnected&&!document.hidden&&!inMatch();
      suggestion=null;smartMessage='';
      button.parentElement.querySelector('[data-smart="use"]')?.remove();
      button.closest('.ks-smart').querySelector('.ks-comparison')?.remove();
      try{
        const result=await probeGraphics(innerWidth*dpr,innerHeight*dpr,(index,count)=>{
          if(!current())return false;
          status.textContent=L('GPU test')+' · '+(index+1)+' / '+count;
          return true;
        },state.textureFiltering);
        if(result&&current())suggestion=recommend(result,goal);
      }catch{smartMessage='GPU test unavailable. Check hardware acceleration.';}
      finally{
        if(button.isConnected&&id===runNumber){
          if(!suggestion&&!smartMessage)smartMessage='Test cancelled.';
          button.disabled=false;renderTab();
        }
      }
      return;
    }
    const prefs=action==='undo'?previousGraphics:suggestion?.goal===smartTarget()?suggestion.changes:null;
    if(!prefs)return;
    const original=Object.fromEntries(Object.keys(prefs).map(key=>[key,state[key]]));
    Object.assign(state,prefs);
    if(!save()){
      Object.assign(state,original);$('ks-smart-status').textContent=L('Unable to save settings.');return;
    }
    previousGraphics=action==='undo'?null:original;
    suggestion=null;smartMessage=action==='undo'?'':'Recommendation applied.';
    applySelectedResolution();apply();renderTab();
  });

  function quickSettings(){
    return smartCard()+imageSettings() +
      settingsCard('Graphics quality',visualControls()) +
      settingsCard(gpuHeading,gpuSettings()) +
      settingsCard('Frame Rate & Browser',frameRateSettings(true)) +
      settingsCard('Menus and background',menuPacingControls()) +
      '<section id="ks-quick-crosshair">'+crosshairEditor()+'</section>' +
      '<section id="ks-quick-themes">'+settingsCard('Ready-made color palettes',paletteControls(true))+'</section>';
  }

  const quickFields=new Set(['fsrMode','fsrSharpness','menuResolution','gameResolution','stretchMode','stretchCustom','smoothGameEdges','msaaSamples','casEnabled','casStrength','supersampling','temporalAA','taaSharpness','textureFiltering','mipmapLODBias',
    'customVisualsEnabled','fpsLimit','limitSettingsFPS','protectUnlockedMenus','limitLobbyFPS',
    'limitUnfocusedFPS','lobbyCap','settingsCap','backgroundCap','themePreset','gameThemeEnabled']);
  // A Quick Settings copy and its original share the same target. Save
  // navigation metadata only, never input values or personal content.
  const favoriteKey='ksclient.favoriteSettings.v1',favorites=new Map();
  const favoriteSelector='[data-fav-section],[data-setting],[data-browser],[data-map-no-texture],[data-action="enable-unlimited-fps"],[data-bind],input[id^="ks-wk-"],select[id^="ks-wk-"]';
  try{
    const list=JSON.parse(localStorage.getItem(favoriteKey)||'[]');
    if(Array.isArray(list))for(const item of list){
      if(item&&typeof item.id==='string'&&typeof item.label==='string'&&tabs.includes(item.tab)&&item.tab!=='Favorites')
        favorites.set(item.id,item);
    }
  }catch{}
  function favoriteId(control){
    for(const key of ['setting','browser','bind'])if(control.dataset[key])return key+':'+control.dataset[key];
    if(control.dataset.favSection)return 'section:'+control.dataset.favSection;
    if(control.hasAttribute('data-map-no-texture'))return 'map:noTexture';
    return control.id||control.dataset.action;
  }
  function star(button){
    const pinned=favorites.has(button.dataset.favorite);
    button.setAttribute('aria-pressed',String(pinned));
    button.title=L(pinned?'Remove from Favorites':'Add to Favorites');
    button.setAttribute('aria-label',button.title+' · '+L(button.dataset.label));
  }
  function decorateFavorites(){
    const body=$('ks-body');
    const sections=body.querySelectorAll('.ks-crosshair-editor .ks-section-heading');
    sections.forEach((heading,index)=>heading.dataset.favSection='crosshair-'+index);
    const theme=body.querySelector('.ks-palette-family')?.closest('.ks-card')?.querySelector('.ks-section-heading');
    if(theme)theme.dataset.favSection='themes';
    for(const input of body.querySelectorAll(favoriteSelector)){
      const row=input.closest('.ks-row')||input.closest('label');
      const label=input.dataset.favSection?input:row?.querySelector('.ks-label'),id=favoriteId(input);
      if(!id||!label||label.querySelector('[data-favorite]')||label.closest('button'))continue;
      const button=document.createElement('button');
      button.type='button';button.className='ks-pin';button.dataset.favorite=id;
      button.dataset.label=input.dataset.setting==='smoothGameEdges'?'Smooth edges':label.textContent.trim().slice(0,120);
      star(button);label.append(button);
    }
  }
  function favoritePage(){
    const intro=L('Star a setting to keep it here. Select a favorite to open its controls.');
    return title(esc(L('Favorites')),esc(intro))+
      '<div class="ks-fav-list">'+[...favorites.values()].map(({id,label,tab})=>
        `<div class="ks-fav-item"><button type="button" class="ks-pin" data-favorite="${esc(id)}" data-label="${esc(label)}" aria-pressed="true" aria-label="${esc(L('Remove from Favorites')+' · '+L(label))}" title="${esc(L('Remove from Favorites'))}"></button>`+
        `<button type="button" data-fav-go="${esc(id)}"><strong>${esc(L(label))}</strong><small>${esc(translateTab(tab))}</small></button></div>`
      ).join('')+'</div>';
  }
  $('ks-body').addEventListener('click',e=>{
    const button=e.target.closest('[data-favorite],[data-fav-go]');
    if(!button)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(button.dataset.favGo){
      const item=favorites.get(button.dataset.favGo);
      if(!item)return;
      navigateSettingsTab(item.tab);
      const control=[...$('ks-body').querySelectorAll(favoriteSelector)].find(x=>favoriteId(x)===item.id);
      const row=control?.dataset.favSection?control:control?.closest('.ks-row')||control?.closest('label');
      if(!row){
        const note=document.createElement('div');
        note.className='ks-note';note.setAttribute('role','status');
        note.textContent=L(item.label)+' · '+L('This option is hidden. Enable its parent setting first.');
        $('ks-body').querySelector('.ks-subtabs')?.after(note);return;
      }
      revealCard(row);
      row.scrollIntoView({block:'center'});
      row.classList.add('ks-fav-focus');
      row.querySelector('input:not([type="hidden"]),.ks-select-trigger,button:not(.ks-pin)')?.focus({preventScroll:true});
      setTimeout(()=>row.classList.remove('ks-fav-focus'),2000);
      return;
    }
    const id=button.dataset.favorite,previous=favorites.get(id);
    if(previous)favorites.delete(id);
    else favorites.set(id,{id,label:button.dataset.label,tab:selectedTab});
    try{localStorage.setItem(favoriteKey,JSON.stringify([...favorites.values()]));}
    catch{
      if(previous)favorites.set(id,previous);else favorites.delete(id);
      button.title=L('Unable to save settings.');return;
    }
    if(selectedTab==='Favorites')renderTab();
    else for(const b of $('ks-body').querySelectorAll('[data-favorite]'))if(b.dataset.favorite===id)star(b);
  },true);

  function markQuickSettings(){
    if(!['Display','Performance','Crosshair','Appearance','Browser Graphics'].includes(selectedTab))return;
    const body=$('ks-body');
    function mark(el){
      if(!el)return;
      el.classList.add('ks-quick-star');
      if(!el.title)el.title=L('Quick Settings');
    }
    for(const input of body.querySelectorAll('[data-setting],[data-map-no-texture],[data-browser="fullscreenOnStartup"],[data-browser="uncapFps"],[data-browser="gpu"],[data-browser="adapter"],[data-action="enable-unlimited-fps"]')){
      if(input.hasAttribute('data-setting')&&!quickFields.has(input.dataset.setting))continue;
      mark(input.closest('.ks-row')?.querySelector('.ks-label'));
    }
    for(const heading of body.querySelectorAll('.ks-crosshair-editor .ks-section-heading'))mark(heading);
    mark(body.querySelector('.ks-palette-family')?.closest('.ks-card')?.querySelector('.ks-section-heading'));
  }

  function tabContent() {
    if(selectedTab==='Creative Studio')return '<section id="ks-creative" translate="no"></section>';
    if(workshopTabs.has(selectedTab)) {
      return window.__KS_WORKSHOP__?.render(selectedTab) || '<p class="ks-hint">Workshop module is loading. Close and reopen Settings.</p>';
    }
    switch (selectedTab) {
      case 'Favorites':return favoritePage();
      case 'Quick Settings':
        return quickSettings();
      case 'Updates':
        if(previewOS)return title('KS Client '+CLIENT_LABEL+' · Experimental',state.language==='hu'?
          'A kísérleti Linux- és macOS-csomagok kézzel telepíthetők a GitHubról. A Windows-frissítő itt nem fut.':
          'Install experimental Linux and macOS packages manually from GitHub Releases.')+
          settingsCard('Update download source','<button class="ks-btn primary" data-action="update-open-release">Open GitHub Releases (manual)</button>');
        if(legacyWindows)return title('Software Updates',L('Install updates for Windows 7 x64 manually from GitHub Releases.'))+
          settingsCard('Update download source','<button class="ks-btn primary" data-action="update-open-release">Open GitHub Releases (manual)</button>');
        return title('Software Updates','Update through GitHub Releases without losing your existing KS Client settings.')+
          '<div class="ks-card"><h3 class="ks-section-heading">Software Updates</h3>'+
          '<div class="ks-row"><div><div class="ks-label">Current version</div><div class="ks-desc">KS Client '+esc(CLIENT_LABEL)+'</div></div><span class="ks-pill">● INSTALLED</span></div>'+
          toggleRow('Automatically check for updates','Look for a newer verified release when KS Client starts.','autoCheckUpdates')+
          toggleRow('Download updates automatically','Download verified packages in the background when a new release is found.','autoDownloadUpdates')+
          toggleRow('Install updates automatically','Install a verified update before opening the game. Requires automatic checking and downloading.','autoInstallUpdates')+
          '<div class="ks-row"><div class="ks-label">Update channel</div><span class="ks-pill">Stable only</span></div>'+
          '<div class="ks-row"><div><div class="ks-label">Update status</div><div class="ks-desc" id="ks-update-status">'+esc(updateStateText())+'</div></div></div>'+
          (updateStatus.state==='available'?'<div class="ks-note">'+esc(formatText('Release {0}',String(updateStatus.version||'')))+
            ' · '+esc(updateStatus.cached?L('Downloaded and verified'):formatText('Size: {0} MB',Math.round(Number(updateStatus.bytes||0)/1048576)))+
            (updateStatus.notes?'<p style="white-space:pre-wrap;max-height:135px;overflow:auto">'+esc(String(updateStatus.notes||''))+'</p>':'')+
            '</div>':'')+
          '<div class="ks-stack" style="flex-wrap:wrap;margin-top:12px">'+
          '<button class="ks-btn primary" data-action="update-check" '+(updateStatus.state==='checking'?'disabled':'')+'>Check for updates</button>'+
          (updateStatus.state==='available'?'<button class="ks-btn" data-action="update-install">Install update &amp; restart</button>':'')+
          '<button class="ks-btn" data-action="update-open-release">Open GitHub Releases (manual)</button>'+
          '</div></div>'+
          '<div class="ks-card ks-update-feed"><h3 class="ks-section-heading">Update download source</h3>'+
          '<div class="ks-row"><div><div class="ks-label">Public binary release feed</div><div class="ks-desc">epicjatekosok/KS-Client-Updates · must be PUBLIC for anonymous downloads. The KS-Client source repository can stay PRIVATE.</div></div><span class="ks-pill">GITHUB</span></div>'+
          '<div class="ks-note">The public KS-Client-Updates repository now contains verified ZIP and EXE releases. Check for updates and automatic downloads use this feed without login. The actual installation always asks permission and preserves your settings. Open GitHub Releases is a public manual-download fallback.</div>'+
          '</div>';
      case 'General':
        return title('Client Overview', esc(formatText('KS Client {0} uses Electron.',CLIENT_LABEL))) + discordCard() +
          `<div class="ks-card">` +
          `<div class="ks-row"><div><div class="ks-label">Active browser engine</div><div class="ks-desc">${esc(activeEngine)}</div></div><span class="ks-pill">● ACTIVE</span></div>` +
          `<div class="ks-row"><div class="ks-label">Switch browser engine</div><div class="ks-stack"><button class="ks-btn" disabled aria-pressed="true" data-action="engine-switch" data-engine="electron">Electron</button><button class="ks-btn" disabled>KS Engine coming soon</button></div></div>` +
          `<div class="ks-row"><div><div class="ks-label">Kirka account sign-in</div><div class="ks-desc">Sign-in windows for supported providers stay inside KS Client, sharing the game's browser session. Google can refuse authentication in embedded apps by its own policy; KS does not spoof the browser or send you away to play in Chrome. A Chrome login alone does not sign in this separate profile. If you already have a Kirka game session in Chrome, the optional local import below can transfer it into the client.</div></div><span class="ks-pill">IN CLIENT</span></div>` +
          `<div class="ks-row"><div style="min-width:0;flex:1"><div class="ks-label">Import Kirka.io session (advanced)</div><div class="ks-desc">First sign in to https://kirka.io/ in your regular browser. On that exact page, open Developer Tools Console and run <code>copy(localStorage.getItem('token'))</code>. Paste below. Treat this session token like a password: never share it, including in chat or support. It is saved only in this engine's Kirka.io local storage, not sent to KS Client servers. Kirka may reject or expire it.</div><input class="ks-input" id="ks-account-session-token" type="password" maxlength="8192" autocomplete="new-password" spellcheck="false" placeholder="Kirka.io token (keep secret)" aria-label="Kirka.io session token" style="width:100%;margin-top:8px"><label class="ks-desc" style="display:block;margin-top:8px"><input id="ks-account-session-consent" type="checkbox"> I understand that a session token grants access to my Kirka account.</label><div id="ks-account-session-status" class="ks-desc" role="status" aria-live="polite"></div></div><button class="ks-btn" data-action="auth-import-session">Import session locally</button></div>` +
          (engineSwitchStatus ? `<p class="ks-hint" id="ks-engine-switch-status">${esc(engineSwitchStatus)}</p>` : '') +
          `</div>` +
          `<p class="ks-hint">This build uses the current KS Client build label. Game files and player data still come from Kirka.io.</p>`;
      case 'Version History':
        return historyHTML();
      case 'Sharing':
        return title('Settings Backup','Save and share your own KS Client preferences. JSON only; never import settings from an unknown person.') +
          `<div class="ks-card">` +
          `<div class="ks-row"><div><div class="ks-label">Settings import/export</div><div class="ks-desc">Export a JSON backup, including crosshair presets and visual settings. Uploaded binary assets are excluded.</div></div><div class="ks-stack"><button class="ks-btn primary" data-action="export-settings">Export settings</button><button class="ks-btn" data-action="import-settings">Import settings</button></div></div>` +
          `<div class="ks-row"><div><div class="ks-label">Portable KS profile</div><div class="ks-desc">Transfer Workshop entries, scripts, settings and uploaded images, fonts and audio between engines. Each engine keeps its own game login.</div></div><div class="ks-stack"><button class="ks-btn" data-action="export-profile">Export profile</button><button class="ks-btn" data-action="import-profile">Import profile</button></div></div><input id="ks-profile-file" type="file" accept=".json" hidden>` +
          `<input id="ks-import-file" type="file" accept=".json,application/json" hidden>` +
          `<div class="ks-stat-details" id="ks-sharing-status">${esc(sharingStatus)}</div>` +
          `</div><p class="ks-hint">Export leaves out local image/audio/font files. Imported CSS stays disabled until you review and enable it.</p>`;
      case 'Display':
        return title('Display & Resolution', 'Separate presets for the KS Client menu area and the Kirka.io game rendering density.') +
          imageSettings() +
          settingsCard('Display',
          rangeRow('Settings menu scale', 'uiScale', 60, 160, '%') +
          `<p class="ks-hint">Scale updates only when you release the slider to avoid repeated repaints.</p>` +
`<div class="ks-row"><div class="ks-label">Borderless fullscreen</div><button class="ks-btn" data-action="fullscreen">Toggle fullscreen · F11</button></div>` +
            `<p class="ks-hint">${state.language==='hu'?'A cél a játék képmagassága. A szélesség az ablak képarányát követi.':'The target sets the game image height. Width follows the window aspect ratio.'}</p>`) +
          settingsCard('Frame Rate & Browser',frameRateSettings()) +
          settingsCard('FPS Counter & Overlay',
          toggleRow('Show FPS counter', 'Measured page animation callback rate, not presented GPU FPS.', 'showFPS') +
          selectRow('FPS indicator source','Choose the browser callback counter or use the in-game counter supplied by Kirka.io.','fpsSource',[
            {value:'browser',label:'KS Client browser FPS (rAF)'},{value:'kirka',label:'Kirka.io game FPS (native HUD)'},{value:'kirka-hud',label:'Kirka.io HUD FPS (HTML only, experimental)'}]) +
          `<p class="ks-hint">The Kirka.io FPS reader recognizes visible HTML text only, not FPS painted inside a WebGL canvas. If unavailable it shows no value; use the in-game counter.</p>` +
          `<div class="ks-row"><div class="ks-label">FPS position</div><select class="ks-input" data-setting="fpsPosition"><option value="top-left" ${state.fpsPosition === 'top-left' ? 'selected' : ''}>Top left</option><option value="top-right" ${state.fpsPosition === 'top-right' ? 'selected' : ''}>Top right</option><option value="bottom-right" ${state.fpsPosition === 'bottom-right' ? 'selected' : ''}>Bottom right</option></select></div>` +
            toggleRow('Frametime HUD','Shows the recent frame interval history while the game is visible.','frametimeHUD'));
      case 'Controls':
        return title('Controls','Configure mouse input, the keystroke overlay and client shortcuts.') +
          settingsCard('Mouse & keyboard',
          `<div class="ks-row"><div><div class="ks-label">Pointer lock status</div><div class="ks-desc">The cursor disappears only after the game canvas receives real browser pointer lock.</div></div><span id="ks-pointer-status" class="ks-code">Checking…</span></div>`+
          selectRow('Mouse look input','Takes effect when you next click into the match.','lookInputMode',[
            {value:'game',label:state.language==='hu'?'Automatikus (játék vagy nyers bevitel)':'Automatic (game or raw input)'},{value:'raw',label:'Raw input (unaccelerated)'},
            {value:'standard',label:previewOS?'Standard input':'Standard Windows input'}])+
          toggleRow('Keystroke overlay','Show held movement keys (WASD, space, shift) while playing.','gameKeystrokes')+
          selectRow('Keystroke position','Where the keys appear on top of the game.','gameKeysPosition',[
            {value:'bottom-left',label:'Bottom left'},{value:'bottom-right',label:'Bottom right'},
            {value:'top-left',label:'Top left'},{value:'top-right',label:'Top right'}])+
          rangeRow('Keystroke size','gameKeysScale',70,170,'%')) +
          shortcutCard();
      case 'Lobby':
        return settingsCard('Convenience tools',
          toggleRow('Search game lists','Show search controls inside the Kirka Friends and Servers lists.','gameListFilters')+
          toggleRow('F2 screenshot','Save a PNG while playing or browsing the lobby. Disabled while typing or using Settings.','gameScreenshotKey')+
          toggleRow('Quick join links','Allow joining a validated Kirka.io game link through the built-in navigator.','gameQuickJoin')+
          `<div class="ks-row"><div><div class="ks-label">Join a Kirka.io room URL</div><input id="ks-join-link" class="ks-input" placeholder="https://kirka.io/games/..." maxlength="400"><button class="ks-btn" data-action="quick-join">Join</button></div>`+
          `<div class="ks-row"><div><div class="ks-label">Screenshot</div><div class="ks-desc">Save the browser surface as a PNG in Pictures/KSClient.</div></div><button class="ks-btn" data-action="game-screenshot">Save screenshot</button></div>`);
      case 'Other':
        return settingsCard(state.language==='hu'?'A KS Client névjegye':'About KS Client',
          (state.language==='hu'
            ? '<div class="ks-row"><div><div class="ks-label">Szerzői jog és licencek</div><div class="ks-desc">A teljes angol licenc, a korábbi MIT-jogosultságok és a külső összetevők értesítői.</div></div><button class="ks-btn" data-action="open-license">Licencek megtekintése</button></div>'
            : '<div class="ks-row"><div><div class="ks-label">Copyright and licenses</div><div class="ks-desc">Review the complete license, historical MIT permissions and third-party notices.</div></div><button class="ks-btn" data-action="open-license">View licenses</button></div>'))+
          settingsCard('Kirka.io Game Integration',
          `<p class="ks-hint"><span>Deep integration</span> · ${esc(JSON.stringify(window.__KS_DEEP__?.getStatus?.()||{}).slice(0,360))}</p>`+
          `<p class="ks-hint">KS Game Runtime 2.0 (shared scene + events): ${esc(JSON.stringify(window.__KS_GAME_RUNTIME__?.getStatus?.()||{}).slice(0,680))}</p>`+
          `<p class="ks-hint"><span>Kirka UI compatibility fingerprint (not an official game version)</span> · ${esc(window.__KS_GAME_RUNTIME__?.getStatus?.()?.compatibility?.signature||'Not available')}</p>`+
          `<p class="ks-hint"><span>Read-only WebGL draw telemetry</span> · ${esc(JSON.stringify(window.__KS_RENDER_TELEMETRY__?.getStatus?.()||{}).slice(0,480))}</p>`+
          `<p class="ks-hint">3D WebGL: ${esc(JSON.stringify(window.__KS_WEBGL_COSMETICS__?.getStatus?.()||{}).slice(0,480))} · <span>${state.language==='hu'?'Műhely → Alkotóműhely → Fegyverstúdió':'Workshop → Creative Studio → Weapon Studio'}</span></p>`+
          `<p class="ks-hint" id="ks-extra-status">Optional features are not game cheats or guaranteed cross-version Kirka.io selectors.</p>`);
      case 'Performance':
        return smartCard()+settingsCard('Graphics quality',
          visualControls() +
          '<div class="ks-graphic-presets"><div class="ks-graphic-preset-grid">'+
          Object.entries(graphicsProfiles).map(([name,{description}])=>`<button type="button" class="ks-graphic-preset ${state.qualityProfile===name?'active':''}" data-action="quality-preset" data-preset="${name}" aria-pressed="${state.qualityProfile===name}"><span class="ks-preset-landscape" aria-hidden="true"></span><span class="ks-preset-name">${esc(L(name))}</span><span class="ks-preset-detail">${esc(L(description))}</span><span class="ks-preset-check" aria-hidden="true">✓</span></button>`).join('')+
          '</div></div>') +
          settingsCard(gpuHeading,gpuSettings()) +
          settingsCard('Smoothness & Visual Effects',
          selectRow('Smoothness profile','Choose a browser callback pacing target. It cannot guarantee the displayed GPU frame rate.','smoothPreset',[
            {value:'Native',label:'Native / no extra cap'},{value:'Steady90',label:'Steady – 90 FPS'},{value:'Comfort',label:'Comfort – 120 FPS'},{value:'Balanced',label:'Balanced – 144 FPS'},{value:'Smooth',label:'High Smoothness – 165 FPS'}]) +
          toggleRow('Prioritize match input and network', 'Reduce input delays and postpone automatic update downloads while playing.', 'prioritizeMatchInput') +
          toggleRow('Low Latency Mode', 'Disables KS Client menu blur and animations. This reduces interface overhead only, not game network latency.', 'lowLatency') +
          toggleRow('UI Animations', 'Allow animations and blur in the KS Client interface.', 'uiAnimations') +
          menuPacingControls());
      case 'Diagnostics':
        return title('Advanced Diagnostics', 'Live measurements of KS Client and its Chromium/Electron child processes. Refreshes every two seconds.') +
          `<div class="ks-metric-grid">` +
          `<div class="ks-metric"><div class="ks-metric-name">Game WebGL draws/s</div><div class="ks-metric-value" id="ks-game-draws">—</div></div>` +
          `<div class="ks-metric"><div class="ks-metric-name">Browser CPU</div><div class="ks-metric-value" id="ks-browser-cpu">—</div></div>` +
          `<div class="ks-metric"><div class="ks-metric-name">Browser RAM</div><div class="ks-metric-value" id="ks-browser-ram">—</div></div>` +
          `<div class="ks-metric"><div class="ks-metric-name">Browser Processes</div><div class="ks-metric-value" id="ks-browser-processes">—</div></div>` +
          `<div class="ks-metric"><div class="ks-metric-name">Client CPU</div><div class="ks-metric-value" id="ks-client-cpu">—</div></div>` +
          `<div class="ks-metric"><div class="ks-metric-name">Client RAM</div><div class="ks-metric-value" id="ks-client-ram">—</div></div>` +
          `<div class="ks-metric"><div class="ks-metric-name">Renderer</div><div class="ks-metric-value" style="font-size:13px;line-height:1.35;overflow-wrap:anywhere" id="ks-gpu-state">${esc(gpuInfo.status)}</div></div>` +
          `</div>` +
          `<div class="ks-card">` +
          `<div class="ks-row"><div><div class="ks-label">Hardware Acceleration Check</div><div class="ks-desc">Inspect WebGL context and software-renderer indicators. Electron uses GPU acceleration by default.</div></div><button class="ks-btn primary" data-action="check-gpu">Check GPU</button></div>` +
          `<div class="ks-row"><div class="ks-label">WebGL renderer</div><span class="ks-code" style="max-width:62%;text-align:right" id="ks-gpu-renderer">${esc(gpuInfo.renderer)}</span></div>` +
          '<div id="ks-hardware-details"></div>'+
          '<div class="ks-row"><div>Chromium compositor output<div class="ks-desc">Closes Settings and samples buffer swaps for 2.5 seconds. Reopen Diagnostics for the result. Physical display FPS requires presentation feedback.</div></div><button class="ks-btn" data-action="sample-compositor">Measure game window</button></div>'+
          '<div class="ks-row"><div><div class="ks-label">Mouse look timing</div><div class="ks-desc">Click back into the match and turn continuously for five seconds. Reopen Diagnostics for the result.</div></div><button class="ks-btn" data-action="sample-look">Measure mouse look</button></div>'+
          '<p class="ks-code" style="white-space:pre-line;overflow-wrap:anywhere;line-height:1.55" id="ks-look-result">'+esc(lookResult)+'</p>'+
          '<p class="ks-code" id="ks-compositor-sample">'+esc(compositorResult)+'</p>'+
          '<label class="ks-row">Recorded PresentMon measurement <input id="ks-capture-file" type="file" accept=".json"></label>'+
          '<p class="ks-hint" id="ks-capture-result">'+esc(importedCapture||'Select a JSON report exported by analyze_presentmon.py.')+'</p>'+
          `<div class="ks-stat-details" id="ks-diagnostics-note">CPU percentages are fractions of total logical CPU capacity. Browser RAM is summed working-set memory of the client-owned Electron process tree. First CPU sample may show zero.</div>` +
          `</div>` +
          `<div class="ks-card" style="margin-top:12px"><div class="ks-row"><div><div class="ks-label">Local Crash Reporter</div><div class="ks-desc">Logs app errors and identifies previously unclean shutdowns. Reports remain on your PC.</div></div><button class="ks-btn" data-action="open-logs">Open log folder</button></div><div class="ks-stat-details" id="ks-crash-status">${esc(crashStatus)}</div></div>` +
          `<p class="ks-hint">A visible WebGL renderer is not conclusive proof of full GPU acceleration. Fatal native crashes may not yield a full dump. Diagnostics are not uploaded.</p>`;
      case 'Frame Stability':
        return settingsCard('FPS history (last ~60 samples)',
          toggleRow('Real-time FPS & Frametime graphs', 'Show live sampled browser/game callback timing graphs while this tab is open.', 'showGraph') +
          '<canvas id="ks-graph-fps" aria-label="FPS graph"></canvas>') +
          settingsCard('Frametime history (milliseconds)',
          '<canvas id="ks-graph-ms" aria-label="Frametime graph"></canvas>') +
          settingsCard('Frame Stability Monitor',
          '<p class="ks-hint">Measures browser animation intervals, not GPU presentation or Kirka.io engine frames.</p>' +
          `<div class="ks-note" id="ks-stability-native-fps">${esc(fpsDiagnosticText())}</div>`+
          `<p class="ks-hint">Browser callbacks, native Chromium flag requests and Kirka.io GPU FPS are three different measurements.</p>`+
          toggleRow('Record match callback intervals','Keep the latest 4096 match intervals locally for inspection after opening Settings.','collectMatchTiming')+
          '<div class="ks-row"><span>Last match callback sample</span><span class="ks-code" id="ks-match-sample">Unavailable</span></div>'+
          '<div class="ks-row"><span>Live callback statistics</span><span class="ks-code" id="ks-callback-summary">Unavailable</span></div>'+
          '<p class="ks-hint">Low FPS uses the mean of the slowest 1% or 0.1% of intervals. Requires at least 100 or 1000 intervals respectively. Native dropped frames: Unavailable.</p>'+
          `<div class="ks-stability-grid">`+
            `<div class="ks-stability-stat"><div class="ks-metric-name">Median frame interval</div><div class="ks-metric-value" id="ks-stability-median">—</div></div>`+
            `<div class="ks-stability-stat"><div class="ks-metric-name">95th-percentile interval</div><div class="ks-metric-value" id="ks-stability-p95">—</div></div>`+
            `<div class="ks-stability-stat"><div class="ks-metric-name">99th-percentile interval</div><div class="ks-metric-value" id="ks-stability-p99">—</div></div>`+
            `<div class="ks-stability-stat"><div class="ks-metric-name">Browser interval jitter</div><div class="ks-metric-value" id="ks-stability-jitter">—</div></div>`+
            `<div class="ks-stability-stat"><div class="ks-metric-name">Long intervals</div><div class="ks-metric-value" id="ks-stability-stutter">—</div></div>`+
          `</div>`)+
          `<div class="ks-comfort-grid"><div class="ks-card"><h3 class="ks-section-heading">Anti-aliasing / WebGL inspector</h3>`+
          `<div class="ks-row"><div class="ks-label">AA requested</div><span class="ks-code" id="ks-observed-aa-requested">—</span></div>`+
          `<div class="ks-row"><div class="ks-label">AA reported</div><span class="ks-code" id="ks-observed-aa-reported">—</span></div>`+
          `<div class="ks-row"><div class="ks-label">MSAA</div><span class="ks-code" id="ks-observed-samples">—</span></div>`+
          `<div class="ks-row"><div class="ks-label">CAS</div><span class="ks-code" id="ks-observed-post">—</span></div>`+
          `<div class="ks-row"><div class="ks-label">TAA / ${esc(L('TAA detail sharpening'))}</div><span class="ks-code" id="ks-observed-taa">—</span></div>`+
          `<div class="ks-row"><div class="ks-label">Map texture filtering</div><span class="ks-code" id="ks-observed-map-filter">—</span></div>`+
          `<div class="ks-row"><div class="ks-label">Canvas resolution</div><span class="ks-code" id="ks-observed-canvas-size">—</span></div>`+
          `</div>`+
          `<div class="ks-card"><h3 class="ks-section-heading">Adaptive Sync & Camera Comfort</h3>`+
          `<p class="ks-note">Check G-SYNC Compatible / FreeSync in your monitor and GPU driver settings; the client cannot switch these on itself.</p>`+
          `<p class="ks-note">For more comfortable camera movement, test a lower in-game mouse sensitivity and FOV if Kirka.io offers it. The client does not alter your camera input.</p></div></div>`+
          `<p class="ks-hint">Browser timing spikes may indicate frame pacing problems; they do not prove the game actually stuttered.</p>`;
      case 'Eye Comfort':
        return title('Eye Comfort', 'Frame pacing, gentle canvas color filters, optional break reminders and visual diagnostics.') +
          `<div class="ks-comfort-grid"><div class="ks-card"><h3 class="ks-section-heading">Color and Softness</h3>`+
          toggleRow(state.language==='hu'?'Mozgás csökkentése a menükben':'Still menus',state.language==='hu'?'Kikapcsolja a KS és a támogatott játékmenük díszítő átmeneteit.':'Disable decorative transitions in KS and supported game menus.','comfortStillMenus')+
          toggleRow(state.language==='hu'?'Olvashatóbb leírások':'Readable descriptions',state.language==='hu'?'Nagyobb sorköz és kontraszt a KS beállításainak magyarázatain.':'Increase line spacing and contrast for KS Settings descriptions.','comfortReading')+
          toggleRow('Enable comfort filters','Changes color and optional softness of the game canvas only.','eyeEnabled')+
          selectRow('Comfort preset','Optional canvas-only CSS filters; not true anti-aliasing and may lower performance.','eyePreset',[
            {value:'Normal',label:'Normal (no filter)'},{value:'Soft',label:'Soft'},{value:'Warm',label:'Warm'},{value:'Custom',label:'Custom settings'}])+
          rangeRow('Brightness','eyeBrightness',80,115,'%')+
          rangeRow('Contrast','eyeContrast',70,115,'%')+
          rangeRow('Saturation','eyeSaturation',70,115,'%')+
          rangeRow('Warmth','eyeWarmth',0,60,'%')+
          rangeRow('Softness (CSS blur)','eyeSoftness',0,6,'/10 px')+
          `</div><div class="ks-card"><h3 class="ks-section-heading">Comfort filter preview</h3>`+
          `<div id="ks-comfort-preview" class="ks-comfort-preview"><span>KIRKA.IO</span><span>◈ ◇ △ ▰</span></div>`+
          `<p class="ks-hint">Filter preview is illustrative. It does not apply until enabled.</p>`+
          selectRow('Optional break reminder','Counts visible gameplay minutes only; does not interrupt the game or collect data.','breakReminderMinutes',[
            {value:0,label:'Off'},{value:20,label:'Every 20 minutes'},{value:30,label:'Every 30 minutes'},{value:45,label:'Every 45 minutes'},{value:60,label:'Every 60 minutes'}])+
          `<div class="ks-row"><div><div class="ks-label">Native resolution / Pixel Perfect</div><div class="ks-desc">Resets page zoom to 100%; does not change the game engine framebuffer.</div></div><button class="ks-btn primary" data-action="pixel-perfect">Use native monitor scaling</button></div>`+
          `</div></div><p class="ks-hint">Use cautiously: CSS blur can make text less sharp and may add GPU work. Start with softness 0.</p>`+
          `<p class="ks-hint">Pixel-perfect mode uses native display scaling. WebGL anti-aliasing and internal render scale remain controlled by Kirka.io.</p>`;
      case 'Player colors': return playerEditor();
      case 'Hitmarker': return markerEditor();
      case 'Kill Animation': return killEditor();
      case 'Damage Indicator': return indicatorEditor();
      case 'Bullet': return projectileEditor('shot');
      case 'Bullet Trail': return projectileEditor('trail');
      case 'Bullet Holes': return holeEditor();
      case 'Damage numbers': return damageEditor();
      case 'Crosshair':
        return crosshairEditor();
      case 'Appearance': {
        const palette=resolvedPalette();
        return title('Appearance & Themes','Customize the appearance of KS Client and Kirka menus.') + easyTheme() +
          `<div class="ks-card"><h3 class="ks-section-heading">Ready-made color palettes</h3>`+
          paletteControls() +
          `</div><div class="ks-grid"><div class="ks-card"><h3 class="ks-section-heading">Colors & Theme</h3>` + colorRows(baseColors,palette) +
          `</div><div class="ks-card"><h3 class="ks-section-heading">Surfaces & controls</h3>` + colorRows(surfaceColors,palette) +
          `</div><div class="ks-card"><h3 class="ks-section-heading">Highlights</h3>` + colorRows(detailColors,palette) +
          `</div><div class="ks-card"><h3 class="ks-section-heading">Extra visual effects</h3>`+
          selectRow('Surface style','Flat, frosted glass or subtle neon frame','themeSurface',[{value:'Solid',label:'Solid / Classic'},{value:'Frosted',label:'Frosted Glass'},{value:'Neon',label:'Neon Edge'}]) +
          selectRow('Background texture','Choose a pattern for the menu background.','themePattern',[{value:'None',label:'None'},{value:'Grid',label:'Fine Grid'},{value:'Dots',label:'Soft Dots'},{value:'Stripes',label:'Diagonal Stripes'}]) +
          selectRow('Spacing density','Only adjusts menu row spacing','themeDensity',[{value:'Compact',label:'Compact'},{value:'Comfortable',label:'Comfortable'},{value:'Spacious',label:'Spacious'}]) +
          rangeRow('Accent glow','themeGlow',0,100,'%') +
          rangeRow('Corner rounding','themeRadius',6,24,'px') +
          `<p class="ks-hint">Visual-only effects: no changes to game rendering, mouse control, hit detection, network or performance presets.</p></div>` +
          `<div class="ks-card"><h3 class="ks-section-heading">Typography & motion</h3>`+
          selectRow('Font family','Fonts already available on this system','fontFamily',fonts.map(value=>({value,label:value==='KS Custom Font'?'Uploaded font (Resources)':value}))) +
          rangeRow('Client font size','fontSize',90,150,'%') +
          toggleRow('Apply font to game HTML menus','Use the same font and text scale in Kirka menus.','gameFontEnabled') +
          toggleRow('Menu animations','Enable client transitions and blur effects.','uiAnimations') +
          `<p class="ks-hint">Colors update instantly. Settings are saved automatically on this device.</p>`+
          `</div></div>`;
      }
      case 'Resources':
        return title('Resource Swapper','Load local UI image, background, sound or font. Files stay on your device.') +
          `<div class="ks-card">` +
          uploadRow('Menu Background','Image applied behind KS Client settings; optional game selector in CSS Editor.','menuBackground','image/png,image/jpeg,image/webp') +
          toggleRow('Use custom settings background','Shows your uploaded background behind the dark menu overlay.','menuImageEnabled') +
          uploadRow('UI Image / Logo','Replaces the KS Client header logo; optional game selector in CSS Editor.','uiImage','image/png,image/jpeg,image/webp') +
          uploadRow('Menu Sound','A short local sound played when opening Settings, if enabled.','menuSound','audio/mpeg,audio/wav,audio/ogg,audio/mp4') +
          toggleRow('Play custom menu sound','Requires a selected sound; browser playback policy applies.','menuSoundEnabled') +
          `<div class="ks-row"><div><div class="ks-label">Audio test</div><div class="ks-desc">Play the uploaded menu sound now to confirm Electron allows playback.</div></div><button class="ks-btn primary" data-action="test-menu-sound">Test sound</button></div>` +
          `<div class="ks-row"><div><div class="ks-label">Local assets check</div><div class="ks-desc">Verify which uploaded resources are currently available in this profile.</div></div><button class="ks-btn" data-action="verify-assets">Verify assets</button></div>` +
          uploadRow('Custom Font','Upload a .woff or .woff2 font for use in Appearance.','localFont','.woff,.woff2,font/woff,font/woff2') +
          `</div><p class="ks-hint" id="ks-resource-status">${esc(resourceStatus)}</p>` +
          `<p class="ks-note">Resource swapping here affects KS Client UI and optionally selected game HTML elements via CSS. It does not intercept Kirka.io network assets, replace 3D textures, or alter game data. Upload rights-cleared assets only.</p>`;
      case 'CSS Editor':
        return title('Custom CSS Editor','Personalize HTML-based Kirka.io menus with your own stylesheet.') +
          styleImporter() + `<div class="ks-card"><h3 class="ks-section-heading">Game HTML styling options</h3>` +
          `<label class="ks-field"><span class="ks-label">Game menu CSS selector (advanced)</span><input class="ks-input" data-setting="menuSelector" value="${esc(state.menuSelector)}" placeholder="Optional HTML element selector e.g. .menu-background" maxlength="120"></label>` +
          `<label class="ks-field"><span class="ks-label">UI image target selector (advanced)</span><input class="ks-input" data-setting="uiImageSelector" value="${esc(state.uiImageSelector)}" placeholder="Optional HTML element selector" maxlength="120"></label>` +
          `<label class="ks-field"><span class="ks-label">Optional game HTML elements to hide (CSS selector)</span><input class="ks-input" data-setting="minimalSelectors" value="${esc(state.minimalSelectors)}" maxlength="120" placeholder="e.g. .optional-panel"></label>` +
          `<h3 class="ks-section-heading">Custom stylesheet editor</h3>` +
          toggleRow('Use original Kirka.io appearance','Apply your CSS to the original game menus. Turn off to keep the KS theme underneath.','customCSSNativeBase') +
          toggleRow('Enable custom CSS','Applies only on pages using the KS Client overlay.','customCSSEnabled') +
          `<label class="ks-field"><span class="ks-label">Custom stylesheet (256 KiB file limit)</span><textarea class="ks-input" data-setting="customCSS" maxlength="${CSS_LIMIT}" style="min-height:250px;font-family:Consolas,monospace" spellcheck="false" placeholder="/* Example: button { border-radius: 6px; } */">${esc(state.customCSS)}</textarea></label>` +
          `<div class="ks-stack"><button class="ks-btn primary" data-action="css-apply">Apply CSS</button><button class="ks-btn danger" data-action="css-clear">Clear CSS</button></div>` +
          `</div><p class="ks-hint">Styles can change or break page layouts. Use Clear CSS to undo custom changes. Script execution is not supported by this editor.</p>`;
      case 'Interface':
        return title('Client HUD & Style', 'Choose which KS Client widgets appear over the game.') +
          `<div class="ks-card">` +
          toggleRow('Client HUD enabled', 'Master switch for FPS counter, badge, crosshair and quick settings button', 'showHUD') +
          toggleRow('Show KS Client badge', 'Small KS Client label in the lower-left corner', 'showBadge') +
          toggleRow('Reduce client animations', 'Disable blur and decorative transitions in the KS interface', 'reduceMotion') +
          toggleRow('Minimal HUD', 'Hide nonessential KS overlays while keeping Settings accessible.', 'minimalHUD') +
          `<div class="ks-row"><div class="ks-label">Quick hide / show</div><button class="ks-btn" data-action="hud">Toggle client HUD · F10</button></div>` +
          `</div>` +
          `<p class="ks-hint">The KS menu theme now follows your black / orange KirkaStats and clan tracker style, including the darker panel cards and outlined action buttons.</p>`;
      case 'Browser Graphics':
        return title('Chromium / Electron Graphics', 'Chrome flags are applied to the embedded Electron process, not your installed Google Chrome.') +
          `<div class="ks-settings-columns ks-related-groups" id="ks-browser-columns"><div class="ks-card"><h3 class="ks-section-heading">GPU hardware acceleration</h3>`+
          gpuSettings()+
          `<p class="ks-hint">chrome://settings/system — the equivalent settings for this embedded runtime are here.</p></div>`+
          `<div class="ks-card"><h3 class="ks-section-heading">ANGLE graphics backend</h3>`+
          (previewOS?'':browserSelect('ANGLE graphics backend','ANGLE changes and GPU startup flags require restarting KS Client.','angle',[
            {value:'default',label:'Automatic – Recommended'},
            ...[...new Set([...availableBackends,...(browserPrefs.angle!=='default'?[browserPrefs.angle]:[])])].map(value=>({value,disabled:!availableBackends.includes(value),label:({
              d3d11:'Direct3D 11 · Windows hardware renderer',d3d11on12:'Direct3D 11 on 12 · translation layer',opengl:'OpenGL · desktop driver',
              vulkan:'Vulkan · ANGLE Vulkan backend',software:'Software · Microsoft WARP compatibility mode'})[value]+(availableBackends.includes(value)?'':' · saved, pending verification')}))])+
          '<button class="ks-btn" data-action="graphics-probe">Check available backends</button>'+
          '<p class="ks-hint">Checks draw a test pixel in a separate local Electron process. Restart KS Client after choosing a backend.</p>')+
          selectRow('Game GPU preference','Hint for the next game WebGL context. Reload the game to apply. The system and driver select the adapter.','gpuPreference',[
            {value:'default',label:'System default'},{value:'low-power',label:'Power saving'},{value:'high-performance',label:'High performance'}])+
          browserCheckbox('Experimental Unlimited FPS (Chromium)',unlimitedRestartNote,'uncapFps')+
          `</div>`+
          settingsCard('Electron Browser Controls',
          browserCheckbox('Context menu','Enable the native Electron right-click menu.','contextMenu')+
          browserCheckbox('Developer tools (F12)','Allow opening Chromium DevTools for debugging.','devTools')+
          browserResetButton('controls'))+
          `<section class="ks-card">`+browserStatusBox()+
          `<div class="ks-stack" style="flex-wrap:wrap"><button class="ks-btn primary" data-action="browser-restart" ${!browserPrefsLoaded?'disabled':''}>Restart KS Client now</button></div>`+
          browserResetButton('graphics')+`</section></div>`+
          `<p class="ks-hint">Changes are stored per user. GPU, ANGLE and Unlimited FPS changes can require a restart.</p>`;
      case 'Browser GPU Info':
        return title('Electron GPU Diagnostics','Run WebGL checks on this exact embedded browser process.')+
          `<div class="ks-card"><div class="ks-row"><div><div class="ks-label">Graphics engine</div><div class="ks-desc">WebGL / WebGL2 / renderer</div></div><button class="ks-btn primary" data-action="browser-check-gpu">Run GPU check</button></div>`+
          `<div class="ks-row"><div class="ks-label">WebGL status</div><span class="ks-code" id="ks-browser-webgl">${esc(L(browserWebGL.webgl))}</span></div>`+
          `<div class="ks-row"><div class="ks-label">WebGL2 status</div><span class="ks-code" id="ks-browser-webgl2">${esc(L(browserWebGL.webgl2))}</span></div>`+
          `<div class="ks-row"><div class="ks-label">WebGL renderer</div><span class="ks-code" style="max-width:55%;overflow-wrap:anywhere;text-align:right" id="ks-browser-renderer">${esc(browserWebGL.renderer)}</span></div>`+
          `<div class="ks-row"><div class="ks-label">Compositing status</div><span class="ks-code" id="ks-browser-compositing">${esc(L(browserWebGL.compositing))}</span></div>`+
          `</div><p class="ks-hint">WebGL does not expose the Chromium compositing feature status. edge://gpu in standalone Edge is not a measurement of this KS Client process.</p>`;
    }
    return '';
  }

  function crosshairExtent() {
    const main = Number(state.size) + Number(state.gap) + Number(state.thickness);
    const dot = Number(state.centerDotSize) + Number(state.centerDotOutlineThickness);
    const edge = state.outlineEnabled ? Number(state.outlineThickness) * 2 : 0;
    const shadow = state.shadowEnabled ? Number(state.shadowBlur) * 2 + Math.max(Math.abs(Number(state.shadowOffsetX)),Math.abs(Number(state.shadowOffsetY))) : 0;
    return Math.max(50, Math.ceil(main + dot / 2 + edge + shadow + 8));
  }
  function drawCrosshair(svg, size = 160, reticle = state) {
    if (!svg) return;
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number(v)||0));
    const hex=v=>/^#[0-9a-f]{6}$/i.test(String(v))?String(v):'#ffffff';
    const c=hex(reticle.color), t=clamp(reticle.thickness,1,9), s=clamp(reticle.size,4,36), g=clamp(reticle.gap,0,24);
    const mid=size/2;
    const outline=!!reticle.outlineEnabled;
    const oc=hex(reticle.outlineColor), ot=clamp(reticle.outlineThickness,1,6);
    let parts=[];
    function strokeShape(tag, attrs, width=t) {
      if(outline) parts.push(`<${tag} ${attrs} fill="none" stroke="${oc}" stroke-width="${width+2*ot}" stroke-linecap="round" stroke-linejoin="round"/>`);
      parts.push(`<${tag} ${attrs} fill="none" stroke="${c}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`);
    }
    function fillShape(tag,attrs) {
      if(outline) parts.push(`<${tag} ${attrs} fill="${c}" stroke="${oc}" stroke-width="${ot*2}" stroke-linejoin="round" paint-order="stroke"/>`);
      else parts.push(`<${tag} ${attrs} fill="${c}"/>`);
    }
    const reach=s+g, thin=Math.max(.85,t*.55);
    const directions=[0,90,180,270];
    const rotate=angle=>`transform="rotate(${angle} ${mid} ${mid})"`;
    function arms(inner,outer,width=t){
      strokeShape('path',`d="M ${mid} ${mid-outer} V ${mid-inner} M ${mid} ${mid+inner} V ${mid+outer}
        M ${mid-outer} ${mid} H ${mid-inner} M ${mid+inner} ${mid} H ${mid+outer}"`,width);
    }
    function ring(radius,width=t){
      strokeShape('circle',`cx="${mid}" cy="${mid}" r="${radius}"`,width);
    }
    function dot(x,y,radius){
      fillShape('circle',`cx="${x}" cy="${y}" r="${radius}"`);
    }
    function segments(radius,count,fraction,width=t,offset=0){
      const step=2*Math.PI/count, trim=step*(1-fraction)/2;
      const pos=angle=>`${mid+Math.cos(angle)*radius} ${mid+Math.sin(angle)*radius}`;
      const path=Array.from({length:count},(_,i)=>
        `M ${pos(offset+i*step+trim)} A ${radius} ${radius} 0 0 1 ${pos(offset+(i+1)*step-trim)}`).join(' ');
      strokeShape('path',`d="${path}"`,width);
    }
    function corners(radius,leg,width=t){
      for(const angle of directions)strokeShape('path',`${rotate(angle)}
        d="M ${mid-radius} ${mid-radius+leg} V ${mid-radius} H ${mid-radius+leg}"`,width);
    }
    function ticks(at,span,width=thin){
      const radius=mid-at;
      for(const angle of directions)strokeShape('path',`${rotate(angle)} d="M ${mid-span} ${radius} H ${mid+span}"`,width);
    }
    function tapers(start,end,width){
      for(const angle of directions)fillShape('path',`${rotate(angle)} d="M ${mid-width} ${mid-start}
        H ${mid+width} L ${mid+width*.24} ${mid-end} H ${mid-width*.24} Z"`);
    }
    const d4=`M ${mid} ${mid-g-s} V ${mid-g} M ${mid} ${mid+g} V ${mid+g+s} M ${mid-g-s} ${mid} H ${mid-g} M ${mid+g} ${mid} H ${mid+g+s}`;
    switch(reticle.shape) {
      case 'tapered-cross':
        tapers(Math.max(1,g),reach,Math.max(1,t*.74));break;
      case 'ring-ticks':
        ring(reach*.86,thin);arms(reach*.71,reach);break;
      case 'corner-sight':
        corners(reach*.82,reach*.32);break;
      case 'dotted-ring-cross':
        for(let i=0;i<24;i++){
          const a=i*Math.PI/12,r=reach*.87;
          dot(mid+Math.cos(a)*r,mid+Math.sin(a)*r,Math.min(t*.55,reach*.105));
        }
        arms(reach*.22,reach*.58,thin);break;
      case 'segmented-halo':
        segments(reach*.9,4,.83);arms(reach*.59,reach*.77,thin);break;
      case 'concentric-sight':
        segments(reach*.96,4,.88,thin,Math.PI/4);
        segments(reach*.76,4,.69,t,Math.PI/4);
        segments(reach*.57,4,.87,thin);
        break;
      case 'framed-cross':
        corners(reach*.87,reach*.25,thin);arms(Math.min(reach*.56,Math.max(g,reach*.13)),reach*.78,thin);break;
      case 'dotted-cross':
        for(const [x,y] of [[0,-1],[1,0],[0,1],[-1,0]])for(let i=0;i<6;i++){
          const r=g+(i+1)*s/6;
          dot(mid+x*r,mid+y*r,Math.min(t*.64,s/10));
        }
        break;
      case 'halo-arms':
        ring(reach*.24);arms(reach*.27,reach,thin);break;
      case 'inward-arrows':
        ring(reach*.87,thin);
        for(const angle of directions)fillShape('path',`${rotate(angle)} d="M ${mid-reach*.12} ${mid-reach*.86}
          H ${mid+reach*.12} L ${mid} ${mid-reach*.61} Z"`);
        break;
      case 'graduated-cross':
        arms(Math.max(g,reach*.18),reach,thin);
        for(const at of [.4,.54,.68,.82])ticks(reach*at,reach*(at===.68?.19:.115));
        break;
      case 'segmented-plus':
        segments(reach*.87,8,.72,t*1.35);arms(0,reach*.27,thin);break;
      case 'calibration-cross':
        arms(Math.max(g,reach*.17),reach);ticks(reach*.48,reach*.21);break;
      case 'boxed-cross': {
        const half=reach*.22;
        strokeShape('rect',`x="${mid-half}" y="${mid-half}" width="${2*half}" height="${2*half}"`,thin);
        arms(half,reach,thin);break;
      }
      case 'bracket-plus':
        corners(reach*.89,reach*.30);arms(0,reach*.32,thin);break;
      case 'tactical-double-ring':
        segments(reach*.76,4,.82,t*1.25);
        segments(reach*.49,4,.71,thin);
        tapers(reach*.56,reach,t*.7);
        arms(reach*.30,reach*.42,thin);
        break;
      case 'halo-dot':
        strokeShape('circle',`cx="${mid}" cy="${mid}" r="${s+g/2}"`);
        fillShape('circle',`cx="${mid}" cy="${mid}" r="${Math.max(1.5,t/2)}"`);break;
      case 'ring-cross':
        strokeShape('circle',`cx="${mid}" cy="${mid}" r="${Math.max(2,g/2)}"`);
        strokeShape('path',`d="${d4}"`);break;
      case 'split-diamond': {
        const q=s+g/2,k=Math.max(1,q*.32);
        strokeShape('path',`d="M ${mid-k} ${mid-q+k} L ${mid} ${mid-q} L ${mid+k} ${mid-q+k}
          M ${mid+q-k} ${mid-k} L ${mid+q} ${mid} L ${mid+q-k} ${mid+k}
          M ${mid+k} ${mid+q-k} L ${mid} ${mid+q} L ${mid-k} ${mid+q-k}
          M ${mid-q+k} ${mid+k} L ${mid-q} ${mid} L ${mid-q+k} ${mid-k}"`);break;
      }
      case 'brackets': {
        const q=s+g/2,k=s/2;
        strokeShape('path',`d="M ${mid-q+k} ${mid-k} H ${mid-q} V ${mid+k} H ${mid-q+k}
          M ${mid+q-k} ${mid-k} H ${mid+q} V ${mid+k} H ${mid+q-k}"`);break;
      }
      case 'arc-sight': {
        const radius=s+g/2;
        for(const angle of [0,90,180,270]){
          const x=Math.cos(Math.PI/6)*radius,y=radius/2;
          strokeShape('path',`transform="rotate(${angle} ${mid} ${mid})" d="M ${mid+x} ${mid-y} A ${radius} ${radius} 0 0 1 ${mid+x} ${mid+y}"`);
        }
        break;
      }
      case 'double-chevron': {
        const q=s*.7,k=g/2+1;
        strokeShape('path',`d="M ${mid-k-q} ${mid-q} L ${mid-k} ${mid} L ${mid-k-q} ${mid+q}
          M ${mid+k+q} ${mid-q} L ${mid+k} ${mid} L ${mid+k+q} ${mid+q}"`);break;
      }
      case 'three-spoke':
        for(const angle of [0,120,240])strokeShape('path',`transform="rotate(${angle} ${mid} ${mid})" d="M ${mid} ${mid-g-s} V ${mid-g}"`);
        break;
      case 'dot': fillShape('circle',`cx="${mid}" cy="${mid}" r="${Math.max(2,t+1)}"`);break;
      case 'circle': strokeShape('circle',`cx="${mid}" cy="${mid}" r="${Math.max(3,s+g/2)}"`);break;
      case 'square': strokeShape('rect',`x="${mid-s-g/2}" y="${mid-s-g/2}" width="${(s+g/2)*2}" height="${(s+g/2)*2}" rx="1"`);break;
      case 'diamond': {let q=s+g/2;strokeShape('path',`d="M ${mid} ${mid-q} L ${mid+q} ${mid} L ${mid} ${mid+q} L ${mid-q} ${mid} Z"`);break;}
      case 'triangle': {let q=s+g/2;strokeShape('path',`d="M ${mid} ${mid-q} L ${mid+q} ${mid+q} L ${mid-q} ${mid+q} Z"`);break;}
      case 'bullseye': strokeShape('circle',`cx="${mid}" cy="${mid}" r="${Math.max(4,s)}"`);strokeShape('circle',`cx="${mid}" cy="${mid}" r="${Math.max(2,s/2)}"`);break;
      case 'x': {let q=s+g;strokeShape('path',`d="M ${mid-q} ${mid-q} L ${mid-g/1.4} ${mid-g/1.4} M ${mid+g/1.4} ${mid+g/1.4} L ${mid+q} ${mid+q} M ${mid+q} ${mid-q} L ${mid+g/1.4} ${mid-g/1.4} M ${mid-g/1.4} ${mid+g/1.4} L ${mid-q} ${mid+q}"`);break;}
      case 't': strokeShape('path',`d="M ${mid} ${mid-g-s} V ${mid-g} M ${mid-g-s} ${mid} H ${mid-g} M ${mid+g} ${mid} H ${mid+g+s}"`);break;
      case 'chevron': {let q=s+g;strokeShape('path',`d="M ${mid-q} ${mid-q} L ${mid-g} ${mid-g} M ${mid+q} ${mid-q} L ${mid+g} ${mid-g} M ${mid+q} ${mid+q} L ${mid+g} ${mid+g} M ${mid-q} ${mid+q} L ${mid-g} ${mid+g}"`);break;}
      case 'four-dots': {let q=s+g;for(const [dx,dy] of [[0,-q],[q,0],[0,q],[-q,0]])fillShape('circle',`cx="${mid+dx}" cy="${mid+dy}" r="${Math.max(2,t)}"`);break;}
      case 'plus': strokeShape('path',`d="M ${mid} ${mid-s-g} V ${mid+s+g} M ${mid-s-g} ${mid} H ${mid+s+g}"`);break;
      default: strokeShape('path',`d="${d4}"`);
    }
    if(reticle.centerDot) {
      const r=clamp(reticle.centerDotSize,1,14);
      const outline=reticle.centerDotOutline
        ? `stroke="${hex(reticle.centerDotOutlineColor)}" stroke-width="${clamp(reticle.centerDotOutlineThickness,1,5)*2/r}" stroke-linejoin="round" paint-order="stroke"` : '';
      const dot=Object.hasOwn(centerShapes,reticle.centerDotShape)?centerShapes[reticle.centerDotShape]:centerShapes.circle;
      parts.push(`<g transform="translate(${mid} ${mid}) scale(${r})" fill="${hex(reticle.centerDotColor)}" ${outline}>${dot[1]}</g>`);
    }
    const blur=clamp(reticle.shadowBlur,0,12),dx=clamp(reticle.shadowOffsetX,-8,8),dy=clamp(reticle.shadowOffsetY,-8,8);
    // CSS drop-shadow works reliably inside Electron Shadow DOM. SVG url(#filter)
    // references can fail to resolve across that boundary and hide the drawing.
    svg.setAttribute('viewBox',`0 0 ${size} ${size}`);
    svg.style.filter=reticle.shadowEnabled?`drop-shadow(${dx}px ${dy}px ${blur}px ${hex(reticle.shadowColor)})`:'none';
    svg.innerHTML=`<g opacity="${clamp(reticle.opacity,20,100)/100}">${parts.join('')}</g>`;
  }

  // Per-origin IndexedDB stores local UI assets as Blobs (no upload or external server).
  function openAssetDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('KSClientLocalResourcesAlpha', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('assets');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || Error('IndexedDB unavailable'));
    });
  }
  async function assetOp(mode, key, value) {
    const db = await openAssetDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('assets', mode);
      const store = tx.objectStore('assets');
      const request = mode === 'readonly' ? store.get(key) : value === null ? store.delete(key) : store.put(value, key);
      tx.oncomplete = () => { db.close();resolve(request.result); };
      tx.onabort = () => { db.close();reject(tx.error||Error('Local storage unavailable')); };
    });
  }
  async function saveAsset(key,file) { return assetOp('readwrite',key,file); }
  async function deleteAsset(key) { return assetOp('readwrite',key,null); }
  function setAssetURL(key,blob) {
    if(key.endsWith('Sound'))stopClip(key);
    if (assetURLs[key]) URL.revokeObjectURL(assetURLs[key]);
    delete assetURLs[key];
    if (blob instanceof Blob) assetURLs[key]=URL.createObjectURL(blob);
    if(key==='hitSound')syncHitSound();
  }
  async function loadLocalAssets() {
    for (const key of assetKeys) {
      try {
        const blob = await assetOp('readonly',key);
        if(blob instanceof Blob) {setAssetURL(key,blob);assetMeta[key]=blob.name||'Saved local resource';}
      } catch(error) {resourceStatus='Some local resources could not be loaded.';}
    }
    apply();renderTab();
  }
  function updateResourcesInUI() {
    const status=$('ks-resource-status'); if(status) status.textContent=L(resourceStatus);
    shadow.querySelectorAll('[data-asset-summary]').forEach(el=>{el.textContent=L(assetLabel(el.dataset.assetSummary));});
  }
  function safeSelector(raw) {
    const selector=String(raw||'').trim().slice(0,120);
    if(!selector || /[{};\x00-\x1f]/.test(selector))return '';
    try {document.querySelector(selector);}catch(_){return '';}
    return selector;
  }
  function buildPageStyles() {
    const css=[];
    const native=usesNativeCSSBase();
    if(assetURLs.localFont)css.push(`@font-face{font-family:"KS Custom Font";src:url("${assetURLs.localFont}");font-display:swap;}`);
    const menuSelector=safeSelector(state.menuSelector);
    if(!native && state.menuImageEnabled && assetURLs.menuBackground && menuSelector) css.push(`${menuSelector}{background-image:url("${assetURLs.menuBackground}") !important;background-size:cover !important;background-position:center !important;}`);
    const imageSelector=safeSelector(state.uiImageSelector);
    if(!native && assetURLs.uiImage && imageSelector) css.push(`${imageSelector}{background-image:url("${assetURLs.uiImage}") !important;background-size:contain !important;background-repeat:no-repeat !important;background-position:center !important;}`);
    const minimSelector=safeSelector(state.minimalSelectors);
    if(state.minimalHUD && minimSelector)css.push(`${minimSelector}{visibility:hidden !important;}`);
    if(state.customCSSEnabled)css.push(String(state.customCSS).slice(0,CSS_LIMIT));
    return css.join('\n');
  }
  function usesNativeCSSBase(){
    return state.customCSSNativeBase!==false && state.customCSSEnabled===true &&
      typeof state.customCSS==='string' && !!state.customCSS.trim();
  }
  function checkGPU() {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 2;
      const gl = canvas.getContext('webgl2', { antialias:false }) || canvas.getContext('webgl', { antialias:false });
      if (!gl) {
        gpuInfo = { status:'WebGL unavailable', renderer:'Unknown', note:'No WebGL context could be created' };
      } else {
        const debug = gl.getExtension('WEBGL_debug_renderer_info');
        const renderer = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        const vendor = debug ? gl.getParameter(debug.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
        const software = /swiftshader|llvmpipe|software rasterizer|softpipe|mesa offscreen/i.test(String(renderer));
        gpuInfo = {
          status: software ? 'Software renderer detected' : 'WebGL available (GPU unconfirmed)',
          renderer: String(vendor) + ' · ' + String(renderer),
          note: software ? 'The renderer reports software rendering.' : 'WebGL works; check Edge DevTools for compositing and all GPU feature status.'
        };
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch (error) {
      gpuInfo = { status:'Unknown', renderer:'Not available', note:String(error) };
    }
    updateDiagnosticsUI();
  }

  function checkBrowserGPU() {
    const getContext = id => {
      const canvas=document.createElement('canvas');canvas.width=canvas.height=2;
      try{return canvas.getContext(id,{failIfMajorPerformanceCaveat:false});}catch(_){return null;}
    };
    const one=getContext('webgl'); const two=getContext('webgl2');
    const gl=two||one;
    browserWebGL={
      webgl: one ? 'Supported' : 'Unavailable',
      webgl2: two ? 'Supported' : 'Unavailable',
      renderer: 'Unavailable',
      compositing: 'Not accessible from WebGL'
    };
    if(gl){
      try {
        const ext=gl.getExtension('WEBGL_debug_renderer_info');
        browserWebGL.renderer=String(ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER));
      }catch(e){browserWebGL.renderer='Not checked';}
    }
    one?.getExtension('WEBGL_lose_context')?.loseContext();
    two?.getExtension('WEBGL_lose_context')?.loseContext();
    for(const [id,value] of [['ks-browser-webgl',browserWebGL.webgl],['ks-browser-webgl2',browserWebGL.webgl2],['ks-browser-renderer',browserWebGL.renderer],['ks-browser-compositing',browserWebGL.compositing]]){
      const n=$(id);if(n)n.textContent=L(value);
    }
    gpuInfo={status:browserWebGL.webgl2==='Supported'||browserWebGL.webgl==='Supported'?'WebGL available':'WebGL unavailable',renderer:browserWebGL.renderer,note:'Local WebGL capability probe'};
    updateDiagnosticsUI();
  }

  function updateDiagnosticsUI() {
    // Native samples may be incomplete. Never let missing fields break Settings.
    const d=diagnostics;
    const set=(id,value)=>{const el=$(id);if(el)el.textContent=value;};
    const valid=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0;
    const cpu=value=>valid(value)?value.toFixed(1)+'%':'—';
    const ram=value=>valid(value)?Math.round(value)+' MB':'—';
    const render=window.__KS_RENDER_TELEMETRY__?.getStatus();
    set('ks-game-draws',render?.active && render.attached?String(render.drawsPerSecond):'—');
    set('ks-browser-cpu',cpu(d?.browserCPU));
    set('ks-client-cpu',cpu(d?.clientCPU));
    set('ks-browser-ram',ram(d?.browserRAM));
    set('ks-client-ram',ram(d?.clientRAM));
    set('ks-browser-processes',Number.isInteger(d?.browserProcesses)&&d.browserProcesses>=0?String(d.browserProcesses):'—');
    set('ks-gpu-state',L(gpuInfo.status));
    set('ks-gpu-renderer',gpuInfo.renderer);
    const details=$('ks-hardware-details');
    if(details){
      const h=d?.hardware||{},display=d?.display||monitorInfo,gl=window.__KS_RENDER_OBSERVER__?.getStats?.();
      const pacer=window.__KS_FRAME_PACER__?.getStats?.();
      const rows={'GPU adapters':h.devices?.map(x=>[x.vendor,x.name,x.active?'(active)':''].filter(Boolean).join(' ')).join(' / '),
        'Active GPU':h.activeGPU,'GPU vendor':h.vendor,'Driver version':h.driver,'Active ANGLE backend':h.backend,
        'Chromium renderer':h.renderer,'GPU compositing':h.compositing,'WebGL / WebGL2 feature status':[h.webgl,h.webgl2].filter(Boolean).join(' / '),
        'Game WebGL context':gl?.contextType,'Game render buffer':gl&&gl.canvasWidth?gl.canvasWidth+' × '+gl.canvasHeight:null,
        'CPU model':h.cpu,'System memory (MiB)':h.systemRAM,'GPU process PID':d?.gpuProcess,
        'Current monitor (Hz)':display?.current?.hz,'Displays':display?.all?.map(x=>x.label+' '+x.width+'×'+x.height+' @ '+(x.hz||'Unavailable')+' Hz').join(' / '),
        'Game FPS (Kirka HUD)':readGameHUDValue(),'Browser callback FPS':pacer?.estimatedCallbackFPS||null,
        'Active callback limit':pacer?(pacer.effectiveLimit||'Native / uncapped'):null,
        'Render FPS':null,'Application Present FPS (live)':null,'Displayed FPS (live)':null,'VSync / VRR (observed)':null,
        ...(d?.sensors?.length?{}:{'GPU usage / power / temperature':null,'VRAM usage':null}),'Last graphics fault':d?.graphicsFault||L('None reported')};
      for(const sensor of d?.sensors||[]){
        const unit=(v,suffix)=>Number.isFinite(v)?v+' '+suffix:L('Unavailable');
        rows['NVIDIA adapter '+sensor.uuid]=[
          'GPU '+unit(sensor.load,'%'),unit(sensor.watts,'W'),unit(sensor.temperature,'°C'),
          'VRAM '+unit(sensor.used,'MiB')+' / '+unit(sensor.capacity,'MiB')
        ].join(' · ');
      }
      const fragment=document.createDocumentFragment();
      for(const [label,value] of Object.entries(rows)){
        const row=document.createElement('div');row.className='ks-row';
        const name=document.createElement('span'),v=document.createElement('span');v.className='ks-code';
        name.textContent=L(label);v.textContent=value==null||value===''?L('Unavailable'):value;row.append(name,v);fragment.append(row);
      }
      details.replaceChildren(fragment);
    }
    set('ks-diagnostics-note',[L(d?.sampling),L(gpuInfo.note)].filter(Boolean).join('. '));
  }

  function drawLineGraph(canvasId, values, label, maxValue, suffix) {
    const canvas = $(canvasId);
    if (!canvas || (canvasId!=='ks-frame-hud' && !state.showGraph)) return;
    const width = Math.max(250,Math.round(canvas.clientWidth));
    const height = Math.max(100,Math.round(canvas.clientHeight));
    const dpr = Math.min(1.5,window.devicePixelRatio || 1);
    if(canvas.width!==Math.round(width*dpr))canvas.width=Math.round(width*dpr);
    if(canvas.height!==Math.round(height*dpr))canvas.height=Math.round(height*dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.strokeStyle = '#3f3219'; ctx.lineWidth = 1;
    for(let y=1;y<4;y++) { const py=(height-25)*y/4; ctx.beginPath();ctx.moveTo(42,py);ctx.lineTo(width-10,py);ctx.stroke(); }
    const high = Math.max(1,maxValue);
    ctx.fillStyle='#b9ab8d';ctx.font='11px Segoe UI';ctx.textAlign='left';
    ctx.fillText(label,12,15);ctx.fillText('0',13,height-15);
    ctx.fillText(`${Math.round(high)} ${suffix}`,12,31);
    if(values.length<2) { ctx.fillText(L('Collecting data…'),width/2-50,height/2);return; }
    const left=45,right=width-12,top=22,bottom=height-25;
    ctx.strokeStyle='#f4a61c';ctx.lineWidth=2;ctx.beginPath();
    values.forEach((value,i)=>{
      const x=left+(right-left)*(i/Math.max(1,values.length-1));
      const y=bottom-(bottom-top)*Math.min(1,Math.max(0,value)/high);
      if(i===0) ctx.moveTo(x,y);else ctx.lineTo(x,y);
    });
    ctx.stroke();
  }

  function paintGraphs() {
    if(!$('ks-frame-hud').hidden)drawLineGraph('ks-frame-hud',frameHistory,L('Frame interval'),Math.max(20,...frameHistory),'ms');
    for(const id of ['ks-graph-fps','ks-graph-ms']){
      const graph=$(id);
      if(graph)graph.hidden=!state.showGraph;
    }
    if(!open || selectedTab!=='Frame Stability' || !state.showGraph)return;
    drawLineGraph('ks-graph-fps',fpsHistory,'FPS',Math.max(60,Number(state.fpsLimit)||0,...fpsHistory),'FPS');
    drawLineGraph('ks-graph-ms',frameHistory,L('Frame interval'),Math.max(20,...frameHistory),'ms');
  }

  function updatePreviewBackground() {
    const el = $('ks-preview-background');
    if (!el) return;
    const choices = { default:'#111820', black:'#000000', white:'#ffffff' };
    el.style.backgroundColor = choices[state.previewBackground] || choices.default;
    el.style.backgroundImage = 'none';
    el.style.borderColor = state.previewBackground === 'white' ? '#b2bac5' : 'rgba(255,255,255,.12)';
  }

  // Find existing settings by section name and common option names; never
  // reconstruct or delete controls while searching.
  const textureSearchTerms='texture filtering mipmap lod bias textúraszűrés texturafilter anisotropic texturfilterung';
  const imageSearchTerms='fsr upscaling felskálázás supersampling msaa taa cas sharpening anti-aliasing antialiasing smooth edges élsimítás képélesítés túlmintavételezés';
  const settingsSearchTerms = {
    Favorites:'kedvencek favorites favourites star',
    'Quick Settings':'smart auto optimize essentials shortcuts gyakori fontos kedvencek gyorsbeállítások '+imageSearchTerms+' '+textureSearchTerms,
    Display:'resolution fullscreen scaling zoom monitor screen fps limiter unlimited counter fps overlay felbontas kepernyo kijelzo korlatlan '+imageSearchTerms,
    Performance:'smart auto optimize fps unlimited uncap limit low latency high performance renderer frame pacing cpu no texture custom visuals theme textura egyedi megjelenes teljesitmeny sebesseg korlatlan '+textureSearchTerms,
    'Frame Stability':'stutter frametime jitter webgl antialiasing sync fps graph kepkocka stabilitas akadas',
    Controls:'keystrokes mouse lock raw input shortcuts mouse keyboard billentyu gyorsbillentyu eger',
    'Eye Comfort':'brightness contrast warmth saturation softness blue light break reminders szemkimelo szemkomfort fenyero szinhomerseklet',
    Crosshair:'crosshair dot color shape outline shadow thickness gap celkereszt szin korvonal arnyek',
    Appearance:'theme accent dark colors background text font megjelenes tema betutipus',
    Interface:'display language nyelv menu size ui scale motion animations interface felulet menu nagyitas animacio',
    Resources:'custom image font sound backgrounds audio eroforras kep hang',
    'CSS Editor':'custom css styles selectors css szerkeszto stilus',
    General:'client engine cef electron restart settings language altalanos nyelv ujrainditas',
    Updates:'update auto download install version channel frissites letoltes telepites',
    Sharing:'export import backup restore settings megosztas biztonsagi mentes',
    Diagnostics:'logs memory cpu gpu crashes renderer diagnosztika naplo memoria',
    'Browser Graphics':'gpu hardware acceleration angle directx opengl devtools context menu',
    'Browser GPU Info':'gpu webgl diagnostics renderer',
    'Weapon Studio':'weapon skin link cosmetics color presets',
    'Creative Studio':'3d weapon viewer animation animated skins paint skin editor sound audio fegyver festés hang animált skin fill texture pattern kitöltés minta matrica sticker png export',
    'Resource Swapper':'resource swapping assets image audio css',
    Plugins:'javascript sandbox extensions bovitmeny',
    Lobby:'convenience tools quick join room link screenshot search room szoba csatlakozas kepernyokep',
    Other:'integration compatibility',
    'Version History':'patch notes changelog versions kiadas verzio valtozas',
    'Friends & Profiles':'friend player spectate profile',
    'Inventory & Market':'inventory favorites market price items'
  };
  const normalizeSettingsQuery = value => String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase();
  function updateSettingsSearch(value) {
    const results=$('ks-search-results'),categories=$('ks-sidebar-groups');
    if(!results||!categories)return;
    const query=normalizeSettingsQuery(String(value||'').trim());
    if(!query){results.hidden=true;results.innerHTML='';categories.hidden=false;return;}
    const matching=tabs.filter(name=>{
      const category=groups.find(g=>g.items.includes(name));
      return [name,translateTab(name),category?.key||'',L(category?.key||''),settingsSearchTerms[name]||'']
        .some(text=>normalizeSettingsQuery(text).includes(query));
    });
    results.innerHTML=matching.length ? matching.map(name=>{
      const category=groups.find(g=>g.items.includes(name));
      return `<button type="button" class="ks-search-result" data-tab="${esc(name)}"><span>${esc(translateTab(name))}</span><span class="ks-search-path">${esc(L(category?.key||''))}</span></button>`;
    }).join('') : `<div class="ks-search-empty">${L('No matching settings. Try another term.')}</div>`;
    // Search currently rendered labels without rebuilding hidden tabs or
    // starting their previews. Match the user's chosen display language.
    const local=[];
    const seen=new Set();
    if(query.length>=2)for(const label of $('ks-body').querySelectorAll('.ks-section-heading,.ks-label')){
      const row=label.closest('.ks-row')||label;
      const title=label.textContent.replace(/\s+/g,' ').trim();
      const key=row.querySelector('[data-setting]')?.dataset.setting||'';
      if(!title||title.length>90||seen.has(title)||row.closest('[hidden]')||
         !normalizeSettingsQuery(title+' '+key).includes(query))continue;
      seen.add(title);
      const item=document.createElement('button');
      item.className='ks-search-result';item.type='button';
      item.innerHTML='<span>'+esc(title)+'</span><span class="ks-search-path">'+esc(translateTab(selectedTab))+'</span>';
      item.dataset.localJump='';
      item.onclick=()=>{
        $('ks-menu-search').value='';updateSettingsSearch('');
        if(!row.isConnected)return;
        revealCard(row);
        row.scrollIntoView({block:'center',behavior:'instant'});
        row.classList.add('ks-fav-focus');
        row.querySelector('input:not([type=hidden]),button:not(.ks-pin),.ks-select-trigger')?.focus({preventScroll:true});
        setTimeout(()=>row.classList.remove('ks-fav-focus'),1700);
      };
      local.push(item);
      if(local.length>=8)break;
    }
    if(local.length){
      if(!matching.length)results.replaceChildren();
      results.prepend(...local);
    }
    categories.hidden=true;results.hidden=false;
  }

  function updateSidebarLanguage() {
    const bottom=$('ks-sidebar-bottom');
    if(!$('ks-language')){
      bottom.innerHTML=`<div class="ks-sidebar-language">
        <label id="ks-language-label" for="ks-language"></label>
        <select class="ks-input" id="ks-language" data-setting="language">${Object.entries(languageNames).map(([value,label])=>
          `<option value="${value}" lang="${value}">${esc(label)}</option>`).join('')}</select>
        </div><button type="button" id="ks-bug-report" class="ks-btn"></button>
        <button type="button" id="ks-reset-main" class="ks-btn danger"></button><div class="ks-sidebar-foot">KS CLIENT <span>${esc(CLIENT_LABEL.toUpperCase())}</span>
        <div id="ks-sidebar-shortcuts" style="opacity:.7;margin-top:5px"></div></div>`;
    }
    $('ks-language-label').textContent=L('Display language');
    $('ks-bug-report').textContent=L('Bug report');
    $('ks-language').value=Object.hasOwn(languageNames,state.language)?state.language:'en';
    $('ks-sidebar-shortcuts').textContent=[keys().Settings,L('Right Shift')].filter(Boolean).join(' / ')+' · '+L('Settings')+'   '+(keys().HUD||'—')+' · HUD';
  }

  // Keep the draft in this Settings session only. File inputs cannot be
  // populated from a file name. Preserve the actual FileList across redraws.
  const wkDraft=new Map(),weaponDrafts=new Map();
  let studioPane=0,skinObjectURL='';
  const studioDetails=new Set();
  function showStudioPane(index){
    const studio=$('ks-studio');if(!studio)return;
    studioPane=index;
    studio.querySelectorAll('[data-studio-tab]').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
    studio.querySelectorAll('.ks-studio-live > .ks-card').forEach((card,i)=>card.hidden=i!==index);
    studio.updatePreview?.();
  }
  function changeStudioTarget(source,render=true){
    const wk=window.__KS_WORKSHOP__,old=wk.studioTarget();
    if(old===source)return;
    // Chromium may fire a final change on the focused number field when
    // replacing the panel. Finish that edit under the previous target.
    if(shadow.activeElement?.closest('#ks-studio'))shadow.activeElement.blur();
    if(old){
      const rows=new Map();
      for(const [id,d] of wkDraft)if(/^(gl|weapon|pose|skin)$/.test(wkSection(id))){
        rows.set(id,d);wkDraft.delete(id);
      }
      if(rows.size)weaponDrafts.set(old,rows);
    }
    wk.chooseTarget(source);
    if(weaponDrafts.has(source)){
      for(const [id,d] of weaponDrafts.get(source))wkDraft.set(id,d);
      weaponDrafts.delete(source);
    }
    if(render)renderTab();
  }
  function clearSkinPreview(){
    if(skinObjectURL)URL.revokeObjectURL(skinObjectURL);
    skinObjectURL='';
  }
  function setupStudio(){
    const studio=$('ks-studio');
    if(!studio)return;
    showStudioPane(studioPane);
    studio.querySelector('.ks-studio-nav').onclick=e=>{
      const btn=e.target.closest('[data-studio-tab]');if(btn)showStudioPane(Number(btn.dataset.studioTab));
    };
    const field=$('ks-wk-target');
    field.onchange=()=>{changeStudioTarget(field.value);$('ks-wk-target')?.focus({preventScroll:true});};
    for(const el of studio.querySelectorAll('[data-studio-detail]')){
      if(studioDetails.has(el.dataset.studioDetail))el.open=true;
      el.ontoggle=()=>{if(el.isConnected)studioDetails[el.open?'add':'delete'](el.dataset.studioDetail);};
    }
    const host=$('ks-studio-3d'),wk=window.__KS_WORKSHOP__;
    const target=wk.creativeTargets().find(t=>t.source===field.value);
    let config={};
    try{config=JSON.parse(localStorage.getItem(graphicsKey)||'{}')||{};}catch{}
    const slot=wk.skinSlot(config,field.value);
    let view=null,linkTimer=0;
    const sync=()=>{
      if(!view)return;
      const prefix=studioPane===2?'weapon-':'gl-';
      const value=key=>{
        const el=$('ks-wk-'+prefix+key);
        return Math.max(+el.min,Math.min(+el.max,Number(el.value)));
      };
      view.adjust(studioPane===2?null:wk.readPose(shadow),{hue:value('hue'),saturation:value('saturation'),brightness:value('brightness')});
    };
    const pick=()=>{
      clearTimeout(linkTimer);
      if(!view||!studio.isConnected)return;
      clearSkinPreview();
      const inventory=studioPane===2;
      const file=!inventory&&$('ks-wk-gl-file').files?.[0];
      const link=$(inventory?'ks-wk-skin-url':'ks-wk-gl-skin').value.trim();
      let url='';
      if(file&&file.size<=1048576&&/^image\/(?:png|jpeg|webp)$/.test(file.type))url=skinObjectURL=URL.createObjectURL(file);
      if(!file&&link)url=wk.previewURL(link)||'';
      if(!inventory&&!file&&!link&&slot.skinURL?.startsWith('data:image/webp;'))url=slot.skinURL;
      const ink=!inventory&&url===slot.skinURL?slot.inkURL:'';
      view.skin(url,ink,inventory?'off':slot.motion,slot.speed,!inventory&&url===slot.skinURL?slot.rgbURL:'');
    };
    studio.updatePreview=()=>{
      host.hidden=!open||!creative||studioPane===3||field.value==='other';
      if(!host.hidden&&!target){
        host.textContent=state.language==='hu'?'Válassz fegyvert a fenti listából a 3D előnézethez.':L('Choose a weapon for the 3D preview.');
        return;
      }
      if(host.hidden){
        if(view){creative.unmount();view=null;clearSkinPreview();}
        return;
      }
      view??=creative.mountPreview(host,target);
      sync();pick();
    };
    studio.addEventListener('input',e=>{
      const id=e.target.id;
      if(id==='ks-wk-gl-file')queueMicrotask(pick);
      if(id==='ks-wk-gl-skin'||id==='ks-wk-skin-url'){clearTimeout(linkTimer);linkTimer=setTimeout(pick,450);}
      if(/^ks-wk-(gl|weapon|pose)-/.test(id))sync();
    });
    studio.updatePreview();
  }
  const wkSection=id=>id.slice(6).split('-')[0];
  const wkCommits={
    weapon:'weapon-apply',skin:'weapon-apply',hud:'hud-apply',marker:'hud-apply',
    killfeed:'hud-apply',swap:'swap-toggle',freeze:'freeze-save',gl:'gl-apply',look:'look-apply'
  };
  function rememberWorkshop(el){
    if(el.id==='ks-wk-target'||!el.id?.startsWith('ks-wk-')||!el.matches('input,textarea,select'))return;
    const auto=wkCommits[wkSection(el.id)];
    // Choosing another source explicitly replaces the previous file/link.
    if(/^ks-wk-(weapon-(hue|brightness|saturation)|skin-url)$/.test(el.id)&&!wkDraft.has('ks-wk-weapon-on')){
      const enabled=$('ks-wk-weapon-on');
      if(!enabled.checked){enabled.checked=true;rememberWorkshop(enabled);}
    }
    if(el.id==='ks-wk-gl-skin'&&el.value.trim()){
      $('ks-wk-gl-file').value='';wkDraft.delete('ks-wk-gl-file');
    }
    if(el.id==='ks-wk-gl-file'&&el.files?.length){
      $('ks-wk-gl-skin').value='';wkDraft.delete('ks-wk-gl-skin');
    }
    const commit=/^ks-wk-pose-(x|y|z|scale|rx|ry|rz)$/.test(el.id)?'pose-auto':
      /^ks-wk-((weapon|gl|look)-name|gl-(source|matrix))$/.test(el.id)?null:auto;
    const key=/^ks-wk-(query|only-fav)$/.test(el.id)?selectedTab+'/'+el.id:el.id;
    wkDraft.set(key,{id:el.id,tab:selectedTab,value:el.value,checked:el.checked,files:el.files,commit});
  }
  $('ks-body').addEventListener('input',e=>rememberWorkshop(e.target));
  $('ks-body').addEventListener('change',e=>rememberWorkshop(e.target));
  function forgetWorkshop(action){
    for(const [key,d] of wkDraft){
      if(d.tab!==selectedTab)continue;
      const {id}=d;
      if(d.commit===action||
        (/^(pose-auto|pose-bind|pose-unbind|gl-use-probe)$/.test(action)&&id==='ks-wk-gl-matrix')||
        (/^(pose-bind|pose-unbind)$/.test(action)&&id.startsWith('ks-wk-pose-'))||
        (action==='filter'&&/-(query|only-fav|price-sort)$/.test(id))||
        (/^(weapon-reset|weapon-use-)/.test(action)&&d.commit==='weapon-apply')||
        (/^(gl-bind|gl-auto-bind|gl-select-|gl-remove-|gl-reset)/.test(action)&&d.commit==='gl-apply')||
        (/^(pose-reset|pose-use-)/.test(action)&&id.startsWith('ks-wk-pose-'))||
        (/^look-(reset|use-)/.test(action)&&d.commit==='look-apply')||
        (/^(item|friend|plugin)-save$/.test(action)&&wkSection(id)===action.split('-')[0]))wkDraft.delete(key);
    }
  }
  function prepareWorkshop(){
    const body=$('ks-body');
    for(const d of wkDraft.values()){
      const el=$(d.id);
      if(!el||d.tab!==selectedTab)continue;
      if(d.files)el.files=d.files;
      else if(el.type==='checkbox')el.checked=d.checked;
      else el.value=d.value;
    }
    const studio=$('ks-studio');
    const cards=[...body.querySelectorAll('.ks-wk-card.ks-card')];
    const nav=document.createElement('div');nav.className='ks-wk-jump';
    if(cards.length>1&&!studio)cards[0].before(nav);
    for(const card of cards){
      const heading=card.querySelector('h3');
      const jump=document.createElement('button');
      jump.type='button';jump.textContent=heading.textContent;
      jump.onclick=()=>card.scrollIntoView({block:'start'});
      nav.appendChild(jump);
      for(const field of card.querySelectorAll('input[type=number][min][max]')){
        const range=document.createElement('input');
        range.type='range';range.min=field.min;range.max=field.max;range.step=field.step;range.value=field.value;
        range.setAttribute('aria-label',field.closest('label').querySelector('.ks-label').textContent);
        range.oninput=()=>{field.value=range.value;field.dispatchEvent(new Event('input',{bubbles:true,composed:true}));};
        field.oninput=()=>{if(field.value!=='')range.value=field.value;};
        field.before(range);
      }
      for(const action of card.querySelectorAll('button[data-action$="-apply"],[data-action="wk-gl-auto-bind"],[data-action="wk-pose-auto"],[data-action="wk-plugin-save"],[data-action="wk-swap-toggle"],[data-action="wk-item-save"]'))action.classList.add('primary');
    }
    if(studio)setupStudio();
    if(['Weapon Studio','Resource Swapper','Plugins','Friends & Profiles'].includes(selectedTab)&&(!visualsEnabled()||ultraLow())){
      const hint=document.createElement('div');hint.className='ks-note ks-wk-disabled';
      hint.textContent=L('Custom visuals are off. Saved appearance changes are paused.');
      const enable=document.createElement('button');enable.type='button';enable.className='ks-btn primary';
      enable.textContent=L('Enable')+' · '+L('Custom visuals');
      enable.onclick=()=>{markCustomGraphics();setSetting('customVisualsEnabled',true);renderTab();};
      hint.append(enable);$('ks-wk-status').after(hint);
    }
  }
  function workshopError(error){
    const value=String(error?.message||error);
    window.__KS_WORKSHOP__?.setStatus(value);
    const node=$('ks-wk-status');
    if(node){node.textContent=L(value);node.dataset.error='true';}
  }
  async function commitWorkshop(){
    const from=selectedTab,wk=window.__KS_WORKSHOP__,target=wk.studioTarget();
    // Commit each edited weapon with its own form, including its FileList.
    await commitVisibleDraft();
    for(const source of [...weaponDrafts.keys()]){
      if(![...weaponDrafts.get(source).values()].some(row=>row.commit))continue;
      navigateSettingsTab('Weapon Studio');changeStudioTarget(source);
      await commitVisibleDraft();
    }
    if(wk.studioTarget()!==target)changeStudioTarget(target);
    if(selectedTab!==from)navigateSettingsTab(from);
  }
  async function commitVisibleDraft(){
    const pending=new Map();
    for(const {tab,commit} of wkDraft.values())if(commit)pending.set(commit,tab);
    const from=selectedTab;
    for(const [action,tab] of pending){
      if(selectedTab!==tab)navigateSettingsTab(tab);
      if(tab==='Weapon Studio')showStudioPane(action==='gl-apply'?0:action==='pose-auto'?1:action==='weapon-apply'?2:3);
      await window.__KS_WORKSHOP__.action('wk-'+action,shadow,workshopNotify);
      forgetWorkshop(action);
      workshopCurrent=workshopActivation();
    }
    if(selectedTab!==from)navigateSettingsTab(from);
    syncActivation(true);
  }
  let sidebarLanguage;
  // Context tours point at live controls. They never equip a skin, play a
  // sound, save changes or reset preferences on behalf of the user.
  const guideText=(en,hu)=>state.language==='hu'?hu:L(en);
  function guideSteps(){
    const t=guideText,body=$('ks-body'),steps=[];
    const add=(selector,en,hu,what,how,pane)=>steps.push({selector,title:t(en,hu),detail:t(what,how),pane});
    if(body.querySelector('.placing')){
      add('[data-id="art-preview"]','Place the picture','A kép elhelyezése',
        'Drag the picture in the small preview and adjust zoom or rotation.','Húzd a képet a kis előnézetben, majd állítsd be a nagyítást és a forgatást.');
      add('[data-id="wrap-panel"]','Check the fit','Ellenőrizd az illesztést',
        'Preview on both sides. Confirm or cancel placement to return to the full editor tour.','Nézd meg mindkét oldalt. A rögzítés vagy megszakítás után ismét elérhető a teljes útmutató.');
    }else{
      add('.ks-creator-rail','Three studios','Három eszköz egy helyen',
        'Paint a skin, adjust weapon size and position, or set event sounds. Open the guide in each tab for its own walkthrough.',
        'Itt festhetsz skint, beállíthatod a fegyver méretét és helyzetét, vagy hangokat választhatsz. Mindhárom fülön saját útmutatót találsz.');
      if(selectedTab==='Weapon Studio'){
        add('.ks-studio-head','Choose the target','Válaszd ki a fegyvert',
          'Select a weapon or item first. Changes apply to the selected target.','Először válassz fegyvert vagy tárgyat. A módosítások erre a kiválasztott elemre vonatkoznak.');
        add('.ks-studio-nav','Skin and position','Kinézet és elhelyezés',
          'Use 3D skin for color adjustments. Position & size moves or scales the weapon in your hands.','A 3D skin fülön színeket állíthatsz. A pozíció és méret fül a kezedben látható fegyvert mozgatja és méretezi.');
        add('[data-studio-tab="2"]','Inventory image','Leltárkép',
          'Customize how the item appears in your inventory. Use the Skin Editor for the surface you see in a match.',
          'Ezzel a tárgy leltárban látható képét módosíthatod. A meccsben látható felületet a skinszerkesztőben festheted meg.');
        add('[data-studio-tab="3"]','Weapon HUD','Fegyverkijelző',
          'Open HUD for the weapon display on the game screen. Use the apply button inside the selected tool to keep your changes.',
          'A HUD fül a játék közbeni fegyverkijelzőt kezeli. A módosításokat az adott eszköz saját alkalmazás gombjával mentheted.');
      }else if(body.querySelector('[data-tool="2"][aria-pressed=true]')){
        add('[data-clip]','Choose an event','Válassz eseményt',
          'Each event has its own sound. Try a menu sound first, then choose cues for hits or eliminations.',
          'Minden eseményhez külön hang tartozik. Próbálj ki egy menühangot, majd válassz hangot a találatokhoz vagy az ölésekhez.');
        add('[data-clip] .pick','Use your own recording','Saját hang betöltése',
          'Pick a built-in cue or import MP3, WAV, Ogg or M4A. Keep each clip under 10 seconds and 3 MB.',
          'Válassz beépített hangot vagy tölts be MP3, WAV, Ogg vagy M4A fájlt. A határ 10 másodperc és 3 MB.');
        add('[data-clip] [data-do="play"]','Listen and balance','Próba és hangerő',
          'Use Test to listen. Adjust the volume next to it, then use the event switch to enable or mute that sound.',
          'A Próba gombbal hallgasd meg a hangot. A csúszkával állítsd be a hangerőt, a kapcsolóval engedélyezd vagy némítsd a hangot.');
        add('[data-do="pack"]','KS sound pack','KS hangcsomag',
          'Assign the KS sounds together or mute all custom cues. Individual levels are still adjustable.',
          'Egy gombbal beállíthatod a KS hangokat vagy némíthatod az összes egyedi hangot. A hangerőt eseményenként állíthatod.');
      }else{
        add('[data-id="weapon"]','Start with the weapon','Kezdd a fegyverrel',
          'Pick a weapon in the lobby. If its model is missing, open that skin in Kirka’s inventory and retry.',
          'A főmenüben válassz fegyvert. Ha a modell hiányzik, nyisd meg a megfelelő skint a Kirka leltárában, majd próbáld újra.');
        add('.navigation','Rotate or paint','Forgatás vagy festés',
          'Rotate by dragging and zoom with the wheel. Switch to Paint to draw. Undo reverses your last stroke.',
          'Forgatás módban húzd a modellt, a görgővel nagyíts. Festés módban rajzolhatsz rá. A Vissza gomb visszavonja az utolsó műveletet.');
        add('.collection','Use a ready-made finish','Kész skin kipróbálása',
          'Start with a KS design or restore the original. Save a copy first to keep your current version.',
          'Kezdhetsz egy KS mintával vagy visszaállíthatod a gyárit. Előtte mentsd el külön az eddigi munkádat.');
        add('[data-do="import-skin"]','Import a texture','Kész textúra betöltése',
          'For an existing weapon texture, load PNG, JPEG or WebP up to 12 MiB. Choose the weapon it was made for.',
          'Egy kész fegyvertextúrát PNG, JPEG vagy WebP fájlból tölthetsz be, legfeljebb 12 MiB méretben. Válaszd a hozzá tartozó fegyvert.');
        add('.palette','Paint and save colors','Színek és ecsetek',
          'Pick a color or enter a HEX code. Save it for later, or turn on RGB to animate the areas you paint.',
          'Válassz színt vagy írj be HEX kódot. Elmentheted későbbre, az RGB festékkel pedig csak a festett részek váltanak színt.','draw');
        add('[data-id="filling"]','Fill a specific area','Mit szeretnél kitölteni?',
          'Color fill follows a connected shade. Part fills a component like the magazine. Face fills one flat side.',
          'A színkitöltés egy összefüggő színfoltot követ. Az alkatrész lehet például a tár. A felület egyetlen sík oldalt jelent.','fill');
        add('[data-id="materials"]','Pattern and shades','Minta és árnyalatok',
          'Pick a pattern and a base color. Change the suggested shades, angle or scale, then click the part in 3D.',
          'Válassz mintát és alapszínt. Az ajánlott árnyalatokat, a szöget és a méretet is állíthatod. Végül kattints a modellre.','fill');
        add('[data-id="stamps"]','Add a sticker','Matrica vagy felirat',
          'Choose a motif, text or an image. Set the size and angle and stamp it onto the model.',
          'Válassz mintát, szöveget vagy saját képet. Állítsd be a méretet és a szöget, majd kattints a fegyverre.','sticker');
        add('[data-id="dropzone"]','Wrap a picture','Kép illesztése',
          'For a regular photo, use Wrap. Position the image on the preview before applying it to the weapon.',
          'Fotóhoz vagy más képhez ezt használd. Igazítsd el az előnézeten, majd rögzítsd a fegyveren.','wrap');
        add('[data-id="animation"]','Make it move','Animáció',
          'Select an effect and set its speed. The speed slider also controls the RGB brush.',
          'Válassz animációt, majd állítsd be a sebességét. A csúszka az RGB festékre is hat.','draw');
        add('.save-bar','Keep your work','Mentés és alkalmazás',
          'Name and save a copy for later editing. PNG exports a still image. Apply to weapon equips your design for the next client start.',
          'Adj nevet a skinnek, majd mentsd el későbbi szerkesztéshez. A PNG állókép. Az Alkalmazás a fegyverre gomb után indítsd újra a klienst.');
        add('[data-id="library"]','My skins','Saját skinek',
          'Your saved copies belong to this weapon. Choose one to load again or switch to another design.',
          'Itt találod a kiválasztott fegyverhez mentett skineket. Tölts be egy korábbi változatot, vagy válts másikra.');
      }
    }
    return steps;
  }
  let guideSession=null;
  const studioGuideKey='ksclient.tour.creative';
  let studioGuideSeen=false;
  function hasStudioGuide(){
    return !!creative&&['Creative Studio','Weapon Studio'].includes(selectedTab);
  }
  function showGuideAction(){
    const button=$('ks-guide-open');
    button.hidden=!hasStudioGuide();
    if(button.hidden)return;
    const label=guideText('Tutorial','Útmutató');
    button.querySelector('span').textContent=label;
    button.title=label;button.setAttribute('aria-label',label);
    // Applying workshop drafts can briefly render other tabs. Only offer
    // a walkthrough for a page the user actually opened and can still see.
    if(!open||$('ks-apply').disabled||studioGuideSeen)return;
    try{studioGuideSeen=localStorage.getItem(studioGuideKey)==='1';}catch{}
    if(studioGuideSeen)return;
    const nav=$('ks-body').querySelector('.ks-subtabs');
    requestAnimationFrame(()=>{
      if(open&&nav?.isConnected&&!guideSession&&hasStudioGuide()&&!studioGuideSeen
          &&!$('ks-panel').querySelector('dialog[open]'))beginGuide(true);
    });
  }
  function positionGuide(){
    if(!guideSession)return;
    const {target}=guideSession,modal=$('ks-guide');
    if(!target?.isConnected){endGuide();return;}
    const spot=modal.querySelector('.ks-spot'),card=modal.querySelector('.ks-coach');
    const b=modal.getBoundingClientRect();
    if(!modal.clientWidth||!modal.clientHeight)return;
    const sx=b.width/modal.clientWidth,sy=b.height/modal.clientHeight;
    // Stretched game resolutions may only display part of the emulated viewport.
    const frame=$('ks-dimmer').getBoundingClientRect();
    const width=Math.min(b.right,frame.right,innerWidth)-b.left;
    const height=Math.min(b.bottom,frame.bottom,innerHeight)-b.top;
    if(width<=0||height<=0)return;
    const margin=12,gap=14,space=margin+gap;
    // Resizing mid-tour can stack the editor columns and move the current
    // control well below the fold. Re-anchor before measuring its spotlight.
    target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    const r=target.getBoundingClientRect();
    const bounds=target.closest('#ks-body')?.getBoundingClientRect()||b;
    const left=Math.max(0,Math.max(bounds.left,r.left)-b.left-4),top=Math.max(0,Math.max(bounds.top,r.top)-b.top-4);
    const right=Math.min(width,Math.min(bounds.right,r.right)-b.left+4),bottom=Math.min(height,Math.min(bounds.bottom,r.bottom)-b.top+4);
    Object.assign(spot.style,{left:left/sx+'px',top:top/sy+'px',width:(right-left)/sx+'px',height:(bottom-top)/sy+'px'});
    // At high menu zoom on smaller screens, wrap the text in the free
    // side column instead of covering the highlighted controls.
    const below=height-bottom,sideRoom=Math.max(left,width-right)-space-1;
    const useSide=sideRoom>=220*sx&&Math.max(top,below)<280*sy+space;
    const maxWidth=(useSide?sideRoom:width-margin*2)/sx;
    card.classList.toggle('ks-narrow',maxWidth<290);
    card.style.maxWidth=Math.max(0,maxWidth)+'px';
    card.style.maxHeight=Math.max(0,(height-margin*2)/sy)+'px';
    const {width:w,height:h}=card.getBoundingClientRect();
    let x=(right+left-w)/2,y=(bottom+top-h)/2;
    // Keep wide tab strips and their instructions in the same line of sight.
    if(right-left>width/2&&below>=h+space)y=bottom+gap;
    else if(right+w+space<=width)x=right+gap;
    else if(left>=w+space)x=left-w-gap;
    else if(below>=h+space||below>top)y=bottom+gap;
    else y=top-h-gap;
    card.style.left=Math.max(margin,Math.min(x,width-w-margin))/sx+'px';
    card.style.top=Math.max(margin,Math.min(y,height-h-margin))/sy+'px';
  }
  function goGuide(i){
    const session=guideSession;
    if(!session)return;
    if(i>=session.steps.length){endGuide();return;}
    const step=session.steps[i];
    if(!step)return;
    const modal=$('ks-guide');
    session.index=i;
    creative?.tourPane?.(step.pane||null);
    const target=[...$('ks-panel').querySelectorAll(step.selector)].find(el=>el.getClientRects().length)||$('ks-body').querySelector('.ks-subtabs');
    session.target=target;
    $('ks-step-title').setAttribute('aria-live','polite');
    $('ks-step-title').textContent=step.title;$('ks-step-detail').textContent=step.detail;
    $('ks-step-count').textContent=(i+1)+' / '+session.steps.length;
    $('ks-guide-next').textContent=i===session.steps.length-1?guideText('Finish ✓','Kész ✓'):guideText('Next →','Tovább →');
    $('ks-guide-prev').disabled=i===0;
    for(const [j,mark] of [...modal.querySelectorAll('.ks-path button')].entries()){
      mark.classList.toggle('past',j<i);mark.setAttribute('aria-current',j===i?'step':'false');
    }
    modal.querySelector('.ks-coach').scrollTop=0;
    positionGuide();
    session.resize.disconnect();session.resize.observe(target);session.resize.observe(modal.querySelector('.ks-coach'));
    session.resize.observe($('ks-dimmer'));
    $('ks-guide-next').focus({preventScroll:true});
  }
  function endGuide(){
    const session=guideSession;
    if(!session)return;
    guideSession=null;session.resize.disconnect();
    window.removeEventListener('resize',positionGuide);
    creative?.tourPane?.(null);
    $('ks-guide').close();
    $('ks-body').scrollTop=session.y;
    $('ks-guide-open').focus({preventScroll:true});
  }
  function beginGuide(automatic=false){
    if(!open||guideSession||!hasStudioGuide())return;
    closeCustomSelect();
    const modal=$('ks-guide'),body=$('ks-body'),steps=guideSteps();
    const path=modal.querySelector('.ks-path');path.replaceChildren();
    for(const [i,step] of steps.entries()){
      const mark=document.createElement('button');mark.type='button';
      mark.title=(i+1)+' · '+step.title;mark.setAttribute('aria-label',mark.title);
      mark.onclick=()=>goGuide(i);path.append(mark);
    }
    $('ks-step-type').textContent=body.querySelector('.ks-creator-rail [aria-pressed=true]')?.textContent||L('Creative Studio');
    modal.querySelector('.ks-step-symbol').innerHTML=groupIcon('Workshop');
    const skip=automatic?guideText('Skip','Kihagyás'):'';
    $('ks-guide-exit').querySelector('span').textContent=skip;
    $('ks-guide-exit').setAttribute('aria-label',skip||guideText('Close tour','Útmutató bezárása'));
    $('ks-guide-prev').textContent=guideText('← Back','← Vissza');
    guideSession={steps,index:0,y:body.scrollTop,resize:new ResizeObserver(positionGuide)};
    modal.showModal();goGuide(0);
    window.addEventListener('resize',positionGuide);
    // Dismissal counts too. Applying/cancelling settings does not change this.
    studioGuideSeen=true;
    try{localStorage.setItem(studioGuideKey,'1');}catch{}
  }
  $('ks-guide-open').onclick=()=>beginGuide();
  $('ks-guide-exit').onclick=endGuide;
  $('ks-guide-prev').onclick=()=>goGuide(guideSession.index-1);
  $('ks-guide-next').onclick=()=>goGuide(guideSession.index+1);
  $('ks-guide').oncancel=e=>{e.preventDefault();endGuide();};
  $('ks-guide').onclick=e=>{if(e.target===$('ks-guide')||e.target.classList.contains('ks-spot'))endGuide();};
  function renderTab() {
    endGuide();
    creative?.unmount();
    flushEffectInput();
    clearSkinPreview();
    window.__KS_WORKSHOP__?.stopPreview?.();
    syncMeasurement();
    closeCustomSelect();
    const group=currentGroup();
    const navTab=creative&&selectedTab==='Weapon Studio'?'Creative Studio':selectedTab;
    const rebuildSidebar=sidebarLanguage!==state.language || !$('ks-sidebar-groups');
    if(rebuildSidebar){
      sidebarLanguage=state.language;
      $('ks-sidebar-content').innerHTML = `<div class="ks-sidebar-caption">${L('SETTINGS')}</div>`+
        `<div id="ks-menu-search-wrap"><input id="ks-menu-search" type="search" autocomplete="off" spellcheck="false" aria-label="${L('Search settings')}" placeholder="${esc(L('Search settings'))}"></div>`+
        `<div id="ks-search-results" role="group" hidden></div>`+
        `<div id="ks-sidebar-groups">`+
        groups.map(g=>`<button class="ks-tab ${group.key===g.key?'active':''}" data-group="${esc(g.key)}" aria-current="${group.key===g.key?'page':'false'}"><span class="ks-tab-icon" aria-hidden="true">${groupIcon(g.key)}</span><span>${esc(L(g.key))}</span>${g.key==='Workshop'?`<span class="ks-experimental-badge">${esc(L('EXPERIMENTAL'))}</span>`:''}</button>`).join('')+
        `</div>`;
    }
    const sidebarGroup=$('ks-sidebar-groups').querySelector('[data-group="'+group.key+'"]');
    if(rebuildSidebar || !sidebarGroup?.classList.contains('active')){
      for(const button of $('ks-sidebar-groups').children){
        const active=button===sidebarGroup;
        button.classList.toggle('active',active);
        button.setAttribute('aria-current',active?'page':'false');
      }
      sidebarGroup?.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    if($('ks-menu-search').value){$('ks-menu-search').value='';updateSettingsSearch('');}
    updateSidebarLanguage();
    const quickScroll=selectedTab==='Quick Settings' ? $('ks-body').scrollTop : 0;
    $('ks-body').innerHTML = `<nav class="ks-subtabs" aria-label="Settings section">`+
      group.items.filter(t=>!creative||t!=='Weapon Studio').map(t=>`<button class="ks-subtab ${navTab===t?'active':''}" data-tab="${esc(t)}" aria-current="${navTab===t?'page':'false'}">${translateTab(t)}</button>`).join('')+
      (group.key==='Quick Settings' ?
        '<button type="button" class="ks-subtab" data-quick-jump="crosshair">'+esc(L('Custom Crosshair'))+'</button>'+
        '<button type="button" class="ks-subtab" data-quick-jump="themes">'+esc(L('Ready-made color palettes'))+'</button>' : '')+
      `</nav>`+(group.key==='Effects'&&selectedTab!=='Player colors'?`<div class="ks-note ks-effects-restart">
        <span>${esc(L('Restart KS Client to apply all effect changes.'))}</span>
        <button type="button" class="ks-btn primary" data-action="browser-restart">${esc(L('Restart KS Client now'))}</button>
      </div>`:'')+nativeEffectStatus(selectedTab)+tabContent()+sectionResetMarkup()+
      (workshopTabs.has(selectedTab)
        ? `<div class="ks-note" id="ks-wk-status">${esc(window.__KS_WORKSHOP__?.getStatus()||'')}</div>`:'');
    const body=$('ks-body');
    body.classList.toggle('ks-effect-page',group.key==='Effects');
    if(group.key==='Effects')layoutEffectEditor(body);
    if(group.key==='Workshop'&&!['Weapon Studio','Creative Studio'].includes(selectedTab))$('ks-body').querySelector('.ks-subtabs')?.insertAdjacentHTML('afterend',
      '<div class="ks-workshop-experimental" role="note"><strong>EXPERIMENTAL</strong><span>Workshop features are still in testing. Back up your profiles before importing resources or running plugins.</span></div>');
    if(workshopTabs.has(selectedTab)){
      const node=$('ks-wk-status');
      node.setAttribute('role','status');
      $('ks-body').querySelector('.ks-subtabs').after(node);
    }
    decorateFavorites();
    localizePanel($('ks-body'));
    if(selectedTab==='Weapon Studio'&&creative){
      $('ks-wk-status').insertAdjacentHTML('beforebegin',creative.rail(3));
    }
    if(workshopTabs.has(selectedTab))prepareWorkshop();
    if(open&&selectedTab==='Creative Studio')creative?.mount($('ks-creative'));
    if(selectedTab==='Appearance')bindEasyTheme();
    window.__KS_WORKSHOP__?.syncWork?.(open?selectedTab:null);
    if(open&&['Inventory & Market','Friends & Profiles'].includes(selectedTab))window.__KS_WORKSHOP__?.refresh?.();
    layoutSettingsCards();
    markQuickSettings();
    organizeCards(body);
    showGuideAction();
    enhanceCustomSelects();
    updateShellLanguage();
    syncActivation(true);
    if(selectedTab==='Player colors')updatePlayerPreview();
    const preview = $('ks-preview-svg');
    if (preview) {
      drawCrosshair(preview);
      for(const tile of $('ks-body').querySelectorAll('[data-reticle-field="shape"]')){
        const shape=tile.dataset.reticleValue;
        drawCrosshair(tile.firstElementChild,80,{...defaults,shape,size:30,gap:5,thickness:shape==='dot'?9:4,
          color:'#ffffff',opacity:100,outlineEnabled:false,shadowEnabled:false,centerDot:false});
      }
    }
    updatePreviewBackground();
    updateDiagnosticsUI();
    updateStabilityDiagnostics();
    updateComfortPreview();
    updateMarkerPreview();updateIndicatorPreview();updateKillPreview();updateDamagePreview();updateMaterialPreview();
    paintGraphs();
    if(quickScroll)$('ks-body').scrollTop=quickScroll;
  }

  function layoutEffectEditor(body){
    const sample=body.querySelector('.ks-preview');
    if(!sample)return;
    const nav=body.querySelector('.ks-subtabs'),layout=document.createElement('div');
    layout.className='ks-effect-layout';
    const key=effectFields[selectedTab][0];
    const name=key.endsWith('Style')?state[key]:selectedTab;
    layout.innerHTML=`<div class="ks-effect-controls"></div>
      <aside class="ks-effect-tools"><div class="ks-card">
        <h3 class="ks-section-heading">${esc(L('Live preview'))}</h3>
        <div class="ks-effect-name" aria-live="polite">${esc(L(name))}</div>
        <div class="ks-effect-actions"><button type="button" class="ks-btn" data-action="reset-effect">${esc(L('Reset this effect'))}</button></div>
      </div></aside>`;
    const controls=layout.firstElementChild,actions=layout.querySelector('.ks-effect-actions');
    layout.querySelector('.ks-effect-name').before(sample);
    const replay=body.querySelector('[data-action="marker-test"],[data-action="replay-trail"]')||
      body.querySelector('[data-bearing]')?.parentElement;
    if(replay)actions.prepend(replay);
    const notice=body.querySelector('.ks-effects-restart');
    for(const node of [...body.children])if(node!==nav&&node!==notice)controls.append(node);
    const rows=[...controls.querySelectorAll(':scope > .ks-row')];
    if(rows.length){
      const card=document.createElement('div');card.className='ks-card';
      rows[0].before(card);card.append(...rows);
    }
    if(notice)controls.append(notice);
    body.append(layout);
  }
  $('ks-body').addEventListener('click',()=>flushEffectInput(),true);
  function resetEffect(){
    const fields=effectFields[selectedTab];
    if(!fields)return;
    // Keep the active style. Other presets have separate palettes.
    for(const field of $('ks-body').querySelectorAll('.ks-effect-controls [data-setting]')){
      const k=field.dataset.setting;
      if(fields.includes(k)&&!k.endsWith('Style'))state[k]=defaults[k];
    }
    save();renderTab();
    if(selectedTab==='Hitmarker')configureMarker();
    if(selectedTab==='Damage Indicator')configureIndicator();
  }

  // Keep the original controls in place, including the favorite and reset
  // handlers. A fold affects only this view and never the setting itself.
  const foldedCards=new Set();
  function foldCard(card,hide){
    card.classList.toggle('ks-folded',hide);
    const b=card.querySelector('.ks-fold');
    b.setAttribute('aria-expanded',String(!hide));
    if(hide)foldedCards.add(card.dataset.foldKey);
    else foldedCards.delete(card.dataset.foldKey);
  }
  function organizeCards(body){
    if(['Effects','Workshop'].includes(currentGroup().key))return;
    for(const [i,card] of [...body.querySelectorAll('.ks-card')].entries()){
      const heads=card.querySelectorAll(':scope > .ks-section-heading');
      if(heads.length!==1||!card.querySelector('.ks-row')||card.closest('.ks-crosshair-editor')||card.querySelector('.ks-fold'))continue;
      const heading=heads[0],button=document.createElement('button');
      card.dataset.foldKey=selectedTab+'-'+i;
      card.classList.add('ks-foldable');
      button.type='button';button.className='ks-fold';
      button.setAttribute('aria-label',heading.textContent.trim());
      button.innerHTML='<svg viewBox="0 0 16 16" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6l5 5 5-5"/></svg>';
      heading.append(button);
      foldCard(card,foldedCards.has(card.dataset.foldKey));
      heading.onclick=e=>{
        if(e.target.closest('button:not(.ks-fold),a,input,label'))return;
        foldCard(card,!card.classList.contains('ks-folded'));
      };
    }
  }
  function revealCard(node){
    for(let card=node?.closest('.ks-folded');card;card=card.parentElement?.closest('.ks-folded'))foldCard(card,false);
  }
  function layoutSettingsCards() {
    if(['Quick Settings','Display','Performance','Browser Graphics'].includes(selectedTab)){
      const body=$('ks-body');
      let grid=$('ks-browser-columns');
      const cards=[...(grid||body).querySelectorAll(':scope > .ks-card')];
      if(cards.length<2)return;
      if(!grid){
        grid=document.createElement('div');
        grid.className='ks-settings-columns ks-related-groups';
        cards[0].before(grid);
      }
      const columns=[document.createElement('div'),document.createElement('div')];
      for(const column of columns)column.className='ks-settings-column';
      cards.forEach((card,index)=>columns[index%2].append(card));
      grid.append(...columns);
      return;
    }
    // Related settings stay together instead of splitting option lists in the
    // middle. All nodes (including selects, descriptions and buttons) move
    // intact; event delegation continues working across both Chromium engines.
    const splits={
      Interface:['reduceMotion','HUD & In-game Labels','Motion & Compact UI'],
      Appearance:['fontFamily','Colors & Theme','Fonts & Typography'],
    };
    const spec=splits[selectedTab];
    if(!spec)return;
    const primary=$('ks-body').querySelector('.ks-card');
    if(!primary)return;
    const children=Array.from(primary.children);
    const marker=children.findIndex(node=>node.querySelector?.('[data-setting="'+spec[0]+'"],[data-action="'+spec[0]+'"]'));
    if(marker<1 || marker>=children.length)return;
    const wrap=document.createElement('div');
    wrap.className='ks-settings-columns ks-related-groups';
    const make=(heading,nodes)=>{
      const card=document.createElement('section');
      card.className='ks-card';
      const h=document.createElement('h3');h.className='ks-section-heading';h.textContent=L(heading);
      card.appendChild(h);
      nodes.forEach(node=>card.appendChild(node));
      return card;
    };
    wrap.append(make(spec[1],children.slice(0,marker)),make(spec[2],children.slice(marker)));
    primary.replaceWith(wrap);
  }

  // The browser's native select popup is rendered outside the page style system;
  // implement an accessible select popup entirely within the client Shadow DOM.
  let activeSelect=null, activePopup=null;
  function closeCustomSelect() {
    if (activeSelect) activeSelect.querySelector('.ks-select-trigger')?.setAttribute('aria-expanded','false');
    if (activePopup) {activePopup.remove();activePopup=null;}
    activeSelect=null;
  }
  function enhanceCustomSelects() {
    $('ks-body').querySelectorAll('select.ks-input,select[data-setting]').forEach(select=>{
      const shell=document.createElement('span');shell.className='ks-select-shell';
      select.parentNode.insertBefore(shell,select);shell.appendChild(select);
      select.tabIndex=-1;select.setAttribute('aria-hidden','true');
      const button=document.createElement('button');button.type='button';button.className='ks-select-trigger';
      button.setAttribute('aria-haspopup','listbox');button.setAttribute('aria-expanded','false');
      const selected=select.options[select.selectedIndex];
      button.innerHTML=`<span class="ks-select-value"></span><span class="ks-select-chevron">▾</span>`;
      button.querySelector('.ks-select-value').textContent=selected?.textContent||'';
      button.setAttribute('aria-label',select.getAttribute('aria-label')||select.closest('.ks-row')?.querySelector('.ks-label')?.textContent||L('Choose option'));
      shell.appendChild(button);
      button.addEventListener('click',()=>{if(activeSelect===shell) closeCustomSelect();else openCustomSelect(shell,select);});
      button.addEventListener('keydown',e=>{
        if(['ArrowDown','ArrowUp',' ','Enter'].includes(e.key)) {e.preventDefault(); if(activeSelect!==shell)openCustomSelect(shell,select);}
        if(e.key==='Escape'){e.preventDefault();closeCustomSelect();}
      });
    });
  }
  function openCustomSelect(shell,select) {
    closeCustomSelect();
    const trigger=shell.querySelector('.ks-select-trigger');
    const popup=document.createElement('div');popup.className='ks-select-popup';popup.setAttribute('role','listbox');
    popup.setAttribute('aria-label',trigger.getAttribute('aria-label')||L('Options'));
    Array.from(select.options).forEach((option,i)=>{
      const b=document.createElement('button');b.type='button';b.setAttribute('role','option');
      b.setAttribute('aria-selected',String(option.selected));
      b.textContent=option.textContent;
      if(option.dataset.hint){
        const copy=document.createElement('span'),hint=document.createElement('small');
        copy.textContent=option.textContent;
        hint.textContent=option.dataset.hint;
        copy.append(hint);b.replaceChildren(copy);
        popup.classList.add('ks-with-hints');
      }
      b.disabled=option.disabled;
      b.addEventListener('click',()=>{
        select.selectedIndex=i;
        trigger.querySelector('.ks-select-value').textContent=option.textContent;
        closeCustomSelect();select.dispatchEvent(new Event('change',{bubbles:true}));trigger.focus();
      });
      popup.appendChild(b);
    });
    const dialog=$('ks-dimmer');
    dialog.appendChild(popup);
    const dialogRect=dialog.getBoundingClientRect();
    const dialogScale=dialogRect.width/dialog.offsetWidth || 1;
    const triggerRect=trigger.getBoundingClientRect();
    const r={
      left:(triggerRect.left-dialogRect.left)/dialogScale,
      top:(triggerRect.top-dialogRect.top)/dialogScale,
      bottom:(triggerRect.bottom-dialogRect.top)/dialogScale,
      width:triggerRect.width/dialogScale
    };
    const windowWidth=dialog.clientWidth;
    const windowHeight=dialog.clientHeight;
    const maxWidth=Math.max(165,Math.min(select.dataset.browser==='adapter'?550:310,windowWidth-26));
    const hasHints=popup.classList.contains('ks-with-hints');
    const width=hasHints?Math.min(windowWidth-26,Math.max(374,r.width)):Math.min(maxWidth,Math.max(r.width,215));
    popup.style.width=width+'px';
    const below=windowHeight-r.bottom-14,above=r.top-14;
    if(hasHints)popup.style.maxHeight=Math.max(100,Math.min(390,Math.max(above,below)-4))+'px';
    const height=popup.offsetHeight;
    const putAbove=below<height&&above>below;
    popup.style.left=Math.max(12,Math.min(r.left,windowWidth-width-12))+'px';
    popup.style.top=(putAbove?Math.max(10,r.top-height-5):Math.max(10,Math.min(windowHeight-height-10,r.bottom+5)))+'px';
    activeSelect=shell;activePopup=popup;trigger.setAttribute('aria-expanded','true');
    const selectedButton=popup.querySelector('button[aria-selected="true"]');
    selectedButton?.scrollIntoView({block:'nearest'});
    (selectedButton||popup.querySelector('button'))?.focus({preventScroll:true});
  }

  function comfortFilterCSS() {
    const b=Math.max(80,Math.min(115,Number(state.eyeBrightness)||100))/100;
    const c=Math.max(70,Math.min(115,Number(state.eyeContrast)||100))/100;
    const sat=Math.max(70,Math.min(115,Number(state.eyeSaturation)||100))/100;
    const warm=Math.max(0,Math.min(60,Number(state.eyeWarmth)||0))/100*0.28;
    const blur=Math.max(0,Math.min(6,Number(state.eyeSoftness)||0))/10;
    return `brightness(${b}) contrast(${c}) saturate(${sat}) sepia(${warm.toFixed(3)})${blur>0?' blur('+blur.toFixed(1)+'px)':''}`;
  }
  function updateComfortPreview() {
    const el=$('ks-comfort-preview');
    if(el) el.style.filter=state.eyeEnabled?comfortFilterCSS():'none';
  }
  function applyEyePreset(preset) {
    const options={
      Normal: {eyeEnabled:false,eyeBrightness:100,eyeContrast:100,eyeSaturation:100,eyeWarmth:0,eyeSoftness:0},
      Soft: {eyeEnabled:true,eyeBrightness:100,eyeContrast:91,eyeSaturation:94,eyeWarmth:10,eyeSoftness:0},
      Warm: {eyeEnabled:true,eyeBrightness:98,eyeContrast:94,eyeSaturation:95,eyeWarmth:36,eyeSoftness:0}
    };
    if(preset==='Custom') {state.eyePreset='Custom'; save(); renderTab();apply();return;}
    if(!options[preset])return;
    Object.assign(state,options[preset],{eyePreset:preset});save();renderTab();apply();
  }
  function applySmoothPreset(preset) {
    markCustomGraphics();
    const target={Native:0,Steady90:90,Comfort:120,Balanced:144,Smooth:165}[preset];
    if(target===undefined)return;
    state.fpsMode='fixed';state.smoothPreset=preset;state.fpsLimit=target;save();
    window.__KS_FRAME_PACER__?.setLimit(target);
    renderTab();apply();
  }

  function updateStabilityDiagnostics() {
    if(open && selectedTab==='Display'){
      const label=$('ks-display-buffer');
      const size=window.__KS_RENDER_OBSERVER__?.getStats?.();
      if(label)label.textContent=size?.canvasWidth && window.__KS_RENDER_OBSERVER__?.getGameBufferHeight?.()
        ? 'WebGL: '+size.canvasWidth+' × '+size.canvasHeight+' px' : 'WebGL: —';
    }
    if(!open||selectedTab!=='Frame Stability')return;
    const stabilitySamples=window.__KS_FRAME_PACER__?.getIntervals?.()||[];
    function summary(samples){
      if(samples.length<2)return L('Unavailable');
      const sorted=[...samples].sort((a,b)=>b-a);
      const mean=values=>values.reduce((a,b)=>a+b,0)/values.length;
      const low=f=>sorted.length*f>=1?(1000/mean(sorted.slice(0,Math.ceil(sorted.length*f)))).toFixed(1):L('Unavailable');
      const ms=mean(sorted);
      return samples.length+' '+L('intervals')+' · '+ms.toFixed(2)+' '+L('ms avg')+' · '+(1000/ms).toFixed(1)+' '+L('FPS avg')+' · 1% low '+low(.01)+' · 0.1% low '+low(.001);
    }
    $('ks-match-sample').textContent=summary(lastMatchIntervals);
    $('ks-callback-summary').textContent=L('Current')+' '+(window.__KS_FRAME_PACER__?.getStats?.()?.estimatedCallbackFPS||'—')+' FPS · '+summary(stabilitySamples);
    const m = id=>$(id);
    if(stabilitySamples.length<25){for(const id of ['ks-stability-median','ks-stability-p95','ks-stability-p99','ks-stability-jitter','ks-stability-stutter'])if(m(id))m(id).textContent=L('Not enough samples');}
    else {
      const sorted=[...stabilitySamples].sort((a,b)=>a-b);
      const pct=f=>sorted[Math.min(sorted.length-1,Math.floor((sorted.length-1)*f))];
      const mid=pct(.50),p95=pct(.95);
      const spikes=stabilitySamples.filter(v=>v>1.5*mid).length;
      if(m('ks-stability-median'))m('ks-stability-median').textContent=mid.toFixed(1)+' ms';
      if(m('ks-stability-p95'))m('ks-stability-p95').textContent=p95.toFixed(1)+' ms';
      if(m('ks-stability-p99'))m('ks-stability-p99').textContent=pct(.99).toFixed(1)+' ms';
      if(m('ks-stability-jitter'))m('ks-stability-jitter').textContent=(p95-mid).toFixed(1)+' ms';
      if(m('ks-stability-stutter'))m('ks-stability-stutter').textContent=spikes+'/'+stabilitySamples.length;
    }
    const observed=window.__KS_RENDER_OBSERVER__?.getStats?.();
    const aa=value=>typeof value==='boolean'?L(value?'Enabled':'Disabled'):L('Unknown (not observed)');
    if(m('ks-observed-aa-requested'))m('ks-observed-aa-requested').textContent=aa(observed?.antialiasRequested);
    if(m('ks-observed-aa-reported'))m('ks-observed-aa-reported').textContent=aa(observed?.antialiasReported);
    const post=observed?.spatialAA;
    if(m('ks-observed-samples'))m('ks-observed-samples').textContent=post?.samples?post.samples+'×':(post?.requested?'—':aa(false));
    if(m('ks-observed-post'))m('ks-observed-post').textContent=post?.cas?'CAS':'—';
    if(m('ks-observed-taa'))m('ks-observed-taa').textContent=aa(observed?.temporalAA?.active)+
      (observed?.temporalAA?.active?' · '+Math.round((observed.temporalAA.clarity||0)*100)+'%':'');
    if(m('ks-observed-map-filter'))m('ks-observed-map-filter').textContent=observed?.mapFilter?.level?
      observed.mapFilter.level+'× · LOD +'+(observed.mapFilter.bias||0).toFixed(2).replace('.',state.language==='hu'?',':'.'):observed?.canvasHeight?L('Game default'):L('Unknown (not observed)');
    if(observed?.spatialAA?.fsr&&m('ks-observed-canvas-size')){
      const a=observed.spatialAA;
      m('ks-observed-canvas-size').textContent='FSR '+a.inputWidth+' × '+a.inputHeight+' → '+a.postWidth+' × '+a.postHeight;
    }else if(m('ks-observed-canvas-size'))m('ks-observed-canvas-size').textContent=observed?.canvasWidth>0?`${observed.canvasWidth} × ${observed.canvasHeight}`:L('No game WebGL context observed yet');
  }
  let visiblePlayMinutes=0,breakTimer=null;
  function updateBreakReminderState() {
    const active=isGamePage&&!document.hidden&&!open&&state.breakReminderMinutes;
    if(active && !breakTimer)breakTimer=setInterval(countBreakMinute,60000);
    if(!active && breakTimer){clearInterval(breakTimer);breakTimer=null;}
    if(!state.breakReminderMinutes) {
      visiblePlayMinutes=0;
      $('ks-break-reminder').hidden=true;
    }
  }
  function countBreakMinute(){
    if(!isGamePage || document.hidden || open || !state.breakReminderMinutes)return;
    visiblePlayMinutes++;
    if(visiblePlayMinutes>=Number(state.breakReminderMinutes)) {
      visiblePlayMinutes=0;
      $('ks-break-text').textContent=L('Take a short visual break. Look away from the screen for a moment.');
      $('ks-break-reminder').hidden=false;
    }
  }
  document.addEventListener('visibilitychange',updateBreakReminderState);
  $('ks-break-dismiss').addEventListener('click',()=>{$('ks-break-reminder').hidden=true;});

  // Fixed game resolutions use Kirka's native HUD layout. Only compensate
  // the gameplay layer for supersampling. Leave pause, loadout and settings
  // to Kirka at all scales so their hit targets stay inside the viewport.
  const hudStyle=document.createElement('style');
  hudStyle.textContent=`
    html[data-ks-supersampling][data-ks-scaled-view] .game-interface > :is(.desktop-game-interface,.crosshair-cont) {
      zoom:calc(1 / var(--ks-game-view-scale))!important;
      width:calc(100vw * var(--ks-game-view-scale))!important;
      height:calc(100dvh * var(--ks-game-view-scale))!important;
    }
    html[data-ks-supersampling][data-ks-scaled-view] .game-interface > .desktop-game-interface >
        div[style*="transform: scale("]:has(> .weapons-cont, > .chat-position) {
      transform:scale(var(--ks-hud-fit))!important;
    }
    html[data-ks-supersampling][data-ks-scaled-view] .game-interface > .desktop-game-interface > .script-ui {
      zoom:var(--ks-widget-zoom,1)!important;
      width:100%!important;
      height:100%!important;
    }`;
  (document.head || document.documentElement).appendChild(hudStyle);
  const nativeReticleStyle=document.createElement('style');
  nativeReticleStyle.textContent='.crosshair-cont :is(.crosshair-static,.crosshair-svg,.crosshair-dynamic,.crosshair-arm,.crosshair-dot){display:none!important}';
  function replaceNativeReticle(visible){
    if(visible && !nativeReticleStyle.isConnected)(document.head || document.documentElement).appendChild(nativeReticleStyle);
    if(!visible && nativeReticleStyle.isConnected)nativeReticleStyle.remove();
  }
  let watchedGameCanvas=null;
  const crosshairResize=new ResizeObserver(positionCrosshair);
  function positionCrosshair(){
    if(!watchedGameCanvas)return;
    const cross=$('ks-crosshair');
    const rect=watchedGameCanvas.getBoundingClientRect();
    if(!rect.width || !rect.height || !watchedGameCanvas.isConnected){
      replaceNativeReticle(false);cross.style.display='none';return;
    }
    replaceNativeReticle(true);
    cross.style.left=(rect.left+rect.width/2)+'px';
    cross.style.top=(rect.top+rect.height/2)+'px';
    cross.style.display='block';
  }
  const matchVisible=()=>isGamePage && !open && !ultraLow() && !document.hidden &&
    state.showHUD && window.__KS_GAME_RUNTIME__?.scene==='match';
  function syncMatchFPS(){
    $('ks-fps').style.display=matchVisible() && state.showFPS && !state.minimalHUD &&
      state.fpsSource!=='kirka' ? 'block':'none';
  }
  const markerSheet=document.createElement('style');
  let markerGeneration=0,markerSignature='';
  function configureMarker(){
    const allowed=gameVisualsEnabled()&&state.markerStyle!=='Game' && confirmedMarkersEnabled();
    const signature=allowed ? effectFields.Hitmarker.map(key=>state[key]).join('|') : 'Game';
    if(signature===markerSignature)return;
    markerSignature=signature;
    const generation=++markerGeneration,svg=allowed ? markerArtwork(state.markerStyle,state) : '';
    markerSheet.remove();
    if(!svg)return;
    const url='data:image/svg+xml,'+encodeURIComponent(svg);
    const size=markerPixels();
    const motion=Object.hasOwn(markerMotions,state.markerMotion) ? state.markerMotion : 'Instant';
    const frames=markerMotions[motion].map((frame,i,list)=>{
      const time=100*(frame.offset ?? i/(list.length-1));
      return time+'%{'+(frame.transform?'transform:'+frame.transform+';':'')+(frame.opacity!==undefined?'opacity:'+frame.opacity+';':'')+'}';
    }).join('');
    const image=new Image();image.src=url;
    image.decode().then(()=>{
      if(generation!==markerGeneration)return;
      const selector='.hitmark-cont .hitmark:has(>svg)';
      // The hidden native arms still animate unless explicitly stopped.
      // Keep the SVG's dimensions and the marker container's fade timing.
      markerSheet.textContent='@keyframes ks-marker-motion{'+frames+'}'+
        selector+'>svg{visibility:hidden!important}'+
        selector+'>svg .hm-arm{animation:none!important}'+
        selector+'::after{content:"";position:absolute;left:50%;top:50%;translate:-50% -50%;pointer-events:none;width:'+size+'px;height:'+size+'px;background:center/contain no-repeat url("'+url+'");animation:ks-marker-motion '+bound(state.markerDuration,40,1000,220)+'ms linear both}';
      document.head.append(markerSheet);
    }).catch(()=>{});
  }
  document.addEventListener('pointerlockchange',configureMarker);
  window.addEventListener('storage',event=>{
    if(event.key===null || event.key?.startsWith('SETTINGS___SETTING/')){
      configureMarker();configureIndicator();
      if(open && nativeEffects[selectedTab])renderTab();
    }
  });
  let previousDeaths=null,lastElimination=-Infinity,previousKills=null,killRoute='',killAnimation=null;
  const gameRuntime=window.__KS_GAME_RUNTIME__;
  // Kirka rotates each damage marker on every simulation frame. Each SVG
  // transform dirties layout, even between two visible monitor refreshes.
  // Limit only the visual rotation, leaving the camera and game loop alone.
  const damageMarkers=new Map();
  let damageRoot=null,damageWatcher=null;
  function watchDamageMarker(group){
    if(!group.matches('g.damage-group') || damageMarkers.has(group) ||
       Object.hasOwn(group,'setAttribute') || !Object.isExtensible(group))return;
    const write=group.setAttribute;
    const interval=1000/Math.max(144,Number(currentHz())||0);
    let last=-Infinity,previous=null,pending=null,timer=null;
    function flush(){
      timer=null;
      const value=pending;
      pending=null;
      if(value!==null && group.getAttribute('transform')===previous){
        write.call(group,'transform',value);
        previous=value;
        last=performance.now();
      }
    }
    function setAttribute(key,value){
      if(this!==group || key!=='transform' || arguments.length!==2)return write.apply(this,arguments);
      const now=performance.now();
      if(typeof value==='string' && value.startsWith('rotate(')){
        const delay=interval-(now-last);
        if(delay>0){
          pending=value;
          if(timer===null)timer=setTimeout(flush,delay);
          return;
        }
        previous=value;
        last=now;
      }else{
        previous=null;
        last=-Infinity;
      }
      if(timer!==null)clearTimeout(timer);
      timer=pending=null;
      return write.call(group,key,value);
    }
    Object.defineProperty(group,'setAttribute',{value:setAttribute,configurable:true,writable:true});
    damageMarkers.set(group,()=>{
      if(timer!==null)clearTimeout(timer);
      if(group.setAttribute===setAttribute){
        delete group.setAttribute;
        flush();
      }
    });
  }
  function updateDamageMarkers(){
    for(const [group,restore] of damageMarkers){
      if(!damageRoot || group.parentElement!==damageRoot){
        restore();
        damageMarkers.delete(group);
      }
    }
    if(damageRoot)for(const group of damageRoot.children)watchDamageMarker(group);
  }
  function syncDamageMotion(){
    const active=document.pointerLockElement?.id==='game' && !document.hidden;
    if(active && damageRoot?.isConnected)return;
    const next=active ? document.querySelector('.damage-indicator-container svg.damage-svg[viewBox="0 0 200 200"]') : null;
    if(damageRoot===next)return;
    damageWatcher?.disconnect();
    damageRoot=next;
    updateDamageMarkers();
    if(next){
      damageWatcher??=new MutationObserver(updateDamageMarkers);
      damageWatcher.observe(next,{childList:true});
    }
  }
  document.addEventListener('pointerlockchange',syncDamageMotion);
  document.addEventListener('visibilitychange',syncDamageMotion);
  gameRuntime?.on('refresh',syncDamageMotion);
  syncDamageMotion();
  function resetKills(){
    killAnimation?.remove();
    killAnimation=null;
    const snapshot=gameRuntime?.getSnapshot?.();
    killRoute=location.pathname;
    lastElimination=-Infinity;
    previousDeaths=(!document.hidden&&snapshot?.scene==='match'&&snapshot.route===killRoute)?snapshot.stats?.deaths??null:null;
    previousKills=(!document.hidden && snapshot?.scene==='match' && snapshot.route===killRoute)
      ? snapshot.stats?.kills ?? null : null;
  }
  resetKills();
  gameRuntime?.on('route',resetKills);
  gameRuntime?.on('scene',resetKills);
  gameRuntime?.on('refresh',()=>{if(gameVisualsEnabled()&&state.indicatorStyle==='Screen Edge' && !edgeSvg?.isConnected)bindEdge();});
  document.addEventListener('visibilitychange',resetKills);
  gameRuntime?.on('stats',({detail})=>{
    const current=detail.kills, path=location.pathname;
    const earned=path===killRoute && previousKills!==null && Number.isInteger(current) && current>previousKills;
    if(path===killRoute&&Number.isInteger(previousDeaths)&&Number.isInteger(detail.deaths)&&detail.deaths>previousDeaths){
      lastElimination=-Infinity;combatSound('deathSound');
    }
    previousDeaths=detail.deaths;
    previousKills=current;killRoute=path;
    if(earned){
      const now=performance.now(),chain=now-lastElimination<=4000;
      lastElimination=now;
      combatSound(chain&&state.streakSoundEnabled&&clipURL('streakSound')?'streakSound':'killSound');
    }
    if(!earned || !gameVisualsEnabled() || !matchVisible() || (!['Burst','Ripple','Diamond'].includes(state.killStyle)&&!isVfx('kill',state.killStyle)))return;
    killAnimation?.remove();
    const el=document.createElement('span');
    el.style.cssText='position:fixed;left:50%;top:48%;translate:-50% -50%;pointer-events:none;font:900 34px system-ui;text-shadow:0 2px 6px #000;';
    el.className='ks-kill-popup';
    styleKillSymbol(el);
    killAnimation=el;shadow.append(el);
    const motion=animateKillSymbol(el);
    motion.onfinish=()=>el.remove();
    window.__KS_FRAME_PACER__?.paceOverlayAnimation?.(motion);
  });
  function syncCrosshair(){
    const cross=$('ks-crosshair');
    const visible=isGamePage && gameVisualsEnabled() && !open && !document.hidden && state.showHUD &&
      state.crosshairEnabled && window.__KS_GAME_RUNTIME__?.scene==='match';
    const canvas=visible?document.querySelector('canvas#game'):null;
    if(canvas!==watchedGameCanvas){
      crosshairResize.disconnect();
      watchedGameCanvas=canvas;
      if(canvas)crosshairResize.observe(canvas);
    }
    if(!canvas){replaceNativeReticle(false);cross.style.display='none';return;}
    positionCrosshair();
    const signature=JSON.stringify(crosshairFields.map(key=>state[key]));
    if(signature!==crosshairSignature){
      const svgSize=crosshairExtent()*2;
      cross.innerHTML=`<svg width="${svgSize}" height="${svgSize}" xmlns="http://www.w3.org/2000/svg"></svg>`;
      drawCrosshair(cross.querySelector('svg'),svgSize);
      crosshairSignature=signature;
    }

  }
  window.addEventListener('resize',positionCrosshair);
  window.addEventListener('scroll',positionCrosshair,{capture:true,passive:true});
  document.addEventListener('fullscreenchange',syncCrosshair);
  document.addEventListener('visibilitychange',syncCrosshair);
  document.addEventListener('visibilitychange',syncMatchFPS);
  let crosshairSignature;
  function updateCommunityButton(){
    $('ks-discord-quick').style.display=isGamePage && !ultraLow() && !open && !/^\/games(?:\/|$)/.test(location.pathname) && window.__KS_GAME_RUNTIME__?.scene!=='match' && !document.pointerLockElement?'inline-flex':'none';
  }
  let reportedVisuals;
  function apply() {
    const low=ultraLow();
    const html=document.documentElement;
    const visuals=visualsEnabled();
    const gameVisuals=visuals&&!low;
    const visualPrefs=visuals?state:defaults;
    const changedVisuals=html.hasAttribute('data-ks-visuals-off')===visuals;
    html.toggleAttribute('data-ks-visuals-off',!visuals);
    if(isGamePage&&visuals!==reportedVisuals){
      try{
        if(window.__KS_NO_TEXTURE__?.setVisuals(visuals)===false)throw Error('Could not restore the original texture settings.');
      }
      catch(error){notify('client-error',{message:'Map texture: '+String(error.message||error).slice(0,140)});}
      if(notify('resource-visuals',{enabled:visuals}))reportedVisuals=visuals;
    }
    const modeChanged=html.hasAttribute('data-ks-ultra-low')!==low;
    html.toggleAttribute('data-ks-ultra-low',low);
    window.__KS_RENDER_OBSERVER__?.setLookMode?.(state.lookInputMode);
    window.__KS_RENDER_OBSERVER__?.setFSRSharpness?.(state.fsrSharpness);
    window.__KS_RENDER_OBSERVER__?.setQuality?.(state.qualityProfile,state.smoothGameEdges,state.textureFiltering,state.taaSharpness,state.mipmapLODBias,state.casStrength,state.casEnabled);
    syncMeasurement();
    // Avoid a full-screen blur of the running WebGL surface: reduces GPU compositing.
    $('ks-dimmer').style.backdropFilter='none';
    $('ks-dimmer').style.webkitBackdropFilter='none';
    $('ks-dimmer').style.background=state.limitSettingsFPS?'#08090b':'rgba(0,0,0,.92)';
    $('ks-screen').classList.toggle('no-motion', low || !visuals || !state.uiAnimations || state.lowLatency || state.reduceMotion || state.comfortStillMenus);
    $('ks-screen').classList.toggle('comfort-reading',visuals&&state.comfortReading);
    const scale = bound(state.uiScale,60,160,100)/100;
    $('ks-panel').style.setProperty('--ks-requested-ui-scale', String(scale));

    const palette=resolvedPalette(visualPrefs);
    const font=fonts.includes(visualPrefs.fontFamily) &&
      (visualPrefs.fontFamily!=='KS Custom Font'||assetURLs.localFont)?visualPrefs.fontFamily:'Segoe UI';
    const fontFamily='"'+font+'", Arial, sans-serif';
    const fontScale=Math.max(.9,Math.min(1.5,Number(visualPrefs.fontSize)/100||1.1));
    const radius=Math.max(6,Math.min(24,Number(visualPrefs.themeRadius)||12));
    const glow=Math.max(0,Math.min(100,Number(visualPrefs.themeGlow)||0))/100;
    const surface=low?'Solid':visualPrefs.themeSurface;
    const pattern=low?'None':visualPrefs.themePattern;
    const rowPad=visualPrefs.themeDensity==='Compact'?7:visualPrefs.themeDensity==='Spacious'?16:11;
    const glowBlur=low?0:Math.round(glow*36);
    const patternAccent='color-mix(in srgb,var(--ks-visual-accent) 13%,transparent)';
    const patterns={
      Grid:[`repeating-linear-gradient(90deg,${patternAccent} 0 1px,transparent 1px 24px),repeating-linear-gradient(0deg,${patternAccent} 0 1px,transparent 1px 24px)`,'auto'],
      Dots:[`radial-gradient(${patternAccent} 1px,transparent 1px)`,'15px 15px'],
      Stripes:[`repeating-linear-gradient(137deg,${patternAccent} 0 1px,transparent 1px 9px)`,'auto']
    };
    const [patternImage,patternSize]=Object.hasOwn(patterns,pattern)?patterns[pattern]:['none','auto'];
    const [red,green,blue]=palette.link.slice(1).match(/../g).map(channel=>(parseInt(channel,16)/255).toFixed(4));
    const weaponIconTint=`<svg xmlns="http://www.w3.org/2000/svg"><filter id="tint" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 ${red} 0 0 0 0 ${green} 0 0 0 0 ${blue} 0 0 0 1 0"/></filter></svg>`;
    const visualProps={...palette,font:fontFamily,scale:String(fontScale),radius:radius+'px',
      'row-padding':rowPad+'px',glow:glowBlur+'px',pattern:patternImage,'pattern-size':patternSize,
      'weapon-icon-filter':`url("data:image/svg+xml,${encodeURIComponent(weaponIconTint)}#tint")`,
      'surface-light':surface==='Frosted'?'9%':surface==='Neon'?'6%':'3%',
      'accent-top':visualPrefs.themePreset==='Amber'?'#ffbb19':blendColors(palette.accent,palette.text,.24),
      'accent-bottom':visualPrefs.themePreset==='Amber'?'#ff8200':blendColors(palette.accent,palette.bg,.26),
      'frame-border':visualPrefs.themePreset==='Amber'?blendColors(palette.border,palette.accent,.42):palette.border};
    // Keep the palette available to KS Settings and leave the render budget alone.
    const nativeBase=isGamePage && gameVisuals && usesNativeCSSBase();
    const baseChanged=html.hasAttribute('data-ks-native-base')!==nativeBase;
    html.toggleAttribute('data-ks-native-base',nativeBase);
    html.toggleAttribute('data-ks-game-font',isGamePage && gameVisuals && !nativeBase && state.gameFontEnabled);
    html.toggleAttribute('data-ks-game-theme',isGamePage && gameVisuals && !nativeBase && state.gameThemeEnabled);
    html.toggleAttribute('data-ks-lobby-tint',gameVisuals&&!nativeBase&&visualPrefs.themePreset!=='Amber');
    if(baseChanged)window.dispatchEvent(new Event('ks-menu-base'));
    if(modeChanged||changedVisuals)window.dispatchEvent(new Event('ks-performance-mode'));
    if(html.hasAttribute('data-ks-settings-open')!==open){
      html.toggleAttribute('data-ks-settings-open',open);
      window.dispatchEvent(new Event('ks-settings-visibility'));
    }
    for(const [role,value] of Object.entries(visualProps)){
      const key='--ks-visual-'+role;
      if(html.style.getPropertyValue(key)!==value)html.style.setProperty(key,value);
    }
    const screen=$('ks-screen').style;
    for(const role of ['accent','bg','panel','text','muted','accent-contrast'])screen.setProperty('--ks-'+role,palette[role]);
    screen.setProperty('--ks-soft',palette.bar);
    screen.setProperty('--ks-font-family',fontFamily);
    screen.setProperty('--ks-font-scale',String(fontScale));
    const fontStyle = $('ks-local-font-style') || document.createElement('style');
    fontStyle.id = 'ks-local-font-style';
    const fontFace = visuals&&assetURLs.localFont ? `@font-face{font-family:"KS Custom Font";src:url("${assetURLs.localFont}");font-display:swap;}` : '';
    if (fontStyle.textContent!==fontFace)fontStyle.textContent=fontFace;
    if (!fontStyle.isConnected) shadow.appendChild(fontStyle);

    const themeStyle=$('ks-theme-overrides') || document.createElement('style');
    themeStyle.id='ks-theme-overrides';
    if(!themeStyle.isConnected){
      themeStyle.textContent=`
        #ks-screen {font-family:var(--ks-font-family)}
        #ks-screen :is(button,input,select,textarea,.ks-tab,.ks-subtab,.ks-label,.ks-status,.ks-pill,.ks-metric-value,.ks-quick-btn) {
          font-family:var(--ks-font-family)!important;
        }
        #ks-screen #ks-panel :is(.ks-label,.ks-tab,.ks-subtab,.ks-btn,.ks-input,.ks-select-trigger,.ks-field) {
          font-size:calc(12px * var(--ks-font-scale))!important;
        }
        #ks-screen #ks-panel :is(.ks-desc,.ks-hint,.ks-status,.ks-sidebar-foot,.ks-release-body,.ks-note) {
          font-size:calc(11px * var(--ks-font-scale))!important;
        }
        #ks-screen #ks-panel {background-color:var(--ks-bg);color:var(--ks-text);border-color:color-mix(in srgb,var(--ks-visual-border) 52%,transparent)}
        #ks-screen #ks-top {background:linear-gradient(180deg,var(--ks-bg),transparent)}
        #ks-screen #ks-nav {
          background:linear-gradient(100deg,var(--ks-visual-bar),color-mix(in srgb,var(--ks-visual-bar) 84%,var(--ks-panel)));
          border-color:color-mix(in srgb,var(--ks-visual-border) 55%,transparent);
        }
        #ks-screen #ks-foot {
          background:linear-gradient(180deg,var(--ks-visual-bar),var(--ks-bg));
          border-color:color-mix(in srgb,var(--ks-visual-border) 55%,transparent);
        }
        #ks-screen #ks-panel .ks-card {
          background-color:var(--ks-visual-card)!important;
          background-image:linear-gradient(180deg,
            color-mix(in srgb,var(--ks-visual-card),white var(--ks-visual-surface-light)),
            color-mix(in srgb,var(--ks-visual-card) 60%,var(--ks-panel)))!important;
        }
        #ks-screen #ks-panel :is(.ks-note,.ks-section-reset,.ks-release,.ks-history,.ks-hint-box,.ks-metric,.ks-stability-stat,.ks-crosshair-advice) {
          background:var(--ks-visual-card)!important;color:var(--ks-text)!important;border-color:var(--ks-visual-border)!important;
        }
        #ks-screen #ks-panel :is(.ks-title,.ks-label,.ks-graphic-presets-label,#ks-brand-main,.ks-metric-value,.ks-history-heading) {
          color:var(--ks-text)!important;
        }
        #ks-screen #ks-panel :is(.ks-desc,.ks-hint,.ks-sub,.ks-sidebar-caption,.ks-sidebar-foot,#ks-brand-sub,#ks-autosave-status){
          color:var(--ks-muted)!important;
        }
        #ks-screen #ks-panel .ks-section-heading {color:var(--ks-text)}
        #ks-screen :is(.ks-code,.ks-tab-icon,.ks-select-chevron,.ks-top-discord) {color:var(--ks-accent)}
        #ks-screen #ks-panel .ks-tab.active .ks-tab-icon {color:inherit}
        #ks-screen :is(.ks-experimental-badge,.ks-pill,.ks-alpha) {background:var(--ks-visual-badge)!important;color:var(--ks-text)!important;border-color:var(--ks-visual-border)!important}
        #ks-screen #ks-panel :is(.ks-subtab.active,.ks-palette-tile.selected,.ks-graphic-preset.active,.ks-graphic-preset.selected) {
          border-color:var(--ks-accent)!important;color:var(--ks-text)!important;background:var(--ks-visual-selected)!important;
        }
        #ks-screen #ks-panel .ks-tab.active {
          background:linear-gradient(107deg,var(--ks-visual-accent-bottom) 8%,var(--ks-visual-accent-top))!important;
          border-color:var(--ks-visual-accent-top);
        }
        #ks-screen #ks-panel .ks-subtab.active {
          background:linear-gradient(180deg,var(--ks-visual-selected),var(--ks-visual-control))!important;
          box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ks-accent) 74%,transparent),
            0 0 10px color-mix(in srgb,var(--ks-accent) 19%,transparent);
        }
        #ks-screen :is(.ks-input,.ks-select-trigger,.ks-select-popup,#ks-menu-search,input[type="color"]) {
          background-color:var(--ks-visual-input)!important;color:var(--ks-text)!important;border-color:var(--ks-visual-border)!important;
          background-image:linear-gradient(180deg,color-mix(in srgb,var(--ks-visual-input) 91%,var(--ks-visual-control)),
            var(--ks-visual-input))!important;
        }
        #ks-screen :is(.ks-select-popup button,#ks-panel .ks-btn:not(.primary,.danger),
          #ks-close,#ks-discord-menu,.ks-top-discord,#ks-gear,#ks-discord-quick,#ks-reset-main,#ks-cancel) {
          background-color:var(--ks-visual-control)!important;color:var(--ks-text)!important;border-color:var(--ks-visual-border)!important;
          background-image:linear-gradient(180deg,
            color-mix(in srgb,var(--ks-visual-control) 97%,var(--ks-text)),
            color-mix(in srgb,var(--ks-visual-control) 60%,var(--ks-panel)))!important;
        }
        #ks-screen :is(.ks-select-popup button[aria-selected="true"],.ks-select-popup button[aria-current="true"]) {
          background:var(--ks-visual-selected)!important;color:var(--ks-text)!important;
        }
        #ks-screen :is(.ks-select-popup button,#ks-panel .ks-btn:not(.primary,.danger),.ks-tab:not(.active),
          .ks-subtab:not(.active),.ks-select-trigger,#ks-close,#ks-discord-menu,.ks-top-discord,#ks-gear,#ks-discord-quick,#ks-reset-main,#ks-cancel):hover:not(:disabled) {
          background:var(--ks-visual-hover)!important;color:var(--ks-text)!important;
        }
        #ks-screen #ks-panel :is(.ks-btn.primary,#ks-apply) {
          background-color:var(--ks-accent)!important;
          background-image:linear-gradient(107deg,var(--ks-visual-accent-bottom),var(--ks-visual-accent-top))!important;
          color:var(--ks-accent-contrast)!important;border-color:var(--ks-visual-accent-top)!important;
        }
        #ks-screen #ks-panel :is(#ks-close,.ks-top-discord) {
          background-color:var(--ks-visual-input)!important;
          border-color:var(--ks-visual-frame-border)!important;
        }
        #ks-screen #ks-panel .ks-top-discord {color:var(--ks-visual-link)!important;}
        #ks-screen :is(#ks-fps,#ks-break-reminder,#ks-badge,#ks-community-status,#ks-frame-hud) {
          border-color:var(--ks-visual-border)!important;background:var(--ks-visual-badge)!important;color:var(--ks-text)!important;
          font-family:var(--ks-font-family)!important;
        }
        #ks-screen #ks-fps{border-left-color:var(--ks-visual-progress)!important}
        #ks-screen a:not(.ks-btn){color:var(--ks-visual-link)!important}
        #ks-screen :is(button,input,select,textarea,a):focus-visible{outline-color:var(--ks-accent)!important}
      `;
      shadow.appendChild(themeStyle);
    }
    const visualExtras=$('ks-visual-extras')||document.createElement('style');
    visualExtras.id='ks-visual-extras';
    const extrasCSS=`
      #ks-screen #ks-panel {
        border-radius:${radius+6}px!important;
        box-shadow:0 22px 76px rgba(0,0,0,.50),0 0 ${glowBlur}px rgba(0,0,0,.16)!important;
        backdrop-filter:none;
      }
      #ks-screen #ks-panel #ks-body {
        background-image:${patternImage}!important;
        background-size:${patternSize}!important;
      }
      #ks-screen #ks-panel :is(.ks-card,.ks-note,.ks-hint-box) {
        border-radius:${radius}px!important;
        border-color:var(--ks-visual-border)!important;
        box-shadow:inset 0 1px 0 #ffffff08,
          0 0 ${glowBlur}px color-mix(in srgb,var(--ks-accent) ${Math.round(glow*22)}%,transparent)!important;
      }
      #ks-screen #ks-panel :is(.ks-input,.ks-select-trigger,.ks-btn,.ks-palette-tile) {
        border-radius:${Math.max(5,radius-3)}px!important;
      }
      #ks-screen #ks-panel .ks-row {
        padding-top:${rowPad}px!important;padding-bottom:${rowPad}px!important;
      }
      #ks-screen #ks-panel .ks-section-heading {
        text-shadow:0 0 ${glowBlur}px color-mix(in srgb,var(--ks-accent) ${Math.round(glow*35)}%,transparent);
      }
      #ks-screen #ks-panel .ks-palette-tile.selected{
        box-shadow:0 0 ${glowBlur}px color-mix(in srgb,var(--ks-accent) ${Math.round(glow*35)}%,transparent)!important;
        border-color:var(--ks-accent)!important;
      }
      ${surface==='Neon'? '#ks-screen #ks-panel .ks-card{border-color:var(--ks-accent)!important;}':''}
    `;
    if(visualExtras.textContent!==extrasCSS)visualExtras.textContent=extrasCSS;
    if(!visualExtras.isConnected)shadow.appendChild(visualExtras);
    const panel = $('ks-panel');
    panel.style.background = gameVisuals && state.menuImageEnabled && assetURLs.menuBackground
      ? `linear-gradient(color-mix(in srgb,var(--ks-bg) 74%,transparent),color-mix(in srgb,var(--ks-bg) 90%,transparent)), url("${assetURLs.menuBackground}") center/cover no-repeat`
      : 'var(--ks-bg)';
    const logo = $('ks-brand-icon');
    const activeLogo = (visuals&&assetURLs.uiImage) || DEFAULT_LOGO_DATA;
    logo.style.display = activeLogo ? 'block' : 'none';
    if (activeLogo && logo.getAttribute('src')!==activeLogo) logo.src = activeLogo;
    $('ks-frame-hud').hidden=low||!isGamePage||open||!state.frametimeHUD||!state.showHUD||state.minimalHUD;
    const fpsNode = $('ks-fps');
    syncMatchFPS();syncHitSound();
    configureMarker();configureIndicator();
    if(gameVisuals)equippedBadge();
    if(!gameVisuals||!matchVisible())killAnimation?.remove();
    fpsNode.style.left = state.fpsPosition === 'top-left' ? '18px' : 'auto';
    fpsNode.style.right = state.fpsPosition === 'top-left' ? 'auto' : '18px';
    fpsNode.style.top = state.fpsPosition === 'bottom-right' ? 'auto' : (state.fpsPosition === 'top-left' ? '68px' : '18px');
    fpsNode.style.bottom = state.fpsPosition === 'bottom-right' ? '18px' : 'auto';

    $('ks-badge').style.display = gameVisuals && state.showHUD && state.showBadge && !state.minimalHUD ? 'block' : 'none';
    // Keep Settings visible on every Kirka.io route, including weapon selection
    // and active pointer lock. Only the small gear can receive mouse events.
    $('ks-quick').style.display = 'flex';
    updateCommunityButton();

    syncCrosshair();
    let custom = document.getElementById('ks-client-user-css');
    if (!custom) {
      custom = document.createElement('style');
      custom.id = 'ks-client-user-css';
      (document.head || document.body).appendChild(custom);
    }
    const pageCSS=gameVisuals?buildPageStyles():'';
    if(custom.textContent!==pageCSS)custom.textContent=pageCSS;
    // Applies to the game's visible canvas only, never the KS overlay.
    // This is a postprocessing color/softness effect, NOT WebGL anti-aliasing.
    let eyeStyle=document.getElementById('ks-client-eye-filter');
    if(!eyeStyle) {eyeStyle=document.createElement('style');eyeStyle.id='ks-client-eye-filter';(document.head||document.body).appendChild(eyeStyle);}
    const filters=isGamePage && gameVisuals && state.eyeEnabled ? `canvas#game{filter:${comfortFilterCSS()} !important;}` : '';
    html.toggleAttribute('data-ks-still-menus',isGamePage && gameVisuals && (state.comfortStillMenus||!nativeBase&&state.gameThemeEnabled&&!state.uiAnimations));
    const motion=isGamePage && gameVisuals && state.comfortStillMenus
      ? ':is(.interface,.servers,.friends,.inventory,.market) :is(button,.btn,.button,.item-card){animation:none!important;transition:none!important;scroll-behavior:auto!important}' : '';
    const smoothing=isGamePage && !low && (state.smoothGameEdges||state.temporalAA) ? 'canvas#game{image-rendering:auto!important}' : '';
    const comfortCSS=filters+motion+smoothing;
    if(eyeStyle.textContent!==comfortCSS)eyeStyle.textContent=comfortCSS;
    updateComfortPreview();
    updateBreakReminderState();
    updateResourcesInUI();
  }

  // Media stays in the same local IndexedDB store as Resources and portable profiles.
  let menuAudio=null,hitRoot=null,hitWatch=null,lastHit=-Infinity;
  const clips=new Map();
  function stopClip(key){
    const sound=key==='menuSound'?menuAudio:clips.get(key);
    if(sound){sound.pause();sound.removeAttribute('src');sound.load();}
    if(key==='menuSound')menuAudio=null;
    clips.delete(key);
  }
  const cueURLs=new Map();
  function clipURL(key){
    const cue=state[key+'Cue'];
    if(!cue||!Object.hasOwn(soundBank,cue))return assetURLs[key];
    if(!cueURLs.has(cue))cueURLs.set(cue,'data:audio/wav;base64,'+soundBank[cue]);
    return cueURLs.get(cue);
  }
  function combatSound(key){
    if(open||gameRuntime?.scene!=='match')return;
    playClip(key);
  }
  function playClip(key){
    if(document.hidden||!state[key+'Enabled'])return;
    const url=clipURL(key);if(!url)return;
    if(key==='hitSound'){
      const now=performance.now();if(now-lastHit<45)return;lastHit=now;
    }
    let sound=clips.get(key);
    if(!sound||sound.src!==url){if(sound)stopClip(key);sound=new Audio(url);clips.set(key,sound);}
    sound.volume=bound(state[key+'Volume'],0,100,40)/100;
    sound.currentTime=0;
    sound.play().catch(()=>{});
  }
  let weaponRoot=null,weaponWatch=null,lastWeapon=null;
  function syncWeaponSound(){
    const next=state.weaponSoundEnabled&&clipURL('weaponSound')&&gameRuntime?.scene==='match'&&!document.hidden
      ? document.querySelector('.weapon-cont .bottom.is-selected')?.closest('.weapon-cont')?.parentElement:null;
    if(weaponRoot===next)return;
    weaponWatch?.disconnect();weaponRoot=next;lastWeapon=null;
    if(!next)return;
    const read=()=>weaponRoot?.querySelector('.weapon-cont .bottom.is-selected')?.closest('.weapon-cont');
    lastWeapon=read();
    weaponWatch??=new MutationObserver(()=>{
      const now=read();if(!now)return;
      if(lastWeapon?.isConnected&&now!==lastWeapon)combatSound('weaponSound');
      lastWeapon=now;
    });
    weaponWatch.observe(next,{subtree:true,attributes:true,attributeFilter:['class']});
  }
  gameRuntime?.on('scene',({detail}={})=>{
    if(detail?.to==='match'&&detail.from!=='match')playClip('startSound');
    if(detail?.to==='results'&&detail.from!=='results')playClip('endSound');
  });
  function syncHitSound(){
    syncWeaponSound();
    const next=state.hitSoundEnabled&&clipURL('hitSound')&&gameRuntime?.scene==='match'&&!document.hidden
      ? document.querySelector('.hitmark-cont') : null;
    if(hitRoot===next)return;
    hitWatch?.disconnect();hitRoot=next;
    if(!next)return;
    hitWatch??=new MutationObserver(records=>{
      for(const row of records)for(const el of row.addedNodes){
        if(el.matches?.('.hitmark')||el.querySelector?.('.hitmark')){combatSound('hitSound');return;}
      }
    });
    hitWatch.observe(next,{childList:true,subtree:true});
  }
  gameRuntime?.on('refresh',syncHitSound);
  gameRuntime?.on('scene',syncHitSound);
  document.addEventListener('visibilitychange',syncHitSound);
  const kitGroups={shot:'Bullet',trail:'Bullet Trail',hole:'Bullet Holes',marker:'Hitmarker',kill:'Kill Animation',damage:'Damage numbers'};
  const kitSizes={shot:['shotSize',35,100],trail:['trailWidth',25,100],hole:['holeSize',25,100],
    damage:['damageSize',90,190],kill:['killVfxSize',32,140],marker:['markerVfxSize',24,96]};
  function cleanKits(value){
    const list=[];
    for(const entry of Array.isArray(value)?value.slice(0,16):[]){
      if(!entry||typeof entry.name!=='string'||!entry.name.trim()||!entry.patch)continue;
      const patch={};
      for(const g of Object.keys(kitGroups)){
        const key=g+'Style',style=entry.patch[key];
        if(style!=='Game'&&!isVfx(g,style))continue;
        patch[key]=style;
        const [size,min,max]=kitSizes[g];
        if(style!=='Game'&&Number.isInteger(entry.patch[size]))patch[size]=bound(entry.patch[size],min,max,defaults[size]);
        for(const k of vfx[g]?.[style]||[])if(isHexColor(entry.patch[k]))patch[k]=entry.patch[k];
      }
      if(Object.keys(patch).length)list.push({name:entry.name.trim().slice(0,40),patch});
    }
    return list;
  }
  function commitStudio(patch){
    const old=state;
    state={...state,...patch};
    if(!save()){state=old;throw Error(L('Could not save settings. Try again.'));}
    // Dedicated Save buttons commit just the corresponding item, not unrelated settings edits.
    if(settingsSnapshot)Object.assign(settingsSnapshot.state,patch);
    if(Object.hasOwn(patch,'themePreset')){themeEffectsOffer=null;updateThemeEffectsOffer();}
    apply();
  }
  const creative=window.__KS_CREATE_STUDIO__?.({
    get:()=>state,esc,L,assetURLs,assetMeta,commit:commitStudio,clipURL,cues:Object.keys(soundBank),
    graphics:()=>{try{return JSON.parse(localStorage.getItem(graphicsKey)||'{}')||{};}catch{return {};}},
    async skinLibrary(source,change){
      const key='studio-skins:'+(window.__KS_WEBGL_COSMETICS__?.exactKey?.(source)||source);
      if(!change)return assetOp('readonly',key);
      const db=await openAssetDB();
      return new Promise((resolve,reject)=>{
        const tx=db.transaction('assets','readwrite'),store=tx.objectStore('assets'),request=store.get(key);
        let rows,reason;
        tx.oncomplete=()=>{db.close();resolve(rows);};
        tx.onabort=()=>{db.close();reject(reason||tx.error||Error(L('Local storage unavailable')));};
        request.onsuccess=()=>{
          rows=request.result||[];
          if(change.add){
            const name=change.add.name.toLowerCase();
            const error=rows.some(s=>s.name.toLowerCase()===name)?
              (state.language==='hu'?'Ez a név már foglalt.':'This name is already in use.'):
              rows.length>=32?(state.language==='hu'?'Fegyverenként 32 skint menthetsz.':'Save up to 32 skins per weapon.'):'';
            if(error){reason=Error(error);tx.abort();return;}
            rows.push(change.add);
          }else rows=rows.filter(s=>s.name!==change.remove);
          if(rows.length)store.put(rows,key);else store.delete(key);
        };
      });
    },
    modelAsset:(key,value)=>assetOp(value===undefined?'readonly':'readwrite','studio-model:'+key,value),
    chooseWeapon:source=>changeStudioTarget(source,false),
    hasPendingSkin:()=>[...wkDraft.values()].some(d=>d.commit==='gl-apply'),
    savedWeapon:(source,reset)=>{
      if(reset&&source===window.__KS_WORKSHOP__.studioTarget()){
        for(const [key,d] of wkDraft)if(d.commit==='gl-apply')wkDraft.delete(key);
      }
      workshopCurrent=workshopActivation();syncActivation(true);
    },
    saveSound:async(key,file)=>{
      if(file)await saveAsset(key,file);else await deleteAsset(key);
      setAssetURL(key,file);assetMeta[key]=file?.name||'';
      commitStudio({[key+'Enabled']:!!file,[key+'Cue']:''});
    }
  });
  delete window.__KS_CREATE_STUDIO__;
  $('ks-body').addEventListener('click',event=>{
    const button=event.target.closest('[data-creative-open]');
    if(!button||!creative)return;
    if(button.getAttribute('aria-pressed')==='true')return;
    creative.select(Number(button.dataset.creativeOpen));
    if(selectedTab==='Creative Studio'){
      creative.mount($('ks-creative'));$('ks-body').scrollTop=0;
    }else navigateSettingsTab('Creative Studio');
  });
  async function playMenuSound() {
    if (!clipURL('menuSound')) {
      resourceStatus = 'No menu sound uploaded. Choose an audio file first.';
      updateResourcesInUI();
      return false;
    }
    try {
      if (menuAudio) { menuAudio.pause(); menuAudio.currentTime=0; }
      const sound = new Audio(clipURL('menuSound'));
      sound.volume = bound(state.menuSoundVolume,0,100,28)/100;
      menuAudio = sound;
      await sound.play();
      resourceStatus = 'Menu sound playback started successfully.';
      updateResourcesInUI();
      return true;
    } catch(err) {
      resourceStatus = 'Sound blocked or unreadable: ' + String(err?.message || err);
      updateResourcesInUI();
      return false;
    }
  }
  function verifyAssets() {
    const names=assetKeys.filter(k=>assetURLs[k]).map(k=>assetMeta[k]||k);
    resourceStatus = names.length ? `${names.length} local assets ready: ${names.join(', ')}` : 'No local asset loaded. Add a file above.';
    updateResourcesInUI();
  }

  let settingsSnapshot=null,priorFocus=null;
  function restoreSettingsSnapshot(keepEffects=false) {
    if(!settingsSnapshot)return;
    const saved={};
    if(keepEffects){
      const fields=[...Object.values(effectFields).flat(),'uiScale','autoCheckUpdates','autoDownloadUpdates','autoInstallUpdates','updateChannel'];
      if(settingsSnapshot.themeSelected)fields.push('themePreset','themeSurface','themePattern','themeGlow','themeRadius',...Object.keys(colorSettings));
      for(const field of fields)saved[field]=state[field];
    }
    state={...defaults,...settingsSnapshot.state,...saved};
    browserPrefs={...settingsSnapshot.browser};
    save();
    applyGameTarget();
    window.__KS_GAME_EXTRAS__?.refresh?.();
    applySelectedResolution();
    notify('menu-resolution',{preset:state.menuResolution});
    if(browserPrefsLoaded)notify('browser-save',{browser:browserPrefs});
    settingsSnapshot=null;
    window.dispatchEvent(new Event('ks-language-changed'));
    // show(false) applies the restored state once, with menu limits cleared.
  }
  function cancelSettings(keepEffects) {
    try {
      flushEffectInput();
      if(keepEffects)restoreSettingsSnapshot(true);
      else restoreSettingsSnapshot();
    } catch(error) {
      notify('client-error',{message:'Settings restore: '+String(error?.message||error).slice(0,160)});
    } finally {
      show(false);
    }
  }
  function releaseSettingsPointer() {
    if(open && document.pointerLockElement)document.exitPointerLock?.();
  }
  // The game can finish an outstanding lock request after Settings opened.
  document.addEventListener('pointerlockchange',releaseSettingsPointer);
  $('ks-dimmer').addEventListener('cancel',e=>{e.preventDefault();cancelSettings(true);});
  function show(toggle) {
    const next=typeof toggle==='boolean'?toggle:!open;
    if(next && !open)settingsSnapshot={state:JSON.parse(JSON.stringify(state)),browser:{...browserPrefs},workshop:workshopCurrent,driver:driverPending};
    const opening=next&&!open,closing=!next&&open;
    if(opening){
      window.__KS_KIRKA_STATS__?.close?.();
      priorFocus=document.activeElement;styleMessage='';
    }
    if(!next){endGuide();runNumber++;flushEffectInput();}
    open=next;
    const dimmer=$('ks-dimmer');
    if(closing){
      playClip('closeSound');
      creative?.reset();
      stopPreviewWorker();clearTimeout(materialPreviewTimer);
      wkDraft.clear();weaponDrafts.clear();studioDetails.clear();clearSkinPreview();
      window.__KS_WORKSHOP__?.chooseTarget?.('');
      recording=null;
      closeCustomSelect();
      effectsApplyPending=false;themeEffectsOffer=null;updateThemeEffectsOffer();$('ks-reset-dialog').close();
      dimmer.close();
    }
    // A fixed div can look open yet be inert behind a native game dialog.
    // Let Chromium own the focus boundary and restore the underlying dialog.
    dimmer.classList.toggle('visible',open);
    if(open && !dimmer.open)dimmer.showModal();
    if(opening||closing)window.dispatchEvent(new CustomEvent('ks-settings-visible',{detail:next}));
    try {
      if(!open){creative?.unmount();window.__KS_WORKSHOP__?.stopPreview?.();window.__KS_WORKSHOP__?.syncWork?.(null);}
      releaseSettingsPointer();
      if(open) {
        try {renderTab();}
        catch(error) {
          const body=$('ks-body');
          if(body){
            body.innerHTML='<h2 class="ks-title">Settings temporarily unavailable</h2><p class="ks-sub">Choose another category or restart the client. Saved settings are unchanged.</p>';
            localizePanel(body);
          }
          notify('client-error',{message:'Settings render: '+String(error?.message||error).slice(0,160)});
        }
        if(!ultraLow() && state.menuSoundEnabled && clipURL('menuSound'))void playMenuSound();
        if(selectedTab==='Diagnostics'){notify('diagnostics-poll');notify('crash-status');}
      }
    } finally {
      try{
        apply();
        if(opening)$('ks-close')?.focus({preventScroll:true});
        if(closing){
          if(priorFocus?.isConnected && priorFocus!==host)priorFocus.focus({preventScroll:true});
          priorFocus=null;
        }
      }
      catch(error){
        $('ks-dimmer')?.classList.toggle('visible',open);
        notify('client-error',{message:'Settings apply: '+String(error?.message||error).slice(0,160)});
      }
    }
  }

  function setQualityBrowser(uncapFps,gpu=browserPrefs.gpu,adapter=browserPrefs.adapter){
    if(!browserPrefsLoaded){advancedQualityBrowser=uncapFps;return;}
    if(browserPrefs.uncapFps!==uncapFps||browserPrefs.gpu!==gpu||browserPrefs.adapter!==adapter){
      browserPrefs={...browserPrefs,uncapFps,gpu,adapter};
      browserPendingRestart=browserActive.uncapFps!==uncapFps;
      notify('browser-save',{browser:browserPrefs});
    }
  }
  // Build a draft shared by the first-run wizard and the regular preset
  // picker. Navigating the wizard must never write settings or send IPC.
  // Saving and restoring a custom profile must span both classic and VFX
  // palettes even if the user picks a different theme between those actions.
  const graphicsFields=new Set([...qualityKeys,...Object.keys(themeCombatSettings('Amber',amberPalette)),...Object.keys(vfxDefaults)]);
  function graphicsDraft(name){
    const prefs={...state};
    let uncap=browserPrefs.uncapFps;
    if(name!==state.qualityProfile){
      const effects=themeCombatSettings(state.themePreset,resolvedPalette());
      const fields=graphicsFields;
      if(name==='Custom'){
        for(const field of fields){
          const value=checkImportValue(field,state.customGraphics?.[field]);
          if(value!==undefined)prefs[field]=value;
        }
        if(typeof state.customGraphics?.uncapFps==='boolean')uncap=state.customGraphics.uncapFps;
      }else{
        if(state.qualityProfile==='Custom')prefs.customGraphics={
          ...Object.fromEntries([...fields].map(field=>[field,state[field]])),uncapFps:uncap
        };
        const ultra=name==='Ultra High';
        Object.assign(prefs,qualityPacing,ultra?graphicsProfiles.High.settings:null,
          graphicsProfiles[name].settings,ultra||name==='High'?effects:null);
        uncap=name==='Performance';
      }
      prefs.qualityProfile=name;
    }
    return {prefs,uncap};
  }
  function applyGraphicsProfile(name){
    if(!Object.hasOwn(graphicsProfiles,name)||state.qualityProfile===name)return;
    const draft=graphicsDraft(name);
    Object.assign(state,draft.prefs);
    setQualityBrowser(draft.uncap);
    save();applySelectedResolution();applyGameTarget();apply();renderTab();
  }
  const firstDialog=$('ks-first-graphics'),firstForm=$('ks-first-form');
  const firstLanguage=$('ks-first-language');
  let fpsAdviceTimer;
  function hideFPSAdvice(){
    clearTimeout(fpsAdviceTimer);
    $('ks-fps-advice')?.remove();
  }
  function showFPSAdvice(){
    hideFPSAdvice();
    const first=firstDialog.open, host=first?firstDialog:$('ks-dimmer');
    if(!host.open)return;
    const t=first?firstText:L;
    const box=document.createElement('aside');
    box.id='ks-fps-advice';
    box.setAttribute('role','dialog');
    box.setAttribute('aria-labelledby','ks-advice-title');
    box.innerHTML=`<div role="status"><strong id="ks-advice-title">${esc(t('Unlimited FPS'))}</strong><p>${esc(t('If your FPS fluctuates a lot, try a limit just below your usual frame rate. A small reduction is often enough.'))}</p></div><button type="button" aria-label="${esc(t('Close'))}">×</button>`;
    box.querySelector('button').onclick=hideFPSAdvice;
    host.appendChild(box);
    fpsAdviceTimer=setTimeout(hideFPSAdvice,14000);
  }
  for(const dialog of [firstDialog,$('ks-dimmer')]){
    dialog.addEventListener('close',()=>{if(dialog.contains($('ks-fps-advice')))hideFPSAdvice();});
    dialog.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&dialog.contains($('ks-fps-advice'))){
        e.stopImmediatePropagation();e.preventDefault();hideFPSAdvice();
      }
    },true);
  }
  const syncNativeLanguage=()=>notify('appearance-language',{language:state.language});
  window.addEventListener('ks-language-changed',syncNativeLanguage);
  syncNativeLanguage();
  const firstText=key=>translate(key,firstLanguage.value);
  const firstLabel=key=>esc(firstText(key));
  const firstToggles={
    customVisualsEnabled:'Custom visuals',limitSettingsFPS:'Reduce rendering in Settings',
    protectUnlockedMenus:'Protect menus with Unlimited active',limitLobbyFPS:'Limit lobby rendering',
    limitUnfocusedFPS:'Limit unfocused rendering'
  };
  const firstLimits={lobbyCap:'Lobby FPS limit',settingsCap:'Settings FPS limit',backgroundCap:'Background FPS limit'};
  let firstProfile='';
  function offerGraphicsProfile(){
    if(!canOfferProfile)return;
    if(!profileRequested){
      try { localStorage.setItem(offerKey,'pending'); } catch {return;}
      profileRequested=true;
    }
    if(firstDialog.open || open || !browserPrefsLoaded || document.pointerLockElement ||
      /^\/games(?:\/|$)/.test(location.pathname) || window.__KS_GAME_RUNTIME__?.scene==='match')return;
    firstLanguage.replaceChildren(...Object.entries(languageNames).map(([code,label])=>new Option(label,code)));
    firstLanguage.value=Object.hasOwn(languageNames,state.language)?state.language:'en';
    firstPresets();
    firstDialog.showModal();
  }
  function translateFirstHeader(){
    firstDialog.lang=firstLanguage.value;
    $('ks-first-language-row').firstElementChild.textContent=firstText('Display language');
    $('ks-first-skip').textContent=firstText('Skip');
  }
  function firstPresets(){
    translateFirstHeader();
    $('ks-first-options').hidden=$('ks-first-language-row').hidden=false;
    firstForm.hidden=true;
    $('ks-first-error').textContent='';
    const audience={
      Performance:'For older PCs and players who prioritize FPS',
      Balanced:'For everyday play on mid-range PCs',
      High:'For powerful GPUs and detailed visuals',
      'Ultra High':'For maximum image quality',
      Custom:'For players who prefer manual settings'
    };
    const details={
      Performance:'720p, uncapped match FPS, minimal effects and reduced menu rendering.',
      Custom:'Keep the current settings and adjust each option yourself.'
    };
    $('ks-first-title').textContent=firstText('Choose a graphics preset');
    $('ks-first-options').innerHTML=Object.entries(graphicsProfiles).map(([name,profile])=>
      `<button type="button" data-first-profile="${name}"><strong>${firstLabel(name)}</strong><b>${firstLabel(audience[name])}</b><span>${firstLabel(details[name]||profile.description)}</span></button>`).join('');
    firstDialog.scrollTop=0;
  }
  function firstOptions(name){
    if(!Object.hasOwn(graphicsProfiles,name))return;
    const {prefs,uncap}=graphicsDraft(name);
    const texture=window.__KS_NO_TEXTURE__;
    const check=(key,label,value)=>`<label>${firstLabel(label)}<input name="${key}" type="checkbox" ${value?'checked':''}></label>`;
    const toggle=key=>check(key,firstToggles[key],prefs[key]);
    const options=capOptions.map(({value,label})=>`<option value="${value}">${label}</option>`).join('');
    const cap=key=>`<label>${firstLabel(firstLimits[key])}<select name="${key}">${options}</select></label>`;
    translateFirstHeader();
    $('ks-first-options').hidden=true;
    $('ks-first-title').textContent=firstText('Finish setup')+' · '+firstText(name);
    firstForm.hidden=false;
    if(firstProfile!==name || firstForm.lang!==firstLanguage.value){
      // Keep manually chosen GPU settings when trying another preset.
      const fields=[...firstForm.elements].filter(field=>field.name);
      const draft=Object.fromEntries(fields.filter(field=>firstProfile===name||gpuControls.some(control=>control.key===field.name))
        .map(field=>[field.name,field.type==='checkbox'?field.checked:field.value]));
      firstProfile=name;
      firstForm.lang=firstLanguage.value;
      firstForm.innerHTML=`<section><h3>${firstLabel('Match')}</h3>
        ${toggle('customVisualsEnabled')}
        ${check('noTexture','No Texture',texture?.enabled())}
        <small id="ks-first-texture-note">${firstLabel('Enable custom visuals to change No Texture.')}</small>
        <label>${firstLabel('FPS Limiter')}<select name="fpsLimit">
          <option value="0">${firstLabel('Native / normal sync')}</option>
          <option value="monitor">${firstLabel('Monitor Refresh Rate')}</option>
          <option value="unlimited">${firstLabel('Unlimited FPS')}</option>
          ${options}<option value="custom">${firstLabel('Custom FPS')}</option>
        </select></label>
        <label>${firstLabel('Custom FPS')}<input name="customCap" type="number" min="1" max="2000" step="1" required value="${Number(prefs.fpsLimit)||144}"></label>
        <button id="ks-first-unlock" type="button">${firstLabel('Activate Unlimited FPS')} · ${firstLabel('Enable experimental unlock')}</button>
      </section>
      <section><h3>${firstLabel('Menus and background')}</h3>
        ${toggle('limitSettingsFPS')}${toggle('protectUnlockedMenus')}${toggle('limitLobbyFPS')}${toggle('limitUnfocusedFPS')}
        ${cap('lobbyCap')}${cap('settingsCap')}${cap('backgroundCap')}
      </section>
      <section class="ks-first-gpu">
        <h3>${firstLabel(gpuHeading)}</h3>
        ${gpuControls.filter(({key})=>!previewOS||key!=='adapter').map(({key,label,description,options})=>
          `<label><span>${firstLabel(label)}</span><select name="${key}" aria-describedby="ks-first-${key}-note">${options(firstText).map(({value,label,disabled})=>
            `<option value="${esc(value)}"${disabled?' disabled':''}>${esc(label)}</option>`).join('')}</select></label>
          <p class="ks-first-note" id="ks-first-${key}-note">${firstLabel(description)}</p>`).join('')}
      </section>
      <div class="ks-first-actions">
        <button type="button" id="ks-first-back">${firstLabel('Back')}</button>
        <button type="submit" class="ks-first-primary" id="ks-first-apply">${firstLabel('Apply')}</button>
      </div>`;
      for(const key of Object.keys(firstLimits))firstForm.elements[key].value=prefs[key];
      firstForm.elements.fpsLimit.value=prefs.fpsMode!=='fixed'?prefs.fpsMode:
        prefs.fpsLimit===0&&uncap?'unlimited':prefs.fpsLimit;
      for(const {key} of gpuControls)if(firstForm.elements[key])firstForm.elements[key].value=browserPrefs[key];
      for(const [key,value] of Object.entries(draft)){
        const field=firstForm.elements[key];
        if(!field)continue;
        if(field.type==='checkbox')field.checked=value;
        else field.value=value;
      }
      $('ks-first-unlock').onclick=()=>{
        firstForm.elements.fpsLimit.value='unlimited';showFPSAdvice();
        syncFirstOptions();
      };
      $('ks-first-back').onclick=()=>{
        firstPresets();
        $('ks-first-options').querySelector('[data-first-profile="'+name+'"]').focus({preventScroll:true});
      };
    }
    syncFirstOptions();
    firstForm.elements.customVisualsEnabled.focus({preventScroll:true});
    firstDialog.scrollTop=0;
  }
  function syncFirstOptions(){
    const fields=firstForm.elements;
    fields.customCap.disabled=fields.customCap.parentElement.hidden=fields.fpsLimit.value!=='custom';
    fields.noTexture.disabled=!fields.customVisualsEnabled.checked||!window.__KS_NO_TEXTURE__?.writable();
    $('ks-first-texture-note').hidden=fields.customVisualsEnabled.checked;
    $('ks-first-unlock').setAttribute('aria-pressed',String(fields.fpsLimit.value==='unlimited'));
  }
  function finishGraphicsOffer(){
    canOfferProfile=profileRequested=false;
    try{localStorage.setItem(offerKey,'done');}catch{}
    firstDialog.close();
  }
  function commitFirstSettings(event){
    event.preventDefault();
    if(firstForm.hidden||!firstProfile||!canOfferProfile)return;
    const fields=firstForm.elements, rate=fields.fpsLimit.value;
    const draft=graphicsDraft(firstProfile);
    const prefs={...draft.prefs,language:firstLanguage.value,
      fpsMode:['monitor','custom'].includes(rate)?rate:'fixed',
      fpsLimit:rate==='custom'?fields.customCap.valueAsNumber:Number(rate)||0};
    const unlock=rate==='unlimited';
    for(const key of Object.keys(firstToggles))prefs[key]=fields[key].checked;
    for(const key of Object.keys(firstLimits))prefs[key]=Number(fields[key].value);
    // Performance has hard menu ceilings. An explicit override must win.
    if(unlock!==draft.uncap||[...qualityKeys].some(k=>prefs[k]!==draft.prefs[k]))prefs.qualityProfile='Custom';
    const texture=window.__KS_NO_TEXTURE__,previous=state;
    let rollback;
    try{
      if(texture&&prefs.customVisualsEnabled&&fields.noTexture.checked!==texture.enabled()){
        rollback=texture.stage(fields.noTexture.checked);
        if(!rollback)throw Error('texture');
      }
      state=prefs;
      if(!save())throw Error('settings');
    }catch{
      state=previous;
      try{rollback?.();}catch{}
      $('ks-first-error').textContent=firstText('Could not save settings. Try again.');
      return;
    }
    setQualityBrowser(unlock,fields.gpu?.value||browserPrefs.gpu,fields.adapter?.value||browserPrefs.adapter);
    applySelectedResolution();applyGameTarget();apply();syncFixedMode();
    window.dispatchEvent(new Event('ks-language-changed'));
    if(!pendingActivation().size){finishGraphicsOffer();return;}
    canOfferProfile=profileRequested=false;
    try{localStorage.setItem(offerKey,'done');}catch{}
    hideFPSAdvice();
    firstForm.hidden=$('ks-first-skip').hidden=$('ks-first-language-row').hidden=true;
    $('ks-first-error').textContent='';
    $('ks-first-title').textContent=L('Settings saved');
    const prompt=$('ks-first-restart');
    prompt.hidden=false;
    prompt.innerHTML=`<p>${firstLabel('Restart to activate all settings.')}</p>
      <div class="ks-first-actions"><button type="button" id="ks-first-later">${firstLabel('Later')}</button>
        <button type="button" class="ks-first-primary" id="ks-first-now">${firstLabel('Restart KS Client now')}</button></div>`;
    $('ks-first-later').onclick=finishGraphicsOffer;
    $('ks-first-now').onclick=()=>{finishGraphicsOffer();notify('browser-restart');};
    $('ks-first-later').focus();
  }
  firstLanguage.addEventListener('change',()=>{
    if(firstForm.hidden)firstPresets();
    else firstOptions(firstProfile);
    firstLanguage.focus({preventScroll:true});
  });
  firstForm.addEventListener('change',event=>{
    syncFirstOptions();
    if(event.target.name==='fpsLimit')event.target.value==='unlimited'?showFPSAdvice():hideFPSAdvice();
  });
  firstForm.addEventListener('submit',commitFirstSettings);
  $('ks-first-options').addEventListener('click',event=>{
    const button=event.target.closest('[data-first-profile]');
    if(button)firstOptions(button.dataset.firstProfile);
  });
  $('ks-first-skip').addEventListener('click',finishGraphicsOffer);
  firstDialog.addEventListener('cancel',e=>{e.preventDefault();finishGraphicsOffer();});
  function markCustomGraphics(){
    if(state.qualityProfile==='Custom')return;
    state.qualityProfile='Custom';
    for(const button of $('ks-body').querySelectorAll('[data-action="quality-preset"]')){
      const active=button.dataset.preset==='Custom';
      button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));
    }
  }
  function setSetting(k, value) {
    if(k==='stretchMode'&&!['native','4:3','5:4','custom'].includes(value))return;
    if(k==='stretchCustom'){
      value=cleanStretch(value);
      if(!value)return;
    }
    if (!(k in defaults)) return;
    if (typeof defaults[k] === 'number') value = Number(value);
    if (k === 'customCSS') value = String(value).slice(0,CSS_LIMIT);
    if(k==='gameKeysScale')value=Math.max(70,Math.min(170,Math.round(Number(value)||100)));
    if(k==='gameKeysPosition' && !['bottom-left','bottom-right','top-left','top-right'].includes(value))return;
    if(k==='qualityProfile'){applyGraphicsProfile(value);return;}
    if(['settingsCap','lobbyCap','backgroundCap'].includes(k)&&!menuCaps.includes(value))return;
    if(k==='gpuPreference'&&!['default','high-performance','low-power'].includes(value))return;
    if(k==='textureFiltering'&&![0,2,4,8,16].includes(value))return;
    if(k==='mipmapLODBias'&&!mapBiasValues.includes(value))return;
    if(k==='msaaSamples'&&!sampleLevels.includes(value))return;
    if(k==='supersampling'&&!ssLevels.includes(value))return;
    if(k==='fsrMode'&&!fsrLevels.includes(value))return;
    if(k==='fsrMode'&&value)state.supersampling=100;
    if(k==='supersampling'&&value>100)state.fsrMode=0;
    if(k==='fsrSharpness'||k==='taaSharpness'||k==='casStrength'){
      if(state[k]!==value)markCustomGraphics();
      state[k]=Math.round(bound(value,0,100,defaults[k]));
      window.__KS_RENDER_OBSERVER__?.setFSRSharpness?.(state.fsrSharpness);
      window.__KS_RENDER_OBSERVER__?.setQuality?.(state.qualityProfile,state.smoothGameEdges,state.textureFiltering,state.taaSharpness,state.mipmapLODBias,state.casStrength,state.casEnabled);
      save();return;
    }
    if (k === 'smoothPreset') { applySmoothPreset(String(value));return; }
    if (k === 'eyePreset') { applyEyePreset(String(value));return; }
    if (['menuSelector','uiImageSelector','minimalSelectors'].includes(k)) value = String(value).slice(0,120);
    if (k === 'themePreset' && !Object.hasOwn(themeColors,value)) return;
    if(k==='themePreset' && value!=='Custom'){
      const palette=themePalettes[value];
      if(palette){
        const previous=themeFamilies.find(family=>family.names.includes(state.themePreset));
        const family=themeFamilies.find(family=>family.names.includes(value));
        const classicEffects=previous?.effects?{
          themeSurface:defaults.themeSurface,themePattern:defaults.themePattern,themeGlow:defaults.themeGlow,themeRadius:defaults.themeRadius
        }:null;
        const combat=themeCombatSettings(value,palette);
        themeEffectsOffer=Object.keys(combat).some(key=>state[key]!==combat[key])?{preset:value,combat}:null;
        if(settingsSnapshot)settingsSnapshot.themeSelected=true;
        Object.assign(state,family?.effects||classicEffects,{...extraColorDefaults,customAccent:palette.accent,
          customBackground:palette.bg,customPanel:palette.panel,customText:palette.text,customMuted:palette.muted});
      }
    }
    if(k==='themeSurface' && !['Solid','Frosted','Neon'].includes(value))return;
    if(k==='themePattern' && !['None','Grid','Dots','Stripes'].includes(value))return;
    if(k==='themeDensity' && !['Compact','Comfortable','Spacious'].includes(value))return;
    if(k==='themeGlow')value=Math.max(0,Math.min(100,Math.round(Number(value)||0)));
    if(k==='themeRadius')value=Math.max(6,Math.min(24,Math.round(Number(value)||12)));
    if (k === 'fontFamily' && !fonts.includes(value)) return;
    if (Object.hasOwn(colorSettings,k) &&
        !isHexColor(value)) return;
    // Once any swatch is edited, show Custom rather than falsely implying
    // the exact named palette is still active.
    if (Object.hasOwn(colorSettings,k) && state.themePreset!=='Custom') {
      const current=resolvedPalette();
      for(const [key,[role]] of Object.entries(colorSettings))state[key]=current[role];
      state.themePreset='Custom';
    }
    if(k==='fpsLimit') { value=Number(value); if ((!Number.isInteger(value)||value<0||value>2000))return; }
    if(k==='uiScale') {
      value=Math.round(bound(value,60,160,100));
      state.uiScale=value;save();
      $('ks-panel').style.setProperty('--ks-requested-ui-scale', String(value/100));
      return; // No full redraw on the resize slider.
    }
    if(k==='eyeSoftness')value=Math.max(0,Math.min(6,Math.round(Number(value)||0)));
    if(k==='breakReminderMinutes' && ![0,20,30,45,60].includes(Number(value)))return;
    if(k.startsWith('eye') && !['eyeEnabled','eyePreset'].includes(k)) {
      state.eyePreset='Custom';
      const selector=$('ks-body').querySelector('select[data-setting="eyePreset"]');
      if(selector) {selector.value='Custom';const choice=selector.options[selector.selectedIndex];const label=selector.parentNode.querySelector('.ks-select-value');if(choice&&label)label.textContent=choice.textContent;}
    }
    if(k==='lookInputMode'&&!['game','raw','standard'].includes(value))return;
    if(k==='fpsLimit'){
      if(state.fpsMode!=='fixed')markCustomGraphics();
      state.smoothPreset='Native';
      state.fpsMode='fixed';
    }
    if(k==='language' && !Object.hasOwn(languageNames,value))return;
    if(state[k]!==value&&qualityKeys.has(k))markCustomGraphics();
    state[k] = value;
    if(effectFields['Player colors'].includes(k)){save();updatePlayerPreview();return;}
    if(effectFields['Bullet Holes'].includes(k)||effectFields.Bullet.includes(k)||effectFields['Bullet Trail'].includes(k)||effectFields['Damage numbers'].includes(k)){
      save();
      const status=$('ks-body').querySelector('.ks-note[role="status"]');
      if(status && nativeEffects[selectedTab]){
        const next=nativeEffectStatus(selectedTab);
        if(next!==status.outerHTML)status.outerHTML=next;
      }
      if(['Bullet','Bullet Trail','Bullet Holes'].includes(selectedTab))updateMaterialPreview();
      if(selectedTab==='Damage numbers')updateDamagePreview();
      return;
    }
    if(effectFields['Damage Indicator'].includes(k)){
      save();configureIndicator();updateIndicatorPreview();return;
    }
    if(effectFields['Kill Animation'].includes(k)){save();updateKillPreview(k==='killDuration');return;}
    if(effectFields.Hitmarker.includes(k)){
      save(); configureMarker(); updateMarkerPreview(); return;
    }
    if(k==='fpsLimit')window.__KS_FRAME_PACER__?.setLimit(value);
    save();
    if(k==='gameListFilters')window.__KS_INTEGRATION__?.refresh?.();
    if(k==='language')window.dispatchEvent(new Event('ks-language-changed'));
    if(k.startsWith('game'))window.__KS_GAME_EXTRAS__?.refresh?.();
    apply();
    const preview = $('ks-preview-svg');
    if (preview) drawCrosshair(preview);
    if (k === 'previewBackground') updatePreviewBackground();
    if (k === 'gameResolution'||k==='stretchMode'||k==='stretchCustom'||k==='supersampling'||k==='fsrMode') applySelectedResolution();
    if (k === 'menuResolution') notify('menu-resolution', { preset: state.menuResolution });
    if (k === 'showGraph') paintGraphs();
    if (k==='collectMatchTiming'&&!value)lastMatchIntervals=[];
    if (k === 'breakReminderMinutes')visiblePlayMinutes=0;
    if (['fpsSource','themePreset','fontFamily','language','centerDot','centerDotOutline','outlineEnabled','shadowEnabled','shape','fpsLimit'].includes(k)) renderTab();
    if(k==='themePreset'||Object.hasOwn(colorSettings,k))updateThemeEffectsOffer();
    if(['stretchMode','customVisualsEnabled','textureFiltering','smoothGameEdges','temporalAA','casEnabled','msaaSamples','supersampling','fsrMode','gameResolution','mipmapLODBias'].includes(k))renderTab();
  }


  const backupFormat = 'ksclient-settings';
  const workshopKey='ksclient.workshop.v1';
  const graphicsKey='ksclient.webgl.v114';
  const advancedKey='ksclient.advanced.v114';
  const workshopLoaded=workshopActivation();
  let workshopCurrent=workshopLoaded;
  const assetTypes={
    menuBackground:['image/png','image/jpeg','image/webp'],uiImage:['image/png','image/jpeg','image/webp'],
    ...Object.fromEntries(soundKeys.map(k=>[k,['audio/mpeg','audio/wav','audio/ogg','audio/mp4']])),localFont:['font/woff','font/woff2']
  };
  const assetLimit=k=>k.endsWith('Sound')?3000000:k==='localFont'?1500000:5000000;
  async function exportProfile(){
    const workshop=window.__KS_WORKSHOP__;
    if(!workshop)throw Error('Open the Workshop on Kirka before exporting.');
    const media={};
    for(const key of assetKeys){
      const file=await assetOp('readonly',key);
      if(!file){media[key]=null;continue;}
      const data=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result.split(',')[1]);
        reader.onerror=()=>reject(reader.error);
        reader.readAsDataURL(file);
      });
      const type=key==='localFont'?(/\.woff2$/i.test(file.name)?'font/woff2':'font/woff'):file.type;
      media[key]={type,name:file.name||key,data};
    }
    const payload={format:'ksclient-profile',schemaVersion:1,
      settings:Object.fromEntries(Object.keys(defaults).map(k=>[k,state[k]])),
      workshop:workshop.getConfig(),graphics:JSON.parse(localStorage.getItem(graphicsKey)||'{}'),
      advanced:{freezeGuard:JSON.parse(localStorage.getItem(advancedKey)||'{}')?.freezeGuard===true},media};
    const url=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download='KS-Client-'+CLIENT_VERSION+'-profile.json';
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  async function importProfile(file){
    if(!file || file.size>70000000)throw Error('Profile exceeds the 70 MB limit.');
    const doc=JSON.parse(await file.text());
    const object=x=>x && typeof x==='object' && !Array.isArray(x);
    if(doc?.format!=='ksclient-profile'||doc.schemaVersion!==1||
       ![doc.settings,doc.workshop,doc.media,doc.graphics,doc.advanced].every(object))throw Error('Invalid profile.');
    const wk=window.__KS_WORKSHOP__;
    if(!wk)throw Error('Open the Workshop on Kirka before importing.');
    const restored={...state,...soundDefaults};
    for(const key of Object.keys(defaults)){
      const value=checkImportValue(key,doc.settings[key]);
      if(value!==undefined)restored[key]=value;
    }
    restored.customCSSEnabled=false;
    projectiles?.migrateBullet(restored,{
      shotStyle:checkImportValue('shotStyle',doc.settings.shotStyle),
      trailStyle:checkImportValue('trailStyle',doc.settings.trailStyle)
    });
    const media={};
    for(const key of assetKeys){
      if(doc.media[key]===null||(soundKeys.includes(key)&&doc.media[key]===undefined)){media[key]=null;continue;}
      const item=doc.media[key];
      if(!object(item)||!assetTypes[key].includes(item.type)||typeof item.data!=='string'||
         !item.data.length || item.data.length>4*Math.ceil(assetLimit(key)/3))throw Error('Invalid media: '+key);
      const raw=atob(item.data);
      if(!raw.length||raw.length>assetLimit(key))throw Error('Invalid media size: '+key);
      media[key]=new File([Uint8Array.from(raw,c=>c.charCodeAt(0))],String(item.name||key).slice(0,180),{type:item.type});
    }
    const animation=v=>({motion:['pulse','cycle','sweep'].includes(v.motion)?v.motion:'off',speed:bound(v.speed,25,200,100)});
    const g=doc.graphics,graphics={enabled:false,...animation(doc.graphics)};
    for(const key of ['assetURL','skinURL','matrixSignature'])graphics[key]=String(g[key]||'').slice(0,500);
    for(const key of ['hue','saturation','brightness','scale','offsetX','offsetY','offsetZ']){
      if(Number.isFinite(g[key]))graphics[key]=g[key];
    }
    const skinValue=v=>typeof v==='string' && ((v.length<=480000&&/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(v))||(/^https:\/\//.test(v)&&v.length<500))?v:'';
    graphics.skinURL=skinValue(g.skinURL);graphics.inkURL=skinValue(g.inkURL);graphics.rgbURL=skinValue(g.rgbURL);graphics.paintOnly=g.paintOnly===true;
    graphics.original=g.original===true;
    graphics.lastTarget=String(g.lastTarget||'').slice(0,450);
    graphics.slots=Array.isArray(g.slots)?g.slots.slice(0,32).filter(x=>x&&typeof x.assetURL==='string'&&(skinValue(x.skinURL)||x.original===true)).map(x=>({
      ...animation(x),original:x.original===true,icon:String(x.icon||'').slice(0,450),
      name:String(x.name||'').slice(0,48),assetURL:x.assetURL.slice(0,450),skinURL:skinValue(x.skinURL),inkURL:skinValue(x.inkURL),rgbURL:skinValue(x.rgbURL),paintOnly:x.paintOnly===true,
      hue:Number(x.hue)||0,saturation:Number(x.saturation)||100,brightness:Number(x.brightness)||100})):[];
    graphics.discover=false;
    graphics.weaponPoses=(Array.isArray(g.weaponPoses)?g.weaponPoses:[]).slice(0,32)
      .filter(p=>p&&typeof p.name==='string'&&p.name.trim()&&(p.auto===true&&/^https:\/\/(?:www\.)?kirka\.io\/assets\/(?:img|media|textures|skins|ui)\/[^?#]+$/i.test(p.source)||typeof p.signature==='string'&&/^[-\d., ]{1,90}$/.test(p.signature)))
      .map(p=>({...wk.normalizeWorkshop({poses:[p]}).poses[0],signature:p.auto?'':p.signature,auto:p.auto===true,source:String(p.source||'').slice(0,450),icon:String(p.icon||'').slice(0,450)}));
    const workshop=wk.normalizeWorkshop(doc.workshop);
    workshop.swapEnabled=wk.getConfig().swapEnabled;
    if(!confirm(L('Replace KS settings, Workshop entries and local media with this profile? Imported scripts require manual launch.')))return;
    const changes=[[KEY,restored],[workshopKey,workshop],[graphicsKey,graphics],[advancedKey,{freezeGuard:doc.advanced.freezeGuard===true}]];
    const previous=changes.map(([key])=>[key,localStorage.getItem(key)]);
    const db=await openAssetDB();
    try{
      await new Promise((resolve,reject)=>{
        const tx=db.transaction('assets','readwrite');
        tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('Profile restore aborted'));
        try{
          const store=tx.objectStore('assets');
          for(const key of assetKeys){if(media[key])store.put(media[key],key);else store.delete(key);}
          for(const [key,value] of changes)localStorage.setItem(key,JSON.stringify(value));
        }catch(error){tx.abort();reject(error);}
      });
    }catch(error){
      for(const [key,old] of previous){if(old===null)localStorage.removeItem(key);else localStorage.setItem(key,old);}
      throw error;
    }finally{db.close();}
    normalizeGraphicsProfile(restored);
    creative?.reset();state=restored;wk.reloadProfile();workshopCurrent=workshopActivation();
    for(const key of assetKeys){setAssetURL(key,media[key]);assetMeta[key]=media[key]?.name||'';}
    window.dispatchEvent(new Event('ks-webgl-settings'));
    applyGameTarget();
    applySelectedResolution();notify('menu-resolution',{preset:state.menuResolution});
    syncUpdatePreferences();apply();sharingStatus='Profile restored. Review imported CSS and 3D settings before enabling them.';renderTab();
  }
  function exportSettings() {
    // Export only supported settings; local assets live in IndexedDB.
    const safe = Object.fromEntries(Object.keys(defaults)
      .map(k=>[k,state[k]]));
    const doc = {format:backupFormat,schemaVersion:1,client:'KS Client '+CLIENT_LABEL,exportedAt:new Date().toISOString(),settings:safe};
    const blob = new Blob([JSON.stringify(doc,null,2)],{type:'application/json'});
    const objectURL = URL.createObjectURL(blob);
    const link=document.createElement('a');link.href=objectURL;link.download='KS-Client-'+CLIENT_VERSION+'-settings.json';
    document.body.appendChild(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(objectURL),30000);
    sharingStatus='Settings JSON exported. No account token or local image/audio/font was included.';
    const status=$('ks-sharing-status');if(status)status.textContent=L(sharingStatus);
  }
  function checkImportValue(key, value) {
    const def=defaults[key];
    if(key==='customGraphics'){
      if(!value||typeof value!=='object'||Array.isArray(value))return undefined;
      const fields=[...graphicsFields];
      const safe=Object.fromEntries(fields.map(field=>[field,checkImportValue(field,value[field])]).filter(([,v])=>v!==undefined));
      if(typeof value.uncapFps==='boolean')safe.uncapFps=value.uncapFps;
      return safe;
    }
    if(key==='shortcuts')return value===undefined?undefined:cleanKeys(value);
    if(key==='effectKits')return value===undefined?undefined:cleanKits(value);
    if(key.endsWith('SoundCue'))return value===''||Object.hasOwn(soundBank,value)?value:undefined;
    if(key.endsWith('SoundVolume'))return Number.isFinite(value)?bound(value,0,100,def):undefined;
    if(key==='communityThemes')return Array.isArray(value)?value.slice(0,24).map(parseTheme).filter(Boolean):undefined;
    if(key==='customCrosshairPresets') {
      if(!Array.isArray(value)||value.length>12)return undefined;
      return value.filter(p=>p&&typeof p.name==='string'&&p.name.length<=30&&p.settings&&typeof p.settings==='object')
        .map(p=>({name:p.name,settings:Object.fromEntries(crosshairFields.filter(k=>checkImportValue(k,p.settings[k])!==undefined).map(k=>[k,p.settings[k]]))}));
    }
    if(typeof value!==typeof def)return undefined;
    if(Object.hasOwn(vfxDefaults,key)&&!isHexColor(value))return undefined;
    if(typeof def==='number' && (!Number.isFinite(value)||Math.abs(value)>20000))return undefined;
    if(typeof def==='string' && value.length>(key==='customCSS'?CSS_LIMIT:12000))return undefined;
    if(Object.hasOwn(colorSettings,key) && !isHexColor(value) && !(value===''&&Object.hasOwn(extraColors,key)))return undefined;
    if(['color','centerDotColor','centerDotOutlineColor','outlineColor','shadowColor'].includes(key) && !isHexColor(value))return undefined;
    if(key==='fontFamily'&&!fonts.includes(value))return undefined;
    if(key==='language' && !Object.hasOwn(languageNames,value))return undefined;
    if(key==='uiScale')return Math.round(bound(value,60,160,100));
    if(key==='fpsLimit' && (!Number.isInteger(value)||value<0||value>2000))return undefined;
    if(key==='stretchMode'&&!['native','4:3','5:4','custom'].includes(value))return undefined;
    if(key==='stretchCustom')return cleanStretch(value)||undefined;
    if(key==='gameResolution' && !['native','adaptive','720','1080','1440','2160'].includes(value))return undefined;
    if(key==='mipmapLODBias'&&!mapBiasValues.includes(value))return undefined;
    if(key==='msaaSamples'&&!sampleLevels.includes(value))return undefined;
    if(key==='supersampling'&&!ssLevels.includes(value))return undefined;
    if(key==='fsrMode'&&!fsrLevels.includes(value))return undefined;
    if((key==='fsrSharpness'||key==='taaSharpness'||key==='casStrength') && (!Number.isInteger(value)||value<0||value>100))return undefined;
    if(key==='menuResolution' && !['native','720','1080','1440','2160'].includes(value))return undefined;
    if(key==='themePreset' && !Object.hasOwn(themeColors,value))return undefined;
    if(key==='lookInputMode'&&value==='raw4k')return 'raw';
    if(key==='lookInputMode'&&!['game','raw','standard'].includes(value))return undefined;
    if(key==='qualityProfile'&&!Object.hasOwn(graphicsProfiles,value))return 'Custom';
    if(key==='textureFiltering'&&![0,2,4,8,16].includes(value))return undefined;
    if(key==='fpsMode'&&!['fixed','custom','monitor'].includes(value))return undefined;
    if(key==='gpuPreference'&&!['default','low-power','high-performance'].includes(value))return undefined;
    if(['lobbyCap','settingsCap','backgroundCap'].includes(key)&&!menuCaps.includes(value))return undefined;
    if(key==='shape' && !crosshairShapes.includes(value))return undefined;
    if(key==='centerDotShape' && !Object.hasOwn(centerShapes,value))return undefined;
    return value;
  }
  async function importSettings(file) {
    if(!file||file.size>2200000||file.size===0)throw Error(L('Please choose a JSON backup smaller than 2.2 MB.'));
    const data=JSON.parse(await file.text());
    if(!data||data.format!==backupFormat||data.schemaVersion!==1||!data.settings||typeof data.settings!=='object'||Array.isArray(data.settings))throw Error(L('Unsupported KS Client settings format.'));
    if(!confirm(L('Import this settings backup? Personal CSS will remain disabled for safety. Local assets will not be changed.')))return;
    splitResolution(data.settings);
    splitResolution(data.settings.customGraphics);
    const safe={};
    for(const key of Object.keys(defaults)){
      if(!Object.prototype.hasOwnProperty.call(data.settings,key))continue;
      const checked=checkImportValue(key,data.settings[key]);
      if(checked!==undefined)safe[key]=checked;
    }
    projectiles?.migrateBullet(safe);
    creative?.reset();state={...state,...safe,customCSSEnabled:false};
    normalizeGraphicsProfile(state);
    save(); apply();
    applyGameTarget();
    applySelectedResolution();
    notify('menu-resolution',{preset:state.menuResolution});
    sharingStatus=`Imported ${Object.keys(safe).length} settings. Review Custom CSS before enabling it.`;
    renderTab();
  }

  function navigateSettingsTab(name) {
    if (!tabs.includes(name))return;
    if(selectedTab===name && !$('ks-menu-search')?.value){$('ks-body').scrollTop=0;return;}
    if(open&&name!==selectedTab)playClip('tabSound');
    selectedTab=name;renderTab();$('ks-body').scrollTop=0;
    if(selectedTab==='Diagnostics'){notify('diagnostics-poll');notify('crash-status');}
  }
  $('ks-nav').addEventListener('click',e=>{
    const result=e.target.closest('[data-tab]');
    if(result){navigateSettingsTab(result.dataset.tab);return;}
    const b=e.target.closest('[data-group]');
    if(b){const g=groups.find(g=>g.key===b.dataset.group);if(g)navigateSettingsTab(g.items[0]);}
  });
  $('ks-nav').addEventListener('input',e=>{
    if(e.target.id==='ks-menu-search')updateSettingsSearch(e.target.value);
  });
  $('ks-nav').addEventListener('keydown',e=>{
    if(e.target.id!=='ks-menu-search')return;
    if(e.key==='Enter'){
      const first=$('ks-search-results')?.querySelector('button');
      if(first){e.preventDefault();first.click();}
    } else if(e.key==='Escape' && e.target.value){
      e.preventDefault();e.stopPropagation();e.target.value='';updateSettingsSearch('');
    }
  });
  $('ks-body').addEventListener('click',event=>{
    const jump=event.target.closest('[data-quick-jump]');
    if(jump){if(selectedTab!=='Quick Settings')navigateSettingsTab('Quick Settings');$('ks-quick-'+jump.dataset.quickJump)?.scrollIntoView({block:'start'});return;}
    const reticle=event.target.closest('[data-reticle-field]');
    if(reticle){
      const {reticleField:key,reticleValue:value}=reticle.dataset;
      const shapes=key==='shape'?crosshairLabels:key==='centerDotShape'?centerShapes:null;
      if(shapes && Object.hasOwn(shapes,value)){
        setSetting(key,value);
        const tiles=$('ks-body').querySelectorAll(`[data-reticle-field="${key}"]`);
        for(const button of tiles){
          const selected=button.dataset.reticleValue===value;
          button.setAttribute('aria-pressed',String(selected));
          if(selected)button.focus({preventScroll:true});
        }
      }
      return;
    }
    const tile=event.target.closest('[data-effect-choice]');
    if(tile){
      const {effectKey:key,effectChoice:choice}=tile.dataset;
      const group=key.slice(0,-5);
      const valid=key===effectFields[selectedTab]?.[0]&&key.endsWith('Style')&&(
        isVfx(group,choice)||(key==='indicatorStyle'&&indicatorStyles.includes(choice))||
        (key==='damageStyle'&&digitStyles.includes(choice))||(key==='shotStyle'&&shotLookNames.includes(choice))||
        (key==='trailStyle'&&trailLookNames.includes(choice))||(key==='holeStyle'&&holeLookNames.includes(choice))||
        (key==='killStyle'&&Object.hasOwn(killSymbols,choice)));
      if(!valid)return;
      if(isVfx(group,choice)&&isVfx(group,state[key])){
        // Same layout. Rebind the palette inputs without rebuilding the gallery.
        const inputs=vfxKeys(group,state[key]).map(k=>$('ks-body').querySelector('[data-setting="'+k+'"]'));
        if(inputs.every(Boolean)){
          const keys=vfxKeys(group,choice);
          inputs.forEach((field,i)=>{field.dataset.setting=keys[i];field.value=state[keys[i]];});
          tile.parentElement.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
          tile.setAttribute('aria-pressed','true');
          $('ks-body').querySelector('.ks-effect-name').textContent=L(choice);
          setSetting(key,choice);
          if(group==='marker')updateMarkerPreview(true);
          if(group==='kill')updateKillPreview(true);
          return;
        }
      }
      state[key]=choice;save();renderTab();
      if(group==='indicator'){configureIndicator();updateIndicatorPreview(true);}
      if(group==='marker'){configureMarker();updateMarkerPreview(true);}
      if(group==='kill')updateKillPreview(true);
    }
    const bearing=event.target.closest('[data-bearing]');
    if(bearing){previewBearing=Number(bearing.dataset.bearing);updateIndicatorPreview(true);}
    const button=event.target.closest('[data-marker-choice]');
    if(button && markerStyles.includes(button.dataset.markerChoice)){
      setSetting('markerStyle',button.dataset.markerChoice);renderTab();updateMarkerPreview(true);
    }
    if(event.target.closest('[data-action="marker-test"]'))updateMarkerPreview(true);
    if(event.target.closest('[data-action="replay-trail"]'))updateMaterialPreview(true);
  });
  $('ks-body').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b)navigateSettingsTab(b.dataset.tab);});
  shadow.addEventListener('pointerdown',e=>{if(activePopup&&!e.composedPath().includes(activePopup)&&!e.composedPath().includes(activeSelect))closeCustomSelect();},true);
  shadow.addEventListener('keydown',e=>{
    if(!activePopup)return;
    const opts=Array.from(activePopup.querySelectorAll('button:not(:disabled)'));
    if(e.key==='Escape'){e.stopPropagation();e.preventDefault();closeCustomSelect();return;}
    const idx=opts.indexOf(shadow.activeElement);
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();opts[(idx+(e.key==='ArrowDown'?1:-1)+opts.length)%opts.length]?.focus();}
    else if(e.key==='Home'){e.preventDefault();opts[0]?.focus();}
    else if(e.key==='End'){e.preventDefault();opts[opts.length-1]?.focus();}
  },true);
  $('ks-body').addEventListener('scroll',()=>{if(activePopup)closeCustomSelect();},{passive:true});
  function requestBrowserRestart(){
    if(open&&pendingActivation().size){
      effectsApplyPending=true;
      updateThemeEffectsOffer();
    }else if(confirm(L('Restart and apply changes?')))notify('browser-restart');
  }
  function finishEffectsApply(restart){
    if(!save()){
      $('ks-theme-restart-error').textContent=L('Could not save settings. Try again.');
      $('ks-theme-restart-error').hidden=false;
      return;
    }
    settingsSnapshot=null;
    show(false);
    if(restart)notify('browser-restart');
  }
  $('ks-theme-restart-now').addEventListener('click',()=>{
    if(effectsApplyPending){finishEffectsApply(true);return;}
    const offer=themeEffectsOffer;
    if(!offer||offer.preset!==state.themePreset)return;
    const previous=Object.fromEntries(Object.keys(offer.combat).map(key=>[key,state[key]]));
    Object.assign(state,offer.combat);
    if(!save()){
      Object.assign(state,previous);
      $('ks-theme-restart-error').textContent=L('Could not save settings. Try again.');
      $('ks-theme-restart-error').hidden=false;
      return;
    }
    settingsSnapshot=null;
    themeEffectsOffer=null;updateThemeEffectsOffer();
    notify('browser-restart');
  });
  function dismissEffectsRestart(){
    if(effectsApplyPending){finishEffectsApply(false);return;}
    themeEffectsOffer=null;updateThemeEffectsOffer();
    ($('ks-body').querySelector('[data-palette][aria-pressed="true"]')||$('ks-close')).focus({preventScroll:true});
  }
  $('ks-theme-restart-later').addEventListener('click',dismissEffectsRestart);
  $('ks-theme-restart').addEventListener('cancel',e=>{e.preventDefault();dismissEffectsRestart();});
  $('ks-close').addEventListener('click', () => cancelSettings(true));
  $('ks-cancel').addEventListener('click', () => cancelSettings(false));
  $('ks-apply').addEventListener('click', async () => {
    const aspectInput=shadow.querySelector('[data-setting="stretchCustom"]');
    if(aspectInput&&!aspectInput.reportValidity())return;
    if(wkDraft.size||weaponDrafts.size){
      $('ks-apply').disabled=true;
      try{await commitWorkshop();}catch(error){workshopError(error);return;}
      finally{$('ks-apply').disabled=false;}
    }
    if(newlyPending()){
      effectsApplyPending=true;
      updateThemeEffectsOffer();
      return;
    }
    settingsSnapshot=null;save();show(false);
  });
  $('ks-sidebar-bottom').addEventListener('click',e=>{
    if(e.target.closest('#ks-bug-report'))openCommunity();
    if(e.target.closest('#ks-reset-main')){updateShellLanguage();$('ks-reset-dialog').showModal();}
  });
  $('ks-reset-cancel').addEventListener('click',()=>$('ks-reset-dialog').close());
  $('ks-reset-confirm').addEventListener('click',()=>{
    const workshop=window.__KS_WORKSHOP__;
    const texture=window.__KS_NO_TEXTURE__;
    const next={...defaults,customCrosshairPresets:state.customCrosshairPresets,communityThemes:state.communityThemes,effectKits:state.effectKits};
    const changes=[[KEY,next]];
    const previous=[];
    try{
      if(workshop){
        let slots=[];
        try{
          const graphics=JSON.parse(localStorage.getItem(graphicsKey)||'{}');
          if(Array.isArray(graphics?.slots))slots=graphics.slots;
        }catch{}
        changes.push([workshopKey,workshop.defaultSettings()],
          [graphicsKey,{slots}],[advancedKey,{freezeGuard:false}]);
      }
      for(const [key,value] of changes){
        previous.push([key,localStorage.getItem(key)]);
        localStorage.setItem(key,JSON.stringify(value));
      }
      if(texture?.enabled()&&!texture.reset())throw Error('Could not restore the original map texture.');
    }catch(error){
      for(const [key,value] of previous){
        try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);}catch{}
      }
      $('ks-reset-dialog-description').textContent=L('Could not save settings. Try again.');
      notify('client-error',{message:String(error.message||error).slice(0,160)});
      return;
    }
    creative?.reset();state=next;
    settingsSnapshot=null;
    themeEffectsOffer=null;
    updateThemeEffectsOffer();
    visiblePlayMinutes=0;
    lastMatchIntervals=[];
    workshop?.reloadProfile();workshopCurrent=workshopActivation();
    window.dispatchEvent(new Event('ks-webgl-settings'));
    save();
    notify('browser-reset',{section:'all'});
    notify('resource-save',{enabled:false});
    if(!discordActivity.enabled)notify('discord-activity-save',{enabled:true});
    applySelectedResolution();
    notify('menu-resolution',{preset:state.menuResolution});
    applyGameTarget();
    window.__KS_INTEGRATION__?.refresh?.();
    window.__KS_GAME_EXTRAS__?.refresh?.();
    window.dispatchEvent(new Event('ks-language-changed'));
    $('ks-reset-dialog').close();
    renderTab();apply();
    $('ks-reset-main').focus({preventScroll:true});
  });
  let communityNoticeTimer=null;
  function showCommunityNotice(message,duration=4500) {
    const notice=$('ks-community-status');
    if(!notice)return;
    if(communityNoticeTimer)clearTimeout(communityNoticeTimer);
    notice.textContent=L(String(message||'').slice(0,260));
    notice.hidden=false;
    // CEF's fixed native-navigation fallback sends no reply: always dismiss.
    communityNoticeTimer=setTimeout(()=>{notice.hidden=true;communityNoticeTimer=null;},duration);
  }
  function openCommunity() {
    showCommunityNotice(state.language==='hu'?'Discord meghívó megnyitása…':'Opening KS Discord in your default browser…',2400);
    if(!openTrustedExternal('discord'))window.__KS_CLIENT__?.setCommunityStatus?.('Native client bridge unavailable. Copy https://discord.gg/cxP386yGjk into your browser.');
  }
  $('ks-discord-menu').addEventListener('click',openCommunity);
  $('ks-discord-quick').addEventListener('click',openCommunity);
  $('ks-gear').addEventListener('click', () => show(true));
  $('ks-dimmer').addEventListener('click', e => { if (e.target === $('ks-dimmer')) show(false); });

  $('ks-body').addEventListener('change',e=>{
    if(!e.target.matches('input[data-map-no-texture]'))return;
    const setting=window.__KS_NO_TEXTURE__;
    try{
      if(visualsEnabled()&&setting?.change(e.target.checked))return;
    }catch{}
    e.target.checked=!!setting?.enabled();
    e.target.disabled=!setting?.writable();
    const status=$('ks-body').querySelector('[data-map-texture-status]');
    status.textContent=L(e.target.disabled?'Change No Texture from the lobby.':'Could not save settings. Try again.');
  });

  $('ks-body').addEventListener('change', async e => {
    const input = e.target.closest('input[data-asset]');
    if (!input || !input.files?.length) return;
    const file = input.files[0];
    const kind = input.dataset.asset;
    const types = {
      menuBackground: ['image/png','image/jpeg','image/webp'],
      uiImage: ['image/png','image/jpeg','image/webp'],
      menuSound: ['audio/mpeg','audio/wav','audio/ogg','audio/mp4'],
      localFont: ['font/woff','font/woff2','application/font-woff','application/octet-stream','']
    };
    const maxSize = kind === 'menuSound' ? 3_000_000 : kind === 'localFont' ? 1_500_000 : 5_000_000;
    const valid = kind === 'localFont' ? /\.woff2?$/i.test(file.name) : types[kind]?.includes(file.type);
    if (!valid || file.size > maxSize || file.size === 0) {
      resourceStatus = `Unsupported file or too large. Limit: ${(maxSize / 1000000).toFixed(1)} MB.`;
      updateResourcesInUI(); return;
    }
    try {
      await saveAsset(kind, file);
      setAssetURL(kind, file);
      if(kind==='menuSound')state.menuSoundCue='';
      assetMeta[kind] = file.name;
      resourceStatus = `${file.name} saved locally.`;
      apply();renderTab();
    } catch(error) { resourceStatus = 'Unable to store the file: ' + String(error);updateResourcesInUI(); }
  });
  $('ks-body').addEventListener('change', async e=>{
    const fileInput=e.target;
    if(!['ks-import-file','ks-profile-file'].includes(fileInput.id))return;
    const selected=fileInput.files?.[0];
    try { if(!selected)return;if(fileInput.id==='ks-profile-file')await importProfile(selected);else await importSettings(selected); }
    catch(error) {sharingStatus='Import failed: '+String(error.message||error);const n=$('ks-sharing-status');if(n)n.textContent=L(sharingStatus);}
    // The import can re-render the panel; never dereference a detached event target.
    if(fileInput.isConnected) fileInput.value='';
  });
  $('ks-body').addEventListener('click',e=>{
    const tile=e.target.closest('button[data-palette]');
    if(!tile)return;
    setSetting('themePreset',tile.dataset.palette);
  });
  $('ks-body').addEventListener('click', async e => {
    const button = e.target.closest('[data-clear-asset]');
    if (!button) return;
    const key = button.dataset.clearAsset;
    try { await deleteAsset(key); setAssetURL(key, null); if(key==='menuSound'&&menuAudio){menuAudio.pause();menuAudio=null;} delete assetMeta[key]; resourceStatus = 'Local resource removed.'; apply();renderTab(); }
    catch(error) {resourceStatus='Unable to delete local file: '+String(error);updateResourcesInUI();}
  });

  $('ks-sidebar-bottom').addEventListener('change',e=>{
    if(e.target.id!=='ks-language' || !Object.hasOwn(languageNames,e.target.value))return;
    setSetting('language',e.target.value);
    $('ks-language')?.focus({preventScroll:true});
  });

  // Coalesce picker and range bursts, including slow display frame caps.
  // Change, navigation and close flush the final input synchronously.
  function flushEffectInput(){
    clearTimeout(effectInputTimer);effectInputTimer=0;
    const pending=pendingEffectInput;pendingEffectInput=null;
    if(pending)setSetting(pending.k,pending.v);
  }
  $('ks-body').addEventListener('input', e => {
    const k = e.target.dataset.setting;
    if (!k) return;
    if(k==='stretchCustom'){
      const valid=!!cleanStretch(e.target.value);
      e.target.setCustomValidity(valid?'':state.language==='hu'?'Adj meg érvényes képarányt vagy méretet, például 4:3 vagy 1440x1080.':'Enter a valid ratio or size, such as 4:3 or 1440x1080.');
      e.target.setAttribute('aria-invalid',String(!valid));
      e.target.style.outline=valid?'':'2px solid #ff745a';
      return;
    }
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (e.target.type === 'range' || e.target.type === 'color') {
      // Avoid relayout of the entire WebView while dragging menu zoom.
      if(effectFields[selectedTab]?.includes(k)){
        if(pendingEffectInput&&pendingEffectInput.k!==k)flushEffectInput();
        pendingEffectInput={k,v};
        if(!effectInputTimer)effectInputTimer=setTimeout(flushEffectInput,34);
      }else if(k!=='uiScale')setSetting(k,v);
      const val = $('ks-body').querySelector(`[data-for="${k}"]`);
      const suffix=k==='eyeSoftness'?'/10 px':(k === 'size' || k === 'gap' || k === 'thickness' ? 'px' : '%');
      if (val) val.textContent = (k==='uiScale'||effectFields[selectedTab]?.includes(k)?v:state[k]) + (val.dataset.unit ?? suffix);
    }
  });

  $('ks-body').addEventListener('change', e => {
    if(e.target.id==='ks-activity-on'){
      const enabled=e.target.checked;
      e.target.checked=discordActivity.enabled;
      if(e.isTrusted)notify('discord-activity-save',{enabled});
      return;
    }
    if(e.target.hasAttribute('data-custom-cap')){
      if(e.target.value!=='' && e.target.validity.valid){setSetting('fpsLimit',e.target.valueAsNumber);state.fpsMode='custom';save();renderTab();}
      return;
    }
    const key = e.target.dataset.browser;
    if (!key || !browserPrefsLoaded || !Object.hasOwn(browserPrefs,key)) return;
    const value = e.target.type==='checkbox' ? e.target.checked : e.target.value;
    browserPrefs = {...browserPrefs,[key]:value};
    syncActivation();
    if(key==='uncapFps')value?showFPSAdvice():hideFPSAdvice();
    if(key==='uncapFps')browserPendingRestart=browserActive.uncapFps!==(value && !state.fpsLimit);
    browserStatus = key==='uncapFps' ? 'Chromium frame-rate launch flags changed. Restart KS Client to apply.' : 'Saving browser settings…';
    notify('browser-save',{browser:browserPrefs});
  });

  $('ks-body').addEventListener('change', e => {
    const k = e.target.dataset.setting;
    if (!k) return;
    if(pendingEffectInput?.k===k){
      pendingEffectInput=null;clearTimeout(effectInputTimer);effectInputTimer=0;
    }
    if(k==='fpsLimit'){
      const value=e.target.value;
      if(value==='unlimited')showFPSAdvice();else hideFPSAdvice();
      if(value==='monitor'||value==='custom'){
        markCustomGraphics();
        state.fpsMode=value;state.smoothPreset='Native';
        if(value==='custom'&&!state.fpsLimit)state.fpsLimit=144;
        save();applyGameTarget();apply();renderTab();
        if(value==='custom')shadow.querySelector('[data-custom-cap]')?.focus();
        return;
      }
      if((value==='unlimited'||value==='0')&&browserPrefsLoaded){
        if(browserPrefs.uncapFps!==(value==='unlimited'))markCustomGraphics();
        browserPrefs={...browserPrefs,uncapFps:value==='unlimited'};notify('browser-save',{browser:browserPrefs});
      }
      setSetting(k,value==='unlimited'?0:Number(value));return;
    }
    setSetting(k, e.target.type === 'checkbox' ? e.target.checked : e.target.value);
    // Refresh the theme dropdown after the native color chooser closes,
    // not during every input frame (which would close the chooser).
    if(Object.hasOwn(colorSettings,k) && e.target.type==='color')renderTab();
  });

  $('ks-body').addEventListener('click', async e => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const a = el.dataset.action;
    if(a==='presence-discord'){openCommunity();return;}
    if(a==='presence-download'){notify('presence-download');return;}
    if(/^theme-(import|export|use-\d+|remove-\d+)$/.test(a)){await sharedThemeAction(a);return;}
    if(a==='reset-shortcuts'){state.shortcuts={};save();renderTab();return;}
    if(a.startsWith('wk-')) {
      try {
        const tab=selectedTab,scroll=$('ks-body').scrollTop;
        el.disabled=true;
        const handled=await window.__KS_WORKSHOP__?.action(a,shadow,workshopNotify);
        if(!open||tab!==selectedTab)return;
        if(handled) {
          workshopCurrent=workshopActivation();
          if(a.startsWith('wk-gl-select-')){
            const next=JSON.parse(localStorage.getItem(graphicsKey)||'{}').lastTarget;
            if(next)changeStudioTarget(next);
          }else forgetWorkshop(a.slice(3));
          if(a==='wk-gl-use-probe')rememberWorkshop($('ks-wk-gl-source'));
          if(!/^wk-(?:plugin-(?:run|stop|edit|export)|pack-|gallery|scan-friends|gl-(?:use-probe|probe|report)|swap-(?:scan|folder))/.test(a)){
            renderTab();
            if(a.startsWith('wk-pose-use-')){
              // A preset fills the form programmatically, without input events.
              // Retain every axis across target changes until global Apply.
              for(const key of ['scale','x','y','z','rx','ry','rz']){
                rememberWorkshop($('ks-wk-pose-'+key));
              }
            }
            $('ks-body').scrollTop=scroll;
          }else syncActivation(true);
          if(a.startsWith('wk-plugin-edit-')){
            for(const field of $('ks-body').querySelectorAll('[id^="ks-wk-plugin-"]:is(input:not([type=file]),textarea,select)'))rememberWorkshop(field);
            $('ks-wk-plugin-code').focus();
          }
          if(a.startsWith('wk-plugin-run-')&&$('ks-wk-plugin-preview')?.querySelector('iframe'))$('ks-wk-plugin-preview').scrollIntoView({block:'center'});
          if($('ks-wk-status'))delete $('ks-wk-status').dataset.error;
          const value=window.__KS_WORKSHOP__?.getStatus();
          if(value && $('ks-wk-status'))$('ks-wk-status').textContent=L(value);
        }
      }catch(error){workshopError(error);}
      finally{el.disabled=false;}
      return;
    }
    if(a==='native-game-cap'){
      const match=nativeGameCap(gameTarget());
      if(match){match.el.selectedIndex=match.choice.index;match.el.dispatchEvent(new Event('input',{bubbles:true}));match.el.dispatchEvent(new Event('change',{bubbles:true}));}
      renderTab();return;
    }
    if(a==='quality-preset'){setSetting('qualityProfile',el.dataset.preset);return;}
    if(a==='graphics-probe'){notify('graphics-probe');return;}
    if (a === 'test-menu-sound') {void playMenuSound();}
    if (a === 'verify-assets') {verifyAssets();}
    if (a === 'pixel-perfect') {state.menuResolution='native';state.gameResolution='native';state.stretchMode='native';state.supersampling=100;state.fsrMode=0;markCustomGraphics();save();notify('menu-resolution',{preset:'native'});notify('game-resolution',{preset:'native'});renderTab();apply();}
    if (a === 'pick-style') $('ks-style-file')?.click();
    if (a === 'css-apply') { const editor=$('ks-body').querySelector('textarea[data-setting="customCSS"]'); if(editor) {state.customCSS=editor.value.slice(0,CSS_LIMIT); state.customCSSEnabled=true;save();apply();renderTab();} }
    if (a === 'css-clear') {state.customCSS='';state.customCSSEnabled=false;save();apply();renderTab();}
    if (a === 'preset-save') {
      const name=$('ks-preset-name')?.value.trim().slice(0,30) || `Preset ${savedPresets().length + 1}`;
      const preset={name, settings:Object.fromEntries(crosshairFields.map(k=>[k,state[k]]))};
      const existing=savedPresets().findIndex(p=>p.name.toLowerCase()===name.toLowerCase());
      const list=[...savedPresets()];
      if(existing>=0) list[existing]=preset;
      else if(list.length < 12) list.push(preset);
      else {alert(L('Maximum 12 crosshair presets. Remove one first.'));return;}
      state.customCrosshairPresets=list;save();renderTab();
    }
    if (a === 'preset-load' || a === 'preset-delete') {
      const value=$('ks-preset-select')?.value;
      if(value===undefined || value==='') return;
      const index=Number(value),list=[...savedPresets()];
      if(!Number.isInteger(index)||!list[index])return;
      if(a==='preset-load') {for(const k of crosshairFields) if(k in list[index].settings) state[k]=list[index].settings[k];state.crosshairEnabled=true;}
      else {list.splice(index,1);state.customCrosshairPresets=list;}
      save();renderTab();apply();
    }
    if(a==='engine-switch' && !el.disabled && el.dataset.engine){
      notify('engine-switch',{engine:el.dataset.engine});
      return;
    }
    if(a==='enable-unlimited-fps'){
      if(!browserPrefsLoaded){notify('browser-config');return;}
      showFPSAdvice();
      state.fpsLimit=0;state.fpsMode='fixed';
      state.smoothPreset='Native';
      save();
      window.__KS_FRAME_PACER__?.setLimit(0);
      browserPrefs={...browserPrefs,uncapFps:true};
      browserPendingRestart=true;
      browserStatus='Experimental Chromium FPS unlock requested. Restart KS Client to apply.';
      notify('browser-save',{browser:browserPrefs});
      syncFixedMode();renderTab();
    }
    if (a === 'quick-join') {
      const raw=$('ks-join-link')?.value||'';
      try{
        const u=new URL(raw);
        if(u.protocol!=='https:' || !['kirka.io','www.kirka.io'].includes(u.hostname) || !/^\/(games\/|hub\/ranked|servers\/)/.test(u.pathname))throw Error('Not a supported Kirka.io room link');
        if(!state.gameQuickJoin)throw Error('Quick join is disabled');
        if(u.username||u.password||u.port)throw Error('Invalid room address');
        const sent=window.__KS_DEEP__ ? await window.__KS_DEEP__.join(u.href,false) : notify('game-join',{url:u.href});
        if(!sent)throw Error(window.__KS_DEEP__?.getStatus().lastError||'Room action unavailable');
        sharingStatus='Requested Kirka.io room join. Game page decides whether joining is allowed.';
      }catch(e){sharingStatus='Quick join: '+String(e.message||e);}
      const el=$('ks-extra-status');if(el)el.textContent=L(sharingStatus);
    }
    if (a === 'auth-import-session') { importKirkaSession(); return; }
    if (a === 'auth-help') { window.__KS_CLIENT__?.openAccountHelp?.(); return; }
    if (a === 'game-screenshot') notify('game-screenshot');
    if (a === 'fullscreen') notify('fullscreen');
    if (a === 'driver-limit') notify('nvidia-frame-limit',{fps:Math.round(gameTarget())||0});
    if (a === 'open-license') notify('open-license');
    if (a === 'sample-look') {
      show(false);
      const hu=state.language==='hu';
      lookResult=hu?'Mérés folyamatban…':'Sampling…';
      Promise.resolve(window.__KS_GAME_EXTRAS__?.sampleLook?.()).then(sample=>{
        if(sample){
          const ms=value=>Number.isFinite(value)?value.toFixed(2)+' ms':'—';
          lookResult=(hu?[
            `Böngészőbeli egérminták ${sample.browserSamplesPerSecond.toFixed(0)}/s · Mozgási események ${sample.mouseEventsPerSecond.toFixed(0)}/s`,
            `Mozgással frissült képkockák ${sample.inputFramesPerSecond.toFixed(1)}/s · Játékciklusok ${sample.frameRate.toFixed(1)}/s`,
            `P95 · Esemény fogadása ${ms(sample.dispatch95)} · Legutóbbi mozgás kora rajzoláskor ${ms(sample.drawAge95)} · Mozgási időköz ${ms(sample.p95Gap)}`,
            'A böngésző több mintát összevonhat. Az USB lekérdezési sebessége és a kijelző késése itt nem mérhető.'
          ]:[
            `Browser mouse samples ${sample.browserSamplesPerSecond.toFixed(0)}/s · Mouse events ${sample.mouseEventsPerSecond.toFixed(0)}/s`,
            `Frames receiving mouse motion ${sample.inputFramesPerSecond.toFixed(1)}/s · Game callbacks ${sample.frameRate.toFixed(1)}/s`,
            `P95 · Event delivery ${ms(sample.dispatch95)} · Latest motion age at draw ${ms(sample.drawAge95)} · Motion interval ${ms(sample.p95Gap)}`,
            'The browser can group samples. USB polling and display latency cannot be measured here.'
          ]).join('\n');
        }
        else lookResult=hu?'Kevés minta. Kattints a játékba és nézz körbe öt másodpercig.':'Too few samples. Click into the match and turn for five seconds.';
        const node=$('ks-look-result');if(node)node.textContent=lookResult;
      });
    }
    if (a === 'sample-compositor'){
      compositorResult='Sampling…';show(false);
      if(!notify('sample-compositor'))compositorResult='Unavailable';
    }
    if (a === 'check-gpu') checkGPU();
    if (a === 'browser-check-gpu') checkBrowserGPU();
    if (a === 'update-check') {
      const requestId=++updateRequestId;
      updateStatus={state:'checking',message:'Checking GitHub Releases…'};
      renderTab();
      if(!notify('update-check',{channel:'stable',automatic:false,autoDownload:false})){
        updateStatus={state:'error',message:'Native updater unavailable. Open GitHub Releases manually.'};
        renderTab();
      } else setTimeout(()=>{
        if(requestId===updateRequestId && updateStatus.state==='checking'){
          updateStatus={state:'error',message:'Update check timed out. Try again or open GitHub Releases manually.'};
          if(selectedTab==='Updates')renderTab();
        }
      },55000);
    }
    if (a === 'update-open-release') openTrustedExternal('releases');
    if (a === 'update-install' && updateStatus.state==='available') {
      notify('update-install',{channel:'stable',language:state.language});
    }
    if (a === 'browser-restart')requestBrowserRestart();
    if(a==='reload-visuals'&&window.__KS_NO_TEXTURE__?.writable())location.reload();
    if (a === 'browser-reset' && confirm(L('Reset only the settings in this browser section?'))) notify('browser-reset',{section:el.dataset.browserSection});
    if(a==='import-profile')$('ks-profile-file')?.click();
    if(a==='export-profile'){
      try{await exportProfile();sharingStatus='Profile exported.';}catch(error){sharingStatus='Export failed: '+error.message;}
      if($('ks-sharing-status'))$('ks-sharing-status').textContent=L(sharingStatus);
    }
    if (a === 'export-settings') exportSettings();
    if (a === 'import-settings') $('ks-import-file')?.click();
    if (a === 'open-logs') notify('open-logs');
    if (a === 'stats') { show(false); notify('stats'); }
    if (a === 'clan') { show(false); notify('clan'); }
    if (a === 'game') { show(false); notify('game'); }
    if (a === 'hud') { state.showHUD = !state.showHUD; save(); renderTab(); apply(); }
    if(a==='reset-effect'){resetEffect();return;}
    if (a === 'reset-section') resetCurrentSection();
  });

  const defaultKeys={Settings:'F1',HUD:'F10',Screenshot:'F2',FPS:'',Frametime:'',Keystrokes:'',Workshop:'','Quick Join':''};
  // Electron owns reload, fullscreen and DevTools. The worker API owns its notification chord.
  const reserved=new Set([
    'F11',
    'F12',
    'Ctrl+KeyR',
    'Ctrl+Shift+KeyR',
    'Alt+F4',
    'Alt+Shift+KeyP'
  ]);
  const validChord=v=>typeof v==='string'&&!reserved.has(v)&&/^(?:Ctrl\+)?(?:Alt\+)?(?:Shift\+)?(?:F(?:[1-9]|1[0-2])|Key[A-Z]|Digit[0-9])$/.test(v)&&(/F\d+$/.test(v)||v.includes('Ctrl+')||v.includes('Alt+'));
  function cleanKeys(raw){
    if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
    const binds={...defaultKeys};
    for(const key of Object.keys(binds))if(raw[key]===''||validChord(raw[key]))binds[key]=raw[key];
    const assigned=Object.values(binds).filter(Boolean);
    return new Set(assigned).size===assigned.length?binds:{};
  }
  function keys(){return {...defaultKeys,...cleanKeys(state.shortcuts)};}
  function shortcutCard(){
    return '<div class="ks-card"><h3 class="ks-section-heading">Client shortcuts</h3><p>Choose a shortcut, then press a function key or a combination with Ctrl or Alt. Delete clears it. Escape cancels.</p>'+
      Object.entries(keys()).map(([k,v])=>'<div class="ks-row"><span>'+k+(k==='Settings'?' · '+esc(L('Right Shift')):'')+'</span><button class="ks-btn" data-bind="'+k+'">'+esc(v||'Unassigned')+'</button></div>').join('')+
      '<button class="ks-btn" data-action="reset-shortcuts">Restore default shortcuts</button><p role="status" id="ks-bind-status"></p></div>';
  }
  // Kirka closes Inspect on keyup. Consume only the release of an Escape
  // handled by the embedded viewer, including after the settings dialog closes.
  let viewerEscape=false;
  window.addEventListener('keyup',event=>{
    if(event.key!=='Escape'||!viewerEscape)return;
    viewerEscape=false;event.preventDefault();event.stopImmediatePropagation();
  },true);
  window.addEventListener('blur',()=>{viewerEscape=false;});
  let recording=null;
  $('ks-body').addEventListener('click',e=>{const b=e.target.closest('[data-bind]');if(b){recording=b; b.textContent='Press keys…';}});
  window.addEventListener('keydown',e=>{
    if(!e.isTrusted||e.isComposing||e.metaKey)return;
    if(open&&!guideSession&&e.key==='Escape'&&e.composedPath()[0]===$('ks-menu-search')&&$('ks-menu-search').value){
      e.preventDefault();e.stopImmediatePropagation();viewerEscape=true;
      $('ks-menu-search').value='';updateSettingsSearch('');return;
    }
    if(guideSession){
      if(['Escape','ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();e.stopImmediatePropagation();
        if(e.key==='Escape'){viewerEscape=true;endGuide();}
        else goGuide(guideSession.index+(e.key==='ArrowRight'?1:-1));
      }
      return;
    }
    if($('ks-first-graphics').open){
      if(e.key==='Escape'){e.preventDefault();finishGraphicsOffer();}
      e.stopImmediatePropagation();
      return;
    }
    if($('ks-reset-dialog').open){
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();$('ks-reset-dialog').close();}
      return;
    }
    if($('ks-theme-restart').open){
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();dismissEffectsRestart();}
      return;
    }
    const rightShift=e.code==='ShiftRight'&&!e.ctrlKey&&!e.altKey;
    if(!recording && !rightShift && !e.ctrlKey && !e.altKey && !/^F\d+$/.test(e.code||e.key) && e.key!=='Escape')return;
    const chord=[e.ctrlKey?'Ctrl':'',e.altKey?'Alt':'',e.shiftKey?'Shift':'',e.code||e.key].filter(Boolean).join('+');
    if(recording && recording.isConnected && open && shadow.activeElement===recording){
      e.preventDefault();e.stopImmediatePropagation();
      if(e.repeat||['Control','Shift','Alt'].includes(e.key))return;
      const k=recording.dataset.bind,b=keys(),next=e.key==='Delete'?'':chord;
      if(e.key!=='Escape'){
        if(next&&(!validChord(next)||Object.entries(b).some(([other,key])=>other!==k&&key===next))){
          $('ks-bind-status').textContent='Reserved, conflicting or unsupported combination.';return;
        }
        state.shortcuts={...b,[k]:next};save();
      }
      recording=null;renderTab();return;
    }
    recording=null;
    if(e.key==='Escape'&&open){
      e.preventDefault();e.stopImmediatePropagation();
      viewerEscape=Boolean(($('ks-creative')||$('ks-studio-3d'))?.querySelector('[data-id=native]')&&document.querySelector('#inspect-modal'));
      if(activePopup)closeCustomSelect();
      else cancelSettings(true);
      return;
    }
    const action=rightShift?'Settings':Object.entries(keys()).find(([,v])=>v===chord)?.[0];
    if(!action||action==='Screenshot'&&(!state.gameScreenshotKey||open||!isGamePage))return;
    if(!(open && action==='Settings') && e.composedPath().some(el=>el instanceof HTMLElement&&(el.isContentEditable||el.matches('input,textarea,select,[role="textbox"]'))))return;
    if(!isGamePage&&!['Settings','HUD'].includes(action))return;
    if(action==='Quick Join'&&!state.gameQuickJoin)return;
    e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;
    if(action==='Settings')show();
    else if(action==='Screenshot')notify('game-screenshot');
    else if(action==='Workshop'||action==='Quick Join'){show(true);navigateSettingsTab(action==='Workshop'?'Weapon Studio':'Lobby');if(action==='Quick Join')$('ks-join-link')?.focus();}
    else {const key={HUD:'showHUD',FPS:'showFPS',Frametime:'frametimeHUD',Keystrokes:'gameKeystrokes'}[action];setSetting(key,!state[key]);}
  },true);

  // Kirka.io may draw its FPS directly into a WebGL canvas. Canvas pixels
  // cannot reliably reveal the engine's FPS, so only read explicitly visible
  // DOM text carrying an FPS label; never infer it from rAF callback counts.
  let gameHUDValue = null;
  let gameHUDReadAt = -Infinity;
  let fpsElement=null;
  const fpsSelector='[id*="fps" i], [class*="fps" i], [data-testid*="fps" i], [aria-label*="fps" i]';
  function hudFPS(el){
    const text=String(el.textContent||el.getAttribute('aria-label')||'').trim().slice(0,80);
    const match=text.match(/(?:\bFPS\s*[:=]?\s*(\d{1,4})(?!\d))|(?:(\d{1,4})\s*FPS\b)/i);
    const value=match && Number(match[1]||match[2]);
    return value && el.getClientRects().length ? value : null;
  }
  function readGameHUDValue() {
    if(!isGamePage)return null;
    if(fpsElement?.isConnected && fpsElement.matches(fpsSelector)){
      const value=hudFPS(fpsElement);
      if(value!==null)return value;
    }
    fpsElement=null;
    const items=document.querySelectorAll(fpsSelector);
    for(let i=0;i<Math.min(items.length,50);i++){
      const el=items[i];
      if(host.contains(el)||el.closest('#ks-client-root'))continue;
      const value=hudFPS(el);
      if(value!==null){fpsElement=el;return value;}
    }
    return null;
  }
  let measurementHandle=null, historyEpoch=-1, historySource='';
  function syncSampleHistory(measured){
    if(historyEpoch===measured?.epoch && historySource===state.fpsSource)return;
    historyEpoch=measured?.epoch;historySource=state.fpsSource;
    fpsHistory.length=frameHistory.length=0;
    gameHUDValue=null;gameHUDReadAt=-Infinity;
    displayedGameFPS=displayedFrameMs=0;
    $('ks-fps').textContent='Page rAF —';
    const avg=$('ks-average-callback');
    if(avg)avg.textContent='—';
  }
  function sampleMeasurement(){
    measurementHandle=null;
    if(!measureFrames())return;
    const ts=performance.now();
    const measured=window.__KS_FRAME_PACER__?.getStats();
    syncSampleHistory(measured);
    if((measuringTab() || state.fpsSource==='kirka-hud') && ts-gameHUDReadAt>900) {
      gameHUDValue=readGameHUDValue();gameHUDReadAt=ts;
    }
    const mean=measured?.averageCallbackFPS;
    const averageNode=$('ks-average-callback');
    if(averageNode)averageNode.textContent=mean>0?mean+' / s':'—';
    const policyEl=$('ks-fps-effective');
    if(policyEl && measured)policyEl.textContent=measured.effectiveLimit
      ? measured.effectiveLimit+' / s' : L('Native / no extra cap');
    const callbackEl=$('ks-fps-callback-diag');
    if(callbackEl){
      const sample=measured?.estimatedCallbackFPS;
      callbackEl.textContent=Number.isFinite(sample) && sample>0
        ? sample+' callbacks/s (rAF, NOT GPU FPS)' : 'Waiting for requestAnimationFrame samples';
    }
    if(isGamePage && measured && measured.estimatedCallbackFPS>0) {
      displayedGameFPS = measured.estimatedCallbackFPS;
      displayedFrameMs = measured.estimatedCallbackFrameMs;
      measuredLabel = 'Estimated game rAF callback rate (not presented GPU frames)';
    } else {
      displayedGameFPS=displayedFrameMs=0;
      measuredLabel='Waiting for page animation callbacks';
    }
    if(state.fpsSource==='kirka-hud') {
      if(gameHUDValue!==null) {
        displayedGameFPS=gameHUDValue;
        displayedFrameMs=1000/gameHUDValue;
        measuredLabel='Game FPS detected from HTML';
      } else {
        displayedGameFPS=0;displayedFrameMs=0;
        measuredLabel='Kirka.io HUD FPS unavailable (possibly drawn on canvas)';
      }
    }
    if(displayedGameFPS>0 && displayedFrameMs>0) {
      fpsHistory.push(displayedGameFPS);
      frameHistory.push(displayedFrameMs);
    }
    if(fpsHistory.length>60) fpsHistory.shift();
    if(frameHistory.length>60) frameHistory.shift();
    $('ks-fps').textContent=state.fpsSource==='kirka-hud' ? (gameHUDValue!==null ? `Kirka ${gameHUDValue} FPS` : L('Kirka.io HUD FPS unavailable (possibly drawn on canvas)')) : (displayedGameFPS>0?`Page rAF ${displayedGameFPS} FPS · ${displayedFrameMs.toFixed(1)} ms · ${state.language==='hu'?'Átlag':'Avg'} ${mean||'—'}`:'Page rAF —');
    const fpsNode=$('ks-current-gamefps'); if(fpsNode)fpsNode.textContent=measured?.estimatedCallbackFPS>0?measured.estimatedCallbackFPS+' / s':'—';
    const kirkaNode=$('ks-kirka-fps-value');if(kirkaNode)kirkaNode.textContent=gameHUDValue!==null?gameHUDValue+' FPS':'—';
    const msNode=$('ks-current-ms'); if(msNode)msNode.textContent=measured?.estimatedCallbackFrameMs>0?measured.estimatedCallbackFrameMs.toFixed(1)+' ms':'—';
    const lbl=$('ks-fps-source'); if(lbl)lbl.textContent='Chromium rAF batches per second';
    paintGraphs();
    updateStabilityDiagnostics();
    queueMeasurement();
  }
  function queueMeasurement(){measurementHandle=setTimeout(sampleMeasurement,1000);}
  function measuringTab(){return open && ['Display','Frame Stability'].includes(selectedTab);}
  function measureFrames(){
    return !ultraLow() && !document.hidden && (measuringTab() || (!open && isGamePage && state.showHUD && ((state.showFPS && matchVisible())||state.frametimeHUD) && !state.minimalHUD && state.fpsSource!=='kirka'));
  }
  let diagnosticTimer=null, diagnosticTopic='';
  function syncDiagnosticsPoll(){
    let topic='';
    if(!ultraLow() && open && !document.hidden){
      if(selectedTab==='Diagnostics')topic='diagnostics-poll';
      if(measuringTab())topic='fps-diagnostics';
    }
    if(topic===diagnosticTopic)return;
    clearInterval(diagnosticTimer);
    diagnosticTopic=topic;
    diagnosticTimer=topic?setInterval(()=>notify(topic),topic==='fps-diagnostics'?1800:2000):null;
  }
  function nativeGameCap(target){
    // Only a visible, labelled game-owned select with an exact numeric option.
    // The host is in a shadow root and cannot be matched by this document query.
    if(!isGamePage||!Number.isInteger(target)||target<=0)return null;
    const candidates=[];
    for(const el of document.querySelectorAll('select')){
      if(el.disabled||!el.getClientRects().length||getComputedStyle(el).visibility!=='visible')continue;
      const label=el.getAttribute('aria-label')||Array.from(el.labels||[],l=>l.textContent.replace(el.textContent,'')).join(' ');
      if(!/^(?:fps (?:limit|cap|limiter)|(?:max(?:imum)?|target) fps|frame rate limit|képkockakorlát)$/i.test(label.trim()))continue;
      const choices=Array.from(el.options).filter(o=>!o.disabled&&
        (new RegExp('^'+target+'(?:\\s*fps)?$','i')).test(o.textContent.trim()));
      if(choices.length===1)candidates.push({el,choice:choices[0]});
    }
    return candidates.length===1?candidates[0]:null;
  }
  // Adaptive is an explicit quality choice. Keep the persistent resolution
  // intact and discard the temporary target when the match ends.
  let adaptiveHeight='native',slowSamples=0,slowTotal=0,nextAdaptiveSample=0,trial=null;
  let criticalSamples=0, rejectedRate=0;
  function resetAdaptiveSamples(){
    slowSamples=slowTotal=criticalSamples=0;
    if(trial)trial.total=trial.samples=trial.critical=0;
  }
  const isSupersampled=()=>state.supersampling>100;
  function applySelectedResolution(){
    adaptiveHeight='native';resetAdaptiveSamples();trial=null;rejectedRate=0;
    nextAdaptiveSample=performance.now()+3000;
    const shape=selectedShape();
    const outsideMatch=(shape!=='native'||isSupersampled()) && gameRuntime && gameRuntime.scene!=='match';
    notify('game-resolution',{preset:state.gameResolution==='adaptive'||outsideMatch?'native':state.gameResolution,
      aspect:outsideMatch?'native':shape,supersampling:outsideMatch?100:state.supersampling});
  }
  function sampleAdaptiveResolution(){
    if(state.gameResolution!=='adaptive'||selectedShape().includes('x'))return;
    if(window.__KS_GAME_RUNTIME__?.scene!=='match'){
      if(adaptiveHeight!=='native'||trial||rejectedRate||slowSamples)applySelectedResolution();
      return;
    }
    const now=performance.now();
    if(document.hidden||!document.hasFocus()||open||document.documentElement.hasAttribute('data-ks-native-menu-open')||
       document.documentElement.hasAttribute('data-ks-modal-open')){
      resetAdaptiveSamples();nextAdaptiveSample=now+3000;return;
    }
    if(now<nextAdaptiveSample)return;
    nextAdaptiveSample=now+950;
    const stats=window.__KS_FRAME_PACER__?.getStats?.();
    // A focus change or cap switch resets the pacer's measurement epoch.
    // Do not mix frames from different budgets in one resolution trial.
    if(stats?.activityLimit || stats?.menuLimited){
      resetAdaptiveSamples();
      nextAdaptiveSample=now+3000;
      return;
    }
    const fps=stats?.estimatedCallbackFPS;
    const rate=Math.min(fps,stats?.timeWeightedCallbackFPS||fps);
    const goal=gameTarget()||currentHz()||60;
    if(!(rate>0) || !Number.isFinite(rate)){resetAdaptiveSamples();return;}
    if(trial){
      trial.total+=rate;
      if(fps<Math.min(50,goal*.75))trial.critical++;
      if(++trial.samples<trial.window)return;
      // Revert a change that bought neither sufficient headroom nor the target.
      if(trial.total/trial.samples<Math.min(goal*.93,trial.before*1.07)){
        adaptiveHeight=trial.previous;
        // A CPU-bound scene can become GPU-bound in the same match.
        // Do not repeatedly resize unless the load has changed materially.
        rejectedRate=trial.before;
        nextAdaptiveSample=now+30000;
        notify('game-resolution',{preset:adaptiveHeight,aspect:selectedShape(),supersampling:state.supersampling});
      }else if(adaptiveHeight==='720' && trial.critical===trial.samples &&
               Math.abs((window.__KS_RENDER_OBSERVER__?.getGameBufferHeight?.()||0)-720*state.supersampling/100)<=1){
        // A successful trial already contains a complete slow window. Reuse
        // those samples only if the GPU actually reached the requested size.
        // The second trial has its own baseline and can roll back to 720p.
        trial={previous:adaptiveHeight,before:trial.total/trial.samples,samples:0,total:0,critical:0,window:3};
        adaptiveHeight='540';
        notify('game-resolution',{preset:adaptiveHeight,aspect:selectedShape(),supersampling:state.supersampling});
        nextAdaptiveSample=now+2500;
        return;
      }
      trial=null;resetAdaptiveSamples();return;
    }
    // Adaptive only. Require sustained load, and compare the trial against
    // the whole preceding window rather than its last (possibly worst) second.
    if(rate>=goal*.85 || (rejectedRate && rate>rejectedRate*.75)){
      resetAdaptiveSamples();return;
    }
    slowTotal+=rate;
    // Fast path requires several full samples of low throughput too.
    // One long frame in an otherwise fast scene never qualifies.
    criticalSamples=fps<Math.min(50,goal*.75)?criticalSamples+1:0;
    const critical=criticalSamples>=3;
    if(++slowSamples<6 && !critical)return;
    const before=slowTotal/slowSamples;
    resetAdaptiveSamples();
    const height=(window.__KS_RENDER_OBSERVER__?.getGameBufferHeight?.()||0)*100/state.supersampling;
    // Try a smaller step at 1080p. Reserve the lowest raster size for
    // persistent sub-50 FPS on Adaptive, never for a high refresh target alone.
    const sizes=before<50?[1440,1080,900,720,540]:[1440,1080,900,720];
    // Pixel cost scales with area. Skip intermediate sizes under severe
    // load to avoid paying for multiple reallocations and shader warm-ups.
    const limit=critical?Math.max(540,height*Math.sqrt(before/Math.min(60,goal))):height;
    const next=sizes.find(n=>n<height*.90&&n<=limit&&(adaptiveHeight==='native'||n<Number(adaptiveHeight)));
    if(!next)return;
    rejectedRate=0;
    trial={previous:adaptiveHeight,before,samples:0,total:0,critical:0,window:critical?3:5};
    adaptiveHeight=String(next);
    notify('game-resolution',{preset:adaptiveHeight,aspect:selectedShape(),supersampling:state.supersampling});
    nextAdaptiveSample=now+(critical?2500:4000);
  }
  let reportedMatch=null;
  function syncActivityLimit(){
    const scene=window.__KS_GAME_RUNTIME__?.scene;
    const matchRoute=/^\/games(?:\/|$)/.test(location.pathname);
    const locked=!!document.pointerLockElement;
    const playing=matchRoute || scene==='match' || locked;
    if(profileRequested && !playing)offerGraphicsProfile();
    if(isGamePage && playing!==reportedMatch && notify('match-activity',{playing}))reportedMatch=playing;
    // Vue swaps .interface and #view asynchronously. Keep the ceiling through
    // an empty loading shell, including same-scene remounts and new Hub routes.
    const html=document.documentElement;
    const low=ultraLow();
    const statsOpen=!!window.__KS_KIRKA_STATS__?.isOpen?.();
    const inLobby=isGamePage && !locked && (!playing || scene==='results');
    const lobby=inLobby && (low || state.limitLobbyFPS || (state.protectUnlockedMenus && browserActive.uncapFps));
    const nativeMenu=!locked && (html.hasAttribute('data-ks-native-menu-open') || /^\/settings(?:\/|$)/.test(location.pathname));
    const settings=(open || nativeMenu || statsOpen) && (low || state.limitSettingsFPS!==false);
    const unfocused=state.limitUnfocusedFPS && (document.hidden || !document.hasFocus());
    const cap=Math.min(lobby ? (low?Math.min(state.lobbyCap,30):state.lobbyCap) : Infinity,
      (nativeMenu || statsOpen) && settings ? (low?Math.min(state.settingsCap,20):state.settingsCap) : Infinity,
      unfocused ? state.backgroundCap : Infinity);
    const pacer=window.__KS_FRAME_PACER__;
    pacer?.setActivityLimit?.(Number.isFinite(cap)?cap:0);
    const limited=inLobby && (lobby || settings || unfocused);
    html.toggleAttribute('data-ks-menu-budget',limited);
    html.toggleAttribute('data-ks-covered-match',!!(playing && !locked && settings &&
      (low || browserActive.uncapFps)));
    // Keep this stable across lobby routes. Native dialogs also mount over
    // the match, sometimes before their visibility observer has fired.
    html.toggleAttribute('data-ks-quiet-menus',low || (browserActive.uncapFps &&
      (limited || state.limitSettingsFPS!==false)));
    $('ks-screen').classList.toggle('ks-paced-settings',open && browserActive.uncapFps && (limited || settings));
    // A renderer can share a callback between its menu and match scenes.
    // Preview budgeting belongs exclusively to the limited lobby.
    pacer?.setPreviewCoverage?.(limited && location.pathname !== '/',
      limited && (nativeMenu || open || statsOpen || unfocused || html.hasAttribute('data-ks-modal-open')));
  }
  let collectingMatch=false;
  function syncTimingCapture(){
    const match=!ultraLow()&&!!state.collectMatchTiming&&!open&&!document.hidden&&window.__KS_GAME_RUNTIME__?.scene==='match';
    const pacer=window.__KS_FRAME_PACER__;
    if(collectingMatch&&!match)lastMatchIntervals=pacer?.getIntervals?.()||[];
    if(match!==collectingMatch)pacer?.setSampling?.(false);
    collectingMatch=match;pacer?.setSampling?.(match||(!ultraLow()&&!document.hidden&&open&&selectedTab==='Frame Stability'));
  }
  function syncMeasurement(){
    if(document.hidden || !open || selectedTab!=='Friends & Profiles')window.__KS_WORKSHOP__?.cancelWatch?.();
    syncTimingCapture();
    syncDiagnosticsPoll();
    syncActivityLimit();
    window.__KS_FRAME_PACER__?.setMenuLimited?.(open && (ultraLow() || state.limitSettingsFPS!==false),ultraLow()?Math.min(state.settingsCap,20):state.settingsCap);
    window.__KS_RENDER_TELEMETRY__?.setActive?.(!ultraLow() && !document.hidden && open && selectedTab==='Diagnostics');
    if(measureFrames()){
      if(measurementHandle===null)queueMeasurement();
    }else{
      clearTimeout(measurementHandle);measurementHandle=null;
    }
    syncSampleHistory(window.__KS_FRAME_PACER__?.getStats());
    syncFixedMode();
  }
  let sentFixedMode=null;
  function syncFixedMode(){
    const fixed=state.fpsMode==='monitor'||gameTarget()>0;
    const above=!!currentHz() && gameTarget()>currentHz()+0.5;
    const key=fixed+':'+above;
    if(!isGamePage || !browserPrefsLoaded || sentFixedMode===key)return;
    sentFixedMode=key;
    notify('frame-policy',{enabled:fixed,aboveRefresh:above});
  }
  document.addEventListener('visibilitychange',syncMeasurement);
  window.addEventListener('ks-native-menu-visibility',syncActivityLimit);
  window.addEventListener('ks-stats-visibility',syncActivityLimit);
  window.navigation?.addEventListener('currententrychange',syncActivityLimit);
  window.addEventListener('popstate',syncActivityLimit);
  window.addEventListener('focus',syncActivityLimit);
  window.addEventListener('blur',syncActivityLimit);
  document.addEventListener('pointerlockchange',syncActivityLimit);
  window.__KS_GAME_RUNTIME__?.on('scene',()=>{
    syncMatchFPS();syncMeasurement();
    if(isSupersampled()||selectedShape()!=='native')applySelectedResolution();
  });
  window.__KS_GAME_RUNTIME__?.on('route',syncActivityLimit);
  window.__KS_GAME_RUNTIME__?.on('refresh',()=>{syncCrosshair();sampleAdaptiveResolution();});
  function showAccountHelpDialog() {
    // Google OAuth is restricted in embedded browsers. Offer a direct,
    // user-consented Kirka session handoff, not a misleading Settings redirect.
    const old=shadow.getElementById('ks-quick-account-dialog');
    if(old){old.focus();return;}
    const hu=state.language==='hu';
    const root=document.createElement('section');
    root.id='ks-quick-account-dialog';
    root.setAttribute('role','dialog');
    root.setAttribute('aria-modal','false');
    root.setAttribute('aria-label',hu?'Kirka-fiók bejelentkezése':'Kirka account sign-in');
    root.tabIndex=-1;
    root.style.cssText='position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:min(430px,calc(100vw - 32px));max-height:min(85vh,670px);overflow:auto;pointer-events:auto;z-index:2147483647;border:1px solid rgba(245,166,33,.65);border-radius:12px;padding:20px;background:#141820;color:#f4f2ed;box-shadow:0 18px 55px rgba(0,0,0,.65);font:13px/1.55 Segoe UI,Arial,sans-serif;';
    // Only fixed, bundled UI text and markup; no OAuth URLs, codes, or tokens
    // are transferred through native IPC, native logs, or the system browser.
    root.innerHTML=`<div style="display:flex;justify-content:space-between;gap:12px;align-items:center">
      <strong style="font-size:16px;color:#ffb238">${hu?'Kirka-fiók bejelentkezése':'Kirka account sign-in'}</strong>
      <button type="button" data-account-dismiss aria-label="Close" style="background:#262d38;color:#fff;border:1px solid #495260;border-radius:7px;padding:4px 9px;cursor:pointer">✕</button>
    </div>
    <p>${hu?'A Google nem támogatja a KS Clienthez hasonló beágyazott OAuth-bejelentkezést. Ezért a Google-gomb önmagában nem tudja hitelesíteni a kliens külön böngészőprofilját.':'Google does not support embedded OAuth sign-in in clients like KS. Clicking Google alone cannot authenticate this separate browser profile.'}</p>
    <p>${hu?'Ha már be vagy jelentkezve a kirka.io oldalra a saját böngésződben, a Kirka-munkamenetedet közvetlenül ide importálhatod.':'If you are already signed in on kirka.io in your browser, you can import that Kirka session directly here.'}</p>
    <div style="border-radius:7px;padding:10px;background:#202733;color:#e8e5d9">
      ${hu?'A kirka.io oldalon nyisd meg az F12 → Console részt, és futtasd:':'On kirka.io open F12 → Console and run:'}
      <code style="display:block;white-space:normal;word-break:break-word;margin-top:5px;color:#ffce7b">copy(localStorage.getItem('token'))</code>
    </div>
    <label style="display:block;margin-top:12px">${hu?'Kirka-munkamenet (titkos)':'Kirka session (secret)'}
      <input data-account-token type="password" maxlength="8192" autocomplete="new-password" spellcheck="false" style="display:block;width:100%;margin-top:5px;background:#0d1015;color:#fff;border:1px solid #55606b;border-radius:7px;padding:9px;box-sizing:border-box" />
    </label>
    <label style="display:flex;align-items:start;gap:7px;margin:12px 0 8px">
      <input data-account-consent type="checkbox" style="margin-top:3px">
      <span>${hu?'Tudom, hogy ez a munkamenet-token hozzáférést ad a Kirka-fiókomhoz, és nem osztom meg másokkal.':'I understand this session token grants access to my Kirka account and must never be shared.'}</span>
    </label>
    <p data-account-status role="status" aria-live="polite" style="min-height:16px;color:#ffce7b"></p>
    <div style="display:flex;gap:9px;flex-wrap:wrap">
      <button type="button" data-account-import style="background:#ffa913;color:#16171b;border:0;border-radius:8px;padding:9px 12px;font-weight:700;cursor:pointer">${hu?'Munkamenet importálása':'Import Kirka session'}</button>
      <button type="button" data-account-dismiss style="background:#272d36;color:#fff;border:1px solid #404a53;border-radius:8px;padding:9px 12px;cursor:pointer">${hu?'Mégse':'Cancel'}</button>
    </div>
    <p style="color:#aab1bf;font-size:11px;margin-bottom:0">${hu?'A Google-jelszavadat soha ne írd ide. A Kirka dönti el, hogy az importált munkamenet érvényes-e.':'Never enter your Google password here. Kirka determines whether the imported game session is valid.'}</p>`;
    localizePanel(root);
    for(const btn of root.querySelectorAll('[data-account-dismiss]'))
      btn.addEventListener('click',()=>{root.querySelector('[data-account-token]').value='';root.remove();});
    root.querySelector('[data-account-import]').addEventListener('click',()=>{
      const ok=importKirkaSession({input:root.querySelector('[data-account-token]'),
        consent:root.querySelector('[data-account-consent]'),
        status:root.querySelector('[data-account-status]')});
      if(ok)root.remove();
    });
    root.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();root.querySelector('[data-account-token]').value='';root.remove();}
    });
    try{document.exitPointerLock?.();}catch(_){}
    shadow.appendChild(root);
    root.focus();
  }
  function galleryThemes(){
    return [...Object.entries(themePalettes).map(([name,p])=>({name,kind:'builtin',author:'KS Client',version:'1',accent:p.accent})),
      ...(state.communityThemes||[]).map(parseTheme).filter(Boolean).map(t=>({name:t.name,kind:'shared',author:t.author,version:t.version,accent:t.colors.customAccent}))];
  }
  window.__KS_CLIENT__ = {
    galleryThemes,openCommunity,offerGraphicsProfile,
    settingsAppearance(){
      const prefs=visualsEnabled()?state:defaults;
      return {logo:$('ks-brand-icon').getAttribute('src'),theme:resolvedPalette(prefs),
        font:fonts.includes(prefs.fontFamily)&&prefs.fontFamily!=='KS Custom Font'?prefs.fontFamily:'Segoe UI',
        fontScale:Math.max(.9,Math.min(1.5,Number(prefs.fontSize)/100||1.1)),
        radius:Math.max(6,Math.min(24,Number(prefs.themeRadius)||12))};
    },
    setDiscordActivity(info){
      if(!info||!Object.hasOwn(discordLabels,info.status))return;
      discordActivity=info;
      const toggle=$('ks-activity-on');if(toggle)toggle.checked=info.enabled;
      const choice=$('ks-activity-choice');if(choice)choice.textContent=L(info.enabled?'On':'Off');
      const status=$('ks-activity-status');if(status)status.textContent=discordStatus();
    },
    galleryAction(kind,name,author){
      if(kind==='theme-manager'||kind==='plugin-manager'||kind==='weapon-studio'){show(true);navigateSettingsTab({'theme-manager':'Appearance','plugin-manager':'Plugins','weapon-studio':'Weapon Studio'}[kind]);return true;}
      if(kind==='builtin'&&Object.hasOwn(themePalettes,name)){
        setSetting('themePreset',name);
        if(themeEffectsOffer&&!open){show(true);navigateSettingsTab('Appearance');updateThemeEffectsOffer();}
        return true;
      }
      if(kind==='shared'){
        const t=(state.communityThemes||[]).map(parseTheme).find(t=>t?.name===name&&t.author===author);
        if(!t)return false;Object.assign(state,t.colors,{themePreset:'Custom'});updateThemeEffectsOffer();save();apply();return true;
      }
      if(kind==='css')return window.__KS_WORKSHOP__?.toggleStyle(name,shadow)===true;
      return false;
    },
    // Never use native IPC for Kirka bearer tokens; account help is local UI.
    openAccountHelp: showAccountHelpDialog,
    setUpdateStatus: status => {
      if(!status || typeof status!=='object')return;
      updateRequestId++;
      const allowed=['idle','checking','available','current','unavailable','error','downloading'];
      updateStatus={
        state:allowed.includes(status.state)?status.state:'error',
        current:String(status.current||CLIENT_LABEL).slice(0,40),
        version:String(status.version||'').slice(0,40),
        channel:String(status.channel||state.updateChannel).slice(0,12),
        message:String(status.message||'').slice(0,380),
        notes:String(status.notes||'').slice(0,1800),
        cached:status.cached===true,
        bytes:Number(status.bytes)||0};
      if(updateStatus.state==='available')announceAvailableUpdate(updateStatus.version);
      if(open && selectedTab==='Updates')renderTab();
    },
    setEngineInfo: name => {const n=String(name||'Unknown');if(activeEngine!==n){activeEngine=n;if(open && selectedTab==='General')renderTab();}},
    setEngineSwitchStatus: status => {
      engineSwitchAcknowledged=true;
      engineSwitchStatus=String(status||'').slice(0,360);
      if(selectedTab==='General'){
        const label=$('ks-engine-switch-status');
        if(label)label.textContent=L(engineSwitchStatus);
        else renderTab();
      }
    },
    toggle: () => show(),
    translate: formatText,
    isSettingsOpen: () => Boolean(open),
    open: () => show(true),
    close: () => show(false),
    toggleHud: () => { state.showHUD = !state.showHUD; save(); apply(); },
    setDisplayInfo: info=>{
      monitorInfo=info;window.__KS_FRAME_PACER__?.setRefreshRate?.(currentHz());applyGameTarget();syncFixedMode();if(open)syncActivation();
    },
    setBrowserConfig: (desired,active,needsRestart,status,backends,adapters,driverChanged) => {
      driverPending=!!driverChanged;
      if(Array.isArray(adapters))graphicsAdapters=adapters;
      if(Array.isArray(backends))availableBackends=backends;
      if (desired && ['enabled','disabled'].includes(desired.gpu) && ['default','d3d11','d3d11on12','opengl','vulkan','software'].includes(desired.angle)) {
        browserPrefs={gpu:desired.gpu,angle:desired.angle,adapter:desired.adapter||'default',devTools:!!desired.devTools,
          contextMenu:!!desired.contextMenu,uncapFps:!!desired.uncapFps,fullscreenOnStartup:desired.fullscreenOnStartup!==false};
        const fullscreenToggle=shadow.querySelector('[data-browser="fullscreenOnStartup"]');
        if(fullscreenToggle){fullscreenToggle.checked=browserPrefs.fullscreenOnStartup;fullscreenToggle.disabled=false;}
        if(!browserPrefsLoaded&&settingsSnapshot)settingsSnapshot.browser={...browserPrefs};
        browserActive=active||browserPrefs;
        window.__KS_FRAME_PACER__?.setDisplaySync?.(active?.uncapFps===false);
        browserPrefsLoaded=true;
        if(advancedQualityBrowser!==undefined){
          const uncap=advancedQualityBrowser;advancedQualityBrowser=undefined;setQualityBrowser(uncap);
        }
        browserPendingRestart=!!needsRestart;
        syncFixedMode();syncActivityLimit();
      }
      browserStatus=status || 'Applied on browser startup';
      if(profileRequested)offerGraphicsProfile();
      if(open&&browserGroups.has(selectedTab))renderTab();
      else if(open)syncActivation();
    },
    setResourcePacks: result=>window.__KS_WORKSHOP__?.setPacks?.(result),
    setWorkshopStatus: (response,requestId) => {
      if(requestId){
        if(requestId!==latestWorkshopRequest)return;
        clearTimeout(workshopTimeout);latestWorkshopRequest=null;
      }
      const value=typeof response==='string'?response:(response && typeof response==='object'
        ? [L('Resource Swapper'),L(response.enabled?'Enabled':'Disabled'),(response.count||0)+' '+L('files')+' ('+Math.round((response.bytes||0)/1024)+' KiB)',
          (response.served||0)+' '+L('local responses'),(response.unmatched||0)+' '+L('unmatched requests')].join(' · '):'No response');
      window.__KS_WORKSHOP__?.setStatus(value);
      const node=$('ks-wk-status');
      if(node)node.textContent=L(value);
    },
    setGameExtraStatus: message => {
      const node=$('ks-extra-status');
      if(node)node.textContent=L(String(message||'').slice(0,360));
    },
    setNativeFpsDiagnostics: d => {
      if(!d || !['CEF','Electron'].includes(d.engine))return;
      fpsNativeInfo=d;
      for(const id of ['ks-fps-native-diag','ks-stability-native-fps']){
        const el=$(id);if(el)el.textContent=fpsDiagnosticText();
      }
    },
    setCompositorSample(value){
      compositorResult=String(value||'Unavailable').slice(0,180);
      const node=$('ks-compositor-sample');if(node)node.textContent=compositorResult;
    },
    setDiagnostics: d => {if(d && typeof d==='object'){diagnostics=d;updateDiagnosticsUI();}},
    setCrashStatus: s => {crashStatus=String(s);const el=$('ks-crash-status');if(el)el.textContent=L(crashStatus);},
    setCommunityStatus: status => {showCommunityNotice(status,5500);},

  };

  // Kirka's own Discord UI may be recreated on lobby/match transitions.
  // Intercept only a real user click on a clearly labelled Discord control;
  // the native host opens our fixed KS community invite in the system browser.
  // No arbitrary URL can be supplied by the page through this command.
  function isKirkaDiscordButton(element) {
    const control=element.closest('a,button,[role="button"],[id*="discord" i],[class*="discord" i]');
    if(!control || host.contains(control))return false;
    // Provider buttons live inside Kirka's account dialog. Never hijack a
    // Discord sign-in button just because its visible label says "Discord".
    if(control.closest('#auth-modal-modal,[role="dialog"],[id*="auth" i],[class*="auth" i],[id*="login" i],[class*="login" i]'))return false;
    const href=control.getAttribute('href')||'';
    if(href){
      try {
        const url=new URL(href,location.href);
        if((url.hostname==='discord.gg' && url.pathname.length>1 && url.pathname.slice(1).split('/').filter(Boolean).length===1) ||
          (['discord.com','www.discord.com','discordapp.com','www.discordapp.com'].includes(url.hostname) &&
           (url.pathname.startsWith('/invite/')||url.pathname.startsWith('/channels/'))))return true;
        // A real anchor with a login/OAuth URL is NOT a community button,
        // even if its visible text says Discord.
        return false;
      } catch(_){return false;}
    }
    // Dawn leaves Kirka's provider UI alone. A plain "Discord" label or
    // icon is never enough evidence of a community invitation: Kirka's login
    // can use custom buttons with no auth-modal ancestry or href.
    // The KS-owned quick/menu Discord buttons continue using native IPC.
    return false;
  }
  if(isGamePage)document.addEventListener('click',event=>{
    if(!event.isTrusted || !(event.target instanceof Element))return;
    if(!isKirkaDiscordButton(event.target))return;
    event.preventDefault();event.stopImmediatePropagation();
    openTrustedExternal('discord');
  },true);

  // Kirka.io is a single-page application. It can replace the body's content
  // while entering a match or selecting a weapon. Keep the already initialized
  // settings shadow tree alive without re-registering handlers or resetting data.
  let overlayWatchedBody = null;
  const overlayBodyObserver = new MutationObserver(ensureOverlayMounted);
  const overlayDocumentObserver = new MutationObserver(ensureOverlayMounted);
  function ensureOverlayMounted() {
    if (!document.body) return;
    if (host.parentNode !== document.body) document.body.appendChild(host);
    if (overlayWatchedBody !== document.body) {
      overlayBodyObserver.disconnect();
      overlayBodyObserver.observe(document.body,{childList:true});
      overlayWatchedBody = document.body;
    }
  }
  function attach() {
    if (!document.body) return false;
    ensureOverlayMounted();
    overlayDocumentObserver.observe(document.documentElement,{childList:true});
    document.addEventListener('pointerlockchange',()=>{
      const node=$('ks-pointer-status');
      if(node)node.textContent=L(document.pointerLockElement?'CAPTURED — ESC releases':'RELEASED — click game to capture');
      updateCommunityButton();
    });
    renderTab();
    apply();
    loadLocalAssets();
    syncMeasurement();
    notify('engine-info');
    notify('browser-config');
    // Native engines begin the automatic check as soon as their window opens.
    // The page only syncs saved preferences and replays the pending result.
    setTimeout(syncUpdatePreferences,500);
    notify('fps-diagnostics');
    let handshakeCount=0;
    const handshakeTimer=setInterval(()=>{
      if(++handshakeCount>8 || (browserPrefsLoaded && !activeEngine.startsWith('Detecting'))){clearInterval(handshakeTimer);return;}
      notify('engine-info');notify('browser-config');
      if(handshakeCount===8 && activeEngine.startsWith('Detecting')){
        activeEngine=window.__KS_RUNTIME__?.engine ||
          'Native engine unavailable';
        if(selectedTab==='General')renderTab();
      }
    },500);
    applySelectedResolution();
    notify('menu-resolution', { preset: state.menuResolution });
    return true;
  }

  // Local-only error reporting, with a small limit to avoid log spam. Do not
  // capture tokens, URLs, account information, or script stacks.
  let recordedErrors=0;
  function reportOverlayError(message){
    if(recordedErrors>=8)return;
    recordedErrors++;
    notify('client-error',{message:String(message||'Unknown JavaScript error').slice(0,250)});
  }
  window.addEventListener('unhandledrejection', e=>reportOverlayError('Unhandled promise rejection: '+(e.reason?.name||'Error')));
  window.addEventListener('error', e=>reportOverlayError('Page JavaScript error: '+(e.error?.name||'Error')));

  if (!attach()) document.addEventListener('DOMContentLoaded', attach, { once: true });
})();
