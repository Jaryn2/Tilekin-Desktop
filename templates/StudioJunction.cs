using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Tilemaps;

namespace TilekinDesktop {
    [System.Serializable] public class Surface { public int[] pixels; }
    [System.Serializable] public class Join { public int a,b,width,amount,edge; }
    [System.Serializable] public class Transitions {
        public Surface[] surfaces;
        public Join[] pairs;
        public bool sides;
        public int fps;
    }
    public sealed class StudioJunction : TileBase {
        public StudioTerrain family;
        public int material, size;
        public Transitions settings;
        readonly Dictionary<uint, Sprite[]> cache = new Dictionary<uint,Sprite[]>();
        static readonly Vector3Int[] offsets = {
            Vector3Int.up, new(1,1,0), Vector3Int.right, new(1,-1,0),
            Vector3Int.down, new(-1,-1,0), Vector3Int.left, new(-1,1,0)
        };
        public override void RefreshTile(Vector3Int p, ITilemap map) {
            map.RefreshTile(p);
            foreach(var d in offsets)map.RefreshTile(p+d);
        }
        static int Distance(int i,int sign,int n) => sign<0?i:sign>0?n-1-i:0;
        static int Mix(int a,int b,int strength) {
            int rgb=0;
            for(int i=0;i<=16;i+=8) {
                int x=(a>>i)&255,y=(b>>i)&255;
                rgb|=(x+(y-x)*strength/100)<<i;
            }
            return rgb;
        }
        Sprite[] Resolve(Vector3Int p,ITilemap map) {
            uint key=0;
            for(int j=0;j<8;j++) {
                var tile=map.GetTile(p+offsets[j]) as StudioJunction;
                int k=tile&&tile.family==family&&tile.material<settings.surfaces.Length?tile.material:material;
                key|=(uint)k<<(j*4);
            }
            if(cache.TryGetValue(key,out var cached))return cached;
            int Near(int j)=>(int)((key>>(4*(j%8)))&15);
            var rules=new Join[8];int count=1,n=size;
            for(int j=0;j<8;j++) {
                int k=Near(j);
                if(k==material||((j&1)!=0&&(settings.sides||Near(j+7)==k||Near(j+1)==k)))continue;
                foreach(var rule in settings.pairs) {
                    if((rule.a==material&&rule.b==k)||(rule.b==material&&rule.a==k)){
                        if(rule.edge!=6)rules[j]=rule;
                        if(rule.edge==2)count=4;
                        break;
                    }
                }
            }
            var tex=new Texture2D(n,n*count,TextureFormat.RGBA32,false) {
                filterMode=FilterMode.Point,wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave
            };
            var colors=new Color32[n*n*count];
            for(int f=0;f<count;f++)for(int y=0;y<n;y++)for(int x=0;x<n;x++) {
                int slot=y*n+x,c=settings.surfaces[material].pixels[slot];
                if(c<0)continue;
                for(int j=0;j<8;j++){
                    var r=rules[j]; if(r==null)continue;
                    int d=Distance(x,offsets[j].x,n)+Distance(y,-offsets[j].y,n);
                    if(d>=r.width)continue;
                    int other=settings.surfaces[Near(j)].pixels[slot];
                    if(other<0)continue;
                    int h=(int)StudioTerrain.Hash(x,y,(uint)(r.a*47+r.b));
                    int strength=r.amount*(r.width-d)/r.width;
                    switch(r.edge) {
                        case 0:strength=h%100<strength?100:0;break;
                        case 1:other=h%2==0?0x70a440:0x485f32;break;
                        case 2:other=(h+f)%4==0?0xd7ffff:0x80d8de;break;
                        case 3:other=0x684637;break;
                        case 4:other=0x233753;break;
                    }
                    c=Mix(c,other,strength);
                }
                colors[(n*f+n-1-y)*n+x]=new Color32((byte)(c>>16),(byte)(c>>8),(byte)c,255);
            }
            tex.SetPixels32(colors);tex.Apply(false,false);
            var row=new Sprite[count];
            for(int i=0;i<count;i++){
                row[i]=Sprite.Create(tex,new Rect(0,n*i,n,n),Vector2.one*.5f,n,0,SpriteMeshType.FullRect);
                row[i].hideFlags=HideFlags.HideAndDontSave;
            }
            return cache[key]=row;
        }
        public override void GetTileData(Vector3Int p,ITilemap map,ref TileData data) {
            data.sprite=Resolve(p,map)[0];data.color=Color.white;data.transform=Matrix4x4.identity;
            data.flags=TileFlags.LockTransform;data.colliderType=Tile.ColliderType.None;
        }
        public override bool GetTileAnimationData(Vector3Int p,ITilemap map,ref TileAnimationData data){
            var sequence=Resolve(p,map);
            if(sequence.Length<2)return false;
            data.animatedSprites=sequence;data.animationSpeed=settings.fps>0?settings.fps:5;return true;
        }
        public void ClearCache(){
            foreach(var row in cache.Values){
                var tex=row[0]?row[0].texture:null;
                foreach(var sprite in row)Free(sprite);
                Free(tex);
            }
            cache.Clear();
        }
#if UNITY_6000_7_OR_NEWER
        public override void OnDisable(){base.OnDisable();ClearCache();}
#else
        void OnDisable(){ClearCache();}
#endif
        static void Free(Object obj){
            if(!obj)return;
            if(Application.isPlaying)Destroy(obj);else DestroyImmediate(obj);
        }
    }
}
