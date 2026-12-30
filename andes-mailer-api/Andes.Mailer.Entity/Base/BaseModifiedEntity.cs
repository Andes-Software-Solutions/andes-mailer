using Andes.Mailer.Entity.Users;

namespace Andes.Mailer.Entity.Base;

/// <summary>
/// Exposes the modification stamps of <see cref="BaseModifiedEntity{TKey}"/> regardless of key type.
/// </summary>
public interface IBaseModifiedEntity
{
    /// <summary>
    /// Gets or sets the moment the row last changed.
    /// </summary>
    /// <value>A timestamp at offset zero set by the audit interceptor; the moment the row was created until its first update.</value>
    DateTimeOffset DateModified { get; set; }

    /// <summary>
    /// Gets or sets the Entra object id of the user who last changed the row.
    /// </summary>
    /// <value>The id set by the audit interceptor: the user who created the row until its first update, and the system user's for a change no person made.</value>
    Guid ModifiedById { get; set; }
}

/// <summary>
/// Adds when and by whom a row last changed and a concurrency token, for rows that users edit.
/// </summary>
/// <typeparam name="TKey">The key type, <see cref="Guid"/> or <see cref="int"/>.</typeparam>
public abstract class BaseModifiedEntity<TKey> : BaseCreatedEntity<TKey>, IBaseModifiedEntity
    where TKey : struct, IEquatable<TKey>
{
    /// <inheritdoc/>
    public DateTimeOffset DateModified { get; set; }

    /// <inheritdoc/>
    public Guid ModifiedById { get; set; }

    /// <summary>
    /// Gets or sets the user who last changed the row.
    /// </summary>
    /// <value>The user, or <see langword="null"/> if the navigation is not loaded.</value>
    /// <remarks>
    /// Joining it drops the rows of a deactivated user, the system user included, so read names with a query that ignores the deactivation filter.
    /// </remarks>
    public User? ModifiedBy { get; set; }

    /// <summary>
    /// Gets or sets the concurrency token.
    /// </summary>
    /// <value>The row version assigned by the store.</value>
#pragma warning disable CA1819 // EF Core maps a rowversion column to a byte array.
    public byte[] Version { get; set; } = [];
#pragma warning restore CA1819
}
