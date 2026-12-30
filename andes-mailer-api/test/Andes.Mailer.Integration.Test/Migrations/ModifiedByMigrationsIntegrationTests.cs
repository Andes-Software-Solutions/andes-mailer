using Andes.Mailer.Common.Constants.Users;
using Andes.Mailer.Integration.Test.TestInfrastructure;
using Andes.Mailer.Repository.Sql.DbContexts;

using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Storage;

namespace Andes.Mailer.Integration.Test.Migrations;

// Covers RequireDateModified, AddSystemUser, and AddModifiedBy together. The suite's shared database is migrated while empty, so these
// tests migrate one of their own that already holds rows.
public sealed class ModifiedByMigrationsIntegrationTests(SqlServerFixture fixture)
{
    private const string PreviousMigration = "AddTeamSettings";

    private static readonly DateTimeOffset _created = new(2026, 11, 1, 8, 0, 0, TimeSpan.Zero);
    private static readonly DateTimeOffset _modified = new(2026, 11, 2, 9, 30, 0, TimeSpan.Zero);

    private readonly SqlServerFixture _fixture = fixture;

    [Fact]
    public async Task Up_ExistingRows_BelongToTheSystemUserAndKeepTheirDates()
    {
        await using var ctx = await CreatePreviousDatabaseAsync("ModifiedByUp");
        var neverChanged = await InsertTeamAsync(ctx, null);
        var changed = await InsertTeamAsync(ctx, _modified);

        await ctx.Database.MigrateAsync(TestContext.Current.CancellationToken);

        var teams = await ctx.Teams.AsNoTracking().ToDictionaryAsync(t => t.Id, TestContext.Current.CancellationToken);
        Assert.Equal((_created, SystemUser.Id), (teams[neverChanged].DateModified, teams[neverChanged].ModifiedById));
        Assert.Equal((_modified, SystemUser.Id), (teams[changed].DateModified, teams[changed].ModifiedById));
        var users = await ctx.Users.IgnoreQueryFilters().AsNoTracking().ToListAsync(TestContext.Current.CancellationToken);
        Assert.Contains(users, u => u.Id == SystemUser.Id && u.DateDeactivated is not null);
        Assert.All(users, u => Assert.Equal(SystemUser.Id, u.ModifiedById));
    }

    [Fact]
    public async Task Down_ExistingRows_KeepsThemAndRemovesTheSystemUser()
    {
        await using var ctx = await CreatePreviousDatabaseAsync("ModifiedByDown");
        await InsertTeamAsync(ctx, _modified);
        await ctx.Database.MigrateAsync(TestContext.Current.CancellationToken);

        await ctx.GetService<IMigrator>().MigrateAsync(PreviousMigration, TestContext.Current.CancellationToken);

        Assert.Equal(1, await CountAsync(ctx, $"SELECT COUNT(*) AS [Value] FROM [Core].[Team] WHERE [DateModified] = {_modified}"));
        Assert.Equal(0, await CountAsync(ctx, $"SELECT COUNT(*) AS [Value] FROM [Core].[User] WHERE [Id] = {SystemUser.Id}"));
    }

    #region Private methods

    private static async Task<Guid> InsertTeamAsync(AndesMailerDbContext ctx, DateTimeOffset? modified)
    {
        var id = Guid.NewGuid();

        // SQL, because the model already has the columns this database is still missing.
        await ctx.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO [Core].[Team] ([Id], [Name], [ServiceAccountEmail], [ServiceAccountId], [AvatarColorId], [ConfirmRecipientsAbove], [DateCreated], [DateModified])
            SELECT {id}, {$"Team {id:N}"}, {$"{id:N}@contoso.com"}, {Guid.NewGuid()}, MIN([Id]), 50, {_created}, {modified} FROM [Core.Ref].[TeamColor];
            """,
            TestContext.Current.CancellationToken);

        return id;
    }

    private static Task<int> CountAsync(AndesMailerDbContext ctx, FormattableString sql)
    {
        return ctx.Database.SqlQuery<int>(sql).SingleAsync(TestContext.Current.CancellationToken);
    }


    private async Task<AndesMailerDbContext> CreatePreviousDatabaseAsync(string name)
    {
        var connectionString = new SqlConnectionStringBuilder(_fixture.ConnectionString) { InitialCatalog = name }.ConnectionString;
        var ctx = SqlServerFixture.CreateContext(connectionString);
        await ctx.GetService<IRelationalDatabaseCreator>().CreateAsync(TestContext.Current.CancellationToken);
        await ctx.GetService<IMigrator>().MigrateAsync(PreviousMigration, TestContext.Current.CancellationToken);

        return ctx;
    }

    #endregion
}
