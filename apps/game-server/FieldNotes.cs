namespace CuuKhe;

// A personal clue is part of the current stage. The solution stays on the server.
public record FieldClue(Point Point, int Frame, string Name, string Prompt, string[] Pieces, int Take, bool Ordered);
public sealed partial class GameStore
{
    private record Riddle(int Frame, string Name, string Prompt, string[] Pieces, string Answer, string Finding, bool Ordered=false);
    private record Promise(string[] Options, string[] Leads, int ReturnLevel, string[] Replies);

    // Keyed by the level where the player makes a promise, not by a new quest ID.
    private static readonly Dictionary<int,Promise> Promises = new()
    {
        [8] = new(["Cứu luống mạ","Giữ nước cho đò"],
            ["Bà Lê đặt vào tay ngươi một nắm mạ héo. “Cứu được luống này, cả xóm còn giống vụ sau.”",
             "Ông lái đò cắm sào đánh dấu mực nước. “Đợi ta đưa lũ trẻ qua rồi hãy tháo guồng.”"],36,
            ["Bà Lê phơi thóc trên ván cầu. “Nhớ bó mạ hôm ấy chứ? Giống của cả xóm đây.”",
             "Bọn trẻ năm ấy đã biết chèo đò. Chúng giữ thuyền cho ngươi cúi đọc hàng chữ dưới cầu."]),
        [10] = new(["Đưa sáo cho người mẹ","Giữ sáo gọi con"],
            ["Người mẹ thử thổi. Một nốt lạc khỏi điệu ru, từ vách thác có tiếng đáp lại.",
             "Ngươi thổi khúc gọi đò. Ở thượng nguồn, ai đó gõ đúng ba nhịp vào ống trúc."],47,
            ["Người mẹ nhận ra con giữa đoàn người ướt sũng. Cậu vừa đi vừa huýt nốt nhạc bà từng thổi sai.",
             "Cậu bé nhận lại cây sáo, cười khàn. “Em gõ đến toạc tay. May mà vẫn nghe thấy tiếng sáo.”"]),
        [15] = new(["Thắp đèn ngoài cửa","Đưa đèn xuống lò"],
            ["Đốm sáng ngoài cửa soi rõ vệt than. Có người bò ngược về phía lò.",
             "Ngọn đèn theo thợ học việc xuống lò. Bỗng nó nghiêng hẳn về phía một khe gió."],38,
            ["Người thợ già vẫn thay bấc ngoài cửa mỗi tối. Nhờ ngọn đèn ấy, ông đã tìm được lối ra.",
             "Cậu học việc mang đèn trở về. Một vết tay đen còn nguyên trên vai áo cậu."]),
        [20] = new(["Chia nước cho phu xe","Tưới gốc chà là"],
            ["Người phu xe uống một ngụm rồi đổ chỗ còn lại lên bia. Một đường khắc hiện ra.",
             "Nước thấm qua rễ cọ rồi trồi lên bên kia khe cát. Dưới lớp bùn có một góc bia."],42,
            ["Người phu xe nhận ra ngươi. Anh nhường chỗ trên xe cho người kiệt sức nhất rồi đi bộ.",
             "Từ xa, tán chà là xanh đánh dấu lối về. Đoàn xe men theo bóng lá mà thoát cồn cát."]),
        [26] = new(["Mang chốt gỗ tới miếu","Gửi chốt cho thợ guồng"],
            ["Chốt gỗ vừa khít lỗ then cửa miếu. Sợi dây bên trong giật mạnh ba lần.",
             "Người thợ gửi lại bản dập. Trên vân gỗ có ba dấu khía giống hệt vết ở chân chuông."],45,
            ["Vân gỗ trên chốt đã mòn đi. Mỗi lần có người thoát về, người coi miếu lại khắc một vạch.",
             "Chiếc guồng đã quay lại. Tiếng gõ đều trên trục gỗ giúp ngươi phân biệt tiếng chuông thật."])
    };

    private static readonly Dictionary<int,Riddle> Riddles = new()
    {
        [8] = new(2,"Mái rạ ven bến","Nanh Nâu chỉ cắn phần ngập nước. Dấu nào nằm dưới vạch bùn và còn mới?",
            ["Lá khô rách","Rễ ướt rớm nhựa","Thân có sẹo cũ"],"1","Kẽ răng in trên rễ lau giữ một hạt trắng. Nhúng xuống nước, hạt ấy vẫn không tan."),
        [9] = new(1,"Trục guồng","Ông thợ dặn mở lối thoát trước khi nhả trục. Đợi bánh quay rồi mới dẫn nước vào ruộng.",
            ["Nhả trục","Mở cửa xả","Dẫn vào ruộng"],"102","Guồng quay thêm nửa vòng sau khi khóa nước. Một tiếng sáo mỏng vọng từ trong trục.",true),
        [11] = new(3,"Ống trúc bên thác","Một tiếng gõ lẻ đi trước, kế đó hai tiếng liền. Sau khoảng lặng mới có hồi dài. Đáp lại theo đúng điệu.",
            ["Hồi dài","Hai tiếng","Một tiếng"],"210","Tiếng gõ dẫn đến hốc đá. Một góc giấy dầu mắc trong miệng ống trúc.",true),
        [16] = new(4,"Tời kéo tro","Nối hai đầu dây cùng bện ba tao. Sợi từng qua lửa đã hóa giòn, đừng dùng.",
            ["Ba tao đen giòn","Ba tao buộc tời","Hai tao bện đôi","Ba tao dưới tro"],"13","Gàu kéo lên đầy nước lạnh. Dọc thành gàu có vết cào của một chiếc chìa khóa."),
        [21] = new(5,"Bia đo bóng","Bóng bia đổ về tây. Người khắc đá giấu dấu chân chim ở mặt đối diện với bóng. Chọn mặt bia.",
            ["Tây","Bắc","Đông"],"2","Dấu chân chim nằm ngay mối ghép. Có thứ gì đó đang đào dưới móng bia."),
        [24] = new(1,"Vũng nước đỏ","Hai đầu chỉ từ cùng một cuộn đều nhuộm son, se về bên trái. Nối hai đầu ấy để gỡ tổ.",
            ["Son se trái","Chàm se trái","Son xoắn phải","Son bện trái"],"03","Nút thắt tuột ra. Hai đầu chỉ còn dính nhựa thơm của một loại cây thuốc."),
        [27] = new(2,"Lư đồng trước miếu","Gõ từ vật nhẹ nhất tới nặng nhất. Chuông nặng hơn lư, lư nặng hơn chiếc khánh.",
            ["Lư đồng","Chuông lớn","Khánh nhỏ"],"201","Dư âm thứ tư vọng từ bệ thờ. Một mảnh áo choàng đỏ trượt ra khỏi khe đá.",true),
        [31] = new(2,"Xe quặng nứt","Mạch nước ngầm làm đá lạnh và ẩm, kể cả bên lò. Tìm mẫu có cả hai dấu.",
            ["Đá lạnh khô","Đá lạnh đọng sương","Đá nóng ướt"],"1","Đập đôi hòn đá, ngươi thấy một lớp muối xanh kẹp giữa hai vân quặng."),
        [33] = new(1,"Hồ dưới thác","Theo giọt nước từ cao xuống thấp. Qua mép đá, nó vỡ trên thềm rêu rồi tan trong hồ.",
            ["Lòng hồ","Thềm rêu","Mép đá"],"210","Khí trở lại đan điền. Có hai dòng nước đi vào hồ, nhưng chỉ một dòng mang cặn.",true),
        [38] = new(0,"Đèn thạch anh","Ngươi bước sang phải. Bóng người thật cũng dịch theo. Bóng nào bị giữ trong đá?",
            ["Bóng sát gót","Bóng theo vai","Bóng đứng yên"],"2","Cái bóng đứng im gõ lên đá. Ba tiếng ngắn, một tiếng dài. Người trong lò còn sống."),
        [40] = new(2,"Chum soi trăng","Ghép hai mảnh có đường nước nối nhau. Đường bắt đầu ở giếng, qua đèo và kết thúc tại trại.",
            ["Đèo → Trại","Giếng → Đèo","Đèo → Lò","Trại → Giếng"],"10","Ánh trăng chạy dọc đường ghép, dừng ở một vệt cát bị xới tung.",true),
        [41] = new(3,"Lều cát bỏ trống","Gió vừa thổi cát từ tây sang đông. Tìm dấu mới nhất sau cơn gió.",
            ["Vết đầy cát","Vết rõ mép giày","Vết mờ nửa gót"],"1","Bảy đôi giày đã bỏ lại trong lều. Những người kiệt sức chỉ còn cách bám vào vệt xe."),
        [45] = new(5,"Bệ đá vọng âm","Đánh ngược hồi chuông vừa nghe. Tiếng trầm cất trước, rồi tiếng thanh, sau cùng tiếng đục.",
            ["Thanh","Trầm","Đục"],"201","Tiếng gọi tên ngươi tắt hẳn. Trong miếu chỉ còn một nhịp thở rất khẽ.",true),
        [51] = new(4,"Tời bên mắt lò","Hai xích kéo van cùng mang dấu vòng tròn. Xích gỉ đã sắp đứt. Chọn hai xích chịu lực.",
            ["Vòng sắt mới","Vuông sắt mới","Vòng đồng liền","Vòng sắt gỉ"],"02","Van nhích lên một tấc rồi kẹt. Trên trục lộ ra bốn lớp quặng mới đắp."),
        [57] = new(0,"Cây phong buộc vải","Người đi cuối buộc vải thấp ngang đầu gối, thắt nút đôi. Sợi nào dẫn đến đoàn người?",
            ["Cành cao, nút đôi","Cành thấp, nút đơn","Cành thấp, nút đôi"],"2","Sau thân phong, người đi cuối đang cõng một bà cụ. Bà vẫn giữ chiếc then mở van."),
        [58] = new(5,"Then đàn phong ấn","Cài then để giữ sức nước, mở van rồi buông tay. Chỉ lúc ấy sông mới tự chọn dòng.",
            ["Buông tay","Cài then","Mở van"],"120","Nước dội qua chín nhánh. Một nhánh vẫn run bần bật như có vật chắn đường.",true)
    };
}

public sealed partial class GameStore
{
    private static string RequestAt(int level) => level switch
    {
        6 => "Mộc Tâm rửa tay đến lần thứ ba. “Muối ngoài vỏ thì còn rửa được. Ngươi bổ thử củ sâm này xem.”",
        7 => "Lục Yên đặt hai mảnh sâm cạnh lò. “Hái một thang bên Dược Viên rồi mang qua đây. Nhớ giữ bã cho ta.”",
        8 => "Bà Lê gửi đến Đan Các một nắm lau. “Thú bỏ cả quả lê chín để gặm rễ. Bã thuốc cũng trắng thế này ư?”",
        9 => "Dưới chân guồng, đám cá con bơi ngược lên ruộng. Người thợ quẳng cho ngươi chiếc chìa mở cửa xả.",
        10 => "Tần Sương ngồi cạnh một người mẹ ở Thủy Tạ. Bà nhận ra cây sáo trúc vớt bên guồng. Con bà đã theo đoàn xe đi ba tháng.",
        11 => "Tần Sương giơ ngón tay ra hiệu im lặng. Trong tiếng thác có người gõ ống trúc.",
        12 => "Một góc giấy dầu trôi xuống Chân Thác. Bích Thiềm đã xé phần còn lại làm tổ. Biết đâu trên giấy có tên đứa trẻ.",
        13 => "Dấu son trên thư thuộc về một đoàn tiêu đã giải tán. Người đánh xe cũ chịu kể chuyện nếu ngươi đi cùng ông một chuyến.",
        14 => "Dưới tấm ván đáy xe có nửa tờ biên nhận. Tống An ở Lang Đài vẫn giữ nửa kia, nhưng ông cứ tránh nhắc tên người trả tiền.",
        15 => "Người trả tiền là thợ lò. Ở Cửa Động, con gái ông ôm bó đèn mất bấc. “Cha bảo còn đèn thì còn đường về.”",
        16 => "Tro chưa nguội, bên dưới lại có tiếng nước róc rách. Thử kéo chiếc gàu bị vùi lên.",
        17 => "Có tiếng kim loại lách cách mỗi khi con thú dưới Gác Đèn trở mình. Con gái người thợ nhận ra dây đeo chìa của cha.",
        18 => "A Nhu nhìn chiếc chìa rồi lặng lẽ đóng quầy sớm. “Giúp ta mở cái tủ mà sư phụ dặn phải đốt đi.”",
        19 => "Hai trang sổ bệnh có cùng nét bút, riêng liều thuốc lại khác. Lục Yên muốn hơ cả hai trên hơi thuốc mới sắc.",
        20 => "Cuối phương thuốc có dấu chân chim. Người phu xe ở Giếng Cạn từng thấy nó dưới cát. Bầu nước của anh đã rỗng.",
        21 => "Bia đá bên khe nghiêng hẳn sang một bên. Có người đã cố xoay mặt bia đi.",
        22 => "Cát rút ào qua kẽ chân bia. Mấy con tinh anh đang khoét đường vào giếng. Giữ chân chúng cho đội thợ chèn đá.",
        23 => "Nước giếng vừa dâng, bên Thủy Tạ đã có tiếng đá rung. Tần Sương muốn thử cho một chuyến xe nặng qua cầu.",
        24 => "Sợi chỉ đỏ quấn trục bánh xe vẫn còn ướt. Người đánh xe chỉ lên nguồn. “Ta vừa thấy cả một đám đỏ trôi ngược thác.”",
        25 => "Mộc Tâm nhận ra mùi nhựa cây trên chỉ. Bà dẫn ngươi vào luống cây lớn nhanh nhất vườn rồi đưa cho ngươi một chiếc thuổng.",
        26 => "Sợi chỉ luồn dưới rễ chạy về phía guồng nước. Ông thợ đã thử rút chốt hai lần, lần nào bầy thú cũng xông tới.",
        27 => "Trên cánh cửa miếu có ba vết lõm. Chúng rung lên khi ngươi bước ngang qua.",
        28 => "Một vạt áo từ dưới bệ thờ còn mắc gai đỏ. Có người đã vứt áo cho đàn sói đuổi theo để rẽ vào rừng.",
        29 => "Hai đầu dây niêm trên áo đã bị cắn đứt. Mỗi bên đàn có một con thú tha đi một đoạn. Tìm lại xem dấu sáp còn nguyên không.",
        30 => "Sáp chỉ chảy bên lửa quặng. Thợ lò nhận ra con dấu cũ của mình, xin đi nhờ một chuyến tiêu để tận mắt nhìn lại lò.",
        31 => "Khi xe ngừng bánh, lửa cuộn thành vòng quanh một vết nứt. Người thợ ghé tai vào vách lò. “Sao lại có tiếng sóng ở đây?”",
        32 => "Lục Yên dùng quặng lò kê hai ấm thuốc. Cùng nước, cùng lửa, chỉ khác một vị. Hãy xem màu bã có đổi không.",
        33 => "Tần Sương đổ hai thứ bã xuống hồ. Một vệt chìm ngay, vệt kia trôi một vòng rồi trở lại chân nàng.",
        34 => "Hai luồng nước va nhau dưới Thủy Tạ. Đàn tinh anh chặn đúng chỗ hợp dòng. Giúp Tần Sương dỡ lưới chắn.",
        35 => "Lưới vớt được một bọc sổ thuế. Tống Vi nhận ra cái tên nàng từng chép bên thi thể năm ấy. Dấu son trên sổ vẫn còn ướt.",
        36 => "Người lái đò nhớ có kẻ hong giấy dưới chân cầu. Ông cần ngươi giữ yên bãi lau để lật ván lên.",
        37 => "Mực thấm qua ván thành tên một chuyến tiêu. Đi hết đường xe chạy, có lẽ người ký tên vẫn đang đợi hàng.",
        38 => "Cây đèn bên đường tiêu giống hệt đèn trong động. Thử đưa nó tới trước mặt đá.",
        39 => "Có bàn tay đập từ bên kia mặt đá. Đàn thú cứ nghe tiếng gõ lại lao vào vách. Đừng để chúng làm vỡ gương.",
        40 => "Người trong gương vẽ một vòng tròn rồi chỉ lên trăng. Ở Giếng Cạn đêm nay, mặt nước cũng có một vệt nứt.",
        41 => "Bản đồ dưới giếng dẫn tới một lều vải. Bảy bát cơm đã nguội. Chưa ai động đũa.",
        42 => "Cát lấp dấu người chỉ trong một tuần hương. Cần một vệt bánh đủ sâu cho những người lạc đường lần theo.",
        43 => "Đoàn người về đến thành, ai cũng nhớ đường mà quên tên mình. Lục Yên đặt ba ấm lên bếp. “Đừng để tắt lửa.”",
        44 => "Uống thuốc xong, cả bảy người cùng gọi một cái tên trong rừng. Một giọng y hệt đáp lại từ trên cây.",
        45 => "Tiếng gọi đã lẫn vào tiếng chuông. Người coi miếu bịt tai, chỉ vào ba vết lõm cũ.",
        46 => "Mỗi lần tâm trí ngươi xao động, đàn sói lại tru theo. Giữ khoảng lặng cho người cuối cùng bước ra khỏi đàn.",
        47 => "Đoàn người vừa đến Đầu Nguồn đã dừng lại. Ai cũng nghe tiếng mái chèo ở quê mình.",
        48 => "Trên bậc đá có bốn vết dây bị giật đứt. Tinh anh dưới thác đang đeo những tấm thẻ gỗ vốn buộc ở đây.",
        49 => "Bốn cái tên trên thẻ không còn trên bản đồ. Người lái đò hẹn gặp chuyến xe đầu tiên qua Bến Lê.",
        50 => "Người lái đò gọi tên từng bến. Tới tên thứ tư, con mương khô bên guồng bỗng sủi bọt. Bầy thú đang cào tung bờ đất.",
        51 => "Mầm lúa trên thửa ruộng mọc thành một vòng như mắt lò. Người thợ già vội nhắn ngươi kiểm tra đôi xích trên tời.",
        52 => "Tời kẹt cứng. Mỗi lần thợ gõ bật một lớp quặng, đám tinh anh lại tha đá tới bồi kín. Giữ chúng cách xa cánh van.",
        53 => "Chín bến gửi tới chín bát nước. Lục Yên xếp thành ba hàng. “Mỗi hàng thử một mẻ. Đừng bỏ sót bát nào.”",
        54 => "Mẻ thuốc cuối chỉ còn lắng cát. Người đo bóng xin thử ngay ở giếng nhưng đàn Sa Hạt đã chiếm kín thành giếng.",
        55 => "Đứa trẻ đầu tiên uống xong xin thêm một bát. Đến lúc đưa hòm thuốc cuối cùng vượt qua khe cát.",
        56 => "Tống Vi viết vội trên nắp hòm. “Chín bến, chín dây chuông. Nếu nghe thiếu một tiếng, đừng mở van.”",
        57 => "Chuông cuối đã rung mà đoàn người vẫn thiếu một bà cụ. Cháu bà để lại vải buộc trên những cành phong thấp.",
        58 => "Bà cụ chìa ra chiếc then đã giữ trong tay suốt dọc đường. “Hồi ấy ta sợ nước tràn nên khóa lại. Đến lượt ngươi mở rồi.”",
        59 => "Chín dòng đã thông, riêng một nhánh còn đập như mạch người bệnh. Tần Sương đứng ở đầu nguồn, hai tay giữ dây cầu sắp đứt.",
        60 => "Tống Vi trải cuốn sổ đã phồng vì ngấm nước. Giữa những trang giấy là một lá mạ, một sợi chỉ son và chín cái tên viết bằng chín nét bút.",
        _ => throw new ArgumentOutOfRangeException(nameof(level))
    };

    private static string Lead(CharacterState c)
    {
        if (Promises.TryGetValue(c.Level - 1, out var last) && c.TrailChoices.TryGetValue(c.Level - 1, out var reply))
            return last.Leads[reply];
        foreach (var (level, promise) in Promises)
            if (promise.ReturnLevel == c.Level && c.TrailChoices.TryGetValue(level, out var previous))
                return promise.Replies[previous] + " " + RequestAt(c.Level);
        return RequestAt(c.Level);
    }

    // Carry the actual promise into the next puzzle as well as the route.
    private static readonly Dictionary<int,Riddle> OtherRiddles = new()
    {
        [9] = new(1,"Trục guồng","Chờ đò cập bờ rồi hẵng nhả trục. Khi bánh guồng dừng hẳn, gài chốt để giữ nước bên bến.",
            ["Gài chốt","Đón đò","Nhả trục"],"120","Lũ trẻ lên bờ an toàn. Đứa đi cuối chỉ vào một vật mắc trong trục guồng.",true),
        [11] = new(3,"Ống trúc bên thác","Đáp lại ba tiếng gõ bằng điệu gọi đò. Nốt cao đi sau nốt trầm. Tiếng rung khép lại câu sáo.",
            ["Nốt trầm","Rung sáo","Nốt cao"],"021","Ống trúc thôi rung. Có người vừa thả một túi giấy dầu xuống dòng nước.",true),
        [16] = new(4,"Tời kéo tro","Ngọn đèn nghiêng về phía khe gió. Tìm hai đầu dây từng tẩm dầu ở đó, chúng đều mềm và thơm.",
            ["Mềm mùi thông","Cứng mùi dầu","Mềm mùi khét","Mềm mùi quế"],"03","Dây thấm dầu kéo được thùng tro lên. Đáy thùng thủng một lỗ vừa lọt ống đồng."),
        [21] = new(5,"Bia đo bóng","Rễ chà là chỉ về nam. Dấu chân chim khắc ở mặt bia quay cùng hướng với rễ. Chọn mặt bia.",
            ["Nam","Tây","Bắc"],"0","Rễ cây đã đội chân bia lên. Gió từ Cồn Gió đang lùa qua khe hở."),
        [27] = new(2,"Lư đồng trước miếu","Bản dập có ba khía, sâu nhất trước, nông nhất sau. Gõ theo thứ tự từ tiếng trầm nhất tới thanh nhất.",
            ["Khánh thanh","Chuông trầm","Lư vừa"],"120","Tiếng vọng chạm vào ván sàn. Trên mép ván có một chiếc gai dính máu.",true)
    };

    private static Riddle? RiddleAt(CharacterState c) =>
        c.TrailChoices.GetValueOrDefault(c.Level - 1) == 1 && OtherRiddles.TryGetValue(c.Level, out var other)
            ? other : Riddles.GetValueOrDefault(c.Level);

    private static FieldClue? ClueAt(CharacterState c, Post post)
    {
        if (RiddleAt(c) is not { } r) return null;
        // The two approaches sit on clear ground outside the station interaction radius.
        var other = c.TrailChoices.GetValueOrDefault(c.Level - 1) == 1;
        var point = other || c.Level is 8 or 24 or 38 or 41 ? new Point(post.X - 220, post.Y + 90)
            : new Point(post.X + 240, post.Y + 70);
        return new(point, r.Frame, r.Name, r.Prompt, r.Pieces, r.Answer.Length, r.Ordered);
    }

    private string Decipher(CharacterState c, string target)
    {
        var step = NextStory(c);
        var parts = target.Split(':');
        if (step?.Clue is not { } clue || parts.Length != 2 || parts[0] != step.Index.ToString())
            throw new GameException("QUEST_STATE","Dấu này không còn thuộc chặng đang theo.",409);
        if (c.Journey.Region != step.Region || c.Journey.Room != 0)
            throw new GameException("WRONG_REGION","Cần đến đúng nơi giữ vật chứng.");
        RequireDistance(c, clue.Point);
        var r = RiddleAt(c)!;
        if (parts[1] != r.Answer && (r.Ordered || parts[1] != new string(r.Answer.Reverse().ToArray())))
            throw new GameException("CLUE_MISS","Chưa khớp. Đọc lại dấu vết rồi thử cách khác.");
        c.TrailCount = step.Need;
        c.TrailFinding = r.Finding;
        return r.Finding;
    }
}
