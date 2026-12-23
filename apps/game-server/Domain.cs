using System.Text.Json;

namespace CuuKhe;

public static class GameJson
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web);
}

public record Point(double X, double Y);
public record Obstacle(double X, double Y, double Width, double Height);
public record Target(string Id, double X, double Y);
public record Goods(string Name, string Description, int Icon);
public record Offer(string Item, string Currency, int Buy, int? Sell);
public record Vendor(double X, double Y, string Name, string Shop, string Greeting, Offer[] Stock);
public record Listing(string Id, string Owner, string Item, string Currency, int Price);
public record WorldDefinition(double Width, double Height, Point Spawn, Point Warden, Point Contact, Obstacle[] Obstacles, Target[] Targets, Point Clue, Point Cart, Vendor Vendor);
public record RewardDefinition(int Copper, string ItemId, int Quantity, string Unlock);
public record OriginDefinition(string Id, string Title, string ShortTitle, string Location, string Affiliation,
    string Description, string Advantage, string[] Starters, string Lens, string StageVariantId, string ContactName,
    string ContactRole, string Objective, string TargetName, string? ItemId, string Opening, string Completion);
public record Mount(string Id,string Name,int Tier,int Level,int Speed,int? Price,string Currency,Attributes Bonus);
public record ContentDefinition(string Version, string QuestId, Dictionary<string,WorldDefinition> Worlds, RewardDefinition Reward, OriginDefinition[] Origins, Dictionary<string,Goods> Goods)
{
    public Mount[] Mounts {get;init;}=[];
    public CraftBook Craft {get;init;}=null!;
    public Alchemy Alchemy {get;init;} = null!;
    public Gallery Gallery { get; init; } = null!;
    public Dictionary<string, Region> Regions { get; init; } = [];
    public static ContentDefinition Load(string path) {
        var data=JsonSerializer.Deserialize<ContentDefinition>(File.ReadAllText(path), GameJson.Options)
          ?? throw new InvalidOperationException("Invalid content");
        var maps=Path.Combine(Path.GetDirectoryName(path)!, "regions.json");
        var alchemy=JsonSerializer.Deserialize<Alchemy>(File.ReadAllText(Path.Combine(Path.GetDirectoryName(path)!,"alchemy.json")),GameJson.Options)!;
        alchemy.Register(data);
        var craft=JsonSerializer.Deserialize<CraftBook>(File.ReadAllText(Path.Combine(Path.GetDirectoryName(path)!,"craft.json")),GameJson.Options)!;
        foreach(var m in craft.Materials)data.Goods.Add(m.Id,new(m.Name,m.Description,m.Icon));
        return data with { Mounts=JsonSerializer.Deserialize<Mount[]>(File.ReadAllText(Path.Combine(Path.GetDirectoryName(path)!,"mounts.json")),GameJson.Options)!, Craft=craft, Alchemy=alchemy, Gallery=JsonSerializer.Deserialize<Gallery>(File.ReadAllText(Path.Combine(Path.GetDirectoryName(path)!,"gallery.json")),GameJson.Options)!, Regions=JsonSerializer.Deserialize<Dictionary<string,Region>>(File.ReadAllText(maps),GameJson.Options)
          ?? throw new InvalidOperationException("Invalid regions") };
    }
}
public record KnowledgeEntry(string Id, string Level, string Title, string Detail, string Source, DateTimeOffset AcquiredAt);
public record QuestSnapshot(string Id, string State, string StageVariantId, string[] Collected);
public record CharacterSnapshot(string Id, string Name, string OriginId, string Body, string Affiliation,
    string Membership, int Hp, int MaxHp, int Mana, int MaxMana, int Copper, long Version, double X, double Y, QuestSnapshot Quest,
    string[] Capabilities, string[] Unlocks, Dictionary<string, int> Inventory, KnowledgeEntry[] Knowledge, Encounter? Encounter, long TradeRevision, Journey Journey, Practice Practice, Attributes Stats, int Level, StoryStep? Story, Trial? Trial, string SectName, string Bounty, bool BountyWon, string[] Claimed);
public record CreateCharacterRequest(string RequestId, string Name, string OriginId, string Body);
public record CommandRequest(string RequestId, string Action, string? TargetId);
public record CommandResult(CharacterSnapshot Snapshot, string Message);
public record SessionResult(string CharacterId, string Token, CharacterSnapshot Snapshot);
// A retry always reads current state. Older receipts also have result.snapshot,
// which the deserializer can safely skip.
public record ReceiptOutcome(string Message);
public record Receipt(string Fingerprint, ReceiptOutcome Result);
public record CreationReceipt(string Fingerprint, string CharacterId);

public sealed class CharacterState
{
    public string? Account {get;set;}
    public required string Id { get; set; }
    public required string Token { get; set; }
    public required string Name { get; set; }
    public required string OriginId { get; set; }
    public required string Body { get; set; }
    public Relations Social {get;set;}=new();
    public bool Automated {get;set;}
    public Practice Practice {get;set;} = new();
    public Journey Journey {get;set;} = new();
    public string QuestState { get; set; } = "AVAILABLE";
    public int StoryStep {get;set;}
    public int TrailCount {get;set;}
    public Dictionary<int,int> TrailChoices {get;set;} = [];
    public string TrailFinding {get;set;} = "";
    public string RavineRoute {get;set;}="";
    [System.Text.Json.Serialization.JsonIgnore]
    public int Level => QuestState!="COMPLETED"?1:StoryStep switch { <2=>2, <3=>3, <4=>4, _=>Math.Min(60,StoryStep+1) };
    public HashSet<string> Collected { get; set; } = [];
    public Dictionary<string, int> Inventory { get; set; } = [];
    public List<KnowledgeEntry> Knowledge { get; set; } = [];
    public List<KnowledgeEntry> Provenance { get; set; } = [];
    public void Observe(KnowledgeEntry fact)
    {
        string[] levels = ["HEARD", "OBSERVED", "VERIFIED", "UNDERSTOOD"];
        int rank = Array.IndexOf(levels, fact.Level);
        if (rank < 0 || string.IsNullOrWhiteSpace(fact.Source))
            throw new ArgumentException("Invalid knowledge level or source");
        var existing = Knowledge.FindIndex(k => k.Id == fact.Id);
        if (existing >= 0 && Array.IndexOf(levels, Knowledge[existing].Level) >= rank) return;
        if (existing < 0) Knowledge.Add(fact);
        else Knowledge[existing] = fact;
        Provenance.Add(fact);
    }
    public HashSet<string> Capabilities { get; set; } = ["UI_CAP_LOCAL_MAP"];
    public HashSet<string> Unlocks { get; set; } = [];
    public Dictionary<string, Receipt> Receipts { get; set; } = [];
    public Dictionary<string, string> TradeRequests { get; set; } = [];
    public long TradeRevision {get;set;}
    public long NextHarvest {get;set;}
    public int Copper { get; set; }
    public Encounter Encounter { get; set; } = new();
    public const int HealthCap = 200;
    // Cultivation amplifies experience earned beyond the opening chapters.
    [System.Text.Json.Serialization.JsonIgnore]
    public int Foundation => Math.Max(0, Level - 5) * Practice.Realm / 4;
    public int MaxHp => HealthCap + 4*Math.Max(0,Level-5) + 20*Practice.Realm + 16*Foundation;
    public int Hp { get; set; } = HealthCap;
    public int Mana { get; set; } = 200;
    public int MaxMana => 200 + 60 * Practice.Realm;
    public void StarterForms(string[] starting)
    {
        for(int i=0;i<starting.Length;i++){
            Practice.Owned.Add(starting[i]);
            if(Practice.Gear[i]=="" && !Practice.Gear.Contains(starting[i]))Practice.Gear[i]=starting[i];
        }
    }
    public double X { get; set; }
    public double Y { get; set; }
    public long Version { get; set; } = 1;
}
public sealed class SaveState
{
    public Dictionary<string,string> Accounts { get; set; } = [];
    public Dictionary<string, Sect> Sects {get;set;}=[];
    public HashSet<string> Muted {get;set;}=[];
    public List<Festival> Festivals {get;set;}=[];
    public string Bulletin {get;set;}="";
    public long AdminRevision {get;set;}
    public List<AdminEvent> AdminLog {get;set;}=[];
    public List<Letter> Letters {get;set;}=[];
    public Dictionary<string, RelicLot> RelicLots {get;set;}=[];
    public Dictionary<string, Listing> Listings { get; set; } = [];
    public Dictionary<string, AreaState> Areas {get;set;} = [];
    public int SchemaVersion { get; set; } = 3;
    public Dictionary<string, CharacterState> Characters { get; set; } = [];
    public Dictionary<string, CreationReceipt> Creations { get; set; } = [];
}
public sealed class GameException(string code, string message, int status = 400) : Exception(message)
{
    public string Code { get; } = code;
    public int Status { get; } = status;
}
