using System.Security.Cryptography;

namespace CuuKhe;

public sealed partial class GameStore
{
    // The server retains the roster. Field() sends exactly the same public
    // player projection for every visitor. Residents cannot log in via HTTP.
    private readonly HashSet<string> activeResidents=[];
    private readonly Dictionary<string,Plan> plans=[];
    private sealed class Plan(int index) {
        public int Index=index;
        public int Next;
        public long Decide;
        public int Duel;
        public long Rest;
        public Queue<Point> Route=[];
        public Point? Goal;
    }
    private void Populate(int amount){
        string[] first=["Từ","Cố","Trần","Lý","Đường","Đỗ","Ngô","Hứa"];
        string[] last=["Dạ Lam","Sơn Vũ","Hàn Thu","Nguyệt Chi","Thư Bình","Vô Ưu","Tiểu Kỳ","Tử Mặc","Như Ý"];
        int n=0;
        foreach(var (key,map) in Content.Regions.Where(k=>!k.Value.Peaceful||k.Key=="thamlang")){
            var current=state.Characters.Values.Where(c=>c.Automated&&c.Journey.Region==key).ToList();
            for(int index=0;index<amount;index++,n++){
                var c=current.ElementAtOrDefault(index);
                if(c==null){
                    var name=first[n%first.Length]+" "+last[n%last.Length];
                    while(state.Characters.Values.Any(v=>v.Name.Equals(name,StringComparison.OrdinalIgnoreCase)))name+="1";
                    c=new(){Automated=true,Id=Guid.NewGuid().ToString(),Token=Convert.ToHexString(RandomNumberGenerator.GetBytes(32)),
                        Body=n%2==0?"male":"female",Name=name,OriginId=Content.Origins[n%4].Id,Journey=new(key),QuestState="COMPLETED",StoryStep=4+n%8};
                    c.StarterForms(Origin(c.OriginId).Starters);
                    c.Practice.Gear[11]="robe"+(n%24);
                    c.Practice.Owned.Add(c.Practice.Gear[11]);
                    Place(c,map.Posts[index%map.Posts.Length]);
                    state.Characters.Add(c.Id,c);
                    positionDirty=true;
                }
                plans[c.Id]=new(index){Duel=130+Random.Shared.Next(325),Next=index+1};
                Console.WriteLine($"[GAME_BOTS] {key} · {c.Name} · {c.Id}");
            }
        }
    }
    private void TickResidents(){
        if(plans.Count==0)return;
        var live=state.Characters.Values.Where(c=>!c.Automated&&Present(c.Id)).Select(c=>c.Journey.Region).ToHashSet();
        activeResidents.Clear();
        foreach(var (id,plan) in plans){
            var c=state.Characters[id];
            var key=c.Journey.Region;
            if(!live.Contains(key))continue;
            activeResidents.Add(id);
            var map=Content.Regions[key];
            // Count only active 10 Hz ticks. An empty region must not prime an ambush.
            if(plan.Duel>0)plan.Duel--;
            c.Encounter.Tick(c,default);c.Encounter.Tick(c,default);
            if(c.Encounter.Bind>0||TickNumber<plan.Rest)continue;
            if(TickNumber>=plan.Decide){
                plan.Decide=TickNumber+10;
                try{ChooseActivity(c,map,plan);}
                catch(GameException){plan.Decide=TickNumber+20;}
            }
            if(plan.Route.Count==0)continue;
            var node=plan.Route.Peek();
            var d=Range(c,node.X,node.Y);
            // Respawn and knockback invalidate the next waypoint.
            if(d>95){plan.Goal=null;plan.Route.Clear();continue;}
            var stride=Math.Min(18*Stride(c),d);
            if(d>0){
                var x=c.X+(node.X-c.X)*stride/d;
                var y=c.Y+(node.Y-c.Y)*stride/d;
                if(Blocked(map.Obstacles,x,y)){plan.Goal=null;plan.Route.Clear();continue;}
                c.X=x;c.Y=y;
            }
            if(stride>=d)plan.Route.Dequeue();
            positionDirty=true;
        }
    }
    private void ChooseActivity(CharacterState c,Region map,Plan plan){
        var trip=c.Journey;
        void Do(string action,string id=""){
            Explore(state,c,new(Guid.NewGuid().ToString(),action,id),Origin(c.OriginId).Lens);
            c.Version++;positionDirty=true;
        }
        if(!map.Peaceful&&plan.Duel==0){
            var other=Visitors(state,trip.Region).FirstOrDefault(v=>!v.Automated&&Range(c,v.X,v.Y)<145);
            if(other!=null&&c.Encounter.Recovery==0){
                plan.Duel=600+Random.Shared.Next(900);
                Do("strike",other.Id);return;
            }
        }
        Point goal;
        if(map.Peaceful) {
            goal=map.Posts[plan.Next%map.Posts.Length];
            if(Range(c,goal.X,goal.Y)<85){plan.Next++;plan.Rest=TickNumber+80;plan.Route.Clear();return;}
        }else if(trip.Job==""){
            goal=map.Posts.MinBy(p=>Range(c,p.X,p.Y))!;
            if(Range(c,goal.X,goal.Y)<100){Do("contract","hunt");plan.Route.Clear();plan.Goal=null;return;}
        }else{
            var mobs=EnsureArea(state,trip.Region).Beasts.Where(m=>m.Id!="boss"&&m.Hp>0)
                .OrderBy(m=>Range(c,m.X,m.Y)).ToArray();
            var mob=mobs.FirstOrDefault();
            if(mob==null){plan.Route.Clear();return;}
            if(Range(c,mob.X,mob.Y)<133){
                plan.Route.Clear();plan.Goal=null;
                if(c.Encounter.Recovery==0){
                    if(c.Mana>=24&&Random.Shared.Next(3)==0)Do("cast","0:"+mob.Id);
                    else Do("strike",mob.Id);
                }
                return;
            }
            var pick=mobs[Math.Min(plan.Index,mobs.Length-1)];
            if(plan.Route.Count>0&&plan.Goal!=null&&Math.Abs(plan.Goal.X-pick.X)+Math.Abs(plan.Goal.Y-pick.Y)<120)return;
            goal=new(pick.X,pick.Y);
        }
        if(plan.Goal!=null&&goal.X==plan.Goal.X&&goal.Y==plan.Goal.Y&&plan.Route.Count>0)return;
        plan.Goal=goal;
        plan.Route=WalkPath(map,c,goal);
    }
    private static Queue<Point> WalkPath(Region r,CharacterState c,Point goal){
        const int step=40;
        var start=((int)Math.Round(c.X/step),(int)Math.Round(c.Y/step));
        var queue=new Queue<(int,int)>();
        var from=new Dictionary<(int,int),(int,int)>{{start,start}};
        queue.Enqueue(start);
        while(queue.TryDequeue(out var cell)){
            var (x,y)=cell;
            if(Math.Abs(x*step-goal.X)<56&&Math.Abs(y*step-goal.Y)<56){
                var path=new Stack<Point>();
                for(var at=cell;at!=start;at=from[at])path.Push(new(at.Item1*step,at.Item2*step));
                return new(path);
            }
            foreach(var (i,j) in new[]{(x+1,y),(x-1,y),(x,y+1),(x,y-1)}){
                if(i*step<45||i*step>r.Width-45||j*step<45||j*step>r.Height-45||from.ContainsKey((i,j))||Blocked(r.Obstacles,i*step,j*step))continue;
                from[(i,j)]=cell;queue.Enqueue((i,j));
            }
        }
        return new();
    }
}
