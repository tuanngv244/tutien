namespace CuuKhe;

public sealed partial class GameStore
{
    public object Market(string id, string token)
    {
        lock (gate)
        {
            _ = Authenticate(id, token);
            return state.Listings.Values.Select(l => new {
                l.Id, seller = state.Characters[l.Owner].Name, mine = l.Owner == id, l.Item, l.Currency, l.Price
            }).ToArray();
        }
    }

    // Always mutate the uncommitted copy inside Execute's lock. A failed debit,
    // validation or save leaves both characters and the escrow intact.
    private static void Adjust(CharacterState c, string item, int amount)
    {
        var copper = item == "copper";
        var balance = (long)(copper ? c.Copper : c.Inventory.GetValueOrDefault(item)) + amount;
        if (balance < 0) throw new GameException("FUNDS", "Không đủ tiền hoặc vật phẩm để đổi.", 409);
        if (balance > int.MaxValue) throw new GameException("FULL", "Không thể nhận thêm.", 409);
        if (copper) c.Copper = (int)balance;
        else if (balance == 0) c.Inventory.Remove(item);
        else c.Inventory[item] = (int)balance;
    }

    private void AtLangDai(CharacterState c)
    {
        if(c.Journey.Region!="thamlang" || c.Journey.Room is not (0 or 4))
            throw new GameException("CITY_ONLY","Gặp Tống An tại Lang Đài, Tham Lang Thành.");
        RequireDistance(c,Content.Regions["thamlang"].Posts[3]);
    }

    private string Trade(SaveState next, CharacterState buyer, Vendor vendor, string action, string target)
    {
        if (action is "shopBuy" or "shopSell")
        {
            bool buying = action == "shopBuy";
            IEnumerable<Offer> offers=vendor.Stock;
            if(buying || buyer.Journey.Region!=""){
                AtLangDai(buyer);
                offers=Content.Worlds.Values.SelectMany(w=>w.Vendor.Stock).Distinct();
            }else RequireDistance(buyer,new(vendor.X,vendor.Y));
            var offer = offers.FirstOrDefault(o => target == o.Item + ":" + o.Currency)
                ?? throw new GameException("NO_OFFER", "Quầy này không bán món đó.");
            var price = buying ? offer.Buy : offer.Sell ?? throw new GameException("NO_OFFER", "Quầy chỉ bán món này.");
            Adjust(buyer, offer.Currency, buying ? -price : price);
            Adjust(buyer, offer.Item, buying ? 1 : -1);
            return (buying ? "Đã mua " : "Đã bán ") + Content.Goods[offer.Item].Name + ".";
        }
        if (action == "list")
        {
            // Only ordinary merchandise belongs in this catalogue. Quest items
            // and evidence must never enter escrow, even from a modified client.
            var parts = target.Split(':');
            if (parts.Length != 3 || !Content.Goods.ContainsKey(parts[0]) ||
                (parts[1] != "copper" && !Content.Goods.ContainsKey(parts[1])) ||
                parts[0] == parts[1] || !int.TryParse(parts[2], out var price) || price is < 1 or > 999)
                throw new GameException("INVALID_LISTING", "Vật phẩm hoặc giá không hợp lệ.");
            if (next.Listings.Values.Count(l => l.Owner == buyer.Id) >= 12)
                throw new GameException("FULL", "Mỗi người được ký gửi tối đa 12 món.");
            Adjust(buyer, parts[0], -1);
            var key = Guid.NewGuid().ToString();
            next.Listings.Add(key, new(key, buyer.Id, parts[0], parts[1], price));
            return "Đã gửi một món vào chợ.";
        }
        if (!next.Listings.TryGetValue(target, out var lot))
            throw new GameException("SOLD", "Món hàng đã được mua hoặc rút về.", 409);
        if (action == "withdraw")
        {
            if (lot.Owner != buyer.Id) throw new GameException("NOT_OWNER", "Chỉ chủ hàng được rút.", 403);
            Adjust(buyer, lot.Item, 1);
            next.Listings.Remove(target);
            return "Đã trả hàng vào túi.";
        }
        if (lot.Owner == buyer.Id) throw new GameException("SELF_TRADE", "Không thể mua hàng của mình.");
        var seller = next.Characters[lot.Owner];
        Adjust(buyer, lot.Currency, -lot.Price);
        Adjust(seller, lot.Currency, lot.Price);
        Adjust(buyer, lot.Item, 1);
        seller.TradeRevision++;
        seller.Version++;
        next.Listings.Remove(target);
        return "Đã nhận " + Content.Goods[lot.Item].Name + ".";
    }
}
