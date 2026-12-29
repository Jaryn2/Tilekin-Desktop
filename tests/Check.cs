using System;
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
  var temp=new GameObject("Test",typeof(Grid));
  var layer=new GameObject("Layer",typeof(Tilemap));layer.transform.SetParent(temp.transform);
  var live=layer.GetComponent<Tilemap>();live.SetTile(Vector3Int.zero,brush);live.SetTile(Vector3Int.right,brush);
  live.RefreshAllTiles();
  if(live.GetSprite(Vector3Int.zero)!=brush.atlas[brush.lookup[4]])throw new Exception("Adjacency failed");
  UnityEngine.Object.DestroyImmediate(temp);
  Debug.Log("STUDIO_CHECK_OK "+i+" "+guid);
 }
 }
}
