// In a disposable project only. Run with -batchmode -executeMethod SyncTest.Run without -quit.
using System;
using System.IO;
using System.Text.RegularExpressions;
using UnityEditor;
using UnityEngine;
using TilekinDesktop;
public static class SyncTest {
    const string Dir="Assets/Desktop/";
    const string Terrain=Dir+"Terrain.json";
    const string Revision=Dir+"StudioSync.json";
    static string original, marker;
    static double deadline;
    static int fps;
    public static void Run() {
        original=File.ReadAllText(Terrain);
        marker=File.Exists(Revision)?File.ReadAllText(Revision):null;
        StudioAutoImport.Set(Terrain,true);
        fps=AssetDatabase.LoadAssetAtPath<StudioTerrain>(Dir+"Brush.asset").fps==9?10:9;
        File.WriteAllText(Terrain,Regex.Replace(original,"\"fps\"\\s*:\\s*[0-9]+","\"fps\":"+fps));
        File.WriteAllText(Revision,"{\"revision\":\""+Guid.NewGuid()+"\"}");
        deadline=EditorApplication.timeSinceStartup+25;
        EditorApplication.update+=Check;
        AssetDatabase.ImportAsset(Revision,ImportAssetOptions.ForceSynchronousImport);
    }
    static void Check(){
        bool ok=AssetDatabase.LoadAssetAtPath<StudioTerrain>(Dir+"Brush.asset").fps==fps;
        if(!ok&&EditorApplication.timeSinceStartup<deadline)return;
        EditorApplication.update-=Check;
        StudioAutoImport.Set(Terrain,false);
        File.WriteAllText(Terrain,original);
        if(marker==null) AssetDatabase.DeleteAsset(Revision);else File.WriteAllText(Revision,marker);
        StudioImport.Build(Terrain);
        if(ok)Debug.Log("STUDIO_SYNC_OK "+fps);
        else Debug.LogError("StudioSync marker did not refresh the brush");
        EditorApplication.Exit(ok?0:1);
    }
}
