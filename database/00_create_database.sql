USE master;
GO
IF DB_ID(N'YurtYonetimSistemi') IS NULL
BEGIN
    CREATE DATABASE YurtYonetimSistemi;
END;
GO
USE YurtYonetimSistemi;
GO
IF SCHEMA_ID(N'yys') IS NULL EXEC(N'CREATE SCHEMA yys AUTHORIZATION dbo;');
GO
