# Veri Sözlüğü

| Varlık | Sorumluluk | Temel ilişkiler |
|---|---|---|
| Universities, Departments | Üniversite ve akademik bölüm sözlüğü | Departments → Universities; Students → both |
| Students | Öğrenci kimliği, iletişim, akademik bağ ve durum | Placements, fees, leaves, movements, departure |
| Dormitories, Buildings, Floors, Rooms, Beds | Yurt fiziksel hiyerarşisi ve yatak durumu | Dormitory → Building → Floor → Room → Bed |
| RoomTypes | Oda sınıflandırması | Rooms → RoomTypes |
| Placements, RoomTransfers | Güncel ve tarihsel yatak atamaları, transfer zinciri | Student/Bed; transfer links old and new placements |
| FeeTypes, StudentFees, Payments | Ücret tanımları ve değiştirilemez ödeme/ters kayıt defteri | Fee → Student; Payment → Fee; reversal → original payment |
| LeaveRequests, AccessLogs | İzin onayı ve giriş/çıkış olayları | Student; reviewer/recorder → Users |
| Positions, Employees, EmployeeAssignments | Personel ve görev geçmişi | Employee → Position; assignment → Dormitory |
| Departures | Yurttan ayrılma geçmişi | Student; final Placement; processor |
| Users, Roles, UserRoles | Kimlik ve rol eşlemesi | User ↔ Role; optional Student account |
| AuditLogs, SystemSettings | İşlem denetimi ve sistem yapılandırması | Audit actor / settings updater → Users |

Sütunlar İngilizce teknik adlandırma kullanır. Kişisel kayıtlar tarihsel raporlama için fiziksel olarak silinmez; ilişkili yabancı anahtarlar varsayılan olarak silmeyi kısıtlar. Ödeme düzeltmesi yeni ters kayıtla yapılır. Oda doluluğu yerleşim ve yatak kayıtlarından hesaplanır, sayaç saklanmaz.

