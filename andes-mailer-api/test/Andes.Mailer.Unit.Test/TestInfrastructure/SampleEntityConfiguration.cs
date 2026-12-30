using Andes.Mailer.Repository.Sql.Configurations.Base;

using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Andes.Mailer.Unit.Test.TestInfrastructure;

public sealed class SampleEntityConfiguration : BaseModifiedEntityConfiguration<SampleEntity, Guid>
{
    // These tests don't exercise concurrency, and a removed stub carries no version to compare.
    protected override void ConfigureEntity(EntityTypeBuilder<SampleEntity> builder)
    {
        builder.Property(e => e.Version).IsConcurrencyToken(false);
    }
}
