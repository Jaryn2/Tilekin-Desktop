using System.IO;
using UnityEditor;
using UnityEngine;

namespace TilekinDesktop {
    public sealed class StudioAutoImport : AssetPostprocessor {
        const string Label="Assets/Tilekin Desktop/Automatically rebuild this export";
        static string Key(string path)=> "Tilekin.Sync."+Application.dataPath+"/"+path;
        static string Selected()=>AssetDatabase.GetAssetPath(Selection.activeObject);
        [MenuItem(Label,true)]
        static bool CanEnable(){
            var p=Selected();
            Menu.SetChecked(Label,SessionState.GetBool(Key(p),false));
            return p.StartsWith("Assets/")&&p.EndsWith("/Terrain.json");
        }
        [MenuItem(Label)]
        static void Toggle(){
            var p=Selected();
            Set(p,!SessionState.GetBool(Key(p),false));
        }
        public static void Set(string p,bool state){
            SessionState.SetBool(Key(p),state);
            if(state)StudioImport.Build(p);
        }
        static void OnPostprocessAllAssets(string[] imported,string[] deleted,string[] moved,string[] previous){
            foreach(var file in imported){
                if(!file.StartsWith("Assets/")||!file.EndsWith("/StudioSync.json"))continue;
                var p=Path.GetDirectoryName(file).Replace('\\','/')+"/Terrain.json";
                if(SessionState.GetBool(Key(p),false))EditorApplication.delayCall+=()=>{
                    if(File.Exists(p)&&SessionState.GetBool(Key(p),false))StudioImport.Build(p);
                };
            }
        }
    }
}
