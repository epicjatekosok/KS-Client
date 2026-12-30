'use strict';
const assert=require('node:assert/strict');
const vm=require('node:vm');
const path=require('node:path').posix;
const real=require('node:path');
const src=process.env.KS_APP_DIR||real.resolve(__dirname,'../electron-app');
const code=require('node:fs').readFileSync(real.join(src,'swapper.cjs'),'utf8');

for(const platform of ['linux','darwin']){
  for(const problem of ['lookup','permission','scan','none']){
    const data=platform==='linux'?'/home/p/.config':'/Users/p/Library/Application Support';
    const current=data+'/KSClient',old='/home/p/AppData/Local/KSClient';
    const files=new Map([[old+'/resource-swap.json','{"enabled":true}'],[old+'/resource-packs/index.json','[]']]);
    const directories=new Set();
    const fs={
      existsSync:name=>files.has(name),
      mkdirSync(name){
        if(problem==='permission'&&name.startsWith('/documents/'))throw Error('EACCES');
        directories.add(name);
      },
      readdirSync(){if(problem==='scan')throw Error('EACCES');return [];},
      readFileSync(name){
        if(!files.has(name))throw Object.assign(Error('Missing'),{code:'ENOENT'});
        return files.get(name);
      },
      writeFileSync:(name,data)=>files.set(name,data)
    };
    const app={getPath(name){
      if(name==='appData')return data;
      assert.equal(name,'documents');
      if(problem==='lookup')throw Error('no XDG path');
      return '/documents';
    }};
    const mocks={'node:path':path,'node:fs':fs,'node:os':{homedir:()=>'/home/p'},
      './resource-packs.cjs':{createStore:root=>({root})},
      electron:{app,protocol:{handle(){}},session:{defaultSession:{webRequest:{onBeforeRequest(){}}}}}};
    const mod={exports:{}};
    vm.runInNewContext(code,{module:mod,process:{platform,env:{}},__dirname:'/app',require:k=>mocks[k]||require(k)});
    const sw=mod.exports;
    sw.install();
    assert.equal(sw.packs().root,old+'/resource-packs');
    assert.equal(sw.folder(),(problem==='lookup'||problem==='permission'?current:'/documents/KSClient')+'/Swapper/assets');
    sw.setVisuals(false);
    const settings=JSON.parse(files.get(current+'/resource-swap.json'));
    assert.equal(settings.enabled,true);
    assert.equal(settings.visuals,false);
    assert.equal(files.get(old+'/resource-swap.json'),'{"enabled":true}');
    assert(![...directories].some(d=>d.startsWith(old)));
  }
  console.log('PASS',platform,'Workshop startup, unavailable Documents, scan and legacy settings');
}
