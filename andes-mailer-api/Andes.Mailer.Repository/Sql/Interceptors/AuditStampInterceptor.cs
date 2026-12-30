using Andes.Mailer.Entity.Base;
using Andes.Mailer.Repository.Sql.Models;

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace Andes.Mailer.Repository.Sql.Interceptors;

internal sealed class AuditStampInterceptor(TimeProvider time, AuditActor actor) : SaveChangesInterceptor
{
    private readonly TimeProvider _time = time;
    private readonly AuditActor _actor = actor;

    public override InterceptionResult<int> SavingChanges(DbContextEventData eventData, InterceptionResult<int> result)
    {
        Stamp(eventData.Context!);

        return base.SavingChanges(eventData, result);
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
    {
        Stamp(eventData.Context!);

        return base.SavingChangesAsync(eventData, result, cancellationToken);
    }

    #region Private methods

    private void Stamp(DbContext ctx)
    {
        var now = _time.GetUtcNow();
        foreach (var entry in ctx.ChangeTracker.Entries<IBaseCreatedEntity>())
        {
            if (entry.State is not (EntityState.Added or EntityState.Modified))
            {
                continue;
            }

            if (entry.State is EntityState.Added)
            {
                entry.Entity.DateCreated = now;
            }

            if (entry.Entity is IBaseModifiedEntity modified)
            {
                modified.DateModified = now;
                modified.ModifiedById = _actor.UserId;
            }
        }
    }

    #endregion
}
