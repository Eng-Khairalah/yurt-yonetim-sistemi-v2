using YYS.Domain;

namespace YYS.UnitTests;

public sealed class BusinessRulesTests
{
    [Fact]
    public void PlacementRequiresActiveStudentAndFreeOperationalBed()
    {
        PlacementRules.EnsureEligible("Active", hasActivePlacement: false, bedOperational: true, bedOccupied: false);

        var inactive = Assert.Throws<BusinessRuleException>(() =>
            PlacementRules.EnsureEligible("Departed", false, true, false));
        Assert.Equal(400, inactive.Code);

        var occupied = Assert.Throws<BusinessRuleException>(() =>
            PlacementRules.EnsureEligible("Active", false, true, true));
        Assert.Equal(409, occupied.Code);
    }

    [Fact]
    public void PaymentsCannotBeNonPositiveOrExceedRemainingBalance()
    {
        FinancialRules.EnsurePayment(25m, 25m);
        Assert.Equal(400, Assert.Throws<BusinessRuleException>(() => FinancialRules.EnsurePayment(0m, 25m)).Code);
        Assert.Equal(409, Assert.Throws<BusinessRuleException>(() => FinancialRules.EnsurePayment(26m, 25m)).Code);
    }

    [Fact]
    public void ReversalEntriesRestoreTheFeeBalance()
    {
        var ledger = new[] { (Amount: 100m, IsReversal: false), (Amount: 25m, IsReversal: true) };
        Assert.Equal(25m, FinancialRules.RemainingBalance(100m, ledger));
    }

    [Fact]
    public void LeavePeriodMustBeUtcAndEndAfterStart()
    {
        var start = new DateTime(2026, 12, 12, 8, 0, 0, DateTimeKind.Utc);
        var end = start.AddHours(5);
        LeaveRules.EnsureValidRange(start, end);

        Assert.Equal(400, Assert.Throws<BusinessRuleException>(() => LeaveRules.EnsureValidRange(start, start)).Code);
        Assert.Equal(400, Assert.Throws<BusinessRuleException>(() => LeaveRules.EnsureValidRange(DateTime.SpecifyKind(start, DateTimeKind.Local), end)).Code);
    }
}
