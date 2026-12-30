using Andes.Mailer.Common.Constants.Users;

namespace Andes.Mailer.Repository.Sql.Models;

/// <summary>
/// Holds the user whose changes the current scope saves.
/// </summary>
/// <remarks>
/// A request sets it once the caller is known. A background job runs in a scope of its own and never does, so its changes are the
/// system user's.
/// </remarks>
public sealed class AuditActor
{
    /// <summary>
    /// Gets or sets the user's id.
    /// </summary>
    /// <value>The Entra object id of the signed-in user. The default is <see cref="SystemUser.Id"/>.</value>
    public Guid UserId { get; set; } = SystemUser.Id;
}
