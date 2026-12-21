using System.Text;
using System.Text.RegularExpressions;

namespace CuuKhe;
public record Threshold(int Jobs,int Bosses);
public record Gallery(string[] Realms, Threshold[] Gates, Entry[] Catalog);
public record Entry(string Id,string Name,string Slot,int Power,int Damage,int Heal,bool Ward,
    int Cooldown,int Requirement,int Bosses,int Tier,bool Seal,int Price,string? Currency,string? Body,
    string Pattern,string Effect,string Trigger,int Reach,int Limit,int Mana);

public sealed record Practice
{
    public HashSet<string> Mounts {get;set;}=["mount0"];
    public string Ride {get;set;}="";
    public int Realm {get;set;}
    public int Jobs {get;set;}
    public int Layer {get;set;}
    public int Hunts {get;set;}
    public int Elites {get;set;}
    public int Bosses {get;set;}
    public string Bio {get;set;}="";
    public HashSet<string> Owned {get;set;}=[];
    public Dictionary<string,int> Mastery {get;set;}=[];
    // Four arts, three relics, weapon, crown, armor, wings and an appearance.
    public string[] Gear {get;set;}=Enumerable.Repeat("",12).ToArray();
    public Practice Copy()=>this with {Mounts=[..Mounts],Owned=[..Owned],Gear=[..Gear],Mastery=new(Mastery)};
}

public sealed partial class GameStore
{
    private string ValidateName(string? value,string? self=null)
    {
        var name=(value??"").Trim().Normalize(NormalizationForm.FormC);
        if(name.EnumerateRunes().Count() is <2 or >14 || !Regex.IsMatch(name,@"^[\p{L}\p{M}\p{N} '_-]+$") || !name.Any(char.IsLetter))
            throw new GameException("INVALID_NAME","Tên cần 2–14 ký tự, gồm chữ, số và khoảng trắng.");
        if(new[]{"admin","gm","system","lương tế an","tạ vân kha"}.Contains(name.ToLowerInvariant()))
            throw new GameException("RESERVED_NAME","Tên này đã được dành riêng.");
        if(state.Characters.Values.Any(c=>c.Id!=self&&string.Equals(c.Name,name,StringComparison.OrdinalIgnoreCase)))
            throw new GameException("NAME_TAKEN","Tên đã có người dùng. Hãy chọn một tên khác.",409);
        return name;
    }
    private Entry Item(string id)=>Content.Gallery.Catalog.FirstOrDefault(i=>i.Id==id)
        ?? throw new GameException("BAD_ENTRY","Không có trong đồ giám.");
    private static string Slot(int i)=>i switch{
        >=0 and <4=>"art",>=4 and <7=>"relic",7=>"weapon",8=>"head",9=>"armor",10=>"wings",11=>"robe",
        _=>throw new GameException("BAD_SLOT","Ô trang bị không hợp lệ.")
    };
    private static int Index(string value){
        if(!int.TryParse(value,out int i))throw new GameException("BAD_SLOT","Hãy chọn một ô.");
        Slot(i);return i;
    }
    private string Manage(CharacterState c, CommandRequest cmd)
    {
        var p=c.Practice;
        var value=cmd.TargetId??"";
        if(cmd.Action=="ride" || cmd.Action=="tame"){
            if(cmd.Action=="ride" && value==""){
                p.Ride="";
                return "Đã xuống thú.";
            }
            var animal=Content.Mounts.FirstOrDefault(m=>m.Id==value)
                ??throw new GameException("MOUNT","Không tìm thấy thú cưỡi.");
            if(animal.Price==null)throw new GameException("SEALED","Chỉ trưng bày trong phiên bản này.");
            if(c.Level<animal.Level)throw new GameException("LEVEL",$"Cần cấp {animal.Level}.");
            if(cmd.Action=="tame"){
                AtLangDai(c);
                if(!p.Mounts.Add(value))throw new GameException("OWNED","Đã có thú cưỡi này.");
                Adjust(c,animal.Currency,-animal.Price.Value);
                return $"Đã nhận {animal.Name}.";
            }
            if(!p.Mounts.Contains(value))throw new GameException("MOUNT","Chưa sở hữu thú cưỡi.");
            if(c.Journey.Room!=0)throw new GameException("ROOM","Hãy ra ngoài để cưỡi.");
            p.Ride=value;
            return $"Đang cưỡi {animal.Name}.";
        }
        if(cmd.Action=="profile"){
            var fields=value.Split('|',2);
            var bio=fields.Length==2?fields[1].Trim().Normalize(NormalizationForm.FormC):p.Bio;
            if(bio.Length>96||bio.Any(char.IsControl))throw new GameException("BAD_BIO","Lời giới thiệu tối đa 96 ký tự.");
            c.Name=ValidateName(fields[0],c.Id);p.Bio=bio;
            return "Đã ghi lại hồ sơ.";
        }
        if(cmd.Action=="promote"){
            var trial=NextTrial(c)??throw new GameException("CAP","Đã tới Hóa Thần.");
            if(!trial.Ready)throw new GameException("LOCKED","Chưa đủ điều kiện. "+trial.Name);
            if(value!=trial.Key)throw new GameException("STALE","Hãy xem lại tầng tu luyện.",409);
            if(p.Layer==2){
                if(c.Journey.Region!="dongphu")throw new GameException("RETREAT","Gặp người giữ động ở quê nhà để bế quan.");
                RequireDistance(c,Content.Regions["dongphu"].Posts[0]);
                ReturnToWarden(c);
            }
            if(++p.Layer<3)return trial.Name+" · Đã thông tầng "+p.Layer+".";
            p.Layer=0;
            p.Realm++;
            c.Hp=c.MaxHp;
            c.Mana=c.MaxMana;
            return "Đã bước vào "+Content.Gallery.Realms[p.Realm]+".";
        }
        if(cmd.Action=="remove"){
            p.Gear[Index(value)]="";
            return "Đã tháo trang bị.";
        }
        var parts=value.Split(':',2);
        var item=Item(parts[0]);
        if(item.Seal)throw new GameException("SEALED","Chỉ trưng bày.");
        if(cmd.Action=="learn"){
            if(p.Owned.Contains(item.Id))throw new GameException("OWNED","Đã có trong hành trang.");
            if(state.RelicLots.Values.Any(l=>l.Item==item.Id&&(l.Buyer==c.Id||l.Seller==c.Id)))throw new GameException("ESCROW","Vật phẩm đang giao dịch.");
            if(Content.Craft.Recipes.Any(r=>r.Id==item.Id))throw new GameException("FORGE","Cần luyện khí tại Lò Vụ Hỏa hoặc trao đổi với đạo hữu.");
            if(item.Slot is "weapon" or "relic" && !c.Social.Claimed.Add(item.Id))throw new GameException("CLAIMED","Đã nhận món này trước đây. Hãy đến Đổi Bảo Các.");
            if(item.Slot=="robe"){
                if(c.Body!=item.Body)throw new GameException("BODY","Khác kiểu trang phục.");
                AtLangDai(c);

            }else if(p.Realm<item.Tier||p.Jobs<item.Requirement||p.Bosses<item.Bosses)
                throw new GameException("LOCKED","Chưa đạt điều kiện.");
            bool gift=p.Jobs>=12 && item.Id is "robe24" or "robe25";
            if(!gift && item.Price>0)Adjust(c,item.Currency!,-item.Price);
            p.Owned.Add(item.Id);
            return (gift || item.Price==0?"Đã nhận ":"Đã mua ")+item.Name+".";
        }
        if(!p.Owned.Contains(item.Id))throw new GameException("LOCKED","Cần sở hữu trước khi trang bị.");
        var slot=Index(parts.ElementAtOrDefault(1)??"");
        if(Slot(slot)!=item.Slot)throw new GameException("BAD_SLOT","Sai loại trang bị.");
        var previous=Array.IndexOf(p.Gear,item.Id);
        if(previous>=0)p.Gear[previous]="";
        p.Gear[slot]=item.Id;
        return "Đã trang bị "+item.Name+".";
    }
    private int Cast(CharacterState c,CommandRequest cmd,string lens,out string target)
    {
        var parts=(cmd.TargetId??"").Split(':',2);
        int slot=Index(parts[0]);
        target=parts.ElementAtOrDefault(1)??"";
        var p=c.Practice;
        if(slot>7||!p.Owned.Contains(p.Gear[slot]))throw new GameException("BAD_SLOT","Chưa có chiêu trong ô.");
        var item=Item(p.Gear[slot]);
        if(item.Seal||item.Slot!=Slot(slot))throw new GameException("BAD_SLOT","Không thể thi triển.");
        var e=c.Encounter;
        if(e.FormCooldown>0)throw new GameException("RECOVERY","Đang bị phong ấn.");
        if(c.Mana<item.Mana)throw new GameException("LOW_MANA",$"Cần {item.Mana} nội năng để dùng {item.Name}.");
        // Recovery drives the pose and basic actions. Arts chain immediately.
        var stats=Stats(c);
        int mastery=p.Mastery.GetValueOrDefault(item.Id);
        int power=item.Damage+mastery/10+stats.Skill;
        e.Act(c,"strike",lens,stats,casting:true,skillDamage:power);
        e.CastNumber++;
        c.Mana-=item.Mana;
        e.CastFrom=new(c.X,c.Y);
        e.Form=item.Id;
        var head=Trait(c,8);
        if(head=="hood"&&item.Pattern=="fan")c.Mana+=Math.Min(5,item.Mana);
        if(head=="throne"&&item.Pattern=="nova")e.Shield(12);
        var boost=e.ReadTracks>0?20:0;
        switch(item.Effect){
            case "ward":e.Deflect=36;break;
            case "heal":c.Hp=Math.Min(c.MaxHp,c.Hp+item.Heal+(head=="sprout"?6:0));break;
            case "shield":e.Shield(12+item.Tier*2);break;
            case "haste":e.Haste=60;break;
            case "aim":e.ReadTracks=80;break;
            case "veil":e.DodgeCooldown=0;break;
            case "cleanse":case "purify":
                if(item.Effect=="purify")c.Hp=Math.Min(c.MaxHp,c.Hp+8*new[]{e.Slow,e.Weak,e.Mark,e.Bind}.Count(n=>n>0));
                e.Slow=e.Weak=e.Mark=e.Bind=0;break;
            case "renew":e.TalentCooldown=0;break;
            case "recall":
                if(e.Wounded>0)c.Hp=Math.Min(c.MaxHp,c.Hp+25);
                else e.Shield(10);
                break;
            case "blood":
                var cost=head=="ember"?3:8;
                if(c.Hp<=cost)throw new GameException("LOW_HP","Không đủ sinh lực để đổi máu.");
                c.Hp-=cost;boost+=14;break;
        }
        if(item.Slot=="art")p.Mastery[item.Id]=Math.Min(50,mastery+1);
        return power+boost;
    }
}
