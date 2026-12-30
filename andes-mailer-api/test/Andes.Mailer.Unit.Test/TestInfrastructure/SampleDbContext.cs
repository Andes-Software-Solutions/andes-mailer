using Andes.Mailer.Repository.Sql.DbContexts;

using Microsoft.EntityFrameworkCore;

namespace Andes.Mailer.Unit.Test.TestInfrastructure;

public sealed class SampleDbContext(DbContextOptions<SampleDbContext> options) : DbContext(options)
{
    public DbSet<SampleEntity> Samples => Set<SampleEntity>();

    // The app's own model too, because every modified entity references the user who changed it.
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AndesMailerDbContext).Assembly);
        modelBuilder.ApplyConfiguration(new SampleEntityConfiguration());
    }
}
