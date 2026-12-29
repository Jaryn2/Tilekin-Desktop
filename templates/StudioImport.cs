using UnityEditor.U2D.Sprites;
using System.Collections.Generic;
using UnityEditor;
using UnityEngine;
using UnityEngine.Tilemaps;
using System.IO;
using System.Linq;
namespace TilekinDesktop {
    public static class StudioImport {
        [System.Serializable] public class Data {
            public int size, ppu, frames, fps, spread, w, h, active=100;
            public int[] ids;
            public bool split;
            public uint seed;
            public bool flow;
            public int flowX, flowY, phase, delay, playChance=100;
            public bool random, vary=true;
            public string view;
            public int[] timeline, lookup, shapes, weights, hollow, automatic;
            public int collision, rules, patch, offset;
            public bool freeze, fixedFill, only, diagonal, separate, useHollow;
            public StudioCondition[] custom;
            public Transitions junction;
            public WorldSettings world;
            public float[] polygon;
        }
        [MenuItem("Assets/Tilekin Desktop/Build palette from Terrain.json")]
        static void Run() { Build(AssetDatabase.GetAssetPath(Selection.activeObject)); }
        [MenuItem("Assets/Tilekin Desktop/Append to selected palette")]
        static void Append(){
            var paths=Selection.objects.Select(AssetDatabase.GetAssetPath).ToArray();
            string json=paths.FirstOrDefault(x=>x.EndsWith("/Terrain.json"));
            string dest=paths.FirstOrDefault(x=>x.StartsWith("Assets/") && x.EndsWith(".prefab") && AssetDatabase.LoadAllAssetsAtPath(x).OfType<GridPalette>().Any());
            if(json==null||dest==null||Path.GetDirectoryName(json)==Path.GetDirectoryName(dest))throw new System.ArgumentException("Select Terrain.json and an existing palette prefab in another Assets folder.");
            if(!EditorUtility.DisplayDialog("Append Tilekin set?","Adds a copy below existing palette tiles. Save a backup first.","Append","Cancel"))return;
            AppendTo(json,dest);
        }
        public static void AppendTo(string json,string dest){
            Build(json);
            var source=AssetDatabase.LoadAssetAtPath<GameObject>(Path.GetDirectoryName(json).Replace('\\','/')+"/Studio Palette.prefab");
            var root=PrefabUtility.LoadPrefabContents(dest);
            try{
                var map=root.GetComponentInChildren<Tilemap>();
                var from=source.GetComponentInChildren<Tilemap>();
                if(!map||root.GetComponent<Grid>().cellLayout!=source.GetComponent<Grid>().cellLayout)throw new System.ArgumentException("Choose a palette with the same grid layout.");
                int delta=map.cellBounds.yMin-from.cellBounds.yMax-1;
                foreach(var pos in from.cellBounds.allPositionsWithin)if(from.HasTile(pos))map.SetTile(pos+new Vector3Int(0,delta,0),from.GetTile(pos));
                PrefabUtility.SaveAsPrefabAsset(root,dest);
            }finally{PrefabUtility.UnloadPrefabContents(root);}
        }
        [MenuItem("Assets/Tilekin Desktop/Build standard static palette")]
        static void Standard() { BuildStandard(AssetDatabase.GetAssetPath(Selection.activeObject)); }
        public static void Build(string path) { Create(path,false); }
        public static string BuildStandard(string path) { return Create(path,true); }
        // Coalesce vertical runs of identical spans. Cutouts and separate islands survive.
        public static List<Vector2[]> Trace(Color32[] pixels,int stride,int left,int bottom,int n) {
            var paths=new List<Vector2[]>();var prior=new Dictionary<int,Vector2[]>();
            float half=n*.5f;
            for(int y=0;y<n;y++){
                var next=new Dictionary<int,Vector2[]>();
                int start=left+(bottom+y)*stride;
                for(int x=0;x<n;){
                    if(pixels[start+x].a<128){x++;continue;}
                    int l=x;
                    while(x<n && pixels[start+x].a>=128)x++;
                    int key=l*(n+1)+x;
                    if(!prior.TryGetValue(key,out var rect)){
                        rect=new[]{new Vector2(l-half,y-half),new Vector2(x-half,y-half),Vector2.zero,Vector2.zero};
                        paths.Add(rect);
                    }
                    rect[2]=new Vector2(x-half,y+1-half);
                    rect[3]=new Vector2(l-half,y+1-half);
                    next[key]=rect;
                }
                prior=next;
            }
            return paths;
        }
        static Sprite[] Slice(string image,Data d) {
            var ti=(TextureImporter)AssetImporter.GetAtPath(image);
            if(!ti||d.frames<1||d.frames>16||d.size<8||d.size>64)throw new System.ArgumentException("Invalid Tilekin atlas.");
            ti.textureType=TextureImporterType.Sprite;ti.spriteImportMode=SpriteImportMode.Multiple;
            ti.spritePixelsPerUnit=d.ppu>0?d.ppu:d.size;ti.textureCompression=TextureImporterCompression.Uncompressed;
            ti.filterMode=FilterMode.Point;ti.mipmapEnabled=false;ti.npotScale=TextureImporterNPOTScale.None;
            ti.maxTextureSize=8192;
            var factories=new SpriteDataProviderFactories();factories.Init();
            var provider=factories.GetSpriteEditorDataProviderFromObject(ti);provider.InitSpriteEditorDataProvider();
            var old=provider.GetSpriteRects().GroupBy(r=>r.name).ToDictionary(g=>g.Key,g=>g.First().spriteID);
            var rects=new List<SpriteRect>();
            for(int i=0;i<64*d.frames;i++){
                string name="Tile"+i;
                var rect=new SpriteRect{name=name,spriteID=old.TryGetValue(name,out var id)?id:GUID.Generate(),
                   rect=new Rect(i%8*d.size,(8*d.frames-1-i/8)*d.size,d.size,d.size),
                   alignment=SpriteAlignment.Center,pivot=Vector2.one*.5f};
                rects.Add(rect);
            }
            provider.SetSpriteRects(rects.ToArray());
            provider.GetDataProvider<ISpriteNameFileIdDataProvider>().SetNameFileIdPairs(rects.Select(r=>new SpriteNameFileIdPair(r.name,r.spriteID)));
            var physics=provider.GetDataProvider<ISpritePhysicsOutlineDataProvider>();
            var paths=new List<Vector2[]>();
            if(d.polygon!=null&&d.polygon.Length>=6&&d.polygon.Length<=64&&d.polygon.Length%2==0){
                var points=new Vector2[d.polygon.Length/2];
                for(int i=0;i<points.Length;i++)points[i]=new Vector2(d.polygon[2*i]-.5f,d.polygon[2*i+1]-.5f)*d.size;
                paths.Add(points);
            }
            Color32[] pixels=null;
            if(d.world!=null && d.world.trace){
                var source=new Texture2D(2,2);
                try {
                    if(!source.LoadImage(File.ReadAllBytes(image)) || source.width!=8*d.size || source.height!=8*d.size*d.frames)
                        throw new IOException("Unexpected terrain atlas dimensions.");
                    pixels=source.GetPixels32();
                } finally {Object.DestroyImmediate(source);}
            }
            for(int i=0;i<rects.Count;i++){
                int k=i%64;
                bool inherit=d.shapes==null||k>=d.shapes.Length||d.shapes[k]==0;
                var shape=k<56&&inherit?paths:new List<Vector2[]>();
                if(pixels!=null && (inherit && k<56 || !inherit && d.shapes[k]==3))
                    shape=Trace(pixels,8*d.size,(int)rects[i].rect.x,(int)rects[i].rect.y,d.size);
                physics.SetOutlines(rects[i].spriteID,shape);
            }
            provider.Apply();ti.SaveAndReimport();
            var sprites=AssetDatabase.LoadAllAssetsAtPath(image).OfType<Sprite>().ToDictionary(s=>s.name);
            return rects.Select(r=>sprites[r.name]).ToArray();
        }
        static string Create(string path,bool standard) {
            if(!path.EndsWith("/Terrain.json")) throw new System.ArgumentException("Select Terrain.json first.");
            string dir=Path.GetDirectoryName(path).Replace('\\','/')+"/";
            var d=JsonUtility.FromJson<Data>(File.ReadAllText(path));
            string image=dir+"Atlas.png";
            if(standard) {
                string folder=AssetDatabase.GenerateUniqueAssetPath(dir+"Standard Tiles");
                string guid=AssetDatabase.CreateFolder(dir.TrimEnd('/'),Path.GetFileName(folder));
                if(string.IsNullOrEmpty(guid))throw new IOException("Could not create the Standard Tiles folder.");
                dir=AssetDatabase.GUIDToAssetPath(guid)+"/";
                if(!AssetDatabase.CopyAsset(image,dir+"Atlas.png"))throw new IOException("Could not copy Atlas.png.");
                image=dir+"Atlas.png";
            }
            var sprites=Slice(image,d);
            if(d.world!=null&&d.world.trace)d.collision=2;
            var bank=new List<Sprite>();
            if(!standard && d.world!=null && d.world.seasonArt){
                for(int phase=1;phase<16;phase++)bank.AddRange(Slice(dir+"Seasons/Phase"+phase.ToString("00")+".png",d));
            }
            StudioTerrain familyRoot=null;
            var root=new GameObject("Studio Palette",typeof(Grid));
            if(d.view=="iso") root.GetComponent<Grid>().cellLayout=GridLayout.CellLayout.Isometric;
            var child=new GameObject("Terrain",typeof(Tilemap),typeof(TilemapRenderer));
            child.transform.SetParent(root.transform,false);
            var map=child.GetComponent<Tilemap>();
            try {
                for(int k=standard?0:-1;k<64;k++) {
                    string asset=dir+(k<0?"Brush":"Cell"+k)+".asset";
                    if(standard) {
                        var tile=ScriptableObject.CreateInstance<Tile>();
                        AssetDatabase.CreateAsset(tile,asset);
                        int frame=d.timeline?.Length>0?d.timeline[0]:0;
                        tile.sprite=sprites[frame*64+k];
                        int shape=d.shapes!=null&&k<d.shapes.Length?d.shapes[k]:0;
                        int mode=shape==0?(k<56?d.collision:0):shape-1;
                        tile.colliderType=mode==2?Tile.ColliderType.Sprite:mode==1?Tile.ColliderType.Grid:Tile.ColliderType.None;
                        EditorUtility.SetDirty(tile);
                        Place(map,tile,d,k);
                        continue;
                    }
                    var t=AssetDatabase.LoadAssetAtPath<StudioTerrain>(asset);
                    if(!t) { t=ScriptableObject.CreateInstance<StudioTerrain>(); AssetDatabase.CreateAsset(t,asset); }
                    if(k<0) {
                        foreach(var s in AssetDatabase.LoadAllAssetsAtPath(asset).OfType<Sprite>()) Object.DestroyImmediate(s,true);
                    }
                    if(k<0)familyRoot=t;
                    t.family=familyRoot;
                    t.phases=k<0?bank.ToArray():System.Array.Empty<Sprite>();
                    t.fixedIndex=k;t.atlas=sprites;t.timeline=d.timeline;t.lookup=d.lookup;t.fps=d.fps;
                    t.world=d.world;t.flow=d.flow;t.flowX=d.flowX;t.flowY=d.flowY;t.phase=d.phase;t.delay=d.delay;t.playChance=d.playChance;t.active=d.active;
                    t.seed=d.seed;t.spread=d.spread;t.randomStart=d.random;
                    t.collision=d.collision;t.shapes=d.shapes;t.weights=d.weights;
                    t.separate=d.separate;t.diagonal=d.diagonal;t.patch=d.patch;t.offset=d.offset;
                    t.custom=d.rules==0?null:d.custom;t.freeze=d.freeze;t.fixedFill=!d.vary||(d.rules!=0&&d.fixedFill);t.only=d.rules!=0&&d.only;
                    EditorUtility.SetDirty(t);
                    if(k<0) {
                        map.SetTile(new Vector3Int(0,2,0),t);
                        if(d.rules!=0) {
                            string rulePath=dir+"Rules.asset";
                            var rules=AssetDatabase.LoadAssetAtPath<StudioTerrain>(rulePath);
                            if(!rules) { rules=ScriptableObject.CreateInstance<StudioTerrain>();AssetDatabase.CreateAsset(rules,rulePath); }
                            EditorUtility.CopySerialized(t,rules);rules.name="Rules";rules.phases=System.Array.Empty<Sprite>();EditorUtility.SetDirty(rules);
                            map.SetTile(new Vector3Int(2,2,0),rules);
                            if(d.automatic!=null && d.automatic.Length==256) {
                                t.lookup=d.automatic;t.custom=null;t.freeze=false;t.fixedFill=!d.vary;t.only=false;
                            }
                        }
                    } else Place(map,t,d,k);
                }
                if(!standard && d.junction?.surfaces?.Length>=2) {
                    var family=AssetDatabase.LoadAssetAtPath<StudioTerrain>(dir+"Brush.asset");
                    for(int i=0;i<d.junction.surfaces.Length;i++){
                        string asset=dir+"Surface"+i+".asset";
                        var brush=AssetDatabase.LoadAssetAtPath<StudioJunction>(asset);
                        if(!brush){brush=ScriptableObject.CreateInstance<StudioJunction>();AssetDatabase.CreateAsset(brush,asset);}
                        brush.ClearCache();brush.family=family;brush.settings=d.junction;brush.size=d.size;brush.material=i;
                        EditorUtility.SetDirty(brush);map.SetTile(new Vector3Int(i,4,0),brush);
                    }
                }
                if(!standard && d.split)BuildMap(dir,d,familyRoot);
                string palette=dir+"Studio Palette.prefab";
                AssetDatabase.SaveAssets();
                var prefab=PrefabUtility.SaveAsPrefabAsset(root,palette);
                if(!AssetDatabase.LoadAllAssetsAtPath(palette).OfType<GridPalette>().Any()) {
                    var gp=ScriptableObject.CreateInstance<GridPalette>();gp.name="Palette Settings";
                    AssetDatabase.AddObjectToAsset(gp,prefab);
                }
                AssetDatabase.SaveAssets();AssetDatabase.ImportAsset(palette);return palette;
            } finally { Object.DestroyImmediate(root); }
        }
        static void BuildMap(string dir,Data d,StudioTerrain brush){
            if(d.w<1||d.h<1||d.w>128||d.h>128||d.ids?.Length!=d.w*d.h||d.ids.Any(k=>k<0||k>=64))
                throw new IOException("Invalid sample map.");
            var grid=new GameObject("Studio Map",typeof(Grid));
            try{
                if(d.view=="iso")grid.GetComponent<Grid>().cellLayout=GridLayout.CellLayout.Isometric;
                Tilemap Layer(string name,int order){
                    var obj=new GameObject(name,typeof(Tilemap),typeof(TilemapRenderer));
                    obj.transform.SetParent(grid.transform,false);
                    obj.GetComponent<TilemapRenderer>().sortingOrder=order;
                    return obj.GetComponent<Tilemap>();
                }
                var back=Layer("Background",-1);
                var front=Layer("Terrain",0);
                Layer("Details",1);
                var ground=Enumerable.Range(56,8).Select(k=>AssetDatabase.LoadAssetAtPath<StudioTerrain>(dir+"Cell"+k+".asset")).ToArray();
                var tile=d.rules!=0?AssetDatabase.LoadAssetAtPath<StudioTerrain>(dir+"Rules.asset"):brush;
                for(int i=0;i<d.ids.Length;i++){
                    var p=new Vector3Int(i%d.w,d.h-1-i/d.w,0);
                    back.SetTile(p,ground[StudioTerrain.Hash(p.x,p.y,d.seed)%8]);
                    if(d.ids[i]<56)front.SetTile(p,tile);
                }
                front.gameObject.AddComponent<StudioWorld>().brush=brush;
                PrefabUtility.SaveAsPrefabAsset(grid,dir+"Studio Map.prefab");
            }finally{Object.DestroyImmediate(grid);}
        }
        static void Place(Tilemap map,TileBase tile,Data d,int k) {
            if(d.useHollow && d.hollow?.Length==160) {
                for(int slot=0;slot<160;slot++)if(d.hollow[slot]==k)map.SetTile(new Vector3Int(slot%20,-slot/20,0),tile);
            } else map.SetTile(new Vector3Int(k%8,-k/8,0),tile);
        }
    }
}
