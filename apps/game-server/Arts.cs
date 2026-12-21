namespace CuuKhe;

public sealed partial class GameStore
{
    private string Trait(CharacterState c,int slot) =>
        c.Practice.Gear[slot] is {Length:>0} id ? Item(id).Effect : "";
    private static int Weaken(int damage,int ticks)=>ticks>0?damage*2/3:damage;
    private double Stride(CharacterState c)
    {
        var e=c.Encounter;
        if(e.Bind>0)return 0;
        var id=c.Practice.Gear[10];
        var wings=id==""?null:Item(id);
        var bonus=wings?.Effect switch{
            "field" when c.Journey.Job=="escort"=>.15,
            "reedWing" when e.Response=="dodge" && e.Recovery>=8=>.30,
            "crystal" when e.Barrier>0=>.20,
            "sun" when c.Hp<c.MaxHp*3/10=>.35,
            "crane" when c.Hp==c.MaxHp=>.18,
            "night" when e.Wounded>0=>.25,
            _=>0
        };
        var speed=1+(wings?.Power??0)*.025+bonus+(e.Haste>0?.35:0);
        if(c.Journey.Room==0 && c.Practice.Ride!="")speed+=(EquippedMount(c)?.Speed??0)/100d;
        return speed*(e.Slow==0?1:wings?.Effect=="fin"?.75:.5);
    }

    // Freeze positions before applying kills, which can relocate players to a post.
    private sealed record Aim(string Id,double X,double Y,BeastState? Mob,CharacterState? Player)
    {
        public bool Elite=>Id=="boss"||Mob?.Kind>0;
        public double From(Aim a)=>Math.Sqrt((a.X-X)*(a.X-X)+(a.Y-Y)*(a.Y-Y));
    }
    private List<Aim> SelectTargets(SaveState next,CharacterState c,AreaState area,Entry spell,string id)
    {
        var targets=area.Beasts.Where(m=>m.Hp>0).Select(m=>new Aim(m.Id,m.X,m.Y,m,null))
            .Concat(Visitors(next,c.Journey.Region).Where(p=>p!=c).Select(p=>new Aim(p.Id,p.X,p.Y,null,p)))
            .OrderBy(a=>Range(c,a.X,a.Y)).ThenBy(a=>a.Id,StringComparer.Ordinal).ToList();
        bool InReach(Aim a)=>Range(c,a.X,a.Y)<=spell.Reach+(a.Id=="boss"?47:0);
        if(spell.Pattern is "nova" or "self")id="";
        var first=targets.FirstOrDefault(a=>(id==""||id==a.Id)&&InReach(a));
        if(first==null){
            if(id!="")throw new GameException("OUT_OF_RANGE","Mục tiêu ngoài tầm "+spell.Reach+".");
            return [];
        }
        var hits=new List<Aim>{first};
        targets.Remove(first);
        if(spell.Pattern=="chain"){
            while(hits.Count<spell.Limit){
                var last=hits[^1];
                var jump=targets.MinBy(a=>a.From(last));
                if(jump==null||jump.From(last)>180)break;
                hits.Add(jump);
                targets.Remove(jump);
            }
            return hits;
        }
        double angle=Math.Atan2(first.Y-c.Y,first.X-c.X),dx=Math.Cos(angle),dy=Math.Sin(angle);
        bool Inside(Aim a){
            double x=a.X-c.X,y=a.Y-c.Y,along=x*dx+y*dy,side=Math.Abs(x*dy-y*dx);
            if(spell.Pattern=="field")return a.From(first)<=125;
            if(!InReach(a))return false;
            return spell.Pattern switch{
                "line"=>along>=0&&side<=45,
                "fan"=>along>=side,
                "twin" or "nova" or "self"=>true,
                _=>false
            };
        }
        hits.AddRange(targets.Where(Inside).Take(spell.Limit-1));
        return hits;
    }

    private static bool Empowered(Entry spell,CharacterState c,int hp,Aim a,int count)
    {
        int life=a.Mob?.Hp??a.Player!.Hp,max=a.Mob?.Max??a.Player!.MaxHp;
        return spell.Trigger switch{
            "first"=>life==max,"last"=>life*100<=35*max,"low"=>hp<=c.MaxHp*4/10,"fresh"=>hp==c.MaxHp,
            "counter"=>c.Encounter.Wounded>0,"near"=>Range(c,a.X,a.Y)<=130,"far"=>Range(c,a.X,a.Y)>=220,
            "duel"=>a.Player!=null,"wild"=>a.Mob!=null,"elite"=>a.Elite,
            "timing"=>a.Mob?.Windup>0||a.Player?.Encounter.Response is "strike" or "guard" or "talent",
            "pack"=>count>1,"single"=>count==1,"step"=>c.Encounter.DodgeCooldown>0,
            _=>false
        };
    }

    private void Inflict(Aim a,Entry spell,string head)
    {
        int slow=head=="tide"&&spell.Pattern=="field"?30:20;
        // Monsters tick at 10 Hz and characters at 20 Hz.
        if(a.Mob is {} m){
            switch(spell.Effect){
                case "bind":m.Bind=12;break;
                case "drain":m.Rest+=10;break;
                case "break":if(m.Windup>0){m.Windup=0;m.Rest=10;}break;
                case "silence":m.Windup=0;m.Rest=Math.Max(15,m.Rest);break;
                case "slow":m.Slow=Math.Max(m.Slow,slow);break;
                case "link":m.Mark=40;break;
                case "hex":m.Weak=30;break;
            }
            return;
        }
        var p=a.Player!;
        var e=p.Encounter;
        switch(spell.Effect){
            case "bind":e.Bind=24;break;
            case "drain":e.FormCooldown+=20;break;
            case "break":if(e.Response=="guard")e.Response="";break;
            case "silence":e.FormCooldown=Math.Max(30,e.FormCooldown);break;
            case "slow":if(Trait(p,9)!="shroud"||e.DodgeCooldown==0)e.Slow=Math.Max(e.Slow,slow*2);break;
            case "link":if(Trait(p,9)!="quartz")e.Mark=80;break;
            case "hex":e.Weak=60;break;
        }
    }

    // Small steps prevent displacement through a rock, fence or river bank.
    private static void Displace(Aim a,CharacterState caster,Region map,bool pull)
    {
        double distance=Range(caster,a.X,a.Y);
        if(distance<1)return;
        var dx=(a.X-caster.X)/distance*(pull?-1:1);
        var dy=(a.Y-caster.Y)/distance*(pull?-1:1);
        double limit=pull?Math.Min(distance-24,74):96;
        for(double step=2;step<=limit;step+=2){
            double x=a.X+step*dx,y=a.Y+step*dy;
            if(x<45||y<45||x>map.Width-45||y>map.Height-45||Blocked(map.Obstacles,x,y))break;
            if(a.Mob is {} m){m.X=x;m.Y=y;}
            else{a.Player!.X=x;a.Player.Y=y;}
        }
    }

    private string Invoke(SaveState next,CharacterState c,Region map,AreaState area,Entry spell,string id,int power,int hp)
    {
        var hits=SelectTargets(next,c,area,spell,id);
        var e=c.Encounter;
        if(hits.Count>0)e.AimAt=new(hits[0].X,hits[0].Y);
        var head=Trait(c,8);
        var messages=new List<string>();
        var landed=new List<Point>();
        foreach(var a in hits){
            int damage=power+(head=="miner"&&a.Elite?7:0);
            damage+=spell.Effect switch{
                "revenge"=>Math.Min(50,(c.MaxHp-hp)/4),
                "finish"=>Math.Min(22,((a.Mob?.Max??a.Player!.MaxHp)-(a.Mob?.Hp??a.Player!.Hp))/5),
                "pierce" when a.Mob!=null=>9,
                "rupture" when (a.Mob?.Mark??a.Player!.Encounter.Mark)>0=>26,
                _=>0
            };
            if(Empowered(spell,c,hp,a,hits.Count))damage=damage*13/10;
            if(a!=hits[0])damage=damage*7/10;
            damage=Weaken(damage,e.Weak);
            bool blocked=a.Player?.Encounter is {Deflect:>0} or {Response:"dodge"};
            var result=a.Mob is {} m?HurtBeast(next,c,map,area,m,damage):Hit(a.Player!,damage,c,map,spell);
            if(result!="")messages.Add(result);
            if(blocked)continue;
            landed.Add(new Point(a.X,a.Y));
            bool killed=a.Mob!=null?a.Mob.Hp==0:result!="";
            if(!killed){
                Inflict(a,spell,head);
                if(spell.Effect is "pull" or "push")Displace(a,c,map,spell.Effect=="pull");
            }
            switch(spell.Effect){
                case "siphon":c.Hp=Math.Min(c.MaxHp,c.Hp+(head=="antler"?9:6));break;
                case "cash" when killed:c.Mana=Math.Min(c.MaxMana,c.Mana+spell.Mana);break;
                case "reap":c.Mana=Math.Min(c.MaxMana,c.Mana+3);break;
            }
        }
        if(landed.Count>0){
            if(spell.Effect=="harvest")e.Shield(5*landed.Count);
            if(spell.Effect=="drain")c.Mana=Math.Min(c.MaxMana,c.Mana+8);
        }
        e.Impacts=landed.ToArray();
        if(landed.Count>0&&spell.Effect!="aim")e.ReadTracks=0;
        return string.Join(" · ",messages.Distinct());
    }
}
