using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Tilemaps;

namespace TilekinDesktop {
    public interface ITerrainVisitor { void OnSurface(float movement,float damage,bool climbing,bool ice); }
    [System.Serializable] public class WorldSettings {
        public bool seasonArt,trace,spreadGrowth,propTop,propFlip;
        public int bend,windSpeed=100,wind,buildup,growth,corruption,snow,patchHue,patchSat,patchLight,patch,propSize,spacing,chance,stampSize;
        public int[] stamp;
        public int season,phaseLight,dayLength=60,regrow=4,duration=800,damageStages=1;
        public bool contact,clock,seasons,repairTime,destructible,frozen,footprints,ripples;
        public float movement=1,friction=.4f,damage;
        public bool ladder,oneWay;
        public string footstep;
    }
    [RequireComponent(typeof(Tilemap))]
    public sealed class StudioWorld : MonoBehaviour {
        public StudioTerrain brush;
        public Transform actor;
        public Vector3 footOffset;
        public UnityEngine.Events.UnityEvent onStep=new UnityEngine.Events.UnityEvent();
        public GameObject stepParticles;
        public PhysicsMaterial2D surfaceMaterial;
        public bool autoStep=true;
        [Min(0)] public float stepInterval=.16f;
        public event System.Action<Vector3Int> Stepped, Broken;
        public int Slot {get;private set;}
        public bool Owns(StudioTerrain t)=>t && (!brush || t==brush || t.family==brush);
        public StudioTerrain At(Vector3 position)=>map.GetTile<StudioTerrain>(map.WorldToCell(position));
        float lastStep=-10,nextWeather;
        TilemapCollider2D surface;
        PhysicsMaterial2D ice,previous;
        Sprite stamp;
        Texture2D texture;
        readonly List<SpriteRenderer> props=new List<SpriteRenderer>();
        readonly Dictionary<Vector3Int,Color> climate=new Dictionary<Vector3Int,Color>();
        void Climate(){
            var d=Settings;
            if(!brush || (!d.spreadGrowth && d.buildup==0 && (d.stamp==null||d.stamp.Length==0)))return;
            if(!stamp && d.stampSize>0 && d.stamp?.Length==d.stampSize*d.stampSize){
                int n=d.stampSize;
                texture=new Texture2D(n,n,TextureFormat.RGBA32,false){filterMode=FilterMode.Point};
                for(int i=0;i<d.stamp.Length;i++){
                    int c=d.stamp[i];
                    texture.SetPixel(i%n,n-1-i/n,c<0?Color.clear:new Color32((byte)(c>>16),(byte)(c>>8),(byte)c,255));
                }
                texture.Apply(false,true);
                stamp=Sprite.Create(texture,new Rect(0,0,n,n),new Vector2(.5f,0),n);
            }
            int used=0;
            var center=actor?map.WorldToCell(actor.position):Vector3Int.FloorToInt(map.cellBounds.center);
            int step=Mathf.Max(1,d.propSize+d.spacing);
            foreach(var entry in climate)if(!active.ContainsKey(entry.Key)&&!hits.ContainsKey(entry.Key)&&Owns(map.GetTile<StudioTerrain>(entry.Key)))map.SetColor(entry.Key,entry.Value);
            climate.Clear();
            for(int y=-12;y<=12;y++)for(int x=-12;x<=12;x++){
                var p=center+new Vector3Int(x,y,0);
                if(!Owns(map.GetTile<StudioTerrain>(p)))continue;
                if(stamp && (!d.propTop||!Owns(map.GetTile<StudioTerrain>(p+Vector3Int.up))) && p.x%step==0 && p.y%step==0 && StudioTerrain.Hash(p.x,p.y,brush.seed^879u)%100<d.chance){
                    if(used==props.Count){
                        var go=new GameObject("Tilekin prop",typeof(SpriteRenderer));go.transform.SetParent(transform,false);
                        var r=go.GetComponent<SpriteRenderer>();r.sprite=stamp;r.sortingOrder=1;props.Add(r);
                    }
                    var view=props[used++];view.enabled=true;view.transform.position=map.GetCellCenterWorld(p);
                    view.flipX=d.propFlip && StudioTerrain.Hash(p.x,p.y,brush.seed^879u)%2==1;
                    view.transform.localScale=Vector3.one*d.propSize;
                    float sway=Mathf.Sin(elapsed*d.windSpeed*.01f+p.x*.48f)*d.wind*.06f;
                    view.transform.localRotation=Quaternion.Euler(0,0,sway+(d.bend!=0 && Active(p)?20:0));
                }
                if(active.ContainsKey(p)||hits.ContainsKey(p))continue;
                var tint=map.GetColor(p);
                if(d.buildup>0 || d.spreadGrowth)climate[p]=tint;
                if(d.spreadGrowth && StudioTerrain.Hash(p.x,p.y,brush.seed)%100<elapsed*2-p.magnitude)
                    tint*=d.corruption>0?new Color(.76f,.56f,.93f):new Color(.65f,1,.55f);
                if(d.buildup>0)tint=Color.Lerp(tint,new Color(.8f,.95f,1),Mathf.Clamp01(elapsed*d.buildup*.01f));
                if(climate.ContainsKey(p))map.SetColor(p,tint);
            }
            for(int i=used;i<props.Count;i++)props[i].enabled=false;
        }
        public WorldSettings Settings => brush && brush.world!=null?brush.world:defaults;
        readonly WorldSettings defaults=new WorldSettings();
        Tilemap map;
        Color baseColor;
        float elapsed;
        Vector3Int? last;
        readonly Dictionary<Vector3Int,float> active=new Dictionary<Vector3Int,float>();
        readonly Dictionary<Vector3Int,int> hits=new Dictionary<Vector3Int,int>();
        readonly Dictionary<Vector3Int,TileBase> broken=new Dictionary<Vector3Int,TileBase>();
        readonly Dictionary<Vector3Int,float> recovery=new Dictionary<Vector3Int,float>();
        readonly Dictionary<Vector3Int,Color> original=new Dictionary<Vector3Int,Color>();
        readonly List<Vector3Int> pending=new List<Vector3Int>();
        static readonly Color[] lighting={Color.white,new Color(1,.73f,.58f),new Color(.44f,.55f,.87f),new Color(1,.82f,.91f)};
        static readonly Color[] season={Color.white,new Color(1,.74f,.47f),new Color(.74f,.9f,1),new Color(.81f,1,.74f)};
        public bool Active(Vector3Int p)=>active.TryGetValue(p,out float until)&&until>Time.time;
        void OnEnable(){Initialize();}
        public void Initialize(){
            map=GetComponent<Tilemap>();baseColor=map.color;
            if(Application.isPlaying && !surface && TryGetComponent(out surface)){
                previous=surface.sharedMaterial;
                if(Settings.frozen){ice=new PhysicsMaterial2D("Tilekin ice"){friction=.01f};surface.sharedMaterial=ice;}
                else if(surfaceMaterial)surface.sharedMaterial=surfaceMaterial;
            }
        }
        public void Step(Vector3Int p){
            if(!Owns(map.GetTile<StudioTerrain>(p)))return;
            var at=map.GetCellCenterWorld(p);
            onStep?.Invoke();
            if(stepParticles)Destroy(Instantiate(stepParticles,at,Quaternion.identity,transform),3);
            if(actor && actor.TryGetComponent<ITerrainVisitor>(out var target))
                target.OnSurface(Settings.movement,Settings.damage,Settings.ladder,Settings.frozen);
            Stepped?.Invoke(p);
            bool wasActive=Active(p);active[p]=Time.time+Mathf.Max(.1f,Settings.duration*.001f);
            if(!wasActive)map.RefreshTile(p);
            if(Settings.footprints||Settings.ripples){
                if(!original.ContainsKey(p))original[p]=map.GetColor(p);
                map.SetColor(p,original[p]*(Settings.ripples?new Color(.62f,.9f,1):new Color(.64f,.54f,.5f)));
            }
        }
        public void Hit(Vector3Int p,int strength=1){
            if(!Settings.destructible||!Owns(map.GetTile<StudioTerrain>(p))||strength<1)return;
            hits.TryGetValue(p,out int amount);hits[p]=amount+strength;
            if(!original.ContainsKey(p))original[p]=map.GetColor(p);
            if(hits[p]>=Mathf.Max(1,Settings.damageStages)){
                broken[p]=map.GetTile(p);map.SetTile(p,null);active.Remove(p);Broken?.Invoke(p);
                if(Settings.repairTime)recovery[p]=Time.time+Mathf.Max(1,Settings.regrow);
            }else map.SetColor(p,Color.Lerp(original[p],Color.black,hits[p]*.6f/Settings.damageStages));
        }
        public void Repair(Vector3Int p){
            if(broken.TryGetValue(p,out var tile)&&!map.HasTile(p))map.SetTile(p,tile);
            if(original.TryGetValue(p,out var c))map.SetColor(p,c);
            hits.Remove(p);broken.Remove(p);recovery.Remove(p);original.Remove(p);
        }
        public void SetTime(float seconds){
            elapsed=Mathf.Max(0,seconds);
            var d=Settings;
            float phase=d.phaseLight+(d.clock?4*elapsed/Mathf.Max(4,d.dayLength):0);
            int i=Mathf.FloorToInt(phase);int s=(d.season+(d.seasons?i/4:0))&3;
            if(d.seasonArt){
                int slot=s*4+(i&3);
                if(Slot!=slot){Slot=slot;map.RefreshAllTiles();}
                map.color=baseColor;
                return;
            }
            var tint=Color.Lerp(lighting[i&3],lighting[(i+1)&3],phase-i);
            map.color=baseColor*season[s]*tint;
        }
        void Update(){
            SetTime(elapsed+Time.deltaTime);
            if(Time.time>=nextWeather){Climate();nextWeather=Time.time+.1f;}
            if(actor && autoStep){
                var p=map.WorldToCell(actor.position+footOffset);
                if(last!=p && Time.time-lastStep>=stepInterval){Step(p);last=p;lastStep=Time.time;}
            }
            pending.Clear();foreach(var pair in active)if(pair.Value<=Time.time)pending.Add(pair.Key);
            foreach(var p in pending){
                active.Remove(p);map.RefreshTile(p);
                if(!hits.ContainsKey(p)&&original.TryGetValue(p,out var c)){map.SetColor(p,c);original.Remove(p);}
            }
            pending.Clear();foreach(var pair in recovery)if(pair.Value<=Time.time)pending.Add(pair.Key);
            foreach(var p in pending)Repair(p);
        }
        void OnDisable(){
            if(surface)surface.sharedMaterial=previous;
            if(ice)Destroy(ice);
            surface=null;
            foreach(var r in props)if(r)Destroy(r.gameObject);
            props.Clear();if(stamp)Destroy(stamp);if(texture)Destroy(texture);
            Slot=0;
            if(!map)return;
            foreach(var entry in climate)if(Owns(map.GetTile<StudioTerrain>(entry.Key)))map.SetColor(entry.Key,entry.Value);
            climate.Clear();
            map.color=baseColor;
            foreach(var pair in original)if(map.HasTile(pair.Key))map.SetColor(pair.Key,pair.Value);
            original.Clear();active.Clear();last=null;map.RefreshAllTiles();
        }
    }
}
