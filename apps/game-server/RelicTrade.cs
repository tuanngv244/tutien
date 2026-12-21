namespace CuuKhe;

// Ownership moves to escrow. A bid also reserves one free collection slot
// until it is outbid or the lot is paid out.
public record RelicLot(string Id,string Seller,string Item,string Want,int Price,long End,string Buyer="");
public sealed partial class GameStore
{
    private Entry Tradable(string id){
        var e=Item(id);
        Demand(!e.Seal&&e.Slot is "relic" or "weapon","Chỉ trao đổi bảo vật và vũ khí chưa niêm phong.");
        return e;
    }
    private void CheckReceive(SaveState next,CharacterState c,string id){
        Demand(Tradable(id).Tier<=c.Practice.Realm,"Cảnh giới chưa đủ.");
        Demand(!c.Practice.Owned.Contains(id)&&!next.RelicLots.Values.Any(l=>l.Item==id&&(l.Seller==c.Id||l.Buyer==c.Id)),"Đã có món này hoặc đang ký gửi, đấu giá.");
    }
    private void TakeRelic(CharacterState c,string id){
        Tradable(id);
        Demand(!c.Practice.Gear.Contains(id)&&c.Practice.Owned.Remove(id),"Cần sở hữu và tháo món này trước.");
        c.Social.Claimed.Add(id);
    }
    private string RelicTrade(SaveState next,CharacterState c,string action,string target){
        var args=target.Split(':',2);
        if(action is "auction" or "offer"){
            bool sale=action=="auction";
            At(c,"thamlang",sale?4:7);
            Demand(args.Length==2&&next.RelicLots.Values.Count(l=>l.Seller==c.Id)<8,"Mỗi người ký gửi tối đa tám món.");
            var key=Guid.NewGuid().ToString();
            int price=0;
            if(sale)Demand(int.TryParse(args[1],out price)&&price is >0 and <=99999,"Giá từ 1 đến 99.999 linh thạch.");
            else CheckReceive(next,c,args[1]);
            TakeRelic(c,args[0]);
            next.RelicLots[key]=new(key,c.Id,args[0],sale?"":args[1],price,sale?Now+180:0);
            return sale?"Đã mở phiên trong ba phút.":"Đã treo thiệp đổi bảo.";
        }
        if(!next.RelicLots.TryGetValue(args[0],out var lot))throw new GameException("SOLD","Giao dịch đã kết thúc.");
        var auction=lot.Want=="";
        At(c,"thamlang",auction?4:7);
        var seller=next.Characters[lot.Seller];
        if(action=="withdraw"){
            Demand(c==seller&&lot.Buyer=="","Không thể rút khi đã có người ra giá.");
            c.Practice.Owned.Add(lot.Item);next.RelicLots.Remove(lot.Id);return "Đã nhận lại bảo vật.";
        }
        Demand(seller!=c,"Không thể mua lại món đang ký gửi.");
        CheckReceive(next,c,lot.Item);
        if(action=="swap"){
            Demand(!auction,"Món này phải đấu giá.");
            CheckReceive(next,seller,lot.Want);
            TakeRelic(c,lot.Want);
            seller.Practice.Owned.Add(lot.Want);c.Practice.Owned.Add(lot.Item);
            next.RelicLots.Remove(lot.Id);Notify(seller,"Đã đổi lấy "+Item(lot.Want).Name+".");
            return "Đổi thành công. Đã nhận "+Item(lot.Item).Name+".";
        }
        int amount=0;
        Demand(auction&&Now<lot.End&&args.Length==2&&int.TryParse(args[1],out amount)&&amount>=lot.Price+(lot.Buyer==""?0:1)&&amount<=99999,"Giá đã đổi hoặc phiên đã kết thúc.");
        Adjust(c,"stone",-amount);
        if(lot.Buyer!=""){
            var prior=next.Characters[lot.Buyer];
            Adjust(prior,"stone",lot.Price);
            Notify(prior,"Đã có giá cao hơn cho "+Item(lot.Item).Name+". Hoàn "+lot.Price+" linh thạch.");
        }
        next.RelicLots[lot.Id]=lot with {Buyer=c.Id,Price=amount};
        return "Đã giữ "+amount+" linh thạch. Khi bị vượt giá sẽ hoàn ngay.";
    }
    private void SettleLots(){
        var due=state.RelicLots.Values.Where(l=>l.End>0&&l.End<=Now).ToArray();
        if(due.Length==0)return;
        var next=Clone(state);
        foreach(var lot in due){
            var seller=next.Characters[lot.Seller];
            if(lot.Buyer=="")seller.Practice.Owned.Add(lot.Item);
            else {
                var buyer=next.Characters[lot.Buyer];
                buyer.Practice.Owned.Add(lot.Item);Notify(buyer,"Trúng đấu giá "+Item(lot.Item).Name+".");
                Adjust(seller,"stone",lot.Price);
            }
            Notify(seller,lot.Buyer==""?"Không có người ra giá. Đã trả lại "+Item(lot.Item).Name+".":"Bán "+Item(lot.Item).Name+" được "+lot.Price+" linh thạch.");
            next.RelicLots.Remove(lot.Id);
        }
        Commit(next);
    }
}
