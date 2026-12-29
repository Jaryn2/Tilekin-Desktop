using UnityEditor;
using UnityEngine;
using UnityEngine.Tilemaps;
using System.IO;
using System.Linq;
namespace TilekinDesktop {
    public static class StudioImport {
        [System.Serializable] public class Data {
            public int size, frames, fps, spread;
            public uint seed;
            public bool random;
            public string view;
            public int[] timeline, lookup;
        }
        [MenuItem("Assets/Tilekin Desktop/Build palette from Terrain.json")]
        static void Run() { Build(AssetDatabase.GetAssetPath(Selection.activeObject)); }
        public static void Build(string path) {
            if(!path.EndsWith("/Terrain.json")) throw new System.ArgumentException("Select Terrain.json first.");
            string dir=Path.GetDirectoryName(path).Replace('\\','/')+"/";
            var d=JsonUtility.FromJson<Data>(File.ReadAllText(path));
            string image=dir+"Atlas.png";
            var ti=(TextureImporter)AssetImporter.GetAtPath(image);
            ti.textureType=TextureImporterType.Default;ti.textureCompression=TextureImporterCompression.Uncompressed;
            ti.filterMode=FilterMode.Point;ti.mipmapEnabled=false;ti.npotScale=TextureImporterNPOTScale.None;
            ti.maxTextureSize=8192;ti.SaveAndReimport();
            var tex=AssetDatabase.LoadAssetAtPath<Texture2D>(image);
            var sprites=new Sprite[64*d.frames];
            var root=new GameObject("Studio Palette",typeof(Grid));
            if(d.view=="iso") root.GetComponent<Grid>().cellLayout=GridLayout.CellLayout.Isometric;
            var child=new GameObject("Terrain",typeof(Tilemap),typeof(TilemapRenderer));
            child.transform.SetParent(root.transform,false);
            var map=child.GetComponent<Tilemap>();
            try {
                for(int k=-1;k<64;k++) {
                    string asset=dir+(k<0?"Brush":"Cell"+k)+".asset";
                    var t=AssetDatabase.LoadAssetAtPath<StudioTerrain>(asset);
                    if(!t) { t=ScriptableObject.CreateInstance<StudioTerrain>(); AssetDatabase.CreateAsset(t,asset); }
                    if(k<0) {
                        foreach(var s in AssetDatabase.LoadAllAssetsAtPath(asset).OfType<Sprite>()) Object.DestroyImmediate(s,true);
                        for(int i=0;i<sprites.Length;i++) {
                            var s=Sprite.Create(tex,new Rect(i%8*d.size,tex.height-(i/8+1)*d.size,d.size,d.size),new Vector2(.5f,.5f),d.size,0,SpriteMeshType.FullRect);
                            s.name="Tile"+i;AssetDatabase.AddObjectToAsset(s,asset);sprites[i]=s;
                        }
                    }
                    t.fixedIndex=k;t.atlas=sprites;t.timeline=d.timeline;t.lookup=d.lookup;t.fps=d.fps;
                    t.seed=d.seed;t.spread=d.spread;t.randomStart=d.random;EditorUtility.SetDirty(t);
                    map.SetTile(k<0?new Vector3Int(0,2,0):new Vector3Int(k%8,-k/8,0),t);
                }
                string palette=dir+"Studio Palette.prefab";
                AssetDatabase.SaveAssets();
                var prefab=PrefabUtility.SaveAsPrefabAsset(root,palette);
                if(!AssetDatabase.LoadAllAssetsAtPath(palette).OfType<GridPalette>().Any()) {
                    var gp=ScriptableObject.CreateInstance<GridPalette>();gp.name="Palette Settings";
                    AssetDatabase.AddObjectToAsset(gp,prefab);
                }
                AssetDatabase.SaveAssets();AssetDatabase.ImportAsset(palette);
            } finally { Object.DestroyImmediate(root); }
        }
    }
}
