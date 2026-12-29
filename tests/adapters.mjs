import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const root=process.argv[2]
const read=path=>readFileSync(root+'/'+path,'utf8')
const d=JSON.parse(read('Construct/Terrain.json'))
const values=[]
let tick,start
const runtime={
  assets:{getProjectFileUrl:async p=>p},
  objects:{Terrain:{getFirstInstance:()=>({setTileAt(x,y,k){values[x+y*d.w]=k}})}},
  addEventListener:(name,fn)=>{if(name==='tick')tick=fn},
  gameTime:0
}
runInNewContext(read('Construct/terrain.js'),{runOnStartup:fn=>start=fn, fetch:async file=>({json:async()=>JSON.parse(read('Construct/'+file))})})
await start(runtime)
tick()
assert.equal(values.length,d.w*d.h)
assert.deepEqual(values.map(x=>x%64),d.ids)
const first=values.slice()
runtime.gameTime=.25
tick()
assert(values.some((v,i)=>first[i]!==v))
const gm=read('GameMaker/AutoTiles.csv').trim().split('\n').slice(1)
assert.equal(gm.length,256)
gm.forEach((row,i)=>assert.equal(row,i+','+(d.lookup[i]+1)))
const grid=read('Unreal/Grid.csv').trim().split('\n')
assert.equal(grid.length,d.h)
assert.deepEqual(grid.flatMap(row=>row.split(',').map(Number)),d.ids)
const staticMap=JSON.parse(read('GDevelop/Static.json'))
assert.equal(staticMap.tilesets[0].tiles,undefined)
assert.deepEqual(staticMap.layers[0].data,d.ids.map(x=>x+1))
console.log('Construct mock, GameMaker masks, Unreal grid, GDevelop map passed')
