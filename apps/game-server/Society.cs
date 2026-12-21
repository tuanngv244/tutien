using System.Text;
using System.Text.RegularExpressions;

namespace CuuKhe;

public record Material(string Id,string Name,string Description,int Price,int Icon);
public record Blueprint(string Id,string Story,Dictionary<string,int> Cost);
public record CraftBook(Material[] Materials,Blueprint[] Recipes);
public record Sect(string Id,string Name,string Leader) {
    public int Treasury {get;set;}
    public int Rank {get;set;}=1;
    public HashSet<string> Applicants {get;set;}=[];
}
public sealed class Relations {
    public string SectId {get;set;}="";
    public string Bounty {get;set;}="";
    public bool BountyWon {get;set;}
    public int LastBounty {get;set;}
    public int Merit {get;set;}
    public int Forged {get;set;}
    public HashSet<string> Claimed {get;set;}=[];
    public Dictionary<string,int> Duties {get;set;}=[];
    public HashSet<string> Friends {get;set;}=[];
    public HashSet<string> Requests {get;set;}=[];
}
public record ChatRequest(string Channel,string Target,string Text,string RequestId);
public record ReadThread(string Sender,string Through);
public record Letter(string Sender,string Channel,string Target,string Text,long Time,string RequestId,bool Read=false)
{
    public bool Incoming(string id) => Target==id && Channel is "friend" or "stranger";
}

public sealed partial class GameStore
{
    private static void Demand(bool ok,string reason,string code="LOCKED"){
        if(!ok)throw new GameException(code,reason);
    }
    private static bool Visible(Letter l,CharacterState c)=>l.Channel switch {
        "world"=>true,
        "sect"=>l.Target==c.Social.SectId && l.Target!="",
        "friend" or "stranger"=>l.Sender==c.Id||l.Target==c.Id,
        _=>false
    };
    public object Chat(string id,string token,ChatRequest cmd){
        lock(gate){
            var c=Authenticate(id,token);
            ValidateRequestId(cmd.RequestId);
            var previous=state.Letters.LastOrDefault(l=>l.Sender==id);
            if(state.Letters.Any(l=>l.Sender==id&&l.RequestId==cmd.RequestId))return new {sent=true};
            Demand(!state.Muted.Contains(id),"Truyền âm của nhân vật đã bị khóa.","MUTED");
            Demand(previous==null||previous.Time<Now,"Hãy đợi một giây trước khi gửi tiếp.");
            var text=(cmd.Text??"").Trim().Normalize(NormalizationForm.FormC);
            Demand(text.Length is >0 and <=240&&!text.Any(char.IsControl),"Tin nhắn từ 1 đến 240 ký tự.");
            var recipient="";
            switch(cmd.Channel){
                case "world":break;
                case "sect":
                    recipient=c.Social.SectId;
                    Demand(recipient!=""&&state.Sects.ContainsKey(recipient),"Chưa gia nhập tông môn.");break;
                case "friend":case "stranger":
                    recipient=cmd.Target??"";
                    Demand(id!=recipient&&state.Characters.ContainsKey(recipient),"Chọn một đạo hữu.");
                    Demand(c.Social.Friends.Contains(recipient)==(cmd.Channel=="friend"),"Hãy chọn đúng kênh liên lạc.");break;
                default:throw new GameException("CHANNEL","Kênh không tồn tại.");
            }
            var next=Clone(state);
            next.Letters.Add(new(id,cmd.Channel,recipient,text,Now,cmd.RequestId));
            if(next.Letters.Count>500)next.Letters.RemoveAt(0);
            Commit(next);
            return new {sent=true};
        }
    }
    public object MarkRead(string id,string token,ReadThread request){
        lock(gate){
            Authenticate(id,token);
            ValidateRequestId(request.Through);
            // Bound the acknowledgement to the message displayed in this conversation.
            // Another message can arrive between rendering and this request.
            var end=state.Letters.FindLastIndex(l=>l.Incoming(id)&&l.Sender==request.Sender&&l.RequestId==request.Through);
            if(end<0||state.Letters[end].Read)return new {updated=false};
            var next=Clone(state);
            for(var i=0;i<=end;i++){
                var l=next.Letters[i];
                if(l.Incoming(id)&&l.Sender==request.Sender&&!l.Read)
                    next.Letters[i]=l with {Read=true};
            }
            Commit(next);
            return new {updated=true};
        }
    }
    public object Community(string id,string token){
        lock(gate){
            var c=Authenticate(id,token);
            var own=c.Social;
            var sect=state.Sects.GetValueOrDefault(own.SectId);
            var members=state.Characters.Values;
            // Preserve private conversations even if the world channel is busy.
            var visible=state.Letters.Where(l=>Visible(l,c)).ToArray();
            var letters=visible.Where((l,i)=>i>=visible.Length-160||l.Channel is "friend" or "stranger")
                .Select(l=>new {l.Sender,l.Channel,l.Target,l.Text,l.Time,l.RequestId,unread=l.Incoming(id)&&!l.Read})
                .ToArray();
            var bosses=Content.Regions.Where(k=>!k.Value.Peaceful).Select(k=>{
                var a=state.Areas.GetValueOrDefault(k.Key);
                return new {key=k.Key,k.Value.Name,k.Value.Boss,ore=k.Value.BossOre,slayer=a?.Day==Day?a.Slayer:null};
            }).ToArray();
            return new {
                now=Now,day=Day,own,
                people=members.Where(p=>!p.Automated||Present(p.Id)).Select(p=>new {p.Id,p.Name,p.OriginId,p.Body,online=Present(p.Id)}).ToArray(),
                sects=state.Sects.Values.Select(g=>new {g.Id,g.Name,g.Leader,g.Rank,applied=g.Applicants.Contains(id),
                    count=members.Count(p=>p.Social.SectId==g.Id)}).ToArray(),
                treasury=sect?.Treasury, applicants=sect?.Leader==id?sect.Applicants.ToArray():[],
                roster=sect==null?[]:members.Where(p=>p.Social.SectId==sect.Id).Select(p=>new {p.Id,p.Social.Merit}).ToArray(),
                letters,
                bosses,lots=state.RelicLots.Values.ToArray()
            };
        }
    }
    private Point Warden(CharacterState c){
        return Content.Worlds[Origin(c.OriginId).Lens].Warden;
    }
    private void ReturnToWarden(CharacterState c){
        c.Journey=new(Events:c.Journey.Events);
        Place(c,Warden(c));
    }
    private void At(CharacterState c,string region,int index){
        Demand(c.Journey.Region==region,"Hãy đến đúng địa điểm.","REGION_ONLY");
        RequireDistance(c,Content.Regions[region].Posts[index]);
    }
    private string Town(SaveState next,CharacterState c,string action,string id){
        var own=c.Social;
        var sect=next.Sects.GetValueOrDefault(own.SectId);
        var member=next.Characters.GetValueOrDefault(id);
        switch(action){
            case "friend":case "accept":case "decline":case "unfriend":
                if(member==null||c==member)throw new GameException("FRIEND","Không tìm thấy đạo hữu.");
                if(action=="friend"){
                    Demand(!own.Friends.Contains(id)&&!own.Requests.Contains(id)&&member.Social.Requests.Add(c.Id),"Đã gửi lời mời hoặc đã kết bạn.");
                    return "Đã gửi thiệp kết giao.";
                }
                if(action=="unfriend"){
                    own.Friends.Remove(id);member.Social.Friends.Remove(c.Id);return "Đã thôi kết giao.";
                }
                Demand(own.Requests.Remove(id),"Thiệp không còn hiệu lực.");
                if(action=="decline")return "Đã từ chối thiệp.";
                member.Social.Friends.Add(c.Id);own.Friends.Add(id);
                return "Đã kết giao với "+member.Name+".";
            case "return":case "retreat":
                Demand(c.Practice.Layer==2&&NextTrial(c)?.Ready==true,"Chưa đến lúc đột phá.");
                Demand(c.Journey.Job=="","Kết thúc lệnh trạm trước khi bế quan.");
                if(action=="return"){ReturnToWarden(c);return "Đã về quê. Gặp người giữ động để bế quan.";}
                Demand(c.Journey.Region=="","Phải về quê nhà.");
                RequireDistance(c,Warden(c));
                c.Journey=c.Journey with {Region="dongphu"};
                Place(c,Content.Regions["dongphu"].Posts[0]);
                return "Động phủ đã mở. Tĩnh tọa trên bồ đoàn.";
            case "found":{
                At(c,"thamlang",8);
                Demand(sect==null&&c.Practice.Realm>=4,"Cần đạt Nguyên Anh và chưa thuộc tông môn nào.");
                var name=id.Trim().Normalize(NormalizationForm.FormC);
                Demand(name.Length is >=2 and <=24 && Regex.IsMatch(name,@"^[\p{L}\p{M} 0-9]+$")&&name.Any(char.IsLetter),"Tên tông môn cần 2–24 ký tự.");
                Demand(!next.Sects.Values.Any(g=>g.Name.Equals(name,StringComparison.OrdinalIgnoreCase)),"Đã có tông môn trùng tên.");
                Adjust(c,"stone",-50);
                var key=Guid.NewGuid().ToString();
                next.Sects[key]=new(key,name,c.Id);
                own.SectId=key;
                foreach(var g in next.Sects.Values)g.Applicants.Remove(c.Id);
                return "Đã dựng bia "+name+" tại Sơn Môn Đài.";
            }
            case "apply":
                At(c,"thamlang",8);
                Demand(sect==null&&next.Sects.TryGetValue(id,out var dest)&&dest.Applicants.Add(c.Id),"Không thể gửi thêm đơn.");
                return "Đã gửi bái thiếp.";
            case "admit":case "reject":
                if(sect==null||sect.Leader!=c.Id||member==null||!sect.Applicants.Remove(id))throw new GameException("SECT","Không có bái thiếp này.");
                if(action=="reject")return "Đã trả lại bái thiếp.";
                Demand(member.Social.SectId=="","Đạo hữu đã nhập môn.");
                member.Social.SectId=sect.Id;
                foreach(var g in next.Sects.Values)g.Applicants.Remove(id);
                Notify(member,"Đã được thu nhận vào "+sect.Name+".");
                return "Đã thu nhận "+member.Name+".";
            case "leave":
                Demand(sect!=null&&sect.Leader!=c.Id&&c.Journey.Region!="sanmon","Hãy rời sơn môn trước. Chưởng môn phải ở lại.");
                own.SectId="";own.Merit=0;return "Đã rời tông môn.";
            case "enter":
                At(c,"thamlang",8);
                Demand(sect!=null,"Chưa có tông môn.");
                c.Journey=c.Journey with{Region="sanmon",Room=0};
                Place(c,Content.Regions["sanmon"].Posts[5]);
                return "Đã qua kết giới của "+sect!.Name+".";
            case "donate":case "upgrade":case "study":case "farm":case "train":{
                if(sect==null)throw new GameException("SECT","Chưa nhập môn.");
                At(c,"sanmon",action switch{"study"=>1,"farm"=>4,"train"=>3,_=>0});
                if(action=="donate"){
                    Adjust(c,"stone",-1);sect.Treasury++;own.Merit++;return "Đã góp 1 linh thạch.";
                }
                if(action=="upgrade"){
                    int cost=10*sect.Rank;
                    Demand(c.Id==sect.Leader&&sect.Treasury>=cost&&sect.Rank<5,"Chỉ chưởng môn đủ ngân quỹ mới nâng cấp được.");
                    sect.Treasury-=cost;sect.Rank++;return "Đã mở rộng linh điền và tăng hiệu quả tu học.";
                }
                Demand(own.Duties.GetValueOrDefault(action)!=Day,"Hôm nay đã hoàn thành.");
                own.Duties[action]=Day;
                if(action=="study"){
                    Demand(c.Practice.Owned.Contains(id)&&Item(id).Slot=="art"&&c.Practice.Mastery.GetValueOrDefault(id)<50,"Chọn công pháp đã học, chưa viên mãn.");
                    c.Practice.Mastery[id]=Math.Min(50,c.Practice.Mastery.GetValueOrDefault(id)+sect.Rank+1);
                    return "Đã lĩnh ngộ thêm một đoạn kinh văn.";
                }
                if(action=="train"){
                    Demand(c.Practice.Gear.Take(4).Contains(id)&&id!="","Chọn một chiêu đang gắn.");
                    own.Merit+=2;Adjust(c,"copper",2*sect.Rank);return "Đã diễn võ. Nhận 2 cống hiến và "+2*sect.Rank+" đồng.";
                }
                Adjust(c,"ore_sand",sect.Rank);own.Merit++;return "Đã thu chu sa và 1 cống hiến.";
            }
            case "bounty":
                At(c,"thamlang",6);
                Demand(own.Bounty==""&&own.LastBounty!=Day&&Content.Regions.TryGetValue(id,out var r)&&!r.Peaceful&&EnsureArea(next,id).Slayer==null,"Không thể nhận lệnh này.");
                own.Bounty=id;return "Hãy kết liễu "+Content.Regions[id].Boss+" rồi về báo công.";
            case "cancelBounty":case "reward":
                At(c,"thamlang",6);
                Demand(own.Bounty!="","Chưa nhận lệnh.");
                if(action=="cancelBounty"){
                    Demand(!own.BountyWon,"Hãy nhận thưởng.");own.Bounty="";return "Đã trả lệnh săn.";
                }
                Demand(own.BountyWon,"Chưa kết liễu đại yêu.");
                own.Bounty="";own.BountyWon=false;own.LastBounty=Day;
                Adjust(c,"stone",3);Adjust(c,"ore_scale",1);c.Practice.Jobs++;
                return "Thưởng công 3 linh thạch và 1 Nghịch lân.";
            case "ore":{
                At(c,"thamlang",10);
                var m=Content.Craft.Materials.FirstOrDefault(m=>m.Id==id&&m.Price>0)??throw new GameException("MATERIAL","Kho không bán vật liệu này.");
                Adjust(c,"copper",-m.Price);Adjust(c,id,1);return "Đã mua "+m.Name+".";
            }
            case "forge":{
                if(c.Journey.Region=="sanmon"&&sect!=null)At(c,"sanmon",2);else At(c,"thamlang",9);
                var recipe=Content.Craft.Recipes.FirstOrDefault(r=>r.Id==id)??throw new GameException("RECIPE","Không có khí phổ.");
                CheckReceive(next,c,id);
                foreach(var (material,n) in recipe.Cost)Adjust(c,material,-n);
                c.Practice.Owned.Add(id);own.Forged++;
                var page=Item(id).Tier switch {
                    1=>("K_FORGE_ASH","Tro không tàn","Trong tro có một lá đồng mỏng khắc tên những đứa trẻ mất tích năm lũ. Người thợ già nhận ra nét chữ con gái mình. Ông nhờ ngươi nung một món Trúc Cơ để đọc mặt sau."),
                    2=>("K_FORGE_BELL","Tiếng chuông dưới bến","Bích đồng hiện hình con thuyền chở trẻ nhỏ. Bên mũi thuyền là dấu chuông ba vạch của Trấn Yêu Ty. Người lái đò đã cắt dây neo giữa đêm. Chỉ lửa từ Tủy lôi tinh mới làm tan được mối hàn nơi đuôi thuyền."),
                    _=>("K_FORGE_RIVER","Chuyến đò thứ chín","Sấm tan, một dòng chữ hiện lên. “Cha đừng chờ con bên lò. Con đưa bọn trẻ sang bờ phía bắc.” Người thợ giữ lá đồng rất lâu. Sáng hôm sau, ông treo ngọn đèn đầu tiên ở bến cũ.")
                };
                c.Observe(new(page.Item1,"OBSERVED",page.Item2,page.Item3,"Khai lò · "+Item(id).Name,clock.GetUtcNow()));
                c.Capabilities.Add("UI_CAP_EVIDENCE");
                return "Đã luyện "+Item(id).Name+". Gắn trong Thư viện. Xem dấu tích ở Sổ tay.";
            }
            case "auction":case "offer":case "bid":case "swap":case "withdraw":
                return RelicTrade(next,c,action,id);
            default:throw new GameException("TOWN","Không có việc này.");
        }
    }
}
