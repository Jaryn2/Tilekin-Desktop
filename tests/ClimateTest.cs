// Run only in a disposable project containing the Desktop Unity export.
using UnityEditor;
using UnityEngine;
using UnityEngine.Tilemaps;
using TilekinDesktop;
using System.Linq;

public static class ClimateTest {
    static int ShapeCount(Sprite sprite){
#if UNITY_6000_7_OR_NEWER
        return sprite.GetPhysicsOutlineCount();
#else
        return sprite.GetPhysicsShapeCount();
#endif
    }
    public static void Run(){
        const string dir="Assets/Desktop/";
        StudioImport.Build(dir+"Terrain.json");
        var t=AssetDatabase.LoadAssetAtPath<StudioTerrain>(dir+"Brush.asset");
        var u=AssetDatabase.LoadAssetAtPath<StudioTerrain>(dir+"Cell1.asset");
        if(!t.world.trace || t.world.stamp.Length!=256 || !t.fixedFill || !u.fixedFill || t.phases.Length!=15*t.atlas.Length)
            throw new System.Exception("Invalid climate/variation data");
        var mapAsset=AssetDatabase.LoadAssetAtPath<GameObject>(dir+"Studio Map.prefab");
        if(!mapAsset||mapAsset.GetComponentsInChildren<Tilemap>().Length!=3||!mapAsset.GetComponentInChildren<StudioWorld>().brush)
            throw new System.Exception("Split map");
        var timing=new TileAnimationData();
        if(u.GetTileAnimationData(Vector3Int.zero,null,ref timing))throw new System.Exception("Active percentage");
        var root=new GameObject("Weather",typeof(Grid));
        var layer=new GameObject("Terrain",typeof(Tilemap));layer.transform.SetParent(root.transform);
        var map=layer.GetComponent<Tilemap>();map.SetTile(Vector3Int.zero,t);
        var world=layer.AddComponent<StudioWorld>();world.brush=t;world.Initialize();
        int steps=0,broken=0;world.Stepped+=p=>steps++;world.Broken+=p=>broken++;
        for(int j=0;j<16;j++){
            world.SetTime(j*15);
            var sprite=u.SpriteAt(1,world.Slot);
            if(world.Slot!=j || !sprite || (j!=0 && sprite.texture==u.atlas[1].texture) || map.GetSprite(Vector3Int.zero).texture!=sprite.texture)
                throw new System.Exception("Phase "+j);
        }
        world.Step(Vector3Int.zero);world.Hit(Vector3Int.zero,10);
        if(steps!=1||broken!=1||map.HasTile(Vector3Int.zero))throw new System.Exception("Step/hit callbacks");
        world.Repair(Vector3Int.zero);
        if(!map.HasTile(Vector3Int.zero))throw new System.Exception("Repair");
        var pixels=Enumerable.Repeat(new Color32(0,0,0,255),9).ToArray();pixels[4]=new Color32(0,0,0,0);
        if(StudioImport.Trace(pixels,3,0,0,3).Count!=4||!t.atlas.Any(s=>ShapeCount(s)>1))throw new System.Exception("Alpha trace");
        Object.DestroyImmediate(root);
        Debug.Log("STUDIO_CLIMATE_OK 16 phases, shape paths, fixed fills, events, break and repair");
    }
}
