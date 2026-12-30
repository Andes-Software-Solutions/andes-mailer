using Andes.Mailer.Entity.Base;
using Andes.Mailer.Entity.Users;
using Andes.Mailer.Unit.Test.TestInfrastructure;

using Microsoft.EntityFrameworkCore;

namespace Andes.Mailer.Unit.Test.Repository.Sql.Configurations.Base;

public sealed class BaseModifiedEntityConfigurationTests
{
    [Fact]
    public void Configure_EveryModifiedEntity_RequiresWhoChangedItAndWhen()
    {
        using var fixture = new MailerDbFixture();
        using var ctx = fixture.CreateContext();

        var entities = ctx.Model.GetEntityTypes().Where(e => e.ClrType.IsAssignableTo(typeof(IBaseModifiedEntity))).ToList();

        Assert.NotEmpty(entities);
        Assert.All(entities, entity =>
        {
            var modifiedById = entity.FindProperty(nameof(IBaseModifiedEntity.ModifiedById))!;
            var reference = Assert.Single(entity.FindForeignKeys(modifiedById));
            Assert.False(modifiedById.IsNullable);
            Assert.False(entity.FindProperty(nameof(IBaseModifiedEntity.DateModified))!.IsNullable);
            Assert.Equal(typeof(User), reference.PrincipalEntityType.ClrType);
            Assert.Equal(DeleteBehavior.Restrict, reference.DeleteBehavior);
        });
    }
}
