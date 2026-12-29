using UnityEngine;
using UnityEngine.Tilemaps;

namespace TilekinDesktop {
    [System.Serializable]
    public class StudioCondition {
        public int required, excluded, piece, collision;
        public bool muted, still;
        public bool Matches(int mask) => !muted && (mask & required)==required && (mask & excluded)==0;
    }
    public sealed class StudioTerrain : TileBase {
        public Sprite[] atlas, phases;
        public StudioTerrain family;
        public Sprite SpriteAt(int index,int slot){
            var bank=family?family.phases:phases;
            int at=(slot-1)*atlas.Length+index;
            return slot>0 && bank!=null && at>=0 && at<bank.Length ? bank[at] : atlas[index];
        }
        int Slot(ITilemap map){
            if(world==null || !world.seasonArt)return 0;
            var local=map?.GetComponent<StudioWorld>();
            return local && local.enabled && local.Owns(this)?local.Slot:0;
        }
        Color PatchColor(Vector3Int p){
            if(world==null || (world.patchHue|world.patchSat|world.patchLight)==0)return Color.white;
            int n=Mathf.Max(1,patch);
            uint h=Hash(Mathf.FloorToInt((float)p.x/n),Mathf.FloorToInt((float)p.y/n),seed^173u);
            float shift(int at,int units)=>(((h>>at)&255u)-128f)*units/128f;
            var tint=Color.HSVToRGB(Mathf.Repeat(shift(0,world.patchHue)/360f,1),Mathf.Abs(shift(8,world.patchSat))*.01f+Mathf.Abs(shift(0,world.patchHue))/360f,1);
            float v=1+shift(16,world.patchLight)*.01f;
            return new Color(tint.r*v,tint.g*v,tint.b*v);
        }
        public WorldSettings world;
        public int[] timeline, lookup, shapes, weights;
        public StudioCondition[] custom;
        public int fps, spread, collision, patch, offset;
        public bool randomStart, freeze, fixedFill, only, diagonal, separate;
        public uint seed;
        public bool flow;
        public int flowX, flowY, phase, delay, playChance=100,active=100;
        public int fixedIndex = -1;
        static readonly Vector3Int[] offsets = {
            Vector3Int.up, new(1,1,0), Vector3Int.right, new(1,-1,0),
            Vector3Int.down, new(-1,-1,0), Vector3Int.left, new(-1,1,0)
        };
        public static uint Hash(int x,int y,uint seed) {
            unchecked {
                uint h=(uint)x*0x9e3779b1u^(uint)y*0x85ebca77u^seed*0xc2b2ae3du;
                h=(h^(h>>16))*0x7feb352du;
                h=(h^(h>>15))*0x846ca68bu;
                return (h^(h>>16))&0x7fffffff;
            }
        }
        int Pick(Vector3Int p,int skip) {
            int weight(int i)=> (skip & (1<<i))!=0 ? 0 : (weights!=null && weights.Length>i ? Mathf.Clamp(weights[i],0,100) : 10);
            int n=Mathf.Max(patch,1);
            uint h=Hash(Mathf.FloorToInt((diagonal?p.x+p.y:p.x)/(float)n),Mathf.FloorToInt(p.y/(float)n),seed^(uint)offset);
            if((weights==null||weights.Length==0)&&skip==0) return (int)(h%10);
            int total=0;
            for(int i=0;i<10;i++)total+=weight(i);
            if(total==0)return skip==0?0:Pick(p,0);
            int key=(int)(h%(uint)total);
            for(int i=0;i<10;i++)if((key-=weight(i))<0)return i;
            return 0;
        }
        int Cell(Vector3Int p, ITilemap map,out StudioCondition condition) {
            condition=null;
            if(fixedIndex>=0) return fixedIndex;
            int m=0;
            for(int i=0;i<8;i++) if(map.GetTile(p+offsets[i])==this) m|=1<<i;
            if(custom!=null)foreach(var rule in custom)if(rule!=null&&rule.Matches(m)){
                condition=rule;return rule.piece;
            }
            int k=lookup[m];
            if(k!=46||fixedFill||only)return k;
            int skip=0;
            if(separate&&((p.x+p.y)&1)!=0)for(int i=0;i<8;i+=2)skip|=1<<Pick(p+offsets[i],0);
            return 46+Pick(p,skip);
        }
        public override void RefreshTile(Vector3Int p, ITilemap map) {
            map.RefreshTile(p);
            foreach(var d in offsets) map.RefreshTile(p+d);
        }
        public override void GetTileData(Vector3Int p, ITilemap map, ref TileData d) {
            int k=Cell(p,map,out var rule);
            d.sprite=SpriteAt(k,Slot(map)); d.color=PatchColor(p); d.transform=Matrix4x4.identity; d.flags=TileFlags.LockTransform;
            int shape=shapes!=null&&k<shapes.Length?shapes[k]:0;
            int mode=shape==0?(k<56?collision:0):shape-1;
            if(rule!=null&&rule.collision>0)mode=rule.collision-1;
            d.colliderType=mode==2?Tile.ColliderType.Sprite:mode==1?Tile.ColliderType.Grid:Tile.ColliderType.None;
        }
        public override bool GetTileAnimationData(Vector3Int p, ITilemap map, ref TileAnimationData a) {
            if(Hash(p.x,p.y,seed^411u)%100>=active || timeline.Length<2 || (freeze && fixedIndex<0)) return false;
            if(world!=null&&world.contact&&Application.isPlaying){
                var scene=map?.GetComponent<StudioWorld>();
                if(!scene||!scene.enabled||!scene.Active(p))return false;
            }
            uint h=Hash(p.x,p.y,seed); int k=Cell(p,map,out var rule),n=timeline.Length;
            if(rule!=null && rule.still) return false;
            int start=flow?p.x*flowX+p.y*flowY:randomStart?(int)(h%n):0;
            start=((start+phase)%n+n)%n;
            int wait=(int)(Hash(p.x,p.y,seed^745u)%(uint)(delay+1));
            for(uint j=0;j<4&&playChance<100;j++){
                if(Hash(p.x,p.y,unchecked(seed+j*239u+907u))%100<playChance)break;
                wait+=n;
            }
            a.animatedSprites=new Sprite[Mathf.Min(512,n+wait)];
            int slot=Slot(map);
            for(int i=0;i<a.animatedSprites.Length;i++) a.animatedSprites[i]=SpriteAt(k+64*timeline[(Mathf.Min(i,n-1)+start)%n],slot);
            a.animationSpeed=fps*(1+((int)((h>>8)%201)-100)*spread/10000f);
            return true;
        }
    }
}
