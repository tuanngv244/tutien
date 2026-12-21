namespace CuuKhe;

public record Post(string Name, double X, double Y) : Point(X,Y);
public record Region(string Name, string Description, int Art, double Width, double Height,
    Post[] Posts, Obstacle[] Obstacles, Point[] Rocks, Point[] Spawns, string Beast, string Boss,string[] Elites,bool Peaceful=false,string BossOre="");
public record Journey(string Region="", string Job="", int Count=0, int Destination=-1, int Events=0, string Notice="", int Room=0);
public sealed class BeastState
{
    public string Id {get;set;}="";
    public double X {get;set;}
    public double Y {get;set;}
    public int Hp {get;set;}
    public int Kind {get;set;}
    public int Max {get;set;}
    public int Bind {get;set;}
    public int Slow {get;set;}
    public int Weak {get;set;}
    public int Mark {get;set;}
    public Point? AimAt {get;set;}
    public long StrikeTick {get;set;}
    public int Windup {get;set;}
    public int Rest {get;set;}
    public long Respawn {get;set;}
    public HashSet<string> Contributors {get;set;}=[];
}
public sealed record AreaState(int Day, BeastState[] Beasts) { public int Layout {get;set;} public string? Slayer {get;set;} }

public sealed partial class GameStore
{
    public static readonly Point HomeGate=new(933,966);
    private readonly TimeProvider clock;
    private int Day => DateOnly.FromDateTime(clock.GetUtcNow().ToOffset(TimeSpan.FromHours(7)).DateTime).DayNumber;
    private long Now => clock.GetUtcNow().ToUnixTimeSeconds();
    private static double Range(CharacterState c,double x,double y)=>Math.Sqrt(Math.Pow(c.X-x,2)+Math.Pow(c.Y-y,2));
    private static void Place(CharacterState c, Point p){c.X=p.X-48;c.Y=p.Y+44;}
    private static void Notify(CharacterState c,string text)
    {
        c.Journey=c.Journey with {Events=c.Journey.Events+1,Notice=text};
        c.Version++;
    }
    private static void EndJob(CharacterState c)=>c.Journey=c.Journey with{Job="",Count=0,Destination=-1};
    private bool Present(string id)=>activeResidents.Contains(id)||movements.TryGetValue(id,out var m)&&Environment.TickCount64-m.ReceivedAt<1600;
    private IEnumerable<CharacterState> Visitors(SaveState s,string region)=>
        s.Characters.Values.Where(c=>c.Journey.Region==region && Present(c.Id));

    private AreaState EnsureArea(SaveState s,string key)
    {
        var today=Day;
        if(s.Areas.TryGetValue(key,out var area)&&area.Day==today&&area.Layout==8)return area;
        var region=Content.Regions[key];
        // Spawn 0 is the world boss. Persist death and contributors with the day's instance.
        var monsters=region.Spawns.Select((p,i)=>{
            var kind=i==0||i%(key=="seal"?2:3)!=0?0:1+(i/(key=="seal"?2:3)-1)%3;
            var life=i==0?(key=="seal"?680:420):kind==0?60:75+kind*15+(key=="seal"?55:0);
            return new BeastState{Id=i==0?"boss":"mob"+i,Kind=kind,X=p.X,Y=p.Y,Hp=life,Max=life};
        }).ToArray();
        if(area?.Day==today && monsters.Length>0 && area.Beasts.Length>0){
            // Preserve boss ownership when upgrading an existing local save.
            var old=area.Beasts[0];
            monsters[0].Hp=old.Hp;monsters[0].Contributors=old.Contributors;
        }
        return s.Areas[key]=new(today,monsters){Layout=8,Slayer=area?.Day==today?area.Slayer:null};
    }
    private object? Field(CharacterState c,bool full)
    {
        string key=c.Journey.Region;
        if(key=="")return null;
        var area=EnsureArea(state,key);
        return new {
            area.Day, area.Slayer, self=full?Snapshot(c):null,
            players=Visitors(state,key).Where(p=>p.Id!=c.Id && p.Journey.Room==c.Journey.Room && key!="dongphu" && (key!="sanmon"||p.Social.SectId==c.Social.SectId)).Select(p=>new{
                p.Id,p.Name,p.Body,p.OriginId,p.X,p.Y,p.Hp,stats=Stats(p),p.Level,p.MaxHp,p.Journey.Job,p.Practice.Ride,p.Practice.Gear,p.Encounter.Form,p.Encounter.CastNumber,p.Encounter.CastFrom,p.Encounter.AimAt,p.Encounter.Impacts,p.Encounter.Bind,p.Encounter.Slow,p.Encounter.Weak,p.Encounter.Mark,p.Encounter.Response,p.Encounter.Recovery
            }).ToArray(),
            mobs=area.Beasts.Where(m=>m.Hp>0).Select(m=>new{m.Id,m.X,m.Y,m.Hp,m.Max,m.Kind,stats=BeastStats(m,key),m.Bind,m.Slow,m.Weak,m.Mark,m.Windup,m.Rest,m.AimAt,m.StrikeTick}).ToArray()
        };
    }
    private static int Station(CharacterState c,Region map)
    {
        var index=Array.FindIndex(map.Posts,p=>Range(c,p.X,p.Y)<=110);
        if(index<0)throw new GameException("OUT_OF_RANGE","Hãy đến bên người giữ trạm.",409);
        return index;
    }
    private string Explore(SaveState next,CharacterState c,CommandRequest cmd,string lens)
    {
        var trip=c.Journey;
        var id=cmd.TargetId??"";
        if(cmd.Action=="travel")
        {
            if(trip.Job=="escort")throw new GameException("CARGO","Xe tiêu phải đi đường bộ. Hãy giao hoặc bỏ chuyến trước.");
            if(id.StartsWith("dongphu:",StringComparison.Ordinal) ||
               id.StartsWith("sanmon:",StringComparison.Ordinal)&&(trip.Region!="sanmon"||c.Social.SectId==""))
                throw new GameException("GATE","Hãy xin phép người giữ cửa.");
            if(!id.StartsWith("thamlang:",StringComparison.Ordinal) && !(Content.Regions.GetValueOrDefault(trip.Region)?.Peaceful??false)){
                if(trip.Region=="")RequireDistance(c,HomeGate);
                else Station(c,Content.Regions[trip.Region]);
            }
            var parts=id.Split(':');
            if(id=="home" && trip.Region!=""){
                if(trip.Job!="")throw new GameException("CONTRACT","Hãy kết thúc hoặc bỏ việc trước khi về quê.");
                c.Journey=new(Events:trip.Events);Place(c,HomeGate);
                return "Đã về trạm quê nhà.";
            }
            if(parts.Length!=2||!Content.Regions.TryGetValue(parts[0],out var region)||
                !int.TryParse(parts[1],out var index)||index<0||index>=region.Posts.Length)
                throw new GameException("BAD_POST","Không có trạm này.");
            if(parts[0]!=trip.Region && trip.Job!="")throw new GameException("CONTRACT","Hãy kết thúc hoặc bỏ việc trước khi rời vùng.");
            c.Journey=trip with {Region=parts[0],Room=0};
            var post=region.Posts[index];
            Place(c,post);
            // Leave room to select an incoming caravan even at a busy post.
            // Residents wake on the next simulation tick. Reserve their positions now.
            var others=next.Characters.Values.Where(p=>p.Id!=c.Id && p.Journey.Region==parts[0] && p.Journey.Room==0 &&
                (Present(p.Id)||plans.ContainsKey(p.Id)) && (parts[0]!="sanmon"||p.Social.SectId==c.Social.SectId)).ToArray();
            if(others.Any(p=>Range(p,c.X,c.Y)<55)){
                foreach(var (dx,dy) in new[]{(48,44),(0,91),(-90,-12),(85,-32)}){
                    var x=post.X+dx;var y=post.Y+dy;
                    if(Blocked(region.Obstacles,x,y)||others.Any(p=>Range(p,x,y)<55))continue;
                    c.X=x;c.Y=y;break;
                }
            }
            EnsureArea(next,parts[0]);
            return region.Name+" · "+region.Posts[index].Name;
        }
        var map=Content.Regions[trip.Region];
        // Room N shares station N-1's origin so all proximity checks continue to apply.
        if(cmd.Action is "enterHall" or "leaveHall"){
            if(trip.Region!="thamlang" || (cmd.Action=="enterHall")!=(trip.Room==0))
                throw new GameException("GATE","Không có cửa thông sang đây.");
            if(trip.Room==0){
                int at=Station(c,map);
                c.Journey=trip with {Room=at+1};
                c.X=map.Posts[at].X;
                c.Y=map.Posts[at].Y+205;
                return map.Posts[at].Name+" · Đến gần người giữ quầy để trò chuyện.";
            }
            c.Journey=trip with {Room=0};
            Place(c,map.Posts[trip.Room-1]);
            return "Đã ra phố.";
        }
        if(map.Peaceful && (cmd.Action is "contract" or "deliver" || (cmd.Action=="strike" && id!="") || (cmd.Action=="cast" && id.Split(':',2).ElementAtOrDefault(1) is {Length:>0})))
            throw new GameException("PEACEFUL",map.Name+" cấm giao đấu.");
        if(cmd.Action=="abandon"){
            EndJob(c);
            return "Đã bỏ việc, không nhận tiền công.";
        }
        if(cmd.Action=="contract"){
            var at=Station(c,map);
            if(trip.Job!="" || id is not ("hunt" or "escort" or "raid"))
                throw new GameException("CONTRACT","Chỉ nhận một việc mỗi lần.");
            var dest=id=="escort"?(at switch {1=>2,3=>4,4=>3,_=>1}):-1;
            c.Journey=trip with{Job=id,Count=0,Destination=dest};
            return id switch{
                "hunt"=>"Hạ ba "+map.Beast+" để nhận 6 đồng.",
                "escort"=>"Hộ tống xe bảo vật tới "+map.Posts[dest].Name+".",
                _=>"Hạ người áp tiêu để đoạt kiện bảo vật."
            };
        }
        if(cmd.Action=="deliver"){
            if(trip.Job!="escort" || Station(c,map)!=trip.Destination)
                throw new GameException("WRONG_POST","Chưa tới đúng trạm giao hàng.");
            EndJob(c);c.Practice.Jobs++;Adjust(c,"copper",12);
            return "Bảo vật nguyên vẹn. Nhận 12 đồng.";
        }
        if(cmd.Action is not ("cast" or "strike" or "dodge" or "guard" or "talent"))
            throw new GameException("REGION_ONLY","Việc này thuộc bản đồ khác.");
        var area=EnsureArea(next,trip.Region);
        if(cmd.Action=="cast"){
            int hp=c.Hp;
            int power=Cast(c,cmd,lens,out id);
            if(map.Peaceful)return "";
            return Invoke(next,c,map,area,Item(c.Encounter.Form),id,power,hp);
        }
        var stats=Stats(c);
        c.Encounter.Act(c,cmd.Action,lens,stats);
        if(cmd.Action=="guard"&&Trait(c,9)=="reed")c.Encounter.Shield(6);
        if(cmd.Action=="dodge"){
            if(Trait(c,9)=="cloud")c.Encounter.Weak=0;
            if(Trait(c,9)=="shroud")c.Encounter.Slow=0;
        }
        if(cmd.Action=="talent"&&lens=="logistics"){
            foreach(var m in area.Beasts.Where(m=>Range(c,m.X,m.Y)<245)){m.Windup=0;m.Rest=22;}
            return "Tiếng chuông đẩy lùi nhịp đánh của bầy thú.";
        }
        if(map.Peaceful||cmd.Action!="strike")return "";
        int damage=Weaken(stats.Attack+(c.Encounter.ReadTracks>0?20:0),c.Encounter.Weak);
        if(next.Characters.TryGetValue(id,out var target)){
            if(target==c || target.Journey.Region!=trip.Region || !Present(id) || Range(c,target.X,target.Y)>148)
                throw new GameException("OUT_OF_RANGE","Đối thủ đã rời tầm đánh.");
            c.Encounter.ReadTracks=0;
            c.Encounter.CastFrom=new(c.X,c.Y);
            c.Encounter.AimAt=new(target.X,target.Y);
            return Hit(target,damage,c,map);
        }
        var beast=area.Beasts.Where(m=>m.Hp>0 && (id==""||id==m.Id) && Range(c,m.X,m.Y)<=(m.Id=="boss"?195:148))
            .MinBy(m=>Range(c,m.X,m.Y));
        if(beast is null){
            if(id!="")throw new GameException("OUT_OF_RANGE","Mục tiêu đã rời tầm đánh.");
            return "";
        }
        c.Encounter.ReadTracks=0;
        c.Encounter.CastFrom=new(c.X,c.Y);
        c.Encounter.AimAt=new(beast.X,beast.Y);
        return HurtBeast(next,c,map,area,beast,damage);
    }
    private string HurtBeast(SaveState next, CharacterState c, Region map, AreaState area, BeastState beast,int damage)
    {
        var trip=c.Journey;
        if(beast.Mark>0){damage+=12;beast.Mark=0;}
        beast.Contributors.Add(c.Id);
        beast.Hp=Math.Max(0,beast.Hp-BeastStats(beast,trip.Region).Mitigate(damage));
        if(beast.Hp>0)return "";
        if(beast.Id=="boss"){
            // The hit that crosses zero owns the whole drop. Execute serializes this
            // transition with the inventory changes, including offline assists.
            area.Slayer=c.Name;
            c.Practice.Bosses++;
            Adjust(c,"stone",2);
            Adjust(c,"beast_core",1);
            var ore=map.BossOre;
            Adjust(c,ore,1);
            if(c.Social.Bounty==trip.Region)c.Social.BountyWon=true;
            Notify(c,"Kết liễu "+map.Boss+" · Nhận 1 Yêu đan, 2 linh thạch và "+Content.Goods[ore].Name+".");
            foreach(var participant in beast.Contributors){
                if(participant==c.Id) continue;
                var helper=next.Characters[participant];
                Adjust(helper,"copper",1);
                Notify(helper,c.Name+" kết liễu "+map.Boss+". Trợ chiến +1 đồng.");
            }
            return c.Journey.Notice;
        }
        Credit(c,"hunt");
        if(beast.Kind>0)Credit(c,"elite");
        c.Practice.Hunts++;
        if(beast.Kind>0)c.Practice.Elites++;
        beast.Respawn=Now+30;
        Adjust(c,"copper",1);
        if(trip.Job=="hunt"){
            c.Journey=trip with{Count=trip.Count+1};
            if(c.Journey.Count==3){EndJob(c);c.Practice.Jobs++;Adjust(c,"copper",6);return "Hoàn tất lệnh săn. Thưởng 6 đồng và 1 đồng hạ thú.";}
        }
        return "Hạ "+map.Beast+" · +1 đồng";
    }

    private string Hit(CharacterState victim,int damage,CharacterState? attacker,Region map,Entry? spell=null)
    {
        var e=victim.Encounter;
        if(e.Deflect>0){e.Deflect=0;return "Trúc ảnh hóa giải đòn đánh.";}
        if(e.Response=="dodge")return "Đã né.";
        if(e.Mark>0){damage+=12;e.Mark=0;}
        if(e.Response=="guard"&&spell?.Effect!="break")damage=Math.Max(1,damage/5);
        if(spell?.Effect!="pierce")damage=Stats(victim).Mitigate(damage);
        for(int slot=8;slot<=9&&spell?.Effect!="pierce";slot++){
            var id=victim.Practice.Gear[slot];
            if(id=="")continue;
            var piece=Item(id);
            int bonus=piece.Effect switch {
                "straw" when attacker==null=>3,"patch" when victim.Hp<=victim.MaxHp*4/10=>5,
                "scale" when attacker!=null=>4,"linen" when victim.Journey.Job=="escort"=>5,
                "oil" when victim.Hp==victim.MaxHp=>9,_=>0
            };
            damage=Math.Max(1,damage-bonus);
        }
        int absorbed=Math.Min(damage,e.Barrier);
        e.Barrier-=absorbed;
        victim.Hp-=damage-absorbed;
        if(damage>absorbed)e.Wounded=40;
        victim.Version++;
        if(victim.Hp>0)return "";
        var lost=victim.Journey.Job=="escort";
        if(lost)EndJob(victim);
        var post=map.Posts.MinBy(p=>Range(victim,p.X,p.Y))!;
        if(attacker!=null&&Range(attacker,post.X,post.Y)<240)
            post=map.Posts.MaxBy(p=>Range(attacker,p.X,p.Y))!;
        Place(victim,post);
        victim.Hp=victim.MaxHp;victim.Mana=victim.MaxMana;
        e.Wounded=e.Mark=e.Bind=e.Slow=e.Weak=e.Haste=e.Barrier=e.ReadTracks=0;
        Notify(victim,(attacker?.Name??"Yêu thú")+" đã hạ ngươi. "+(lost?"Mất kiện bảo vật. ":"")+"Hồi sinh tại "+post.Name+".");
        if(lost && attacker?.Journey.Job=="raid"){
            EndJob(attacker);attacker.Practice.Jobs++;Adjust(attacker,"copper",9);
            return "Đoạt được kiện bảo vật. Nhận 9 đồng.";
        }
        return "Hạ "+victim.Name+(lost?" · chuyến tiêu bị phá.":".");
    }
    // 10 Hz shared simulation. Windup and rest are in tenths of a second.
    private void TickAreas()
    {
        foreach(var (key,map) in Content.Regions){
            var heroes=Visitors(state,key).ToArray();
            if(heroes.Length==0)continue;
            var area=EnsureArea(state,key);
            for(int i=0;i<area.Beasts.Length;i++){
                var m=area.Beasts[i];var home=map.Spawns[i];
                if(m.Hp==0){
                    if(i!=0 && Now>=m.Respawn){
                        m.Hp=m.Max;m.X=home.X;m.Y=home.Y;m.Contributors.Clear();m.Bind=m.Slow=m.Weak=m.Mark=m.Windup=m.Rest=0;
                    }
                    continue;
                }
                if(m.Bind>0)m.Bind--;
                if(m.Mark>0)m.Mark--;
                if(m.Slow>0)m.Slow--;
                if(m.Weak>0)m.Weak--;
                var reach=i==0?175:m.Kind switch{1=>126,2=>207,3=>156,_=>105};
                if(m.Windup>0){
                    if(--m.Windup==0){
                        m.StrikeTick=TickNumber;
                        foreach(var hero in heroes.Where(p=>Range(p,m.X,m.Y)<reach)){
                            int life=hero.Hp;
                            var traits=BeastStats(m,key);
                            var damage=traits.Attack+traits.Skill;
                            Hit(hero,Weaken(damage,m.Weak),null,map);
                            if(m.Kind==3&&hero.Hp<life)m.Hp=Math.Min(m.Max,m.Hp+8);
                            positionDirty=true;
                        }
                        m.Rest=BeastStats(m,key).Delay(21);
                    }
                    continue;
                }
                if(m.Rest>0){m.Rest--;continue;}
                var target=heroes.Where(p=>Range(p,home.X,home.Y)<(i==0?415:305))
                    .MinBy(p=>Range(p,m.X,m.Y));
                if(target!=null && Range(target,m.X,m.Y)<reach){m.AimAt=new(target.X,target.Y);m.Windup=i==0?11:m.Kind switch{1=>5,2=>15,_=>8};continue;}
                var dx=(target?.X??home.X)-m.X;var dy=(target?.Y??home.Y)-m.Y;
                var d=Math.Sqrt(dx*dx+dy*dy);
                if(d<4||m.Bind>0)continue;
                var step=Math.Min(d,(i==0?12:m.Kind==1?18:9)*(m.Slow>0?.5:1));
                var x=m.X+step*dx/d;var y=m.Y+step*dy/d;
                if(!Blocked(map.Obstacles,x,y)){m.X=x;m.Y=y;}
            }
        }
    }
}
