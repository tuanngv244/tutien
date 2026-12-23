namespace CuuKhe;

// Local progression draft. The numbered story milestones are shared by all
// origins. A stage's index is the receipt key, not a new canon quest ID.
public sealed partial class GameStore
{
    private record Chapter(string Region,int Post,string Title,string Detail,string Task="visit",int Need=0);
    private static readonly Chapter[] Trail = [
        // 6–10
        new("thamlang",1,"Vệt muối trong rễ","Giữa thớ sâm khô có một hạt trắng. Mộc Tâm khép hai nửa củ lại. “Rễ đã hút nó lên từ đất. Mang sang cho Lục Yên thử lửa đi.”"),
        new("thamlang",0,"Thang thuốc thử","Lục Yên dùng đũa gạt bã. Dưới đáy ấm còn nguyên một hạt muối và mẩu rễ lau. “Ở đây làm gì có lau? Thử hỏi người bên Bến Lê.”","brew",1),
        new("outskirts",0,"Bờ lau im tiếng","Bà Lê cắn thử rễ lau rồi nhổ đi. “Mặn chát!” Nước ngọt chỉ đủ mở một cửa guồng. Một bên là ruộng mạ, bên kia là bến đò chở trẻ đi học.","hunt",2),
        new("outskirts",2,"Cánh guồng quay ngược","Mặt nước rút xuống, để lộ cây sáo mắc trong trục guồng. Trên thân sáo có hai chữ Thủy Tạ. Chưa ai ở đây từng nghe điệu nhạc ấy.","cast",2),
        new("cascade",1,"Hơi thở đầu tiên","Tần Sương gõ nhịp để ngươi hòa hơi thở với dòng thác. Giữa hai nhịp có tiếng gọi mẹ. Bà đưa tay ra đón sáo rồi lại rụt về. “Liệu nó còn nghe thấy ta không?”"),
        // 11–20
        new("cascade",2,"Con nước thứ ba","Sau hai nhịp nước đổ có một tiếng gõ thừa. Tần Sương buộc sợi cỏ lên chỗ phát ra âm thanh. Một túi thư rách vừa trôi qua đó.","cast",3),
        new("cascade",0,"Túi thư ướt","Trên thư chẳng thấy tên đứa trẻ, chỉ có dấu một đoàn tiêu cũ. Dưới dấu son, ai đó viết bằng than hai chữ Đông Điền.","hunt",3),
        new("outskirts",1,"Chuyến hàng không tên","Người đánh xe gỡ ván cho ngươi xem ngăn giấu hàng. Vừa khít chiếc hòm ở Khe Cạn. “Tìm Tống An. Lúc tính tiền, tay ông ấy run đến nỗi xé rách cả biên nhận.”","escort",1),
        new("thamlang",3,"Nửa tờ biên nhận","Hai nửa giấy ghép khít. Bên nhận ký bằng dấu tay dính muối lam. Tống An nhận ra vết sẹo trên ngón cái của người thợ ở Động Hàn Tinh."),
        new("grotto",0,"Đèn soi mạch","Đèn chỉ đủ dầu cháy hết một canh. Đứa bé nhìn lối xuống hầm rồi nhìn ra cửa. “Cha dặn để đèn ở nơi nào còn người chờ. Nhưng hai phía đều có người.”","hunt",3),
        new("grotto",1,"Tro lò không nguội","Dưới tro có một ống đồng lạnh buốt. Ngươi ghé tai nghe. Tiếng chìa khóa va vào thành ống vọng xuống từ Gác Đèn.","cast",3),
        new("grotto",2,"Kẻ gác đèn","Chìa khóa còn quấn giấy gói thuốc. Con bé giở ra, đánh vần chậm từng chữ. “Dược Phường. Cha còn nợ tiền thuốc của mẹ.”","elite",1),
        new("thamlang",2,"Lời người bốc thuốc","A Nhu lấy từ tủ ra một tờ đơn. “Người bệnh nhà này uống nửa thang thôi.” Trong cuốn sổ ngươi mang theo, chữ nửa đã biến mất."),
        new("thamlang",0,"Lửa xanh","Dưới hơi thuốc, vệt bút sửa tan ra trước. Phía dưới lộ dấu chân chim và một vệt cát. Lục Yên gói cả tờ giấy gửi người đo bóng.","brew",2),
        new("dunes",1,"Đáy giếng khô","Cát dưới giếng khô còn in dấu chân chim. Trời đứng bóng. Chỉ còn nửa bầu nước, người phu xe bên giếng và gốc chà là đánh dấu đường về đều đang khát.","hunt",4),
        // 21–30
        new("dunes",2,"Người đo bóng","Bia nghiêng về phía Cồn Gió. Người đo bóng áp má xuống cát. “Đất bên dưới rỗng rồi. Nếu móng sụp, giếng bên kia cũng mất.”","cast",4),
        new("dunes",0,"Nền móng giữa cát","Viên đá cuối cùng vừa đặt xuống thì thừng gầu căng lên. Nước đã về. Từ Thủy Tạ có thư báo cầu bỗng rung suốt đêm.","elite",2),
        new("cascade",1,"Cầu nước","Cầu chịu được sức nặng của xe. Khi bánh cuối vừa qua, một sợi chỉ đỏ tuột khỏi trục, bơi ngược về đầu nguồn.","escort",1),
        new("cascade",2,"Nước nhớ đường về","Sợi chỉ có mùi thuốc ngọt. Người lái xe nhăn mặt. “Hồi con ta ốm, Mộc Tâm cũng dùng thứ chỉ này buộc miệng túi sâm.”","hunt",5),
        new("thamlang",1,"Vườn cây khâu rễ","Dưới gốc cây có một vết khâu. Mộc Tâm tự tay cắt chỉ. Cây rũ xuống ngay, còn con mương sau vườn bắt đầu chảy."),
        new("outskirts",2,"Tháo chốt guồng","Ông thợ lau sạch bùn trên chốt. Hai chữ Xích Phong hiện ra. “Rút được rồi. Nhưng thiếu cái này, cả xóm phải tát nước bằng tay.”","elite",2),
        new("seal",0,"Chuông miếu hoang","Ba tiếng gõ, bốn lần vọng. Dưới bệ thờ có người để lại mảnh áo choàng. Gai trên vải còn rịn nhựa đỏ.","cast",4),
        new("seal",2,"Áo choàng mắc gai","Đàn sói cứ đuổi theo vạt áo. Trên lối rẽ vào rừng có hai hàng chân, một hàng in sâu như đang cõng người.","hunt",5),
        new("seal",1,"Dây niêm thứ hai","Sáp trên hai đoạn dây khớp đúng vết sứt trên dấu niêm ở Khe Cạn. Người biết đúc con dấu ấy đang đợi chuyến xe quặng.","elite",2),
        new("grotto",1,"Thai lửa","Người thợ hong sáp, để ngọn lửa cuộn lại thành vòng. “Cái dấu này ta đúc để niêm van nước. Ai mang nó đi niêm hòm?”","escort",1),
        // 31–40
        new("grotto",0,"Đường nứt quanh lò","Dưới lớp đá có vân như mặt nước. Quặng bẻ ra mang vị đắng y hệt thang thuốc ở Đan Các.","hunt",6),
        new("thamlang",0,"Một vị còn thiếu","Bã một ấm xanh lam, một ấm trắng bạc. Lục Yên đổ riêng vào hai ống trúc. “Đem xuống thác. Nước ở đó sẽ chỉ cho ngươi vị còn thiếu.”","brew",2),
        new("cascade",0,"Khép vòng tiểu chu thiên","Hơi thở chạy trọn một vòng, trở về dưới rốn. Một luồng nước trong hồ cũng quay lại như thế, mang theo mảnh lưới rách.","cast",5),
        new("cascade",1,"Đan tâm","Khi hai dòng nhập một, hơi thở ngươi tụ lại thành một điểm. Tần Sương kéo lưới lên. Trong mắt lưới mắc một bọc sổ.","elite",3),
        new("thamlang",3,"Tờ khai của người chết","Tống Vi đặt ngón tay lên ngày ký. “Chính tay ta đã khâm liệm người này trước đó bảy ngày.” Nàng muốn xem tờ khai gốc ở Bến Lê."),
        new("outskirts",0,"Nét mực chân cầu","Nét mực in ngược trên gỗ ướt. Soi qua mặt sông mới đọc được tên chuyến xe cuối cùng chạy từ Đông Điền.","hunt",6),
        new("outskirts",1,"Chiếc xe quay về","Xe dừng trước một cây đèn tắt. Trong bầu đèn còn nguyên dầu. Cái bóng in trên đường thì vẫn cháy.","escort",1),
        new("grotto",2,"Đèn dọi bóng","Một chiếc bóng đứng lại trên vách khi cả đoàn rời đi. Từ phía Lò Cũ vọng ra tiếng gõ, yếu dần.","cast",5),
        new("grotto",1,"Người trong gương đá","Người trong mặt đá không nói được. Ông vẽ một chiếc giếng rồi lấy tay che nửa vầng trăng.","elite",3),
        new("dunes",1,"Giếng soi trăng","Trăng lên tròn, bản đồ dưới giếng mới hiện đủ. Đường cuối cùng đứt ở một chiếc lều giữa Khe Cát.","cast",6),
        // 41–50
        new("dunes",2,"Bảy chiếc vỏ rỗng","Bảy chiếc vỏ Sa Hạt rỗng nằm bên bảy đôi giày. Dấu chân trần mất hút trong cát. Cần để lại cho họ một con đường đủ sâu.","hunt",7),
        new("dunes",0,"Bánh xe dẫn lối","Có bảy người đi theo vệt bánh xe trở về. Đến lúc điểm danh, chẳng một ai đáp lại tên mình.","escort",1),
        new("thamlang",0,"Đan giữ hồn","Sau ngụm thuốc thứ ba, một người chợt bật khóc. Anh nhớ ra tên con gái mình. Trong rừng đỏ cũng có tiếng khóc giống hệt.","brew",3),
        new("seal",2,"Tiếng gọi tên mình","Con thú cuối cùng ngã xuống. Nó gọi tên ngươi bằng giọng người ở quê. Lần này ngươi đã biết vì sao không ai dám ngoảnh lại.","elite",3),
        new("seal",0,"Ba hồi chuông ngược","Tiếng chuông dội ngược qua cửa miếu. Giữa bao nhiêu giọng vay mượn, ngươi nhận ra tiếng của chính mình.","cast",6),
        new("seal",1,"Hình hài trong tĩnh lặng","Trong một thoáng im lặng, một hình hài nhỏ mở mắt giữa tâm thức. Ngoài đàn, người cuối cùng đã nhớ lại đường về.","hunt",8),
        new("cascade",2,"Lời hẹn với nguồn","Tần Sương hỏi từng người tên bến cũ. Bảy người kể về bốn bến sông mà nay chẳng ai còn tìm thấy."),
        new("cascade",1,"Bậc đá dưới mây","Mặt sau mỗi thẻ có một cái tên và một nét chèo. Tần Sương gói cả bốn bằng khăn tay. “Đưa đến Bến Lê. Người chèo đò chắc còn nhớ.”","elite",4),
        new("outskirts",0,"Bến đò vắng khách","Ông lái đò đọc đủ bốn tên rồi chỉ vào ruộng lúa. “Ngày bé ta vẫn chèo qua đây. Các bến đều nằm dưới chân chúng ta.”","escort",1),
        new("outskirts",2,"Đồng lúa khát","Nước tràn vào ruộng. Giữa đám mạ xanh có một khoảng trống hình con mắt. Nhìn từ bờ cao, nó giống hệt miệng lò cũ.","hunt",8),
        // 51–60
        new("grotto",1,"Mắt lò","Van khóa dòng đã lộ. Sức nước bẻ cong trục, trên cánh van lại có quặng mới đắp. Chưa thể kéo mạnh tay.","cast",7),
        new("grotto",0,"Quặng bọc van","Bốn lớp quặng rơi xuống. Nước phun qua khe, trong một lát rồi hóa trắng. Thợ lò hứng đầy chín bát đem về thành.","elite",4),
        new("thamlang",0,"Thuốc giải cho chín bến","Chỉ mẻ cuối không kết tinh. Lục Yên rót thuốc vào từng bình. “Để ta thử trước.” Nàng uống một ngụm rồi mới chịu đóng hòm.","brew",3),
        new("dunes",1,"Cát lắng trong bình","Cát lắng xuống, đứa trẻ uống thử nước giếng. Nó chê nhạt. Người phu xe vừa cười vừa lấy tay áo lau mắt.","hunt",9),
        new("dunes",2,"Hòm thuốc cuối cùng","Hòm thuốc đã đến tay người giữ giếng. Nhấc lớp rơm lót lên, ngươi thấy mảnh giấy gấp nhỏ mang nét chữ Tống Vi.","escort",1),
        new("seal",0,"Hồi âm từ chín bến","Dây chuông cuối rung muộn một nhịp. Từ Rừng Đỏ vọng về tiếng người gọi bà. Vẫn còn một người chưa qua.","elite",4),
        new("seal",2,"Giữa rừng không bóng","Bà cụ ngồi xuống dưới gốc phong, gỡ sợi dây đeo cổ. Chiếc then bà trao vừa khít dấu niêm mang từ Khe Cạn.","hunt",10),
        new("seal",1,"Trả mạch cho sông","Ngươi buông tay. Dòng sông tự rẽ thành chín ngả. Một cánh hoa lê trôi qua cửa van rồi mắc lại ở nhánh dẫn lên thác.","cast",8),
        new("cascade",2,"Một niệm hóa thần","Mỗi giọt nước vẫn nghe rõ giữa chín dòng đang đổ. Tần Sương buông dây cầu, giục ngươi về Lang Đài. “Có người chờ cùng uống một bát nước.”","elite",5),
        new("thamlang",3,"Bát nước của ngày về","Tống Vi đặt chiếc bát sứt năm xưa giữa hai người. Nước đã trong. “Sổ này về quê thì nhà nào cũng được đọc. Ở Lang Đài, người của cả chín bến có thể tới đối chiếu. Ngươi muốn gửi đâu?”")
    ];

    private StoryStep TrailStep(CharacterState c)
    {
        var chapter=Trail[c.StoryStep-5];
        var area=Content.Regions[chapter.Region];
        var post=area.Posts[chapter.Post];
        var task=chapter.Task switch {
            "hunt"=>"Hạ "+area.Beast, "elite"=>"Hạ tinh anh", "cast"=>"Thi triển công pháp hoặc bảo vật",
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
        string[] options = c.Level==60 ? ["Gửi về quê nhà","Lưu tại Lang Đài"]
            : Promises.TryGetValue(c.Level, out var promise) ? promise.Options : ["Ghi vào sổ"];
        var next = c.Level < 60 ? Trail[c.StoryStep-4] : null;
        return new(c.StoryStep,$"Q{id:0000}",chapter.Title,action,post,detail,options,
            8+c.Level/2,chapter.Region,chapter.Post,chapter.Task,count,chapter.Need,area.Name,post.Name,
            Lead(c), count < chapter.Need ? ClueAt(c,post) : null, c.TrailFinding,
            next is null ? "" : Content.Regions[next.Region].Posts[next.Post].Name+" · "+next.Title);
    }

    private static void Credit(CharacterState c,string task)
    {
        if(c.StoryStep<5 || c.StoryStep>=60 || c.QuestState!="COMPLETED")return;
        var row=Trail[c.StoryStep-5];
        if(c.Journey.Region==row.Region && row.Task==task && c.TrailCount<row.Need)c.TrailCount++;
    }
}
