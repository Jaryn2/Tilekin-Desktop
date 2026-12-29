using UnityEditor;
using UnityEngine;
using UnityEngine.Tilemaps;
using TilekinDesktop;
public static class TideTest {
 public static void Run(){
  var dir="Assets/Desktop/";
  StudioImport.Build(dir+"Terrain.json");
  var map=AssetDatabase.LoadAssetAtPath<GameObject>(dir+"Studio Palette.prefab").GetComponentInChildren<Tilemap>();
  var a=map.GetTile<StudioJunction>(new Vector3Int(0,4,0));
  var b=map.GetTile<StudioJunction>(new Vector3Int(1,4,0));
  var c=map.GetTile<StudioJunction>(new Vector3Int(2,4,0));
  if(!a||!b||!c)throw new System.Exception("Missing surface brush");
  var texture=new Texture2D(2,2,TextureFormat.RGBA32,false);
  texture.LoadImage(System.IO.File.ReadAllBytes(dir+"Transitions.png"));
  var parent=new GameObject("Grid",typeof(Grid));
  var root=new GameObject("Preview",typeof(Tilemap));root.transform.SetParent(parent.transform);
  var live=root.GetComponent<Tilemap>();
  var ids="0000000001110001222100122100012221000111000000000";
  for(int i=0;i<49;i++)live.SetTile(new Vector3Int(i%7,-i/7,0),new[]{a,b,c}[ids[i]-'0']);
  live.RefreshAllTiles();
  var expected=texture.GetPixels32();
  for(int i=0;i<49;i++){
   var pos=new Vector3Int(i%7,-i/7,0);var tile=live.GetSprite(pos).texture.GetPixels32();
   for(int y=0;y<16;y++)for(int x=0;x<16;x++){
    if(!tile[y*16+x].Equals(expected[((6-i/7)*16+y)*112+i%7*16+x]))throw new System.Exception("Pixel mismatch "+i+" "+x+" "+y);
   }
  }
  Object.DestroyImmediate(parent);
  Debug.Log("TIDEPOOL_PIXELS_OK");
 }
}
