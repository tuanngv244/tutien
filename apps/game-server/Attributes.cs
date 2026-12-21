namespace CuuKhe;

public readonly record struct Attributes(int Attack=0, int Defense=0, int Skill=0, int Recovery=0)
{
    public int Delay(int ticks) => (ticks*(100-Recovery)+50)/100;
    public int Mitigate(int damage) => damage==0 ? 0 : Math.Max(1, damage-Defense);
}

public sealed partial class GameStore
{
    // Pair male/female outfits at the same price band. Passive bonuses are
    // computed from equipped slots only, never persisted or supplied by a player.
    public static Attributes Bonus(Entry i)
    {
        int rank = i.Tier + 1;
        return i.Slot switch {
            "robe" => (int.Parse(i.Id.AsSpan(4))/2 % 4) switch {
                0 => new(Defense:rank+1, Recovery:2*rank),
                1 => new(Attack:2*rank, Defense:rank),
                2 => new(Skill:2*rank, Recovery:rank),
                _ => new(Attack:rank, Skill:rank, Recovery:2*rank)
            },
            "head" or "armor" => new(Defense:i.Power),
            "wings" => new(Recovery:rank+3),
            "weapon" => new(Attack:4+2*rank, Skill:i.Tier),
            "relic" => new(Skill:rank,Recovery:rank),
            _ => new()
        };
    }

    private readonly Dictionary<string,Attributes> bonuses = [];
    private Mount? EquippedMount(CharacterState c) =>
        c.Practice.Mounts.Contains(c.Practice.Ride)
        ? Content.Mounts.FirstOrDefault(m=>m.Id==c.Practice.Ride && m.Price!=null && c.Level>=m.Level)
        : null;
    private Attributes Stats(CharacterState c)
    {
        var p = c.Practice;
        int progress=Math.Min(c.Level-1,4)+Math.Max(0,c.Level-5)/3;
        int attack=20+progress+4*p.Realm+p.Layer, defense=progress/2+p.Realm,
            skill=progress+4*p.Realm+p.Layer, recovery=progress+2*p.Realm;
        attack += c.Foundation;
        skill += c.Foundation;
        defense += c.Foundation / 4;
        foreach(string id in p.Gear) {
            if(!bonuses.TryGetValue(id,out var b)) continue;
            attack+=b.Attack; defense+=b.Defense; skill+=b.Skill; recovery+=b.Recovery;
        }
        if(EquippedMount(c) is {Bonus:var bonus}){
            attack+=bonus.Attack; defense+=bonus.Defense;
            skill+=bonus.Skill; recovery+=bonus.Recovery;
        }
        return new(attack,defense,skill,Math.Min(40,recovery));
    }

    private static Attributes BeastStats(BeastState b,string region)
    {
        bool boss=b.Id=="boss", forbidden=region=="seal";
        return new((boss?23:8+3*b.Kind)+(forbidden?6:0),
            (forbidden?4:0)+b.Kind, boss?8:b.Kind*2, boss?33:0);
    }
}
