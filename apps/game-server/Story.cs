namespace CuuKhe;

public record StoryStep(int Index, string QuestId, string Title, string Action,
    Point Target, string Text, string[] Options, int Reward,string Region="", int Post=-1, string Task="visit", int Count=0,int Need=0,string Area="",string Station="",
    string Lead="", FieldClue? Clue=null, string Finding="", string Next="");

public sealed partial class GameStore
{
    private StoryStep? NextStory(CharacterState c)
    {
        if(c.QuestState!="COMPLETED") return null;
        var origin=Origin(c.OriginId);
        var home=Content.Worlds[origin.Lens];
        const string water="Q0002_WATER_HAS_MEMORY";
        return c.StoryStep switch {
            0 => new(0,water,"Nước còn lưu dấu","Lấy mẫu ở nguồn nước",home.Clue,
                c.Knowledge.Any(k=>k.Id=="K_VUSALT_OBSERVED")
                ? "Vệt trắng ngươi đã thấy nay đọng thành hạt. Đưa bát xuống sát đá, ngươi hứng được một ít cặn."
                : "Nước mát lạnh. Khi ngươi nghiêng bát, vài hạt trắng vẫn bám ở đáy. Mang mẫu về cho "+origin.ContactName+" xem.",
                ["Hứng một bát nước"],6),
            1 => new(1,water,"Nước còn lưu dấu","Đưa mẫu cho "+origin.ContactName,home.Contact,
                "Bát này cũng có cặn, giống hệt nước nhà người bệnh. Mang sổ bệnh qua cầu phía đông. Ty Tuần Khê vừa vớt được một người ở đó.",
                ["Nhận sổ bệnh"],6),
            2 => new(2,"Q0003_BODY_AT_THE_RIVER","Người bên sông","Gặp Tống Vi bên kia cầu",new(2200,788),
                "Một lá phù hong khô áo người chết. Tống Vi nhìn những hạt trắng trên vạt áo rồi mở sổ bệnh. “Trước khi đến đây, ngươi từng thấy thứ này ở đâu?”",
                ["Kể về lớp cặn trắng","Giữ im lặng"],8),
            3 => new(3,"Q0004_PAPER_THAT_CHANGES_COLOR","Giấy đổi màu","Đem giấy tới trạm Bắc",new(2890,705),
                "Tờ giấy Tống Vi trao dần ngả chàm. Ở trạm Bắc, ba người đều cần người vào Khe Cạn. Ngươi nhận lời ai?",
                ["Vân Trúc · lấy mẫu","Tần Sương · tìm người","Bách Tế · tìm tinh thể"],10),
            4 => new(4,"Q0005_DRY_RAVINE","Khe Cạn",c.RavineRoute switch {
                "clan"=>"Thu mẫu cạnh hòm niêm ấn","guide"=>"Tìm dấu tán tu mất tích",_=>"Tìm tinh thể nguyên vẹn"
            },new(3305,824),
                "Cuối khe có một túi muối rách, chiếc hòm niêm ấn Vân Trúc và một người nằm im. "+(c.RavineRoute switch {
                    "clan"=>"Lấy ít muối bên ngoài, giữ nguyên dấu niêm.",
                    "guide"=>"Tua dây trên áo trùng với lời Tần Sương kể. Ghi lại nơi tìm thấy người ấy.",
                    _=>"Một viên tinh thể còn nguyên cạnh miệng túi. Bọc nó lại cho Bách Tế."
                }),["Ghi vào sổ và rời khe"],14),
            >=5 and <60 => TrailStep(c),
            _ => null
        };
    }

    private string AdvanceStory(CharacterState c,string target)
    {
        var step=NextStory(c);
        var parts=target.Split(':');
        if(step is null || parts.Length!=2 || parts[0]!=step.Index.ToString()
           || !int.TryParse(parts[1],out int choice) || choice<0 || choice>=step.Options.Length)
            throw new GameException("QUEST_STATE","Hãy xem lại bước đang theo trong sổ nhiệm vụ.",409);
        if(c.Journey.Region!=step.Region) throw new GameException("WRONG_REGION","Chưa đến đúng vùng của nhiệm vụ.");
        RequireDistance(c,step.Target);
        if(step.Count<step.Need)throw new GameException("OBJECTIVE","Chưa hoàn thành yêu cầu. "+step.Action);
        if(step.Index>=5){
            if (Promises.ContainsKey(c.Level)) c.TrailChoices[c.Level] = choice;
            string detailText = (step.Finding == "" ? "" : step.Finding + " ") + step.Text
                + (step.Options.Length > 1 ? " " + step.Options[choice] + "." : "");
            c.TrailFinding = "";
            c.Observe(new("K_STORY_"+step.Index,"OBSERVED",step.Title,detailText,step.QuestId+" · "+step.Station,clock.GetUtcNow()));
            c.TrailCount=0;
            c.StoryStep++;
            c.Practice.Jobs++;
            Adjust(c,"copper",step.Reward);
            return step.Title+" · +"+step.Reward+" đồng"+(c.StoryStep==60?" · Chính tuyến viên mãn":" · Cấp "+c.Level);
        }
        var (title,detail)=step.Index switch {
            0=>("Mẫu nước đầu nguồn","Hạt trắng bám ở đáy bát dù đã gạn nước."),
            1=>("Sổ bệnh","Trong nước nhà người bệnh cũng có hạt trắng."),
            2=>("Tống Vi bên sông",(choice==0?"Đã kể cho Tống Vi về nguồn nước. ":"Đã giữ im lặng. ")+"Tống Vi trao một tờ giấy. “Giữ xa lửa. Nếu nó đổi màu, tới trạm phía bắc.”"),
            3=>("Giấy ngả chàm","Đã nhận lời vào Khe Cạn. "+step.Options[choice]),
            _=>("Dấu tích Khe Cạn",step.Text)
        };
        if(step.Index==3)c.RavineRoute=new[]{"clan","guide","trade"}[choice];
        c.Observe(new("K_STORY_"+step.Index,"OBSERVED",title,detail,step.QuestId+" · "+step.Action,clock.GetUtcNow()));
        c.Capabilities.Add("UI_CAP_EVIDENCE");
        c.StoryStep++;
        if(step.Index==0){
            c.Observe(new("K_VUSALT_OBSERVED","OBSERVED","Lớp cặn trắng",detail,step.QuestId,clock.GetUtcNow()));
            return "Đã lấy mẫu. Trở về gặp "+Origin(c.OriginId).ContactName+".";
        }
        c.Practice.Jobs++;
        Adjust(c,"copper",step.Reward);
        return (step.Index==2?detail:step.Title+" · Hoàn thành")+$" · +{step.Reward} đồng";
    }
}
