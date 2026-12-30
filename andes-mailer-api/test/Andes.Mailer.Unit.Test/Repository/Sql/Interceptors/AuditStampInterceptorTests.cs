using Andes.Mailer.Common.Constants.Users;
using Andes.Mailer.Unit.Test.TestInfrastructure;

using Microsoft.EntityFrameworkCore;

namespace Andes.Mailer.Unit.Test.Repository.Sql.Interceptors;

public sealed class AuditStampInterceptorTests
{
    [Fact]
    public async Task SaveChangesAsync_AddedEntity_StampsCreationAndWhoMadeIt()
    {
        using var fixture = new SampleDbFixture();
        fixture.Actor.UserId = await fixture.AddUserAsync();
        await using var ctx = fixture.CreateContext();
        var entity = new SampleEntity { Name = "first" };
        ctx.Add(entity);

        await ctx.SaveChangesAsync(TestContext.Current.CancellationToken);

        Assert.Equal(fixture.Time.GetUtcNow(), entity.DateCreated);
        Assert.Equal(entity.DateCreated, entity.DateModified);
        Assert.Equal(fixture.Actor.UserId, entity.ModifiedById);
    }

    [Fact]
    public void SaveChanges_NoActorSet_StampsTheSystemUser()
    {
        using var fixture = new SampleDbFixture();
        using var ctx = fixture.CreateContext();
        var entity = new SampleEntity { Name = "first" };
        ctx.Add(entity);

        ctx.SaveChanges();

        Assert.Equal(fixture.Time.GetUtcNow(), entity.DateModified);
        Assert.Equal(SystemUser.Id, entity.ModifiedById);
    }

    [Fact]
    public async Task SaveChangesAsync_ModifiedEntity_StampsModificationAndKeepsDateCreated()
    {
        using var fixture = new SampleDbFixture();
        await using var ctx = fixture.CreateContext();
        var entity = new SampleEntity { Name = "first" };
        ctx.Add(entity);
        await ctx.SaveChangesAsync(TestContext.Current.CancellationToken);
        var created = entity.DateCreated;
        fixture.Time.Advance(TimeSpan.FromMinutes(5));
        fixture.Actor.UserId = await fixture.AddUserAsync();
        entity.Name = "second";

        await ctx.SaveChangesAsync(TestContext.Current.CancellationToken);

        Assert.Equal(created, entity.DateCreated);
        Assert.Equal(fixture.Time.GetUtcNow(), entity.DateModified);
        Assert.Equal(fixture.Actor.UserId, entity.ModifiedById);
    }

    [Fact]
    public async Task SaveChangesAsync_UnchangedEntity_KeepsItsStamps()
    {
        using var fixture = new SampleDbFixture();
        await using var ctx = fixture.CreateContext();
        var entity = new SampleEntity { Name = "first" };
        ctx.Add(entity);
        await ctx.SaveChangesAsync(TestContext.Current.CancellationToken);
        fixture.Time.Advance(TimeSpan.FromMinutes(5));
        fixture.Actor.UserId = await fixture.AddUserAsync();

        await ctx.SaveChangesAsync(TestContext.Current.CancellationToken);

        Assert.Equal(EntityState.Unchanged, ctx.Entry(entity).State);
        Assert.Equal(entity.DateCreated, entity.DateModified);
        Assert.Equal(SystemUser.Id, entity.ModifiedById);
    }
}
