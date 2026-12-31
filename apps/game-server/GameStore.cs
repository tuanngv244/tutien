using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace CuuKhe;

// One cursor per ordered WebSocket. Reconnecting always sends a full snapshot.
public sealed class StreamCursor {
    public long Version=-1;
    public long Trade=-1;
    public long Bulletin=-1;
    public long NextExpiry=long.MaxValue;
    public int Room=-1;
    public string? Region;
}
// The development store serializes transactions on one host.
public sealed partial class GameStore
{
    private readonly object gate = new();
    private readonly string path;
    private SaveState state;
    private readonly Dictionary<string, Movement> movements = [];
    private bool positionDirty;
    public ContentDefinition Content { get; }
    public long TickNumber { get; private set; }
    private sealed record Movement(double Dx, double Dy, long Seq, long ReceivedAt);

    public GameStore(ContentDefinition content, string savePath, TimeProvider? clock = null,int population=0)
    {
        this.clock = clock ?? TimeProvider.System;
        Content = content;
        foreach (var entry in content.Gallery.Catalog) bonuses[entry.Id]=Bonus(entry);
        path = savePath;
        state = File.Exists(path)
            ? JsonSerializer.Deserialize<SaveState>(File.ReadAllText(path), GameJson.Options) ?? throw new InvalidOperationException("Invalid save")
            : new SaveState();
        if(state.SchemaVersion==1){
            foreach(var hero in state.Characters.Values){
                hero.Hp=Math.Clamp(hero.Hp*2,1,hero.MaxHp);
                hero.Mana=hero.MaxMana;
                if(!hero.Practice.Owned.Any(id=>id.StartsWith("art")))hero.StarterForms(Origin(hero.OriginId).Starters);
            }
            state.SchemaVersion=2;
        }
        if(state.SchemaVersion==2){
            foreach(var hero in state.Characters.Values){
                StarterKit(hero);
                hero.Encounter.FormCooldown=0;
            }
            state.SchemaVersion=3;
        }
        if (state.SchemaVersion != 3) throw new InvalidOperationException("Unsupported save version; do not overwrite");
        SettleLots();
        Populate(population);
        // Existing draft saves predate the per-origin maps.
        foreach(var c in state.Characters.Values){
            if(c.Journey.Region!=""){
                if(Content.Regions.TryGetValue(c.Journey.Region,out var area)){
                    if(c.Journey.Region=="thamlang" && c.Journey.Room>0 && c.Journey.Room<=area.Posts.Length) continue;
                    c.Journey=c.Journey with {Room=0};
                    if(Blocked(area.Obstacles,c.X,c.Y)) Place(c,area.Posts.MinBy(p=>Range(c,p.X,p.Y))!);
                    continue;
                }
                c.Journey=new(); Place(c,HomeGate);
            }
            var zone=Content.Worlds[Origin(c.OriginId).Lens];
            if(!Blocked(zone,c.X,c.Y)) continue;
            var safe=c.Encounter.State=="ACTIVE"?zone.Cart:zone.Spawn;
            c.X=safe.X; c.Y=safe.Y;
        }
    }

    public SessionResult Create(CreateCharacterRequest request,string? account=null)
    {
        ValidateRequestId(request.RequestId);
        var fingerprint = Hash(JsonSerializer.Serialize(request with { RequestId = "" }, GameJson.Options));
        lock (gate)
        {
            if (state.Creations.TryGetValue(request.RequestId, out var previous))
            {
                if (previous.Fingerprint != fingerprint || state.Characters[previous.CharacterId].Account!=account) throw new GameException("REQUEST_REUSED", "Mã yêu cầu đã dùng cho nội dung khác.", 409);
                return Session(state.Characters[previous.CharacterId]);
            }
            var name = ValidateName(request.Name);
            var world = Content.Worlds[Origin(request.OriginId).Lens];
            if (request.Body is not ("male" or "female")) throw new GameException("INVALID_BODY", "Thân thể không hợp lệ.");
            var next = Clone(state);
            var character = new CharacterState
            {
                Id = Guid.NewGuid().ToString(), Token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32)),
                Account=account, Name = name, OriginId = request.OriginId, Body = request.Body,
                X = world.Spawn.X, Y = world.Spawn.Y,
            };
            character.StarterForms(Origin(character.OriginId).Starters);
            StarterKit(character);
            next.Characters.Add(character.Id, character);
            next.Creations.Add(request.RequestId, new(fingerprint, character.Id));
            Commit(next);
            return Session(character);
        }
    }

    public CharacterSnapshot Read(string id, string token)
    {
        lock (gate) return Snapshot(Authenticate(id, token));
    }

    public CommandResult Execute(string id, string token, CommandRequest request)
    {
        ValidateRequestId(request.RequestId);
        lock (gate)
        {
            var current = Authenticate(id, token);
            var fingerprint = Hash(JsonSerializer.Serialize(request with { RequestId = "" }, GameJson.Options));
            if (current.Receipts.TryGetValue(request.RequestId, out var receipt))
            {
                if (receipt.Fingerprint != fingerprint) throw new GameException("REQUEST_REUSED", "Yêu cầu lặp có nội dung khác.", 409);
                // Return the latest snapshot so retrying an old command cannot roll the client's view back.
                return new(Snapshot(current), receipt.Result.Message);
            }
            if (current.TradeRequests.TryGetValue(request.RequestId, out var prior))
            {
                if (prior != fingerprint) throw new GameException("REQUEST_REUSED", "Mã giao dịch đã dùng.", 409);
                return new(Snapshot(current), "Giao dịch này đã hoàn tất.");
            }
            var next = Clone(state);
            var character = next.Characters[id];
            var origin = Origin(character.OriginId);
            var world=Content.Worlds[origin.Lens];
            if (character.Encounter.State == "ACTIVE" && request.Action is not ("drink" or "cast" or "strike" or "guard" or "dodge" or "talent"))
                throw new GameException("IN_COMBAT", "Còn Nham Thử bên xe lương.", 409);
            string message;
            if(request.Action=="joinFestival"){
                message=JoinFestival(next,character,request.TargetId);
                character.TradeRequests.Add(request.RequestId,fingerprint);
            }
            else if(request.Action?.StartsWith("town.",StringComparison.Ordinal)==true){
                message=Town(next,character,request.Action[5..],request.TargetId??"");
                character.TradeRequests.Add(request.RequestId,fingerprint);
            }
            else if(request.Action is "brew" or "apothecary" or "drink" or "herbBuy" or "forage"){
                message=AlchemyAction(character,request);
                character.TradeRequests.Add(request.RequestId,fingerprint);
            }
            else if(request.Action is "ride" or "tame" or "profile" or "promote" or "equip" or "learn" or "remove"){
                message=Manage(character,request);
                character.TradeRequests.Add(request.RequestId,fingerprint);
            }
            else if(request.Action=="decipher"){
                message=Decipher(character,request.TargetId??"");
            }
            else if(request.Action=="story"){
                message=AdvanceStory(character,request.TargetId??"");
            }
            else if (request.Action=="travel" || (character.Journey.Region!="" && request.Action is not ("list" or "withdraw" or "take" or "shopBuy" or "shopSell")))
            {
                message=Explore(next,character,request,origin.Lens);
                if(request.Action is "travel" or "enterHall" or "leaveHall" or "contract" or "deliver" or "abandon")
                    character.TradeRequests.Add(request.RequestId,fingerprint);
            }
            else switch (request.Action)
            {
                case "shopBuy":
                case "shopSell":
                case "list":
                case "take":
                case "withdraw":
                    message = Trade(next, character, world.Vendor, request.Action, request.TargetId ?? "");
                    character.TradeRequests.Add(request.RequestId, fingerprint);
                    break;
                case "cast":
                    Cast(character,request,origin.Lens,out _);
                    message="";
                    break;
                case "talent":
                case "strike":
                case "guard":
                case "dodge":
                    message = character.Encounter.Act(character, request.Action, origin.Lens, Stats(character));
                    break;
                case "engage":
                case "courier":
                    RequireDistance(character, world.Cart);
                    message = character.Encounter.Act(character, request.Action, origin.Lens, Stats(character));
                    break;
                case "accept":
                    RequireDistance(character, world.Contact);
                    if (character.QuestState != "AVAILABLE") throw new GameException("QUEST_STATE", "Việc này đã được nhận.", 409);
                    character.QuestState = "ACTIVE";
                    message = origin.Opening;
                    break;
                case "gather":
                    if (character.QuestState != "ACTIVE") throw new GameException("QUEST_STATE", "Hãy nhận việc trước khi thu thập.", 409);
                    var target = world.Targets.FirstOrDefault(t => t.Id == request.TargetId)
                        ?? throw new GameException("INVALID_TARGET", "Điểm tương tác không tồn tại.");
                    RequireDistance(character, new(target.X, target.Y));
                    if (!character.Collected.Add(target.Id)) throw new GameException("ALREADY_COLLECTED", "Ngươi đã kiểm tra điểm này rồi.", 409);
                    if (origin.ItemId is not null) character.Inventory[origin.ItemId] = character.Inventory.GetValueOrDefault(origin.ItemId) + 1;
                    if (character.Collected.Count == world.Targets.Length) character.QuestState = "READY_TO_COMPLETE";
                    message = origin.Lens == "herbs" ? "Đã hái Thanh Diệp. Gân lá xanh, không có vệt bạc." : "Đã ghi lại dấu vết. Nước ở đây cũng có vị kim loại.";
                    break;
                case "inspect":
                    if (request.TargetId != "silver_clue") throw new GameException("INVALID_TARGET", "Không có dấu vết này.");
                    RequireDistance(character, world.Clue);
                    if (character.Knowledge.Any(k => k.Id == "K_VUSALT_OBSERVED")) throw new GameException("ALREADY_OBSERVED", "Dấu vết đã được ghi vào sổ.", 409);
                    character.Observe(new("K_VUSALT_OBSERVED", "OBSERVED", "Lớp cặn trắng", "Một lớp cặn trắng bám gần nguồn nước. Chưa rõ đó là gì hoặc do đâu mà có.", "Q0001 · quan sát trực tiếp tại nguồn nước", DateTimeOffset.UtcNow));
                    character.Capabilities.Add("UI_CAP_EVIDENCE");
                    message = "Ngươi thấy những hạt trắng rất nhỏ. Một điều đã thấy, chưa phải một điều đã hiểu.";
                    break;
                case "claim":
                    RequireDistance(character, world.Contact);
                    if (character.QuestState == "COMPLETED")
                    {
                        return new(Snapshot(current), "Việc đã xong. Phần công đã được nhận.");
                    }
                    if (character.QuestState != "READY_TO_COMPLETE") throw new GameException("QUEST_INCOMPLETE", "Vẫn còn điểm cần kiểm tra.", 409);
                    if (origin.ItemId is not null)
                    {
                        if (character.Inventory.GetValueOrDefault(origin.ItemId) < 3) throw new GameException("MISSING_ITEM", "Chưa đủ Thanh Diệp để giao.", 409);
                        character.Inventory.Remove(origin.ItemId);
                    }
                    character.QuestState = "COMPLETED";
                    character.Practice.Jobs++;
                    character.Copper += Content.Reward.Copper;
                    character.Inventory[Content.Reward.ItemId] = character.Inventory.GetValueOrDefault(Content.Reward.ItemId) + Content.Reward.Quantity;
                    character.Unlocks.Add(Content.Reward.Unlock);
                    message = $"Đã nhận {Content.Reward.Copper} đồng, {Content.Reward.Quantity} băng vải và mở Sổ thảo dược.";
                    break;
                default: throw new GameException("INVALID_COMMAND", "Hành động không được hỗ trợ.");
            }
            if(request.Action is "deliver" or "brew" or "cast")
                Credit(character,request.Action=="deliver"?"escort":request.Action);
            character.Version++;
            var result = new CommandResult(Snapshot(character,next), message);
            character.Receipts.Add(request.RequestId, new(fingerprint, new ReceiptOutcome(message)));
            // Permanent quest/collected flags retain idempotency beyond the bounded retry receipt window.
            if (character.Receipts.Count > 128) character.Receipts.Remove(character.Receipts.Keys.First());
            Commit(next);
            if (request.Action=="travel" || character.Journey.Region!=current.Journey.Region || character.Journey.Room!=current.Journey.Room || request.Action=="town.return") movements.Remove(id);
            return result;
        }
    }

    public void Input(string id, string token, long seq, double dx, double dy)
    {
        if (!double.IsFinite(dx) || !double.IsFinite(dy) || Math.Abs(dx) > 1 || Math.Abs(dy) > 1 || seq < 0)
            throw new GameException("INVALID_INPUT", "Input không hợp lệ.");
        lock (gate)
        {
            _ = Authenticate(id, token);
            if (movements.TryGetValue(id, out var previous) && seq <= previous.Seq) return;
            var length = Math.Max(1, Math.Sqrt(dx * dx + dy * dy));
            movements[id] = new(dx / length, dy / length, seq, Environment.TickCount64);
        }
    }

    public void Stop(string id)
    {
        lock (gate)
        {
            movements.Remove(id);
            if (positionDirty) { Save(state); positionDirty = false; }
        }
    }

    public object RealtimeSnapshot(string id, string token, StreamCursor? cursor=null)
    {
        lock (gate)
        {
            var c = Authenticate(id, token);
            var sect=state.Sects.GetValueOrDefault(c.Social.SectId);
            var invitations=c.Social.Requests.Count+(sect?.Leader==id?sect.Applicants.Count:0);
            var unread=state.Letters.Count(l=>!l.Read&&l.Incoming(id));
            bool full=cursor==null||cursor.Version!=c.Version||cursor.Trade!=c.TradeRevision||
                cursor.Region!=c.Journey.Region||cursor.Room!=c.Journey.Room;
            var now=Now;
            var changed=cursor==null||cursor.Bulletin!=state.AdminRevision||cursor.NextExpiry<=now;
            var bulletin=changed?state.Bulletin:null;
            var festivals=changed||(full&&state.Festivals.Count>0)
                ?state.Festivals.Where(f=>f.Until>now).Select(f=>new{f.Id,f.Title,f.Text,f.Reward,f.Quantity,f.Until,claimed=f.Claimed.Contains(id)}).ToArray():null;
            if(cursor!=null){
                cursor.Version=c.Version;cursor.Trade=c.TradeRevision;
                cursor.Region=c.Journey.Region;cursor.Room=c.Journey.Room;
                cursor.Bulletin=state.AdminRevision;
                if(changed)cursor.NextExpiry=state.Festivals.Where(f=>f.Until>now).Select(f=>f.Until).DefaultIfEmpty(long.MaxValue).Min();
            }
            return new { bulletin, festivals, c.Journey.Room, invitations, unread, t = "snapshot", serverTick = TickNumber, moveSpeed = MoveSpeed(c)*20, ackSeq = movements.GetValueOrDefault(id)?.Seq ?? -1, c.X, c.Y, c.Hp, c.Mana, c.Version, c.TradeRevision, events=c.Journey.Events, encounter = c.Encounter with { }, region=c.Journey.Region, field=Field(c,full) };
        }
    }

    private double MoveSpeed(CharacterState c) => (c.Encounter.Response == "dodge" && c.Encounter.Recovery >= 8 ? 18 : c.Journey.Job=="escort" ? 9 : 10.5)*Stride(c);

    public void Tick()
    {
        lock (gate)
        {
            TickNumber++;
            foreach (var (id, move) in movements)
            {
                if (Environment.TickCount64 - move.ReceivedAt > 220 || !state.Characters.TryGetValue(id, out var c)) continue;
                var fighting = c.Encounter.State == "ACTIVE";
                var e=c.Encounter;
                positionDirty |= e.Bind+e.Slow+e.Haste+e.Weak+e.Mark+e.Wounded+e.ShieldTime+e.ReadTracks+e.Deflect>0 || c.Encounter.FormCooldown>0 || c.Encounter.Recovery > 0 || c.Encounter.TalentCooldown > 0 || c.Encounter.DodgeCooldown > 0;
                var impact = c.Encounter.Tick(c, fighting ? Stats(c) : default);
                if (fighting)
                {
                    positionDirty = true;
                    if (impact) { Save(state); positionDirty = false; }
                    continue;
                }
                var world=Content.Worlds[Origin(c.OriginId).Lens];
                var area=Content.Regions.GetValueOrDefault(c.Journey.Region);
                var walls=area?.Obstacles??world.Obstacles;
                var step = MoveSpeed(c);
                var x = Math.Clamp(c.X + move.Dx * step, 45, (area?.Width??world.Width) - 45);
                var y = Math.Clamp(c.Y + move.Dy * step, 45, (area?.Height??world.Height) - 45);
                var beforeX = c.X; var beforeY = c.Y;
                if(c.Journey.Room>0){
                    var post=area!.Posts[c.Journey.Room-1];
                    c.X=Math.Clamp(x,post.X-360,post.X+360);
                    c.Y=Math.Clamp(y,post.Y-15,post.Y+280);
                }else{
                    if (!Blocked(walls, x, c.Y)) c.X = x;
                    if (!Blocked(walls, c.X, y)) c.Y = y;
                }
                positionDirty |= beforeX != c.X || beforeY != c.Y;
            }
            if(TickNumber%2==0){TickResidents();TickAreas();}
            if(TickNumber%20==0)SettleLots();
            if (TickNumber % 40 == 0 && positionDirty) { Save(state); positionDirty = false; }
        }
    }

    private static bool Blocked(WorldDefinition world, double x, double y) => Blocked(world.Obstacles,x,y);
    private static bool Blocked(Obstacle[] walls,double x,double y)=>walls.Any(r => x > r.X - 14 && x < r.X + r.Width + 14 && y > r.Y - 14 && y < r.Y + r.Height + 14);
    private void RequireDistance(CharacterState c, Point p)
    {
        if (Math.Sqrt(Math.Pow(c.X - p.X, 2) + Math.Pow(c.Y - p.Y, 2)) > 100)
            throw new GameException("OUT_OF_RANGE", "Hãy đến gần hơn để tương tác.", 409);
    }
    private CharacterState Authenticate(string id, string token)
    {
        if (!state.Characters.TryGetValue(id, out var c) || c.Automated || !CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(c.Token), Encoding.UTF8.GetBytes(token)))
            throw new GameException("UNAUTHORIZED", "Phiên chơi không còn hợp lệ.", 401);
        return c;
    }
    private OriginDefinition Origin(string id) => Content.Origins.FirstOrDefault(o => o.Id == id) ?? throw new GameException("INVALID_ORIGIN", "Xuất thân không hợp lệ.");
    private CharacterSnapshot Snapshot(CharacterState c,SaveState? source=null) => new(c.Id, c.Name, c.OriginId, c.Body, Origin(c.OriginId).Affiliation, c.Social.SectId==""?"NONE":c.Social.SectId, c.Hp, c.MaxHp, c.Mana, c.MaxMana, c.Copper, c.Version, c.X, c.Y,
        new(Content.QuestId, c.QuestState, Origin(c.OriginId).StageVariantId, c.Collected.ToArray()), c.Capabilities.ToArray(), c.Unlocks.ToArray(), new(c.Inventory), c.Knowledge.ToArray(), c.Encounter with { }, c.TradeRevision, c.Journey, c.Practice.Copy(), Stats(c), c.Level, NextStory(c),NextTrial(c),
        (source??state).Sects.GetValueOrDefault(c.Social.SectId)?.Name??"",c.Social.Bounty,c.Social.BountyWon,[..c.Social.Claimed]);
    private SessionResult Session(CharacterState c) => new(c.Id, c.Token, Snapshot(c));
    private static string Hash(string value) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
    private static void ValidateRequestId(string? id)
    {
        if (!Guid.TryParse(id, out _)) throw new GameException("INVALID_REQUEST_ID", "Request ID phải là UUID.");
    }
    private static SaveState Clone(SaveState source) => JsonSerializer.Deserialize<SaveState>(JsonSerializer.SerializeToUtf8Bytes(source, GameJson.Options), GameJson.Options)!;
    private void Commit(SaveState next) { Save(next); state = next; positionDirty = false; }
    private void Save(SaveState value)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(path))!);
        var temp = path + ".tmp";
        File.WriteAllBytes(temp, JsonSerializer.SerializeToUtf8Bytes(value, GameJson.Options));
        File.Move(temp, path, true);
    }
}
