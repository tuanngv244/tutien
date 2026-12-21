using System.Collections.Concurrent;
using System.Net;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using System.Net.WebSockets;
using System.Text.Json;
using CuuKhe;

var builder = WebApplication.CreateBuilder(args);
builder.Logging.AddFilter("Microsoft.AspNetCore.Hosting.Diagnostics", LogLevel.Warning);
var localUrl=builder.Configuration["GAME_URL"] ?? "http://127.0.0.1:5080";
var lan=builder.Configuration["GAME_LAN"];
// Public mode runs behind a single trusted proxy on a private container network.
var publicOrigin=builder.Configuration["GAME_PUBLIC_ORIGIN"];
if(publicOrigin!=null && (lan!=null || !Uri.TryCreate(publicOrigin,UriKind.Absolute,out var site)
    || site.Scheme!="https" || site.HostNameType!=UriHostNameType.Dns || publicOrigin!="https://"+site.Host))
    throw new InvalidOperationException("GAME_PUBLIC_ORIGIN requires one https://hostname and no GAME_LAN.");
var network=lan==null ? (System.Net.IPNetwork?)null : System.Net.IPNetwork.Parse(lan);
var phoneUrl=lan==null?null:"http://"+lan.Split('/')[0]+":5175";
var privateConsole=publicOrigin!=null && builder.Configuration["GAME_PRIVATE_ADMIN"]=="1";
if(privateConsole)builder.WebHost.UseUrls(localUrl,"http://0.0.0.0:5089");
else if(phoneUrl!=null)builder.WebHost.UseUrls(localUrl,phoneUrl);
else builder.WebHost.UseUrls(localUrl);
builder.WebHost.ConfigureKestrel(o => o.Limits.MaxRequestBodySize = 8192);
var root = Path.GetFullPath(builder.Configuration["PROJECT_ROOT"] ?? Directory.GetCurrentDirectory());
var content = ContentDefinition.Load(Path.Combine(root, "content/onboarding.json"));
builder.Services.AddSingleton(new GameStore(content, builder.Configuration["GAME_SAVE_PATH"] ?? Path.Combine(root, ".local/game-state.json"),population:Math.Clamp(builder.Configuration.GetValue("GAME_BOTS",2),0,4)));
builder.Services.AddHostedService<GameTicker>();
builder.Services.AddRateLimiter(options=>{
    options.OnRejected=async (context,ct)=>{
        context.HttpContext.Response.StatusCode=429;
        await context.HttpContext.Response.WriteAsJsonAsync(new{code="RATE_LIMIT",message="Thử lại sau một phút."},ct);
    };
    options.AddPolicy("sign",ctx=>RateLimitPartition.GetFixedWindowLimiter(ctx.Connection.RemoteIpAddress!.ToString(),
        _=>new FixedWindowRateLimiterOptions{PermitLimit=15,Window=TimeSpan.FromMinutes(1)}));
});
var app = builder.Build();
var port = builder.Configuration["WEB_PORT"] ?? "5173";
// The optional phone listener serves only the built client on the same subnet.
// Keep the API development port and Vite on loopback.
app.Use(async (context, next) =>
{
    try
    {
        if(publicOrigin!=null){
            var request=context.Request;
            var supplied=request.Headers.Origin.ToString();
            if(privateConsole && context.Connection.LocalPort==5089){
                const string adminHost="127.0.0.1:5089";
                if(!request.Path.StartsWithSegments("/admin") || request.Host.Value!=adminHost
                   || (HttpMethods.IsPost(request.Method) && supplied!="http://"+adminHost)){
                    context.Response.StatusCode=404;
                    return;
                }
                await next();
                return;
            }
            if(request.Path.StartsWithSegments("/admin")){
                context.Response.StatusCode=404;
                return;
            }
            var needsOrigin=request.Path.StartsWithSegments("/world") || HttpMethods.IsPost(request.Method);
            if("https://"+request.Host!=publicOrigin || ((needsOrigin || supplied.Length>0) && supplied!=publicOrigin)
                || !IPAddress.TryParse(request.Headers["X-Real-IP"].ToString(),out var address))
                throw new GameException("ORIGIN_REJECTED","Nguồn kết nối không được phép.",403);
            request.Scheme="https";
            context.Connection.RemoteIpAddress=address;
            await next();
            return;
        }
        var phone=phoneUrl!=null&&context.Connection.LocalPort==5175;
        if(phone&&context.Request.Path.StartsWithSegments("/admin")){
            context.Response.StatusCode=404;
            return;
        }
        var ip=context.Connection.RemoteIpAddress;
        if(ip==null || (phone ? network?.Contains(ip)!=true || "http://"+context.Request.Host!=phoneUrl : !IPAddress.IsLoopback(ip)))
            throw new GameException("LOCAL_ONLY", "Chỉ chấp nhận kết nối từ mạng thử nghiệm.", 403);
        var origin = context.Request.Headers.Origin.ToString();
        if (origin.Length > 0 && (phone ? origin!=phoneUrl : !new[] { $"http://127.0.0.1:{port}", $"http://localhost:{port}", "http://127.0.0.1:5080" }.Contains(origin)))
            throw new GameException("ORIGIN_REJECTED", "Nguồn kết nối không được phép.", 403);
        await next();
    }
    catch (GameException ex) when (!context.Response.HasStarted)
    {
        context.Response.StatusCode = ex.Status;
        await context.Response.WriteAsJsonAsync(new { code = ex.Code, message = ex.Message });
    }
    catch (JsonException) when (!context.Response.HasStarted)
    {
        context.Response.StatusCode = 400;
        await context.Response.WriteAsJsonAsync(new { code = "INVALID_JSON", message = "Dữ liệu không hợp lệ." });
    }
});
if(phoneUrl!=null || publicOrigin!=null){
    var files=new Microsoft.Extensions.FileProviders.PhysicalFileProvider(Path.Combine(root,"dist/web"));
    app.UseWhen(ctx=>publicOrigin!=null || ctx.Connection.LocalPort==5175,branch=>{
        branch.UseDefaultFiles(new DefaultFilesOptions{ FileProvider=files });
        branch.UseStaticFiles(new StaticFileOptions{ FileProvider=files });
    });
}
app.UseRateLimiter();
app.MapAccounts();
app.UseWebSockets(new WebSocketOptions { KeepAliveInterval = TimeSpan.FromSeconds(15) });
var tickets = new ConcurrentDictionary<string, (string Id, string Token, string? Auth, DateTimeOffset Expires)>();
var connections = new ConcurrentDictionary<string, byte>();
if(publicOrigin==null || privateConsole)app.MapConsole(root,()=>connections.Keys.ToHashSet());
app.MapGet("/health", () => Results.Ok(new { status = "ok", build = content.Version, persistence = "local-json", production = false }));
app.MapGet("/v1/bootstrap", () => new { content.Version, content.QuestId, content.Worlds, content.Origins, content.Goods, content.Regions, bonuses=content.Gallery.Catalog.Where(i=>i.Slot!="art").ToDictionary(i=>i.Id,GameStore.Bonus), homeGate = GameStore.HomeGate });
app.MapPost("/v1/characters", (CreateCharacterRequest request, GameStore store,HttpRequest http) => {
    var account=Accounts.User(http);
    if(http.Headers["X-Account"].ToString()!=(account??""))throw Accounts.Expired();
    var created=store.Create(request,account);
    return account==null?created:created with {Token="account"};
});
app.MapGet("/v1/character", (HttpRequest request, GameStore store) => { var (id, token) = Credentials(request); return store.Read(id, token); });
app.MapGet("/v1/community", (HttpRequest http, GameStore store) => {var (id,token)=Credentials(http);return store.Community(id,token);});
app.MapPost("/v1/chat", (HttpRequest http, ChatRequest msg, GameStore store) => {var (id,token)=Credentials(http);return store.Chat(id,token,msg);});
app.MapPost("/v1/chat/read", (HttpRequest http, ReadThread request, GameStore store) => {
    var (id,token)=Credentials(http);
    return store.MarkRead(id,token,request);
});
app.MapGet("/v1/market", (HttpRequest http, GameStore store) => { var (id, token) = Credentials(http); return store.Market(id, token); });
app.MapPost("/v1/commands", (HttpRequest http, CommandRequest request, GameStore store) => { var (id, token) = Credentials(http); return store.Execute(id, token, request); });
app.MapPost("/v1/world/ticket", (HttpRequest request, GameStore store) =>
{
    var (id, token) = Credentials(request);
    _ = store.Read(id, token);
    foreach (var old in tickets.Where(t => t.Value.Expires < DateTimeOffset.UtcNow)) tickets.TryRemove(old.Key, out _);
    var ticket = Convert.ToHexString(System.Security.Cryptography.RandomNumberGenerator.GetBytes(24));
    tickets[ticket] = (id, token, Accounts.User(request)==null?null:request.Cookies["ck_account"], DateTimeOffset.UtcNow.AddSeconds(30));
    return new { ticket };
});
app.Map("/world/connect", async (HttpContext context, GameStore store) =>
{
    if (!context.WebSockets.IsWebSocketRequest) { context.Response.StatusCode = 400; return; }
    if (!tickets.TryRemove(context.Request.Query["ticket"].ToString(), out var session) || session.Expires < DateTimeOffset.UtcNow)
        throw new GameException("INVALID_TICKET", "Vé kết nối đã hết hạn.", 401);
    if (!connections.TryAdd(session.Id, 0)) throw new GameException("ALREADY_CONNECTED", "Nhân vật đang ở một cửa sổ khác.", 409);
    WebSocket accepted;
    try{accepted=await context.WebSockets.AcceptWebSocketAsync();}
    catch{connections.TryRemove(session.Id,out _);throw;}
    using var socket = accepted;
    bool compact=context.Request.Query["compact"]=="1";
    using var cancel = CancellationTokenSource.CreateLinkedTokenSource(context.RequestAborted);
    var sender = Task.Run(async () =>
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(100));
        var cursor=new StreamCursor();
        try{
            while (await timer.WaitForNextTickAsync(cancel.Token))
            {
                if(session.Auth!=null&&!Accounts.Active(session.Auth))break;
                var frame=store.RealtimeSnapshot(session.Id, session.Token,compact?cursor:null);
                var bytes=JsonSerializer.SerializeToUtf8Bytes(frame,GameJson.Options);
                using var deadline=CancellationTokenSource.CreateLinkedTokenSource(cancel.Token);
                deadline.CancelAfter(TimeSpan.FromSeconds(5));
                await socket.SendAsync(bytes,WebSocketMessageType.Text,true,deadline.Token);
            }
        }finally{await cancel.CancelAsync();}
    }, cancel.Token);
    try
    {
        var buffer = new byte[2048];
        long second = Environment.TickCount64; int count = 0;
        while (socket.State == WebSocketState.Open)
        {
            var received = await socket.ReceiveAsync(buffer, cancel.Token);
            if (received.MessageType == WebSocketMessageType.Close) break;
            if (received.MessageType != WebSocketMessageType.Text || !received.EndOfMessage) throw new GameException("MESSAGE_LIMIT", "Gói tin quá lớn.");
            if (Environment.TickCount64 - second >= 1000) { second = Environment.TickCount64; count = 0; }
            if (++count > 30) throw new GameException("RATE_LIMIT", "Quá nhiều input.");
            var input = JsonSerializer.Deserialize<MoveInput>(buffer.AsSpan(0, received.Count), GameJson.Options);
            if (input is null || input.T != "input.move") throw new GameException("INVALID_INPUT", "Input không hợp lệ.");
            store.Input(session.Id, session.Token, input.Seq, input.Dx, input.Dy);
        }
    }
    catch (Exception ex) when (ex is OperationCanceledException or WebSocketException or GameException or JsonException) { }
    finally
    {
        await cancel.CancelAsync();
        try { await sender; } catch (Exception ex) when (ex is OperationCanceledException or WebSocketException or GameException) { }
        finally{
            try{store.Stop(session.Id);}
            finally{connections.TryRemove(session.Id,out _);}
        }
        if (socket.State is WebSocketState.Open or WebSocketState.CloseReceived){
            using var closing=new CancellationTokenSource(TimeSpan.FromSeconds(2));
            try{await socket.CloseAsync(WebSocketCloseStatus.NormalClosure,"Session closed",closing.Token);}
            catch(Exception ex) when(ex is WebSocketException or OperationCanceledException){socket.Abort();}
        }
    }
});
app.Run();

static (string Id, string Token) Credentials(HttpRequest request)
{
    var id = request.Headers["X-Character-Id"].ToString();
    var authorization = request.Headers.Authorization.ToString();
    if (id.Length == 0 || !authorization.StartsWith("Bearer ", StringComparison.Ordinal)) throw new GameException("UNAUTHORIZED", "Thiếu thông tin phiên chơi.", 401);
    return (id, request.HttpContext.RequestServices.GetRequiredService<GameStore>().ResolveToken(id,authorization[7..],Accounts.User(request)));
}
public record MoveInput(string T, long Seq, double Dx, double Dy);
public sealed class GameTicker(GameStore store, ILogger<GameTicker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(50));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try { store.Tick(); } catch (IOException ex) { logger.LogError(ex, "Local persistence failed"); }
        }
    }
}
