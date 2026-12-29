using System.Collections.Generic;
using UnityEngine;
using TilekinDesktop;
using UnityEditor;
public static class ReloadCheck {
 public static void Run(){
 var a=AssetDatabase.LoadAssetAtPath<StudioTerrain>("Assets/Desktop/Brush.asset");
 var points=new List<Vector2>();
#if UNITY_6000_7_OR_NEWER
 a.atlas[0].GetPhysicsOutline(0,points);
#else
 a.atlas[0].GetPhysicsShape(0,points);
#endif
 if(points.Count!=3)throw new System.Exception("Lost polygon");
 Debug.Log("RELOADED_POLYGON "+string.Join(",",points));
 }
}
