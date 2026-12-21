namespace CuuKhe;

public record TrialGoal(string Label,int Have,int Need);
public record Trial(string Key,string Name,string Text,TrialGoal[] Goals,bool Ready);

public sealed partial class GameStore
{
    // Cumulative, server-confirmed milestones. Crossing realms never spends
    // story credit, an elite kill or a boss reward a second time.
    private static readonly (string Title,string Text,int Step,int Hunts,int Elites)[] Trials=[
        ("Nhận mạch","Bã thuốc để lại một đường trắng trong lò. Theo nó để phân biệt vị muối và vị linh khí.",7,0,0),
        ("Tĩnh tức","Nghe tiếng guồng giữa bầy thú. Giữ hơi đều khi lùi khỏi dòng nước xiết.",9,2,0),
        ("Dẫn khí","Đưa nhịp thở ở Thủy Tạ về đan điền. Khí theo hơi thở rời thác mà không tan.",10,5,0),
        ("Hành khí","Nối ba khoảng ngừng trong tiếng thác, dẫn khí đi trọn một vòng.",13,8,0),
        ("Tẩy mạch","Quặng dưới Lò Cũ làm mạch nghẽn. Dùng lửa chậm đẩy cặn ra khỏi kinh lạc.",17,12,2),
        ("Đặt đạo cơ","Lấy thế chân bia giữa cát làm thế đứng. Nền vững mới chịu được sức nước hồi lưu.",22,20,4),
        ("Gom sương","Chắt sương trên dây chỉ đỏ. Mỗi giọt lưu lại một phần hơi nước đầu nguồn.",25,28,5),
        ("Nhóm lửa","Theo tiếng chuông miếu tìm tâm hỏa. Giữ lửa nhỏ cho đến khi sáp niêm tự chảy.",29,35,8),
        ("Kết đan","Lấy dòng thác làm vòng ngoài, lấy tĩnh làm tâm. Cần trải qua trận chiến với một đại yêu.",34,45,12),
        ("Dưỡng thần","Mặt nước phản chiếu người đã mất. Giữ lấy tên mình trước khi bước qua cầu.",37,55,14),
        ("Chiếu ảnh","Tìm chiếc bóng đứng yên trong gác đèn. Đó là nơi thần thức trú khi rời thể xác.",41,66,18),
        ("Phá kén","Đưa những tiếng gọi giả về im lặng. Chờ hình hài trong tâm thức tự mở mắt.",46,80,22),
        ("Phân niệm","Theo từng mảnh thẻ về bến cũ, giữ được nhiều ngả nước trong cùng một niệm.",50,95,28),
        ("Hợp lưu","Hợp khí của giếng khô và lò nóng. Mạch nước chỉ thông khi hai dòng cân bằng.",55,110,34),
        ("Hóa thần","Nghe rõ từng dòng trong chín dòng. Hoàn thành lời hẹn trả nước rồi mới buông niệm cuối.",60,130,42)
    ];

    private Trial? NextTrial(CharacterState c)
    {
        var p=c.Practice;
        if(p.Realm>=Content.Gallery.Gates.Length)return null;
        var row=Trials[3*p.Realm+p.Layer];
        var gate=Content.Gallery.Gates[p.Realm];
        var goals=new List<TrialGoal>{new("Giao xong nhiệm vụ cấp "+row.Step,c.StoryStep,row.Step)};
        if(row.Hunts>0)goals.Add(new("Hạ yêu thú, gồm tinh anh",p.Hunts,row.Hunts));
        if(row.Elites>0)goals.Add(new("Trong đó có tinh anh",p.Elites,row.Elites));
        if(p.Layer==2){
            goals.Add(new("Nhiệm vụ và lệnh trạm",p.Jobs,gate.Jobs));
            if(gate.Bosses>0)goals.Add(new("Kết liễu đại yêu",p.Bosses,gate.Bosses));
        }
        return new($"{p.Realm}:{p.Layer}",row.Title,row.Text,[..goals],goals.All(g=>g.Have>=g.Need));
    }
}
