using System;
using System.IO;
using UnityEditor;
using UnityEngine;
using UnityEngine.Tilemaps;
using TilekinDesktop;
using System.Linq;
public static class Check {
 public static void Run(){
 string path="Assets/Desktop/";
 string id=null;
 for(int i=0;i<2;i++){
  StudioImport.Build(path+"Terrain.json");
  string guid=AssetDatabase.AssetPathToGUID(path+"Brush.asset");
  if(i==1&&guid!=id)throw new Exception("GUID changed");id=guid;
  var brush=AssetDatabase.LoadAssetAtPath<StudioTerrain>(path+"Brush.asset");
  var grid=AssetDatabase.LoadAssetAtPath<GameObject>(path+"Studio Palette.prefab");
  var map=grid.GetComponentInChildren<Tilemap>();
  if(!AssetDatabase.LoadAllAssetsAtPath(path+"Studio Palette.prefab").OfType<GridPalette>().Any()||!map||map.GetTile(new Vector3Int(0,2,0))!=brush||brush.atlas.Length!=256||brush.atlas.Any(s=>!s)||brush.lookup.Length!=256)throw new Exception("Bad palette");
  var cell=AssetDatabase.LoadAssetAtPath<StudioTerrain>(path+"Cell46.asset");
  var timing=new TileAnimationData();
  if(!cell.GetTileAnimationData(Vector3Int.zero,null,ref timing)||timing.animatedSprites.Length!=4||timing.animationSpeed<=0)throw new Exception("Missing tile animation");
  var trial=UnityEngine.Object.Instantiate(cell);trial.flow=true;trial.flowX=-1;trial.flowY=0;trial.phase=1;trial.delay=0;trial.playChance=0;
  if(!trial.GetTileAnimationData(Vector3Int.right,null,ref timing)||timing.animatedSprites.Length!=20||timing.animatedSprites[0]!=cell.atlas[46])throw new Exception("Unexpected phase or pauses");
  UnityEngine.Object.DestroyImmediate(trial);
  Debug.Log("STUDIO_ANIMATION_OK");
  var temp=new GameObject("Test",typeof(Grid));
  var layer=new GameObject("Layer",typeof(Tilemap));layer.transform.SetParent(temp.transform);
  var live=layer.GetComponent<Tilemap>();live.SetTile(Vector3Int.zero,brush);live.SetTile(Vector3Int.right,brush);
  live.RefreshAllTiles();
  if(live.GetSprite(Vector3Int.zero)!=brush.atlas[brush.lookup[4]])throw new Exception("Adjacency failed");
  UnityEngine.Object.DestroyImmediate(temp);
  Debug.Log("STUDIO_CHECK_OK "+i+" "+guid);
 }
 string json=path+"Terrain.json";
 string standard=StudioImport.BuildStandard(json);
 string copy=AssetDatabase.GenerateUniqueAssetPath("Assets/Append Test.prefab");
 string old=File.ReadAllText(json);
 try {
  var first=AssetDatabase.LoadAssetAtPath<GameObject>(standard).GetComponentInChildren<Tilemap>();
  if(!(first.GetTile(Vector3Int.zero) is Tile tile)||!tile.sprite||AssetDatabase.GetDependencies(standard).Any(f=>f.EndsWith("StudioTerrain.cs")))throw new Exception("Standard palette depends on custom runtime or has no tile");
  if(!AssetDatabase.CopyAsset(standard,copy))throw new Exception("Copy failed");
  StudioImport.AppendTo(json,copy);
  var appended=AssetDatabase.LoadAssetAtPath<GameObject>(copy).GetComponentInChildren<Tilemap>();
  int count=0;foreach(var pos in appended.cellBounds.allPositionsWithin)if(appended.HasTile(pos))count++;
  if(count<129||!AssetDatabase.LoadAllAssetsAtPath(copy).OfType<GridPalette>().Any())throw new Exception("Append failed "+count);
  var d=JsonUtility.FromJson<StudioImport.Data>(old);d.rules=1;d.useHollow=true;
  d.junction=new Transitions{
    surfaces=new[]{new Surface{pixels=new int[d.size*d.size]},new Surface{pixels=Enumerable.Repeat(0xffffff,d.size*d.size).ToArray()}},
    pairs=new[]{new Join{a=0,b=1,width=2,amount=100,edge=5}}
  };
  d.custom=new[]{new StudioCondition{required=4,piece=17,collision=2,still=true}};
  File.WriteAllText(json,JsonUtility.ToJson(d));
  StudioImport.Build(json);
  var rules=AssetDatabase.LoadAssetAtPath<StudioTerrain>(path+"Rules.asset");
  var temp=new GameObject("Grid",typeof(Grid));
  var layer=new GameObject("Map",typeof(Tilemap));layer.transform.SetParent(temp.transform);
  var live=layer.GetComponent<Tilemap>();live.SetTile(Vector3Int.zero,rules);live.SetTile(Vector3Int.right,rules);live.RefreshAllTiles();
  if(live.GetSprite(Vector3Int.zero)!=rules.atlas[17] || live.GetColliderType(Vector3Int.zero)!=Tile.ColliderType.Grid)throw new Exception("Custom rule failed");
  var left=AssetDatabase.LoadAssetAtPath<StudioJunction>(path+"Surface0.asset");
  var right=AssetDatabase.LoadAssetAtPath<StudioJunction>(path+"Surface1.asset");
  live.SetTile(Vector3Int.zero,left);live.SetTile(Vector3Int.right,right);live.RefreshAllTiles();
  var tex=live.GetSprite(Vector3Int.zero).texture;
  if(tex.GetPixel(d.size-1,2).r<.98f||tex.GetPixel(d.size-3,2).r>.02f)throw new Exception("Surface transition failed");
  UnityEngine.Object.DestroyImmediate(temp);
  Debug.Log("STUDIO_JUNCTION_OK");
  Debug.Log("STUDIO_STATIC_APPEND_RULES_OK "+count);
 } finally {
  File.WriteAllText(json,old);AssetDatabase.DeleteAsset(copy);AssetDatabase.DeleteAsset(Path.GetDirectoryName(standard));StudioImport.Build(json);
 }
 }
}
