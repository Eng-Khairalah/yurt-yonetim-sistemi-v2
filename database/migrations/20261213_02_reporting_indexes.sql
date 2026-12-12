SET XACT_ABORT ON;
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'yys.Payments') AND name=N'IX_Payments_PaidAtUtc')
    CREATE NONCLUSTERED INDEX IX_Payments_PaidAtUtc
        ON yys.Payments(PaidAtUtc) INCLUDE(StudentFeeId,PaymentKind,Amount);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'yys.AccessLogs') AND name=N'IX_AccessLogs_Recent')
    CREATE NONCLUSTERED INDEX IX_AccessLogs_Recent
        ON yys.AccessLogs(OccurredAtUtc DESC) INCLUDE(StudentId,EventType);
GO
