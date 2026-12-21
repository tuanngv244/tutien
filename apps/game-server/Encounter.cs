namespace CuuKhe;

// All countdowns use 50 ms simulation ticks. Persist the remaining ticks so a
// disconnected character never accumulates damage or skips a cooldown offline.
public sealed record Encounter
{
    public long CastNumber {get;set;}
    public string Form {get;set;}="";
    public int Bind {get;set;}
    public int Slow {get;set;}
    public int Haste {get;set;}
    public int Weak {get;set;}
    public int Mark {get;set;}
    public int Wounded {get;set;}
    public int Barrier {get;set;}
    public int ShieldTime {get;set;}
    public Point? CastFrom {get;set;}
    public Point? AimAt {get;set;}
    public Point[] Impacts {get;set;}=[];
    public void Shield(int amount)
    {
        Barrier=Math.Max(amount,Barrier);
        ShieldTime=80;
    }
    public int FormCooldown {get;set;}
    public string State { get; set; } = "WAITING";
    public int EnemyHp { get; set; } = 100;
    public int NextHit { get; set; } = 56;
    public int Recovery { get; set; }
    public int TalentCooldown { get; set; }
    public int ReadTracks { get; set; }
    public int Deflect { get; set; }
    public int DodgeCooldown { get; set; }
    public string Response { get; set; } = "";
    public string Impact { get; set; } = "";
    public bool MetCourier { get; set; }

    public string Act(CharacterState hero, string action, string lens, Attributes stats, bool casting=false, int skillDamage=0)
    {
        if (action == "engage" && State == "WAITING" &&
            hero.QuestState is "READY_TO_COMPLETE" or "COMPLETED")
        {
            State = "ACTIVE";
            return "Nham Thử đang cắn bao lương. Hãy giữ lấy bao lương.";
        }
        if (action == "courier" && (State is "WON" or "ASSISTED") && !MetCourier)
        {
            MetCourier = true;
            if (State == "WON" && hero.Knowledge.Any(k => k.Id == "K_VUSALT_OBSERVED"))
            {
                hero.Observe(new("K_RAT_DUST", "OBSERVED", "Bụi trên lông Nham Thử",
                    "Bụi bạc trên lông trông giống lớp cặn ở cây thuốc. Chưa rõ hai thứ có cùng nguồn.",
                    "Đầu cầu · đối chiếu mẫu lông với Diệp Ninh", DateTimeOffset.UtcNow));
                return "Diệp Ninh cẩn thận bọc mẫu lông vào giấy.";
            }
            return "Diệp Ninh đã đưa xe vào lề đường.";
        }
        if (action is not ("strike" or "guard" or "dodge" or "talent"))
            throw new GameException("ENCOUNTER_STATE", "Không thể làm việc này lúc này.", 409);
        if ((!casting && Form=="" && Recovery > 0) || (action=="talent" && TalentCooldown>0) || (action == "dodge" && DodgeCooldown > 0))
            throw new GameException("RECOVERY", "Chưa lấy lại thăng bằng.", 409);
        Form="";Impacts=[];CastFrom=AimAt=null;
        Response = action;
        Recovery = action switch { "guard" => 22, "dodge" => 14, _ => 15 };
        if (action == "dodge") DodgeCooldown = stats.Delay(44);
        if (action == "talent")
        {
            Recovery = 12;
            TalentCooldown = stats.Delay(120);
            switch (lens)
            {
                case "herbs":
                    Slow=0;
                    Haste=60;
                    break;
                case "logistics": if (State == "ACTIVE") NextHit += 28; break;
                case "courtyard": Deflect = 36; break;
                case "tracks": ReadTracks = 60; break;
            }
        }
        if (action != "strike" || State != "ACTIVE") return "";
        EnemyHp = Math.Max(0, EnemyHp - (casting ? skillDamage : stats.Attack) - (ReadTracks>0?20:0));
        ReadTracks = 0;
        if (EnemyHp != 0) return "";
        State = "WON";
        hero.Inventory["sample_rock_rat"] = 1;
        return "Nhặt được một nhúm lông vương bụi bạc.";
    }

    // A true result means an impact changed persistent gameplay state.
    public bool Tick(CharacterState hero, Attributes stats)
    {
        if(Bind>0)Bind--;
        if(Slow>0)Slow--;
        if(Haste>0)Haste--;
        if(Weak>0)Weak--;
        if(Mark>0)Mark--;
        if(Wounded>0)Wounded--;
        if(ShieldTime>0 && --ShieldTime==0)Barrier=0;
        if(FormCooldown>0)FormCooldown--;
        if (Recovery > 0 && --Recovery == 0) { Response = "";Form="";Impacts=[];CastFrom=AimAt=null; }
        if (DodgeCooldown > 0) DodgeCooldown--;
        if (TalentCooldown > 0) TalentCooldown--;
        if (ReadTracks > 0) ReadTracks--;
        if (Deflect > 0) Deflect--;
        if (State != "ACTIVE" || --NextHit > 0) return false;
        NextHit = 48;
        Impact = Deflect>0 ? "deflected" : Response switch { "dodge" => "missed", "guard" => "blocked", _ => "hit" };
        Deflect=0;
        hero.Hp = Math.Max(1, hero.Hp - stats.Mitigate(Impact switch { "missed" or "deflected" => 0, "blocked" => 4, _ => 21 }));
        if (hero.Hp < 20) State = "ASSISTED";
        hero.Version++;
        return true;
    }
}
