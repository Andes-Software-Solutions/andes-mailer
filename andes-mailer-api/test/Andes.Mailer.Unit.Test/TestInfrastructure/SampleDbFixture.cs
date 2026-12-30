using Andes.Mailer.Entity.Users;
using Andes.Mailer.Repository.Sql.Interceptors;
using Andes.Mailer.Repository.Sql.Models;

using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Time.Testing;

namespace Andes.Mailer.Unit.Test.TestInfrastructure;

// SQLite instead of Testcontainers: the interceptors only read the change tracker, and the Unit.Test suite stays free of Docker.
public sealed class SampleDbFixture : IDisposable
{
    private readonly SqliteConnection _connection = new("DataSource=:memory:");
    private readonly DbContextOptions<SampleDbContext> _options;

    public SampleDbFixture()
    {
        _connection.Open();
        _options = new DbContextOptionsBuilder<SampleDbContext>()
            .UseSqlite(_connection)
            .ReplaceService<IModelCustomizer, SqliteModelCustomizer>()
            .AddInterceptors(new DeactivationInterceptor(Time), new AuditStampInterceptor(Time, Actor))
            .Options;

        using var ctx = CreateContext();
        ctx.Database.EnsureCreated();
    }

    public FakeTimeProvider Time { get; } = new();

    public AuditActor Actor { get; } = new();

    public SampleDbContext CreateContext()
    {
        return new(_options);
    }

    public async Task<Guid> AddUserAsync()
    {
        await using var ctx = CreateContext();
        var user = new User { Id = Guid.NewGuid(), FirstName = "Ada", LastName = "Lovelace", Email = $"{Guid.NewGuid():N}@contoso.com" };
        ctx.Add(user);
        await ctx.SaveChangesAsync(TestContext.Current.CancellationToken);

        return user.Id;
    }

    public void Dispose()
    {
        _connection.Dispose();
    }
}
