using Andes.Mailer.Entity.Users;

using Microsoft.EntityFrameworkCore;

namespace Andes.Mailer.Service.Users;

internal static class UserNameQueries
{
    #region Public static methods

    // A query of its own, because ignoring the deactivation filter applies to a whole query: joined to the rows the users belong to,
    // it would either drop those of a deactivated user or bring back deactivated rows.
    public static Task<Dictionary<Guid, string>> GetNamesIncludingDeactivatedAsync(this IQueryable<User> users, IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken)
    {
        return users
            .AsNoTracking()
            .IgnoreQueryFilters(["Deactivation"])
            .Where(u => ids.Contains(u.Id))
            .Select(u => new { u.Id, FullName = User.ComposeFullName(u.FirstName, u.LastName) })
            .ToDictionaryAsync(u => u.Id, u => u.FullName, cancellationToken);
    }

    #endregion
}
