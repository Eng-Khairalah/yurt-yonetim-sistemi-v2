/*
  Phase 6 deterministic, fictional dataset seed (version 1.0).
  Target: YYS_Demo_Realistic only. Safe to rerun after a successful run.
  All names and contact data are synthetic; generated emails use example.com.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME() <> N'YYS_Demo_Realistic'
    THROW 51400, 'Phase 6 realistic seed is restricted to YYS_Demo_Realistic.', 1;
DECLARE @AnchorDate DATE = CONVERT(DATE, '20261212', 112);
DECLARE @AnchorUtc DATETIME2(0) = CONVERT(DATETIME2(0), '2026-12-12T12:00:00');
BEGIN TRY
    BEGIN TRANSACTION;

    /* Remove legacy contact placeholders from the starter rows in this isolated demo DB. */
    UPDATE yys.Students
      SET Email=REPLACE(Email,N'@example.test',N'@example.com'), Phone=NULL
      WHERE StudentNumber LIKE N'YYS26%' AND StudentNumber NOT LIKE N'YYS26P6-%';
    UPDATE yys.Employees
      SET Email=REPLACE(Email,N'@example.test',N'@example.com'), Phone=NULL
      WHERE EmployeeNumber NOT LIKE N'P6EMP%';

    IF EXISTS (SELECT 1 FROM yys.Students WHERE StudentNumber LIKE N'YYS26P6-%')
    BEGIN
        COMMIT TRANSACTION;
        PRINT 'Phase 6 realistic seed already exists; legacy contact placeholders normalized.';
        RETURN;
    END;
    IF (SELECT COUNT(*) FROM yys.Dormitories) <> 2
       OR (SELECT COUNT(*) FROM yys.Buildings) <> 4
       OR (SELECT COUNT(*) FROM yys.Floors) <> 8
       OR (SELECT COUNT(*) FROM yys.Rooms) <> 32
       OR (SELECT COUNT(*) FROM yys.Beds) <> 128
       OR (SELECT COUNT(*) FROM yys.Students) <> 60
       OR (SELECT COUNT(*) FROM yys.Employees) <> 12
        THROW 51401, 'Unexpected starter-data baseline; refusing to modify the target.', 1;

    /* Expand the two starter dormitories to six buildings and four floors each. */
    INSERT yys.Buildings (DormitoryId, Name)
    SELECT d.DormitoryId, N'C Blok'
    FROM yys.Dormitories d
    WHERE NOT EXISTS (SELECT 1 FROM yys.Buildings b WHERE b.DormitoryId=d.DormitoryId AND b.Name=N'C Blok');

    DECLARE @FloorNo SMALLINT = 0;
    WHILE @FloorNo < 4
    BEGIN
        INSERT yys.Floors (BuildingId, FloorNumber, Name)
        SELECT b.BuildingId, @FloorNo, CONCAT(@FloorNo, N'. Kat')
        FROM yys.Buildings b
        WHERE NOT EXISTS (SELECT 1 FROM yys.Floors f WHERE f.BuildingId=b.BuildingId AND f.FloorNumber=@FloorNo);
        SET @FloorNo += 1;
    END;

    DECLARE @FourBedRoomTypeId INT = (SELECT RoomTypeId FROM yys.RoomTypes WHERE Name=N'Dört Kişilik');
    IF @FourBedRoomTypeId IS NULL THROW 51402, 'Expected four-bed room type is missing.', 1;
    ;WITH RoomNumbers AS (
        SELECT RoomNumber FROM (VALUES (1),(2),(3),(4),(5),(6)) x(RoomNumber)
    )
    INSERT yys.Rooms (FloorId, RoomTypeId, RoomNumber)
    SELECT f.FloorId, @FourBedRoomTypeId,
           CONCAT(f.FloorNumber, RIGHT(CONCAT(N'00', r.RoomNumber), 2))
    FROM yys.Floors f
    CROSS JOIN RoomNumbers r
    WHERE NOT EXISTS (
        SELECT 1 FROM yys.Rooms existing
        WHERE existing.FloorId=f.FloorId
          AND existing.RoomNumber=CONCAT(f.FloorNumber, RIGHT(CONCAT(N'00', r.RoomNumber), 2))
    );

    ;WITH BedLabels AS (
        SELECT BedLabel FROM (VALUES (N'1'),(N'2'),(N'3'),(N'4')) x(BedLabel)
    )
    INSERT yys.Beds (RoomId, BedLabel)
    SELECT r.RoomId, b.BedLabel
    FROM yys.Rooms r CROSS JOIN BedLabels b
    WHERE NOT EXISTS (SELECT 1 FROM yys.Beds existing WHERE existing.RoomId=r.RoomId AND existing.BedLabel=b.BedLabel);

    /* Add 18 staff with valid positions and assignments through the application procedure. */
    DECLARE @StaffNo INT=1, @EmployeeId INT, @PositionId INT, @DormitoryId INT;
    DECLARE @FirstName NVARCHAR(80), @LastName NVARCHAR(80), @EmployeeNumber NVARCHAR(24), @EmployeeEmail NVARCHAR(254);
    DECLARE @HireDate DATE, @AssignmentStart DATE;
    WHILE @StaffNo <= 18
    BEGIN
        SELECT @PositionId=PositionId FROM yys.Positions ORDER BY PositionId OFFSET ((@StaffNo-1)%4) ROWS FETCH NEXT 1 ROW ONLY;
        SELECT @DormitoryId=DormitoryId FROM yys.Dormitories ORDER BY DormitoryId OFFSET ((@StaffNo-1)%2) ROWS FETCH NEXT 1 ROW ONLY;
        SELECT @FirstName=Name FROM (VALUES (1,N'Aylin'),(2,N'Murat'),(3,N'Deniz'),(4,N'Elif'),(5,N'Bora'),(6,N'Selin')) n(Id,Name)
        WHERE Id=((@StaffNo-1)%6)+1;
        SELECT @LastName=Name FROM (VALUES (1,N'Yılmaz'),(2,N'Kaya'),(3,N'Demir'),(4,N'Şahin'),(5,N'Çelik'),(6,N'Aydın')) n(Id,Name)
        WHERE Id=((@StaffNo+2)%6)+1;
        SET @EmployeeNumber=CONCAT(N'P6EMP', RIGHT(CONCAT(N'000',@StaffNo),3));
        SET @EmployeeEmail=CONCAT(N'p6.employee.',RIGHT(CONCAT(N'000',@StaffNo),3),N'@example.com');
        SET @HireDate=DATEADD(DAY,-(100+@StaffNo),@AnchorDate);
        SET @AssignmentStart=DATEADD(DAY,-(90+@StaffNo),@AnchorDate);
        EXEC yys.usp_CreateEmployee
            @EmployeeNumber=@EmployeeNumber,
            @FirstName=@FirstName, @LastName=@LastName,
            @Email=@EmployeeEmail,
            @Phone=NULL, @PositionId=@PositionId, @HiredOn=@HireDate,
            @DormitoryId=@DormitoryId, @AssignmentStartsOn=@AssignmentStart,
            @DutyDescription=N'Kurgu eğitim verisi: yurt işletme görevi', @EmployeeId=@EmployeeId OUTPUT;
        SET @StaffNo += 1;
    END;
    UPDATE e SET EmploymentStatus=CASE WHEN s.n<=3 THEN N'OnLeave' WHEN s.n<=5 THEN N'Inactive' ELSE N'Active' END
    FROM yys.Employees e
    JOIN (SELECT EmployeeId, ROW_NUMBER() OVER (ORDER BY EmployeeNumber) n FROM yys.Employees WHERE EmployeeNumber LIKE N'P6EMP%') s
      ON s.EmployeeId=e.EmployeeId;

    /* Register 390 synthetic students using the application's validated registration procedure. */
    CREATE TABLE #SeedStudents (SeedOrdinal INT NOT NULL PRIMARY KEY, StudentId INT NOT NULL UNIQUE);
    DECLARE @StudentNo INT=1, @StudentId INT, @UniversityId INT, @DepartmentId INT;
    DECLARE @StudentFirst NVARCHAR(80), @StudentLast NVARCHAR(80), @StudentNumber NVARCHAR(24), @StudentEmail NVARCHAR(254), @EnrollmentDate DATE;
    WHILE @StudentNo <= 390
    BEGIN
        SELECT @UniversityId=UniversityId FROM yys.Universities
        WHERE Name IN (N'Ankara Üniversitesi',N'Hacettepe Üniversitesi')
        ORDER BY UniversityId OFFSET ((@StudentNo-1)%2) ROWS FETCH NEXT 1 ROW ONLY;
        SELECT @DepartmentId=DepartmentId FROM yys.Departments WHERE UniversityId=@UniversityId
        ORDER BY DepartmentId OFFSET ((@StudentNo-1)%4) ROWS FETCH NEXT 1 ROW ONLY;
        SELECT @StudentFirst=Name FROM (VALUES
            (1,N'Aylin'),(2,N'Mehmet'),(3,N'Elif'),(4,N'Emre'),(5,N'Zeynep'),(6,N'Can'),(7,N'Deniz'),(8,N'Buse'),(9,N'Kerem'),(10,N'Ece'),
            (11,N'Aslı'),(12,N'Mert'),(13,N'İrem'),(14,N'Berk'),(15,N'Duru'),(16,N'Baran'),(17,N'Selin'),(18,N'Onur'),(19,N'Yağmur'),(20,N'Kaan')) n(Id,Name)
        WHERE Id=((@StudentNo-1)%20)+1;
        SELECT @StudentLast=Name FROM (VALUES
            (1,N'Yılmaz'),(2,N'Kaya'),(3,N'Demir'),(4,N'Şahin'),(5,N'Çelik'),(6,N'Yıldız'),(7,N'Aydın'),(8,N'Öztürk'),(9,N'Arslan'),(10,N'Doğan'),
            (11,N'Kılıç'),(12,N'Aslan'),(13,N'Koç'),(14,N'Kurt'),(15,N'Özdemir'),(16,N'Polat'),(17,N'Güneş'),(18,N'Aksoy'),(19,N'Bulut'),(20,N'Erdoğan')) n(Id,Name)
        WHERE Id=((@StudentNo+6)%20)+1;
        SET @StudentNumber=CONCAT(N'YYS26P6-',RIGHT(CONCAT(N'0000',@StudentNo),4));
        SET @StudentEmail=CONCAT(N'p6.student.',RIGHT(CONCAT(N'0000',@StudentNo),4),N'@example.com');
        SET @EnrollmentDate=DATEADD(YEAR,-((@StudentNo-1)%5),@AnchorDate);
        EXEC yys.usp_RegisterStudent
            @StudentNumber=@StudentNumber,
            @FirstName=@StudentFirst, @LastName=@StudentLast,
            @Email=@StudentEmail,
            @UniversityId=@UniversityId, @DepartmentId=@DepartmentId,
            @EnrollmentDate=@EnrollmentDate, @Phone=NULL,
            @StudentId=@StudentId OUTPUT;
        INSERT #SeedStudents VALUES (@StudentNo,@StudentId);
        SET @StudentNo += 1;
    END;
    UPDATE s SET Status=N'Inactive', UpdatedAtUtc=SYSUTCDATETIME()
    FROM yys.Students s JOIN #SeedStudents x ON x.StudentId=s.StudentId WHERE x.SeedOrdinal BETWEEN 371 AND 390;

    /* Nonserviceable rooms/beds are selected from the new, unoccupied inventory via guarded procedures. */
    CREATE TABLE #RoomStatePlan (RoomId INT PRIMARY KEY, Seq INT NOT NULL);
    ;WITH EmptyRooms AS (
        SELECT TOP (3) r.RoomId, ROW_NUMBER() OVER (ORDER BY r.RoomId DESC) Seq
        FROM yys.Rooms r
        WHERE NOT EXISTS (SELECT 1 FROM yys.Placements p JOIN yys.Beds b ON b.BedId=p.BedId WHERE b.RoomId=r.RoomId AND p.EndDate IS NULL)
        ORDER BY r.RoomId DESC
    ) INSERT #RoomStatePlan SELECT RoomId,Seq FROM EmptyRooms;
    DECLARE @RoomId INT, @RoomSeq INT, @RoomStatus NVARCHAR(20), @RoomIsActive BIT;
    DECLARE room_cursor CURSOR LOCAL FAST_FORWARD FOR SELECT RoomId,Seq FROM #RoomStatePlan ORDER BY Seq;
    OPEN room_cursor; FETCH NEXT FROM room_cursor INTO @RoomId,@RoomSeq;
    WHILE @@FETCH_STATUS=0
    BEGIN
        SET @RoomStatus=CASE WHEN @RoomSeq<=2 THEN N'Maintenance' ELSE N'OutOfService' END;
        SET @RoomIsActive=CASE WHEN @RoomSeq<=2 THEN 1 ELSE 0 END;
        EXEC yys.usp_SetRoomOperationalState @RoomId=@RoomId,
             @MaintenanceStatus=@RoomStatus,@IsActive=@RoomIsActive;
        FETCH NEXT FROM room_cursor INTO @RoomId,@RoomSeq;
    END;
    CLOSE room_cursor; DEALLOCATE room_cursor;

    CREATE TABLE #BedStatePlan (BedId INT PRIMARY KEY, Seq INT NOT NULL);
    ;WITH EmptyBeds AS (
        SELECT TOP (16) b.BedId, ROW_NUMBER() OVER (ORDER BY b.BedId DESC) Seq
        FROM yys.Beds b JOIN yys.Rooms r ON r.RoomId=b.RoomId
        WHERE b.Status=N'Available' AND r.IsActive=1 AND r.MaintenanceStatus=N'Operational'
          AND NOT EXISTS (SELECT 1 FROM yys.Placements p WHERE p.BedId=b.BedId AND p.EndDate IS NULL)
        ORDER BY b.BedId DESC
    ) INSERT #BedStatePlan SELECT BedId,Seq FROM EmptyBeds;
    DECLARE @BedId INT, @BedSeq INT, @BedStatus NVARCHAR(20);
    DECLARE bed_cursor CURSOR LOCAL FAST_FORWARD FOR SELECT BedId,Seq FROM #BedStatePlan ORDER BY Seq;
    OPEN bed_cursor; FETCH NEXT FROM bed_cursor INTO @BedId,@BedSeq;
    WHILE @@FETCH_STATUS=0
    BEGIN
        SET @BedStatus=CASE WHEN @BedSeq<=8 THEN N'Maintenance' ELSE N'OutOfService' END;
        EXEC yys.usp_SetBedState @BedId=@BedId,@Status=@BedStatus;
        FETCH NEXT FROM bed_cursor INTO @BedId,@BedSeq;
    END;
    CLOSE bed_cursor; DEALLOCATE bed_cursor;

    /* Distribute monthly fees across 12 months for all 450 students. */
    CREATE TABLE #BillingStudents (StudentId INT PRIMARY KEY, BillingOrdinal INT NOT NULL, IsDeparture BIT NOT NULL, IsGenerated BIT NOT NULL);
    INSERT #BillingStudents
    SELECT s.StudentId,
           ROW_NUMBER() OVER (ORDER BY CASE WHEN s.StudentNumber LIKE N'YYS26P6-%' THEN 1 ELSE 0 END, s.StudentNumber),
           CASE WHEN s.Status=N'Departed' OR x.SeedOrdinal BETWEEN 331 AND 370 THEN 1 ELSE 0 END,
           CASE WHEN x.StudentId IS NOT NULL THEN 1 ELSE 0 END
    FROM yys.Students s LEFT JOIN #SeedStudents x ON x.StudentId=s.StudentId
    WHERE s.StudentNumber LIKE N'YYS26%';
    IF (SELECT COUNT(*) FROM #BillingStudents)<>450 THROW 51403, 'Expected exactly 450 Phase 6 billing students.', 1;

    CREATE TABLE #InvoicePlan (
        StudentId INT NOT NULL, BillingOrdinal INT NOT NULL, IsDeparture BIT NOT NULL,
        MonthNumber INT NOT NULL, Amount DECIMAL(12,2) NOT NULL, FeeLabel NVARCHAR(240) NOT NULL,
        PRIMARY KEY(StudentId,MonthNumber)
    );
    ;WITH Months AS (SELECT MonthNumber FROM (VALUES (1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12)) m(MonthNumber))
    INSERT #InvoicePlan
    SELECT b.StudentId,b.BillingOrdinal,b.IsDeparture,m.MonthNumber,
           CONVERT(DECIMAL(12,2),3100+((b.BillingOrdinal*37+m.MonthNumber*113)%900)),
           CONCAT(N'P6 2026-',RIGHT(CONCAT(N'0',m.MonthNumber),2),N' accommodation fee')
    FROM #BillingStudents b CROSS JOIN Months m
    WHERE b.IsGenerated=1 OR m.MonthNumber<=10 OR m.MonthNumber=12;

    DECLARE @MonthlyFeeTypeId INT=(SELECT FeeTypeId FROM yys.FeeTypes WHERE Code=N'MONTHLY_DORM');
    INSERT yys.StudentFees(StudentId,FeeTypeId,Description,Amount,DueDate,PeriodStart,PeriodEnd)
    SELECT p.StudentId,@MonthlyFeeTypeId,p.FeeLabel,p.Amount,
           DATEFROMPARTS(2026,p.MonthNumber,5),DATEFROMPARTS(2026,p.MonthNumber,1),EOMONTH(DATEFROMPARTS(2026,p.MonthNumber,1))
    FROM #InvoicePlan p;

    CREATE TABLE #FeeMap (StudentFeeId BIGINT PRIMARY KEY, StudentId INT, BillingOrdinal INT, IsDeparture BIT, MonthNumber INT, Amount DECIMAL(12,2));
    INSERT #FeeMap
    SELECT sf.StudentFeeId,p.StudentId,p.BillingOrdinal,p.IsDeparture,p.MonthNumber,p.Amount
    FROM #InvoicePlan p JOIN yys.StudentFees sf ON sf.StudentId=p.StudentId AND sf.Description=p.FeeLabel
      AND sf.PeriodStart=DATEFROMPARTS(2026,p.MonthNumber,1);
    IF (SELECT COUNT(*) FROM #FeeMap)<>(SELECT COUNT(*) FROM #InvoicePlan) THROW 51404, 'Monthly invoice reconciliation failed.', 1;

    /* Paid months 1-6, realistic July partial payments, and full clearance for departing students. */
    CREATE TABLE #PaymentPlan (StudentFeeId BIGINT PRIMARY KEY, Amount DECIMAL(12,2), PaymentMonth INT, BillingOrdinal INT);
    INSERT #PaymentPlan
    SELECT StudentFeeId,
           CASE WHEN IsDeparture=1 OR MonthNumber<=6 THEN Amount ELSE CONVERT(DECIMAL(12,2),Amount/2) END,
           MonthNumber,BillingOrdinal
    FROM #FeeMap
    WHERE MonthNumber<=6 OR IsDeparture=1 OR (MonthNumber=7 AND BillingOrdinal%2=0);
    CREATE TABLE #InsertedPayments (PaymentId BIGINT NOT NULL, StudentFeeId BIGINT NOT NULL);
    INSERT yys.Payments(StudentFeeId,Amount,PaymentKind,PaymentMethod,ReceiptNumber,Note,PaidAtUtc)
        OUTPUT inserted.PaymentId,inserted.StudentFeeId INTO #InsertedPayments(PaymentId,StudentFeeId)
    SELECT p.StudentFeeId,p.Amount,N'Payment',
           CASE p.BillingOrdinal%4 WHEN 0 THEN N'BankTransfer' WHEN 1 THEN N'Card' WHEN 2 THEN N'Cash' ELSE N'Other' END,
           CONCAT(N'P6-',CONVERT(NVARCHAR(12),f.BillingOrdinal),N'-',RIGHT(CONCAT(N'00',p.PaymentMonth),2)),
           N'Synthetic Phase 6 payment ledger',DATEADD(DAY,2,CONVERT(DATETIME2(0),DATEFROMPARTS(2026,p.PaymentMonth,5)))
    FROM #PaymentPlan p JOIN #FeeMap f ON f.StudentFeeId=p.StudentFeeId;

    /* Ten corrected ledger entries demonstrate reversal linkage while keeping balances settled. */
    CREATE TABLE #ReversalPlan (OriginalPaymentId BIGINT PRIMARY KEY, StudentFeeId BIGINT, Amount DECIMAL(12,2), BillingOrdinal INT);
    INSERT #ReversalPlan
    SELECT TOP (10) ip.PaymentId,ip.StudentFeeId,fee.Amount,fee.BillingOrdinal
    FROM #InsertedPayments ip JOIN #FeeMap fee ON fee.StudentFeeId=ip.StudentFeeId
    WHERE fee.MonthNumber=1 AND fee.BillingOrdinal>60
    ORDER BY fee.BillingOrdinal;
    INSERT yys.Payments(StudentFeeId,Amount,PaymentKind,PaymentMethod,ReceiptNumber,ReversesPaymentId,Note,PaidAtUtc)
    SELECT StudentFeeId,Amount,N'Reversal',N'Other',CONCAT(N'P6-R-',BillingOrdinal),OriginalPaymentId,
           N'Synthetic correction; original entry retained',DATEADD(DAY,3,CONVERT(DATETIME2(0),'2026-01-05'))
    FROM #ReversalPlan;
    INSERT yys.Payments(StudentFeeId,Amount,PaymentKind,PaymentMethod,ReceiptNumber,Note,PaidAtUtc)
    SELECT StudentFeeId,Amount,N'Payment',N'BankTransfer',CONCAT(N'P6-X-',BillingOrdinal),
           N'Synthetic replacement after correction',DATEADD(DAY,4,CONVERT(DATETIME2(0),'2026-01-05'))
    FROM #ReversalPlan;

    /* Add 292 distinct, valid leave scenarios to the eight starter requests. */
    ;WITH LeavePlan AS (
        SELECT x.SeedOrdinal,x.StudentId,
               CASE WHEN x.SeedOrdinal<=60 THEN N'Pending'
                    WHEN x.SeedOrdinal<=120 THEN N'Approved'
                    WHEN x.SeedOrdinal<=170 THEN N'Rejected'
                    WHEN x.SeedOrdinal<=200 THEN N'Cancelled' ELSE N'Completed' END Status,
               CASE WHEN x.SeedOrdinal<=120 OR x.SeedOrdinal BETWEEN 171 AND 200
                    THEN DATEADD(DAY,10+(x.SeedOrdinal%20),@AnchorUtc)
                    ELSE DATEADD(DAY,-50+(x.SeedOrdinal%15),@AnchorUtc) END StartsAtUtc
        FROM #SeedStudents x WHERE x.SeedOrdinal<=292
    )
    INSERT yys.LeaveRequests(StudentId,StartsAtUtc,EndsAtUtc,Reason,Status,ReviewedAtUtc,ReviewNote)
    SELECT StudentId,StartsAtUtc,DATEADD(HOUR,48,StartsAtUtc),
           CASE SeedOrdinal%4 WHEN 0 THEN N'Family visit' WHEN 1 THEN N'Weekend leave' WHEN 2 THEN N'Academic event' ELSE N'Personal appointment' END,
           Status,
           CASE WHEN Status IN(N'Approved',N'Rejected',N'Completed') THEN DATEADD(DAY,-2,StartsAtUtc) ELSE NULL END,
           CASE Status WHEN N'Approved' THEN N'Synthetic approval' WHEN N'Rejected' THEN N'Synthetic review' WHEN N'Completed' THEN N'Synthetic completed leave' ELSE NULL END
    FROM LeavePlan;

    /* Assign 280 active residents and 40 future departures through the validated placement procedure. */
    DECLARE @PlaceSeq INT=1,@SeedOrdinal INT,@DestinationBedId INT,@PlacementId BIGINT,@PlacementStartDate DATE;
    SET @PlacementStartDate=DATEADD(DAY,-240,@AnchorDate);
    WHILE @PlaceSeq<=320
    BEGIN
        SET @SeedOrdinal=CASE WHEN @PlaceSeq<=280 THEN @PlaceSeq ELSE 331+(@PlaceSeq-281) END;
        SELECT @StudentId=StudentId FROM #SeedStudents WHERE SeedOrdinal=@SeedOrdinal;
        SET @DestinationBedId=NULL;
        SELECT TOP (1) @DestinationBedId=b.BedId
        FROM yys.Beds b JOIN yys.Rooms r ON r.RoomId=b.RoomId
        WHERE b.Status=N'Available' AND r.IsActive=1 AND r.MaintenanceStatus=N'Operational'
          AND NOT EXISTS(SELECT 1 FROM yys.Placements p WHERE p.BedId=b.BedId AND p.EndDate IS NULL)
        ORDER BY b.BedId;
        IF @DestinationBedId IS NULL THROW 51405, 'Not enough serviceable beds for planned placements.', 1;
        EXEC yys.usp_AssignStudentToBed @StudentId=@StudentId,@BedId=@DestinationBedId,
             @StartDate=@PlacementStartDate,@PlacementId=@PlacementId OUTPUT;
        SET @PlaceSeq+=1;
    END;

    /* 100 transfers exercise historical placement creation while preserving one active bed per resident. */
    DECLARE @TransferNo INT=1,@NewPlacementId BIGINT,@TransferDate DATE;
    WHILE @TransferNo<=100
    BEGIN
        SELECT @StudentId=StudentId FROM #SeedStudents WHERE SeedOrdinal=@TransferNo;
        SET @DestinationBedId=NULL;
        SELECT TOP (1) @DestinationBedId=b.BedId
        FROM yys.Beds b JOIN yys.Rooms r ON r.RoomId=b.RoomId
        WHERE b.Status=N'Available' AND r.IsActive=1 AND r.MaintenanceStatus=N'Operational'
          AND NOT EXISTS(SELECT 1 FROM yys.Placements p WHERE p.BedId=b.BedId AND p.EndDate IS NULL)
        ORDER BY b.BedId;
        IF @DestinationBedId IS NULL THROW 51409, 'Not enough serviceable beds for planned transfers.', 1;
        SET @TransferDate=DATEADD(DAY,-120+@TransferNo,@AnchorDate);
        EXEC yys.usp_TransferStudent @StudentId=@StudentId,@DestinationBedId=@DestinationBedId,
             @Reason=N'Synthetic Phase 6 transfer',@EffectiveDate=@TransferDate,
             @NewPlacementId=@NewPlacementId OUTPUT;
        SET @TransferNo+=1;
    END;

    /* Process 40 departures only after all their invoices have been paid and no leave is open. */
    DECLARE @DepartOrdinal INT=331,@DepartureId BIGINT,@DepartedAtUtc DATETIME2(0);
    SET @DepartedAtUtc=DATEADD(DAY,-1,@AnchorUtc);
    WHILE @DepartOrdinal<=370
    BEGIN
        SELECT @StudentId=StudentId FROM #SeedStudents WHERE SeedOrdinal=@DepartOrdinal;
        EXEC yys.usp_ProcessDeparture @StudentId=@StudentId,@DepartedAtUtc=@DepartedAtUtc,
             @Reason=N'Synthetic end-of-term departure',@ProcessedByUserId=NULL,@DepartureId=@DepartureId OUTPUT;
        SET @DepartOrdinal+=1;
    END;

    /* Exactly 10,000 alternating access events across the generated student cohort. */
    ;WITH EventNumbers AS (SELECT EventNo FROM (VALUES
      (1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12),(13),(14),(15),(16),(17),(18),(19),(20),(21),(22),(23),(24),(25),(26)) e(EventNo))
    INSERT yys.AccessLogs(StudentId,EventType,OccurredAtUtc,Note)
    SELECT s.StudentId,CASE WHEN e.EventNo%2=1 THEN N'Entry' ELSE N'Exit' END,
           DATEADD(MINUTE,(e.EventNo-1)*240,DATEADD(DAY,-100,@AnchorUtc)),
           N'Synthetic Phase 6 access event'
    FROM #SeedStudents s CROSS JOIN EventNumbers e
    WHERE e.EventNo<=CASE WHEN s.SeedOrdinal<=250 THEN 26 ELSE 25 END;

    /* Assert final target counts and ledger/occupancy invariants before commit. */
    IF (SELECT COUNT(*) FROM yys.Dormitories)<>2 OR (SELECT COUNT(*) FROM yys.Buildings)<>6
       OR (SELECT COUNT(*) FROM yys.Floors)<>24 OR (SELECT COUNT(*) FROM yys.Rooms)<>144
       OR (SELECT COUNT(*) FROM yys.Beds)<>576 OR (SELECT COUNT(*) FROM yys.Students)<>450
       OR (SELECT COUNT(*) FROM yys.Employees)<>30
       OR (SELECT COUNT(*) FROM yys.LeaveRequests)<>300
       OR (SELECT COUNT(*) FROM yys.AccessLogs)<10000
       OR (SELECT COUNT(*) FROM yys.RoomTransfers)<100
       OR (SELECT COUNT(*) FROM yys.Placements WHERE EndDate IS NULL)<>330
       OR (SELECT COUNT(*) FROM yys.Payments)<2500
        THROW 51406, 'Phase 6 realistic dataset postcondition failed; rolling back.', 1;
    IF EXISTS (SELECT 1 FROM yys.vw_StudentBalances WHERE StudentId IN(SELECT StudentId FROM #SeedStudents WHERE SeedOrdinal BETWEEN 331 AND 370) AND Balance>0)
        THROW 51407, 'A generated departure has an unpaid balance; rolling back.', 1;
    IF EXISTS (SELECT 1 FROM yys.Placements p GROUP BY p.StudentId HAVING SUM(CASE WHEN p.EndDate IS NULL THEN 1 ELSE 0 END)>1)
        THROW 51408, 'Multiple active placements found; rolling back.', 1;

    COMMIT TRANSACTION;
    SELECT N'YYS_Demo_Realistic' TargetDatabase,1 SeedVersion,
      (SELECT COUNT(*) FROM yys.Dormitories) Dormitories,
      (SELECT COUNT(*) FROM yys.Buildings) Buildings,
      (SELECT COUNT(*) FROM yys.Floors) Floors,
      (SELECT COUNT(*) FROM yys.Rooms) Rooms,
      (SELECT COUNT(*) FROM yys.Beds) Beds,
      (SELECT COUNT(*) FROM yys.Students) Students,
      (SELECT COUNT(*) FROM yys.Employees) Employees,
      (SELECT COUNT(*) FROM yys.StudentFees) Fees,
      (SELECT COUNT(*) FROM yys.Payments) Payments,
      (SELECT COUNT(*) FROM yys.LeaveRequests) Leaves,
      (SELECT COUNT(*) FROM yys.AccessLogs) AccessLogs,
      (SELECT COUNT(*) FROM yys.RoomTransfers) Transfers,
      (SELECT COUNT(*) FROM yys.Placements WHERE EndDate IS NULL) ActivePlacements;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
