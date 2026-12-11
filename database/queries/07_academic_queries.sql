USE YurtYonetimSistemi;
GO
-- Sorgu 01 — Etkin sakinler
-- Açıklama: Yatak hiyerarşisiyle birlikte yurtta kalan öğrencileri listeler.
-- Gereksinim: Müdürlük, öğrenciye ayrılmış güncel yatağı görür.
-- Beklenen sonuç: Öğrenci, yurt, bina, kat, oda ve yatak bilgisi.
SELECT StudentNumber, FirstName, LastName, DormitoryName, BuildingName, FloorNumber, RoomNumber, BedLabel
FROM yys.vw_ActiveResidents
ORDER BY DormitoryName, BuildingName, FloorNumber, RoomNumber, StudentNumber;
GO
-- Sorgu 02 — Bina doluluk özeti
-- Açıklama: Her binanın yatak doluluk oranını hesaplar.
-- Gereksinim: Kaynak planlama için bina kapasitesi izlenir.
-- Beklenen sonuç: Kapasite, dolu/boş yatak ve yüzde.
SELECT DormitoryName, BuildingName, SUM(OperationalBeds) AS Capacity,
       SUM(OccupiedBeds) AS Occupied, SUM(AvailableBeds) AS Available,
       CAST(100.0 * SUM(OccupiedBeds) / NULLIF(SUM(OperationalBeds), 0) AS DECIMAL(5,2)) AS OccupancyPercent
FROM yys.vw_RoomOccupancy
GROUP BY DormitoryName, BuildingName
ORDER BY OccupancyPercent DESC;
GO
-- Sorgu 03 — Yüksek doluluklu odalar
-- Açıklama: Doluluk oranı yüzde 75'i aşan odaları bulur.
-- Gereksinim: Yoğun odalarda planlama ve bakım kararı alınır.
-- Beklenen sonuç: En az bir dolu yatağı olan ve yüzde 75 üzerindeki odalar.
SELECT DormitoryName, BuildingName, FloorNumber, RoomNumber, OperationalBeds, OccupiedBeds, OccupancyPercent
FROM yys.vw_RoomOccupancy
GROUP BY DormitoryName, BuildingName, FloorNumber, RoomNumber, OperationalBeds, OccupiedBeds, OccupancyPercent
HAVING OccupancyPercent > 75
ORDER BY OccupancyPercent DESC;
GO
-- Sorgu 04 — Boş yataklar
-- Açıklama: Operasyonel ve etkin ataması bulunmayan yatakları gösterir.
-- Gereksinim: Yeni yerleştirme için uygun yatak seçilir.
-- Beklenen sonuç: Oda ve bina hiyerarşisiyle müsait yataklar.
SELECT DormitoryName, BuildingName, FloorNumber, RoomNumber, BedLabel
FROM yys.vw_AvailableBeds
ORDER BY DormitoryName, BuildingName, FloorNumber, RoomNumber, BedLabel;
GO
-- Sorgu 05 — Yerleşimi olmayan öğrenciler
-- Açıklama: Aktif öğrencileri güncel yerleşimle LEFT JOIN yapar.
-- Gereksinim: Yatak ataması bekleyen öğrenciler bulunur.
-- Beklenen sonuç: Aktif olup etkin yerleşimi olmayan öğrenciler.
SELECT s.StudentNumber, s.FirstName, s.LastName, s.Email
FROM yys.Students s
LEFT JOIN yys.Placements p ON p.StudentId = s.StudentId AND p.EndDate IS NULL
WHERE s.Status = N'Active' AND p.PlacementId IS NULL
ORDER BY s.LastName, s.FirstName;
GO
-- Sorgu 06 — Ücret türüne göre ortalama tutar
-- Açıklama: Ortalama, en düşük ve en yüksek ücretleri karşılaştırır.
-- Gereksinim: Muhasebe, ücret tanımlarını analiz eder.
-- Beklenen sonuç: En az bir ücreti bulunan türler.
SELECT ft.NameTr, COUNT(*) AS FeeCount, AVG(sf.Amount) AS AverageAmount,
       MIN(sf.Amount) AS MinimumAmount, MAX(sf.Amount) AS MaximumAmount
FROM yys.FeeTypes ft
JOIN yys.StudentFees sf ON sf.FeeTypeId = ft.FeeTypeId
GROUP BY ft.NameTr
ORDER BY AverageAmount DESC;
GO
-- Sorgu 07 — Öğrenci bazında açık borç
-- Açıklama: Ödenmemiş ücret bakiyelerini listeler.
-- Gereksinim: Muhasebe tahsilat takibi yapar.
-- Beklenen sonuç: Pozitif bakiye taşıyan fatura/ücret kayıtları.
SELECT StudentNumber, FirstName, LastName, FeeType, Description, DueDate, Amount, AmountPaid, Balance, BalanceStatus
FROM yys.vw_StudentBalances
WHERE Balance > 0
ORDER BY DueDate, LastName, FirstName;
GO
-- Sorgu 08 — Vadesi geçmiş toplam alacak
-- Açıklama: Alt sorguyla vadesi geçmiş ve bakiyesi kalan ücretleri toplar.
-- Gereksinim: Gecikmiş tahsilat büyüklüğü ölçülür.
-- Beklenen sonuç: Tek bir toplam TRY tutarı.
SELECT COALESCE(SUM(Balance), 0) AS OverdueBalance
FROM yys.vw_StudentBalances
WHERE DueDate < CONVERT(DATE, SYSUTCDATETIME())
  AND StudentFeeId IN (SELECT StudentFeeId FROM yys.vw_StudentBalances WHERE Balance > 0);
GO
-- Sorgu 09 — Aylık tahsilat
-- Açıklama: Tahsilat ve ters kayıtları ay bazında netleştirir.
-- Gereksinim: Aylık gelir raporu hazırlanır.
-- Beklenen sonuç: Ay, net gelir, fiş ve ters kayıt adedi.
SELECT RevenueMonth, NetRevenue, ReceiptCount, ReversalCount
FROM yys.vw_MonthlyRevenue
ORDER BY RevenueMonth DESC;
GO
-- Sorgu 10 — En yüksek net tahsilatı yapan öğrenciler
-- Açıklama: Ödeme ve ters kayıt hareketlerini öğrenci bazında toplar.
-- Gereksinim: Muhasebe öğrenci tahsilat dökümü alır.
-- Beklenen sonuç: Net tahsilata göre sıralı öğrenciler.
SELECT s.StudentNumber, s.FirstName, s.LastName,
       SUM(CASE WHEN pay.PaymentKind = N'Payment' THEN pay.Amount ELSE -pay.Amount END) AS NetCollected
FROM yys.Students s
JOIN yys.StudentFees sf ON sf.StudentId = s.StudentId
JOIN yys.Payments pay ON pay.StudentFeeId = sf.StudentFeeId
GROUP BY s.StudentNumber, s.FirstName, s.LastName
ORDER BY NetCollected DESC;
GO
-- Sorgu 11 — Oda değişikliği geçmişi
-- Açıklama: Eski ve yeni yatak yerleşimini birlikte gösterir.
-- Gereksinim: Yerleşim geçmişi ve işlem nedeni incelenir.
-- Beklenen sonuç: Öğrenci, eski/yeni oda, yatak, tarih ve gerekçe.
SELECT s.StudentNumber, s.FirstName, s.LastName,
       oldRoom.RoomNumber AS PreviousRoom, oldBed.BedLabel AS PreviousBed,
       newRoom.RoomNumber AS NewRoom, newBed.BedLabel AS NewBed,
       t.TransferredAtUtc, t.Reason
FROM yys.RoomTransfers t
JOIN yys.Students s ON s.StudentId = t.StudentId
JOIN yys.Placements oldp ON oldp.PlacementId = t.FromPlacementId
JOIN yys.Beds oldBed ON oldBed.BedId = oldp.BedId
JOIN yys.Rooms oldRoom ON oldRoom.RoomId = oldBed.RoomId
JOIN yys.Placements newp ON newp.PlacementId = t.ToPlacementId
JOIN yys.Beds newBed ON newBed.BedId = newp.BedId
JOIN yys.Rooms newRoom ON newRoom.RoomId = newBed.RoomId
ORDER BY t.TransferredAtUtc DESC;
GO
-- Sorgu 12 — İzin bekleyen işlemler
-- Açıklama: Bekleyen izinleri öğrenci ve tarihle listeler.
-- Gereksinim: Yetkili personelin karar kuyruğu gösterilir.
-- Beklenen sonuç: Pending durumundaki başvurular.
SELECT lr.LeaveRequestId, s.StudentNumber, s.FirstName, s.LastName,
       lr.StartsAtUtc, lr.EndsAtUtc, lr.Reason
FROM yys.LeaveRequests lr
JOIN yys.Students s ON s.StudentId = lr.StudentId
WHERE lr.Status = N'Pending'
ORDER BY lr.StartsAtUtc, s.LastName;
GO
-- Sorgu 13 — Öğrenci izin geçmişi
-- Açıklama: Öğrenci başına izin sayısını ve ilk/son talep tarihini verir.
-- Gereksinim: Öğrenci detayında izin geçmişi özetlenir.
-- Beklenen sonuç: İzin bulunan öğrenciler için sayım ve tarih aralığı.
SELECT s.StudentNumber, s.FirstName, s.LastName, COUNT(lr.LeaveRequestId) AS LeaveCount,
       MIN(lr.StartsAtUtc) AS FirstLeave, MAX(lr.EndsAtUtc) AS LastLeave
FROM yys.Students s
JOIN yys.LeaveRequests lr ON lr.StudentId = s.StudentId
GROUP BY s.StudentNumber, s.FirstName, s.LastName
ORDER BY LeaveCount DESC;
GO
-- Sorgu 14 — Bugünkü giriş/çıkış hareketleri
-- Açıklama: Güvenlik masası için bugünkü olayları listeler.
-- Gereksinim: Güncel öğrenci hareketleri aranır.
-- Beklenen sonuç: Öğrenci, olay türü ve UTC zamanı.
SELECT s.StudentNumber, s.FirstName, s.LastName, a.EventType, a.OccurredAtUtc
FROM yys.AccessLogs a
JOIN yys.Students s ON s.StudentId = a.StudentId
WHERE a.OccurredAtUtc >= CONVERT(DATE, SYSUTCDATETIME())
  AND a.OccurredAtUtc < DATEADD(DAY, 1, CONVERT(DATE, SYSUTCDATETIME()))
ORDER BY a.OccurredAtUtc DESC;
GO
-- Sorgu 15 — Personel ve güncel görev sayısı
-- Açıklama: Aktif personelin görev yaptığı yurt sayısını sayar.
-- Gereksinim: Yönetici vardiya kapsamını gözden geçirir.
-- Beklenen sonuç: Etkin görevi olmayan personel için sıfır görev de görünür.
SELECT e.EmployeeNumber, e.FirstName, e.LastName, p.NameTr AS PositionName,
       COUNT(ea.EmployeeAssignmentId) AS ActiveAssignments
FROM yys.Employees e
JOIN yys.Positions p ON p.PositionId = e.PositionId
LEFT JOIN yys.EmployeeAssignments ea ON ea.EmployeeId = e.EmployeeId AND ea.EndsOn IS NULL
WHERE e.EmploymentStatus = N'Active'
GROUP BY e.EmployeeNumber, e.FirstName, e.LastName, p.NameTr
ORDER BY ActiveAssignments DESC, e.LastName;
GO
-- Sorgu 16 — İki veya daha fazla ücret kaydı olan öğrenciler
-- Açıklama: Gruplama sonrası HAVING ile öğrenci hesapları süzülür.
-- Gereksinim: Çok kalemli hesaplar gözden geçirilir.
-- Beklenen sonuç: En az iki ücret kaydı olan öğrenciler.
SELECT s.StudentNumber, s.FirstName, s.LastName, COUNT(sf.StudentFeeId) AS FeeCount,
       SUM(sf.Amount) AS TotalBilled
FROM yys.Students s
JOIN yys.StudentFees sf ON sf.StudentId = s.StudentId
GROUP BY s.StudentNumber, s.FirstName, s.LastName
HAVING COUNT(sf.StudentFeeId) >= 2
ORDER BY TotalBilled DESC;
GO
-- Sorgu 17 — Ayrılan öğrenciler
-- Açıklama: Ayrılma kaydı ile öğrenci ve son yatak yerleşimini birleştirir.
-- Gereksinim: İdari ayrılış raporu oluşturulur.
-- Beklenen sonuç: Ayrılma tarihi, neden ve kapanan son oda/yatak.
SELECT s.StudentNumber, s.FirstName, s.LastName, d.DepartedAtUtc, d.Reason,
       r.RoomNumber, bed.BedLabel
FROM yys.Departures d
JOIN yys.Students s ON s.StudentId = d.StudentId
LEFT JOIN yys.Placements p ON p.PlacementId = d.PlacementId
LEFT JOIN yys.Beds bed ON bed.BedId = p.BedId
LEFT JOIN yys.Rooms r ON r.RoomId = bed.RoomId
ORDER BY d.DepartedAtUtc DESC;
GO
-- Sorgu 18 — Öğrenci ödeme hareketi
-- Açıklama: Bir öğrencinin tüm ücret ve ödeme defterini listeler.
-- Gereksinim: Muhasebe öğrenci hesap ekstresi oluşturur.
-- Beklenen sonuç: Her ödeme/ters kayıt için tarih, fiş, tür ve tutar.
DECLARE @StudentNumber NVARCHAR(24) = N'YYS260001';
SELECT s.StudentNumber, sf.Description, pay.PaidAtUtc, pay.ReceiptNumber,
       pay.PaymentKind, pay.Amount,
       CASE WHEN pay.PaymentKind = N'Payment' THEN pay.Amount ELSE -pay.Amount END AS SignedAmount
FROM yys.Students s
JOIN yys.StudentFees sf ON sf.StudentId = s.StudentId
JOIN yys.Payments pay ON pay.StudentFeeId = sf.StudentFeeId
WHERE s.StudentNumber = @StudentNumber
ORDER BY pay.PaidAtUtc DESC;
GO

