using UnityEngine;
using UnityEngine.Tilemaps;

namespace TilekinDesktop {
    public sealed class StudioTerrain : TileBase {
        public Sprite[] atlas;
        public int[] timeline, lookup;
        public int fps, spread;
        public bool randomStart;
        public uint seed;
        public int fixedIndex = -1;
        static readonly Vector3Int[] offsets = {
            Vector3Int.up, new(1,1,0), Vector3Int.right, new(1,-1,0),
            Vector3Int.down, new(-1,-1,0), Vector3Int.left, new(-1,1,0)
        };
        uint Hash(Vector3Int p) {
            unchecked {
                uint h=(uint)p.x*0x9e3779b1u^(uint)p.y*0x85ebca77u^seed*0xc2b2ae3du;
                h=(h^(h>>16))*0x7feb352du;
                h=(h^(h>>15))*0x846ca68bu;
                return (h^(h>>16))&0x7fffffff;
            }
        }
        int Cell(Vector3Int p, ITilemap map) {
            if(fixedIndex>=0) return fixedIndex;
            int m=0;
            for(int i=0;i<8;i++) if(map.GetTile(p+offsets[i])==this) m|=1<<i;
            int k=lookup[m];
            return k==46 ? k+(int)(Hash(p)%10) : k;
        }
        public override void RefreshTile(Vector3Int p, ITilemap map) {
            map.RefreshTile(p);
            foreach(var d in offsets) map.RefreshTile(p+d);
        }
        public override void GetTileData(Vector3Int p, ITilemap map, ref TileData d) {
            d.sprite=atlas[Cell(p,map)];
            d.color=Color.white; d.transform=Matrix4x4.identity; d.flags=TileFlags.LockTransform;
        }
        public override bool GetTileAnimationData(Vector3Int p, ITilemap map, ref TileAnimationData a) {
            if(timeline.Length<2) return false;
            uint h=Hash(p); int k=Cell(p,map),n=timeline.Length;
            a.animatedSprites=new Sprite[n];
            for(int i=0;i<n;i++) a.animatedSprites[i]=atlas[k+64*timeline[(i+(randomStart?(int)(h%n):0))%n]];
            a.animationSpeed=fps*(1+(int)((h>>8)%201-100)*spread/10000f);
            return true;
        }
    }
}
