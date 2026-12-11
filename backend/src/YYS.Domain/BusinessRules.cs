namespace YYS.Domain;

public sealed class BusinessRuleException(string message, int code) : Exception(message)
{
    public int Code { get; } = code;
}

public static class PlacementRules
{
    public static void EnsureEligible(string status, bool hasActivePlacement, bool bedOperational, bool bedOccupied)
    {
        if (!string.Equals(status, "Active", StringComparison.Ordinal))
            throw new BusinessRuleException("Yalnızca etkin öğrenci yerleştirilebilir.", 400);
        if (hasActivePlacement)
            throw new BusinessRuleException("Öğrencinin zaten etkin bir yatak ataması var.", 409);
        if (!bedOperational || bedOccupied)
            throw new BusinessRuleException("Yatak uygun veya boş değil.", 409);
    }
}

public static class FinancialRules
{
    public static void EnsurePayment(decimal amount, decimal remainingBalance)
    {
        if (amount <= 0m)
            throw new BusinessRuleException("Ödeme tutarı sıfırdan büyük olmalıdır.", 400);
        if (amount > remainingBalance)
            throw new BusinessRuleException("Ödeme kalan borç tutarını aşamaz.", 409);
    }

    public static decimal RemainingBalance(decimal feeAmount, IEnumerable<(decimal Amount, bool IsReversal)> ledger)
    {
        var paid = ledger.Sum(item => item.IsReversal ? -item.Amount : item.Amount);
        return feeAmount - paid;
    }
}

public static class LeaveRules
{
    public static void EnsureValidRange(DateTime startsAtUtc, DateTime endsAtUtc)
    {
        if (startsAtUtc.Kind != DateTimeKind.Utc || endsAtUtc.Kind != DateTimeKind.Utc)
            throw new BusinessRuleException("İzin tarihleri UTC olarak gönderilmelidir.", 400);
        if (endsAtUtc <= startsAtUtc)
            throw new BusinessRuleException("İzin bitişi başlangıçtan sonra olmalıdır.", 400);
    }
}

