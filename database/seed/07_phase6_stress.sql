/* Deterministic synthetic stress dataset version 1.0. Fixed target: YYS_StressTest. */
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME()<>N'YYS_StressTest'
    THROW 51420, 'Stress seed is restricted to YYS_StressTest.', 1;
DECLARE @AnchorDate DATE=CONVERT(DATE,'20261212',112);
DECLARE @AnchorUtc DATETIME2(0)=CONVERT(DATETIME2(0),'2026-12-12T12:00:00');
BEGIN TRY
    BEGIN TRANSACTION;
    UPDATE yys.Students SET Email=REPLACE(Email,N'@example.test',N'@example.com'),Phone=NULL
      WHERE StudentNumber LIKE N'YYS26%' AND StudentNumber NOT LIKE N'YYS26ST-%';
    UPDATE yys.Employees SET Email=REPLACE(Email,N'@example.test',N'@example.com'),Phone=NULL
      WHERE EmployeeNumber NOT LIKE N'STRESS%';
    IF EXISTS(SELECT 1 FROM yys.Students WHERE StudentNumber LIKE N'YYS26ST-%')
    BEGIN
        COMMIT TRANSACTION;
        PRINT 'Stress seed already exists; no rows duplicated.';
        RETURN;
    END;
    IF (SELECT COUNT(*) FROM yys.Students)<>60 OR (SELECT COUNT(*) FROM yys.Beds)<>128
        THROW 51421, 'Unexpected YYS_StressTest starter baseline; refusing to modify it.', 1;

    /* Expand housing capacity to 20 buildings, 80 floors, 800 rooms, and 3,200 beds. */
    DECLARE @DormitoryId INT,@BlockNo INT=1;
    WHILE @BlockNo<=8
    BEGIN
        DECLARE dorm_cursor CURSOR LOCAL FAST_FORWARD FOR SELECT DormitoryId FROM yys.Dormitories ORDER BY DormitoryId;
        OPEN dorm_cursor; FETCH NEXT FROM dorm_cursor INTO @DormitoryId;
        WHILE @@FETCH_STATUS=0
        BEGIN
            IF NOT EXISTS(SELECT 1 FROM yys.Buildings WHERE DormitoryId=@DormitoryId AND Name=CONCAT(N'Stres Blok ',RIGHT(CONCAT(N'00',@BlockNo),2)))
                INSERT yys.Buildings(DormitoryId,Name) VALUES(@DormitoryId,CONCAT(N'Stres Blok ',RIGHT(CONCAT(N'00',@BlockNo),2)));
            FETCH NEXT FROM dorm_cursor INTO @DormitoryId;
        END;
        CLOSE dorm_cursor; DEALLOCATE dorm_cursor;
        SET @BlockNo+=1;
    END;
    DECLARE @FloorNo SMALLINT=0;
    WHILE @FloorNo<4
    BEGIN
        INSERT yys.Floors(BuildingId,FloorNumber,Name)
        SELECT b.BuildingId,@FloorNo,CONCAT(@FloorNo,N'. Kat')
        FROM yys.Buildings b
        WHERE NOT EXISTS(SELECT 1 FROM yys.Floors f WHERE f.BuildingId=b.BuildingId AND f.FloorNumber=@FloorNo);
        SET @FloorNo+=1;
    END;
    DECLARE @RoomTypeId INT=(SELECT RoomTypeId FROM yys.RoomTypes WHERE Name=N'Dört Kişilik');
    ;WITH RoomSlots AS (SELECT SlotNo FROM (VALUES (1),(2),(3),(4),(5),(6),(7),(8),(9),(10)) x(SlotNo))
    INSERT yys.Rooms(FloorId,RoomTypeId,RoomNumber)
    SELECT f.FloorId,@RoomTypeId,CONCAT(f.FloorNumber,RIGHT(CONCAT(N'00',s.SlotNo),2))
    FROM yys.Floors f CROSS JOIN RoomSlots s
    WHERE NOT EXISTS(SELECT 1 FROM yys.Rooms r WHERE r.FloorId=f.FloorId AND r.RoomNumber=CONCAT(f.FloorNumber,RIGHT(CONCAT(N'00',s.SlotNo),2)));
    INSERT yys.Beds(RoomId,BedLabel)
    SELECT r.RoomId,n.BedLabel FROM yys.Rooms r CROSS JOIN (VALUES(N'1'),(N'2'),(N'3'),(N'4')) n(BedLabel)
    WHERE NOT EXISTS(SELECT 1 FROM yys.Beds b WHERE b.RoomId=r.RoomId AND b.BedLabel=n.BedLabel);

    /* Add 4,940 fully synthetic students; baseline plus generated total is 5,000. */
    ;WITH N AS (
      SELECT CONVERT(INT,1) n
      UNION ALL SELECT n+1 FROM N WHERE n<4940
    ), FirstNames AS (
      SELECT * FROM (VALUES (1,N'Ada'),(2,N'Bora'),(3,N'Cem'),(4,N'Deniz'),(5,N'Ece'),(6,N'Fırat'),(7,N'Gökçe'),(8,N'Hasan'),(9,N'İpek'),(10,N'Jale'),(11,N'Kerem'),(12,N'Lale'),(13,N'Mert'),(14,N'Nehir'),(15,N'Ozan'),(16,N'Pelin'),(17,N'Rana'),(18,N'Selin'),(19,N'Tuna'),(20,N'Yasemin')) x(Id,Name)
    ), LastNames AS (
      SELECT * FROM (VALUES (1,N'Aksoy'),(2,N'Arslan'),(3,N'Bulut'),(4,N'Çetin'),(5,N'Demir'),(6,N'Ergin'),(7,N'Güneş'),(8,N'Kaya'),(9,N'Koç'),(10,N'Öztürk'),(11,N'Polat'),(12,N'Sarı'),(13,N'Şahin'),(14,N'Taş'),(15,N'Yıldız'),(16,N'Yılmaz'),(17,N'Kurt'),(18,N'Aslan'),(19,N'Aydın'),(20,N'Doğan')) x(Id,Name)
    )
    INSERT yys.Students(StudentNumber,FirstName,LastName,Email,UniversityId,DepartmentId,EnrollmentDate,Status)
    SELECT CONCAT(N'YYS26ST-',RIGHT(CONCAT(N'000000',n.n),6)),fn.Name,ln.Name,
           CONCAT(N'stress.student.',RIGHT(CONCAT(N'000000',n.n),6),N'@example.invalid'),u.UniversityId,d.DepartmentId,
           DATEADD(YEAR,-(n.n%6),@AnchorDate),CASE WHEN n.n<=4800 THEN N'Active' ELSE N'Inactive' END
    FROM N n JOIN FirstNames fn ON fn.Id=((n.n-1)%20)+1 JOIN LastNames ln ON ln.Id=((n.n+8)%20)+1
    CROSS APPLY (SELECT UniversityId FROM yys.Universities WHERE Name IN(N'Ankara Üniversitesi',N'Hacettepe Üniversitesi') ORDER BY UniversityId OFFSET ((n.n-1)%2) ROWS FETCH NEXT 1 ROW ONLY) u
    CROSS APPLY (SELECT DepartmentId FROM yys.Departments WHERE UniversityId=u.UniversityId ORDER BY DepartmentId OFFSET ((n.n-1)%4) ROWS FETCH NEXT 1 ROW ONLY) d
    OPTION(MAXRECURSION 0);

    CREATE TABLE #StressStudents(Ordinal INT PRIMARY KEY,StudentId INT UNIQUE);
    INSERT #StressStudents SELECT TRY_CONVERT(INT,RIGHT(StudentNumber,6)),StudentId FROM yys.Students WHERE StudentNumber LIKE N'YYS26ST-%';
    IF (SELECT COUNT(*) FROM #StressStudents)<>4940 THROW 51422, 'Bulk student registration count mismatch.', 1;

    /* Place 1,950 generated residents; 50 baseline placements bring occupancy to 2,000. */
    ;WITH Beds AS (
       SELECT b.BedId,ROW_NUMBER() OVER(ORDER BY b.BedId) rn FROM yys.Beds b
       JOIN yys.Rooms r ON r.RoomId=b.RoomId WHERE b.Status=N'Available' AND r.IsActive=1 AND r.MaintenanceStatus=N'Operational'
         AND NOT EXISTS(SELECT 1 FROM yys.Placements p WHERE p.BedId=b.BedId AND p.EndDate IS NULL)
    )
    INSERT yys.Placements(StudentId,BedId,StartDate)
    SELECT s.StudentId,b.BedId,DATEADD(DAY,-180,@AnchorDate)
    FROM #StressStudents s JOIN Beds b ON b.rn=s.Ordinal WHERE s.Ordinal<=1950;

    /* 12 monthly invoices per generated student; 11 settled months exceed 50,000 ledger rows. */
    CREATE TABLE #StressInvoices(StudentId INT,Ordinal INT,MonthNo INT,FeeLabel NVARCHAR(240),Amount DECIMAL(12,2),PRIMARY KEY(StudentId,MonthNo));
    ;WITH Months AS (SELECT MonthNo FROM (VALUES(1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12)) m(MonthNo))
    INSERT #StressInvoices
    SELECT s.StudentId,s.Ordinal,m.MonthNo,
           CONCAT(N'Stress 2026-',RIGHT(CONCAT(N'0',m.MonthNo),2),N' accommodation'),
           CONVERT(DECIMAL(12,2),3800+((s.Ordinal*31+m.MonthNo*47)%1400))
    FROM #StressStudents s CROSS JOIN Months m;
    DECLARE @FeeTypeId INT=(SELECT FeeTypeId FROM yys.FeeTypes WHERE Code=N'MONTHLY_DORM');
    INSERT yys.StudentFees(StudentId,FeeTypeId,Description,Amount,DueDate,PeriodStart,PeriodEnd)
    SELECT StudentId,@FeeTypeId,FeeLabel,Amount,DATEFROMPARTS(2026,MonthNo,5),DATEFROMPARTS(2026,MonthNo,1),EOMONTH(DATEFROMPARTS(2026,MonthNo,1))
    FROM #StressInvoices;
    INSERT yys.Payments(StudentFeeId,Amount,PaymentMethod,ReceiptNumber,Note,PaidAtUtc)
    SELECT f.StudentFeeId,i.Amount,
           CASE i.Ordinal%4 WHEN 0 THEN N'BankTransfer' WHEN 1 THEN N'Card' WHEN 2 THEN N'Cash' ELSE N'Other' END,
           CONCAT(N'ST-',RIGHT(CONCAT(N'000000',i.Ordinal),6),N'-',RIGHT(CONCAT(N'00',i.MonthNo),2)),
           N'Synthetic Phase 6 stress payment',DATEADD(DAY,2,CONVERT(DATETIME2(0),DATEFROMPARTS(2026,i.MonthNo,5)))
    FROM #StressInvoices i JOIN yys.StudentFees f ON f.StudentId=i.StudentId AND f.Description=i.FeeLabel AND f.PeriodStart=DATEFROMPARTS(2026,i.MonthNo,1)
    WHERE i.MonthNo<=11;

    /* 3,000 single nonoverlapping leave scenarios. */
    ;WITH LeaveRows AS (
       SELECT s.Ordinal,s.StudentId,
         CASE WHEN s.Ordinal<=300 THEN N'Pending' WHEN s.Ordinal<=900 THEN N'Approved' WHEN s.Ordinal<=1500 THEN N'Rejected' WHEN s.Ordinal<=2100 THEN N'Cancelled' ELSE N'Completed' END Status
       FROM #StressStudents s WHERE s.Ordinal<=3000
    )
    INSERT yys.LeaveRequests(StudentId,StartsAtUtc,EndsAtUtc,Reason,Status,ReviewedAtUtc,ReviewNote)
    SELECT StudentId,
      CASE WHEN Status IN(N'Pending',N'Approved',N'Cancelled') THEN DATEADD(DAY,10+(Ordinal%20),@AnchorUtc) ELSE DATEADD(DAY,-40+(Ordinal%15),@AnchorUtc) END,
      CASE WHEN Status IN(N'Pending',N'Approved',N'Cancelled') THEN DATEADD(DAY,12+(Ordinal%20),@AnchorUtc) ELSE DATEADD(DAY,-38+(Ordinal%15),@AnchorUtc) END,
      N'Synthetic stress leave',Status,
      CASE WHEN Status IN(N'Approved',N'Rejected',N'Completed') THEN DATEADD(DAY,-2,@AnchorUtc) ELSE NULL END,
      CASE WHEN Status=N'Pending' THEN NULL ELSE N'Synthetic stress status' END
    FROM LeaveRows;

    /* Exactly 100,000 alternating access events, 20 or 21 per generated student. */
    ;WITH EventNumbers AS (SELECT EventNo FROM (VALUES(1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12),(13),(14),(15),(16),(17),(18),(19),(20),(21)) e(EventNo))
    INSERT yys.AccessLogs(StudentId,EventType,OccurredAtUtc,Note)
    SELECT s.StudentId,CASE WHEN e.EventNo%2=1 THEN N'Entry' ELSE N'Exit' END,
      DATEADD(MINUTE,(e.EventNo-1)*360,DATEADD(DAY,-90,@AnchorUtc)),N'Synthetic Phase 6 stress event'
    FROM #StressStudents s CROSS JOIN EventNumbers e
    WHERE e.EventNo<=CASE WHEN s.Ordinal<=1200 THEN 21 ELSE 20 END;

    IF (SELECT COUNT(*) FROM yys.Students)<5000 OR (SELECT COUNT(*) FROM yys.Payments)<50000
       OR (SELECT COUNT(*) FROM yys.AccessLogs)<100000 OR (SELECT COUNT(*) FROM yys.Placements WHERE EndDate IS NULL)<2000
       OR (SELECT COUNT(*) FROM yys.Rooms)<800 OR (SELECT COUNT(*) FROM yys.Beds)<3200
        THROW 51423, 'Stress dataset postcondition failed; rolling back.', 1;
    COMMIT TRANSACTION;
    SELECT N'YYS_StressTest' TargetDatabase,1 SeedVersion,
      (SELECT COUNT(*) FROM yys.Students) Students,(SELECT COUNT(*) FROM yys.Rooms) Rooms,(SELECT COUNT(*) FROM yys.Beds) Beds,
      (SELECT COUNT(*) FROM yys.Placements WHERE EndDate IS NULL) ActivePlacements,(SELECT COUNT(*) FROM yys.StudentFees) Fees,
      (SELECT COUNT(*) FROM yys.Payments) Payments,(SELECT COUNT(*) FROM yys.LeaveRequests) Leaves,(SELECT COUNT(*) FROM yys.AccessLogs) AccessLogs;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
