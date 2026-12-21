using System.Security.Cryptography;
using System.Text;

namespace CuuKhe;

public record AdminLogin(string? Username,string? Password);
public record AdminChange(string Action,string? Target,string? Text,long Revision,string? Title=null,int Quantity=0,int Hours=0);
public record Festival(string Id,string Title,string Text,string Reward,int Quantity,long Until){
    public HashSet<string> Claimed {get;init;}=[];
}
public record AdminEvent(long Time,string Detail);

public sealed partial class GameStore
{
    private static readonly string[] Gifts=["copper","stone","blood","vigor","flower","rice","silk"];
    private string GiftName(string id)=>id=="copper"?"Đồng":Content.Goods[id].Name;
    private string JoinFestival(SaveState next, CharacterState c,string? id){
        var offer=next.Festivals.FirstOrDefault(f=>f.Id==id&&f.Until>Now)
            ??throw new GameException("ENDED","Sự kiện đã kết thúc.",409);
        if(!offer.Claimed.Add(c.Id))throw new GameException("CLAIMED","Đã nhận quà sự kiện này.",409);
        Adjust(c,offer.Reward,offer.Quantity);
        return $"Đã nhận {GiftName(offer.Reward)} × {offer.Quantity}.";
    }
    public object Dashboard(HashSet<string> connected)
    {
        lock(gate){
            var players=state.Characters.Values.Where(c=>!c.Automated).Select(c=>{
                var map=Content.Regions.GetValueOrDefault(c.Journey.Region);
                var place=map?.Name??Origin(c.OriginId).Location;
                if(c.Journey.Room>0)place+=" · "+map!.Posts[c.Journey.Room-1].Name;
                return new {c.Id,c.Name,origin=Origin(c.OriginId).ShortTitle,place,c.Level,
                    realm=Content.Gallery.Realms[c.Practice.Realm],c.Hp,c.MaxHp,c.Mana,c.MaxMana,
                    sect=state.Sects.GetValueOrDefault(c.Social.SectId)?.Name,
                    online=connected.Contains(c.Id),muted=state.Muted.Contains(c.Id)};
            }).OrderByDescending(p=>p.online).ThenBy(p=>p.Name).ToArray();
            var world=state.Letters.Where(l=>l.Channel=="world").TakeLast(80).Reverse().Select(l=>new {
                l.Time,l.Sender,l.RequestId,l.Text,name=state.Characters.GetValueOrDefault(l.Sender)?.Name
            }).ToArray();
            return new {Content.Version,TickNumber,players,world,state.Bulletin,state.AdminRevision,
                gifts=Gifts.ToDictionary(id=>id,GiftName),
                festivals=state.Festivals.Select(f=>new{f.Id,f.Title,f.Text,f.Until,f.Reward,f.Quantity,count=f.Claimed.Count,active=f.Until>Now}).ToArray(),
                history=state.AdminLog.AsEnumerable().Reverse().ToArray(),bots=activeResidents.Count,
                listings=state.Listings.Count,sects=state.Sects.Count};
        }
    }

    public void Moderate(AdminChange edit)
    {
        lock(gate){
            if(edit.Revision!=state.AdminRevision)throw new GameException("STALE","Sổ vừa thay đổi. Hãy tải lại trước khi ghi.",409);
            var next=Clone(state);
            var id=edit.Target??"";
            string detail;
            switch(edit.Action){
                case "festival":
                    var title=(edit.Title??"").Trim().Normalize();
                    var body=(edit.Text??"").Trim().Normalize();
                    Demand(title.Length is >0 and <=48 && body.Length is >0 and <=160 && !(title+body).Any(char.IsControl),"Kiểm tra tiêu đề và nội dung sự kiện.");
                    Demand(Gifts.Contains(id)&&edit.Quantity is >=1 and <=99 && edit.Hours is >=1 and <=720,"Chọn quà hợp lệ, 1–99 phần trong 1–720 giờ.");
                    next.Festivals.RemoveAll(f=>f.Until<=Now);
                    Demand(next.Festivals.Count<6,"Tối đa 6 sự kiện cùng lúc.");
                    var festival=new Festival(Guid.NewGuid().ToString("N"),title,body,id,edit.Quantity,Now+edit.Hours*3600);
                    next.Festivals.Insert(0,festival);
                    detail=$"Mở hội · {title} · {GiftName(id)} × {edit.Quantity} · {edit.Hours} giờ";
                    break;
                case "endFestival":
                    var old=next.Festivals.FirstOrDefault(f=>f.Id==id)??throw new GameException("ENDED","Sự kiện không còn trong sổ.",409);
                    next.Festivals.Remove(old);
                    detail=$"Gỡ sự kiện · {old.Title} · {old.Claimed.Count} người đã nhận";
                    break;
                case "publish":
                    var text=(edit.Text??"").Trim().Normalize(NormalizationForm.FormC);
                    Demand(text.Length is >0 and <=160&&!text.Any(char.IsControl),"Viết một dòng từ 1 đến 160 ký tự.");
                    next.Bulletin=text;
                    detail="Đăng cáo thị · "+text;
                    break;
                case "clear":
                    next.Bulletin="";
                    detail="Gỡ cáo thị";
                    break;
                case "mute":case "restore":
                    if(!next.Characters.TryGetValue(id,out var hero)||hero.Automated)
                        throw new GameException("PERSON","Không tìm thấy nhân vật.",404);
                    if(edit.Action=="mute")next.Muted.Add(id);else next.Muted.Remove(id);
                    detail=(edit.Action=="mute"?"Khóa":"Mở")+" truyền âm · "+hero.Name+" · "+id;
                    break;
                case "hide":
                    var letter=next.Letters.Find(l=>l.Channel=="world"&&l.RequestId==id&&l.Sender==edit.Text);
                    if(letter==null)throw new GameException("MISSING","Tin đã thay đổi.",409);
                    next.Letters.Remove(letter);
                    detail="Gỡ tin thế giới · "+letter.Sender+" · "+id;
                    break;
                default:throw new GameException("BAD_EDIT","Thao tác không hợp lệ.");
            }
            next.AdminRevision++;
            next.AdminLog.Add(new(Now,detail));
            if(next.AdminLog.Count>100)next.AdminLog.RemoveAt(0);
            Commit(next);
        }
    }
}

// A separate loopback-only console. No character token or public registration
// can create an administrator. Sessions expire on restart or after four hours.
public static class AdminConsole
{
    private const string Cookie="ck.admin";
    private static string Password(string root){
        var configured=Environment.GetEnvironmentVariable("GAME_ADMIN_PASSWORD");
        if(!string.IsNullOrEmpty(configured)){
            if(configured.Length<16)throw new InvalidOperationException("GAME_ADMIN_PASSWORD cần ít nhất 16 ký tự.");
            return configured;
        }
        var file=Path.Combine(root,Environment.GetEnvironmentVariable("GAME_PUBLIC_ORIGIN")==null?".local":"state","admin-password.txt");
        Directory.CreateDirectory(Path.GetDirectoryName(file)!);
        if(!File.Exists(file)){
            var options=new FileStreamOptions{Mode=FileMode.CreateNew,Access=FileAccess.Write};
            if(!OperatingSystem.IsWindows())options.UnixCreateMode=UnixFileMode.UserRead|UnixFileMode.UserWrite;
            using var stream=new FileStream(file,options);
            stream.Write(Encoding.ASCII.GetBytes(Convert.ToHexString(RandomNumberGenerator.GetBytes(18))));
        }
        var value=File.ReadAllText(file).Trim();
        if(value.Length<16)throw new InvalidOperationException("Mật khẩu quản trị quá ngắn.");
        return value;
    }

    public static void MapConsole(this WebApplication app,string root,Func<HashSet<string>> connected){
        var expected=SHA256.HashData(Encoding.UTF8.GetBytes(Password(root)));
        var sessions=new Dictionary<string,long>();
        var attempts=new Queue<long>();
        var ui=Path.Combine(root,"apps/game-server/admin");
        var admin=app.MapGroup("/admin");
        admin.AddEndpointFilter(async (invocation,next)=>{
            var ctx=invocation.HttpContext;
            if(ctx.Connection.LocalPort==5175)return Results.NotFound();
            ctx.Response.Headers.CacheControl="no-store";
            ctx.Response.Headers.ContentSecurityPolicy="default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
            if(HttpMethods.IsPost(ctx.Request.Method)&&ctx.Request.Headers["X-CK-Admin"]!="1")
                return Results.StatusCode(403);
            return await next(invocation);
        });
        admin.MapGet("/",()=>Results.File(Path.Combine(ui,"index.html"),"text/html; charset=utf-8"));
        admin.MapGet("/console.js",()=>Results.File(Path.Combine(ui,"console.js"),"text/javascript"));
        admin.MapGet("/console.css",()=>Results.File(Path.Combine(ui,"console.css"),"text/css"));
        admin.MapGet("/paper",()=>Results.File(Path.Combine(root,"art/generated/atlas14/folio.png"),"image/png"));
        admin.MapGet("/town",()=>Results.File(Path.Combine(root,"art/generated/atlas14/quarter0.png"),"image/png"));
        admin.MapPost("/login",(HttpContext ctx,AdminLogin login)=>{
            var now=Environment.TickCount64;
            lock(sessions){
                while(attempts.TryPeek(out var start)&&now-start>60000)attempts.Dequeue();
                if(attempts.Count>=6)return Results.StatusCode(429);
                var password=SHA256.HashData(Encoding.UTF8.GetBytes(login.Password??""));
                if(!CryptographicOperations.FixedTimeEquals(password,expected)||login.Username!="admin"){
                    attempts.Enqueue(now);
                    return Results.Unauthorized();
                }
                attempts.Clear();
                foreach(var stale in sessions.Where(s=>s.Value<=now).Select(s=>s.Key).ToArray())sessions.Remove(stale);
                if(ctx.Request.Cookies[Cookie] is string previous)sessions.Remove(previous);
                if(sessions.Count>=8)sessions.Remove(sessions.MinBy(s=>s.Value).Key);
                var key=Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
                sessions[key]=now+14400000;
                ctx.Response.Cookies.Append(Cookie,key,new CookieOptions{HttpOnly=true,SameSite=SameSiteMode.Strict,Path="/admin",Secure=ctx.Request.IsHttps,MaxAge=TimeSpan.FromHours(4)});
                return Results.NoContent();
            }
        });
        var api=admin.MapGroup("/api");
        api.AddEndpointFilter(async (invocation,next)=>{
            var key=invocation.HttpContext.Request.Cookies[Cookie]??"";
            lock(sessions){
                if(!sessions.TryGetValue(key,out var expires)||expires<=Environment.TickCount64)return Results.Unauthorized();
            }
            return await next(invocation);
        });
        api.MapPost("/logout",(HttpContext ctx)=>{
            lock(sessions)sessions.Remove(ctx.Request.Cookies[Cookie]??"");
            ctx.Response.Cookies.Delete(Cookie,new CookieOptions{Path="/admin"});
            return Results.NoContent();
        });
        api.MapGet("/overview",(GameStore store)=>store.Dashboard(connected()));
        api.MapPost("/update",(GameStore store,AdminChange change)=>{
            store.Moderate(change);
            return Results.NoContent();
        });
    }
}
