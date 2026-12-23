using CuuKhe;
using System.Text.Json;

static string Id() => Guid.NewGuid().ToString();
static void Check(bool ok, string message) {
    if (!ok) throw new InvalidOperationException(message);
}
static void Reject(string code, Action action) {
    try { action(); }
    catch (GameException e) when (e.Code == code) { return; }
    throw new InvalidOperationException("Expected rejection " + code);
}
var content = ContentDefinition.Load(Path.Combine(Environment.GetEnvironmentVariable("PROJECT_ROOT")!, "content/onboarding.json"));
var learner = new CharacterState { Id=Id(), Token=Id(), Name="Hạ", OriginId=content.Origins[0].Id, Body="female" };
foreach(var level in new[]{"HEARD","OBSERVED","VERIFIED","HEARD","UNDERSTOOD","OBSERVED"})
    learner.Observe(new("example",level,"Test","test","source " + level,DateTimeOffset.UtcNow));
Check(learner.Knowledge.Single().Level=="UNDERSTOOD" && learner.Provenance.Count==4,"knowledge downgrade or lost provenance");
var directory = Directory.CreateTempSubdirectory("creek-tests-");
try
{
    var path = Path.Combine(directory.FullName, "state.json");
    if(Environment.GetEnvironmentVariable("TEST_LEGACY_SAVE") is {Length:>0} fixture){
        var copy=Path.Combine(directory.FullName,"legacy.json");
        File.Copy(fixture,copy);
        var old=JsonSerializer.Deserialize<SaveState>(File.ReadAllText(copy),GameJson.Options)!;
        var upgraded=new GameStore(content,copy);
        foreach(var c in old.Characters.Values){
            if(c.Automated){
                Reject("UNAUTHORIZED",()=>upgraded.Read(c.Id,c.Token));
                continue;
            }
            var snapshot=upgraded.Read(c.Id,c.Token);
            Check(snapshot.Practice.Mounts.Contains("mount0") && snapshot.Practice.Ride==c.Practice.Ride,"legacy ride");
            Check(snapshot.Copper==c.Copper && snapshot.Quest.State==c.QuestState &&
                snapshot.Practice.Gear.SequenceEqual(c.Practice.Gear) &&
                snapshot.Inventory.OrderBy(k=>k.Key).SequenceEqual(c.Inventory.OrderBy(k=>k.Key)) &&
                snapshot.Level==c.Level && snapshot.Stats.Attack>=20,"legacy character");
        }
        Console.WriteLine($"Passed legacy snapshots for {old.Characters.Values.Count(c=>!c.Automated)} players and access restrictions for {old.Characters.Values.Count(c=>c.Automated)} residents");
    }
    foreach(var piece in content.Gallery.Catalog.Where(x=>x.Slot!="art" && !x.Seal))
        Check(GameStore.Bonus(piece)!=default,"empty equipped bonus "+piece.Id);
    {
        var file=Path.Combine(directory.FullName,"stable.json");
        var barn=new GameStore(content,file);
        var credentials=new SignIn("Lan_01","local-tests-77");
        var account=barn.Sign(credentials,true);
        Reject("TAKEN",()=>barn.Sign(credentials,true));
        Reject("LOGIN",()=>barn.Sign(credentials with {Password="wrong-pass"},false));
        var request=new CreateCharacterRequest(Id(),"Lan đầu",content.Origins[0].Id,"female");
        var rider=barn.Create(request,account);
        Reject("REQUEST_REUSED",()=>barn.Create(request));
        Reject("SESSION",()=>barn.ResolveToken(rider.CharacterId,"account","other"));
        CharacterSnapshot Use(string action,string target,string? receipt=null)=>barn.Execute(rider.CharacterId,rider.Token,new(receipt??Id(),action,target)).Snapshot;
        Reject("MOUNT",()=>Use("ride","other"));
        Reject("MOUNT",()=>Use("ride","mount1"));
        Reject("CITY_ONLY",()=>Use("tame","mount1"));
        Use("travel","thamlang:2");
        Reject("OUT_OF_RANGE",()=>Use("tame","mount1"));
        Use("travel","thamlang:3");
        Reject("FUNDS",()=>Use("tame","mount1"));
        Reject("LEVEL",()=>Use("tame","mount31"));
        Use("travel","home");
        var first=Use("ride","mount0");
        Check(first.Practice.Mounts.SetEquals(["mount0"]),"starter mount");
        barn.Input(rider.CharacterId,rider.Token,1,1,0);
        barn.Tick();
        var foot=Use("ride","");
        Check(first.Stats.Attack==foot.Stats.Attack+3&&first.Stats.Skill==foot.Stats.Skill+1,"starter bonuses");
        Check(Math.Abs(foot.X-first.X-10.5*1.15)<.001,"mounted stride");
        var data=JsonSerializer.Deserialize<SaveState>(File.ReadAllText(file),GameJson.Options)!;
        var hero=data.Characters[rider.CharacterId];
        hero.QuestState="COMPLETED";hero.StoryStep=12;hero.Copper=10000;hero.Inventory["stone"]=150000;
        File.WriteAllText(file,JsonSerializer.Serialize(data,GameJson.Options));
        barn=new GameStore(content,file);
        Check(barn.Sign(credentials,false)==account,"saved account");
        int wallet=hero.Copper, crystals=hero.Inventory["stone"];
        var baseline=Use("travel","thamlang:3").Stats;
        foreach(var m in content.Mounts.Skip(1)){
            if(m.Price==null){
                Reject("SEALED",()=>Use("ride",m.Id));
                Reject("SEALED",()=>Use("tame",m.Id));
                continue;
            }
            var receipt=Id();
            Use("tame",m.Id,receipt);
            var paid=Use("tame",m.Id,receipt);
            if(m.Tier>=2)crystals-=m.Price.Value;
            else wallet-=m.Price.Value;
            Check(paid.Copper==wallet && paid.Inventory["stone"]==crystals,"mount currency, price and retry");
            Reject("OWNED",()=>Use("tame",m.Id));
            var current=Use("ride",m.Id);
            Check(current.Practice.Ride==m.Id,"mount selection");
            Check(current.Stats.Attack==baseline.Attack+m.Bonus.Attack && current.Stats.Defense==baseline.Defense+m.Bonus.Defense &&
                current.Stats.Skill==baseline.Skill+m.Bonus.Skill && current.Stats.Recovery==Math.Min(40,baseline.Recovery+m.Bonus.Recovery),"equipped mount bonuses");
        }
        var restored=new GameStore(content,file).Read(rider.CharacterId,rider.Token);
        Check(restored.Practice.Mounts.Count==32&&restored.Practice.Ride=="mount31","persisted stable");
        Console.WriteLine("Passed account ownership, 32 mounts, price, stride and restart");
    }
    {
        var eventsPath=Path.Combine(directory.FullName,"festival.json");
        var watch=new WorldClock();
        var eventsStore=new GameStore(content,eventsPath,watch);
        var guest=eventsStore.Create(new(Id(),"Tâm An",content.Origins[0].Id,"female"));
        Reject("LOCKED",()=>eventsStore.Moderate(new("festival","mount39","Lời mời",0,"Mở hội",2,1)));
        eventsStore.Moderate(new("festival","stone","Mừng xuân",0,"Hội hoa",3,1));
        var row=JsonSerializer.Deserialize<SaveState>(File.ReadAllText(eventsPath),GameJson.Options)!.Festivals.Single();
        var claim=new CommandRequest(Id(),"joinFestival",row.Id);
        CharacterSnapshot Gift(CommandRequest cmd)=>eventsStore.Execute(guest.CharacterId,guest.Token,cmd).Snapshot;
        Check(Gift(claim).Inventory["stone"]==3,"event prize");
        eventsStore=new GameStore(content,eventsPath,watch);
        Check(Gift(claim).Inventory["stone"]==3,"event retry");
        Reject("CLAIMED",()=>Gift(claim with{RequestId=Id()}));
        watch.Utc=watch.Utc.AddHours(1);
        Reject("ENDED",()=>Gift(claim with{RequestId=Id()}));
        Console.WriteLine("Passed event validation, restart, duplicate claim and expiry");
    }
    var game = new GameStore(content, path);
    var number = 0;
    var players = new List<SessionResult>();
    foreach (var o in content.Origins)
    {
        var world=content.Worlds[o.Lens];
        var req = new CreateCharacterRequest(Id(), "Ha\u0323 Vân " + ++number, o.Id, "female");
        var session = game.Create(req);
        players.Add(session);
        var id = session.CharacterId;
        var token = session.Token;
        CharacterSnapshot Read() => game.Read(id,token);
        CommandResult Do(string action, string? target=null) => game.Execute(id, token, new(Id(), action, target));
        long seq=0;
        void Go(double x, double y)
        {
            for (var i=0;i<180;i++)
            {
                var c=Read();
                if (Math.Abs(x-c.X)<11 && Math.Abs(y-c.Y)<11) { game.Stop(id); return; }
                game.Input(id,token,++seq,Math.Clamp((x-c.X)/12,-1,1),Math.Clamp((y-c.Y)/12,-1,1));
                game.Tick();
            }
            throw new Exception("Unreachable objective");
        }
        Parallel.For(0,10,_=>Check(game.Create(req).CharacterId==id,"duplicate creation"));
        Reject("REQUEST_REUSED",()=>game.Create(req with { Name="Mai Lan" }));
        Reject("NAME_TAKEN",()=>game.Create(req with { RequestId=Id(),Name="Hạ Vân "+number }));
        Reject("UNAUTHORIZED",()=>game.Read(id,"wrong"));
        Reject("INVALID_INPUT",()=>game.Input(id,token,1,2,1));
        Check(Read().Membership=="NONE" && Read().Affiliation==o.Affiliation && Read().Knowledge.Length==0,"origin state leak");
        Check(Read().Practice.Owned.Where(k=>k.StartsWith("art")).ToHashSet().SetEquals(o.Starters)
            && Read().Practice.Gear.Take(4).SequenceEqual([..o.Starters,"",""]), "two origin arts");
        Reject("OUT_OF_RANGE",()=>Do("engage"));
        Reject("CITY_ONLY",()=>Do("shopBuy","stone:copper"));
        void IdleTicks(int ticks){
            for(int n=0;n<ticks;n++){game.Input(id,token,++seq,0,0);game.Tick();}
        }
        foreach(var action in new[]{"strike","dodge","guard","talent"}){
            var cast=Do(action).Snapshot;
            Check(cast.Encounter!.Response==action && cast.Encounter.EnemyHp==100 && cast.Hp==200,"field skill");
            Reject("RECOVERY",()=>Do("strike"));
            IdleTicks(24);
        }
        Reject("RECOVERY",()=>Do("talent"));
        IdleTicks(100);
        Check(Read().Encounter!.NextHit==56 && Read().Inventory.Count==2,"field combat state leak");
        Reject("OUT_OF_RANGE",()=>Do("accept"));
        Go(world.Contact.X,world.Contact.Y);
        Reject("QUEST_STATE",()=>Do("gather","sample_a"));
        Do("accept");
        Reject("QUEST_INCOMPLETE",()=>Do("claim"));
        Reject("OUT_OF_RANGE",()=>Do("gather","sample_c"));
        Reject("INVALID_COMMAND",()=>Do("reward"));
        foreach (var t in world.Targets)
        {
            Go(t.X,t.Y);
            var cmd=new CommandRequest(Id(),"gather",t.Id);
            var result=game.Execute(id,token,cmd);
            Check(game.Execute(id,token,cmd).Snapshot.Version==result.Snapshot.Version,"double gather");
            Reject("REQUEST_REUSED",()=>game.Execute(id,token,cmd with {Action="claim"}));
        }
        Check(Read().Quest.State=="READY_TO_COMPLETE" && Read().Quest.Id=="Q0001_BITTER_WATER","convergence");
        if(number==1) {
            Go(world.Clue.X,world.Clue.Y);
            Do("inspect","silver_clue");
            Check(Read().Knowledge.Single().Level=="OBSERVED" && Read().Capabilities.Contains("UI_CAP_EVIDENCE"),"knowledge grant");
            Reject("ALREADY_OBSERVED",()=>Do("inspect","silver_clue"));
        }
        Go(world.Contact.X,world.Contact.Y);
        Parallel.For(0,10,_=>Do("claim"));
        game=new GameStore(content,path);
        var saved=Read();
        Check(saved.Quest.State=="COMPLETED" && saved.Copper==8 && saved.Inventory.Count==3 && saved.Inventory["item_bandage_plain"]==1 &&
            saved.Inventory.ContainsKey("item_bandage_plain") && saved.Unlocks.Contains("herbal_notebook"),"reward persistence");
        Check(saved.Knowledge.Length==(number==1?1:0),"personal knowledge leaked");
        for(int i=0;i<40;i++){game.Input(id,token,++seq,0,-1);game.Tick();}
        Check(Read().Y>=world.Obstacles[0].Y+world.Obstacles[0].Height,"crossed building");
        Go(780,780);
        Go(world.Cart.X-60,world.Cart.Y);
        Do("engage");
        void Wait(int ticks) {
            for(int n=0;n<ticks;n++){
                game.Input(id,token,++seq,1,0);
                game.Tick();
            }
        }
        var x=Read().X;
        var cmdStrike=new CommandRequest(Id(),"strike",null);
        game.Execute(id,token,cmdStrike);
        Check(game.Execute(id,token,cmdStrike).Snapshot.Encounter!.EnemyHp==79,"repeat damage");
        Reject("RECOVERY",()=>Do("strike"));
        Wait(48);
        Check(Read().X==x,"left duel");
        Do("dodge");
        Wait(8);
        Check(Read().Hp==200,"dodge");
        Wait(9);
        Reject("RECOVERY",()=>Do("dodge"));
        Wait(30);
        Do("guard");
        Wait(9);
        Check(Read().Hp==196,"guard");
        game.Stop(id);
        game=new GameStore(content,path);
        Check(Read().Encounter!.EnemyHp==79 && Read().Encounter!.Recovery==13,"resume duel");
        Wait(13);
        Check(Read().Encounter!.Recovery==0 && Read().Encounter!.TalentCooldown==0,
            $"cooldowns after reload {number}: {Read().Encounter}");
        Do("talent");
        Wait(12);
        Reject("RECOVERY",()=>Do("talent"));
        if(number==1){Check(Read().Hp==196&&Read().Encounter!.Haste>0,"herbalist");Do("drink","blood");Check(Read().Hp==200&&Read().Inventory["blood"]==2,"health potion");}
        if(number==3){Wait(23);Check(Read().Hp==196 && Read().Encounter!.Impact=="deflected","courtyard");}
        if(number==4){Do("strike");Check(Read().Encounter!.EnemyHp==38,"tracks");}
        if(number==2){
            Check(Read().Encounter!.NextHit==51,"caravan");
            Wait(51+48*8);
            Check(Read().Encounter!.State=="ASSISTED" && !Read().Inventory.ContainsKey("sample_rock_rat"),"assist");
        }else{
            for(int n=0;n<(number==4?2:4);n++){Wait(15); Do("strike");}
            Check(Read().Encounter!.State=="WON" && Read().Inventory["sample_rock_rat"]==1,"loot");
        }
        IdleTicks(20);
        var ended=Read();
        var free=Do("strike").Snapshot;
        Check(free.Encounter!.State==ended.Encounter!.State && free.Inventory.Count==ended.Inventory.Count,"repeat loot");
        Do("courier");
        Reject("ENCOUNTER_STATE",()=>Do("courier"));
        Check(Read().Knowledge.Any(k=>k.Id=="K_RAT_DUST")==(number==1),"evidence leak");
        game.Stop(id);
        game=new GameStore(content,path);
        Check(Read().Encounter!.MetCourier && Read().Copper==8, "cart persisted");
        var roadY = o.Lens switch { "herbs" => 790, "logistics"=>790, _=>775 };
        Go(1210,roadY); Go(1960,roadY); Go(2370,roadY);
        Go(world.Vendor.X,world.Vendor.Y);
        Reject("INVALID_LISTING",()=>Do("list","item_bandage_plain:copper:1"));
        Reject("CITY_ONLY",()=>Do("shopBuy","stone:copper"));
        Do("travel","thamlang:3");
        Reject("NO_OFFER",()=>Do("shopBuy","stone:stone"));
        var buy = new CommandRequest(Id(),"shopBuy","stone:copper");
        game.Execute(id,token,buy);
        Check(game.Execute(id,token,buy).Snapshot.Copper==4,"repeat purchase");
        Do("shopSell","stone:copper");
        Check(Read().Copper==7&&!Read().Inventory.ContainsKey("stone"),"sell to npc");
        var local=world.Vendor.Stock[1].Item;
        Do("shopBuy",local+":copper");
        Do("shopBuy","stone:copper");
        Reject("FUNDS",()=>Do("shopBuy","stone:copper"));
        Do("shopBuy",local+":stone");
        Check(Read().Inventory[local]==2 && Read().Copper==0,"barter with vendor");
        Reject("INVALID_LISTING",()=>Do("list",local+":copper:0"));
        Do("list",local+":copper:2");
        string Lot()=>System.Text.Json.JsonSerializer.SerializeToElement(game.Market(id,token),GameJson.Options)[0].GetProperty("id").GetString()!;
        var lot=Lot();
        Check(Read().Inventory[local]==1,"escrow");
        Reject("SELF_TRADE",()=>Do("take",lot));
        Do("withdraw",lot);
        Check(Read().Inventory[local]==2,"withdraw");
        game.Stop(id);
        Console.WriteLine("Passed Q0001, retries, authority and reload for "+o.Id);
    }
    CommandResult Trade(int i,string action,string target)=>game.Execute(players[i].CharacterId,players[i].Token,new(Id(),action,target));
    CharacterSnapshot Player(int i)=>game.Read(players[i].CharacterId,players[i].Token);
    string First()=>System.Text.Json.JsonSerializer.SerializeToElement(game.Market(players[0].CharacterId,players[0].Token),GameJson.Options)[0].GetProperty("id").GetString()!;
    Trade(0,"list","flower:rice:1");
    var flower=First();
    game=new GameStore(content,path);
    Reject("NOT_OWNER",()=>Trade(1,"withdraw",flower));
    Reject("FUNDS",()=>Trade(2,"take",flower));
    Trade(1,"take",flower);
    Reject("SOLD",()=>Trade(1,"take",flower));
    Check(Player(1).Inventory["flower"]==1 && Player(0).Inventory["rice"]==1,"item exchange");
    Trade(1,"shopSell","rice:copper");
    Trade(2,"shopSell","silk:copper");
    Trade(0,"list","flower:copper:2");
    var final=First();
    int sold=0;
    Parallel.For(1,3,i=>{
        try{Trade(i,"take",final);Interlocked.Increment(ref sold);}
        catch(GameException e)when(e.Code=="SOLD"){}
    });
    game=new GameStore(content,path);
    Check(sold==1 && Player(0).Copper==2 && Player(1).Copper+Player(2).Copper==2,"double market purchase");
    // A separate save for each origin keeps the commerce tests independent.
    for(int i=0;i<content.Origins.Length;i++){
        var storyPath=Path.Combine(directory.FullName,"trail"+i+".json");
        File.Copy(path,storyPath);
        var storyGame=new GameStore(content,storyPath);
        var h=players[i];
        CharacterSnapshot View()=>storyGame.Read(h.CharacterId,h.Token);
        CommandResult Advance(CommandRequest req)=>storyGame.Execute(h.CharacterId,h.Token,req);
        Advance(new(Id(),"travel","home"));
        var first=View();
        Check(first.Level==2&&first.Story!.Index==0,"old save after claim");
        Reject("OUT_OF_RANGE",()=>Advance(new(Id(),"story","0:0")));
        for(int n=0;n<5;n++){
            var step=View().Story!;
            Check(step.Index==n&&View().Level==new[]{2,2,3,4,5}[n],"story order");
            var state=JsonSerializer.Deserialize<SaveState>(File.ReadAllText(storyPath),GameJson.Options)!;
            var hero=state.Characters[h.CharacterId];
            hero.X=step.Target.X;hero.Y=step.Target.Y;
            File.WriteAllText(storyPath,JsonSerializer.Serialize(state,GameJson.Options));
            storyGame=new GameStore(content,storyPath);
            var request=new CommandRequest(Id(),"story",n+":"+(i%step.Options.Length));
            Reject("QUEST_STATE",()=>Advance(new(Id(),"story",n+":9")));
            int paid=Advance(request).Snapshot.Copper;
            Check(Advance(request).Snapshot.Copper==paid,"one reward per story step");
            Reject("QUEST_STATE",()=>Advance(request with {RequestId=Id()}));
        }
        storyGame=new GameStore(content,storyPath);
        var last=View();
        Check(last.Story?.Index==5 && last.Level==6 && last.Copper==first.Copper+38 && last.Practice.Jobs==first.Practice.Jobs+4,"end of chapter");
        Check(last.Knowledge.Any(k=>k.Id=="K_STORY_4") && last.Membership=="NONE","ravine evidence");
        Check(last.Stats.Attack>first.Stats.Attack&&last.Stats.Skill>first.Stats.Skill,"level attributes");
        Reject("WRONG_REGION",()=>Advance(new(Id(),"story","5:0")));
        if(i==0){
            for(int n=5;n<60;n++){
                var step=View().Story!;
                Check(step.Index==n && View().Level==n+1 && step.Count==0,"trail order");
                Check(content.Regions[step.Region].Posts[step.Post].Name==step.Station,"trail destination");
                var state=JsonSerializer.Deserialize<SaveState>(File.ReadAllText(storyPath),GameJson.Options)!;
                var hero=state.Characters[h.CharacterId];
                hero.Journey=new(Region:step.Region);
                hero.Encounter=new();
                hero.Mana=hero.MaxMana;
                hero.Receipts.Clear(); // Bound fixture size across repeated simulated trips.
                if(step.Task=="brew")
                    foreach(var herb in content.Alchemy.Recipes[0].Ingredients)hero.Inventory[herb]=step.Need;
                hero.X=step.Target.X;hero.Y=step.Target.Y;
                void RestoreTrail(){
                    File.WriteAllText(storyPath,JsonSerializer.Serialize(state,GameJson.Options));
                    storyGame=new GameStore(content,storyPath);
                }
                RestoreTrail();
                var request=new CommandRequest(Id(),"story",n+":0");
                if(step.Need>0){
                    Reject("OBJECTIVE",()=>Advance(request));
                    for(int k=0;k<step.Need;k++){
                        CommandRequest activity;
                        if(step.Task=="brew")activity=new(Id(),"brew","0");
                        else if(step.Task=="cast")activity=new(Id(),"cast","0:");
                        else{
                            // Seed only positions and remaining HP. Exercise each real
                            // hand-in, strike, objective credit and retry through Execute.
                            if(step.Task=="escort")Advance(new(Id(),"contract","escort"));
                            else if(k==0)Advance(new(Id(),"travel",step.Region+":"+step.Post));
                            state=JsonSerializer.Deserialize<SaveState>(File.ReadAllText(storyPath),GameJson.Options)!;
                            hero=state.Characters[h.CharacterId];
                            if(step.Task=="escort"){
                                var dest=content.Regions[step.Region].Posts[hero.Journey.Destination];
                                hero.X=dest.X;hero.Y=dest.Y;
                                activity=new(Id(),"deliver","");
                            }else{
                                Check(step.Task is "hunt" or "elite","unknown trail task");
                                var beast=state.Areas[step.Region].Beasts.First(b=>b.Id!="boss"&&(step.Task=="elite"?b.Kind>0:b.Kind==0));
                                hero.Encounter=new();
                                beast.Hp=1;beast.X=hero.X+60;beast.Y=hero.Y;
                                activity=new(Id(),"strike",beast.Id);
                            }
                            RestoreTrail();
                        }
                        var result=Advance(activity);Advance(activity);
                        if(activity.Action=="strike")Check(result.Snapshot.Encounter!.AimAt!=null,"weapon aim");
                        Check(View().Story!.Count==k+1,"single objective credit "+step.Task);
                    }
                    if(step.Task=="escort"){
                        state=JsonSerializer.Deserialize<SaveState>(File.ReadAllText(storyPath),GameJson.Options)!;
                        hero=state.Characters[h.CharacterId];
                        hero.X=step.Target.X;hero.Y=step.Target.Y;
                        RestoreTrail();
                    }
                }
                var done=Advance(request).Snapshot;
                Check(done.Level==Math.Min(60,n+2) && done.Knowledge.Any(k=>k.Id=="K_STORY_"+n),"trail completion");
                Reject("QUEST_STATE",()=>Advance(request with {RequestId=Id()}));
            }
            storyGame=new GameStore(content,storyPath);
            Check(View().Story==null && View().Level==60,"trail end");
            var veteran=JsonSerializer.Deserialize<SaveState>(File.ReadAllText(storyPath),GameJson.Options)!;
            var elder=veteran.Characters[h.CharacterId];
            elder.StoryStep=47;
            elder.Practice.Realm=4;
            elder.Practice.Layer=0;
            elder.Hp=elder.MaxHp;
            File.WriteAllText(storyPath,JsonSerializer.Serialize(veteran,GameJson.Options));
            storyGame=new GameStore(content,storyPath);
            Check(View().Level==48 && View().Hp==1140 && View().MaxMana==440 && View().Stats.Attack>=97 && View().Stats.Skill>=77 && View().Stats.Defense>=23,"cultivation and story progression");
        }
    }
    Console.WriteLine("Passed four origins, three routes, story through level 60, five activity types, range, retry and reload");
    {
        var file=Path.Combine(directory.FullName,"notes.json");
        var h=players[0];
        var seed=JsonSerializer.Deserialize<SaveState>(File.ReadAllText(path),GameJson.Options)!;
        var hero=seed.Characters[h.CharacterId];
        hero.QuestState="COMPLETED";
        hero.Encounter=new();
        GameStore Start(int level){
            hero.StoryStep=level-1;
            hero.TrailCount=0;
            hero.TrailFinding="";
            hero.Journey=new();
            File.WriteAllText(file,JsonSerializer.Serialize(seed,GameJson.Options));
            return new GameStore(content,file);
        }
        GameStore Load()=>new(content,file);
        StoryStep Read(GameStore g)=>g.Read(h.CharacterId,h.Token).Story!;
        CommandResult Send(GameStore g, CommandRequest req)=>g.Execute(h.CharacterId,h.Token,req);
        void PlaceHero(StoryStep step, Point point, int count=0){
            hero.Journey=new(step.Region);
            hero.X=point.X;hero.Y=point.Y;hero.TrailCount=count;
            File.WriteAllText(file,JsonSerializer.Serialize(seed,GameJson.Options));
        }
        var solutions=new Dictionary<int,string>{
            [8]="1",[9]="102",[11]="210",[16]="31",[21]="2",[24]="30",[27]="201",[31]="1",
            [33]="210",[38]="2",[40]="10",[41]="1",[45]="201",[51]="20",[57]="2",[58]="120"
        };
        var visited=new HashSet<string>();
        for(var level=6;level<=60;level++){
            var gameAtHome=Start(level);
            var step=Read(gameAtHome);
            Check(step.Lead.Length>0 && (step.Next.Length==0)==(level==60),"story introduction or next stop");
            Check((step.Clue!=null)==solutions.ContainsKey(level),"missing investigation "+level);
            if(step.Clue is not { } clue)continue;
            visited.Add(step.Region);
            var attempt=new CommandRequest(Id(),"decipher",step.Index+":"+solutions[level]);
            Reject("WRONG_REGION",()=>Send(gameAtHome,attempt));
            PlaceHero(step,step.Target);
            Reject("OUT_OF_RANGE",()=>Send(Load(),attempt));
            PlaceHero(step,clue.Point);
            var g=Load();
            Reject("QUEST_STATE",()=>Send(g,new(Id(),"decipher","-1:0")));
            Reject("CLUE_MISS",()=>Send(g,new(Id(),"decipher",step.Index+":"+(solutions[level]=="1"?"0":"1"))));
            if(clue.Ordered)Reject("CLUE_MISS",()=>Send(g,new(Id(),"decipher",step.Index+":"+new string(solutions[level].Reverse().ToArray()))));
            Check(Read(g).Count==0,"incorrect solution changed progress");
            var result=Send(g,attempt);
            var saved=Read(Load());
            Check(saved.Count==step.Need && saved.Clue==null && saved.Finding==result.Message,"lost solution "+level);
            Check(result.Snapshot.Copper==hero.Copper && result.Snapshot.Practice.Hunts==hero.Practice.Hunts && result.Snapshot.Mana==hero.Mana,"unexpected reward or combat credit");
            Check(Send(g,attempt).Snapshot.Version==result.Snapshot.Version,"replayed solution");
            Reject("QUEST_STATE",()=>Send(g,attempt with { RequestId=Id() }));
            var copy=JsonSerializer.Deserialize<SaveState>(File.ReadAllText(file),GameJson.Options)!;
            copy.Characters[h.CharacterId].X=step.Target.X;copy.Characters[h.CharacterId].Y=step.Target.Y;
            File.WriteAllText(file,JsonSerializer.Serialize(copy,GameJson.Options));
            var done=Send(Load(),new(Id(),"story",step.Index+":0")).Snapshot;
            Check(done.Copper==hero.Copper+step.Reward && done.Story!.Finding=="" && done.Knowledge.Any(k=>k.Detail.Contains(saved.Finding)),"lost finding at hand-in");
        }
        Check(visited.Count==5,"not all five maps");
        foreach(var (level,later) in new[]{(8,36),(10,47),(15,38),(20,42),(26,45)}){
            var leads=new HashSet<string>();var replies=new HashSet<string>();var locations=new HashSet<Point>();
            for(int answer=0;answer<2;answer++){
                var step=Read(Start(level));
                PlaceHero(step,step.Target,step.Need);
                var req=new CommandRequest(Id(),"story",step.Index+":"+answer);
                var g=Load();
                var done=Send(g,req).Snapshot;
                Check(Send(g,req).Snapshot.Copper==hero.Copper+step.Reward,"duplicate promise reward");
                var after=Read(Load());
                leads.Add(after.Lead);
                var at=after.Clue!.Point;
                locations.Add(at);
                var map=content.Regions[after.Region];
                Check(!map.Obstacles.Any(r=>at.X>r.X-80&&at.X<r.X+r.Width+80&&at.Y>r.Y-80&&at.Y<r.Y+r.Height+80),"clue blocked");
                var state=JsonSerializer.Deserialize<SaveState>(File.ReadAllText(file),GameJson.Options)!;
                var player=state.Characters[h.CharacterId];
                player.Journey=new(after.Region);player.X=at.X;player.Y=at.Y;
                File.WriteAllText(file,JsonSerializer.Serialize(state,GameJson.Options));
                var solution=answer==0 ? solutions[level+1] : level switch {
                    8=>"120",10=>"021",15=>"03",20=>"0",26=>"120",_=>throw new InvalidOperationException()
                };
                if(answer==1)Reject("CLUE_MISS",()=>Send(Load(),new(Id(),"decipher",after.Index+":"+solutions[level+1])));
                Check(Send(Load(),new(Id(),"decipher",after.Index+":"+solution)).Snapshot.Story!.Finding.Length>0,"follow-up puzzle");
                player.StoryStep=later-1;
                File.WriteAllText(file,JsonSerializer.Serialize(state,GameJson.Options));
                replies.Add(Read(Load()).Lead);
            }
            Check(leads.Count==2 && locations.Count==2 && replies.Count==2,"promise lost "+level);
        }
        Console.WriteLine("Passed 16 investigations, all regions, five choices, later callbacks, reload and retries");
    }
    Console.WriteLine("Passed NPC stock, player escrow, barter, concurrent purchase and persistence");

    Check(content.Gallery.Catalog.Length==255 && content.Gallery.Catalog.Count(t=>t.Seal)==7,"gallery");
    Trade(0,"profile","Nam Khê|Giữ trạm");
    Reject("NAME_TAKEN",()=>Trade(1,"profile","Nam Khê|"));
    Reject("SEALED",()=>Trade(0,"learn","art96"));
    Reject("SEALED",()=>Trade(0,"learn","relic120"));
    Reject("LOCKED",()=>Trade(0,"learn","art95"));
    Reject("LOCKED",()=>Trade(0,"promote",""));
    Trade(0,"learn","art0");
    Reject("BAD_SLOT",()=>Trade(0,"equip","art0:7"));
    Trade(0,"equip","art0:1");
    Trade(0,"learn","relic0");
    Trade(0,"equip","relic0:4");
    Check(Player(0).Mana==200&&Player(0).MaxMana==200&&Player(0).MaxHp==200,"starting pools");
    var practiceCast=new CommandRequest(Id(),"cast","1:");
    for(int n=0;n<2;n++)game.Execute(players[0].CharacterId,players[0].Token,practiceCast);
    Check(Player(0).Mana==200-content.Gallery.Catalog[0].Mana,"charge once");
    Trade(0,"cast","4:");
    Check(Player(0).Encounter!.Form=="relic0","chain without waiting");
    game=new GameStore(content,path);
    Check(Player(0).Practice.Mastery["art0"]==1 && Player(0).Practice.Bio=="Giữ trạm"&&Player(0).Practice.Gear[4]=="relic0","gallery state");
    Console.WriteLine("Passed profile, gallery locks, equipment, cooldown and mastery");

    var clock = new WorldClock();
    path=Path.Combine(directory.FullName,"expeditions.json");
    players.Clear();
    game=new GameStore(content,path,clock);
    foreach(var origin in content.Origins)
        players.Add(game.Create(new(Id(),"Kha "+players.Count,origin.Id,"male")));
    Reject("OUT_OF_RANGE",()=>Trade(0,"travel","outskirts:0"));
    // Reposition isolated test characters between scenarios without exposing a teleport API.
    void Arrange(Action<SaveState> setup){
        var save=JsonSerializer.Deserialize<SaveState>(File.ReadAllText(path),GameJson.Options)!;
        setup(save);
        File.WriteAllText(path,JsonSerializer.Serialize(save,GameJson.Options));
        game=new GameStore(content,path,clock);
    }
    void MoveTo(CharacterState c,Point p){c.X=p.X;c.Y=p.Y;c.Encounter=new();}
    Arrange(save=>{foreach(var c in save.Characters.Values)MoveTo(c,GameStore.HomeGate);});
    for(int i=0;i<4;i++)Trade(i,"travel","outskirts:0");
    long seqNo=0;
    void Step(int ticks=1){
        for(int n=0;n<ticks;n++){
            foreach(var p in players)game.Input(p.CharacterId,p.Token,++seqNo,0,0);
            game.Tick();
        }
    }
    // Impact is a distinct server event. Rest by itself must not replay a strike.
    var beforeAttack=File.ReadAllText(path);
    var firstMob=content.Regions["outskirts"].Spawns[1];
    var visitor=Player(3).Id;
    Arrange(save=>MoveTo(save.Characters[visitor],firstMob));
    JsonElement Attack()=>Field(3).GetProperty("mobs").EnumerateArray().Single(m=>m.GetProperty("id").GetString()=="mob1");
    Step(2);
    Check(Attack().GetProperty("windup").GetInt32()==8&&Attack().GetProperty("aimAt").GetProperty("x").GetDouble()==firstMob.X,"beast aims at visitor");
    Step(14);
    Check(Attack().GetProperty("strikeTick").GetInt64()==0&&Player(3).Hp==200,"wait for impact");
    Step(2);
    var contactTick=Attack().GetProperty("strikeTick").GetInt64();
    Check(contactTick>0&&Player(3).Hp<200,"strike on contact");
    Step(4);
    Check(Attack().GetProperty("strikeTick").GetInt64()==contactTick,"single strike in recovery");
    File.WriteAllText(path,beforeAttack);
    game=new GameStore(content,path,clock);
    Trade(3,"travel","grotto:2");
    Step();
    Reject("OUT_OF_RANGE",()=>Trade(1,"strike",Player(3).Id));
    Trade(0,"contract","escort");
    Reject("CARGO",()=>Trade(0,"travel","outskirts:1"));
    Reject("WRONG_POST",()=>Trade(0,"deliver",""));
    Trade(1,"contract","raid");
    Trade(2,"contract","hunt");
    Reject("CONTRACT",()=>Trade(2,"travel","home"));
    Trade(2,"strike",Player(0).Id);
    Check(Player(0).Hp==180 && Player(2).Journey.Job=="hunt","PvP during a hunt at a post");
    for(int i=0;i<9;i++){Trade(1,"strike",Player(0).Id);Step(15);}
    Check(Player(1).Copper==9 && Player(0).Hp==200 && Player(0).Journey.Job=="" && Player(1).Journey.Job=="","raid settlement");
    Trade(0,"contract","escort");
    var destination=content.Regions["outskirts"].Posts[Player(0).Journey.Destination];
    var courierId=Player(0).Id;
    Arrange(save=>MoveTo(save.Characters[courierId],destination));
    var delivery=new CommandRequest(Id(),"deliver",null);
    for(int n=0;n<2;n++) game.Execute(courierId,players[0].Token,delivery);
    Check(Player(0).Copper==12 && Player(0).Journey.Job=="","duplicate delivery");
    Reject("WRONG_POST",()=>Trade(0,"deliver",""));
    Console.WriteLine("Passed post restrictions, cross-region isolation, PvP, raid and delivery");

    var hunter=Player(2).Id;
    for(int j=1;j<=3;j++){
        Arrange(save=>MoveTo(save.Characters[hunter],content.Regions["outskirts"].Spawns[j]));
        for(int hit=0;hit<(j==3?5:3);hit++){Trade(2,"strike","mob"+j);Step(15);}
    }
    Check(Player(2).Copper==9 && Player(2).Journey.Job=="","hunt settlement");
    var boss=content.Regions["outskirts"].Spawns[0];
    Arrange(save=>{
        foreach(var c in save.Characters.Values.Where(c=>c.Journey.Region=="outskirts"))MoveTo(c,boss);
        save.Areas["outskirts"].Beasts[0].Hp=60;
    });
    Trade(0,"strike","boss");Step(15);
    Trade(0,"strike","boss");
    game.Stop(courierId);
    int slayer=-1;
    var blows=new[]{new CommandRequest(Id(),"strike","boss"),new CommandRequest(Id(),"strike","boss")};
    Parallel.For(1,3,i=>{
        try{
            game.Execute(players[i].CharacterId,players[i].Token,blows[i-1]);
            Check(Interlocked.CompareExchange(ref slayer,i,-1)==-1,"duplicate slayer");
        }
        catch(GameException e)when(e.Code=="OUT_OF_RANGE"){}
    });
    Check(slayer>0,"no slayer");
    game=new GameStore(content,path,clock);
    game.Execute(players[slayer].CharacterId,players[slayer].Token,blows[slayer-1]);
    Reject("OUT_OF_RANGE",()=>Trade(3-slayer,"strike","boss"));
    Check(Player(slayer).Inventory["beast_core"]==1 && Player(slayer).Inventory["stone"]==2,"incomplete drop");
    Check(Player(0).Inventory.Count==2 && Player(0).Copper==13 && Player(0).Journey.Events==2,"offline assist");
    Check(Player(3-slayer).Inventory.Count==2 && Player(1).Copper==9 && Player(2).Copper==9 && Player(3).Copper==0,"unexpected bonus");
    clock.Utc=clock.Utc.AddSeconds(1);
    Trade(3-slayer,"strike","boss");
    var reset=JsonSerializer.Deserialize<SaveState>(File.ReadAllText(path),GameJson.Options)!.Areas["outskirts"];
    Check(reset.Slayer==null && reset.Beasts[0].Hp==400 && reset.Beasts[0].Contributors.Count==1,"midnight reset");
    Console.WriteLine("Passed hunt, contested last hit, offline assist, reload, retry and Vietnam midnight reset");
    Reject("CITY_ONLY",()=>Trade(0,"learn","robe0"));
    Trade(0,"travel","thamlang:3");
    Trade(0,"learn","robe0");
    Trade(0,"equip","robe0:11");
    Check(Player(0).Copper==5,"robe price");
    Check(Player(0).Stats.Defense==2 && Player(0).Stats.Recovery==2,"robe protection");
    var protectedStats=Player(0).Stats;
    Check(protectedStats.Mitigate(21)==19 && protectedStats.Mitigate(0)==0 && protectedStats.Delay(120)==118,"robe effectiveness");
    var duelHero=new CharacterState{Id=Id(),Token=Id(),Name="Một",OriginId=content.Origins[0].Id,Body="male"};
    var encounter=duelHero.Encounter;
    encounter.State="ACTIVE";encounter.NextHit=1;
    encounter.Act(duelHero,"talent","herbs",protectedStats);
    Check(encounter.TalentCooldown==118,"shorter talent cooldown");
    encounter.Tick(duelHero,protectedStats);
    Check(duelHero.Hp==181,"robe mitigates actual rat attack");
    Trade(0,"remove","11");
    Check(Player(0).Stats.Defense==0 && Player(0).Stats.Recovery==0,"remove protection");
    Trade(0,"equip","robe0:11");
    Reject("OWNED",()=>Trade(0,"learn","robe0"));
    Reject("BODY",()=>Trade(0,"learn","robe1"));
    Reject("FUNDS",()=>Trade(0,"learn","robe24"));
    Arrange(save=>{
        var c=save.Characters[courierId];
        c.Hp=200;c.Practice.Jobs=47;c.Practice.Bosses=4;
        c.Encounter=new();
    });
    Reject("LOCKED",()=>Trade(0,"promote","0:0"));
    Arrange(save=>{
        var c=save.Characters[courierId];
        c.StoryStep=60;c.Practice.Hunts=130;c.Practice.Elites=42;
    });
    for(int n=1;n<=15;n++){
        var trial=Player(0).Trial!;
        Check(trial.Ready,"ready for "+trial.Name);
        Reject("STALE",()=>Trade(0,"promote","invalid"));
        if(n%3==0){
            Reject("RETREAT",()=>Trade(0,"promote",trial.Key));
            Trade(0,"town.return","");
            Trade(0,"town.retreat","");
            Check(Player(0).Journey.Region=="dongphu","private retreat");
        }
        var p=Trade(0,"promote",trial.Key).Snapshot.Practice;
        Check(p.Realm==n/3 && p.Layer==n%3,"realm layer");
    }
    Arrange(save=>{
        var c=save.Characters[courierId];c.StoryStep=0;c.Journey=new("outskirts");MoveTo(c,boss);
    });
    Check(Player(0).MaxMana==500&&Player(0).Mana==500,"realm capacity");
    Reject("CAP",()=>Trade(0,"promote",""));
    Trade(0,"travel","thamlang:3");
    Trade(0,"learn","robe24");
    Trade(0,"travel","outskirts:0");
    Arrange(save=>MoveTo(save.Characters[courierId],boss));
    Check(Player(0).Copper==5,"earned costume");
    Reject("FUNDS",()=>Trade(0,"learn","relic10"));
    Arrange(save=>{var c=save.Characters[courierId];c.Copper=5000;c.Inventory["stone"]=2000;});
    Reject("FUNDS",()=>Trade(0,"learn","relic119"));
    Check(!Player(0).Claimed.Contains("relic119"),"failed purchase must not consume claim");
    Trade(0,"learn","relic107");
    Check(Player(0).Copper==5000 && Player(0).Inventory["stone"]==250,"stone-only weapon");
    Reject("OWNED",()=>Trade(0,"learn","relic107"));
    Trade(0,"learn","art95");
    Trade(0,"equip","art95:0");
    foreach(var (item,slot) in new[]{("relic8",8),("relic9",9),("relic10",7),("relic14",10)}){
        Trade(0,"learn",item);
        Trade(0,"equip",item+":"+slot);
    }
    Check(Player(0).MaxHp==300 && Player(0).Stats.Attack==46 && Player(0).Stats.Skill==20 && Player(0).Stats.Defense==11,"equipped stats after promotion");
    Reject("BAD_SLOT",()=>Trade(0,"cast","10:boss"));
    Trade(0,"cast","0:boss");
    var endState=JsonSerializer.Deserialize<SaveState>(File.ReadAllText(path),GameJson.Options)!;
    Check(endState.Areas["outskirts"].Beasts[0].Hp==400-(content.Gallery.Catalog[95].Damage+20)*13/10,"full health bonus");
    Trade(3,"travel","seal:1");
    endState=JsonSerializer.Deserialize<SaveState>(File.ReadAllText(path),GameJson.Options)!;
    Check(endState.Areas["seal"].Beasts[0].Max>420,"forbidden boss");
    SaveState Saved()=>JsonSerializer.Deserialize<SaveState>(File.ReadAllText(path),GameJson.Options)!;
    void Duel(string art, int health=80){
        Arrange(save=>{
            var c=save.Characters[courierId];
            MoveTo(c,boss);c.Hp=health;c.Mana=c.MaxMana;c.Practice.Owned.Add(art);
            c.Practice.Gear[0]=art;
            foreach(var m in save.Areas["outskirts"].Beasts){
                m.X=boss.X+800;m.Y=boss.Y;m.Rest=100;m.Hp=m.Max;m.Slow=m.Mark=m.Weak=0;
            }
        });
    }
    Duel("art95");
    Arrange(save=>save.Characters[courierId].Mana=0);
    Reject("LOW_MANA",()=>Trade(0,"cast","0:"));
    Check(Player(0).Encounter!.Recovery==0&&Player(0).Practice.Mastery["art95"]==1,"mana rejection");
    Step(20);Check(Player(0).Mana==0,"no passive regeneration");
    Trade(0,"drink","vigor");Check(Player(0).Mana==100,"vigor potion");
    Duel("art95");
    Reject("OUT_OF_RANGE",()=>Trade(0,"cast","0:boss"));
    Check(Player(0).Mana==500&&Player(0).Encounter!.FormCooldown==0&&Player(0).Practice.Mastery["art95"]==1,"cast rollback");
    Arrange(save=>save.Areas["outskirts"].Beasts[0].X=boss.X);
    Trade(0,"cast","0:boss");
    Check(Saved().Areas["outskirts"].Beasts[0].Hp==420-Player(0).Stats.Skill-content.Gallery.Catalog[95].Damage,"injured cast");
    Duel("art1");
    Arrange(save=>{
        var m=save.Areas["outskirts"].Beasts;
        m[1].X=boss.X+300;m[2].X=boss.X+100;m[3].X=boss.X-100;
        m[4].X=boss.X+200;m[4].Y+=65;
    });
    Trade(0,"cast","0:mob1");
    var line=Saved().Areas["outskirts"].Beasts;
    Check(line[1].Slow==20&&line[2].Slow==20&&line[3].Slow==0&&line[4].Slow==0,"line corridor");
    var beam=Player(0).Encounter!;
    Check(beam.CastFrom==boss&&beam.AimAt==new Point(boss.X+300,boss.Y)&&beam.Impacts.Length==2,"world beam anchors");
    void Targets(params (double x,double y)[] offsets){
        Arrange(save=>{
            var mobs=save.Areas["outskirts"].Beasts;
            for(int n=0;n<offsets.Length;n++){
                var m=mobs[n+1];m.X=boss.X+offsets[n].x;m.Y=boss.Y+offsets[n].y;
            }
        });
    }
    Duel("art7");
    Targets((428,0),(425,3),(85,0));
    Trade(0,"cast","0:mob1");
    Check(Player(0).Encounter!.Impacts.SequenceEqual(new[]{new Point(boss.X+428,boss.Y)}),"single target at maximum reach");
    Duel("art7");Targets((429,0));
    Reject("OUT_OF_RANGE",()=>Trade(0,"cast","0:mob1"));
    Duel("art9");Targets((0,-220),(90,-105),(108,-100),(0,70));
    Trade(0,"cast","0:mob1");
    Check(Player(0).Encounter!.Impacts.Length==2,"fan faces north and excludes flanks");
    Duel("art5");Targets((0,200),(85,0),(-90,0));
    Trade(0,"cast","0:mob1");
    Check(Player(0).Encounter!.Impacts.SequenceEqual(new[]{new Point(boss.X,boss.Y+200),new Point(boss.X+85,boss.Y)}),"twin follows selected and nearest");
    Duel("art6");Targets((310,0),(435,0),(436,0),(0,0));
    Trade(0,"cast","0:mob1");
    Check(Player(0).Encounter!.Impacts.Length==2,"field uses selected point and radius");
    Duel("art2");Targets((0,0),(208,0),(0,-207),(-209,0));
    Trade(0,"cast","0:mob4");
    Check(Player(0).Encounter!.Impacts.Length==3,"nova centered on caster");
    Duel("art3");Targets((0,116));
    Trade(0,"cast","0:mob1");
    Check(Player(0).Encounter!.Impacts.Length==0&&Player(0).Hp==94,"no phantom hits for empty cast");
    Duel("art4");
    Arrange(save=>{
        var m=save.Areas["outskirts"].Beasts;
        for(int k=1;k<5;k++)m[k].X=boss.X+120*k;
        m[1].Hp=m[1].Max=180;
    });
    Trade(0,"cast","0:mob1");
    var chain=Saved().Areas["outskirts"].Beasts;
    Check(chain[1].Mark==40&&chain[2].Mark==40&&chain[3].Mark==40&&chain[4].Mark==0,"chain length");
    Step(15);Trade(0,"strike","mob1");
    var marked=Saved().Areas["outskirts"].Beasts[1];
    Check(marked.Mark==0&&marked.Hp==chain[1].Hp-Player(0).Stats.Attack-12,"one-hit mark");
    Duel("art6");
    var cores=Player(0).Inventory.GetValueOrDefault("beast_core");
    var assists=Player(2).Copper;
    Arrange(save=>{
        var m=save.Areas["outskirts"].Beasts;
        m[0].Contributors.Clear();m[0].Contributors.Add(hunter);
        for(int k=0;k<4;k++){m[k].X=boss.X+250+k*20;m[k].Hp=1;}
        var c=save.Characters[courierId];c.Journey=c.Journey with {Job="hunt",Count=0};
    });
    Trade(0,"cast","0:mob1");
    Check(Player(0).Inventory["beast_core"]==cores+1&&Player(2).Copper==assists+1&&Player(0).Journey.Job=="","area payout and hunt");
    Duel("art4");
    Arrange(save=>{
        var target=save.Characters[hunter];MoveTo(target,boss);target.Hp=100;target.Encounter.Deflect=20;
    });
    Step();Trade(0,"cast","0:"+hunter);
    Check(Player(2).Hp==100&&Player(2).Encounter!.Mark==0&&Player(2).Encounter!.Deflect==0,"deflect blocks status");
    Duel("art4");Step();Trade(0,"cast","0:"+hunter);
    Check(Player(2).Encounter!.Mark==80&&Player(2).Hp<100,"PvP mark");
    Duel("art11");
    Arrange(save=>save.Characters[courierId].Encounter.Mark=40);
    Trade(0,"cast","0:boss");
    Check(Player(0).Encounter!.Mark==0,"cleanse ignores distant selection");
    Duel("art3");
    Arrange(save=>{
        var c=save.Characters[courierId];c.Practice.Owned.Add("relic24");c.Practice.Gear[8]="relic24";
    });
    Trade(0,"cast","0:");
    Check(Player(0).Hp==100,"sprout passive");
    Duel("art66",40);
    Arrange(save=>{
        var e=save.Characters[courierId].Encounter;
        e.Bind=e.Mark=e.Weak=e.Slow=60;
    });
    Trade(0,"cast","0:");
    Check(Player(0).Hp==72&&Player(0).Encounter!.Bind==0,"purify counts four debuffs");
    Duel("art67");Arrange(save=>save.Areas["outskirts"].Beasts[1].X=boss.X+85);
    Trade(0,"cast","0:mob1");
    Check(Saved().Areas["outskirts"].Beasts[1].Bind==12,"bind");
    Duel("art4");
    Arrange(save=>{
        var c=save.Characters[courierId];
        c.Practice.Owned.Add("relic1");c.Practice.Gear[4]="relic1";
        var m=save.Areas["outskirts"].Beasts[0];m.X=boss.X+100;
    });
    Trade(0,"cast","0:boss");
    Step(content.Gallery.Catalog[4].Cooldown);
    foreach(var peer in players.Skip(1))game.Stop(peer.CharacterId);
    var beforeRupture=Saved().Areas["outskirts"].Beasts[0];
    Trade(0,"cast","4:boss");
    var afterRupture=Saved().Areas["outskirts"].Beasts[0];
    Check(afterRupture.Mark==0&&beforeRupture.Hp-afterRupture.Hp==content.Gallery.Catalog[101].Damage+Player(0).Stats.Skill+12+26,"mark and rupture combo");
    Duel("art25",8);Reject("LOW_HP",()=>Trade(0,"cast","0:"));
    Check(Player(0).Hp==8&&Player(0).Encounter!.Recovery==0,"blood cost rollback");
    // Run every obtainable action in an isolated area from the correct slot.
    var playable=content.Gallery.Catalog.Where(x=>x.Damage>0&&!x.Seal).ToArray();
    Check(playable.Length==195,"playable roster");
    foreach(var spell in playable){
        int slotIndex=spell.Slot switch{"art"=>0,"weapon"=>7,_=>4};
        Arrange(save=>{
            var c=save.Characters[courierId];
            MoveTo(c,boss);c.Hp=80;c.Mana=c.MaxMana;
            c.Practice.Gear=Enumerable.Repeat("",12).ToArray();
            c.Practice.Owned.Add(spell.Id);c.Practice.Gear[slotIndex]=spell.Id;
            var m=save.Areas["outskirts"].Beasts[0];
            m.Hp=m.Max;m.X=boss.X+85;m.Y=boss.Y;m.Mark=m.Bind=m.Weak=m.Slow=0;
        });
        Trade(0,"cast",slotIndex+":boss");
        var hit=Saved().Areas["outskirts"].Beasts[0];
        var refund=spell.Effect switch{"reap"=>Player(0).Encounter!.Impacts.Length*3,"drain"=>8,_=>0};
        Check(Player(0).Mana==Player(0).MaxMana-spell.Mana+refund&&spell.Mana>0,"mana cost "+spell.Id);
        Check(hit.Hp<hit.Max&&Player(0).Encounter!.Impacts.Length>0,"no impact "+spell.Id);
        if(spell.Effect=="push")Check(hit.X>boss.X+85,"push "+spell.Id);
        if(spell.Effect=="pull")Check(hit.X<boss.X+85,"pull "+spell.Id);
    }
    Arrange(save=>{
        save.SchemaVersion=1;
        save.Characters[courierId].Hp=73;
    });
    Check(Player(0).Hp==146&&Player(0).Mana==500,"upgrade old save");
    Trade(0,"profile","Kha Mới|Đầu bến");
    game=new GameStore(content,path,clock);
    Check(Player(0).Hp==146,"migration only once");
    path=Path.Combine(directory.FullName,"alchemy.json");
    players.Clear();
    game=new GameStore(content,path,clock);
    foreach(var origin in content.Origins)
        players.Add(game.Create(new(Id(),"Vân "+players.Count,origin.Id,"female")));
    foreach(var p in players)
        Check(p.Snapshot.Inventory["blood"]==3&&p.Snapshot.Inventory["vigor"]==3,"starter flasks");
    Reject("POOL_FULL",()=>Trade(0,"drink","blood"));
    Reject("POOL_FULL",()=>Trade(0,"drink","vigor"));
    Reject("CITY_ONLY",()=>Trade(0,"brew","0"));
    Arrange(save=>{
        save.SchemaVersion=2;
        foreach(var hero in save.Characters.Values){
            hero.Inventory.Clear();
            hero.Copper=20;
        }
    });
    Trade(0,"travel","thamlang:0");
    Trade(1,"travel","thamlang:0");
    for(int n=0;n<11;n++){
        Trade(0,"travel","thamlang:"+n);
        Trade(0,"enterHall","");
        Check(Player(0).Journey.Room==n+1,"inside hall "+n);
        Reject("GATE",()=>Trade(0,"enterHall",""));
        Trade(0,"leaveHall","");
        Check(Player(0).Journey.Room==0,"outside hall "+n);
    }
    Trade(0,"enterHall","");
    Step();
    Check(Field(0).GetProperty("players").GetArrayLength()==0,"interior isolated from street");
    Trade(1,"travel","thamlang:10");
    Trade(1,"enterHall","");
    Step();
    Check(Field(0).GetProperty("players").GetArrayLength()==1,"same interior");
    Trade(1,"travel","thamlang:0");
    Trade(0,"travel","thamlang:0");
    Check(Player(0).Journey.Room==0,"travel clears interior");
    Step();
    Reject("PEACEFUL",()=>Trade(0,"strike",Player(1).Id));
    Reject("PEACEFUL",()=>Trade(0,"cast","1:"+Player(1).Id));
    Reject("PEACEFUL",()=>Trade(0,"contract","hunt"));
    Trade(0,"cast","1:");
    Check(Player(1).Hp==200&&Player(0).Encounter!.Impacts.Length==0,"safe area nova");
    Reject("FUNDS",()=>Trade(0,"brew","0"));
    Reject("OUT_OF_RANGE",()=>Trade(0,"forage","1"));
    Trade(0,"travel","thamlang:1");
    Reject("BAD_FORMULA",()=>Trade(0,"forage","72"));
    Reject("NO_OFFER",()=>Trade(0,"herbBuy","blood"));
    Trade(0,"forage","1");
    Reject("GROWING",()=>Trade(0,"forage","1"));
    Trade(0,"herbBuy","herb0");
    Reject("OUT_OF_RANGE",()=>Trade(0,"brew","1"));
    Trade(0,"travel","thamlang:0");
    Reject("FUNDS",()=>Trade(0,"brew","0"));
    Check(Player(0).Inventory["herb0"]==1,"partial formula rollback");
    var brew=new CommandRequest(Id(),"brew","1");
    for(int i=0;i<2;i++)game.Execute(Player(0).Id,players[0].Token,brew);
    Check(Player(0).Inventory["vigor"]==4&&content.Alchemy.Recipes[1].Ingredients.All(id=>!Player(0).Inventory.ContainsKey(id)),"single batch");
    Trade(0,"travel","thamlang:2");
    Trade(0,"apothecary","blood");
    Trade(0,"list","blood:copper:2");
    Trade(1,"take",First());
    Check(Player(1).Inventory["blood"]==4&&Player(0).Copper==17,"flask commerce");
    Trade(0,"apothecary","vigor");
    Trade(0,"travel","home");
    Arrange(save=>MoveTo(save.Characters[Player(0).Id],new Point(content.Worlds["herbs"].Vendor.X,content.Worlds["herbs"].Vendor.Y)));
    Reject("CITY_ONLY",()=>Trade(0,"shopBuy","vigor:copper"));
    game=new GameStore(content,path,clock);
    Check(Player(0).Inventory["vigor"]==5&&Player(0).Inventory["blood"]==3,"upgrade starter kit once");
    // The social systems share the same persisted state, command queue and identity checks.
    JsonElement Board(int i)=>JsonSerializer.SerializeToElement(game.Community(Player(i).Id,players[i].Token),GameJson.Options);
    JsonElement Letters(int i)=>Board(i).GetProperty("letters");
    void Say(int i,string channel,string target,string message)=>game.Chat(Player(i).Id,players[i].Token,new(channel,target,message,Id()));
    Reject("LOCKED",()=>Trade(0,"town.retreat",""));
    Reject("GATE",()=>Trade(0,"travel","dongphu:0"));
    Reject("GATE",()=>Trade(0,"travel","sanmon:0"));
    Say(0,"stranger",Player(1).Id,"Bên bến");
    Check(Letters(1).GetArrayLength()==1 && Letters(2).GetArrayLength()==0,"stranger privacy");
    Reject("LOCKED",()=>Say(0,"world","","Spam"));
    Trade(0,"town.friend",Player(1).Id);
    Reject("LOCKED",()=>Say(1,"friend",Player(0).Id,"Chưa nhận"));
    Trade(1,"town.accept",Player(0).Id);
    Say(1,"friend",Player(0).Id,"Hẹn tại Sơn Môn Đài");
    Say(2,"world","","Trời nổi gió");
    Check(Letters(0).GetArrayLength()==3&&Letters(3).GetArrayLength()==1,"friend privacy");
    int Unread(int n)=>JsonSerializer.SerializeToElement(game.RealtimeSnapshot(Player(n).Id,players[n].Token),GameJson.Options).GetProperty("unread").GetInt32();
    var firstLetter=Letters(0)[1].GetProperty("requestId").GetString()!;
    var seen=new ReadThread(Player(1).Id,firstLetter);
    game.MarkRead(Player(2).Id,players[2].Token,seen);
    Check(Unread(0)==1,"other users cannot mark private letters read");
    clock.Utc=clock.Utc.AddSeconds(2);
    Say(1,"friend",Player(0).Id,"Thư sau");
    Say(3,"stranger",Player(0).Id,"Xin chào");
    game.MarkRead(Player(0).Id,players[0].Token,seen);
    game.MarkRead(Player(0).Id,players[0].Token,seen);
    game=new GameStore(content,path,clock);
    Check(Unread(0)==2&&!Letters(0)[1].GetProperty("unread").GetBoolean(),"read boundary, retry and reload");
    var latest=Letters(0)[3].GetProperty("requestId").GetString()!;
    game.MarkRead(Player(0).Id,players[0].Token,new(Player(1).Id,latest));
    Check(Unread(0)==1 && Letters(0)[4].GetProperty("unread").GetBoolean(),"unread per sender");
    for(int i=0;i<4;i++)Trade(i,"travel","thamlang:8");
    Reject("LOCKED",()=>Trade(0,"town.found","Thử Kiếm"));
    Arrange(save=>{
        foreach(var c in save.Characters.Values){
            c.Practice.Realm=4;c.Inventory["stone"]=c.Id==Player(0).Id?49:75;c.Copper=180;
        }
    });
    Reject("FUNDS",()=>Trade(0,"town.found","Thử Kiếm"));
    Arrange(save=>save.Characters[Player(0).Id].Inventory["stone"]=50);
    Trade(0,"town.found","Thử Kiếm");
    var sect=Player(0).Membership;
    Check(Player(0).SectName=="Thử Kiếm","sect name in snapshot");
    Check(sect!="NONE"&&!Player(0).Inventory.ContainsKey("stone"),"found exact debit");
    Trade(1,"town.apply",sect);
    Reject("SECT",()=>Trade(2,"town.admit",Player(1).Id));
    Trade(0,"town.admit",Player(1).Id);
    Trade(2,"town.found","Tàng Kiếm");
    for(int i=0;i<3;i++)Trade(i,"town.enter","");
    Step(2);
    JsonElement Field(int i)=>JsonSerializer.SerializeToElement(game.RealtimeSnapshot(Player(i).Id,players[i].Token),GameJson.Options).GetProperty("field");
    Check(Field(1).GetProperty("players").GetArrayLength()==1&&Field(2).GetProperty("players").GetArrayLength()==0,"sect instances");
    clock.Utc=clock.Utc.AddSeconds(2);
    Say(1,"sect",Player(2).Membership,"Chỉ đồng môn");
    Check(Letters(0).GetArrayLength()==6&&Letters(2).GetArrayLength()==1,"sect private");
    for(int i=0;i<2;i++)Trade(i,"travel","sanmon:0");
    for(int n=0;n<10;n++)Trade(1,"town.donate","");
    Trade(0,"town.upgrade","");
    Trade(0,"travel","sanmon:4");
    Trade(0,"town.farm","");
    Reject("LOCKED",()=>Trade(0,"town.farm",""));
    Check(Player(0).Inventory["ore_sand"]==2,"rank harvest");
    Trade(0,"travel","sanmon:1");
    var technique=Player(0).Practice.Gear[0];
    Trade(0,"town.study",technique);
    Check(Player(0).Practice.Mastery[technique]==3,"rank effect");
    Trade(1,"travel","sanmon:3");Trade(1,"town.train",Player(1).Practice.Gear[0]);
    Console.WriteLine("Passed chat privacy, friendship, admission, separate sect maps, treasury and dailies");

    Trade(0,"travel","thamlang:10");
    Reject("MATERIAL",()=>Trade(0,"town.ore","ore_thunder"));
    for(int n=0;n<4;n++)Trade(0,"town.ore","ore_iron");
    Trade(0,"travel","thamlang:9");
    Reject("FORGE",()=>Trade(0,"learn","relic42"));
    Reject("FUNDS",()=>Trade(0,"town.forge","relic42"));
    Check(Player(0).Inventory["ore_iron"]==4,"forge rollback");
    Trade(0,"travel","thamlang:10");Trade(0,"town.ore","ore_jade");
    Trade(0,"travel","thamlang:9");Trade(0,"town.forge","relic42");
    Check(!Player(0).Inventory.ContainsKey("ore_iron")&&Player(0).Practice.Owned.Contains("relic42"),"forge debit");
    Check(Player(0).Knowledge.Any(k=>k.Id=="K_FORGE_ASH"),"forge diary");
    for(int i=0;i<3;i++)Trade(i,"travel","thamlang:4");
    Trade(0,"town.auction","relic42:3");
    string LotId()=>Saved().RelicLots.Values.Single().Id;
    string auction=LotId();
    var beforeBid=Player(1).Inventory["stone"];
    Trade(1,"town.bid",auction+":4");
    Reject("LOCKED",()=>Trade(0,"town.withdraw",auction));
    Reject("LOCKED",()=>Trade(2,"town.bid",auction+":4"));
    Trade(2,"town.bid",auction+":5");
    Check(Player(1).Inventory["stone"]==beforeBid&&Player(2).Inventory["stone"]==20,"bid escrow");
    clock.Utc=clock.Utc.AddSeconds(181);
    game=new GameStore(content,path,clock);
    Check(Player(2).Practice.Owned.Contains("relic42")&&Player(0).Inventory["stone"]==5&&Saved().RelicLots.Count==0,"offline auction");
    Trade(2,"town.auction","relic42:7");
    clock.Utc=clock.Utc.AddSeconds(181);Step(20);
    Check(Player(2).Practice.Owned.Contains("relic42")&&Saved().RelicLots.Count==0,"unbid return");
    Arrange(save=>save.Characters[Player(1).Id].Practice.Owned.Add("relic31"));
    for(int i=1;i<3;i++)Trade(i,"travel","thamlang:7");
    Trade(1,"town.offer","relic31:relic42");Trade(2,"town.swap",LotId());
    Check(Player(1).Practice.Owned.Contains("relic42")&&Player(2).Practice.Owned.Contains("relic31"),"swap");
    Trade(0,"travel","thamlang:6");Trade(0,"town.bounty","outskirts");
    Trade(0,"travel","outskirts:0");
    Arrange(save=>{
        var m=save.Areas["outskirts"].Beasts[0];m.Hp=1;
        MoveTo(save.Characters[Player(0).Id],new(m.X,m.Y));
    });
    Trade(0,"strike","boss");Trade(0,"travel","thamlang:6");
    Trade(0,"town.reward","");
    Check(Player(0).Inventory["stone"]==10&&Player(0).Inventory["ore_scale"]==1&&Player(0).Inventory["ore_meteor"]==1,"boss bounty");
    Reject("LOCKED",()=>Trade(0,"town.bounty","seal"));
    Console.WriteLine("Passed forge, auction escrow, outbid, offline settlement, swaps, boss ore and bounty");
    Trade(0,"travel","outskirts:0");
    game=new GameStore(content,path,clock,population:1);
    Trade(0,"travel","outskirts:0");
    var landing=Player(0);
    for(int idle=0;idle<1000;idle++)game.Tick();
    Step(40);
    Check(Player(0).Hp==landing.Hp,"no immediate attack after idle");
    Check(!Field(0).GetRawText().Contains("automated")&&!Board(0).GetRawText().Contains("automated"),"public projection");
    CharacterState Resident()=>Saved().Characters.Values.Single(c=>c.Automated&&c.Journey.Region=="outskirts");
    var resident=Resident();
    Check(landing.X!=content.Regions["outskirts"].Posts[0].X-48,"occupied post arrival");
    Reject("UNAUTHORIZED",()=>game.Read(resident.Id,resident.Token));
    Check(resident.Journey.Job=="hunt","bot takes a contract");
    for(int i=0;i<55 && Resident().Practice.Jobs==0;i++){Step(40);clock.Utc=clock.Utc.AddSeconds(2);}
    Check(Resident().Practice.Hunts>=3&&Resident().Practice.Jobs>0,"bot completes a hunt");
    game=new GameStore(content,path,clock,population:1);
    Step(40);
    Check(Resident().Id==resident.Id && Saved().Characters.Values.Count(c=>c.Automated)==6,"resident persistence");
    Console.WriteLine("Passed resident contracts, combat, non-login and public projection");
    Console.WriteLine("Passed peaceful city, flasks, brewing, trade, retries and legacy starter kits");
    Console.WriteLine("Passed all 195 available casts and mark / rupture combo");
    Console.WriteLine("Passed spell footprints, marks, deflection, AoE payout, conditional bonuses and gear");
    Console.WriteLine("Passed wardrobe, high-tier reward, equipment, advancement to cap and spell damage");
}
finally { directory.Delete(true); }

sealed class WorldClock:TimeProvider
{
    public DateTimeOffset Utc = new(2026,12,15,16,59,59,TimeSpan.Zero);
    public override DateTimeOffset GetUtcNow()=>Utc;
}
