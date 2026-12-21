using Microsoft.AspNetCore.Identity;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Collections.Concurrent;

namespace CuuKhe;

public record SignIn(string Name,string Password);
public sealed partial class GameStore
{
    private static readonly PasswordHasher<string> Hasher=new();
    private static readonly string Dummy=Hasher.HashPassword("",Guid.NewGuid().ToString());

    public string Sign(SignIn input,bool register)
    {
        var name=(input.Name??"").Trim().ToLowerInvariant();
        if(!Regex.IsMatch(name,@"\A[a-z0-9_]{3,24}\z") || input.Password is not {Length:>=8 and <=128})
            throw new GameException("FORMAT","Tên 3–24 ký tự (a–z, 0–9, _). Mật khẩu 8–128 ký tự.");
        // Keep password work outside the simulation lock.
        if(register){
            var hash=Hasher.HashPassword(name,input.Password);
            lock(gate){
                if(state.Accounts.ContainsKey(name))throw new GameException("TAKEN","Tên tài khoản đã được dùng.",409);
                var next=Clone(state);
                next.Accounts.Add(name,hash);
                Commit(next);
            }
        }else{
            string? stored;
            lock(gate)stored=state.Accounts.GetValueOrDefault(name);
            if(Hasher.VerifyHashedPassword(name,stored??Dummy,input.Password)==PasswordVerificationResult.Failed || stored==null)
                throw new GameException("LOGIN","Sai tài khoản hoặc mật khẩu.",401);
        }
        return name;
    }

    public object Roster(string? name)
    {
        lock(gate)return new {name, characters=state.Characters.Values
            .Where(c=>name!=null && c.Account==name)
            .Select(c=>new {characterId=c.Id,c.Name,token="account"}).Reverse().ToArray()};
    }

    public string ResolveToken(string id,string token,string? account)
    {
        lock(gate){
            if(!state.Characters.TryGetValue(id,out var c)||c.Account==null)return token;
            if(account!=c.Account)throw Accounts.Expired();
            return c.Token;
        }
    }
}

public static class Accounts
{
    const string Cookie="ck_account";
    static readonly ConcurrentDictionary<string,(string Name, DateTimeOffset Until)> sessions=new();
    public static GameException Expired()=>new("SESSION","Phiên đã hết. Hãy đăng nhập lại.",401);
    public static bool Active(string id)=>sessions.TryGetValue(id,out var s)&&s.Until>DateTimeOffset.UtcNow;
    public static string? User(HttpRequest req) =>
        req.Cookies[Cookie] is string id && sessions.TryGetValue(id,out var entry) && entry.Until>DateTimeOffset.UtcNow ? entry.Name : null;

    public static void MapAccounts(this WebApplication app){
        var group=app.MapGroup("/v1/account");
        group.MapGet("",(HttpContext ctx,GameStore store)=>{
            ctx.Response.Headers.CacheControl="no-store";
            return store.Roster(User(ctx.Request));
        });
        group.MapPost("/logout",(HttpContext ctx)=>{
            if(ctx.Request.Cookies[Cookie] is string old)sessions.TryRemove(old,out _);
            ctx.Response.Cookies.Delete(Cookie,new CookieOptions{Path="/v1"});
            return Results.Ok(new {ok=true});
        });
        group.MapPost("/{mode}",(string mode,SignIn input,HttpContext ctx,GameStore store)=>{
            if(mode is not ("login" or "register"))throw new GameException("MODE","Không tìm thấy.",404);
            var name=store.Sign(input,mode=="register");
            var id=Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
            var until=DateTimeOffset.UtcNow.AddDays(3);
            if(ctx.Request.Cookies[Cookie] is string old)sessions.TryRemove(old,out _);
            foreach(var row in sessions.Where(x=>x.Value.Until<=DateTimeOffset.UtcNow))sessions.TryRemove(row.Key,out _);
            sessions[id]=(name,until);
            ctx.Response.Cookies.Append(Cookie,id,new CookieOptions{Path="/v1",HttpOnly=true,SameSite=SameSiteMode.Strict,Secure=ctx.Request.IsHttps,Expires=until});
            return store.Roster(name);
        }).RequireRateLimiting("sign");
    }
}
