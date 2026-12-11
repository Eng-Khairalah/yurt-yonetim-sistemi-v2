USE YurtYonetimSistemi;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;

    IF NOT EXISTS (SELECT 1 FROM yys.Universities WHERE Name = N'Ankara Üniversitesi')
        INSERT yys.Universities (Name, City) VALUES (N'Ankara Üniversitesi', N'Ankara');
    IF NOT EXISTS (SELECT 1 FROM yys.Universities WHERE Name = N'Hacettepe Üniversitesi')
        INSERT yys.Universities (Name, City) VALUES (N'Hacettepe Üniversitesi', N'Ankara');

    INSERT yys.Departments (UniversityId, Name)
    SELECT u.UniversityId, x.Name
    FROM yys.Universities u
    CROSS JOIN (VALUES (N'Bilgisayar Mühendisliği'), (N'İşletme'), (N'Psikoloji'), (N'Hukuk')) x(Name)
    WHERE u.Name IN (N'Ankara Üniversitesi', N'Hacettepe Üniversitesi')
      AND NOT EXISTS (SELECT 1 FROM yys.Departments d WHERE d.UniversityId = u.UniversityId AND d.Name = x.Name);

    IF NOT EXISTS (SELECT 1 FROM yys.Dormitories WHERE Name = N'Ankara Merkez Yurdu')
        INSERT yys.Dormitories (Name, Address, City) VALUES (N'Ankara Merkez Yurdu', N'Örnek Mahallesi 12. Sokak No: 4', N'Ankara');
    IF NOT EXISTS (SELECT 1 FROM yys.Dormitories WHERE Name = N'Kampüs Yaşam Yurdu')
        INSERT yys.Dormitories (Name, Address, City) VALUES (N'Kampüs Yaşam Yurdu', N'Üniversite Bulvarı No: 18', N'Ankara');

    INSERT yys.Buildings (DormitoryId, Name)
    SELECT d.DormitoryId, x.Name
    FROM yys.Dormitories d
    CROSS JOIN (VALUES (N'A Blok'), (N'B Blok')) x(Name)
    WHERE d.Name IN (N'Ankara Merkez Yurdu', N'Kampüs Yaşam Yurdu')
      AND NOT EXISTS (SELECT 1 FROM yys.Buildings b WHERE b.DormitoryId = d.DormitoryId AND b.Name = x.Name);

    INSERT yys.Floors (BuildingId, FloorNumber, Name)
    SELECT b.BuildingId, x.FloorNumber, CONCAT(x.FloorNumber, N'. Kat')
    FROM yys.Buildings b
    CROSS JOIN (VALUES (0), (1)) x(FloorNumber)
    WHERE NOT EXISTS (SELECT 1 FROM yys.Floors f WHERE f.BuildingId = b.BuildingId AND f.FloorNumber = x.FloorNumber);

    IF NOT EXISTS (SELECT 1 FROM yys.RoomTypes WHERE Name = N'Dört Kişilik')
        INSERT yys.RoomTypes (Name, Description) VALUES (N'Dört Kişilik', N'Dört yataklı standart oda');
    IF NOT EXISTS (SELECT 1 FROM yys.RoomTypes WHERE Name = N'İki Kişilik')
        INSERT yys.RoomTypes (Name, Description) VALUES (N'İki Kişilik', N'İki yataklı oda');

    INSERT yys.Rooms (FloorId, RoomTypeId, RoomNumber)
    SELECT f.FloorId, rt.RoomTypeId, CONCAT(f.FloorNumber, RIGHT(CONCAT(N'0', x.RoomIndex), 2))
    FROM yys.Floors f
    CROSS JOIN (VALUES (1), (2), (3), (4)) x(RoomIndex)
    CROSS APPLY (SELECT TOP (1) RoomTypeId FROM yys.RoomTypes WHERE Name = N'Dört Kişilik') rt
    WHERE NOT EXISTS (
        SELECT 1 FROM yys.Rooms r
        WHERE r.FloorId = f.FloorId AND r.RoomNumber = CONCAT(f.FloorNumber, RIGHT(CONCAT(N'0', x.RoomIndex), 2)));

    INSERT yys.Beds (RoomId, BedLabel)
    SELECT r.RoomId, x.BedLabel
    FROM yys.Rooms r
    CROSS JOIN (VALUES (N'1'), (N'2'), (N'3'), (N'4')) x(BedLabel)
    WHERE NOT EXISTS (SELECT 1 FROM yys.Beds b WHERE b.RoomId = r.RoomId AND b.BedLabel = x.BedLabel);

    INSERT yys.Roles (Code, NameTr)
    SELECT x.Code, x.NameTr
    FROM (VALUES
        (N'SystemAdministrator', N'Sistem Yöneticisi'),
        (N'DormitoryManager', N'Yurt Müdürü'),
        (N'DormitoryStaff', N'Yurt Personeli'),
        (N'AccountingStaff', N'Muhasebe Personeli'),
        (N'SecurityStaff', N'Güvenlik Personeli'),
        (N'Student', N'Öğrenci')) x(Code, NameTr)
    WHERE NOT EXISTS (SELECT 1 FROM yys.Roles r WHERE r.Code = x.Code);

    INSERT yys.FeeTypes (Code, NameTr, IsRecurring)
    SELECT x.Code, x.NameTr, x.IsRecurring
    FROM (VALUES
        (N'MONTHLY_DORM', N'Aylık Yurt Ücreti', CONVERT(BIT, 1)),
        (N'DEPOSIT', N'Güvence Bedeli', CONVERT(BIT, 0)),
        (N'EXTRA', N'Ek Hizmet Ücreti', CONVERT(BIT, 0))) x(Code, NameTr, IsRecurring)
    WHERE NOT EXISTS (SELECT 1 FROM yys.FeeTypes ft WHERE ft.Code = x.Code);

    INSERT yys.Positions (NameTr)
    SELECT x.NameTr
    FROM (VALUES (N'Yurt Müdürü'), (N'Yurt Personeli'), (N'Muhasebe Uzmanı'), (N'Güvenlik Görevlisi')) x(NameTr)
    WHERE NOT EXISTS (SELECT 1 FROM yys.Positions p WHERE p.NameTr = x.NameTr);

    ;WITH N AS (
        SELECT 1 AS N
        UNION ALL SELECT N + 1 FROM N WHERE N < 60
    ),
    FirstNames AS (
        SELECT * FROM (VALUES
          (1,N'Aylin'),(2,N'Mehmet'),(3,N'Elif'),(4,N'Emre'),(5,N'Zeynep'),
          (6,N'Can'),(7,N'Deniz'),(8,N'Buse'),(9,N'Kerem'),(10,N'Ece'),
          (11,N'Aslı'),(12,N'Mert'),(13,N'İrem'),(14,N'Berk'),(15,N'Duru')) v(Id, Name)
    ),
    LastNames AS (
        SELECT * FROM (VALUES
          (1,N'Yılmaz'),(2,N'Kaya'),(3,N'Demir'),(4,N'Şahin'),(5,N'Çelik'),
          (6,N'Yıldız'),(7,N'Aydın'),(8,N'Öztürk'),(9,N'Arslan'),(10,N'Doğan'),
          (11,N'Kılıç'),(12,N'Aslan'),(13,N'Koç'),(14,N'Kurt'),(15,N'Özdemir')) v(Id, Name)
    )
    INSERT yys.Students (StudentNumber, FirstName, LastName, Email, Phone, UniversityId, DepartmentId, EnrollmentDate, Status)
    SELECT CONCAT(N'YYS26', RIGHT(CONCAT(N'0000', N.N), 4)),
           fn.Name, ln.Name,
           CONCAT(N'ogrenci', RIGHT(CONCAT(N'000', N.N), 3), N'@example.test'),
           CONCAT(N'+90 555 000 ', RIGHT(CONCAT(N'00', N.N), 2)),
           u.UniversityId, dep.DepartmentId,
           DATEADD(YEAR, -(N.N % 4), CONVERT(DATE, SYSUTCDATETIME())),
           CASE WHEN N.N BETWEEN 51 AND 55 THEN N'Departed'
                WHEN N.N BETWEEN 56 AND 60 THEN N'Inactive'
                ELSE N'Active' END
    FROM N
    JOIN FirstNames fn ON fn.Id = ((N.N - 1) % 15) + 1
    JOIN LastNames ln ON ln.Id = ((N.N + 4) % 15) + 1
    CROSS APPLY (SELECT UniversityId FROM yys.Universities ORDER BY UniversityId OFFSET ((N.N - 1) % 2) ROWS FETCH NEXT 1 ROWS ONLY) u
    CROSS APPLY (
        SELECT DepartmentId FROM yys.Departments WHERE UniversityId = u.UniversityId
        ORDER BY DepartmentId OFFSET ((N.N - 1) % 4) ROWS FETCH NEXT 1 ROWS ONLY
    ) dep
    WHERE NOT EXISTS (SELECT 1 FROM yys.Students s WHERE s.StudentNumber = CONCAT(N'YYS26', RIGHT(CONCAT(N'0000', N.N), 4)))
    OPTION (MAXRECURSION 60);

    ;WITH StudentRanks AS (
        SELECT s.StudentId, ROW_NUMBER() OVER (ORDER BY s.StudentNumber) AS rn
        FROM yys.Students s WHERE s.StudentNumber LIKE N'YYS26%'
    ),
    BedRanks AS (
        SELECT b.BedId, ROW_NUMBER() OVER (ORDER BY b.BedId) AS rn
        FROM yys.Beds b WHERE b.Status = N'Available'
    )
    INSERT yys.Placements (StudentId, BedId, StartDate, EndDate, EndReason)
    SELECT sr.StudentId, br.BedId, DATEADD(DAY, -10, CONVERT(DATE, SYSUTCDATETIME())), NULL, NULL
    FROM StudentRanks sr JOIN BedRanks br ON br.rn = sr.rn
    JOIN yys.Students s ON s.StudentId = sr.StudentId
    WHERE sr.rn BETWEEN 1 AND 50 AND s.Status = N'Active'
      AND NOT EXISTS (SELECT 1 FROM yys.Placements p WHERE p.StudentId = sr.StudentId);

    ;WITH StudentRanks AS (
        SELECT s.StudentId, ROW_NUMBER() OVER (ORDER BY s.StudentNumber) AS rn
        FROM yys.Students s WHERE s.StudentNumber LIKE N'YYS26%'
    ),
    BedRanks AS (
        SELECT b.BedId, ROW_NUMBER() OVER (ORDER BY b.BedId) AS rn
        FROM yys.Beds b WHERE NOT EXISTS (SELECT 1 FROM yys.Placements p WHERE p.BedId = b.BedId)
    )
    INSERT yys.Placements (StudentId, BedId, StartDate, EndDate, EndReason)
    SELECT sr.StudentId, br.BedId, DATEADD(DAY, -100, CONVERT(DATE, SYSUTCDATETIME())),
           DATEADD(DAY, -20, CONVERT(DATE, SYSUTCDATETIME())), N'Örnek oda transferi'
    FROM StudentRanks sr JOIN BedRanks br ON br.rn = sr.rn
    WHERE sr.rn BETWEEN 1 AND 5
      AND NOT EXISTS (SELECT 1 FROM yys.Placements p WHERE p.StudentId = sr.StudentId AND p.EndDate IS NOT NULL);

    INSERT yys.RoomTransfers (StudentId, FromPlacementId, ToPlacementId, Reason)
    SELECT s.StudentId, oldp.PlacementId, newp.PlacementId, N'Örnek oda değişikliği'
    FROM yys.Students s
    JOIN yys.Placements oldp ON oldp.StudentId = s.StudentId AND oldp.EndReason = N'Örnek oda transferi'
    JOIN yys.Placements newp ON newp.StudentId = s.StudentId AND newp.EndDate IS NULL
    WHERE s.StudentNumber BETWEEN N'YYS260001' AND N'YYS260005'
      AND NOT EXISTS (SELECT 1 FROM yys.RoomTransfers t WHERE t.ToPlacementId = newp.PlacementId);

    ;WITH StudentRanks AS (
        SELECT s.StudentId, ROW_NUMBER() OVER (ORDER BY s.StudentNumber) AS rn
        FROM yys.Students s WHERE s.StudentNumber LIKE N'YYS26%'
    ),
    BedRanks AS (
        SELECT b.BedId, ROW_NUMBER() OVER (ORDER BY b.BedId) AS rn
        FROM yys.Beds b
        WHERE NOT EXISTS (SELECT 1 FROM yys.Placements p WHERE p.BedId = b.BedId)
    )
    INSERT yys.Placements (StudentId, BedId, StartDate, EndDate, EndReason)
    SELECT sr.StudentId, br.BedId, DATEADD(DAY, -90, CONVERT(DATE, SYSUTCDATETIME())),
           DATEADD(DAY, -10, CONVERT(DATE, SYSUTCDATETIME())), N'Yurttan ayrıldı'
    FROM StudentRanks sr JOIN BedRanks br ON br.rn = sr.rn
    WHERE sr.rn BETWEEN 51 AND 55
      AND NOT EXISTS (SELECT 1 FROM yys.Placements p WHERE p.StudentId = sr.StudentId);

    INSERT yys.Departures (StudentId, PlacementId, DepartedAtUtc, Reason)
    SELECT s.StudentId, p.PlacementId, DATEADD(DAY, -10, SYSUTCDATETIME()), N'Dönem sonunda mezuniyet'
    FROM yys.Students s
    JOIN yys.Placements p ON p.StudentId = s.StudentId AND p.EndReason = N'Yurttan ayrıldı'
    WHERE s.StudentNumber BETWEEN N'YYS260051' AND N'YYS260055'
      AND NOT EXISTS (SELECT 1 FROM yys.Departures d WHERE d.StudentId = s.StudentId);

    INSERT yys.StudentFees (StudentId, FeeTypeId, Description, Amount, DueDate, PeriodStart, PeriodEnd)
    SELECT s.StudentId, ft.FeeTypeId, N'Aralık 2026 yurt ücreti', CONVERT(DECIMAL(12,2), 3500.00),
           DATEADD(DAY, -10, CONVERT(DATE, SYSUTCDATETIME())),
           DATEFROMPARTS(YEAR(DATEADD(MONTH,-1,SYSUTCDATETIME())), MONTH(DATEADD(MONTH,-1,SYSUTCDATETIME())), 1),
           EOMONTH(DATEADD(MONTH,-1,SYSUTCDATETIME()))
    FROM yys.Students s
    JOIN yys.FeeTypes ft ON ft.Code = N'MONTHLY_DORM'
    WHERE s.StudentNumber LIKE N'YYS26%'
      AND NOT EXISTS (SELECT 1 FROM yys.StudentFees sf WHERE sf.StudentId = s.StudentId AND sf.Description = N'Aralık 2026 yurt ücreti');

    INSERT yys.StudentFees (StudentId, FeeTypeId, Description, Amount, DueDate)
    SELECT s.StudentId, ft.FeeTypeId, N'Güvence bedeli', CONVERT(DECIMAL(12,2), 1250.00),
           DATEADD(DAY, 10, CONVERT(DATE, SYSUTCDATETIME()))
    FROM yys.Students s
    JOIN yys.FeeTypes ft ON ft.Code = N'DEPOSIT'
    WHERE s.StudentNumber IN (N'YYS260001',N'YYS260002',N'YYS260003',N'YYS260004',N'YYS260005',
                              N'YYS260006',N'YYS260007',N'YYS260008',N'YYS260009',N'YYS260010')
      AND NOT EXISTS (SELECT 1 FROM yys.StudentFees sf WHERE sf.StudentId = s.StudentId AND sf.Description = N'Güvence bedeli');

    INSERT yys.Payments (StudentFeeId, Amount, PaymentKind, PaymentMethod, ReceiptNumber, Note, PaidAtUtc)
    SELECT sf.StudentFeeId, 3500.00, N'Payment', N'BankTransfer',
           CONCAT(N'DEMO-MONTH-', RIGHT(s.StudentNumber, 4)), N'Kurgu eğitim verisi',
           DATEADD(DAY, -5, SYSUTCDATETIME())
    FROM yys.StudentFees sf JOIN yys.Students s ON s.StudentId = sf.StudentId
    WHERE sf.Description = N'Aralık 2026 yurt ücreti'
      AND (RIGHT(s.StudentNumber, 4) BETWEEN N'0001' AND N'0035'
           OR RIGHT(s.StudentNumber, 4) BETWEEN N'0051' AND N'0055')
      AND NOT EXISTS (SELECT 1 FROM yys.Payments p WHERE p.ReceiptNumber = CONCAT(N'DEMO-MONTH-', RIGHT(s.StudentNumber, 4)));

    INSERT yys.Payments (StudentFeeId, Amount, PaymentKind, PaymentMethod, ReceiptNumber, Note, PaidAtUtc)
    SELECT sf.StudentFeeId, 1750.00, N'Payment', N'Cash',
           CONCAT(N'DEMO-PART-', RIGHT(s.StudentNumber, 4)), N'Kısmi ödeme - kurgu eğitim verisi',
           DATEADD(DAY, -2, SYSUTCDATETIME())
    FROM yys.StudentFees sf JOIN yys.Students s ON s.StudentId = sf.StudentId
    WHERE sf.Description = N'Aralık 2026 yurt ücreti'
      AND RIGHT(s.StudentNumber, 4) BETWEEN N'0036' AND N'0045'
      AND NOT EXISTS (SELECT 1 FROM yys.Payments p WHERE p.ReceiptNumber = CONCAT(N'DEMO-PART-', RIGHT(s.StudentNumber, 4)));

    INSERT yys.LeaveRequests (StudentId, StartsAtUtc, EndsAtUtc, Reason, Status, ReviewedAtUtc, ReviewNote)
    SELECT s.StudentId, x.StartsAtUtc, x.EndsAtUtc, x.Reason, x.Status,
           CASE WHEN x.Status = N'Pending' THEN NULL ELSE DATEADD(HOUR, -2, SYSUTCDATETIME()) END,
           CASE WHEN x.Status = N'Approved' THEN N'Örnek onay' WHEN x.Status = N'Rejected' THEN N'Örnek ret' ELSE NULL END
    FROM (VALUES
        (N'YYS260001', DATEADD(DAY, 2, SYSUTCDATETIME()), DATEADD(DAY, 4, SYSUTCDATETIME()), N'Aile ziyareti', N'Pending'),
        (N'YYS260002', DATEADD(DAY, 5, SYSUTCDATETIME()), DATEADD(DAY, 7, SYSUTCDATETIME()), N'Hafta sonu izni', N'Approved'),
        (N'YYS260003', DATEADD(DAY, -8, SYSUTCDATETIME()), DATEADD(DAY, -6, SYSUTCDATETIME()), N'Etkinlik katılımı', N'Rejected'),
        (N'YYS260004', DATEADD(DAY, -14, SYSUTCDATETIME()), DATEADD(DAY, -12, SYSUTCDATETIME()), N'Aile ziyareti', N'Completed'),
        (N'YYS260005', DATEADD(DAY, 8, SYSUTCDATETIME()), DATEADD(DAY, 9, SYSUTCDATETIME()), N'Hafta sonu izni', N'Pending'),
        (N'YYS260006', DATEADD(DAY, 12, SYSUTCDATETIME()), DATEADD(DAY, 13, SYSUTCDATETIME()), N'Kişisel izin', N'Approved'),
        (N'YYS260007', DATEADD(DAY, -5, SYSUTCDATETIME()), DATEADD(DAY, -4, SYSUTCDATETIME()), N'Sağlık randevusu', N'Completed'),
        (N'YYS260008', DATEADD(DAY, 10, SYSUTCDATETIME()), DATEADD(DAY, 11, SYSUTCDATETIME()), N'Etkinlik katılımı', N'Pending')) x(StudentNumber, StartsAtUtc, EndsAtUtc, Reason, Status)
    JOIN yys.Students s ON s.StudentNumber = x.StudentNumber
    WHERE NOT EXISTS (SELECT 1 FROM yys.LeaveRequests lr WHERE lr.StudentId = s.StudentId AND lr.Reason = x.Reason AND lr.StartsAtUtc = x.StartsAtUtc);

    ;WITH N AS (SELECT 1 AS N UNION ALL SELECT N + 1 FROM N WHERE N < 10)
    INSERT yys.AccessLogs (StudentId, EventType, OccurredAtUtc, Note)
    SELECT s.StudentId, ev.EventType, DATEADD(MINUTE, ev.MinuteOffset, DATEADD(DAY, -1, SYSUTCDATETIME())), N'Kurgu eğitim verisi'
    FROM N
    JOIN yys.Students s ON s.StudentNumber = CONCAT(N'YYS26', RIGHT(CONCAT(N'0000', N.N), 4))
    CROSS JOIN (VALUES (N'Entry', 480), (N'Exit', 1080)) ev(EventType, MinuteOffset)
    WHERE NOT EXISTS (SELECT 1 FROM yys.AccessLogs a WHERE a.StudentId = s.StudentId)
    OPTION (MAXRECURSION 10);

    INSERT yys.Employees (EmployeeNumber, FirstName, LastName, Email, Phone, PositionId, HiredOn)
    SELECT x.EmployeeNumber, x.FirstName, x.LastName, x.Email, x.Phone, p.PositionId, DATEADD(YEAR, -2, CONVERT(DATE, SYSUTCDATETIME()))
    FROM (VALUES
        (N'PER001',N'Gül',N'Aksoy',N'gul.aksoy@example.test',N'+90 555 100 01',N'Yurt Müdürü'),
        (N'PER002',N'Onur',N'Korkmaz',N'onur.korkmaz@example.test',N'+90 555 100 02',N'Yurt Personeli'),
        (N'PER003',N'Selin',N'Polat',N'selin.polat@example.test',N'+90 555 100 03',N'Muhasebe Uzmanı'),
        (N'PER004',N'Barış',N'Keskin',N'baris.keskin@example.test',N'+90 555 100 04',N'Güvenlik Görevlisi'),
        (N'PER005',N'Pınar',N'Güneş',N'pinar.gunes@example.test',N'+90 555 100 05',N'Yurt Personeli'),
        (N'PER006',N'Kaan',N'Yalçın',N'kaan.yalcin@example.test',N'+90 555 100 06',N'Güvenlik Görevlisi'),
        (N'PER007',N'Derya',N'Ergin',N'derya.ergin@example.test',N'+90 555 100 07',N'Muhasebe Uzmanı'),
        (N'PER008',N'Tolga',N'Özkan',N'tolga.ozkan@example.test',N'+90 555 100 08',N'Yurt Personeli'),
        (N'PER009',N'Asuman',N'Kılıç',N'asuman.kilic@example.test',N'+90 555 100 09',N'Güvenlik Görevlisi'),
        (N'PER010',N'Levent',N'Bulut',N'levent.bulut@example.test',N'+90 555 100 10',N'Yurt Müdürü'),
        (N'PER011',N'İpek',N'Güler',N'ipek.guler@example.test',N'+90 555 100 11',N'Muhasebe Uzmanı'),
        (N'PER012',N'Burak',N'Öz',N'burak.oz@example.test',N'+90 555 100 12',N'Yurt Personeli')) x(EmployeeNumber,FirstName,LastName,Email,Phone,PositionName)
    JOIN yys.Positions p ON p.NameTr = x.PositionName
    WHERE NOT EXISTS (SELECT 1 FROM yys.Employees e WHERE e.EmployeeNumber = x.EmployeeNumber);

    INSERT yys.EmployeeAssignments (EmployeeId, DormitoryId, StartsOn, DutyDescription)
    SELECT e.EmployeeId, d.DormitoryId, DATEADD(YEAR, -1, CONVERT(DATE, SYSUTCDATETIME())),
           CASE WHEN e.EmployeeNumber LIKE N'PER00%' THEN N'Örnek vardiya ve görev ataması' ELSE N'Örnek idari görev' END
    FROM yys.Employees e
    CROSS APPLY (SELECT DormitoryId FROM yys.Dormitories ORDER BY DormitoryId OFFSET (CONVERT(INT, RIGHT(e.EmployeeNumber, 2)) % 2) ROWS FETCH NEXT 1 ROWS ONLY) d
    WHERE e.EmployeeNumber BETWEEN N'PER001' AND N'PER012'
      AND NOT EXISTS (SELECT 1 FROM yys.EmployeeAssignments ea WHERE ea.EmployeeId = e.EmployeeId AND ea.EndsOn IS NULL);

    INSERT yys.SystemSettings (SettingKey, SettingValue)
    SELECT x.SettingKey, x.SettingValue
    FROM (VALUES (N'Locale',N'tr-TR'), (N'Currency',N'TRY'), (N'DeparturePolicy',N'Financial clearance required'),
                 (N'AdmissionsOpen',N'true'), (N'MaximumLeaveDays',N'60'), (N'DepartureRequiresClearance',N'true')) x(SettingKey,SettingValue)
    WHERE NOT EXISTS (SELECT 1 FROM yys.SystemSettings ss WHERE ss.SettingKey = x.SettingKey);

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO



