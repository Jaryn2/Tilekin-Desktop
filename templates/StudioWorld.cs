using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Tilemaps;

namespace TilekinDesktop {
    [System.Serializable] public class WorldSettings {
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
        public void Initialize(){map=GetComponent<Tilemap>();baseColor=map.color;}
        public void Step(Vector3Int p){
            if(!map.HasTile(p))return;
            bool wasActive=Active(p);active[p]=Time.time+Mathf.Max(.1f,Settings.duration*.001f);
            if(!wasActive)map.RefreshTile(p);
            if(Settings.footprints||Settings.ripples){
                if(!original.ContainsKey(p))original[p]=map.GetColor(p);
                map.SetColor(p,original[p]*(Settings.ripples?new Color(.62f,.9f,1):new Color(.64f,.54f,.5f)));
            }
        }
        public void Hit(Vector3Int p,int strength=1){
            if(!Settings.destructible||!map.HasTile(p)||strength<1)return;
            hits.TryGetValue(p,out int amount);hits[p]=amount+strength;
            if(!original.ContainsKey(p))original[p]=map.GetColor(p);
            if(hits[p]>=Mathf.Max(1,Settings.damageStages)){
                broken[p]=map.GetTile(p);map.SetTile(p,null);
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
            var tint=Color.Lerp(lighting[i&3],lighting[(i+1)&3],phase-i);
            map.color=baseColor*season[s]*tint;
        }
        void Update(){
            SetTime(elapsed+Time.deltaTime);
            if(actor){
                var p=map.WorldToCell(actor.position);
                if(last!=p){Step(p);last=p;}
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
            if(!map)return;
            map.color=baseColor;
            foreach(var pair in original)if(map.HasTile(pair.Key))map.SetColor(pair.Key,pair.Value);
            original.Clear();active.Clear();last=null;map.RefreshAllTiles();
        }
    }
}
