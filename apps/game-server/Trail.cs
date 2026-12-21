namespace CuuKhe;

// Local progression draft. The numbered story milestones are shared by all
// origins. A stage's index is the receipt key, not a new canon quest ID.
public sealed partial class GameStore
{
    private record Chapter(string Region,int Post,string Title,string Detail,string Task="visit",int Need=0);
    private static readonly Chapter[] Trail = [
        // 6–10
        new("thamlang",1,"Vệt muối trong rễ","Người giữ vườn bổ đôi củ sâm. Hạt trắng nằm giữa thớ gỗ, nơi nước rửa không thể chạm tới."),
        new("thamlang",0,"Thang thuốc thử","Thử lửa nhỏ. Dù luyện loại bình nào cũng giữ lại bã thuốc để so với mẫu trong khe.","brew",1),
        new("outskirts",0,"Bờ lau im tiếng","Mấy con Nanh Nâu đã bỏ cả bầy để cắn rễ lau. Tìm dấu răng còn vương cặn.","hunt",2),
        new("outskirts",2,"Cánh guồng quay ngược","Nước dưới guồng chảy ngược khi có người vận lực. Thử hai lần, cách nhau một nhịp thở.","cast",2),
        new("cascade",1,"Hơi thở đầu tiên","Tần Sương gõ nhịp lên lan can. Hít theo thác đổ, thở khi bọt nước tan. Lần đầu ngươi nghe tiếng mạch dưới lòng sông."),
        // 11–20
        new("cascade",2,"Con nước thứ ba","Giữa hai lần nước đổ có một tiếng vọng thừa. Dẫn khí theo tiếng ấy để lộ cửa ngầm.","cast",3),
        new("cascade",0,"Túi thư ướt","Bích Thiềm ngậm những mảnh giấy dầu. Ghép lại mới thấy con dấu của một đoàn xe đã mất.","hunt",3),
        new("outskirts",1,"Chuyến hàng không tên","Áp tải một chuyến qua đồng. Bên dưới đáy xe có ngăn trống vừa khít chiếc hòm ở Khe Cạn.","escort",1),
        new("thamlang",3,"Nửa tờ biên nhận","Người coi sổ nhớ một thợ lò đã trả tiền vận chuyển bằng hạt muối màu lam."),
        new("grotto",0,"Đèn soi mạch","Thạch Tích thường giấu bấc đèn trong hang. Nhặt đủ bấc để đốt lại hàng đèn dẫn đường.","hunt",3),
        new("grotto",1,"Tro lò không nguội","Tro dưới chân lò vẫn ấm. Dẫn nội năng qua ba rãnh đồng, một ống dẫn nước từ từ hiện ra.","cast",3),
        new("grotto",2,"Kẻ gác đèn","Một con tinh anh nằm phục dưới gác đèn. Lấy lại chìa khóa buộc trên cổ nó.","elite",1),
        new("thamlang",2,"Lời người bốc thuốc","Chìa khóa mở một tủ thuốc cũ. Nét bút ghi liều dùng trùng với nét trong sổ bệnh."),
        new("thamlang",0,"Lửa xanh","Luyện hai bình, dùng hơi nước làm hiện chữ dưới đáy tủ. Có người đã sửa phương thuốc.","brew",2),
        new("dunes",1,"Đáy giếng khô","Đám Sa Hạt bò theo đường nước cũ. Lần theo chúng đến một phiến đá có khắc dấu chân chim.","hunt",4),
        // 21–30
        new("dunes",2,"Người đo bóng","Bóng bia ngắn dần dù mặt trời đã lặn. Thử vận khí qua từng khắc để tìm góc đặt bia.","cast",4),
        new("dunes",0,"Nền móng giữa cát","Tinh anh đào rỗng chân bia. Dẹp chúng để đặt lại viên đá móng trước khi cát lấp giếng.","elite",2),
        new("cascade",1,"Cầu nước","Dẫn hàng qua cầu. Những phiến đá dưới bánh xe cộng hưởng với mạch khí vừa ổn định.","escort",1),
        new("cascade",2,"Nước nhớ đường về","Dưới nguồn có những sợi chỉ đỏ bị cuốn vào tổ Bích Thiềm. Gỡ chúng để trả dòng chảy.","hunt",5),
        new("thamlang",1,"Vườn cây khâu rễ","Dược sư nhận ra chỉ buộc mạch. Cây trong vườn được nuôi bằng nước rút từ một nơi khác."),
        new("outskirts",2,"Tháo chốt guồng","Phá thế canh của tinh anh quanh guồng. Chốt gỗ khắc chữ Xích Phong lăn khỏi trục.","elite",2),
        new("seal",0,"Chuông miếu hoang","Dùng bốn nhịp nội năng gọi chuông. Tiếng thứ tư vọng từ dưới bệ thờ.","cast",4),
        new("seal",2,"Áo choàng mắc gai","Có người dùng áo đánh lạc hướng Ảnh Lang. Dẹp đàn thú trước khi tìm đường vào rừng.","hunt",5),
        new("seal",1,"Dây niêm thứ hai","Giành lại hai đoạn dây từ tinh anh. Màu sáp niêm giống hệt chiếc hòm trong khe.","elite",2),
        new("grotto",1,"Thai lửa","Chở quặng về qua đường hang. Lửa trong lò giữ được hình tròn khi xe dừng bánh.","escort",1),
        // 31–40
        new("grotto",0,"Đường nứt quanh lò","Dẹp Thạch Tích đang gặm vỏ lò. Mạch quặng lộ ra có vân như mặt nước.","hunt",6),
        new("thamlang",0,"Một vị còn thiếu","Hai lần luyện thuốc cho ra hai màu bã. Dược sư đặt chúng cạnh nhau thành hình âm dương.","brew",2),
        new("cascade",0,"Khép vòng tiểu chu thiên","Dẫn khí thành vòng, nghe sức nước dội ngược về đan điền.","cast",5),
        new("cascade",1,"Đan tâm","Tinh anh dưới thác làm nước chia dòng. Khơi lại dòng chính để hơi thở tụ thành một điểm.","elite",3),
        new("thamlang",3,"Tờ khai của người chết","Người trong sổ bệnh vẫn ký nhận hàng sau ngày mất. Tống Vi nhờ ngươi tìm bản gốc."),
        new("outskirts",0,"Nét mực chân cầu","Mực hiện trên ván ướt. Đánh lui đàn thú để người lái đò dỡ ván.","hunt",6),
        new("outskirts",1,"Chiếc xe quay về","Theo xe giao hàng tới nơi người ký nhận lần cuối. Bên lề đường là một cây đèn tắt.","escort",1),
        new("grotto",2,"Đèn dọi bóng","Năm lần truyền khí, năm chiếc bóng. Một bóng đứng yên khi ngươi rút tay.","cast",5),
        new("grotto",1,"Người trong gương đá","Phá vòng vây tinh anh. Trong mặt đá hiện một người đang gõ tín hiệu cầu cứu.","elite",3),
        new("dunes",1,"Giếng soi trăng","Gợn nước từ đáy giếng xếp thành tấm bản đồ. Dẫn khí giữ hình đến khi đọc đủ các ngả.","cast",6),
        // 41–50
        new("dunes",2,"Bảy chiếc vỏ rỗng","Dấu cát trong vỏ Sa Hạt chỉ về phía một đoàn người mắc kẹt giữa hai mạch.","hunt",7),
        new("dunes",0,"Bánh xe dẫn lối","Đưa một chuyến hàng qua đường cát, dùng vệt bánh xe làm đường trở về.","escort",1),
        new("thamlang",0,"Đan giữ hồn","Luyện ba bình để giữ cho thần trí người bị nạn không tan khi tách mạch.","brew",3),
        new("seal",2,"Tiếng gọi tên mình","Đừng quay lại khi nghe tiếng người quen. Hạ các tinh anh đang bắt chước giọng người.","elite",3),
        new("seal",0,"Ba hồi chuông ngược","Đưa hơi thở vào chuông rồi thu về. Lần này tiếng vọng mang giọng của chính ngươi.","cast",6),
        new("seal",1,"Hình hài trong tĩnh lặng","Đẩy lui đàn sói quanh đàn. Trong thoáng tĩnh lặng, một hình hài nhỏ mở mắt giữa tâm thức.","hunt",8),
        new("cascade",2,"Lời hẹn với nguồn","Những người thoát nạn nghe thấy mạch nước gọi tên làng cũ. Tần Sương xin ngươi lần ngược dòng."),
        new("cascade",1,"Bậc đá dưới mây","Thu hồi bốn mảnh thẻ từ tinh anh giữ thác. Mặt sau mỗi thẻ ghi tên một bến sông.","elite",4),
        new("outskirts",0,"Bến đò vắng khách","Đưa thẻ qua sông cùng chuyến tiêu. Người lái đò còn nhớ cả bốn tên bến.","escort",1),
        new("outskirts",2,"Đồng lúa khát","Dẹp đàn thú phá bờ. Khi nước trở lại, lúa mọc thành hình một con mắt.","hunt",8),
        // 51–60
        new("grotto",1,"Mắt lò","Dẫn nội năng qua bảy lỗ thông gió. Mắt lò mở ra, để lộ chiếc van khóa dòng.","cast",7),
        new("grotto",0,"Quặng bọc van","Đánh lui bốn tinh anh đang bồi quặng lên cánh van. Trục van đã cong vì sức nước.","elite",4),
        new("thamlang",0,"Thuốc giải cho chín bến","Luyện ba mẻ thử. Dược sư giữ lại phần thuốc không kết tinh khi gặp nước giếng.","brew",3),
        new("dunes",1,"Cát lắng trong bình","Thu dọn ổ Sa Hạt. Khi cát lắng, nước giếng lần đầu không còn vị đắng.","hunt",9),
        new("dunes",2,"Hòm thuốc cuối cùng","Hộ tống thuốc qua cồn cát. Dưới đáy hòm là lời nhắn của Tống Vi.","escort",1),
        new("seal",0,"Hồi âm từ chín bến","Giải thế trận của tinh anh để chín dây chuông trong miếu cùng rung.","elite",4),
        new("seal",2,"Giữa rừng không bóng","Hạ đàn sói trước khi chúng nuốt mất dấu chân của đoàn người cuối cùng.","hunt",10),
        new("seal",1,"Trả mạch cho sông","Dẫn tám nhịp khí mở van. Buông tay trước nhịp cuối để dòng sông tự tìm đường.","cast",8),
        new("cascade",2,"Một niệm hóa thần","Phá vòng vây cuối cùng của tinh anh. Lắng nghe chín dòng nước mà vẫn phân biệt được từng giọt.","elite",5),
        new("thamlang",3,"Bát nước của ngày về","Tống Vi đặt trước mặt ngươi chiếc bát sứt năm xưa. Nước đã trong. Ngươi muốn trao cuốn sổ cho ai?")
    ];

    private StoryStep TrailStep(CharacterState c)
    {
        var chapter=Trail[c.StoryStep-5];
        var area=Content.Regions[chapter.Region];
        var post=area.Posts[chapter.Post];
        var task=chapter.Task switch {
            "hunt"=>"Hạ yêu thú", "elite"=>"Hạ tinh anh", "cast"=>"Thi triển chiêu 1–8",
            "escort"=>"Giao xong chuyến tiêu", "brew"=>"Luyện bình tại Đan Các", _=>""
        };
        var count=Math.Min(c.TrailCount,chapter.Need);
        var action=count<chapter.Need?$"{task} · {count}/{chapter.Need}":"Gặp người giữ "+post.Name;
        int id=c.Level switch { <=10=>10,<=12=>12,<=15=>15,<=20=>20,<=24=>24,<=28=>28,<=31=>31,<=35=>35,_=>39 };
        var detail=chapter.Detail;
        if(c.StoryStep==5) detail=(c.RavineRoute switch {
            "clan"=>"Mẫu muối Vân Trúc mang về đã đổi màu. ",
            "guide"=>"Tần Sương nhận ra tua dây của người mất tích. ",
            _=>"Tinh thể giao cho Bách Tế đã tan một nửa. "})+detail;
        return new(c.StoryStep,$"Q{id:0000}",chapter.Title,action,post,detail,
            c.Level==60?["Gửi về quê nhà","Lưu tại Lang Đài"]:["Ghi nhận và đi tiếp"],
            8+c.Level/2,chapter.Region,chapter.Post,chapter.Task,count,chapter.Need,area.Name,post.Name);
    }

    private static void Credit(CharacterState c,string task)
    {
        if(c.StoryStep<5 || c.StoryStep>=60 || c.QuestState!="COMPLETED")return;
        var row=Trail[c.StoryStep-5];
        if(c.Journey.Region==row.Region && row.Task==task && c.TrailCount<row.Need)c.TrailCount++;
    }
}
