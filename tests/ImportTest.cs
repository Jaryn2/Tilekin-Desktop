// Use with a disposable copy of the Unity Tilekin runtime, without the Desktop importer.
using System;
using UnityEngine;
using System.IO;
using Tilekin;
public class ImportTest {
    [Serializable] public class Bundle { public Blueprint blueprint; public Patch map; }
    public static void Run(){
        string root=Environment.GetEnvironmentVariable("TILEKIN_TRANSFER_TEST")??"../new-bundle";
        foreach (string file in new[]{"Editable","Pixel copy"}) {
            var b=JsonUtility.FromJson<Bundle>(File.ReadAllText(Path.Combine(root,file+".json")));
            b.blueprint.Accept();
            if(b.map.paint.Length!=108) throw new Exception("Invalid map");
            var g=new Loom(b.blueprint);
            using(var stream=File.Create(Path.Combine(root,file+".rgba"))){
                for(int f=0;f<b.blueprint.Frames;++f){
                    var pixels=g.Sheet(f);
                    var data=new byte[pixels.Length*4];
                    for(int i=0;i<pixels.Length;i++){
                        int v=pixels[i];
                        if(v<0)continue;
                        data[4*i]=(byte)(v>>16);
                        data[4*i+1]=(byte)(v>>8);
                        data[4*i+2]=(byte)v;
                        data[4*i+3]=255;
                    }
                    stream.Write(data,0,data.Length);
                }
            }
            Debug.Log("TRANSFER_OK "+file+" frames "+b.blueprint.Frames+" parts "+b.blueprint.parts.Count);
        }
    }
}
