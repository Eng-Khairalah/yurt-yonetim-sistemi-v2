# Yurt Yönetim Sistemi — Proje Raporu

**Ders bağlamı:** Veritabanı ve yazılım mühendisliği  
**Sistem:** Yurt Yönetim Sistemi (YYS)  
**Dil:** Uygulama arayüzü Türkçe; kaynak kodu ve teknik nesne adları İngilizce

Bu rapor, kaynak kodu ve yerel SQL Server üzerinde gerçekten çalıştırılan doğrulamaları tanımlar. Phase 3 bulguları, [nihai kabul raporu](../../FINAL_ACCEPTANCE_REPORT.md), [akademik şartname traceability matrisi](../acceptance/academic-traceability.md), [trigger matrisi](../acceptance/trigger-verification-matrix.md), [procedure matrisi](../acceptance/procedure-verification-matrix.md) ve [tarayıcı UAT sonuçlarında](../acceptance/browser-uat-results.md) ayrıntılandırılır. Teslim eşlemesi [SUBMISSION_CHECKLIST.md](../../SUBMISSION_CHECKLIST.md) içindedir.

## 1. Giriş

Yurt işletmeleri öğrenci kayıtlarını, oda ve yatak kapasitesini, ücret tahsilatını, izinleri, günlük giriş çıkış hareketlerini ve ayrılış işlemlerini birlikte izlemelidir. Bu veriler ayrı tablolar veya elektronik tablolar arasında tutulduğunda tutarsızlık, çakışan yatak ataması ve kaybolan işlem geçmişi riski oluşur. YYS bu akışları tek, rol kontrollü bir çalışma alanında toplar.

## 2. Projenin Amacı ve Kapsamı

Amaç, yurt operasyonlarının ana kayıt ve iş kurallarını ilişkisel bir veritabanı üzerinde çalışan web uygulamasıyla yönetmektir. Kapsamda öğrenci ve portal hesabı, yurt hiyerarşisi, oda/yatak ve yerleştirme, transfer, ücret ve ödeme defteri, ters kayıt, izin, giriş çıkış, çalışan, ayrılış, rapor, kullanıcı/rol, sistem ayarı ve denetim geçmişi bulunur.

Gerçek çevrimiçi ödeme işleme, SMS/e-posta gönderimi, dış kimlik sağlayıcısı, dağıtık kampüs kurulumu ve üretim barındırma bu sürümde yer almaz.

## 3. Sistem Gereksinimleri

### İşlevsel gereksinimler

- Kullanıcı giriş/çıkışı, parola değişikliği ve altı rol için izin kontrolü.
- Öğrenci arama, sayfalama, kayıt/düzenleme, durum ve birleşik profil/geçmiş.
- Yurt → bina → kat → oda → yatak kataloğu ve bakım durumları.
- Uygun öğrenci/yatak için atama ve transfer; işlem geçmişinin korunması.
- Ücret tahakkuku, kısmi/tam tahsilat, bakiye, makbuz ve yetkili ters kayıt.
- İzin başvurusu/değerlendirmesi/iptali; giriş/çıkış; personel görevi; mali kurallı ayrılış.
- Doluluk, günlük finans, denetim ve operasyon raporları; yönetici ayarları.

### Kalite gereksinimleri

Türkçe metin ve `tr-TR` biçimlendirme, masaüstü/telefon uyumu, erişilebilir odak göstergeleri, açık/koyu tema, sunucu tarafında arama ve sayfalama, bekleme/boş/hata geri bildirimi, parametreli SQL, cookie oturumu ve CSRF doğrulaması uygulanır.

## 4. İş Kuralları

1. Bir öğrencinin en fazla bir etkin yatak ataması; bir yatağın en fazla bir etkin öğrencisi olabilir.
2. Atama yalnız etkin öğrenciye ve etkin/operasyonel, boş yatağa yapılır.
3. Oda kapasitesi yatak kayıtlarından hesaplanır; ayrıca sayaç tutulmaz.
4. Transfer eski atamayı kapatır, yenisini ve transfer kaydını tek transaction içinde ekler.
5. Ücret ve ödeme tutarları `DECIMAL`; tutar pozitif olmalı ve aşırı tahsilat reddedilmelidir.
6. Ödeme geçmişi güncellenmez/silinmez. Düzeltme, kaynağa bağlı tek bir ters kayıt ekler.
7. İzin aralığı geçerli olmalı; çakışan bekleyen/onaylı izin ve ayar sınırını aşan süre reddedilir.
8. Giriş/çıkış olayları sırayla değişmelidir; arka arkaya aynı olay reddedilir.
9. Ayrılış işlemi açık bakiye politikasını uygular, yatak atamasını kapatır ve geçmişi korur.
10. Ayrılmış öğrenci tekrar aktifleştirilemez; öğrenci portalı yalnız etkin ve bağlı kayıt için oturum açabilir.
11. Kullanıcı parolası, token veya gereksiz kişisel veri denetim özetlerine yazılmaz.

## 5. Sistem Mimarisi

YYS, ayrı dağıtılmayan bir modüler monolittir. ASP.NET Core API, uygulama sözleşmeleri, alan kuralları ve Dapper altyapısına ayrılmıştır. SQL Server, ilişkisel kısıtlar ile çok kayıtlı kritik iş kurallarının nihai otoritesidir. Tarayıcı API ile JSON ve cookie tabanlı oturum üzerinden haberleşir.

Düzenlenebilir Mermaid kaynağı: [architecture.mmd](../diagrams/architecture.mmd). Veri ilişkileri için [ER diyagramı](../diagrams/erd.mmd) kullanılır.

```mermaid
flowchart LR
    Browser[React 19 + TypeScript + Vite]
    API[ASP.NET Core .NET 10 API]
    App[Application contracts]
    Domain[Domain rules]
    Infra[Dapper SQL infrastructure]
    SQL[(SQL Server · yys schema)]

    Browser -->|HTTPS · JSON · HTTP-only cookie · CSRF header| API
    API --> App
    API --> Infra
    API --> Domain
    Infra --> App
    Infra -->|parameterized queries · stored procedures| SQL

    SQL --> Tables[25 normalized tables]
    SQL --> Views[5 reporting views]
    SQL --> Procedures[Transactional procedures]
    SQL --> Triggers[Integrity and audit triggers]
```

## 6. Veritabanı Tasarımı

SQL Server 2025 Express üzerindeki ayrı `YYS_Phase2_Verification_20261211_02` veritabanında `yys` şeması altında 25 tablo doğrulandı. Metadata sorgusu 36 foreign key, 18 CHECK, 31 DEFAULT, 25 primary key, 20 unique constraint, 5 unique index, 35 kurulu procedure, 18 trigger ve 5 view gösterdi. `DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS` hata üretmedi; foreign key'lerin hiçbiri devre dışı veya güvenilmeyen durumda değildi.

Seed betiği iki yurt, dört bina, sekiz kat, 32 oda, 128 yatak, 60 kurgu öğrenci ve 12 kurgu çalışan üretir. Temiz kurulum doğrulamasında bu seed sayıları kontrol edildi. Sonraki tarayıcı ve concurrency senaryoları yeni kurgu öğrenci/ödeme kayıtları eklediği için doğrulama veritabanı artık temiz seed kopyası değildir; kullanıcıya ait mevcut veritabanları kullanılmadı.

## 7. ER Diyagramı

Güncel ERD kaynağı [erd.mmd](../diagrams/erd.mmd) dosyasıdır. Ana ilişkiler: `Students` bir üniversite/bölüme bağlanır; `Dormitories → Buildings → Floors → Rooms → Beds` fiziksel hiyerarşiyi kurar; `Placements` öğrenci ve yatağı tarih aralığıyla ilişkilendirir; `Payments` bir öğrenci ücretine ve isteğe bağlı olarak kaynak ödemeye bağlanır; `UserRoles` kullanıcı ve rolü çoktan çoğa eşler.

## 8. Normalizasyon ve 3NF Analizi

Bu bölüm, `database/schema/01_schema.sql` ilişki şemalarını ve SQL Server kataloğunda doğrulanan primary/unique key'leri kullanarak fonksiyonel bağımlılıkları açıklar. Her kayıt tek bir varlık, ilişki veya olaydır. Sütunlarda atomik değerler kullanılır; tekrar eden listeler tek hücrede tutulmaz (1NF). Tüm tablo birincil anahtarları aşağıda gösterilmiştir. Bileşik anahtarlı tek ilişki tablosu olan `UserRoles`, anahtar dışında öznitelik taşımadığı için kısmi bağımlılık içermez. Diğer tablolarda anahtar dışı öznitelikler, tanımladıkları varlık veya olayı belirleyen anahtarın tamamına bağlıdır (2NF).

Her tablonun belirlenen anahtarları ve anahtar dışı öznitelikler için temel fonksiyonel bağımlılıkları:

| İlişki | Primary key | Ek global alternate key / unique constraint |
|---|---|---|
| `AccessLogs` | `AccessLogId` | — |
| `AuditLogs` | `AuditLogId` | — |
| `Beds` | `BedId` | (`RoomId`, `BedLabel`) |
| `Buildings` | `BuildingId` | (`DormitoryId`, `Name`) |
| `Departments` | `DepartmentId` | (`UniversityId`, `Name`) |
| `Departures` | `DepartureId` | `StudentId` |
| `Dormitories` | `DormitoryId` | `Name` |
| `EmployeeAssignments` | `EmployeeAssignmentId` | — |
| `Employees` | `EmployeeId` | `Email`; `EmployeeNumber` |
| `FeeTypes` | `FeeTypeId` | `Code` |
| `Floors` | `FloorId` | (`BuildingId`, `FloorNumber`) |
| `LeaveRequests` | `LeaveRequestId` | — |
| `Payments` | `PaymentId` | `ReceiptNumber` |
| `Placements` | `PlacementId` | — |
| `Positions` | `PositionId` | `NameTr` |
| `Roles` | `RoleId` | `Code` |
| `Rooms` | `RoomId` | (`FloorId`, `RoomNumber`) |
| `RoomTransfers` | `RoomTransferId` | `ToPlacementId` |
| `RoomTypes` | `RoomTypeId` | `Name` |
| `StudentFees` | `StudentFeeId` | — |
| `Students` | `StudentId` | `StudentNumber`; `Email` |
| `SystemSettings` | `SettingKey` | Primary key is the natural key |
| `Universities` | `UniversityId` | (`Name`, `City`) |
| `UserRoles` | (`UserId`, `RoleId`) | Primary key is composite |
| `Users` | `UserId` | `UserName`; `Email` |

For every listed primary/alternate key K in a relation R, the declared key establishes `K →` every remaining attribute of R. Foreign keys point to separately keyed parent relations; their descriptive fields stay with those parent entities. Thus the schema does not place `UniversityName` or `DepartmentName` on `Students`, dormitory/building/floor/room descriptions on `Beds`, or role descriptions on `Users`. `UserRoles` carries the many-to-many relationship independently. Payments and reversals are ledger events rather than overwritten payment state; placements and room transfers preserve distinct time-based facts. These decompositions keep non-key attributes dependent on keys, the whole key, and nothing but the key (3NF).

Two filtered unique indexes have conditional, rather than global, dependency scope: a non-null `Employees.UserId` and `Students.UserId` can link to at most one employee/student respectively; a `Placements.StudentId` and `Placements.BedId` can occur only once among rows with `EndDate IS NULL`; and a non-null `Payments.ReversesPaymentId` can identify at most one reversal row. These filtered rules are intentionally not presented as candidate keys for the complete history relation. Available capacity, occupancy, and balances are calculated from placements, beds, fees, and payments instead of duplicated counters. SQL views/queries derive those reporting values. The analysis is checked against the live catalog and column dictionary; it is a schema-level 3NF analysis, not an external formal proof or an automated theorem prover result.

## 9. Tablo Yapıları ve Veri Sözlüğü

Tüm tablo tanımları [01_schema.sql](../../database/schema/01_schema.sql) içindedir. İlişki özeti [data-dictionary.md](../database/data-dictionary.md), 25 tablonun sütun, SQL türü, null, varsayılan ve satır içi kısıt tanımları [column-data-dictionary.md](../database/column-data-dictionary.md) dosyasındadır.

| Alan grubu | Tablolar | Temel alanlar |
|---|---|---|
| Üniversite | `Universities`, `Departments` | ID, ad, şehir/üniversite FK, etkinlik |
| Yurt kapasitesi | `Dormitories`, `Buildings`, `Floors`, `RoomTypes`, `Rooms`, `Beds` | Hiyerarşi FK'leri, oda/yatak kodu, bakım durumu, etkinlik |
| Kimlik | `Users`, `Roles`, `UserRoles` | kullanıcı adı/e-posta, parola özeti, etkinlik, rol FK'leri |
| Öğrenci/yerleşim | `Students`, `Placements`, `RoomTransfers`, `Departures` | öğrenci numarası, akademik FK, durum, tarih, yatak FK, işlem nedeni |
| Finans | `FeeTypes`, `StudentFees`, `Payments` | tür, tahakkuk ve vade, pozitif `DECIMAL`, makbuz, ters kayıt FK'si |
| Günlük operasyon | `LeaveRequests`, `AccessLogs` | UTC başlangıç/bitiş, durum, giriş/çıkış, kullanıcı FK |
| Personel | `Positions`, `Employees`, `EmployeeAssignments` | personel no, iletişim, pozisyon, yurt ve görev tarihleri |
| Yönetim | `AuditLogs`, `SystemSettings` | aktör/eylem/varlık/UTC, ayar anahtarı/değeri |

## 10. Primary Key ve Foreign Key Yapıları

Her ana varlıkta kimlik sütunu PK'dir; `Roles.Code`, `SystemSettings.SettingKey` ve doğal iş numaraları ayrıca benzersizdir. FK'ler öğrenci–üniversite/bölüm, yatak–oda, bina–yurt, atama–öğrenci/yatak, ücret–öğrenci/tür, ödeme–ücret/ödeme, izin ve hareket–öğrenci, çalışan–pozisyon/yurt, kullanıcı–rol ilişkilerini korur. Geçmişi bulunan kayıtlar için silme zinciri tanımlanmaz; ilişkisel silme varsayılan olarak kısıtlanır.

## 11. Veri Bütünlüğü Kısıtlamaları

CHECK kısıtları durum kümelerini, pozitif ücret/ödeme tutarını, izin ve atama tarihlerini sınırlar. Öğrenci/bed için filtreli tekil indeksler aynı anda tek aktif atamayı güvenceye alır. `UX_Payments_OneReversal` bir ödemenin en fazla bir ters kaydı olmasını sağlar. `ROWVERSION` öğrenci güncellemesinde kayıp güncellemeyi önler. Ödeme defteri trigger'ı değişiklik/silmeyi reddeder; yatak trigger'ı tarihçeli yatağın silinmesini engeller.

## 12. SQL Sorguları

[07_academic_queries.sql](../../database/queries/07_academic_queries.sql) içinde 18 açıklamalı sorgu bulunur. Örnekler etkin sakinleri, bina doluluk oranını, boş yatakları, yerleşimsiz öğrencileri, ücret ortalamasını, açık borç ve aylık net tahsilatı, transfer/izin geçmişini, günlük hareketi, görev sayısını ve ayrılış/ödeme dökümünü gösterir.

## 13. Stored Procedure Yapıları

İki kaynak dosyada yinelenen `CREATE OR ALTER` tanımları nedeniyle 42 kaynak tanımı bulunur; son kurulumda 35 farklı procedure yüklendi. [02_procedure_smoke_tests.sql](../../database/tests/02_procedure_smoke_tests.sql) bu 35 procedure'ün tamamını çağırdı: geçerli akışlar geri alınabilir dış transaction içinde çalıştı; ilk yönetici tekrarı dahil seçili geçersiz girdiler beklenen SQL hata kodlarıyla reddedildi. Gerçek API akışları ayrıca öğrenci kaydı, atama/transfer, ücret/ödeme/ters kayıt, izin, hareket ve ayrılışı kullandı.

## 14. Trigger Yapıları

18 trigger kurulumda bulundu. [01_trigger_tests.sql](../../database/tests/01_trigger_tests.sql) doğrudan çok satırlı öğrenci INSERT/UPDATE/DELETE audit kayıtlarını, ödeme defteri INSERT audit'ini ve ödeme UPDATE/DELETE engelini doğruladı. Transaction senaryosu tarihçesi bulunan yatağın silinmesini de reddetti. Procedure smoke akışları diğer tabloların audit trigger'larını gerçek DML ile çalıştırdı. Ancak her audit trigger için doğrudan çok satırlı INSERT, UPDATE ve DELETE kombinasyonlarının tamamı ayrı ayrı doğrulanmadı; bu kapsam kalan tetikleyici test maddesidir.

## 15. Transaction Yönetimi

Yatak atama, transfer, ödeme ve ters kayıt, izin kararı, kullanıcı/rol değişikliği ve ayrılış atomik işlem olarak çalışır. Kilitleme ve tekil indeksler eşzamanlı yatak çakışmasını önler. [06_transaction_scenarios.sql](../../database/transactions/06_transaction_scenarios.sql) başarılı atama, transfer, ödeme ve ayrılış akışlarını geçici transaction içinde doğrulayıp demo verisini rollback etti; geçersiz atama, tarihsel açıdan geçersiz transfer, fazla tahsilat ve açık borçlu ayrılış durumlarını reddetti ve başarısız transferde eski yatağın etkin kaldığını doğruladı. Script SQL Server'da başarıyla çalıştı. Dört ayrı-connection concurrency senaryosu (aynı yatağa iki öğrenci, tek öğrenciyi iki yatağa atama, aynı ücret bakiyesine eşzamanlı ödeme, aynı öğrenciye eşzamanlı transfer) üç ek tekrar grubunda geçti.

## 16. Kullanıcı Arayüzü

React arayüzü `frontend/src` altında tipli sayfalar, ortak erişilebilir bileşenler, API istemcisi, durum/tema düzeni ve Türkçe tarih kontrolleri olarak ayrılmıştır. Büyük tablolar sunucu tarafında sayfalanır; öğrenci ve yatak seçimleri arama ve sayfalamayı API üzerinden yapar. Gruplanmış menüler açılıp kapanabilir; masaüstü menüsü daraltılarak yalnızca ikonları gösterebilir, mobilde çekmece olarak açılır. Üst çubuk profil listesine dönüş yolunu gösterir. `Ctrl+K` komut penceresi izin verilen sayfaları ve yetkili personel rolleri için öğrenci kayıtlarını arar. Öğrenci kayıt/güncelleme formlarındaki üniversite-bölüm ilişkisi form durumu üzerinden takip edilir ve bölüm seçimi üniversite değiştiğinde temizlenir. Türkçe tarih seçiciler Latin rakamlarını, `DD.MM.YYYY` biçimini ve 24 saatlik zamanı kullanır. Müsait yataklar yurt/bina/kat/oda/yatak koordinatlarıyla görsel kartlar halinde listelenir. Kritik işlemler uygulama içi, yerelleştirilmiş onay iletişimiyle açıklanır. Tema tercihi yerel depolamada kalıcıdır.

Gerçek Demo ekran görüntüleri: [açık tema](../screenshots/demo/dashboard-light.png), [koyu tema](../screenshots/demo/dashboard-dark.png) ve [390 piksel mobil](../screenshots/demo/dashboard-mobile-390.png). Görüntüler kurmaca Demo verisinden alınmıştır. Önceki UAT karşılaştırma görüntüsü test hesabı ayrıntıları içerdiğinden yerel teslim paketinde korunmuş, herkese açık depodan hariç tutulmuştur. Tarayıcı kontrolünde yatay taşma 360, 390, 768, 1024, 1440 ve 1920 piksel genişliklerinde görülmedi; test tam ekran okuyucu veya her sayfa için kapsamlı klavye denetimi değildir.

## 17. Test Senaryoları ve Sonuçları

**Son yerel doğrulama tarihi: 2026-12-12.**

| Kontrol | Sonuç |
|---|---|
| .NET 10 API Release derlemesi | Geçti; 0 uyarı, 0 hata |
| .NET birim testleri | 4 geçti |
| SQL integration testleri | 8 geçti; 0 atlandı; izole `YYS_Test` klonunda |
| Frontend lint | Geçti |
| Vitest / React Testing Library | 15 test geçti; 6 dosya |
| Playwright Chromium giriş ve klavye odağı | 2 test geçti |
| SQL-backed tarayıcı UAT | 27 kullanıcı akışı; 1/1 kapsamlı Playwright testi geçti |
| Frontend üretim derlemesi | Geçti |
| Akademik sorgular | 18 batch SQL Server'da yürütüldü |
| Stored Procedure smoke | 35 procedure çağrıldı; geçerli fixture transaction rollback edildi |
| Trigger testi | 18 trigger kataloglandı; 16 audit trigger'ı için multi-row INSERT/UPDATE/DELETE ve iki iş kuralı koruması doğrulandı |
| Transaction senaryosu | Geçti; başarı ve rollback senaryoları doğrulandı |
| Eşzamanlılık | Dört concurrency senaryosu, üç ek tekrarda geçti |
| SQL catalog ve integrity | 25 tablo, 25 PK, 36/36 trusted FK, 18 CHECK, 20 UNIQUE, 31 DEFAULT, 129 NOT NULL; DBCC ihlalsiz |
| Yerel bağımlılık danışmaları | npm audit 0 açık; NuGet vulnerable paket kontrolü bulgu döndürmedi |
| Üniversite şartnamesi | Üç sayfalı özgün PDF incelendi; gereksinimler tek tek eşlendi |
| Hosted GitHub Actions | Gerçek GitHub workflow durumu `GITHUB_PUBLICATION_REPORT.md` içinde; yerel test sonucu ile karıştırılmaz |

SQL entegrasyon kapsamı kurulum nesnelerini, SQL Server `DATE`/C# `DateOnly` eşlemesini, aynı yatağa ve aynı öğrenciye yönelik eşzamanlı atama yarışlarını, eşzamanlı ödemeyi/transferi ve ek rolü olsa bile pasif öğrencinin giriş reddini içerir. Güncel kapsam, kanıt ve sınırlamalar [FINAL_ACCEPTANCE_REPORT.md](../../FINAL_ACCEPTANCE_REPORT.md) içinde listelenir. `FINAL_VERIFICATION_REPORT.md` Phase 2 tarihsel başlangıç durumunu korur ve Phase 5 ekini içerir.
## 18. Güvenlik

Parolalar ASP.NET Core `PasswordHasher` ile özetlenir. Oturum ve antiforgery cookie'leri HTTP-only, CSRF başlığı zorunludur; login istekleri oran sınırlıdır. Backend rol politikaları ve öğrenci kendi-kayıt kapsamı uygular. Veritabanı erişimi Dapper parametreleri/prosedürleriyle yapılır; SQL hataları ProblemDetails'e güvenli şekilde eşlenir. İlk yönetici akışı geliştirme modunda, yerel bağlantı ve tek kullanımlık kurulum token'ı ile kısıtlanmıştır. Seed verisi kurmacadır.

## 19. Sonuç ve Gelecek Çalışmalar

YYS iş kurallarını SQL ve API katmanlarında uygular, tarihsel kayıtları korur ve Türkçe arayüz üzerinden temel yurt operasyonlarını tekleştirir. Phase 5, on insan kabul bulgusunu, onaylı React/TypeScript kullanıcı arayüzü iyileştirmelerini, SQL arama koşulu düzeltmesini, yerelleştirme hatalarını ve öğrenci bölüm alanı regresyonunu kapsar. Dört birim, sekiz SQL entegrasyon ve 15 frontend testi ile 27 akışlı SQL-backed tarayıcı yolculuğu gerçek veritabanı klonunda yeniden geçti. Kalan işler her 35 procedure için ayrı ayrı eksiksiz negatif matris, uygulamanın tamamında ekran okuyucu/klavye denetimi, dinamik güvenlik ve yük testi gibi belirtilen kapsamdaki sınırlamalardır. GitHub/hosted CI durumu ve varsa engeller, [yayın raporunda](../../GITHUB_PUBLICATION_REPORT.md) ve güncel kabul raporunda gösterilir; production deployment yapılmaz.

## 20. Kaynakça

1. Microsoft Learn, .NET belgeleri: <https://learn.microsoft.com/dotnet/>
2. Microsoft Learn, SQL Server ilişkisel veritabanı belgeleri: <https://learn.microsoft.com/sql/relational-databases/>
3. React belgeleri: <https://react.dev/learn>
4. TypeScript Handbook: <https://www.typescriptlang.org/docs/handbook/intro.html>
5. OWASP Cheat Sheet Series, CSRF Prevention: <https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html>
6. Proje gereksinimleri, veri sözlüğü, SQL betikleri ve test kaynakları: bu depo.

## 21. Phase 3 Kabul Eki

Özgün üniversite şartnamesi [2026_2027_VTYS_Proje.pdf](../../2026_2027_VTYS_Proje.pdf) bu çalışma alanında bulundu ve üç sayfanın tamamı incelendi. Her zorunlu akademik madde, uygulanmış dosya/veritabanı nesnesi ve gerçek doğrulama sonucu ile [academic-traceability.md](../acceptance/academic-traceability.md) dosyasında eşleştirildi. Phase 3 SQL, backend, frontend, güvenlik, tarayıcı UAT ve görsel kanıtları [nihai kabul raporunda](../../FINAL_ACCEPTANCE_REPORT.md) bulunur.

Son Phase 3 veritabanı denetiminde `YYS_Phase3_UAT_20261211` ONLINE durumundaydı; 25 tablo, 35 prosedür, 18 trigger ve 5 view bulundu. Tüm 36 foreign key etkin ve güvenilirdi; `DBCC CHECKCONSTRAINTS` ihlal bildirmedi. Veritabanı başlangıç tohumu değildir: UAT ve test kayıtları korunmuştur. Procedure matrisi 35/35 çağrı ve kritik iş akışlarını PASS olarak kaydeder; her procedure için tüm missing/duplicate/boundary/status negatif kombinasyonları tamamlanmadığından bu alt kapsam PARTIAL olarak işaretlenmiştir.

## 22. Phase 5 — Bütünleşik UI/UX ve Kabul Eki

Phase 5, Phase 2/3 doğrulama veritabanlarına dokunmadan ayrı `YYS_Demo` veritabanı kurdu. Bu kurmaca gösterim verisinde 60 öğrenci, 60 tarihsel yerleşim, 50 etkin sakin, 50 başlangıç ödeme kaydı ve 8 izin başvurusu doğrulandı; sayılar `YYS_Demo` yerel başlangıç sorgusundan alınmıştır. Demo yönetici hesabı yalnız bu yerel veritabanında oluşturuldu. Kimlik bilgileri ve token'lar Git kapsamı dışındaki `.yys-run` klasöründe tutulur.

10 özgün insan kabul bulgusu [HUMAN_UAT_FINDINGS.md](../acceptance/HUMAN_UAT_FINDINGS.md) içinde kapanış durumu ve kanıtla listelenmiştir. UI katmanı için değişiklik özeti [PHASE5_UIUX_REFINEMENT.md](../acceptance/PHASE5_UIUX_REFINEMENT.md), React bileşen ve veri akışı özeti [FRONTEND_REENGINEERING_REPORT.md](../acceptance/FRONTEND_REENGINEERING_REPORT.md) içindedir. Önce/sonra ile açık/koyu/mobil görseller [`docs/screenshots/demo`](../screenshots/demo/) içinde bulunur.

SQL `GetAvailableBedsAsync` filtresindeki `OR/AND` bağlama hatası parantezlenerek düzeltildi; eşleşmeyen arama sonucunun boş olması için SQL entegrasyon regresyonu eklendi. Housing sayfasının query invalidation anahtarı düzeltildi. Aranabilir seçim bileşenlerinin `aria-controls` listesi benzersizleştirildi ve Playwright kapsamı bu listeyi doğru bağlayacak şekilde güncellendi. Dashboard para ekseni Türk lirası ile okunur yerel biçimde etiketlendi. Bu düzeltmeler sunucu tarafı yetki, SQL ana mimarisi veya mevcut kullanıcı tablolarını değiştirmedi.
