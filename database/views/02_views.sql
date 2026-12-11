USE YurtYonetimSistemi;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER VIEW yys.vw_ActiveResidents
AS
SELECT s.StudentId, s.StudentNumber, s.FirstName, s.LastName, s.Email,
       d.Name AS DormitoryName, b.Name AS BuildingName, f.FloorNumber,
       r.RoomNumber, bed.BedLabel, p.PlacementId, p.StartDate
FROM yys.Placements p
JOIN yys.Students s ON s.StudentId = p.StudentId
JOIN yys.Beds bed ON bed.BedId = p.BedId
JOIN yys.Rooms r ON r.RoomId = bed.RoomId
JOIN yys.Floors f ON f.FloorId = r.FloorId
JOIN yys.Buildings b ON b.BuildingId = f.BuildingId
JOIN yys.Dormitories d ON d.DormitoryId = b.DormitoryId
WHERE p.EndDate IS NULL;
GO
CREATE OR ALTER VIEW yys.vw_RoomOccupancy
AS
SELECT r.RoomId, d.DormitoryId, d.Name AS DormitoryName, b.BuildingId, b.Name AS BuildingName,
       f.FloorId, f.FloorNumber, r.RoomNumber, rt.Name AS RoomType,
       SUM(CASE WHEN bed.Status = N'Available' THEN 1 ELSE 0 END) AS OperationalBeds,
       SUM(CASE WHEN bed.Status = N'Available' AND p.PlacementId IS NOT NULL THEN 1 ELSE 0 END) AS OccupiedBeds,
       SUM(CASE WHEN bed.Status = N'Available' AND p.PlacementId IS NULL THEN 1 ELSE 0 END) AS AvailableBeds,
       CAST(100.0 * SUM(CASE WHEN bed.Status = N'Available' AND p.PlacementId IS NOT NULL THEN 1 ELSE 0 END)
          / NULLIF(SUM(CASE WHEN bed.Status = N'Available' THEN 1 ELSE 0 END), 0) AS DECIMAL(5,2)) AS OccupancyPercent
FROM yys.Rooms r
JOIN yys.RoomTypes rt ON rt.RoomTypeId = r.RoomTypeId
JOIN yys.Floors f ON f.FloorId = r.FloorId
JOIN yys.Buildings b ON b.BuildingId = f.BuildingId
JOIN yys.Dormitories d ON d.DormitoryId = b.DormitoryId
LEFT JOIN yys.Beds bed ON bed.RoomId = r.RoomId
LEFT JOIN yys.Placements p ON p.BedId = bed.BedId AND p.EndDate IS NULL
WHERE r.IsActive = 1 AND r.MaintenanceStatus = N'Operational'
GROUP BY r.RoomId, d.DormitoryId, d.Name, b.BuildingId, b.Name,
         f.FloorId, f.FloorNumber, r.RoomNumber, rt.Name;
GO
CREATE OR ALTER VIEW yys.vw_AvailableBeds
AS
SELECT bed.BedId, bed.BedLabel, r.RoomId, r.RoomNumber, f.FloorNumber,
       b.BuildingId, b.Name AS BuildingName, d.DormitoryId, d.Name AS DormitoryName,
       rt.Name AS RoomType
FROM yys.Beds bed
JOIN yys.Rooms r ON r.RoomId = bed.RoomId
JOIN yys.RoomTypes rt ON rt.RoomTypeId = r.RoomTypeId
JOIN yys.Floors f ON f.FloorId = r.FloorId
JOIN yys.Buildings b ON b.BuildingId = f.BuildingId
JOIN yys.Dormitories d ON d.DormitoryId = b.DormitoryId
WHERE bed.Status = N'Available' AND r.IsActive = 1 AND r.MaintenanceStatus = N'Operational'
  AND NOT EXISTS (SELECT 1 FROM yys.Placements p WHERE p.BedId = bed.BedId AND p.EndDate IS NULL);
GO
CREATE OR ALTER VIEW yys.vw_StudentBalances
AS
SELECT sf.StudentFeeId, sf.StudentId, s.StudentNumber, s.FirstName, s.LastName,
       ft.NameTr AS FeeType, sf.Description, sf.Amount, sf.DueDate,
       COALESCE(SUM(CASE WHEN pay.PaymentKind = N'Payment' THEN pay.Amount
                         WHEN pay.PaymentKind = N'Reversal' THEN -pay.Amount ELSE 0 END), 0) AS AmountPaid,
       sf.Amount - COALESCE(SUM(CASE WHEN pay.PaymentKind = N'Payment' THEN pay.Amount
                                     WHEN pay.PaymentKind = N'Reversal' THEN -pay.Amount ELSE 0 END), 0) AS Balance,
       CASE WHEN sf.Amount - COALESCE(SUM(CASE WHEN pay.PaymentKind = N'Payment' THEN pay.Amount
                                               WHEN pay.PaymentKind = N'Reversal' THEN -pay.Amount ELSE 0 END), 0) <= 0
            THEN N'Paid'
            WHEN sf.DueDate < CONVERT(DATE, SYSUTCDATETIME()) THEN N'Overdue'
            ELSE N'Open' END AS BalanceStatus
FROM yys.StudentFees sf
JOIN yys.Students s ON s.StudentId = sf.StudentId
JOIN yys.FeeTypes ft ON ft.FeeTypeId = sf.FeeTypeId
LEFT JOIN yys.Payments pay ON pay.StudentFeeId = sf.StudentFeeId
GROUP BY sf.StudentFeeId, sf.StudentId, s.StudentNumber, s.FirstName, s.LastName,
         ft.NameTr, sf.Description, sf.Amount, sf.DueDate;
GO
CREATE OR ALTER VIEW yys.vw_MonthlyRevenue
AS
SELECT DATEFROMPARTS(YEAR(PaidAtUtc), MONTH(PaidAtUtc), 1) AS RevenueMonth,
       SUM(CASE WHEN PaymentKind = N'Payment' THEN Amount ELSE -Amount END) AS NetRevenue,
       COUNT_BIG(CASE WHEN PaymentKind = N'Payment' THEN 1 END) AS ReceiptCount,
       COUNT_BIG(CASE WHEN PaymentKind = N'Reversal' THEN 1 END) AS ReversalCount
FROM yys.Payments
GROUP BY DATEFROMPARTS(YEAR(PaidAtUtc), MONTH(PaidAtUtc), 1);
GO

