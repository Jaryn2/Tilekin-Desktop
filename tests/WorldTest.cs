using UnityEngine;
using UnityEngine.Tilemaps;
using TilekinDesktop;
using UnityEditor;
using System.Collections.Generic;
using System.Linq;
public static class WorldTest {
 public static void Run(){
  const string path="Assets/Desktop/";
  StudioImport.Build(path+"Terrain.json");
  StudioAutoImport.Set(path+"Terrain.json",true);
  StudioAutoImport.Set(path+"Terrain.json",false);
  var brush=AssetDatabase.LoadAssetAtPath<StudioTerrain>(path+"Brush.asset");
  var obj=new GameObject("Grid",typeof(Grid));
  var layer=new GameObject("World",typeof(Tilemap));layer.transform.SetParent(obj.transform);
  var map=layer.GetComponent<Tilemap>();map.SetTile(Vector3Int.zero,brush);
  var script=layer.AddComponent<StudioWorld>();script.brush=brush;
  if(!script.enabled)throw new System.Exception("disabled");
  script.Initialize();
  if(!brush.world.contact||!brush.world.clock||!brush.world.destructible)throw new System.Exception("World settings missing");
  script.Step(Vector3Int.zero);if(!script.Active(Vector3Int.zero))throw new System.Exception("Contact not triggered");
  script.Hit(Vector3Int.zero);if(!map.HasTile(Vector3Int.zero))throw new System.Exception("Tile broke early");
  script.Hit(Vector3Int.zero);if(map.HasTile(Vector3Int.zero))throw new System.Exception("Tile did not break");
  script.Repair(Vector3Int.zero);if(!map.HasTile(Vector3Int.zero))throw new System.Exception("Repair failed");
  script.SetTime(0);var first=map.color;script.SetTime(30);if(map.color==first)throw new System.Exception("Day cycle failed");
  script.SetTime(60);if(map.color==first)throw new System.Exception("Season change failed");
  var points=new List<Vector2>();
#if UNITY_6000_7_OR_NEWER
  brush.atlas[0].GetPhysicsOutline(0,points);
#else
  brush.atlas[0].GetPhysicsShape(0,points);
#endif
  Debug.Log("STUDIO_COLLIDER "+string.Join(",",points));
  if(points.Count!=3||points.Any(pt=>Mathf.Abs(pt.x)>.51f||Mathf.Abs(pt.y)>.51f))throw new System.Exception("Bad polygon collider");
  Object.DestroyImmediate(obj);Debug.Log("STUDIO_WORLD_OK");
 }
}
