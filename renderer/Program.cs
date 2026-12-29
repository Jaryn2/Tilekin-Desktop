// Desktop-only native helper. It receives a design on stdin and has no project or file access.
using System;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;
using Tilekin;

[JsonSourceGenerationOptions(IncludeFields=true,IgnoreReadOnlyProperties=true)]
[JsonSerializable(typeof(Blueprint))]
[JsonSerializable(typeof(Part))]
[JsonSerializable(typeof(string[]))]
[JsonSerializable(typeof(int[]))]
partial class Fields : JsonSerializerContext {}

static class Program {
    static void Catalog(){
        using var writer=new Utf8JsonWriter(Console.OpenStandardOutput());
        writer.WriteStartObject();
        void Labels(string name,string[] labels){
            writer.WritePropertyName(name);
            JsonSerializer.Serialize(writer,labels,Fields.Default.StringArray);
        }
        Labels("types",Enum.GetNames<PartType>());
        Labels("biomes",Library.Biomes);
        Labels("styles",Enum.GetNames<Style>());
        Labels("effects",Library.Effects);
        Labels("blends",Enum.GetNames<LayerBlend>());
        Labels("zones",Enum.GetNames<Placement>());
        writer.WriteStartArray("parts");
        foreach(var kind in Enum.GetValues<PartType>()){
            writer.WriteStartObject();
            string[] options=Library.Options(kind);
            Labels("options",options);
            writer.WritePropertyName("initial");
            JsonSerializer.Serialize(writer,Library.New(kind),Fields.Default.Part);
            writer.WriteStartArray("ramps");
            for(int i=0;i<Math.Max(1,options.Length);i++)
                JsonSerializer.Serialize(writer,Library.New(kind,i).colors,Fields.Default.Int32Array);
            writer.WriteEndArray();
            writer.WriteEndObject();
        }
        writer.WriteEndArray();
        writer.WriteEndObject();
    }
    static int Main(string[] args){
        try{
            if(args.Length==1&&args[0]=="catalog"){Catalog();return 0;}
            if(args.Length==2){
                int index=int.Parse(args[1]);
                Blueprint design=args[0] switch{
                    "preset"=>Library.Preset(index),
                    "template"=>Library.StyleSet((Style)index),
                    "kit"=>Library.Kit(index/37,index%37),
                    "blank"=>ArtDirection.Blank(index),
                    _=>throw new ArgumentException("Unknown starting set")
                };
                Console.Write(JsonSerializer.Serialize(design,Fields.Default.Blueprint));return 0;
            }
            if(args.Length==1 && args[0]=="normalize"){
                var model=JsonSerializer.Deserialize(Console.OpenStandardInput(),Fields.Default.Blueprint);
                model.Accept();
                Console.Write(JsonSerializer.Serialize(model,Fields.Default.Blueprint));return 0;
            }
            if(args.Length!=3||args[0]!="render")throw new ArgumentException("Choose a render command.");
            var d=JsonSerializer.Deserialize(Console.OpenStandardInput(),Fields.Default.Blueprint);
            d.Accept();
            if(d.parts.Count>128 || d.tools.locks.Count>1024 || d.edits.Count>1040)
                throw new ArgumentException("Reduce the number of layers or overrides.");
            var g=new Loom(d,(Season)int.Parse(args[1]),(LightPhase)int.Parse(args[2]));
            using var output=Console.OpenStandardOutput();
            var data=new byte[d.size*d.size*256];
            for(int f=0;f<d.Frames;f++){
                var a=g.Sheet(f);
                for(int j=0;j<a.Length;j++){
                    int v=a[j],i=j*4;
                    if(v<0){data[i]=data[i+1]=data[i+2]=data[i+3]=0;continue;}
                    data[i]=(byte)(v>>16);data[i+1]=(byte)(v>>8);data[i+2]=(byte)v;data[i+3]=255;
                }
                output.Write(data);
            }
            return 0;
        }catch(Exception e){Console.Error.WriteLine(e.Message);return 1;}
    }
}
