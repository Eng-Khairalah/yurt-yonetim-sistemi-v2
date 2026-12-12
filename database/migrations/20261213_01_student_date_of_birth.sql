SET XACT_ABORT ON;
GO
IF COL_LENGTH(N'yys.Students', N'DateOfBirth') IS NULL
    ALTER TABLE yys.Students ADD DateOfBirth DATE NULL;
GO
