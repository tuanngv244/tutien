namespace CuuKhe;

public record Potion(string Name, int Amount, int Price);
public record Formula(string Product, string[] Ingredients);
public record Alchemy(string[] Groups, string[] Names, Dictionary<string,Potion> Potions, Formula[] Recipes)
{
    public void Register(ContentDefinition content)
    {
        for(int i=0;i<Names.Length;i++)
            content.Goods.Add("herb"+i,new(Names[i],Groups[i/8]+" · Dược liệu của Tham Lang Thành.",100+i));
        foreach(var (id,potion) in Potions){
            var pool=id=="blood"?"sinh lực":"nội năng";
            content.Goods.Add(id,new(potion.Name,$"Hồi {potion.Amount} {pool}.",id=="blood"?348:349));
        }

    }
}

public sealed partial class GameStore
{
    private static void StarterKit(CharacterState c)
    {
        Adjust(c,"blood",3);
        Adjust(c,"vigor",3);
    }

    private string AlchemyAction(CharacterState c, CommandRequest cmd)
    {
        var book=Content.Alchemy;
        var id=cmd.TargetId??"";
        if(cmd.Action=="drink"){
            if(!book.Potions.TryGetValue(id,out var bottle))
                throw new GameException("BAD_POTION","Không có loại bình này.");
            bool hp=id=="blood";
            int amount=Math.Min(bottle.Amount,hp?c.MaxHp-c.Hp:c.MaxMana-c.Mana);
            if(amount<=0)throw new GameException("POOL_FULL","Đã đầy, giữ bình lại.");
            Adjust(c,id,-1);
            if(hp)c.Hp+=amount;
            else c.Mana+=amount;
            return $"+{amount} "+(hp?"sinh lực":"nội năng");
        }
        if(c.Journey.Region!="thamlang")throw new GameException("CITY_ONLY","Hãy đến Tham Lang Thành.");
        var posts=Content.Regions["thamlang"].Posts;
        if(cmd.Action=="apothecary"){
            RequireDistance(c,posts[2]);
            if(!book.Potions.TryGetValue(id,out var potion))throw new GameException("NO_OFFER","Quầy không bán bình này.");
            Adjust(c,"copper",-potion.Price);
            Adjust(c,id,1);
            return "Đã mua "+potion.Name+".";
        }
        if(cmd.Action=="herbBuy"){
            RequireDistance(c,posts[1]);
            if(!Content.Goods.TryGetValue(id,out var item)||item.Icon<100||item.Icon>=348)
                throw new GameException("NO_OFFER","Không có dược liệu này.");
            Adjust(c,"copper",-1);
            Adjust(c,id,1);
            return "Đã mua "+item.Name+".";
        }
        if(!int.TryParse(id,out int index)||index<0||index>=book.Recipes.Length)
            throw new GameException("BAD_FORMULA","Không có đan phương này.");
        var formula=book.Recipes[index];
        if(cmd.Action=="forage"){
            RequireDistance(c,posts[1]);
            if(c.NextHarvest>Now)throw new GameException("GROWING",$"Vườn đang dưỡng đất. Còn {c.NextHarvest-Now} giây.");
            foreach(var ingredient in formula.Ingredients)Adjust(c,ingredient,1);
            c.NextHarvest=Now+180;
            return "Đã hái đủ một thang. Đến Đan Các để luyện.";
        }
        RequireDistance(c,posts[0]);
        foreach(var ingredient in formula.Ingredients)Adjust(c,ingredient,-1);
        Adjust(c,formula.Product,1);
        return "Kết đan thành công · "+book.Potions[formula.Product].Name;
    }
}
